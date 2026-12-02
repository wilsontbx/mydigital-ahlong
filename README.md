# Ahlong

Split trip and household expenses with friends: who paid, who owes what, reports, and a cash
tracker for spending cash abroad. Built with Next.js, Firebase (Auth + Firestore) and Tailwind CSS.

## Setup

1. Install dependencies:

   ```bash
   npm install
   ```

2. Create `.env.local` (or `.env`) with your Firebase web app config (Firebase console → Project settings →
   Your apps). These are the browser-side keys, safe to ship; never commit service-account keys.

   ```bash
   NEXT_PUBLIC_FIREBASE_API_KEY=
   NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN=
   NEXT_PUBLIC_FIREBASE_PROJECT_ID=
   NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET=
   NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID=
   NEXT_PUBLIC_FIREBASE_APP_ID=
   ```

3. Run it: `npm run dev`, then open http://localhost:3000.

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Development server |
| `npm run build` / `npm start` | Production build / serve it |
| `npm run lint` | ESLint |
| `npm test` | Unit tests (Vitest) for the money, split, cash and report logic |
| `npm run test:rules` | Security-rule tests against the Firestore emulator (needs Java 21; uses a `demo-` project, never real data) |
| `npm run deploy:rules -- --project <id>` | Publish `firestore.rules` (run `npx firebase login` once first) |

GitHub Actions ([`.github/workflows/ci.yml`](.github/workflows/ci.yml)) runs the typecheck, lint, unit
tests and rule tests on every push and pull request.

## Data model

Defined in [`src/lib/types/index.ts`](src/lib/types/index.ts):

```
invites/{code}                               invite code → group (create-only)
groups/{groupId}                             group, members (active or 'left')
  expenses/{expenseId}                       one expense
  members/{uid}/cashEntries/{entryId}        your cash top-ups — private to you
```

- **Money is stored in whole minor units** (RM9.30 → `930`, ¥920 → `920`). The decimals per
  currency come from a fixed table in [`money.ts`](src/lib/utils/money.ts) — changing an entry
  changes the meaning of stored amounts. The converters in
  [`converters.ts`](src/lib/firebase/converters.ts) are the only place that deals with minor
  units; the rest of the app works in normal decimal amounts.
- **An expense keeps its split as entered** (`equal` / `exact` amounts / `percent`) plus `base`:
  the amount and each person's share in the group currency. `base` is `null` while a foreign
  cash expense waits for the payer's cash rate; it's then left out of totals and balances.
- **Balances and totals aren't stored** — they're calculated from the expenses' shares
  ([`expenseMath.ts`](src/lib/utils/expenseMath.ts)).
- **Cash rates:** cards are charged in the group currency, so only cash needs a rate — the payer's
  own average cash rate from their top-ups. When it changes, their cash expenses are re-priced
  ([`cashWallet.ts`](src/lib/utils/cashWallet.ts)).

Security rules live in [`firestore.rules`](firestore.rules): members only see their groups, you join
by adding only yourself with the invite code, and cash entries are private to their owner. They're
tested in [`rules/firestore.rules.test.ts`](rules/firestore.rules.test.ts).

## Project layout

```
src/app/          pages (App Router)
src/components/   UI, by feature (expenses, cash, reports, groups, ui)
src/lib/
  firebase/       Firebase setup, auth, converters
  hooks/          live data (useLiveQuery / useLiveDoc underneath)
  services/       writes (expenses, groups, cash)
  utils/          pure logic — money, splits, cash, reports (with *.test.ts beside them)
```
