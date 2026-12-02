'use client';

import { useState, useSyncExternalStore } from 'react';
import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import Button from '@/components/ui/Button';
import { defaultTripDay } from '@/components/ui/TripDayPicker';
import { useAuth } from '@/lib/contexts/AuthContext';
import { useCashWallet } from '@/lib/hooks/useCashWallet';
import { useExpenses } from '@/lib/hooks/useExpenses';
import { addExpense, updateExpense, type ExpenseInput } from '@/lib/services/expenseService';
import { cashWalletFor, expenseWallet, resolveExpenseRate } from '@/lib/utils/cashWallet';
import { guessCategory } from '@/lib/utils/categoryGuess';
import { isPredefinedCategory } from '@/lib/utils/categories';
import { PAYMENT_STYLES } from '@/lib/utils/colors';
import { getCurrencyInfo, POPULAR_CURRENCIES } from '@/lib/utils/currencies';
import { formatCurrency } from '@/lib/utils/currency';
import { todayISO } from '@/lib/utils/dateFormat';
import { participantsOf, priceExpense } from '@/lib/utils/expenseMath';
import { roundMoney } from '@/lib/utils/money';
import { toBasisPoints, validateExactSplit, validatePercentages, withDefaultPercentages } from '@/lib/utils/splitCalculator';
import { routes } from '@/lib/routes';
import type { Expense, ExpenseSplit, ExpenseType, Group, PaymentMethod, SplitType } from '@/lib/types';
import ExpenseTypeToggle from './form/ExpenseTypeToggle';
import AmountSection from './form/AmountSection';
import PaymentMethodPicker from './form/PaymentMethodPicker';
import DescriptionAndCategory from './form/DescriptionAndCategory';
import PayerPicker from './form/PayerPicker';
import SplitSection from './form/SplitSection';
import DateField from './form/DateField';
import PendingCashPrompt from './form/PendingCashPrompt';
import PeopleSummary from './form/PeopleSummary';

interface ExpenseFormProps {
  group: Group;
  groupId: string;
  /** When provided, the form edits this expense instead of creating a new one. */
  expense?: Expense;
  /** Where to go after saving. Defaults to the group page. */
  returnTo?: string;
  /** New expense: start on this day (yyyy-MM-dd) instead of today. */
  initialDate?: string;
}

const LAST_PAYMENT_KEY = 'ahlong:lastPaymentMethod';
const noopSubscribe = () => () => {};

/** Per trip: a Japan trip's cash is yen, a later Thailand trip's is baht. */
const cashCurrencyKey = (groupId: string) => `ahlong:cashCurrency:${groupId}`;

function readLastCashCurrency(groupId: string): string | null {
  try {
    return localStorage.getItem(cashCurrencyKey(groupId));
  } catch {
    return null;
  }
}

function readLastPayment(): PaymentMethod | null {
  try {
    const v = localStorage.getItem(LAST_PAYMENT_KEY);
    return v && v in PAYMENT_STYLES ? (v as PaymentMethod) : null;
  } catch {
    return null;
  }
}

/**
 * Add or edit an expense. This component holds the form's state and rules (rate, split, saving);
 * each section of the screen is a display component in ./form.
 */
