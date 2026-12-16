/**
 * UK trade-market indicators used to nudge Valu8's part-exchange (trade-in) figure. See docs/market-data.md.
 * Replace MARKET_DATA with the daily JSON from the market research bot (same shape). Only the trade figure uses it.
 */
import type { MarketData } from "./marketTrade.ts";

export const MARKET_DATA: MarketData = {
  "schema": 1,
  "as_of": "2026-12-16",
  "period": "2026-12",
  "sources": [
    { "id": "cap_hpi", "name": "Cap HPI December 2026 car market overview", "short": "Cap HPI", "feeds_trade": true, "url": "https://www.cap-hpi.com/wp-content/uploads/2026/11/Car-Market-Overview-December-26.pdf", "note": "3yr/60k −3.5% (~£730) against a usual December fall of ~2%; 1yr −2.6%, 5yr −4.6%, 10yr −5.0%." },
    { "id": "autotrader_rpi", "name": "Auto Trader Retail Price Index, November 2026", "short": "Auto Trader", "url": "https://plc.autotrader.co.uk/news-views/press-releases/used-car-retail-prices-soften-as-demand-shifts-across-the-market/", "note": "Avg £17,237, −2.4% YoY like-for-like, −1.8% MoM, 33 days to sell. EV £25,473 +4.8% YoY, 25 days; petrol £14,515 −2.8%; diesel £13,647 −2.7%, demand −28.4%. 10–15-year-olds the only age band rising (+3.4%)." },
    { "id": "motortrader_movers", "name": "Motor Trader: Auto Trader winners and losers, 10 Dec 2026", "short": "Auto Trader via Motor Trader", "url": "https://www.motortrader.com/motor-trader-news/automotive-news/auto-trader-reveals-winners-and-losers-in-used-car-market-10-12-2026" },
    { "id": "cazana", "name": "Cazana via Turning Circle, November 2026", "short": "Cazana", "url": "https://turningcircle.co.uk/used-car-prices-first-monthly-fall-november-2026/", "note": "3yr advertised prices −0.6% MoM." },
    { "id": "bca", "name": "BCA November 2026 market update", "short": "BCA", "url": "https://www.bca.co.uk/news/used-car-values-improve-at-bca-during-november-however-the-used-market-remains-under-significant-pressure-20261209/", "note": "Avg £7,382 (+1.9%), mix-driven not demand. Sales versus guide worse in almost every band, older cars weakest (no figures given)." },
    { "id": "smmt", "name": "SMMT (via market research briefing)", "short": "SMMT", "url": "", "note": "Average £9,300 EV new-car discounting." }
  ],
  "trade_index_change_mom_pct": { "1y": -2.6, "3y": -3.5, "5y": -4.6, "10y": -5.0 },
  "trade_index_typical_mom_pct": { "all": -2.0 },
  "trade_index_change_mom_pct_by_fuel": null,
  "auction_sales_vs_guide_pct": null,
  "retail_days_to_sell": { "all": 33, "ev": 25 },
  "model_movers": [
    { "make": "Porsche", "model": "Boxster", "fuel": null, "retail_change_pct": 23.8, "source": "Auto Trader" },
    { "make": "Toyota", "model": "Yaris", "fuel": "petrol", "retail_change_pct": 16.7, "source": "Auto Trader" },
    { "make": "Renault", "model": "Zoe", "fuel": "electric", "retail_change_pct": 16.3, "source": "Auto Trader" },
    { "make": "Jaguar", "model": "E-Pace", "fuel": "diesel", "retail_change_pct": -21.2, "source": "Auto Trader" },
    { "make": "Vauxhall", "model": "Grandland", "fuel": "petrol", "retail_change_pct": -20.7, "source": "Auto Trader" },
    { "make": "BYD", "model": "Seal U", "fuel": "plug-in hybrid", "retail_change_pct": -18.1, "source": "Auto Trader" }
  ],
  "risk_flags": {
    "ev_residual_risk": true,
    "chinese_brand_residual_risk": true,
    "notes": ["Possible ZEV mandate cut (80% to ~53%)", "Likely tariffs on Chinese EVs", "Average £9,300 EV new-car discounting (SMMT)"]
  },
  "notes": [
    "The usual December fall (~2%) is Cap HPI's figure for 3yr/60k; no per-band norm was given, so it is used for every band.",
    "No fuel-specific trade figures were given, so the fuel tilt is neutral. Retail fuel figures are context only (already in adverts)."
  ]
};
