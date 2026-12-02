'use client';

import { useState, type FormEvent } from 'react';
import toast from 'react-hot-toast';
import Modal from '@/components/ui/Modal';
import Button from '@/components/ui/Button';
import Input from '@/components/ui/Input';
import Select from '@/components/ui/Select';
import TripDayPicker, { defaultTripDay } from '@/components/ui/TripDayPicker';
import { addCashEntry } from '@/lib/services/cashService';
import { getCurrencyInfo } from '@/lib/utils/currencies';
import { formatCurrency } from '@/lib/utils/currency';
import type { CashPocket } from '@/lib/utils/cashWallet';
import { amountStep } from '@/lib/utils/money';
import { formatRate } from '@/lib/utils/cashWallet';
import { todayISO, tripDayLabel } from '@/lib/utils/dateFormat';

export type CashModalMode = 'topup' | 'count';

interface CashEntryModalProps {
  mode: CashModalMode | null;
  onClose: () => void;
  groupId: string;
  /** You — recorded as who added the entry. */
  userId: string;
  /** The wallet's owner: yours, or whoever shared theirs with you. */
  walletId: string;
  groupCurrency: string;
  /** Currencies to offer: the group's, ones with rates, and ones already in the wallet. */
  currencies: string[];
  pockets: CashPocket[];
  defaultCurrency?: string;
  /** Trip dates (yyyy-MM-dd): when set, the top-up's day is picked from the trip's days. */
  tripStart?: string;
  tripEnd?: string;
  /** Called after a top-up is saved, e.g. to convert expenses waiting for this currency's rate. */
  onTopupSaved?: (topup: { currency: string; amount: number; cost?: number }) => void;
}

const parse = (v: string) => {
  const n = parseFloat(v);
  return Number.isFinite(n) ? n : NaN;
};

/** Wrapper so the form remounts (and resets) every time the modal opens. */
export default function CashEntryModal(props: CashEntryModalProps) {
  return (
    <Modal
      isOpen={props.mode !== null}
      onClose={props.onClose}
      title={props.mode === 'count' ? 'Count your cash' : 'Add cash'}
    >
      {props.mode && <CashEntryForm key={props.mode} {...props} mode={props.mode} />}
    </Modal>
  );
}

