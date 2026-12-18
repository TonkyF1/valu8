// Valu8 Blog: UK car news, price changes, market intelligence & buying/selling guides.
// Node-safe and dependency-free (no React/DOM/import.meta) so vite.config.ts, sitemap.ts and tests import it directly.

export type BlogCategory =
  | "Market & Prices"
  | "New & Used"
  | "Buying & Selling"
  | "Rare & Classic"
  | "Parts & Running Costs";

export const BLOG_CATEGORIES: readonly BlogCategory[] = [
  "Market & Prices",
  "New & Used",
  "Buying & Selling",
  "Rare & Classic",
  "Parts & Running Costs",
] as const;

export type BlogTable = {
  caption?: string;
  headers: string[];
  rows: string[][];
};

export type BlogSection = {
  h2: string;
  /** Paragraphs support markdown-style internal links: [Anchor Text](/path). */
  paragraphs: string[];
  bullets?: string[];
  table?: BlogTable;
  callout?: { label: string; text: string };
};

export type BlogLink = { label: string; to: string };
export type BlogSource = { label: string; url: string };

export type BlogPost = {
  slug: string;
  path: string;
  title: string;
  seoTitle: string;
  description: string;
  category: BlogCategory;
  featured?: boolean;
  publishedIso: string;
  updatedIso: string;
  publishedLabel: string;
  readingMinutes: number;
  image: string;
  imageAlt: string;
  excerpt: string;
  keyTakeaways: string[];
  sections: BlogSection[];
  relatedValueLinks: BlogLink[];
  relatedGuideLinks: BlogLink[];
  sources: BlogSource[];
};

export const BLOG_INDEX_H1 = "UK car news, price moves & market intelligence";
export const BLOG_INDEX_TITLE = "UK Car News, Used Car Prices & Market Blog | Valu8";
export const BLOG_INDEX_DESCRIPTION =
  "UK used car market news, monthly price moves, days to sell, EV residual shifts, rare & classic values, parts costs and practical buying & selling guides.";

/** Verified 18 Dec 2026 UK automotive market snapshot powering the /blog lead strip. */
export const UK_MARKET_SNAPSHOT = {
  updatedIso: "2026-12-18",
  updatedLabel: "18 Dec 2026",
  headlineStats: [
    { label: "3yr Trade Move (Dec)", value: "-3.5%", detail: "Cap HPI vs -2.0% typical Dec", tone: "down" as const },
    { label: "Avg Days to Sell", value: "34 days", detail: "EVs 26d · Diesels 40d (Autotrader)", tone: "neutral" as const },
    { label: "Avg UK Retail Price", value: "£17,237", detail: "-2.4% YoY like-for-like (Autotrader, Nov)", tone: "down" as const },
    { label: "BoE Base Rate & GfK", value: "4.0%", detail: "Held 5–4 · Major purchase -19", tone: "neutral" as const },
  ],
  moversUp: [
    { name: "Porsche Boxster", fuel: "Petrol", move: "+23.8%", to: "/value/porsche-boxster" },
    { name: "Toyota Yaris", fuel: "Petrol", move: "+16.7%", to: "/value/toyota-yaris" },
    { name: "Renault Zoe", fuel: "EV", move: "+16.3%", to: "/value/renault" },
  ],
  moversDown: [
    { name: "Jaguar E-Pace", fuel: "Diesel", move: "-21.2%", to: "/value/jaguar-e-pace" },
    { name: "Vauxhall Grandland", fuel: "Petrol", move: "-20.7%", to: "/value/vauxhall" },
    { name: "BYD Seal U", fuel: "Hybrid", move: "-18.1%", to: null as string | null },
  ],
} as const;

