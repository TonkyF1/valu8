/**
 * UK trade-market indicators used to nudge Valu8's part-exchange (trade-in) figure. See docs/market-data.md.
 * Replace MARKET_DATA with the daily JSON from the market research bot (same shape). Only the trade figure uses it.
 *
 * 2026-12-17 update (data only, no pricing change): the age-band trade moves and the usual move are unchanged.
 * The research bot's Cap HPI fuel-specific trade moves (3yr: all -3.5, petrol -4.3, diesel -4.6, hybrid -2.8, ev -0.9)
 * are kept in notes, NOT in trade_index_change_mom_pct_by_fuel: that field switches on the fuel tilt in
 * marketTrade.ts, which is an engine change needing tests and a holdout backtest first.
 * "period" stays "2026-12": it is the month the Cap HPI guide describes (the bot sent "2026-11", the month it was written).
 */
import type { MarketData } from "./marketTrade.ts";

export const MARKET_DATA: MarketData = {
  "schema": 1,
  "as_of": "2026-12-17",
  "period": "2026-12",
  "sources": [
    {"id":"cap_hpi","name":"Cap HPI Car Market Overview, December 2026","short":"Cap HPI","feeds_trade":true,"url":"https://www.cap-hpi.com/wp-content/uploads/2026/11/Car-Market-Overview-December-26.pdf","note":"Dec Cap Live guide moves by age and fuel (written 24 Nov 2026); 3yr/60k -3.5% (~£730) vs usual Dec ~-2%"},
    {"id":"autotrader_rpi","name":"Autotrader Retail Price Index, November 2026","short":"Auto Trader","feeds_trade":false,"url":"https://plc.autotrader.co.uk/news-views/press-releases/used-car-retail-prices-soften-as-demand-shifts-across-the-market/","note":"Avg £17,237, -2.4% YoY lfl, -1.8% MoM; 33 days to sell, EV 25"},
    {"id":"motortrader_movers","name":"Motor Trader: Auto Trader winners and losers","short":"Auto Trader","feeds_trade":false,"url":"https://www.motortrader.com/motor-trader-news/automotive-news/auto-trader-reveals-winners-and-losers-in-used-car-market-10-12-2026","note":"Model movers, Nov"},
    {"id":"bca","name":"BCA November 2026 market update","short":"BCA","feeds_trade":false,"url":"https://www.bca.co.uk/news/used-car-values-improve-at-bca-during-november-however-the-used-market-remains-under-significant-pressure-20261209/","note":"Avg £7,382 (+1.9%, mix-driven); sales vs guide weakened in almost every band; no age-band figures published"},
    {"id":"cazana","name":"Cazana November 2026 used prices (via Motor Trader)","short":"Cazana","feeds_trade":false,"url":"https://www.motortrader.com/motor-trader-news/automotive-news/used-car-prices-fell-for-first-time-in-2026-in-november-says-cazana-14-12-2026","note":"3yr retail -0.6% (~£120) MoM; EV +0.9%, petrol -0.6%, diesel -0.9%, hybrid -1.0%"},
    {"id":"brego","name":"Brego Car Market Insight Report, November 2026 (via Motor Trade News)","short":"Brego","feeds_trade":false,"url":"https://www.motortradenews.com/electric-vehicles/evs-hybrids-dominate-november-used-car-rankings-brego/","note":"EVs 34.4 days vs market 41.7; EV avg sale price +3.3% to £24,424; overall -1.3% to £16,425"},
    {"id":"jd_power","name":"J.D. Power European residual values, November 2026","short":"J.D. Power","feeds_trade":false,"url":"https://www.jdpower.com/business/news/mmu-residual-values-decline-across-european-used-car-markets/","note":"UK BEV RV 36.5% at 36m/60,000km, +0.3pt MoM"},
    {"id":"smmt","name":"SMMT November 2026 new car registrations","short":"SMMT","feeds_trade":false,"url":"https://www.smmt.co.uk/record-ev-share-in-november-as-manufacturers-push-to-hit-targets/","note":"Avg £9,300 EV discount, pressure on residuals"}
  ],
  "trade_index_change_mom_pct": { "1y": -2.6, "3y": -3.5, "5y": -4.6, "10y": -5.0 },
  "trade_index_typical_mom_pct": { "all": -2.0, "3y": -2.0 },
  "trade_index_change_mom_pct_by_fuel": null,
  "auction_sales_vs_guide_pct": null,
  "retail_days_to_sell": { "all": 33, "ev": 25, "diesel": 46 },
  "model_movers": [
    {"make":"Porsche","model":"Boxster","fuel":null,"retail_change_pct":23.8,"source":"Auto Trader"},
    {"make":"Toyota","model":"Yaris","fuel":"petrol","retail_change_pct":16.7,"source":"Auto Trader"},
    {"make":"Renault","model":"Zoe","fuel":"ev","retail_change_pct":16.3,"source":"Auto Trader"},
    {"make":"Jaguar","model":"E-Pace","fuel":"diesel","retail_change_pct":-21.2,"source":"Auto Trader"},
    {"make":"Vauxhall","model":"Grandland","fuel":"petrol","retail_change_pct":-20.7,"source":"Auto Trader"},
    {"make":"BYD","model":"Seal U","fuel":"hybrid","retail_change_pct":-18.1,"source":"Auto Trader"}
  ],
  "risk_flags": {
    "ev_residual_risk": true,
    "chinese_brand_residual_risk": true,
    "notes": [
      "ZEV mandate: SMMT (16 Dec) wants reform before Christmas for 2027; Politico (9 Dec) reports decision likely delayed to 2027; possible 2030 cut from 80% to ~53% (BBC, unconfirmed)",
      "Reported UK tariffs up to 45% on Chinese EVs still unconfirmed",
      "Autotrader expects up to 24 more brands, mostly Chinese, to enter the UK in 2027, similar in 2028 (Car Dealer, 17 Dec)",
      "Avg £9,300 new-EV discounting (SMMT)",
      "Offsetting: Cap HPI EV trade values most resilient (-0.9% at 3yr, +1.1% at 10yr); Chinese models top Brego fastest-sellers (Chery Tiggo 8 PHEV 20.3 days, MG4 21.7, Leapmotor B05 10.2)"
    ]
  },
  "notes": [
    "NEW: Cap HPI Dec fuel-specific trade moves (by_fuel uses 3yr/60k; HEV used for hybrid). Full grid: petrol 1y -3.6, 3y -4.3, 5y -5.0, 10y -5.0; diesel 1y -3.8, 3y -4.6, 5y -5.2, 10y -5.5; PHEV 1y -2.8, 3y -3.4, 5y -3.9, 10y -4.0; HEV 1y -2.5, 3y -2.8, 5y -2.7, 10y -1.3; BEV 1y -0.8, 3y -0.9, 5y -0.4, 10y +1.1",
    "NEW: diesel retail days to sell = 46 (Cap HPI, Q3 2026 retail data; Cap's BEV figure is 32 days vs Autotrader's 25 for Nov)",
    "Cap HPI's usual Dec move ~-2% (about -1.8% excluding 2020, 2021, 2023) is quoted for the 3yr/60k benchmark; also placed in 'all' per your request",
    "Cazana Nov retail fuel moves: EV +0.9, petrol -0.6, diesel -0.9, hybrid -1.0 (retail, not trade)",
    "BYD Seal U is a plug-in hybrid, mapped to hybrid",
    "J.D. Power: UK BEV residuals 36.5% at 36m/60,000km, +0.3pt MoM",
    "BCA still publishes no sales-vs-guide by age band; left null",
    "Fuel-specific trade moves are stored as notes only; the fuel tilt stays neutral until a backtest supports it."
  ]
};
