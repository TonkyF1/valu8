# Market data for trade (part-exchange) figures

Valu8's private-sale and dealer-retail figures come from live adverts and the daily advert harvest, so they already move with the retail market. The **part-exchange (trade-in)** figure is not observed. It is a fixed ratio: `tradeFrom(retail, private) = min(retail × 0.74, private × 0.9)` (`supabase/functions/_shared/pricing.ts`), which `coherentPricing` then keeps strictly below the private range.

`supabase/functions/_shared/marketTrade.ts` nudges **only that trade figure** using UK trade-guide data in `supabase/functions/_shared/marketData.ts`.

## What the adjustment does

1. **Excess trade move by age.** For each age band (1y, 3y, 5y, 10y): excess = this month's trade-guide change − the usual change for the month. Seed (Cap HPI, Dec 2026): 1y −2.6, 3y −3.5, 5y −4.6, 10y −5.0 against a usual December −2.0, so the excess is −0.6 / −1.5 / −2.6 / −3.0%.
2. **Interpolation.** Linear between bands by the car's age (current year − model year). Held flat below 1y and above 10y.
3. **Fuel tilt (optional).** Used only if `trade_index_change_mom_pct_by_fuel` is supplied: the fuel's trade move minus the all-fuel move, capped at ±1.5%. **The seed has no fuel-specific trade figures, so fuel is neutral.** Retail fuel figures (Auto Trader YoY prices, diesel demand −28.4%) are not a monthly trade signal and are already reflected in adverts, so they are context only.
4. **Cap.** The total is hard-capped at **±5%**.
5. **Staleness.** Full strength for 30 days after `as_of`, fading linearly to nothing at 45 days. Future-dated or undated data is ignored.
6. **No-op** when the data is missing, malformed, or the car's age is unknown.
7. **Notes only.** Model movers (e.g. Boxster +23.8% retail) and risk flags (EV and Chinese-brand residuals) are written to the reasons and never change a price.
8. **Apply.** `applyTradeFactor` runs after `coherentPricing`, rounds to £50, never lifts trade to or above the private range low (a rise that would break the ordering is limited or dropped), and never touches the private, range, ask or retail figures.

Every valuation saves the factor, before and after values, and reasons in `report.diagnostics.marketTrade`. When the trade figure actually moved, `report.tradeMarket.note` holds one quiet line that the Premium Report shows under the part-exchange figure, e.g. "Part-ex adjusted for December trade prices (Cap HPI)".

## Updating the data (daily)

Replace the `MARKET_DATA` object in `marketData.ts` with the research bot's JSON (same shape), run `deno test -A --node-modules-dir=none supabase/functions/_shared/marketTrade.test.ts` (the seed-specific assertions will need their expected numbers updating when the figures change), open a PR, and deploy `analyse-vehicle` on publish. The figures only change when a new monthly guide comes out, so in practice it's one real change per month. On other days only `as_of` moves, which keeps the fade from kicking in.

Set `as_of` to the date the figures were checked as current, and `period` to the month the trade guide describes.

## Schema

```json
{
  "schema": 1,
  "as_of": "2026-12-16",
  "period": "2026-12",
  "sources": [
    { "id": "cap_hpi", "name": "Cap HPI December 2026 car market overview", "short": "Cap HPI", "feeds_trade": true, "url": "https://…", "note": "optional free text" }
  ],
  "trade_index_change_mom_pct": { "1y": -2.6, "3y": -3.5, "5y": -4.6, "10y": -5.0 },
  "trade_index_typical_mom_pct": { "all": -2.0, "3y": -2.0 },
  "trade_index_change_mom_pct_by_fuel": { "all": -3.5, "petrol": null, "diesel": null, "hybrid": null, "ev": null },
  "auction_sales_vs_guide_pct": { "1y": null, "3y": null, "5y": null, "10y": null },
  "retail_days_to_sell": { "all": 33, "ev": 25 },
  "model_movers": [ { "make": "Porsche", "model": "Boxster", "fuel": null, "retail_change_pct": 23.8, "source": "Auto Trader" } ],
  "risk_flags": { "ev_residual_risk": true, "chinese_brand_residual_risk": true, "notes": ["…"] },
  "notes": ["…"]
}
```

- Percentages are plain numbers (−3.5 means −3.5%). Use `null` or leave a key out when a figure isn't published, and never estimate one.
- `trade_index_typical_mom_pct`: per-band usual move for the month if the guide gives it, else `all`. Without a usual move there's no excess, so no adjustment.
- `feeds_trade: true` marks the sources named in the user-facing line (max two).
- `auction_sales_vs_guide_pct` and `retail_days_to_sell` are stored for audit and future use, and aren't used in the multiplier today.
