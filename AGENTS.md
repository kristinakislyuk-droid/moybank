<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Project rules

- Money math (conversion, monthly totals, category totals, month ranges) lives in `src/lib/finance.ts` as pure functions with tests in `src/lib/finance.test.ts`; UI only formats results — keeps the rules testable.
- Exchange rates come from the `getRates` server function (`src/lib/rates.functions.ts`): fiat from the National Bank of Belarus, BTC from public exchange prices (USD × NBRB USD rate), all as BYN per one unit; totals convert through BYN — one source, no API keys.
- Moscow Exchange share prices come from the public MOEX ISS API via `getMoexQuotes` (`src/lib/moex.functions.ts`), in rubles; stock positions store only ticker/quantity/buy price, value is computed live.
- Transaction amounts are written to `amount_exact` (8 decimals for BTC); the legacy `amount` column is filled by a database trigger — never write `amount` directly.
- Sign-ups are disabled in auth settings (single-owner app) and `require_current_password` is off, because it makes password updates fail for owners who signed in via OAuth and have no password yet.
- All user data (transactions, savings_goals, holdings, stocks, mining, wishes, debts, categories, planned_payments, recurring_items/marks, kid_capital) is read and written from the browser with the generated client under RLS (`user_id = auth.uid()`), via `src/lib/data.ts` / `src/lib/transactions.ts`; signed-in pages live under `src/routes/_authenticated/` whose layout owns the header and bottom tab bar — the session is in browser storage.
- Sign-in is password-only: `passwordSignIn` (`src/lib/auth.functions.ts`) looks up the single (oldest) owner's email server-side and returns a session the browser stores with `setSession`; Google stays as a fallback for setting or recovering the password.
- Ticking a planned payment or a monthly payment creates the linked record (expense, income, debt or kid_capital entry) and stores its id on the plan/mark row; unticking deletes that linked record — keeps totals consistent without duplicates.
- `savings_goals.kind` separates piggy banks (goal, shown in Желания), the safety cushion (cushion, Накопления) and the coin jar (coins, Желания; target may be 0).
- Receipt recognition is the authenticated `scanReceipt` server function using the Lovable AI Gateway SDK with an image resized in the browser; Excel reports are built in the browser with a dynamically imported exceljs.
- Wish photos live in the private `wish-photos` bucket under `<user_id>/…` and are shown through signed URLs.
- Parse MOEX responses in the browser-safe `src/lib/moex.ts`; keep fetching in `getMoexQuotes` and retain query data on refresh failures so temporary outages do not erase valuations.
- Money transfers call `public.transfer_money` through the browser client as the signed-in user; row locking and one database transaction keep the debit and destination credit atomic under RLS.
- Transfer menus use transfer.ts; finance.ts validates prices/credits. financial-transfer.ts calls one owner-checked atomic RPC for account transfers, project payouts, stock sales and BTC withdrawals. Linked child debits and BTC withdrawals are immutable.
- Mining stores lifetime production and withdrawals separately; use atomic owner RPCs and miningBalance for holdings. Priced production tracks historical USD/BTC quotes, separate from costs; average prices weight known BTC quantities and exclude unpriced history.
- Debt issue and repayment dates are independent from the due date; closing a debt collects an editable repayment date, and historical unknown dates remain null.
- Child purchases are negative `kid_capital` entries with category and date, saved via the user-scoped `save_kid_expense` RPC to validate funds; they stay separate from household transactions. Monthly expense history uses finance.ts, excludes loans/transfers, and keeps currency totals separate.
- Child loans live in `kid_loans`; owner-checked atomic issue/return RPCs use the same per-user lock as purchases and create protected linked capital entries, so lending reduces spendable funds and repayment restores them without household transactions.
- Shared multiline controls and global text-wrapping utilities keep labels and financial values readable without horizontal overflow; transfer selectors use the shared Select rather than native single-line selects.
- Investment yield stays separate from held capital; explicit periods and received income avoid counting promises as cash.
- Mining entries are an owner-RPC ledger; triggers recalculate totals and reject negative balances or excess returns. Old aggregates keep unknown dates; restoring a miner restores credits before withdrawals and returns.
- Child transfers use the per-user lock and an atomic owner RPC; immutable linked debits prevent detached credits.
- The recycle bin archives DELETE snapshots; its RPC checks owner, tables and dependencies before atomic restoration.
- Project ledgers stay separate; finance.ts calculates cash profit, child loans and one-time repayment totals. Promises are not cash.
- China uses an owner ledger and finance.ts for shipping/savings, avoiding double household debits.
- Paid plans update linked expenses atomically; chosen monthly copies start unpaid and future months remain accessible.
- Section names use owner settings; analytics uses owner-scoped ledgers with pure calculations in finance.ts and shared AnalyticsCharts views. Historical trends use recorded dates only; investment valuations stay current snapshots because price history is not stored.
- Stock purchases atomically debit a liquid source, add shares and one expense, and pay the selected matching plan.
- Stock dividends keep historical ticker, quantity, per-share payout and actual ruble receipts in an owner-scoped ledger, separate from valuations and household transactions; deletes use the recycle bin.
- Passkeys use SimpleWebAuthn with required verification, origin/RP binding and single-use challenges; verified assertions alone mint sessions. Prepare requests before the device gesture and require a top-level browser; biometric material stays on device.