export const BLOG_POSTS: BlogPost[] = [
  {
    slug: "uk-used-car-market-december-2026-prices-days-to-sell-movers",
    path: "/blog/uk-used-car-market-december-2026-prices-days-to-sell-movers",
    title: "UK Used Car Market: December 2026 Prices, Days to Sell & Biggest Movers",
    seoTitle: "UK Used Car Prices: Dec 2026 Market & Movers | Valu8",
    description: "December 2026 UK car market briefing: Cap HPI trade drops (-2.6% to -5.0%), Autotrader 34-day sell speed, BoE 4% rate hold and biggest price movers.",
    category: "Market & Prices",
    featured: true,
    publishedIso: "2026-12-18",
    updatedIso: "2026-12-18",
    publishedLabel: "18 Dec 2026",
    readingMinutes: 6,
    image: "/blog/uk-market-dec-2026.webp",
    imageAlt: "Modern UK hatchbacks and saloons parked on a dark concrete forecourt at dusk",
    excerpt: "Trade values fell harder than usual entering December (-3.5% at 3 years vs the typical -2.0%), used EVs are shifting in 26 days while diesels sit for 40, and the Bank of England held rates at 4.0%.",
    keyTakeaways: [
      "Cap HPI December trade values fell 2.6% at 1 year, 3.5% at 3 years, 4.6% at 5 years and 5.0% at 10 years — deeper than December's usual ~2.0% seasonal drop.",
      "Autotrader's December speed data shows used cars averaging 34 days to sell overall, while EVs clear in 26 days (22 days for 5–10yr EVs) compared with 40 days for diesels.",
      "Biggest retail movers: Porsche Boxster (+23.8%), Toyota Yaris petrol (+16.7%) and Renault Zoe EV (+16.3%) led gains; Jaguar E-Pace diesel (-21.2%), Vauxhall Grandland (-20.7%) and BYD Seal U (-18.1%) fell sharpest.",
      "Macro headwinds remain real: the Bank of England held base rate at 4.0% (5–4 vote) on 17 December, and GfK's major-purchase index slipped 2 points to -19.",
    ],
    sections: [
      {
        h2: "Trade values dropped faster than a typical December",
        paragraphs: [
          "December is normally a softer month for UK trade-in values as dealers trim forecourt stock before Christmas. In a typical December, Cap HPI's 3-year/60,000-mile benchmark moves by roughly -2.0%. For December 2026, it dropped -3.5% (around £730 on a typical 3-year car), with older age bands absorbing steeper reductions.",
          "If you are part-exchanging a car this month, that gap matters. Dealers price trade-ins off live wholesale guides, so offers on 5- to 10-year-old petrol and diesel cars are noticeably sharper than they were in early autumn. Before stepping onto a forecourt, the [£2.99 Premium Report](/pricing) shows your private-sale, part-exchange and dealer figures side by side, so you can judge any trade-in offer against all three — or start with a [quick free estimate](/valuation/new).",
        ],
        table: {
          caption: "Cap HPI December 2026 month-on-month trade value moves by age & fuel",
          headers: ["Segment", "1 year", "3 years", "5 years", "10 years"],
          rows: [
            ["All fuels (headline)", "-2.6%", "-3.5%", "-4.6%", "-5.0%"],
            ["Petrol", "-3.6%", "-4.3%", "-5.0%", "-5.0%"],
            ["Diesel", "-3.8%", "-4.6%", "-5.2%", "-5.5%"],
            ["Hybrid (HEV)", "-2.5%", "-2.8%", "-2.7%", "-1.3%"],
            ["Plug-in Hybrid (PHEV)", "-2.8%", "-3.4%", "-3.9%", "-4.0%"],
            ["Electric (BEV)", "-0.8%", "-0.9%", "-0.4%", "+1.1%"],
          ],
        },
        callout: {
          label: "What this means for sellers",
          text: "Electric trade values were the most resilient fuel type in December (-0.9% at 3 years and +1.1% at 10 years), while 5- to 10-year-old diesels took the heaviest trade cuts (-5.2% to -5.5%).",
        },
      },
      {
        h2: "Retail prices are softening slowly, but mid-age supply is tight",
        paragraphs: [
          "Forecourt asking prices have not fallen as fast as trade guides. Autotrader's November Retail Price Index put the average UK used car at £17,237 — down 2.4% year-on-year on a like-for-like basis. Cazana's November data showed 3-year retail values dipping 0.6% (around £120), with EV retail prices edging up 0.9% while petrol (-0.6%), diesel (-0.9%) and hybrid (-1.0%) eased.",
          "At the auction hall, BCA's November average rose 1.9% to £7,382, though BCA noted that headline gain was mix-driven while sales performance against guide weakened across almost every band. Meanwhile, structural supply remains tight: Autotrader forecasts the 5- to 7-year-old UK car parc is 37% smaller than in 2021 following the pandemic new-car shortfall, putting a floor under clean mid-age family cars.",
        ],
      },
      {
        h2: "Days to sell: used EVs clear two weeks faster than diesels",
        paragraphs: [
          "Autotrader's December retail speed update shows the average UK used car taking 34 days to sell (up slightly from 33 days in November). Beneath that headline average, fuel types are splitting sharply:",
        ],
        bullets: [
          "Used EVs average 26 days to sell — and older affordable EVs are even quicker, with 5–10 year EVs clearing in 22 days and 3–5 year EVs in 23 days.",
          "Used diesels now average 40 days on forecourts, giving buyers stronger negotiation leverage on diesel SUVs and saloons.",
          "MG took four of Autotrader's top eight fastest-selling used cars of 2026: the MG ZS hybrid led the UK at 18 days, followed by the MG4 EV at 20 days.",
          "Brego's November insight report echoed the same split: EVs averaged 34.4 days vs 41.7 days for the wider market, with EV average sale prices up 3.3% to £24,424.",
        ],
      },
      {
        h2: "Biggest UK price winners and losers",
        paragraphs: [
          "Auto Trader's model-level movers highlight how selective UK buyers have become. Affordable small petrol hatchbacks, value EVs and well-kept enthusiast sports cars strengthened, while higher-priced diesel SUVs and heavily discounted newer hybrids saw steep drops.",
        ],
        table: {
          caption: "Notable UK retail price movers (Auto Trader via Motor Trader)",
          headers: ["Model", "Fuel", "Retail Move", "Category"],
          rows: [
            ["Porsche Boxster", "Petrol", "+23.8%", "Enthusiast sports car"],
            ["Toyota Yaris", "Petrol", "+16.7%", "Small petrol hatchback"],
            ["Renault Zoe", "EV", "+16.3%", "Affordable used EV"],
            ["Jaguar E-Pace", "Diesel", "-21.2%", "Premium diesel SUV"],
            ["Vauxhall Grandland", "Petrol", "-20.7%", "Mid-size family SUV"],
            ["BYD Seal U", "Hybrid", "-18.1%", "New-entrant PHEV SUV"],
          ],
        },
      },
      {
        h2: "Rates, buyer confidence and what to watch into January 2027",
        paragraphs: [
          "On 17 December 2026, the Bank of England held base rate at 4.0% on a narrow 5–4 vote, keeping monthly PCP and HP finance costs elevated. Alongside that, GfK's major-purchase index dropped 2 points to -19 (-8 year-on-year), confirming UK households remain price-sensitive on big-ticket purchases.",
          "For private buyers, late December and early January remain strong windows to negotiate on slower-moving diesel and petrol stock — especially if you [check an advert's asking price](/check) against live UK comparables first. For sellers, listing privately in mid-January typically catches returning demand without absorbing December's wholesale haircut. Compare live model values for the [Porsche Boxster](/value/porsche-boxster), [Toyota Yaris](/value/toyota-yaris) or [Jaguar E-Pace](/value/jaguar-e-pace) on Valu8.",
        ],
      },
    ],
    relatedValueLinks: [
      { label: "Porsche Boxster values", to: "/value/porsche-boxster" },
      { label: "Toyota Yaris values", to: "/value/toyota-yaris" },
      { label: "Jaguar E-Pace values", to: "/value/jaguar-e-pace" },
      { label: "Vauxhall values", to: "/value/vauxhall" },
      { label: "Renault values", to: "/value/renault" },
    ],
    relatedGuideLinks: [
      { label: "How much is my car worth?", to: "/guides/what-is-my-car-worth" },
      { label: "Private sale vs dealer prices", to: "/guides/private-sale-vs-dealer-prices" },
    ],
    sources: [
      { label: "Cap HPI Car Market Overview (Dec 2026)", url: "https://www.cap-hpi.com/wp-content/uploads/2026/11/Car-Market-Overview-December-26.pdf" },
      { label: "Autotrader Retail Price Index (Nov 2026)", url: "https://plc.autotrader.co.uk/news-views/press-releases/used-car-retail-prices-soften-as-demand-shifts-across-the-market/" },
      { label: "Autotrader Fastest-Selling Used Cars 2026 (Motor Trade News)", url: "https://www.motortradenews.com/used-cars/mg-zs-named-fastest-selling-used-car-of-2026-at-autotrader/" },
      { label: "Auto Trader Winners & Losers (Motor Trader)", url: "https://www.motortrader.com/motor-trader-news/automotive-news/auto-trader-reveals-winners-and-losers-in-used-car-market-10-12-2026" },
      { label: "BCA November 2026 Market Update", url: "https://www.bca.co.uk/news/used-car-values-improve-at-bca-during-november-however-the-used-market-remains-under-significant-pressure-20261209/" },
    ],
  },
  {
    slug: "what-used-cars-actually-sell-for-vs-asking-prices-uk",
    path: "/blog/what-used-cars-actually-sell-for-vs-asking-prices-uk",
    title: "What Used Cars Actually Sell For vs Asking Prices in the UK",
    seoTitle: "Sold vs Asking Used Car Prices in the UK | Valu8",
    description: "Why UK classified asking prices are not sold prices: the real gap between dealer retail, private adverts and part-exchange across 93,000+ UK listings.",
    category: "Market & Prices",
    publishedIso: "2026-12-18",
    updatedIso: "2026-12-18",
    publishedLabel: "18 Dec 2026",
    readingMinutes: 5,
    image: "/blog/sold-vs-asking.webp",
    imageAlt: "White modern saloon car inside a minimalist dark architectural showroom",
    excerpt: "Classified adverts show what sellers hope to get, not what buyers actually pay. Here is how dealer retail, private asking prices and trade-in values sit apart in the UK.",
    keyTakeaways: [
      "Across more than 93,000 UK adverts analysed by Valu8, private adverts typically sit around 30% below dealer forecourt adverts for the same model, year and mileage band.",
      "Asking prices are opening bids: private cars usually transact below the advertised figure after viewing, while franchised dealers hold firmer on sticker price and move via finance or part-ex.",
      "Comparing an auction average (BCA £7,382 in Nov 2026) with a retail index (Autotrader £17,237) reflects huge differences in vehicle age, mileage and buyer protection — not just dealer margin.",
    ],
    sections: [
      {
        h2: "Why one car has three different UK market prices",
        paragraphs: [
          "Type your model into a UK classified site and you will mostly see dealer forecourt adverts. Those numbers are useful as a ceiling, but they are rarely what a private seller will bank or what a dealer will offer in part-exchange.",
          "Every used car in the UK effectively trades across three tiers at once: dealer retail (forecourt asking price), private sale (peer-to-peer transaction price), and trade / part-exchange (what a dealer or buying service pays to put the car into stock). Mixing up those three tiers is the single biggest reason sellers feel lowballed and buyers overpay.",
        ],
        table: {
          caption: "How the three UK price tiers compare for the same car",
          headers: ["Price Tier", "What's Included", "Negotiation Room", "Best Used For"],
          rows: [
            ["Dealer Retail", "Prep, warranty, Consumer Rights Act protection, finance", "Small on keen stock; higher on 40+ day diesels", "Benchmarking forecourt adverts"],
            ["Private Sale", "Sold as seen; buyer takes inspection risk", "Typically 3%–8% below asking after viewing", "Setting a realistic private sale price"],
            ["Part-Exchange / Trade", "Dealer margin, recon costs & wholesale risk", "Varies with dealer margin on the next car", "Judging trade-in & instant-buy offers"],
          ],
        },
      },
      {
        h2: "The real gap between private and dealer adverts",
        paragraphs: [
          "In Valu8's UK advert dataset (over 93,000 live UK adverts), private listings averaged roughly 30% below dealer forecourt prices for comparable model, year and mileage bands. That gap narrows on late-plate, low-mileage cars still under manufacturer warranty, and widens dramatically on older 8- to 12-year-old vehicles where dealer preparation, warranty insurance and VAT margin schemes take a bigger bite.",
          "You can see this spread clearly on Britain's highest-volume models such as the [Ford Fiesta](/value/ford-fiesta), [Volkswagen Golf](/value/volkswagen-golf) and [BMW 3 Series](/value/bmw-3-series), where identical years span thousands of pounds between a clean private sale and an approved-used forecourt.",
        ],
      },
      {
        h2: "Survivorship bias: the adverts you see are the ones that haven't sold",
        paragraphs: [
          "There is a subtle trap in browsing classified listings: well-priced cars disappear in days, while overpriced cars sit on page one for months. When you scan current listings, you are disproportionately looking at cars that buyers have already rejected at their asking price.",
          "That is why Valu8 strips out extreme outliers, accounts for mileage and MOT history, and shows you private-sale, part-exchange and dealer benchmarks side by side. If you are looking at a specific listing right now, run it through our [free advert price checker](/check) to see whether the asking price sits above or below comparable UK adverts.",
        ],
        callout: {
          label: "Buyer tip",
          text: "Before travelling to view a car, check both the private-sale value and the dealer retail benchmark. If a private seller is asking close to franchised-dealer money without a warranty, you have hard evidence to negotiate or walk away.",
        },
      },
      {
        h2: "How to price for an actual sale, not just views",
        paragraphs: [
          "If you are selling privately, start with the [£2.99 Premium Report](/pricing), which sets out your private-sale, part-exchange and dealer figures side by side for negotiating, or a [quick free estimate by reg](/valuation/new). Then price slightly above your target walk-away number to allow a polite 4%–6% negotiation buffer. Overpricing by £1,000 just to test the water usually means sitting unsold for weeks while buyers assume something is wrong with the car.",
          "For a full breakdown of how dealer margins work, read our [private sale vs dealer prices guide](/guides/private-sale-vs-dealer-prices) or [what is my car worth](/guides/what-is-my-car-worth).",
        ],
      },
    ],
    relatedValueLinks: [
      { label: "Ford Fiesta values", to: "/value/ford-fiesta" },
      { label: "Volkswagen Golf values", to: "/value/volkswagen-golf" },
      { label: "BMW 3 Series values", to: "/value/bmw-3-series" },
      { label: "All UK car values", to: "/value" },
    ],
    relatedGuideLinks: [
      { label: "Private sale vs dealer prices", to: "/guides/private-sale-vs-dealer-prices" },
      { label: "How to tell if a used car is overpriced", to: "/guides/how-to-tell-if-a-used-car-is-overpriced" },
    ],
    sources: [
      { label: "Valu8 UK Advert Dataset (93,000+ UK listings)", url: "https://valu8.uk/guides/private-sale-vs-dealer-prices" },
      { label: "Autotrader Retail Price Index (Nov 2026)", url: "https://plc.autotrader.co.uk/news-views/press-releases/used-car-retail-prices-soften-as-demand-shifts-across-the-market/" },
      { label: "BCA November 2026 Market Update", url: "https://www.bca.co.uk/news/used-car-values-improve-at-bca-during-november-however-the-used-market-remains-under-significant-pressure-20261209/" },
    ],
  },
  {
    slug: "new-vs-used-2026-ev-discounts-zev-mandate-residuals",
    path: "/blog/new-vs-used-2026-ev-discounts-zev-mandate-residuals",
    title: "New vs Used in 2026: £9,300 EV Discounts, ZEV Mandate Talks & Residuals",
    seoTitle: "New vs Used EVs 2026: Discounts & Residuals | Valu8",
    description: "SMMT's £9,300 average new-EV discount, ZEV mandate reform talks, 24 new Chinese brands coming to the UK, and why used EVs still sell in 26 days.",
    category: "New & Used",
    publishedIso: "2026-12-18",
    updatedIso: "2026-12-18",
    publishedLabel: "18 Dec 2026",
    readingMinutes: 6,
    image: "/blog/ev-discounts-2026.webp",
    imageAlt: "White electric crossover parked beside a matte-black fast charger under a dark canopy at twilight",
    excerpt: "Manufacturers are discounting new EVs by an average of £9,300 to hit UK targets, yet Cap HPI shows used EV trade values outperforming petrol and diesel this December.",
    keyTakeaways: [
      "SMMT reports average manufacturer discounts of £9,300 on new electric cars as brands push to meet UK ZEV mandate targets.",
      "Used EVs have already absorbed their steepest early depreciation: J.D. Power puts UK 36-month/60,000km BEV residuals at 36.5% (+0.3pt MoM), and Cap HPI December EV trade values fell just 0.9% at 3 years (+1.1% at 10 years).",
      "Autotrader expects up to 24 more car brands — mostly Chinese — to enter the UK over 2027–28, keeping new-car pricing competitive while used EVs clear forecourts in 26 days.",
    ],
    sections: [
      {
        h2: "Why new EV discounts are reshaping the used market",
        paragraphs: [
          "To hit UK Zero Emission Vehicle (ZEV) mandate quotas in late 2026, manufacturers have leaned heavily on deposit contributions, 0% finance and fleet incentives. According to the SMMT's November 2026 registration update, average discounts on new electric cars have reached £9,300.",
          "Whenever a brand trims £8,000–£10,000 off the transaction price of a new car, 1- to 2-year-old used examples feel the ceiling immediately: few buyers will pay £30,000 for a year-old EV if a brand-new one on a dealer finance offer costs £31,500. That new-car discounting is the primary reason nearly-new EVs have suffered sharp first-year depreciation.",
        ],
      },
      {
        h2: "The twist: 3- to 10-year-old used EVs are the fastest-selling cars in Britain",
        paragraphs: [
          "Once an electric car passes the three-year mark, the maths flips in the used buyer's favour. J.D. Power's November 2026 European residual data shows UK BEVs retaining 36.5% of list price at 36 months / 60,000km (+0.3 percentage points month-on-month). At those price points, lower energy and servicing costs make used EVs genuinely cheap transport.",
          "The result is visible across every December 2026 UK market tracker: Autotrader reports used EVs selling in just 26 days on average (22 days for 5- to 10-year-old EVs and 23 days for 3- to 5-year-old EVs), compared with 34 days for the whole market and 40 days for diesels. In Cap HPI's December trade guide, EVs dropped only 0.9% at 3 years and actually rose 1.1% at 10 years — outperforming petrol (-4.3% at 3 years) and diesel (-4.6%).",
        ],
        table: {
          caption: "UK Used EV vs Petrol & Diesel — December 2026 Snapshot",
          headers: ["Metric", "Electric (BEV)", "Petrol", "Diesel"],
          rows: [
            ["Cap HPI 3yr Dec trade move", "-0.9%", "-4.3%", "-4.6%"],
            ["Cap HPI 10yr Dec trade move", "+1.1%", "-5.0%", "-5.5%"],
            ["Cazana Nov 3yr retail move", "+0.9%", "-0.6%", "-0.9%"],
            ["Autotrader Dec days to sell", "26 days", "34 days (all)", "40 days"],
          ],
        },
      },
      {
        h2: "ZEV mandate talks and up to 24 incoming brands over 2027–28",
        paragraphs: [
          "Two big policy and supply stories sit over 2027 residuals. First, the SMMT called on 16 December for ZEV mandate reform before Christmas, while used-EV dealers have warned that cutting the 2030 target from 80% toward ~53% could unsettle buyer confidence in second-hand EVs. Second, Autotrader expects up to 24 additional brands — predominantly Chinese — to enter the UK market across 2027 and 2028, roughly 10–12 of them in 2027.",
          "Chinese models are already proving quick movers on the used market: MG took four of Autotrader's top eight fastest-selling used cars of 2026 (MG ZS hybrid at 18 days, MG4 EV at 20 days), and Brego's November fastest-sellers included the Chery Tiggo 8 PHEV (20.3 days) and MG4 (21.7 days). Still, rapid new-brand entry means buyers of brand-new models should factor in uncertain 3-year resale values.",
        ],
      },
      {
        h2: "New vs used in 2026: where the smart money sits",
        paragraphs: [
          "If you are buying new, only buy an EV if the manufacturer discount or salary-sacrifice tax saving absorbs the steep first-two-year drop. If you are buying with your own cash, the sweet spot in December 2026 is a 3- to 5-year-old EV such as a [Tesla Model 3](/value/tesla-model-3) or [Nissan Leaf](/value/nissan-leaf) where the original owner has already paid the steepest depreciation.",
          "Before buying or selling any electric car, check its live UK price band with our [electric car valuation guide](/guides/electric-car-value) or run the plate through the [£2.99 Premium Report](/pricing) to compare private, part-exchange and dealer figures (a [quick free estimate](/valuation/new) is available too).",
        ],
      },
    ],
    relatedValueLinks: [
      { label: "Tesla Model 3 values", to: "/value/tesla-model-3" },
      { label: "Nissan Leaf values", to: "/value/nissan-leaf" },
      { label: "Renault values", to: "/value/renault" },
    ],
    relatedGuideLinks: [
      { label: "Electric car value guide", to: "/guides/electric-car-value" },
      { label: "How much is my car worth?", to: "/guides/what-is-my-car-worth" },
    ],
    sources: [
      { label: "SMMT November 2026 New Car Registrations", url: "https://www.smmt.co.uk/record-ev-share-in-november-as-manufacturers-push-to-hit-targets/" },
      { label: "J.D. Power European Residual Values (Nov 2026)", url: "https://www.jdpower.com/business/news/mmu-residual-values-decline-across-european-used-car-markets/" },
      { label: "Brego Car Market Insight Report (Nov 2026)", url: "https://www.motortradenews.com/electric-vehicles/evs-hybrids-dominate-november-used-car-rankings-brego/" },
      { label: "Cap HPI Car Market Overview (Dec 2026)", url: "https://www.cap-hpi.com/wp-content/uploads/2026/11/Car-Market-Overview-December-26.pdf" },
    ],
  },
  {
    slug: "buying-selling-rare-classic-cars-uk-valuation-guide",
    path: "/blog/buying-selling-rare-classic-cars-uk-valuation-guide",
    title: "Buying & Selling Rare and Classic Cars in the UK: Why Standard Guides Miss",
    seoTitle: "Rare & Classic Car Valuations UK: Buyer Guide | Valu8",
    description: "Why standard UK book prices miss on rare, enthusiast and classic cars — how provenance, spec, MOT continuity and specialist comparables set true value.",
    category: "Rare & Classic",
    publishedIso: "2026-12-18",
    updatedIso: "2026-12-18",
    publishedLabel: "18 Dec 2026",
    readingMinutes: 5,
    image: "/blog/rare-classic-uk.webp",
    imageAlt: "Timeless silver classic sports coupe parked on a quiet misty British country road at dawn",
    excerpt: "Standard trade guides are built for 20,000-unit fleet hatchbacks. When a car is rare, analogue or collectible, spec, provenance and history move the value far more than age.",
    keyTakeaways: [
      "Enthusiast and modern-classic values can move against the wider market — the Porsche Boxster led Auto Trader's November 2026 retail risers at +23.8%.",
      "On low-volume and classic cars, transmission, factory options, rare colours and specialist service history routinely create a 30%–60% spread between identical model years.",
      "Always pair any automated valuation with DVSA MOT mileage continuity, a full history check for write-offs or imports, and recent specialist auction or dealer results.",
    ],
    sections: [
      {
        h2: "Why book prices break down on low-volume cars",
        paragraphs: [
          "Automated trade guides rely on high transaction volume. For a 2021 Ford Fiesta or Nissan Qashqai, hundreds of near-identical cars change hands every week, so age and mileage predict price with tight precision.",
          "Rare, limited-run and classic cars don't work like that. There might only be six manual examples on sale in the entire UK at once — two modified, one Cat N repaired, two with patchy history and one collector-grade car with a thick binder of specialist invoices. Averaging those six asking prices produces a meaningless middle number that undervalues the best car and flatters the worst.",
        ],
      },
      {
        h2: "Modern classics are bucking the wider market",
        paragraphs: [
          "Even in a softer December 2026 market where mainstream 5- to 10-year-old cars dropped 4.6%–5.0% in trade guides, sought-after analogue drivers' cars have held firm or climbed. Auto Trader's November movers put the [Porsche Boxster](/value/porsche-boxster) at +23.8% — a reminder that clean, well-specified sports cars dance to enthusiast demand rather than fleet depreciation curves.",
          "The same pattern holds across iconic UK enthusiast models such as the [Porsche 911](/value/porsche-911), [Land Rover Defender](/value/land-rover-defender) and [Mazda MX-5](/value/mazda-mx-5): once rust-free examples become scarce, condition and provenance dominate every other variable.",
        ],
      },
      {
        h2: "The five things that actually set a rare or classic car's value",
        paragraphs: [
          "Whether you are buying a 1990s hot hatch, a modern-classic Porsche or a low-volume performance saloon, value hinges on five verifiable checks:",
        ],
        bullets: [
          "Documented provenance: stamped service books backed by itemised specialist invoices (not just a stamp), original handbooks and spare keys.",
          "Specification & originality: manual vs automatic gearbox, factory performance packs, desirable paint/interior combinations and reversible vs irreversible modifications.",
          "Corrosion & structural MOT trail: repeated advisories for sills, subframes or brake pipes on UK roads are expensive to put right properly.",
          "Mileage continuity: consistent annual MOT mileage increments — sudden gaps or long lay-ups need explanation and recommissioning bills.",
          "Clean title & import history: check for insurance write-offs (Cat S/N/C/D), outstanding finance or unrecorded imports via a [car history check](/car-history-check).",
        ],
      },
      {
        h2: "How to price a rare car cleanly before buying or selling",
        paragraphs: [
          "Start with a [Valu8 valuation](/valuation/new) to pull the car's official DVSA MOT history and baseline UK market range — and, if you are buying or selling, the [£2.99 Premium Report](/pricing) for private, part-exchange and dealer figures side by side — then cross-check the last three sold results on UK specialist auction platforms and marque forums for the exact gearbox and trim. If you're selling, invest £150–£300 in crisp daylight photographs, an underside inspection photo set and a chronological invoice summary — serious enthusiasts pay top money for transparency.",
        ],
      },
    ],
    relatedValueLinks: [
      { label: "Porsche 911 values", to: "/value/porsche-911" },
      { label: "Porsche Boxster values", to: "/value/porsche-boxster" },
      { label: "Land Rover Defender values", to: "/value/land-rover-defender" },
      { label: "Mazda MX-5 values", to: "/value/mazda-mx-5" },
    ],
    relatedGuideLinks: [
      { label: "Check MOT & mileage history before buying", to: "/guides/check-mot-and-mileage-history-before-buying" },
      { label: "Car history check (finance & write-offs)", to: "/car-history-check" },
    ],
    sources: [
      { label: "Auto Trader Winners & Losers (Motor Trader)", url: "https://www.motortrader.com/motor-trader-news/automotive-news/auto-trader-reveals-winners-and-losers-in-used-car-market-10-12-2026" },
      { label: "Valu8 Car History & MOT Checks", url: "https://valu8.uk/car-history-check" },
    ],
  },
  {
    slug: "car-parts-mot-advisories-hidden-costs-valuation",
    path: "/blog/car-parts-mot-advisories-hidden-costs-valuation",
    title: "Car Parts, MOT Advisories & Hidden Costs: What Actually Knocks Money Off",
    seoTitle: "Car Parts & MOT Advisories: Valuation Impact UK | Valu8",
    description: "Which worn parts, MOT advisories and overdue maintenance bills actually reduce a UK car's sale value — and which cheap fixes pay for themselves.",
    category: "Parts & Running Costs",
    publishedIso: "2026-12-18",
    updatedIso: "2026-12-18",
    publishedLabel: "18 Dec 2026",
    readingMinutes: 5,
    image: "/blog/parts-mot-costs.webp",
    imageAlt: "Precision ventilated brake disc, matte alloy wheel and coilover suspension assembly in a dark studio",
    excerpt: "Minor stone chips rarely kill a deal. Overdue wet belts, four worn premium tyres, repeat suspension advisories and missing service proof knock real pounds off any offer.",
    keyTakeaways: [
      "Buyers and dealers price in retail garage repair quotes — plus a risk buffer — so a £400 unfixed fault often costs £600–£800 off your sale price.",
      "High-impact parts to check before buying or selling: timing belts / wet belts, dual-mass flywheels & clutches, matching tyres, brake discs/pads and diesel DPF/EGR systems.",
      "Short MOTs (under 3 months) and recurring corrosion or suspension advisories on the DVSA record are among the fastest triggers for steep price cuts.",
    ],
    sections: [
      {
        h2: "Why buyers deduct more than the cost of the part",
        paragraphs: [
          "When a private buyer or dealer spots an unfixed mechanical issue — a clutch biting high, an overdue cambelt, or a warning light — they don't just subtract the trade cost of the part. They subtract the independent garage labour bill plus a buffer in case the job uncovers something worse.",
          "That asymmetry works both ways: as a buyer, checking the MOT history and parts schedule gives you legitimate, evidence-backed grounds to negotiate. As a seller, fixing cheap visible items before listing almost always protects more than their cost.",
        ],
      },
      {
        h2: "The parts & maintenance bills that move UK car values most",
        paragraphs: [
          "Not every wear item matters equally. Here is how common UK parts and servicing items translate into real-world price deductions on popular family cars like the [Ford Focus](/value/ford-focus) and [Nissan Qashqai](/value/nissan-qashqai):",
        ],
        table: {
          caption: "Common UK wear items and typical buyer/dealer price impact",
          headers: ["Component / Issue", "Typical UK Garage Cost", "Valuation Impact"],
          rows: [
            ["Timing belt / wet belt overdue", "£450 – £1,200+", "Heavy — many buyers walk away immediately"],
            ["Clutch & dual-mass flywheel", "£700 – £1,400", "Heavy — deducted in full plus risk buffer"],
            ["Four worn tyres (esp. 18\"-20\" SUV)", "£350 – £800", "Moderate — instant negotiation lever"],
            ["Front & rear discs + pads", "£300 – £650", "Moderate — flagged on MOT advisories"],
            ["Diesel DPF / EGR / AdBlue fault", "£500 – £1,500+", "Heavy — adds to 40-day diesel sell times"],
            ["Fresh 12-month MOT (clean pass)", "£54.85 max fee", "High ROI — removes buyer uncertainty"],
          ],
        },
      },
      {
        h2: "Reading MOT advisories like a trade buyer",
        paragraphs: [
          "A single advisory for a slightly worn tyre or wiper blade is normal wear and tear. What actually hurts value is a pattern: the same suspension bush, oil leak or structural corrosion advisory appearing two or three years running tells a buyer the car has been run on a shoestring.",
          "When you run a [Valu8 valuation](/valuation/new), we automatically pull the official DVSA MOT history alongside your price estimate so you can spot recurring advisories and mileage jumps in seconds. For deeper detail, see our [MOT advisories and car value guide](/guides/mot-advisories-car-value).",
        ],
      },
      {
        h2: "Cheap wins before you sell — and traps to skip",
        paragraphs: [
          "Before listing a car privately, spend money only where the return is clear: put a fresh 12-month MOT on if fewer than 4 months remain, replace blown bulbs and split wiper blades, top up fluids and gather every service invoice in date order. Skip expensive full-panel resprays for minor car-park dings on sub-£8,000 cars — you rarely get the bodyshop bill back.",
          "Read our full checklist on [what lowers a car's value](/guides/what-lowers-a-cars-value) and [how to check MOT and mileage history](/guides/check-mot-and-mileage-history-before-buying).",
        ],
      },
    ],
    relatedValueLinks: [
      { label: "Ford Focus values", to: "/value/ford-focus" },
      { label: "Nissan Qashqai values", to: "/value/nissan-qashqai" },
      { label: "Vauxhall Corsa values", to: "/value/vauxhall-corsa" },
    ],
    relatedGuideLinks: [
      { label: "MOT advisories & car value", to: "/guides/mot-advisories-car-value" },
      { label: "What lowers a car's value?", to: "/guides/what-lowers-a-cars-value" },
      { label: "Check MOT & mileage history", to: "/guides/check-mot-and-mileage-history-before-buying" },
    ],
    sources: [
      { label: "DVSA MOT History Service", url: "https://www.gov.uk/check-mot-history" },
      { label: "Valu8 MOT Advisories Guide", url: "https://valu8.uk/guides/mot-advisories-car-value" },
    ],
  },
  {
    slug: "sell-used-car-privately-vs-part-exchange-uk",
    path: "/blog/sell-used-car-privately-vs-part-exchange-uk",
    title: "How to Sell a Used Car Privately vs Part-Exchange Without Losing Thousands",
    seoTitle: "Sell Privately vs Part-Exchange UK Guide | Valu8",
    description: "Private sale vs part-exchange in the UK: how much you can save, when trade-in makes sense, and how to price and hand over a car safely without losing out.",
    category: "Buying & Selling",
    publishedIso: "2026-12-18",
    updatedIso: "2026-12-18",
    publishedLabel: "18 Dec 2026",
    readingMinutes: 5,
    image: "/blog/sell-private-vs-partex.webp",
    imageAlt: "Clean modern dark grey saloon parked on a contemporary British residential driveway at twilight",
    excerpt: "With December trade guides down 2.6%–5.0%, knowing whether to sell privately or part-exchange — and how to negotiate both — can easily save £1,000+ on a mainstream car.",
    keyTakeaways: [
      "Part-exchange offers are anchored to wholesale trade guides, which fell 3.5% at 3 years and 4.6%–5.0% at 5–10 years in December 2026.",
      "Selling privately usually beats part-exchange by 10%–20% on clean, mid-price cars — often £800 to £2,500+ depending on the vehicle.",
      "If you do part-exchange, negotiate the 'cost to change' (the net cash difference), never the part-exchange figure in isolation.",
    ],
    sections: [
      {
        h2: "When selling privately pays — and when part-exchange wins",
        paragraphs: [
          "Selling privately is not automatically right for every car. On a clean, well-maintained 3- to 9-year-old car worth £5,000 to £20,000 with solid MOT history, private buyers will regularly pay £1,000–£2,500 more than a trade-in or online car-buying quote. That is especially true in months like December 2026 when wholesale trade guides have dropped faster than retail prices.",
          "Part-exchange makes more sense when your car has a costly mechanical fault, heavy bodywork damage, outstanding finance you want settled in one handover, or when the car is worth over £25,000–£30,000 where most UK buyers need dealer finance rather than cash.",
        ],
      },
      {
        h2: "Step-by-step: getting top money in a private sale",
        paragraphs: [
          "You don't need dealer tricks to achieve a strong private sale — just accurate pricing and zero surprises:",
        ],
        bullets: [
          "Anchor on real UK comparables: the £2.99 [Premium Report](/pricing) shows private, part-exchange and dealer retail side by side, which is the most useful view when negotiating a sale or trade-in. A [quick free estimate by reg](/valuation/new) gives you the private-sale baseline.",
          "Price with a modest negotiation buffer: list 4%–6% above your walk-away figure so buyers feel they won a deal without scaring away search clicks.",
          "Photograph properly: 15–20 sharp landscape photos in dry daylight — all four corners, wheels/tyres, dashboard with mileage and engine running, boot, and service book stamps.",
          "Be upfront on faults: disclosing a scuffed alloy or minor advisory in the advert filters out time-wasters and stops buyers trying to chip £500 off on your driveway.",
          "Take payment safely: use Faster Payments bank transfer and verify cleared funds inside your own banking app before handing over keys or completing the DVLA V5C online transfer.",
        ],
      },
      {
        h2: "How to stop losing money on a part-exchange",
        paragraphs: [
          "If convenience matters and you choose to part-exchange, never reveal your trade-in until you know the cash price of the car you are buying. Dealers frequently inflate a part-exchange allowance by £500 while refusing to discount an overpriced forecourt car.",
          "Instead, get two independent online trade quotes plus your Valu8 part-exchange figure, check the next car's asking price on our [advert price checker](/check), and compare the total cost to change across at least two dealers. For more detail, explore our condensed guides on [part-exchange vs private sale](/guides/part-exchange-vs-private-sale), [when a part-exchange offer is too low](/guides/part-exchange-offer-too-low) and [selling safely in the UK](/guides/how-to-sell-a-car-privately-safely).",
        ],
      },
    ],
    relatedValueLinks: [
      { label: "Ford Kuga values", to: "/value/ford-kuga" },
      { label: "Mercedes-Benz C-Class values", to: "/value/mercedes-benz-c-class" },
      { label: "Kia Sportage values", to: "/value/kia-sportage" },
      { label: "Hyundai Tucson values", to: "/value/hyundai-tucson" },
    ],
    relatedGuideLinks: [
      { label: "Part-exchange vs private sale", to: "/guides/part-exchange-vs-private-sale" },
      { label: "How to price a car for private sale", to: "/guides/how-to-price-a-car-for-private-sale" },
      { label: "How to sell a car privately safely", to: "/guides/how-to-sell-a-car-privately-safely" },
      { label: "Part-exchange offer too low?", to: "/guides/part-exchange-offer-too-low" },
    ],
    sources: [
      { label: "Cap HPI Car Market Overview (Dec 2026)", url: "https://www.cap-hpi.com/wp-content/uploads/2026/11/Car-Market-Overview-December-26.pdf" },
      { label: "DVLA: Tell DVLA you've sold a vehicle", url: "https://www.gov.uk/sold-bought-vehicle" },
      { label: "Valu8 Part-Exchange vs Private Sale Guide", url: "https://valu8.uk/guides/part-exchange-vs-private-sale" },
    ],
  },
];