function CashEntryForm({
  mode, onClose, groupId, userId, walletId, groupCurrency, currencies, pockets, defaultCurrency, onTopupSaved, tripStart, tripEnd,
}: CashEntryModalProps & { mode: CashModalMode }) {
  const [currency, setCurrency] = useState(defaultCurrency || currencies[0] || groupCurrency);
  const [amount, setAmount] = useState('');
  const [cost, setCost] = useState('');
  const [note, setNote] = useState('');
  const today = todayISO();
  const hasTrip = !!tripStart && !!tripEnd;
  // Which day you got the cash: a trip day (today if you're on the trip), else any past date
  const [date, setDate] = useState(hasTrip ? defaultTripDay(tripStart!, tripEnd!) : today);
  const [saving, setSaving] = useState(false);
  const [pickingDate, setPickingDate] = useState(false);
  const [showNote, setShowNote] = useState(false);

  const isForeign = currency !== groupCurrency;
  const tracked = pockets.find((p) => p.currency === currency)?.balance ?? 0;
  const num = parse(amount);
  const numCost = parse(cost);
  const valid = mode === 'count' ? num >= 0 : num > 0 && !!date && (hasTrip || date <= today);
  // Counting: the gap between what's tracked and what's really there
  const diff = mode === 'count' && valid ? Math.round((num - tracked) * 100) / 100 : 0;
  const rate = mode === 'topup' && isForeign && num > 0 && numCost > 0 ? num / numCost : null;

  const options = currencies.map((code) => ({
    value: code, label: code, hint: getCurrencyInfo(code)?.name, icon: getCurrencyInfo(code)?.flag,
  }));

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!valid) return;
    if (mode === 'count' && Math.abs(diff) < 0.005) {
      toast.success('Spot on — your cash matches');
      onClose();
      return;
    }
    setSaving(true);
    try {
      await addCashEntry(groupId, walletId, mode === 'topup'
        ? {
            type: 'topup', currency, amount: num,
            cost: isForeign && numCost > 0 ? { currency: groupCurrency, amount: numCost } : null,
            note: note.trim() || undefined,
            date,
            by: userId,
          }
        : {
            type: 'adjust', currency, amount: diff, cost: null,
            note: note.trim() || (diff < 0 ? 'Untracked spending' : 'Found extra cash'),
            date: today,
            by: userId,
          });
      toast.success(mode === 'topup' ? `Added ${formatCurrency(num, currency)}` : 'Cash updated');
      onClose();
      if (mode === 'topup') onTopupSaved?.({ currency, amount: num, cost: isForeign && numCost > 0 ? numCost : undefined });
    } catch {
      toast.error('Couldn’t save. Please try again.');
      setSaving(false);
    }
  };

  const numberCls = 'min-w-0 w-full bg-transparent font-bold tracking-tight text-fg tabular-nums outline-none placeholder:text-fg-subtle [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none';

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      {/* The money: currency and amount together, plus (top-up, foreign) what it cost — like the expense form */}
      <div className="rounded-2xl bg-accent-soft px-4 py-4">
        <label htmlFor="cash-amount" className="block text-xs font-semibold text-accent mb-1">
          {mode === 'count' ? 'Cash you have right now' : 'Cash you got'}
        </label>
        <div className="flex items-center gap-2">
          <Select compact aria-label="Currency" value={currency} onChange={setCurrency} options={options} className="shrink-0" />
          <input
            id="cash-amount"
            type="number"
            inputMode="decimal"
            step={amountStep(currency)}
            min={mode === 'count' ? '0' : amountStep(currency)}
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="0"
            autoFocus
            required
            className={`${numberCls} text-3xl`}
          />
        </div>

        {mode === 'count' && (
          <p className="mt-1 text-xs text-fg-muted tabular-nums">Tracked: {formatCurrency(tracked, currency)}</p>
        )}

        {mode === 'topup' && isForeign && (
          <div className="mt-3 pt-3 border-t border-accent-line/20">
            <label htmlFor="cash-cost" className="flex items-center gap-2 text-sm text-fg-2">
              <span className="shrink-0">It cost</span>
              <span className="shrink-0 font-semibold text-fg-muted">{groupCurrency}</span>
              <input
                id="cash-cost"
                type="number"
                inputMode="decimal"
                step={amountStep(groupCurrency)}
                min="0"
                value={cost}
                onChange={(e) => setCost(e.target.value)}
                placeholder="0.00"
                className={`${numberCls} text-lg`}
              />
            </label>
            <p className="mt-1 text-xs text-fg-muted tabular-nums">
              {rate ? `1 ${groupCurrency} = ${formatRate(rate)} ${currency}, fees included` : 'Include ATM or exchange fees'}
            </p>
          </div>
        )}
      </div>

      {mode === 'count' && valid && Math.abs(diff) >= 0.005 && (
        <p className={`rounded-xl px-3 py-2 text-sm ${diff < 0 ? 'bg-owe-soft text-owe' : 'bg-positive-soft text-positive'}`}>
          {diff < 0
            ? <>You have <strong>{formatCurrency(-diff, currency)}</strong> less than tracked. It’ll be recorded as untracked spending.</>
            : <>You have <strong>{formatCurrency(diff, currency)}</strong> more than tracked. It’ll be added to your cash.</>}
        </p>
      )}

      {/* The day: one line (it's usually today), the trip's days on tap */}
      {mode === 'topup' && (hasTrip ? (
        pickingDate ? (
          <fieldset>
            <legend className="block text-sm font-medium text-fg-2 mb-1.5">When did you get it?</legend>
            <TripDayPicker start={tripStart!} end={tripEnd!} selected={[date]} onSelect={(d) => { setDate(d); setPickingDate(false); }} aria-label="Day you got the cash" />
          </fieldset>
        ) : (
          <button
            type="button"
            onClick={() => setPickingDate(true)}
            className="w-full flex items-center gap-3 rounded-xl border border-line-strong px-3 py-2.5 text-left hover:bg-surface-hover transition-colors focus-ring"
          >
            <svg className="h-5 w-5 shrink-0 text-fg-muted" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden>
              <path strokeLinecap="round" strokeLinejoin="round" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
            </svg>
            <span className="flex-1 min-w-0 text-sm font-semibold text-fg truncate">{tripDayLabel(date, tripStart)}</span>
            <span className="shrink-0 text-xs font-semibold text-accent">Change</span>
          </button>
        )
      ) : (
        <Input
          label="When did you get it?"
          type="date"
          value={date}
          max={today}
          onChange={(e) => setDate(e.target.value)}
          required
        />
      ))}

      {showNote ? (
        <Input
          label="Note"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder={mode === 'topup' ? 'e.g. ATM at the airport, money changer' : 'e.g. Snacks I forgot to add'}
          maxLength={60}
          autoFocus
        />
      ) : (
        <button type="button" onClick={() => setShowNote(true)} className="text-sm font-semibold text-accent hover:underline">
          + Add a note
        </button>
      )}

      {/* The modal's ✕ (and tapping outside) cancels — one button is enough here */}
      <Button type="submit" loading={saving} disabled={!valid} size="lg" className="w-full">
        {mode === 'topup'
          ? `Add${num > 0 ? ` ${formatCurrency(num, currency)}` : ' cash'}`
          : 'Update cash'}
      </Button>
    </form>
  );
}