export default function ExpenseForm({ group, groupId, expense, returnTo, initialDate }: ExpenseFormProps) {
  const { user } = useAuth();
  const router = useRouter();
  const isEdit = !!expense?.id;

  const [expenseType, setExpenseType] = useState<ExpenseType>(expense?.type || 'regular');
  const [description, setDescription] = useState(expense?.description || '');
  const [amount, setAmount] = useState(expense ? String(expense.amount) : '');
  // The currency picked by hand (or saved, when editing). null = follow how you paid — see `currency`.
  const [currencyChoice, setCurrencyChoice] = useState<string | null>(expense?.currency ?? null);
  const [category, setCategory] = useState(expense?.category || 'Food & Drinks');
  // Once someone picks a category by hand, stop auto-guessing from the description
  const [categoryTouched, setCategoryTouched] = useState(isEdit);
  const [customCategory, setCustomCategory] = useState(() => !!expense?.category && !isPredefinedCategory(expense.category));
  // Remember the last payment method on this device — most people mostly use one
  const storedPayment = useSyncExternalStore(noopSubscribe, readLastPayment, () => null);
  const [paymentChoice, setPaymentChoice] = useState<PaymentMethod | null>(expense?.paymentMethod || null);
  const paymentMethod: PaymentMethod = paymentChoice || storedPayment || 'card';

  // Cash starts in the currency you last paid cash in on this trip; failing that, the one foreign
  // currency in your wallet on the Cash page; failing that, the trip's. Card etc. are charged in
  // the trip's currency.
  const { expenses: groupExpenses } = useExpenses(groupId);
  const { wallet: myWallet, walletId: myWalletId } = useCashWallet(groupId, group, groupExpenses, user?.uid);
  const storedCashCurrency = useSyncExternalStore(noopSubscribe, () => readLastCashCurrency(groupId), () => null);
  const foreignPockets = (myWallet?.pockets ?? []).map((p) => p.currency).filter((c) => c !== group.currency);
  const cashCurrency = storedCashCurrency || (foreignPockets.length === 1 ? foreignPockets[0] : group.currency);
  const currency = currencyChoice ?? (paymentMethod === 'cash' ? cashCurrency : group.currency);
  /** Note shown after switching away from cash changed the amount's currency. */
  const [switchNote, setSwitchNote] = useState<string | null>(null);
  /** After saving a rate-pending expense: offer to add the cash exchange that converts it. */
  const [pendingSaved, setPendingSaved] = useState<{ amount: number; currency: string } | null>(null);
  const [paidBy, setPaidBy] = useState(expense?.paidBy || user?.uid || '');
  // The split as entered — always in the expense's own currency. Shares are calculated on save.
  const [splitType, setSplitType] = useState<SplitType>(expense?.split.type || 'equal');
  const [participants, setParticipants] = useState<string[]>(expense ? participantsOf(expense.split) : group.memberIds);
  const [exactAmounts, setExactAmounts] = useState<Record<string, number>>(expense?.split.type === 'exact' ? expense.split.amounts : {});
  const [percentages, setPercentages] = useState<Record<string, number>>(
    expense?.split.type === 'percent'
      ? Object.fromEntries(Object.entries(expense.split.basisPoints).map(([uid, bp]) => [uid, bp / 100]))
      : {}
  );
  const [loading, setLoading] = useState(false);
  const [showSplitDetails, setShowSplitDetails] = useState(expense ? expense.split.type !== 'equal' : false);
  // Who paid / for whom start as one summary line when it's the usual "you paid, split equally
  // between everyone" — the pickers open on tap, or straight away for an expense that isn't.
  const [showPeople, setShowPeople] = useState(() =>
    !!expense && (expense.paidBy !== user?.uid || expense.split.type !== 'equal' || participantsOf(expense.split).length !== group.memberIds.length)
  );
  // "When?" starts as one line for a single trip day; the day picker and pre-paid switch open on tap
  const [showWhen, setShowWhen] = useState(() => !!expense && (expense.type === 'prepaid' || expense.dates.length !== 1));
  const [dates, setDates] = useState<string[]>(() => {
    if (expense) return expense.dates;
    if (initialDate) return [initialDate];
    if (group.startDate && group.endDate) return [defaultTripDay(group.startDate, group.endDate)];
    return [todayISO()];
  });
  // Tapping a trip day replaces the one picked; "Spread over several days" makes taps add/remove instead
  const [multiDay, setMultiDay] = useState(() => !!expense && expense.dates.length > 1);

  const isRegularExpense = expenseType === 'regular';
  const isDifferentCurrency = currency !== group.currency;
  const numAmount = parseFloat(amount) || 0;
  const isCash = paymentMethod === 'cash';

  // ---- Rate: which one this expense uses (see resolveExpenseRate); null = rate pending ----
  // Cash comes out of a wallet: the payer's (or the one they share), so with a shared wallet
  // someone else's cash can be yours too — same balance, same rate.
  const cashWallet = cashWalletFor(group, paidBy, paymentMethod, isEdit ? expense : null);
  const fromMyWallet = !!myWalletId && cashWallet === myWalletId;
  const { rate: resolvedRate, source: rateSource } = resolveExpenseRate({
    currency,
    groupCurrency: group.currency,
    paymentMethod,
    fromMyWallet,
    myPockets: myWallet?.pockets ?? [],
    existing: isEdit ? expense : null,
  });
  const numRate = resolvedRate ?? 0;
  const isPending = resolvedRate === null;

  // Only cash is spent in another currency; cards etc. are charged in the group currency.
  // Your wallet's currencies first, then common ones, so you can log cash before adding any.
  const cashCurrencies = [...new Set([
    group.currency,
    ...(myWallet?.pockets.map((p) => p.currency) ?? []),
    ...POPULAR_CURRENCIES.map((c) => c.code),
  ])];
  const currencyOptions = [...new Set([...(isCash ? cashCurrencies : [group.currency]), currency])].map((code) => ({
    value: code, label: code, hint: getCurrencyInfo(code)?.name, icon: getCurrencyInfo(code)?.flag,
  }));

  // Cash left in your wallet after this expense (adding back this expense's old amount when editing)
  const cashLeft = (() => {
    if (!isCash || !fromMyWallet || !myWallet || numAmount <= 0) return null;
    const pocket = myWallet.pockets.find((p) => p.currency === currency);
    if (!pocket) return null;
    const wasMine = isEdit && expense && expense.paymentMethod === 'cash' && expense.currency === currency && expenseWallet(expense) === myWalletId;
    return Math.round((pocket.balance + (wasMine ? expense!.amount : 0) - numAmount) * 100) / 100;
  })();

  // ---- The split as stored: who pays what portion, in the expense's own currency ----
  const pctByPerson = withDefaultPercentages(participants, percentages);
  const split: ExpenseSplit = splitType === 'equal'
    ? { type: 'equal', participants }
    : splitType === 'exact'
      ? { type: 'exact', amounts: Object.fromEntries(participants.map((uid) => [uid, exactAmounts[uid] || 0])) }
      : { type: 'percent', basisPoints: toBasisPoints(pctByPerson) };
  // In the group currency, priced exactly as it'll be saved; null while the rate is pending
  const base = numAmount > 0 ? priceExpense({ amount: numAmount, currency, split }, group.currency, isPending ? null : numRate) : null;

  // You first in the people pickers — you're usually the one paying
  const people = [...group.memberIds].sort((a, b) => Number(b === user?.uid) - Number(a === user?.uid));

  // ---- Changes that affect other fields ----
  const choosePayment = (m: PaymentMethod) => {
    if (m === paymentMethod) return;
    setPaymentChoice(m);
    // The currency follows the payment again: your cash currency for cash, the trip's otherwise
    setCurrencyChoice(null);
    if (m === 'cash') {
      // Keep a number already typed, but say its currency changed — 400 SGD is not ¥400
      setSwitchNote(numAmount > 0 && cashCurrency !== currency ? `Now in ${cashCurrency}, your cash currency. Check the amount.` : null);
      return;
    }
    // Leaving cash while in a foreign currency: never silently turn ฿850 into RM 850.
    // With your own cash rate, convert as a starting point; without one, don't guess — clear it.
    if (isDifferentCurrency) {
      if (numAmount > 0 && numRate > 0) {
        setSwitchNote(`Converted from ${formatCurrency(numAmount, currency)} at your cash rate. Change it to the amount on your statement.`);
        setAmount(String(roundMoney(numAmount * numRate, group.currency)));
      } else {
        setSwitchNote(numAmount > 0 ? `Enter the amount charged in ${group.currency}.` : null);
        setAmount('');
      }
    } else {
      setSwitchNote(null);
    }
  };

  const chooseType = (value: ExpenseType) => {
    setExpenseType(value);
    if (value === 'prepaid') setDates([]);
    else if (dates.length === 0) setDates([group.startDate && group.endDate ? defaultTripDay(group.startDate, group.endDate) : todayISO()]);
  };

  const toggleDate = (day: string) => {
    if (!multiDay) {
      setDates([day]);
      return;
    }
    setDates((prev) => {
      if (prev.includes(day)) return isRegularExpense && prev.length === 1 ? prev : prev.filter((d) => d !== day);
      return [...prev, day].sort();
    });
  };

  const changeMultiDay = (on: boolean) => {
    setMultiDay(on);
    if (!on) setDates((prev) => prev.slice(0, 1));
  };

  const handleDescription = (value: string) => {
    setDescription(value);
    if (!categoryTouched) {
      const guess = guessCategory(value);
      if (guess) {
        setCategory(guess);
        setCustomCategory(false);
      }
    }
  };

  const pickCategory = (cat: string) => {
    setCategory(cat);
    setCategoryTouched(true);
    setCustomCategory(false);
  };

  const toggleParticipant = (uid: string) =>
    setParticipants((prev) => (prev.includes(uid) ? prev.filter((id) => id !== uid) : [...prev, uid]));

  // ---- Save ----
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    if (!numAmount || numAmount <= 0) {
      toast.error('Enter an amount greater than zero.');
      return;
    }
    if (participants.length < 1) {
      toast.error('Pick at least one person to split with.');
      return;
    }
    if (split.type === 'exact' && !validateExactSplit(split.amounts, numAmount).valid) {
      toast.error('The split amounts need to add up to the total.');
      return;
    }
    if (split.type === 'percent' && !validatePercentages(pctByPerson).valid) {
      toast.error('The percentages need to add up to 100%.');
      return;
    }

    setLoading(true);
    try {
      try {
        localStorage.setItem(LAST_PAYMENT_KEY, paymentMethod);
        if (paymentMethod === 'cash') localStorage.setItem(cashCurrencyKey(groupId), currency);
      } catch { /* storage unavailable */ }
      const data: ExpenseInput = {
        description: description.trim(),
        category,
        type: expenseType,
        paymentMethod,
        dates,
        paidBy,
        createdBy: expense?.createdBy || user.uid,
        currency,
        amount: numAmount,
        split,
        base: priceExpense({ amount: numAmount, currency, split }, group.currency, isPending ? null : numRate),
        cashWallet,
      };
      if (isEdit && expense) {
        await updateExpense(groupId, expense, data);
        toast.success('Changes saved');
      } else {
        await addExpense(groupId, data);
        toast.success(expenseType === 'prepaid' ? 'Pre-paid expense added' : 'Expense added');
      }
      // Cash from your wallet with no rate yet: prompt to add the exchange that converts it
      if (isPending && fromMyWallet) {
        setPendingSaved({ amount: numAmount, currency });
        return;
      }
      router.push(returnTo || routes.group(groupId));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : isEdit ? 'Couldn’t save your changes. Please try again.' : 'Couldn’t add the expense. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  // Mirrors DateField's own test, so the spacing below matches what it actually draws
  const dateCollapsed = !showWhen && isRegularExpense && !!group.startDate && !!group.endDate && dates.length === 1;

  return (
    <>
      <form onSubmit={handleSubmit} className="space-y-6">
        <AmountSection
          groupId={groupId}
          groupCurrency={group.currency}
          amount={amount}
          onAmountChange={(value) => {
            setAmount(value);
            setSwitchNote(null);
            // Once you're typing, hold the currency still (e.g. while your wallet is still loading)
            if (currencyChoice === null) setCurrencyChoice(currency);
          }}
          currency={currency}
          currencyOptions={currencyOptions}
          onCurrencyChange={(code) => { setCurrencyChoice(code); setSwitchNote(null); }}
          autoFocus={!isEdit}
          isPending={isPending}
          rate={numRate}
          rateSource={rateSource}
          convertedAmount={base?.amount ?? 0}
          fromMyWallet={fromMyWallet}
          payerName={group.members[paidBy]?.displayName || 'the payer'}
          switchNote={switchNote}
          cashLeft={cashLeft}
          paymentPicker={<PaymentMethodPicker value={paymentMethod} onChange={choosePayment} />}
        />

        <DescriptionAndCategory
          description={description}
          onDescriptionChange={handleDescription}
          placeholder={expenseType === 'prepaid' ? 'e.g. Flights to Langkawi' : 'e.g. Dinner, Grab, hotel'}
          category={category}
          categoryTouched={categoryTouched}
          customCategory={customCategory}
          onPickCategory={pickCategory}
          onCustom={() => { setCustomCategory(true); setCategoryTouched(true); }}
          onCustomChange={setCategory}
        />

        {/* Collapsed, "You paid…" and the day read as one block; opened, they get full section spacing */}
        <div className={!showPeople && dateCollapsed ? 'space-y-2' : 'space-y-6'}>
          {showPeople ? (
            <>
              <PayerPicker
                people={people}
                memberIds={group.memberIds}
                members={group.members}
                currentUserId={user?.uid}
                value={paidBy}
                onChange={setPaidBy}
              />

              <SplitSection
                people={people}
                memberIds={group.memberIds}
                members={group.members}
                currentUserId={user?.uid}
                participants={participants}
                onToggle={toggleParticipant}
                onSetParticipants={setParticipants}
                amount={numAmount}
                currency={currency}
                splitType={splitType}
                onSplitTypeChange={setSplitType}
                showDetails={showSplitDetails}
                onShowDetailsChange={setShowSplitDetails}
                exactAmounts={exactAmounts}
                onExactAmountsChange={setExactAmounts}
                percentages={percentages}
                onPercentagesChange={setPercentages}
              />
            </>
          ) : (
            <PeopleSummary
              paidBy={paidBy}
              members={group.members}
              memberIds={group.memberIds}
              currentUserId={user?.uid}
              participantCount={participants.length}
              amount={numAmount}
              currency={currency}
              onChange={() => setShowPeople(true)}
            />
          )}

          <DateField
            tripStart={group.startDate}
            tripEnd={group.endDate}
            dates={dates}
            required={isRegularExpense}
            onToggleDay={toggleDate}
            onSetDates={setDates}
            multiDay={multiDay}
            onMultiDayChange={changeMultiDay}
            typeToggle={<ExpenseTypeToggle value={expenseType} onChange={chooseType} />}
            collapsed={dateCollapsed}
            onExpand={() => setShowWhen(true)}
          />
        </div>

        {/* Sticky on mobile so the main action is always reachable — above the iPhone home bar */}
        <div className="sticky bottom-0 -mx-4 sm:mx-0 px-4 sm:px-0 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] sm:py-0 bg-canvas/95 sm:bg-transparent backdrop-blur border-t border-line sm:border-0">
          <Button type="submit" loading={loading} size="lg" className="w-full">
            {isEdit ? 'Save changes' : 'Add expense'}
            {!isEdit && numAmount > 0 && ` · ${formatCurrency(numAmount, currency)}`}
          </Button>
        </div>
      </form>

      <PendingCashPrompt
        saved={pendingSaved}
        onLater={() => router.push(returnTo || routes.group(groupId))}
        onGoToCash={() => router.push(routes.cash(groupId, pendingSaved?.currency))}
      />
    </>
  );
}