/** Curated grouping of the 11 existing live /guides/* pages surfaced on /blog without breaking any URLs. */
export const CONDENSED_GUIDE_GROUPS: { title: string; items: { label: string; to: string; blurb: string }[] }[] = [
  {
    title: "Pricing & Valuations",
    items: [
      { label: "How much is my car worth?", to: "/guides/what-is-my-car-worth", blurb: "Private, part-ex and dealer tiers explained." },
      { label: "Private sale vs dealer prices", to: "/guides/private-sale-vs-dealer-prices", blurb: "Why UK private adverts sit ~30% below forecourts." },
      { label: "How to spot an overpriced advert", to: "/guides/how-to-tell-if-a-used-car-is-overpriced", blurb: "Check asking prices against live UK comparables." },
      { label: "Electric car values", to: "/guides/electric-car-value", blurb: "Battery health, range and used EV depreciation." },
    ],
  },
  {
    title: "Selling & Part-Exchange",
    items: [
      { label: "Part-exchange vs private sale", to: "/guides/part-exchange-vs-private-sale", blurb: "How much convenience really costs." },
      { label: "How to price for a private sale", to: "/guides/how-to-price-a-car-for-private-sale", blurb: "Setting asking price and negotiation room." },
      { label: "Part-exchange offer too low?", to: "/guides/part-exchange-offer-too-low", blurb: "How to challenge a weak trade-in quote." },
      { label: "How to sell privately safely", to: "/guides/how-to-sell-a-car-privately-safely", blurb: "Viewings, bank transfers and V5C handover." },
    ],
  },
  {
    title: "MOT, History & Value Drops",
    items: [
      { label: "Check MOT & mileage history", to: "/guides/check-mot-and-mileage-history-before-buying", blurb: "Spotting clocked cars and long lay-ups." },
      { label: "MOT advisories & car value", to: "/guides/mot-advisories-car-value", blurb: "Which advisories knock money off an offer." },
      { label: "What lowers a car's value?", to: "/guides/what-lowers-a-cars-value", blurb: "Service gaps, owners, paintwork and write-offs." },
    ],
  },
];

