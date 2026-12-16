# Valu8 Trade

Plan for regular buyers and sellers: £29/month (founding price, 30-day trial once per account) or a £6.99 day pass (24h, 100 valuations).

- Rules (limits, fair use, data-swap credit rule, CSV parsing) live only in `supabase/functions/_shared/tradePlan.ts` (pure; the site and tests import it too).
- Server checks: `_shared/tradeServer.ts` (`tradeGate` before a trade-mode lookup/valuation, `recordTradeUse` after a priced one). Trade mode in `lookup-vehicle` / `analyse-vehicle` is `trade: true` in the body: the quick (no-AI) price path, signed-in plan holders only, nothing saved.
- Billing: `trade` function (status, checkout, portal, agree). Prices only from env `STRIPE_PRICE_TRADE_MONTHLY` / `STRIPE_PRICE_TRADE_DAYPASS`; unset = early-access mode. `stripe-webhook` hands Trade objects to `_shared/tradeBilling.ts` before any Premium logic.
- Data swap: deals and proof (private bucket `trade-proofs`, `<user>/<batch>/<file>`) are written by the user under RLS; `trade-admin` reviews, grants free months (10+ verified deals sent in a UK calendar month, max 6; subscribers get `trial_end` pushed a month, others a month of access) and deletes proof 30 days after review.
- The buyer PDF (`src/lib/trade/buyerPdf.ts`) never shows the trade figure.