export function findBlogPost(slug?: string): BlogPost | undefined {
  if (!slug) return undefined;
  return BLOG_POSTS.find((p) => p.slug === slug);
}

// ---------- Build-time prerender HTML & JSON-LD (Node-safe, dependency-free) ----------

const SITE = "https://valu8.uk";

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function renderInlineHtml(text: string): string {
  const parts: string[] = [];
  let last = 0;
  for (const m of text.matchAll(/\[([^\]]+)\]\(([^)]+)\)/g)) {
    const idx = m.index ?? 0;
    if (idx > last) parts.push(esc(text.slice(last, idx)));
    parts.push('<a href="' + esc(m[2]) + '">' + esc(m[1]) + '</a>');
    last = idx + m[0].length;
  }
  if (last < text.length) parts.push(esc(text.slice(last)));
  return parts.join("");
}

export const BLOG_ARTICLE_JSONLD_ID = "blog-article-jsonld";

export function blogPostJsonLd(post: BlogPost): string {
  return JSON.stringify({
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: post.title,
    description: post.description,
    image: SITE + post.image,
    datePublished: post.publishedIso,
    dateModified: post.updatedIso,
    articleSection: post.category,
    inLanguage: "en-GB",
    author: { "@type": "Organization", name: "Valu8", url: SITE + "/" },
    publisher: {
      "@type": "Organization",
      name: "Valu8",
      url: SITE + "/",
      logo: { "@type": "ImageObject", url: SITE + "/logo-v2.png" },
    },
    mainEntityOfPage: { "@type": "WebPage", "@id": SITE + post.path },
  }).replace(/</g, "\\u003c");
}

export function blogIndexBodyHtml(): string {
  const statsHtml = UK_MARKET_SNAPSHOT.headlineStats
    .map((s) => "<li><strong>" + esc(s.label) + ": " + esc(s.value) + "</strong> — " + esc(s.detail) + "</li>")
    .join("");
  const postsHtml = BLOG_POSTS.map(
    (p) =>
      '<article><h3><a href="' + esc(p.path) + '">' + esc(p.title) + "</a></h3><p>" + esc(p.category) + " · " + esc(p.publishedLabel) + " · " + p.readingMinutes + " min read</p><p>" + esc(p.excerpt) + "</p></article>",
  ).join("");
  const guidesHtml = CONDENSED_GUIDE_GROUPS.map(
    (g) =>
      "<h3>" + esc(g.title) + "</h3><ul>" + g.items.map((i) => '<li><a href="' + esc(i.to) + '">' + esc(i.label) + "</a> — " + esc(i.blurb) + "</li>").join("") + "</ul>",
  ).join("");
  return '<main id="main"><h1>' + esc(BLOG_INDEX_H1) + "</h1><p>" + esc(BLOG_INDEX_DESCRIPTION) + '</p><p><a href="/">Get a full valuation report — £2.99</a> · <a href="/valuation/new">Or run a quick free estimate — no email needed</a></p><section><h2>UK Market &amp; Price Snapshot (' + esc(UK_MARKET_SNAPSHOT.updatedLabel) + ")</h2><ul>" + statsHtml + "</ul></section><section><h2>Latest UK Car News &amp; Articles</h2>" + postsHtml + "</section><section><h2>Essential Valuation &amp; Selling Guides</h2>" + guidesHtml + "</section></main>";
}

export function blogPostBodyHtml(post: BlogPost): string {
  const takeawaysHtml = post.keyTakeaways.map((t) => "<li>" + esc(t) + "</li>").join("");
  const sectionsHtml = post.sections
    .map((s) => {
      const ps = s.paragraphs.map((p) => "<p>" + renderInlineHtml(p) + "</p>").join("");
      const ul = s.bullets ? "<ul>" + s.bullets.map((b) => "<li>" + renderInlineHtml(b) + "</li>").join("") + "</ul>" : "";
      const tbl = s.table
        ? "<table>" + (s.table.caption ? "<caption>" + esc(s.table.caption) + "</caption>" : "") + "<thead><tr>" + s.table.headers.map((h) => "<th>" + esc(h) + "</th>").join("") + "</tr></thead><tbody>" + s.table.rows.map((r) => "<tr>" + r.map((c) => "<td>" + esc(c) + "</td>").join("") + "</tr>").join("") + "</tbody></table>"
        : "";
      const callout = s.callout ? "<blockquote><strong>" + esc(s.callout.label) + ":</strong> " + esc(s.callout.text) + "</blockquote>" : "";
      return "<section><h2>" + esc(s.h2) + "</h2>" + ps + ul + tbl + callout + "</section>";
    })
    .join("");
  const relatedVals = post.relatedValueLinks.map((l) => '<li><a href="' + esc(l.to) + '">' + esc(l.label) + "</a></li>").join("");
  return '<main id="main"><article><p><a href="/blog">Valu8 Blog</a> · ' + esc(post.category) + " · " + esc(post.publishedLabel) + "</p><h1>" + esc(post.title) + "</h1><p>" + esc(post.excerpt) + '</p><img src="' + esc(post.image) + '" alt="' + esc(post.imageAlt) + '" /><ul>' + takeawaysHtml + "</ul>" + sectionsHtml + '<section><h2>Check live UK car values</h2><ul>' + relatedVals + '</ul><p><a href="/">Get a full valuation report — £2.99</a> · <a href="/valuation/new">Or run a quick free estimate — no email required</a></p></section><section><h2>Discussions</h2><p>Join the discussion on this article.</p></section></article></main>';
}
