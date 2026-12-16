// Guide pages: raw markdown sources + a tiny dependency-free parser/renderer.
// Node-safe (no React/DOM/import.meta): imported by vite.config.ts for prerendering.
import { popularModelsHtml } from "./popularModels";

export const GUIDE_SOURCES: string[] = [
  `---
slug: /guides/what-is-my-car-worth
seo_title: "How much is my car worth? UK car valuation guide | Valu8"
meta_description: "How to value your car in the UK: private-sale, part-exchange and dealer prices, what moves the figure, and a free valuation by reg in under a minute."
target_search_phrasing: "how much is my car worth", "what is my car worth UK", "car valuation", "value my car", "how much is my car worth to sell", "car valuation uk", "used car valuation"
---

# How much is my car worth? A UK car valuation guide

**The quick answer:** your car is worth what a buyer will pay for it today, and that depends on who the buyer is. Enter your reg for a [free Valu8 valuation](/valuation/new) and you get an estimated private-sale value, built from comparable UK adverts and adjusted for your car's age and mileage, plus its official DVSA MOT history. The rest of this guide explains what sits behind that number, so you can judge any valuation or offer you're given.

## Your car has three prices, not one

"What's my car worth?" sounds like it should have one answer. In reality, a used car has several prices at the same time, and which one you're looking at makes a big difference.

**1. Part-exchange (trade-in) value**
What a dealer is likely to allow for your car against another one. It's usually the lowest figure, because the dealer has to prepare the car, may add a warranty, and takes the risk of it not selling quickly.

**2. Private-sale value**
What another person is likely to pay you if you sell it yourself. Usually higher than part-exchange, but you do the work: adverts, viewings, test drives and taking payment safely.

**3. Dealer retail value**
What the same car would typically be advertised for on a forecourt. Usually the highest, because it often includes preparation, a warranty and the extra consumer rights you get when buying from a business.

A lot of disappointment comes from mixing these up. If you see similar cars on dealer forecourts and then get a part-exchange offer, the gap can feel unfair, but you're comparing two different things. In the Valu8 advert data (more than 93,000 UK adverts, November 2026), private adverts were typically about **30% below** dealer adverts for the same model, year and mileage band. See [private sale vs dealer prices](/guides/private-sale-vs-dealer-prices) for the full figures.

A free [Valu8 valuation](/valuation/new) gives you an estimated private-sale value for your reg and mileage, plus your MOT history. The optional £2.99 Premium Report adds part-exchange and dealer prices side by side, so you can see where your car sits.

## How much is my car worth to sell?

If you're selling, the figure you need depends on how you sell:

- **Selling privately:** aim for the private-sale value. Set your asking price a little above the figure you'd accept, so there's room to negotiate. Our guide to [pricing a car for private sale](/guides/how-to-price-a-car-for-private-sale) walks through it step by step.
- **Part-exchanging:** expect less than the private-sale value. Compare the whole deal, not just the allowance. See [part-exchange vs private sale](/guides/part-exchange-vs-private-sale).
- **Selling to a car-buying service:** treat any online quote as a starting point. The final offer usually follows an inspection, and it can come down if the car's condition or history isn't as described.

Whichever route you take, the asking prices of similar cars are a starting point, not a promise. Cars usually sell for a little less than their advertised price after negotiation.

## What moves your car's value

Here's how much the main factors shifted typical UK asking prices in our advert data (November 2026). Each comparison is like for like: same make and model, and the same year unless it says otherwise.

| Factor | Typical effect on asking price |
|---|---|
| Each extra year of age | about 12% lower |
| Over 80,000 miles vs under 40,000 (same year) | about 39% lower |
| Diesel vs petrol (same model and year) | about 14% lower |
| Private advert vs dealer advert | about 30% lower |

These are averages across many cars, not a rule for yours. The detail is in [what lowers a car's value most](/guides/what-lowers-a-cars-value).

**Age and mileage.** These are the big two. What matters is mileage *for the car's age*: higher-than-usual miles generally bring the value down, and genuinely low miles can push it up.

**Condition.** Scuffs, dents, kerbed wheels, worn interiors and warning lights all knock the price. A tidy, well-kept car stands out.

**Service history.** A full, documented history with invoices reassures buyers and tends to be worth paying for. Gaps raise questions.

**MOT history.** Buyers can check every past MOT for free on [GOV.UK](https://www.gov.uk/check-mot-history), including failures, advisories and recorded mileage. A clean record with mileage that rises steadily helps; repeat advisories or a mileage drop hurt. See [do MOT advisories affect my car's value?](/guides/mot-advisories-car-value)

**Specification.** Engine, trim and gearbox matter, as do options people actually look for. Performance versions can be worth a lot more than standard ones.

**Demand and timing.** Some models are simply more popular, and demand can shift with the season and local market.

**Running costs.** Things like vehicle tax and whether a car is compliant with clean air zones can affect what buyers will pay.

## Typical prices for popular models

To get a feel for the market before you value your own car, here are typical asking prices for 2018 to 2020 cars of some of the UK's most-advertised models (December 2026). Each model's page has prices for every year and by mileage.

| Model (2018 to 2020) | Median asking price | Typical range |
|---|---|---|
| [Ford Fiesta](/value/ford-fiesta) | £6,800 | £5,450 to £8,250 |
| [Vauxhall Corsa](/value/vauxhall-corsa) | £7,000 | £5,600 to £8,000 |
| [Nissan Qashqai](/value/nissan-qashqai) | £8,000 | £6,800 to £9,500 |
| [Ford Kuga](/value/ford-kuga) | £8,550 | £6,950 to £10,300 |
| [Toyota Yaris](/value/toyota-yaris) | £9,800 | £7,850 to £11,900 |
| [Kia Sportage](/value/kia-sportage) | £9,500 | £8,000 to £11,000 |
| [Volkswagen Golf](/value/volkswagen-golf) | £10,500 | £8,500 to £12,550 |
| [BMW 3 Series](/value/bmw-3-series) | £12,000 | £9,000 to £14,500 |

Typical range is the middle half of asking prices. For every other model, see [car values by model](/value).

## Why different valuation sites give different numbers

Valuation tools use different data and methods. Some lean on advertised prices, some on trade data, some on a mix. Advertised prices are asking prices, not final sale prices, so they show where the market starts rather than where every deal ends.

That's why any online figure should be treated as an estimate, not a promise. Valu8 is upfront about this: our prices are estimated from comparable UK adverts in our database, adjusted for your car's age and mileage, and each report shows a confidence level and how the figure was built. See [how Valu8 works](/how-it-works) for the detail.

## How to get a realistic number

1. **Use your exact details.** Enter your reg and accurate mileage, and add your trim if it's a higher-spec or performance version.
2. **Be honest about condition.** Adding a few photos to a Valu8 valuation lets us flag visible wear or selling points that can move the price.
3. **Check your own MOT history.** Know what buyers will see before they ask.
4. **Look at similar cars for sale near you.** Same model, year, trim and similar mileage, and note whether they're private or dealer adverts.
5. **Decide which price you need.** Selling privately? Focus on the private-sale estimate. Trading in? Focus on part-exchange, and compare the whole deal.

## Buying rather than selling?

The same logic works in reverse. If you've found a car for sale, our free [advert price checker](/check) compares the asking price with similar UK adverts and tells you whether it looks overpriced, fair or a bargain. See also [how to tell if a used car is overpriced](/guides/how-to-tell-if-a-used-car-is-overpriced).

## FAQs

**How can I find out what my car is worth for free?**
Enter your registration on Valu8 for a free estimated private-sale value and your DVSA MOT history. There's nothing to pay: guests get a limited number of free valuations each day, and a free account gives you more.

**How much is my car worth to sell privately?**
Usually close to what similar cars are advertised for privately, less a little for negotiation. A free Valu8 valuation gives you a private-sale estimate for your reg and mileage.

**Is an online car valuation accurate?**
It's an estimate. A good one uses real market data and your car's details, but the final price depends on condition, spec, location, timing and negotiation. Treat it as a well-informed starting point.

**Why is my part-exchange value lower than the price of similar cars for sale?**
Forecourt prices are dealer retail prices. They include preparation, often a warranty and the dealer's costs and margin. Your part-exchange value reflects what the dealer can pay before all of that.

**Does mileage or age matter more?**
Both matter, and they're judged together. A car with high mileage for its age will usually be worth less than the same car with typical miles.

**Is a Valu8 valuation free?**
The valuation (Essentials) is free. The Premium Report, for selling or buying, is a one-off £2.99, no subscription. Pay by card, Apple Pay or Google Pay.

---

**Want to know what your car's worth?** [Get your free Valu8 valuation](/valuation/new): an estimated private-sale price from your reg, with part-exchange and dealer prices in the optional £2.99 Premium Report.`,
  `---
slug: /guides/part-exchange-vs-private-sale
seo_title: "Part exchange vs private sale: which pays more? (UK)"
meta_description: "Part exchange or sell privately? How trade-in values are worked out, how much more a private sale typically pays, and how to decide for your car."
target_search_phrasing: "part exchange vs private sale", "is it better to part exchange or sell privately", "private sale or part exchange which pays more", "car trade in value", "trade in vs private sale"
---

# Part-exchange vs private sale: which pays more?

When you're ready to change cars, you've got two main routes for the old one. You can hand it to the dealer as part of the deal on your next car (part-exchange), or you can advertise it and sell it to another person yourself (a private sale).

Neither is always "best". A private sale usually brings in more money. Part-exchange is usually quicker and simpler. The right choice comes down to how big the gap is for your car, and how much your time and peace of mind are worth to you.

## What part-exchange actually means

With part-exchange, the dealer gives you an allowance for your current car and takes it off the price of the one you're buying. You drive in with one car and out with another, often on the same day.

The allowance tends to sit below what a private buyer would pay. That isn't the dealer being unfair. They have to prepare the car, may need to fix it, often add a warranty, and carry the risk that it sits on the forecourt for weeks. That cost comes out of the price they can give you.

## What a private sale involves

Selling privately means you set the price, write the advert, take the photos, answer messages, show people the car, handle test drives, take payment and do the paperwork. In return you're usually selling at a figure closer to what the car is genuinely worth to its next owner.

It also means you're the one dealing with time-wasters, haggling and the risk of payment scams. If you do go private, read our guide to [selling a car privately and safely](/guides/how-to-sell-a-car-privately-safely) first.

## Price: why the two figures are different

Every used car really has three prices at any moment:

- **Part-exchange** – what a dealer will allow against another car. Usually the lowest.
- **Private sale** – what another person is likely to pay you. Usually in the middle.
- **Dealer retail** – what the same car would be advertised for on a forecourt, with preparation and often a warranty. Usually the highest.

A common mistake is comparing a part-exchange offer against forecourt prices online and feeling short-changed. Those are different products. Compare your part-exchange offer with a realistic **private-sale** figure instead.

A free [Valu8 valuation](/valuation/new) gives you an estimated private-sale value for your reg and mileage, plus your MOT history. The optional £2.99 Premium Report adds part-exchange and dealer prices side by side, so you can see the gap for your car before you decide. Like any valuation, they're estimates, not a guaranteed offer.

## How dealers work out your part-exchange (trade-in) value

A dealer's part-exchange figure usually starts from what they think they can sell your car for, then takes off what it will cost them to get there:

- **Preparation and repairs:** a service, MOT work, tyres, bodywork and a valet.
- **Warranty and admin:** many dealers add a warranty and have to handle the paperwork.
- **Risk and time:** the car may sit unsold for weeks, or go to auction if it doesn't suit their forecourt.
- **Margin:** the dealer needs to make money on the car.

That's why a trade-in value is usually below a realistic private-sale price. How far below depends on the car. In the Valu8 advert data (November 2026), private adverts were typically about 30% below dealer adverts for the same model, year and mileage band, and a part-exchange offer is usually lower again. The gap was widest for cheaper cars. See [part exchange value vs private sale: the numbers](/guides/private-sale-vs-dealer-prices).

## Look at the whole deal, not just the allowance

A generous-looking part-exchange figure doesn't help you if the price of the car you're buying has quietly gone up. Before you agree anything, ask the dealer for:

1. The cash price of the car you're buying, with no part-exchange.
2. The part-exchange allowance for your car.
3. Any discount on the new car.
4. The final amount you'll pay (or borrow).

Then compare that against selling privately and paying the cash price. That tells you what part-exchange is really costing you.

## When part-exchange makes more sense

Part-exchange is often the better call when:

- You need to swap cars quickly and can't be without one.
- You'd rather not have strangers visiting your home or test-driving your car.
- The car needs work that would put private buyers off.
- There's still finance on the car and you want the dealer to handle settling it.
- The gap between the part-exchange and private-sale estimates is small.

## When a private sale makes more sense

Selling privately tends to pay off when:

- You have a few weeks and aren't in a rush.
- The car is tidy, has its paperwork and is a model people actively look for.
- The gap between the two estimates is big enough to be worth the effort.
- You're comfortable handling viewings, negotiation and payment checks.

## Don't forget the costs of selling privately

The headline gap isn't all profit. Selling privately can involve a valet, small repairs, advertising fees and plenty of your evenings and weekends. Knock a sensible amount off the private-sale estimate for those before you compare it with the part-exchange offer.

## Paperwork either way

However you sell, you'll need to tell DVLA you've sold the car. You can [tell DVLA online](https://www.gov.uk/sold-bought-vehicle), and your vehicle tax is then cancelled, with a refund for any full months remaining (see [GOV.UK: vehicle tax refunds](https://www.gov.uk/vehicle-tax-refund)). A dealer will usually guide you through this on part-exchange; in a private sale it's on you.

## How to decide in five minutes

1. Get your free private-sale estimate on [Valu8](/valuation/new). The optional £2.99 Premium Report adds a part-exchange estimate alongside it.
2. Get a written part-exchange offer from the dealer, plus the cash price of the car you're buying.
3. Take a realistic amount off the private-sale estimate for prep, ads and your time.
4. If what's left is still well ahead, consider selling privately. If not, part-exchange may be the easier win.

Already have a dealer offer that feels low? See [part-exchange offer too low? Here's what to do](/guides/part-exchange-offer-too-low).


## FAQs

**Do you always get more money selling privately?**
Not always. Private sale usually pays more, but the gap varies by car. For some in-demand cars a dealer may be keen enough to make the difference small. That's why it's worth checking both estimates for your specific car.

**Can I part-exchange a car that still has finance on it?**
Often, yes. Many dealers will settle the outstanding finance and take it off your allowance. Ask your lender for a settlement figure first so you know the numbers.

**Can I negotiate a part-exchange price?**
Yes. Knowing a realistic private-sale and part-exchange estimate for your car before you walk in gives you a sensible starting point. Just remember to negotiate on the whole deal, not only the allowance.

**Is a Valu8 valuation a guaranteed offer?**
No. Valu8 gives you estimates based on comparable UK adverts and your car's details and history. Real prices depend on condition, spec, location and timing.

---

**Ready to see the gap for your car?** [Get your free Valu8 valuation](/valuation/new) – a private-sale estimate from your reg and mileage, with part-exchange and dealer estimates in the optional £2.99 Premium Report.`,
  `---
slug: /guides/how-to-tell-if-a-used-car-is-overpriced
seo_title: "How to Tell if a Used Car Advert Is Overpriced (UK)"
meta_description: "Found a car you like? Learn how to judge whether a UK used car advert is fairly priced, what pushes prices up or down, and how to check it free."
target_search_phrasing: "how to tell if a used car is overpriced", "is this a good price for a used car", "is this car advert fair", "used car price checker UK"
---

# How to tell if a used car advert is overpriced

You've found a car that looks right. The photos are good, the mileage seems sensible, and the price is… well, is it? It's hard to know whether you're looking at a fair deal, a seller being hopeful, or something that's suspiciously cheap.

Here's a simple way to judge an advert before you pick up the phone.

## Start by comparing like with like

An asking price only means something next to genuinely similar cars. Before you compare, note down:

- Make, model and generation
- Year of registration
- Exact engine, trim and gearbox (manual and automatic are different cars for pricing)
- Fuel type and body style
- Mileage
- Whether it's a private seller or a dealer

Then look at other adverts that match as closely as you can. A 1.0 petrol manual in base trim and a top-spec automatic of the same model and year can be a long way apart in price, and that's normal.

## Remember who's selling

Dealer prices are usually higher than private prices for the same car. That's not necessarily overpricing. A dealer price often includes preparation, a fresh MOT, a warranty and the consumer rights you get when buying from a business.

A private seller's car usually comes without those extras. So a private advert priced at dealer level deserves a closer look.

## Things that genuinely push a price up

A car being above the typical asking range isn't automatically a rip-off. Higher prices can be justified by:

- Low mileage for its age
- A full, documented service history (with invoices, not just stamps)
- Recent big-ticket work, like a cambelt, clutch or new tyres all round
- Desirable options buyers actually look for
- Very good condition, inside and out
- A long MOT and no outstanding advisories

If an advert is priced high, the seller should be able to explain why. If they can't, that's useful to know when you negotiate.

## Things that should bring a price down

On the other side, look for:

- High mileage for the car's age
- Gaps or missing service history
- MOT advisories that will need fixing soon (tyres, brakes, corrosion)
- An MOT that runs out shortly
- Visible damage or wear in the photos
- Lots of previous keepers in a short time

## Check the MOT history before you go any further

The free [GOV.UK MOT history check](https://www.gov.uk/check-mot-history) shows each test result, failures, advisories and the mileage recorded at each test. It's one of the best ways to sanity-check an advert.

Look for:

- **Mileage that only goes up.** If a later test shows fewer miles than an earlier one, ask why.
- **Advisories that match the description.** If the advert says "no issues" but the last MOT flagged worn brakes and tyres, factor the cost in.
- **Gaps in testing.** A car over three years old normally needs an MOT every year ([GOV.UK: getting an MOT](https://www.gov.uk/getting-an-mot)). A gap might just mean it was off the road, but it's worth asking.

Our guide to [checking MOT and mileage history](/guides/check-mot-and-mileage-history-before-buying) goes into this in more detail.

## Be wary of prices that look too good

A price well below everything comparable is a reason to slow down, not speed up. Sometimes there's an honest explanation, like a seller who needs a quick sale. But very cheap adverts can also hide problems or be outright scams.

Red flags include:

- The seller won't let you see the car before paying a deposit
- Details in the advert don't match the MOT history or the V5C logbook
- Pressure to decide quickly, or a story about why they can't meet you
- Photos that look copied from another listing

GOV.UK has a step-by-step list of [checks to make when buying a used vehicle](https://www.gov.uk/checks-when-buying-a-used-car), including checking the details against [DVLA's vehicle information](https://www.gov.uk/get-vehicle-information-from-dvla) and making sure the logbook is genuine.

## Use the Valu8 advert check

Doing all of that by hand takes time. Valu8's free [Is this advert fair?](/check) check does the first pass for you. Copy in the details from the advert – make, model, year, mileage, asking price and whether it's a private or dealer sale – and you'll get a quick verdict on how the asking price compares with our estimated private-sale and dealer ranges for similar cars. Guests get a few free checks each day.

Want to go further? A full [Valu8 report from the reg](/valuation/new) adds the car's official DVSA MOT history and mileage record.

Both are estimates based on UK market data, not a guarantee, so treat them as a starting point for questions and negotiation. They don't replace seeing the car, a test drive, a paid history check for finance and write-offs, or a professional inspection.

## Turning it into a fair offer

If the price looks high:

1. Note the specific reasons – mileage, advisories, missing history, upcoming MOT.
2. Ask the seller what justifies the price.
3. Make a polite, specific offer based on what you've found.
4. Be ready to walk away. There's almost always another car.

## FAQs

**What counts as overpriced for a used car?**
There's no fixed rule. A car is effectively overpriced if it's asking noticeably more than similar cars with similar mileage, history and condition, and the seller can't point to a good reason for the difference.

**Why are dealer prices higher than private ones?**
Dealers usually include preparation, a warranty and often a fresh MOT, and you get stronger consumer rights buying from a business. Private sales tend to come without those, so they're usually cheaper.

**Is a cheap advert always a scam?**
No, but a price far below comparable cars is a reason to check carefully. Always see the car in person, check the MOT history and logbook, and never pay before you've done so.

**Does Valu8's advert check tell me the car is safe to buy?**
No. It compares the asking price with our estimated price ranges for similar cars. Check the official MOT history too, and you should still inspect the car, test drive it and consider a paid history check.

---

**Found a car you like?** [Check whether the advert is fair](/check) for free, or [value a car from its reg](/valuation/new).`,
  `---
slug: /guides/how-to-sell-a-car-privately-safely
seo_title: "How to Sell a Car Privately in the UK, Safely"
meta_description: "A step-by-step UK guide to selling your car privately: pricing it right, safe viewings and test drives, avoiding payment scams and telling DVLA."
target_search_phrasing: "how to sell a car privately UK", "how to sell a car privately safely", "selling a car privately tips", "car selling scams UK"
---

# How to sell a car privately in the UK, safely

Selling your car yourself usually gets you more than trading it in, but it also means you're in charge of everything: the price, the advert, the viewings, the payment and the paperwork. Done carefully, it's very manageable. Here's how to do it step by step, without taking chances.

## 1. Get the price right from the start

Price too high and the phone stays quiet. Price too low and you leave money on the table. Start with a realistic idea of what the car is worth to a private buyer, then leave a little room for haggling.

A free [Valu8 valuation](/valuation/new) gives you an estimated private-sale price for your reg and mileage. The optional £2.99 Premium Report adds a suggested asking price and a negotiation buffer. It's an estimate, so also look at similar cars for sale near you and be honest about your car's condition.

Decide your lowest acceptable price before anyone gets in touch, and keep it to yourself.

## 2. Gather your paperwork

Buyers will want to see:

- The **V5C logbook** (registration certificate)
- Service book and invoices
- Receipts for recent repairs, tyres or parts
- Finance settlement confirmation, if there was finance on the car

Your MOT history is public and free to view on [GOV.UK](https://www.gov.uk/check-mot-history), so expect buyers to check it. Read it yourself first so nothing in it catches you out.

If there's still finance on the car, settle it or talk to your lender before you sell. If your logbook is missing, sort that out with DVLA before you advertise where you can.

## 3. Prepare the car

You don't need a professional makeover, but a clean car sells better. Give it a good wash and hoover, clear out personal items, and check the basics like tyre pressures, fluids and warning lights. Small, cheap fixes can be worth doing; big repairs often aren't.

## 4. Write an honest advert

Good adverts are clear and accurate:

- Make, model, engine, trim, year and mileage
- MOT expiry date and service history
- Any known faults or advisories
- Plenty of photos in daylight, inside and out, including any marks

Being upfront about faults saves time and builds trust. It also protects you: a buyer may have a claim if a car doesn't match its advert or description, so don't overstate its condition. Citizens Advice explains buyers' rights when there's a [problem with a used car](https://www.citizensadvice.org.uk/consumer/buying-or-repairing-a-car/problems-with-a-used-car/).

A Valu8 report includes a ready-to-post advert you can edit and use as a starting point.

## 5. Handle enquiries carefully

Most buyers are genuine, but it pays to be a bit cautious:

- Keep early chats on the selling platform's own messaging where possible.
- Be wary of anyone who wants to buy without seeing the car.
- Don't share your V5C document reference number or send photos of your logbook.
- Ignore links asking you to log in to a "payment" or "delivery" site.

## 6. Keep viewings and test drives safe

- Hold viewings in daylight, ideally at your home, with someone else there.
- Keep the keys with you at all times. Never leave a buyer alone with the car with the keys in it.
- Before a test drive, ask to see their driving licence and proof that they're insured to drive your car. If they can't show it, you drive while they ride along.
- Always go with them on the test drive.
- When you swap seats, take the keys out of the ignition first.

If anything feels off, end the viewing. A genuine buyer will understand.

## 7. Take payment the safe way

This is where most scams happen. The golden rule: **don't hand over the car, keys or paperwork until the money is in your account and has cleared.**

- Check your banking app or online banking yourself. Don't rely on screenshots, texts or emails saying the payment is "pending" or "on its way".
- Be suspicious of any overpayment followed by a request to refund the difference.
- Never pay a "courier", "agent" or "insurance" fee to a buyer.
- If you take cash, count it carefully, and consider completing the sale at your bank.

If you think you've been targeted by fraud, report it to [Action Fraud](https://www.actionfraud.police.uk/) (or Police Scotland if you're in Scotland).

## 8. Complete the paperwork

Once payment has cleared:

1. Write two copies of a simple receipt with the date, price, registration, mileage, both names and addresses, and "sold as seen". You both sign, and you each keep one.
2. Give the buyer the green **new keeper** slip from the V5C, the keys and the service history.
3. [Tell DVLA you've sold the car](https://www.gov.uk/sold-bought-vehicle). You can do it online. Your vehicle tax is then cancelled and you'll get a refund for any full months left ([GOV.UK: vehicle tax refunds](https://www.gov.uk/vehicle-tax-refund)). Tax doesn't transfer, so the buyer must tax the car before driving it away.
4. Cancel or transfer your insurance, and wipe your phone and personal data from the car's infotainment and sat nav.

## Not sure private is worth it?

If you'd rather skip viewings and payment worries, compare it with trading in. Our guide to [part-exchange vs private sale](/guides/part-exchange-vs-private-sale) walks through the trade-off.

Worried about what buyers will make of your MOT history? See [do MOT advisories affect my car's value?](/guides/mot-advisories-car-value).


## FAQs

**What's the safest way to get paid for a car?**
A bank transfer you've confirmed yourself in your own banking app, with the money cleared, is generally the most straightforward. Don't release the car on the strength of a screenshot or email.

**Do I have to let buyers test drive my car?**
No, but most will want to. Check their licence and insurance first, and always go with them. If they can't prove they're insured, you can drive instead.

**What do I need to give the buyer?**
The green new keeper slip from the V5C, the keys, the service history and a signed receipt. Then tell DVLA about the sale yourself.

**How do I know what price to ask?**
Start with an estimated private-sale value, check similar adverts near you, and adjust for condition and history. A [free Valu8 valuation](/valuation/new) gives you an estimated private-sale value as a starting point, and the optional £2.99 Premium Report adds a suggested asking price.

---

**Selling soon?** [Get your free Valu8 valuation](/valuation/new) for an estimated private-sale price. The optional £2.99 Premium Report adds a suggested asking price and a ready-to-post advert.`,
  `---
slug: /guides/check-mot-and-mileage-history-before-buying
seo_title: "How to Check MOT and Mileage History Before Buying"
meta_description: "How to read a used car's MOT history before you buy: failures, advisories, gaps and mileage that goes backwards, using free GOV.UK and DVLA checks."
target_search_phrasing: "check MOT history", "check mileage history UK", "how to check if a car has been clocked", "what to check before buying a used car"
---

# How to check MOT and mileage history before buying a used car

Before you travel to see a used car, there's a free check that can tell you a surprising amount about it: its MOT history. Every MOT test in England, Scotland and Wales is recorded, including whether the car passed, what failed, any advisories and the mileage on the day.

It takes a couple of minutes and can save you a wasted trip, or a bad buy.

## Where to check MOT history (free)

Use the official [GOV.UK MOT history service](https://www.gov.uk/check-mot-history). All you need is the registration number. For cars tested in England, Scotland and Wales, GOV.UK says you can see:

- whether each test was passed or failed
- the mileage recorded at each test
- when the next MOT is due
- what failed, and any minor problems or advisories

Results for cars go back to tests done since 2005. Cars tested in Northern Ireland have results from 2017, and some features work differently there.

While you're at it, use DVLA's free [vehicle information check](https://www.gov.uk/get-vehicle-information-from-dvla) to make sure the make, model, colour and other basics match the advert.

## Reading the mileage: does it only go up?

Each MOT records the odometer reading, so you can see how the mileage has built up over the years. What you're looking for is a steady, sensible climb.

**Good signs:**

- Mileage increases at every test.
- The latest MOT mileage fits with what's on the dashboard and in the advert.
- Service records show mileages that slot in between the MOT readings.

**Warning signs:**

- A reading that's **lower** than an earlier one.
- A sudden, unexplained jump or flat spot.
- An advertised mileage that's lower than the last MOT reading.

A drop can be an honest typing error at a test centre, or it can be a sign that the odometer has been wound back (often called "clocking"). Either way, ask the seller to explain and to show service records that back up the mileage. If the explanation doesn't add up, walk away.

Also check that the wear on the car matches its miles. A very tired steering wheel, seat and pedals on a car with apparently low mileage is worth questioning.

## What failures and advisories tell you

The history doesn't just show passes and fails. It lists what went wrong and anything the tester noted as an advisory, such as tyres close to the legal limit, worn brakes or corrosion.

Use that to:

- **Spot repeat problems.** The same advisory appearing year after year can mean something has been put off rather than fixed.
- **Budget for upcoming work.** Advisories on the last test may need sorting soon.
- **Check the advert is honest.** If the seller says "nothing needs doing" but the last MOT flagged several advisories, ask whether they've been fixed and if there are receipts.

## Look for gaps

Most cars need their first MOT by the third anniversary of registration and then every year ([GOV.UK: getting an MOT](https://www.gov.uk/getting-an-mot)). If there's a year or more with no test, ask why. There may be a good reason, like the car being declared off the road (SORN), but you want to hear it.

## Check the MOT expiry date

A car with a long MOT left saves you a test, and possibly repairs, in the short term. One that runs out soon could cost you more than you expect. Remember that you can't drive a car on the road without a valid MOT, except to a pre-booked test or to have repairs done.

## Other free official checks worth doing

GOV.UK has a short list of [checks to make when buying a used vehicle](https://www.gov.uk/checks-when-buying-a-used-car). As well as MOT history, it suggests you:

- Make sure the details you've been given match DVLA's records.
- [Check for safety recalls](https://www.gov.uk/check-vehicle-recall).
- Check the V5C logbook has a "DVL" watermark and that its serial number isn't in the ranges GOV.UK lists as possibly stolen.
- Match the VIN and engine number on the car to the logbook.

## What MOT history won't tell you

MOT records are brilliant, but they don't show everything. They won't tell you whether there's outstanding finance on the car, whether it's been stolen, or whether it's been written off by an insurer. For those, Citizens Advice suggests a [private history check](https://www.citizensadvice.org.uk/consumer/buying-or-repairing-a-car/buying-a-used-car/) from a paid provider. And nothing beats seeing the car in daylight, a proper test drive and, ideally, an independent inspection.

## Let Valu8 do the reading for you

A free [Valu8 report](/valuation/new) pulls the official DVSA MOT history for the reg, charts the recorded mileage over time and flags any drops for a closer look. It also lists advisories with indicative repair-cost bands, links to the official recall check, and gives you an estimated value so you can see whether the price makes sense.

Already looking at an advert? Run it through [Is this advert fair?](/check) to see how the asking price compares with our estimates for similar cars.

Selling rather than buying? Read [do MOT advisories affect my car's value?](/guides/mot-advisories-car-value) to see which advisories buyers worry about and what is worth fixing first.


## FAQs

**Is checking MOT history free?**
Yes. The GOV.UK MOT history service is free and only needs the registration number.

**Can MOT history prove a car hasn't been clocked?**
It can't prove it on its own, but mileage that rises steadily at each test, and matches the service records and the car's condition, is reassuring. A reading that goes down is a reason to ask questions.

**What if the mileage has dropped between MOTs?**
Ask the seller to explain and to show service records with mileages. It may be a recording mistake, but if you're not satisfied, don't buy.

**Does MOT history show if a car has finance or was written off?**
No. You'll need a paid vehicle history check for outstanding finance, theft and insurance write-offs.

---

**Checking a car before you buy?** [Get a free Valu8 report](/valuation/new) with MOT history, mileage chart and an estimated value, or [check an advert's price](/check).`,
  `---
slug: /guides/part-exchange-offer-too-low
seo_title: "Part-exchange offer too low? What to do next"
meta_description: "Got a part-exchange offer that feels low? Here's why dealers offer less, how to check what your car is worth privately, and how to push for a better deal."
target_search_phrasing: "part exchange offer too low", "dealer part exchange offer low", "is my part exchange offer fair", "how to get more for part exchange"
---

# Part-exchange offer too low? Here's what to do

You've found your next car, the salesperson has looked over your old one, and the number they come back with is lower than you hoped. It happens to most people. The good news is that a low first offer is often a starting point, not the final word.

This guide explains why part-exchange offers sit below private sale prices, how to check whether yours is reasonable, and what you can do about it.

## Why part-exchange offers are lower than private sale prices

Every used car has three rough prices at any moment:

- **Part-exchange (trade-in):** what a dealer will allow against another car. Usually the lowest.
- **Private sale:** what another person is likely to pay you. Usually in the middle.
- **Dealer retail:** what a dealer would advertise your car for after preparing it. Usually the highest.

The dealer has to prepare the car, may fix faults, often adds a warranty, and carries the risk that it sits unsold. Those costs come out of what they can give you. So a gap between your part-exchange offer and typical asking prices is normal. The question is whether the gap is reasonable.

## Step 1: Check what similar cars are advertised for

Before you argue, get the facts. Look at what cars like yours (same model, year, engine and similar mileage) are being advertised for in UK adverts. Remember asking prices are not sale prices: buyers usually haggle.

You can get a free private-sale estimate for your own car from your number plate at [valu8.uk](/valuation/new), along with your official DVSA MOT history, which is the first thing a dealer will look at. The optional £2.99 Premium Report adds part-exchange and dealer estimates.

## Step 2: Separate the two deals

Dealers can make a part-exchange look generous by giving less discount on the car you're buying, or make it look mean while discounting elsewhere. Ask two clear questions:

1. What is the cash price of the car I'm buying with no part-exchange?
2. What are you allowing for my car?

Comparing the total you pay is the only number that really matters.

## Step 3: Know what's dragging your offer down

Common reasons for a lower offer:

- **MOT advisories** such as tyres, brakes, corrosion or suspension. A dealer prices in the cost of fixing them.
- **Missing service history** or a long gap between services.
- **Mileage** well above average for the age.
- **Cosmetic damage:** kerbed alloys, scratches, dents, interior wear.
- **Timing:** a dealer with plenty of similar cars on the forecourt has less reason to want yours.

If you can fix something cheaply (a missing service stamp, a minor advisory), it can be worth doing before you go back.

## Step 4: Negotiate with evidence

Keep it calm and factual:

- "Similar cars are advertised for around this. I understand you need margin, but this offer leaves a big gap."
- Show the MOT history if it's clean.
- Bring the V5C, both keys and the service book. A complete car is an easier car to retail.
- Ask whether the offer changes if you take the car without extras you don't need.

## Step 5: Decide whether a private sale is worth it

If the gap between the part-exchange offer and a realistic private sale price is small, part-exchange may be worth it for the convenience. If the gap is large, selling privately could put more money in your pocket, at the cost of time, adverts and viewings. Read our guide to [selling a car privately and safely](/guides/how-to-sell-a-car-privately-safely) before you decide.

### Example (illustrative figures only)

**Example:** a dealer offers £3,000 part-exchange. Similar cars are advertised for around £4,500, and your estimate suggests a private sale around £4,000. That's roughly a £1,000 gap. Whether that's worth a few weekends of viewings is your call.

These figures are an example, not a valuation for any real car.

## Quick checklist

- Get your free private-sale estimate and MOT history (part-exchange and dealer estimates are in the £2.99 Premium Report)
- Ask for the cash price and the part-exchange allowance separately
- Note any advisories or history gaps that could be fixed cheaply
- Bring the V5C, both keys and service records
- Decide whether the gap justifies a private sale

## FAQs

**Is it normal for a part-exchange offer to be lower than asking prices?**
Yes. Asking prices are what sellers hope to get, and dealers need room to prepare and resell. A gap is normal; a very large gap is worth questioning.

**Can I negotiate a part-exchange offer?**
Usually, yes. Bring evidence of what similar cars are advertised for and ask for the cash price and allowance separately.

**Do MOT advisories lower my part-exchange value?**
They can, because the dealer prices in the cost of fixing them. Checking your MOT history before you go means no surprises.

**Does Valu8 buy cars?**
No. Valu8 doesn't buy, sell or broker cars, so we have no reason to push your number up or down. All figures are estimates, not offers.


---

**Check what your car is worth before you accept.** Free private-sale estimate plus MOT history from your number plate, with part-exchange and dealer estimates in the optional £2.99 Premium Report. [Get my free valuation](/valuation/new)`,
  `---
slug: /guides/mot-advisories-car-value
seo_title: "Do MOT advisories affect my car's value? A UK seller's guide"
meta_description: "How MOT advisories, failures and mileage records affect what your car is worth, what buyers look for, and which fixes are worth doing before you sell."
target_search_phrasing: "do mot advisories affect car value", "mot history affect resale value", "selling a car with mot advisories", "check mot history before selling"
---

# Do MOT advisories affect my car's value?

Yes, they can. Since MOT history became free to check online, buyers and dealers look it up before they make an offer. A long list of advisories can give them a reason to offer less, while a clean history helps you hold your price.

Here's what they look at, and what's worth fixing before you sell.

## What buyers can see in your MOT history

Anyone with your registration can see, for each test:

- Pass or fail, and the date
- The **mileage** recorded
- **Advisories** (items to watch) and any **failures** or dangerous defects

They can't see who owned the car, but they can spot patterns.

## The advisories that worry buyers most

| Advisory | Why it matters to a buyer |
|---|---|
| Corrosion on brake pipes, subframes or sills | Can be costly, and may become a fail |
| Tyres close to the legal limit | An immediate cost after buying |
| Brake discs or pads worn | Another near-term cost |
| Suspension wear, bushes or arms | Knocks, handling and possible future fail |
| Oil leaks | Raises questions about engine health |
| Repeat advisories that were never fixed | Suggests the car hasn't been looked after |

A one-off minor advisory is normal. The same advisory repeated year after year is what makes buyers cautious.

## Mileage: the thing everyone checks

Each MOT records the mileage. Buyers look for a steady rise. A reading that goes down, or a long gap with no test, will raise questions. If there's an honest explanation (a replaced instrument cluster, a car laid up), keep the paperwork to hand.

## Is it worth fixing advisories before you sell?

As a rule of thumb:

- **Cheap and visible fixes are usually worth it:** tyres near the limit, wiper blades, bulbs, a missing service.
- **Expensive structural work often isn't:** you may not get the full cost back in the sale price. Price the car honestly instead and mention it in the advert.
- **Always be upfront:** buyers will see the history anyway. Mentioning an advisory yourself builds trust.

## Part-exchange and MOT history

Dealers check MOT history too, and they price in the cost of fixing any advisories. If your part-exchange offer feels low, the MOT history is often part of the reason. See [part-exchange offer too low? Here's what to do](/guides/part-exchange-offer-too-low).

## Check yours before a buyer does

Valu8 pulls your official DVSA MOT history, including advisories and mileage records, alongside a free private-sale estimate. The optional £2.99 Premium Report adds part-exchange and dealer estimates. [Check my car free](/valuation/new)

## FAQs

**Do MOT advisories lower resale value?**
They can, especially repeated or costly items like corrosion, brakes or suspension. Minor one-off advisories rarely matter much.

**Can a buyer see my MOT history?**
Yes. Anyone with the registration can check it free on GOV.UK.

**Should I sell a car with a fresh MOT?**
A long MOT is a selling point and reassures buyers. If your MOT is due within a month or two, getting it done first can help.

**Does Valu8 buy cars?**
No. We don't buy, sell or broker cars. All figures are estimates, not offers.`,
  `---
slug: /guides/how-to-price-a-car-for-private-sale
seo_title: "How to price a car for private sale in the UK"
meta_description: "How to set a private sale asking price step by step: find like-for-like cars, adjust for mileage and condition, and leave room to negotiate."
target_search_phrasing: "how to price a car for private sale", "what price should I sell my car for", "how much should I ask for my car", "private sale asking price"
---

# How to price a car for private sale

Price it too high and nobody calls. Price it too low and you hand money to the first buyer. A good private sale price sits close to what similar cars are advertised for, with a little room to negotiate, and it's easy to explain when a buyer asks why.

The figures in this guide are typical asking prices from more than 93,000 UK adverts in the Valu8 database (November 2026). Asking prices are what sellers hope for, not what cars finally sell for, so treat them as a starting point.

## Step 1: Find cars that really match yours

Compare like with like: same model, same year (or one either side), similar mileage, same fuel and gearbox, and a similar trim. Write down five to ten asking prices.

Pay attention to who is selling. In our data, private adverts were typically about **30% cheaper** than dealer adverts for the same model, year and mileage band. If you compare your car with forecourt prices, you'll set your price too high.

| Car (UK adverts, Nov 2026) | Private seller median | Dealer median |
|---|---|---|
| 2016 Ford Fiesta | £3,200 | £5,600 |
| 2017 Volkswagen Golf | £7,250 | £9,000 |
| 2016 Nissan Qashqai | £4,250 | £5,700 |

Dealer prices usually include preparation, a warranty and the extra rights you get buying from a business, which is why they sit higher. Our [private sale vs dealer prices guide](/guides/private-sale-vs-dealer-prices) has more on the gap.

## Step 2: Adjust for mileage

Mileage moves the price more than most people expect. Across the models in our database, cars with 40,000 to 80,000 miles were typically advertised about **17% below** the same model and year with under 40,000 miles. Over 80,000 miles, prices were typically about **29% lower again**.

For example, a 2016 Ford Fiesta was typically advertised for about £7,600 with under 40,000 miles, £5,250 with 40,000 to 80,000 miles and £3,450 with over 80,000 miles. See [2016 Ford Fiesta asking prices](/value/ford-fiesta/2016).

## Step 3: Be honest about condition and history

Buyers check the MOT history online before they visit, and they look closely at the car when they arrive. Move your price down the range if you have:

- MOT advisories for tyres, brakes, corrosion or suspension
- Gaps in the service history
- Kerbed alloys, dents or a tired interior
- A short MOT left

Move it up the range for a full service history, a long MOT, a recent cambelt or other big job (with the invoice), and a clean, tidy car. Our guide to [MOT advisories and car value](/guides/mot-advisories-car-value) explains which items worry buyers most.

## Step 4: Leave room to negotiate

Most private buyers expect to haggle. Set your asking price a little above the lowest figure you'd accept, so you can come down and still be happy. Decide your lowest acceptable figure before the first viewing, not on the driveway.

## Step 5: Pick a price that looks deliberate

Private sellers tend to use round numbers. In our data about a quarter of private adverts (24%) were priced at an exact multiple of £500, while about 60% of dealer adverts ended in 95, 99, 950, 990 or 995. A price like £4,250 or £4,450 looks considered and gives you a clean figure to negotiate from.

## Step 6: Review after a week

If you get lots of views and no calls, the price is probably high for what buyers can see. If you get several calls in the first day, you may have priced it a little low. Small changes after a week are normal.

## Quick checklist

- Five to ten like-for-like adverts, noting private or dealer
- Adjust for your mileage band
- Adjust for MOT advisories, history and condition
- Asking price a little above your lowest acceptable figure
- A considered round number
- Review after a week

Want a starting figure for your own car? A free [Valu8 valuation](/valuation/new) gives you a private sale estimate from your number plate, with your DVSA MOT history. The optional £2.99 Premium Report adds a suggested asking price and the lowest offer to accept.

## FAQs

**Should I price my car like a dealer would?**
No. Dealer prices include preparation and a warranty. In our data, private adverts were typically about 30% below dealer adverts for the same model, year and mileage band.

**How much room should I leave to negotiate?**
Enough to come down a little and still reach a figure you're happy with. Decide your lowest acceptable price before the first viewing.

**Does mileage really make that much difference?**
Yes. Across the models in our database, cars over 80,000 miles were typically advertised about 39% below the same model and year with under 40,000 miles.

**Does Valu8 buy cars?**
No. We don't buy, sell or broker cars. All figures are estimates, not offers.


---

**Get a starting figure for your car.** Free private sale estimate and MOT history from your number plate. [Get my free valuation](/valuation/new)`,
  `---
slug: /guides/what-lowers-a-cars-value
seo_title: "What lowers a car's value most? UK advert data"
meta_description: "Age, mileage, condition, MOT history and fuel type all move used car prices. How much each shifts typical UK asking prices, and what you can do about it."
target_search_phrasing: "what lowers a car's value", "what affects car value most", "how much does mileage affect car value", "how much does a car depreciate per year"
---

# What lowers a car's value most?

Some things that lower a car's value are out of your hands, like age. Others, like a missing service or a scruffy interior, you can often fix before you sell. Here's what moves used car prices most, using typical asking prices from more than 93,000 UK adverts in the Valu8 database (November 2026).

Each comparison below is like for like: the same make and model, and the same year unless it says otherwise. They are typical patterns across many cars, not a rule for any one car.

## 1. Age

Every year counts. Comparing the same model one year apart, the older car was typically advertised for about **12% less**.

| Car age | Typical drop for each extra year |
|---|---|
| 2018 and newer | about 9% |
| 2010 to 2014 | about 16% |
| All years from 2010 | about 12% |

You can't change your car's age, but it's a reason not to wait too long once you've decided to sell.

## 2. Mileage

Mileage is the biggest factor you can see in the data after age.

| Mileage (same model and year) | Typical asking price |
|---|---|
| 40,000 to 80,000 miles vs under 40,000 | about 17% lower |
| Over 80,000 vs 40,000 to 80,000 | about 29% lower |
| Over 80,000 vs under 40,000 | about 39% lower |

A 2017 Volkswagen Golf, for example, was typically advertised for about £11,250 with under 40,000 miles and £8,000 with over 80,000 miles. See [2017 Volkswagen Golf asking prices](/value/volkswagen-golf/2017).

What buyers care about is mileage for the age, and whether the MOT record shows it rising steadily. A drop in recorded mileage, or a long gap with no MOT, will cost you more than a few extra thousand miles.

## 3. Condition and MOT history

These don't show up as a single number, because every car is different, but they are the main reason two cars of the same age and mileage are priced differently. The items that cost sellers most are:

- **Repeat MOT advisories** that were never fixed, especially corrosion, brakes, tyres and suspension
- **Missing service history**, or a long gap between services
- **Visible damage:** dents, scratches, kerbed alloys and worn seats
- **Warning lights** on the dashboard

Cheap fixes are often worth doing before you sell: tyres near the limit, a missing service, bulbs and wipers, and a proper clean. Expensive structural work often isn't, so price it honestly and say so in the advert. Our guide to [MOT advisories and car value](/guides/mot-advisories-car-value) goes into more detail.

## 4. Fuel type

For the same model and year, diesel versions were typically advertised for about **14% less** than petrol versions in our data. Demand has shifted towards petrol, hybrid and electric cars, and clean air zones matter to buyers in some cities.

## 5. Gearbox and spec

Automatics were typically advertised for about 30% more than manuals of the same model and year. Part of that is because automatics often come with bigger engines and higher trims, so it isn't a pure gearbox effect. The point for sellers is to list your exact trim, engine and gearbox clearly, because buyers search for them.

## 6. Who you sell to

Where you sell changes the price as much as anything about the car. Private adverts were typically about 30% below dealer adverts for the same model, year and mileage band, and a part-exchange offer is usually lower again. See [private sale vs dealer prices](/guides/private-sale-vs-dealer-prices).

## What you can do

- Sell sooner rather than later once you've decided
- Keep the MOT record tidy: fix advisories that are cheap to fix
- Gather the service book, invoices, V5C and both keys
- Clean the car properly and take clear photos in daylight
- Describe the exact trim, engine and gearbox in the advert

Check what buyers will see first. A free [Valu8 valuation](/valuation/new) shows a private sale estimate and your official DVSA MOT history, advisories and mileage record.

## FAQs

**What lowers a car's value the most?**
Age and mileage are the biggest factors in the advert data. For the same model and year, cars over 80,000 miles were typically advertised about 39% below those under 40,000 miles.

**How much value does a car lose each year?**
Comparing the same model one year apart, the older car was typically advertised for about 12% less in our data: about 9% for 2018 and newer cars and about 16% for 2010 to 2014 cars.

**Do diesel cars lose more value?**
In our data, diesel versions were typically advertised for about 14% less than petrol versions of the same model and year.

**Does Valu8 buy cars?**
No. We don't buy, sell or broker cars. All figures are estimates, not offers.`,
  `---
slug: /guides/private-sale-vs-dealer-prices
seo_title: "Part exchange value vs private sale: UK price gap data"
meta_description: "How much less is a part exchange value than a private sale? UK advert data on the private vs dealer price gap, and when trading in still makes sense."
target_search_phrasing: "part exchange value", "how much more do you get selling privately", "private sale vs dealer price", "is it worth selling my car privately", "trade in value vs private sale"
---

# Part exchange value vs private sale: what the numbers show

Selling privately usually gets you more money. Part-exchange is quicker and easier. The question is how big the gap is for your car, and whether it's worth the time. This guide uses typical asking prices from more than 93,000 UK adverts in the Valu8 database (December 2026) to show where the gap is biggest.

For the step-by-step pros and cons, see our guide to [part-exchange vs private sale](/guides/part-exchange-vs-private-sale).

## Private and dealer adverts are priced very differently

For the same model, year and mileage band, private adverts were typically about **30% below** dealer adverts. The gap depends a lot on the price of the car.

| Dealer asking price | Private adverts typically |
|---|---|
| Under £5,000 | about 39% lower |
| £5,000 to £10,000 | about 28% lower |
| Over £10,000 | about 12% lower |

Some examples, all from UK adverts in November 2026:

| Car | Private seller median | Dealer median |
|---|---|---|
| 2016 Ford Fiesta | £3,200 | £5,600 |
| 2017 Volkswagen Golf | £7,250 | £9,000 |
| 2016 Nissan Qashqai | £4,250 | £5,700 |

Private cars on sale also tend to be older and higher mileage. In our data, private adverts had a typical mileage of about 103,000 miles against about 65,000 for dealer adverts, with an average age of about 13 years against about 8.

## Why dealers charge more

A dealer's price usually covers preparation, any repairs, a warranty, finance options and the extra consumer rights a buyer gets from a business. The dealer also has to make a margin. That's why a dealer can't give you their forecourt price for your car.

## Where part-exchange value fits

Your part-exchange (trade-in) value is what a dealer will allow for your car against another one. It's usually below a realistic private sale price, because the dealer still has to prepare the car and resell it. If your offer feels low, our guide to [a part-exchange offer that's too low](/guides/part-exchange-offer-too-low) explains what to do next.

## When selling privately is worth it

- **The car is worth less than about £10,000.** In our data the private vs dealer gap was widest for cheaper cars, so selling privately can make a bigger difference to what you end up with.
- **The car is tidy, with a clean MOT record and service history.** Private buyers pay more for a car they trust.
- **You have time** for adverts, messages and a few viewings, and you're comfortable taking payment safely. See [how to sell a car privately and safely](/guides/how-to-sell-a-car-privately-safely).

## When part-exchange makes sense

- **You're buying from a dealer anyway** and the gap between their offer and a realistic private price is small.
- **The car has problems** you don't want to explain to buyers.
- **You need it done quickly**, or you can't keep two cars while you sell.

Whichever you choose, ask the dealer for the cash price of the car you're buying and the part-exchange allowance separately, so you can compare the whole deal.

## Work out your own gap

A free [Valu8 valuation](/valuation/new) gives you a private sale estimate from your number plate, with your official DVSA MOT history, so you can see how a part-exchange offer compares.

## FAQs

**How much more do you get selling privately?**
It depends on the car. In our data, private adverts were typically about 30% below dealer adverts for the same model, year and mileage band, and part-exchange offers are usually lower than a private sale.

**Is the gap bigger for cheaper cars?**
Yes. For cars a dealer would advertise under £5,000, private adverts were typically about 39% lower. Over £10,000 the gap was about 12%.

**Is part-exchange ever the better option?**
Yes, when the difference is small, the car has problems, or you need a quick and simple sale.

**What is a good part-exchange value?**
One that is close to a realistic private-sale price for your car, once you allow for the time and costs of selling privately. Get a free private-sale estimate for your reg first, so you know what you're comparing the offer with.

**Does Valu8 buy cars?**
No. We don't buy, sell or broker cars, so we have no reason to push your number up or down. All figures are estimates, not offers.`,
  `---
slug: /guides/electric-car-value
seo_title: "What is my electric car worth? Used EV values in the UK"
meta_description: "What a used electric car is worth in the UK: typical asking prices for popular EVs, how battery health, range and mileage move it, and how to value yours."
target_search_phrasing: "how much is my electric car worth", "used electric car value", "electric car depreciation uk", "how much is my tesla worth", "nissan leaf value", "ev battery health value"
---

# What is my electric car worth? Used EV values in the UK

Valuing a used electric car works like valuing any other car: age, mileage, condition and history all count. But buyers also want to know about the battery, the range and the charging, and EV prices have moved more than most in the last few years. This guide uses typical asking prices from UK adverts in the Valu8 database (November 2026) to show what that looks like for some of the most-advertised electric cars.

## Typical asking prices for popular electric cars

| Model | Registered | Median asking price | Typical range | Adverts |
|---|---|---|---|---|
| [Nissan Leaf](/value/nissan-leaf) | 2018 to 2020 | £8,000 | £6,500 to £9,500 | 102 |
| [Nissan Leaf](/value/nissan-leaf) | 2021 or newer | £11,150 | £9,800 to £12,900 | 308 |
| [Tesla Model 3](/value/tesla-model-3) | 2018 to 2020 | £14,000 | £12,600 to £14,800 | 181 |
| [Tesla Model 3](/value/tesla-model-3) | 2021 or newer | £21,300 | £14,500 to £25,950 | 183 |
| [CUPRA Born](/value/cupra-born) | 2021 or newer | £18,250 | £14,450 to £21,650 | 112 |
| [Skoda Enyaq](/value/skoda-enyaq) | 2021 or newer | £20,700 | £14,600 to £25,200 | 105 |
| [Tesla Model Y](/value/tesla-model-y) | 2021 or newer | £24,900 | £23,450 to £26,500 | 253 |

Typical range is the middle half of asking prices. Each model's page has prices for every year we have enough adverts for, and by mileage.

## What the numbers show

**The exact year can matter less than you'd expect.** In our adverts, 2019, 2020 and 2021 Tesla Model 3s are all advertised for close to £14,000, and 2022 and 2023 Model Ys both for about £24,700. For these cars, version, mileage and battery condition explain more of the price than a year either way.

**Mileage matters a lot.** A 2022 CUPRA Born in our adverts typically has about 72,000 miles and a median asking price of £14,450; a 2023 one has about 30,000 miles and a median of £18,900. A 2022 Skoda Enyaq (about 61,000 miles) has a median of £14,700, against £23,350 for a 2023 car (about 24,000 miles). Part of each gap is the extra year, but high-mileage EVs are advertised well below low-mileage ones.

**Newer generations hold more.** The second-generation Nissan Leaf, with a bigger battery and more range, is advertised for roughly double the first: a median of £4,400 for a 2017 Leaf against £8,600 for a 2019 one.

## Why battery health, range and charging move the price

Our advert data doesn't record battery health or range, so the figures above mix every version and condition. For one car, these are the things that move the price up or down:

- **Battery health (state of health).** Every battery holds a little less charge as it ages. A recent battery health report from a dealer or an independent EV specialist answers the first question most buyers will ask, and is one of the best things you can show them.
- **Battery size and range.** Bigger-battery versions of the same model cost more, because they go further. Quote the exact version and, if you can, the range the car shows on a full charge.
- **Battery warranty.** EV batteries usually have their own warranty, often around eight years with a mileage limit. A car that is still covered is easier to sell, so check what's left on yours.
- **Charging.** Include the charging cables that came with the car. Buyers also look at the rapid-charging connector (most newer EVs use CCS; older Nissan Leafs use CHAdeMO) and how fast the car can charge.
- **Battery ownership.** Some early electric cars were sold with the battery on a separate monthly lease. A car that owns its battery outright is simpler to sell.

## How to value your own electric car

1. **Start with your reg.** A free [Valu8 valuation](/valuation/new) gives you an estimated private-sale value from comparable UK adverts, adjusted for age and mileage, plus your official DVSA MOT history.
2. **Get a battery health report** if you don't have a recent one, especially if you're selling privately.
3. **Compare like with like.** Look at adverts for the same model, version (battery size), year and similar mileage. Model pages such as the [Tesla Model 3](/value/tesla-model-3), [Tesla Model Y](/value/tesla-model-y) and [Nissan Leaf](/value/nissan-leaf) show the spread by year and mileage.
4. **Decide how you'll sell.** A dealer's part-exchange offer is usually below a private sale. See [part-exchange vs private sale](/guides/part-exchange-vs-private-sale).

Buying a used EV instead? Our free [advert price checker](/check) compares an advert's asking price with similar UK adverts.

## FAQs

**Do electric cars lose value faster than petrol cars?**
Many have in recent years, partly because new EV prices and incentives have changed. It varies a lot by model, version and mileage, so look at the year-by-year prices for your model and get a valuation for your own car rather than relying on a rule of thumb.

**Does battery health affect an electric car's value?**
Yes. Battery health and remaining range are the first things buyers ask about. A recent battery health report helps you justify your price.

**Is a high-mileage electric car worth much less?**
In our adverts, yes. High-mileage EVs are advertised well below low-mileage cars of a similar age, as the CUPRA Born and Skoda Enyaq figures above show.

**How much is my Tesla worth?**
In our UK adverts (December 2026), 2021-or-newer Tesla Model 3s have a median asking price of £21,300 and Model Ys £24,900. Version, mileage and condition move it, so enter your reg for a free valuation of your exact car.

---

**Find out what your electric car is worth.** [Get your free Valu8 valuation](/valuation/new): an estimated private-sale price from your reg, with part-exchange and dealer prices in the optional £2.99 Premium Report.`
];

export type Guide = {
  slug: string;
  path: string;
  title: string;
  description: string;
  h1: string;
  markdown: string;
  faqs: { question: string; answer: string }[];
};

const unquote = (v: string) => v.trim().replace(/^"(.*)"$/, "$1");

function blocks(markdown: string): string[] {
  return markdown.split(/\n[ \t]*\n/).map((b) => b.trim()).filter(Boolean);
}

/** Plain text: markdown links reduced to their text, emphasis markers removed. */
function plain(text: string): string {
  return text.replace(/\[([^\]]+)\]\([^)\s]+\)/g, "$1").replace(/\*\*/g, "").replace(/\s+/g, " ").trim();
}

function extractFaqs(markdown: string): Guide["faqs"] {
  const all = blocks(markdown);
  const start = all.findIndex((b) => b === "## FAQs");
  if (start < 0) return [];
  const faqs: Guide["faqs"] = [];
  for (const block of all.slice(start + 1)) {
    if (block === "---" || block.startsWith("##")) break;
    const [first, ...rest] = block.split("\n");
    const m = first.trim().match(/^\*\*(.+\?)\*\*$/);
    if (!m || !rest.length) continue;
    faqs.push({ question: plain(m[1]), answer: plain(rest.join(" ")) });
  }
  return faqs;
}

export function parseGuide(source: string): Guide {
  const m = source.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
  if (!m) throw new Error("Guide: missing front matter");
  const fields: Record<string, string> = {};
  for (const line of m[1].split("\n")) {
    const i = line.indexOf(":");
    if (i > 0) fields[line.slice(0, i).trim()] = line.slice(i + 1);
  }
  const path = unquote(fields.slug ?? "");
  const slug = path.split("/").filter(Boolean).pop() ?? "";
  const markdown = m[2].replace(/^\n+/, "");
  const h1 = (markdown.match(/^# (.+)$/m)?.[1] ?? "").trim();
  if (!slug || !h1) throw new Error("Guide: missing slug or h1");
  return {
    slug,
    path: `/guides/${slug}`,
    title: unquote(fields.seo_title ?? ""),
    description: unquote(fields.meta_description ?? ""),
    h1,
    markdown,
    faqs: extractFaqs(markdown),
  };
}

export const GUIDES: Guide[] = GUIDE_SOURCES.map(parseGuide);

export function findGuide(slug: string | undefined): Guide | undefined {
  return GUIDES.find((g) => g.slug === slug);
}

function esc(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function inline(text: string): string {
  return esc(text)
    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, label: string, url: string) =>
      url.startsWith("/") ? `<a href="${url}">${label}</a>` : `<a href="${url}" target="_blank" rel="noopener noreferrer">${label}</a>`)
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/\*([^*]+)\*/g, "<em>$1</em>");
}

/** Minimal markdown renderer for exactly the constructs used in the guide files. */
export function guideBodyHtml(markdown: string): string {
  return blocks(markdown).map((block) => {
    if (block === "---") return "<hr />";
    const h = block.match(/^(#{1,3}) (.+)$/);
    if (h && !block.includes("\n")) return `<h${h[1].length}>${inline(h[2])}</h${h[1].length}>`;
    const lines = block.split("\n");
    if (lines.length >= 3 && lines.every((l) => l.trim().startsWith("|")) && /^\|[\s|:-]+\|$/.test(lines[1].trim())) {
      const cells = (l: string) => l.trim().replace(/^\||\|$/g, "").split("|").map((c) => inline(c.trim()));
      const [head, , ...rows] = lines;
      return `<div class="guide-table"><table><thead><tr>${cells(head).map((c) => `<th>${c}</th>`).join("")}</tr></thead>`
        + `<tbody>${rows.map((r) => `<tr>${cells(r).map((c) => `<td>${c}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
    }
    if (lines.every((l) => l.startsWith("- "))) return `<ul>${lines.map((l) => `<li>${inline(l.slice(2))}</li>`).join("")}</ul>`;
    if (lines.every((l) => /^\d+\. /.test(l))) return `<ol>${lines.map((l) => `<li>${inline(l.replace(/^\d+\. /, ""))}</li>`).join("")}</ol>`;
    return `<p>${lines.map(inline).join("<br />")}</p>`;
  }).join("\n");
}

export function guideFaqJsonLd(guide: Guide): string {
  return JSON.stringify({
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: guide.faqs.map((f) => ({
      "@type": "Question",
      name: f.question,
      acceptedAnswer: { "@type": "Answer", text: f.answer },
    })),
  }).replace(/</g, "\\u003c");
}

/** Article JSON-LD for a guide (alongside its FAQPage). No dates: the guide sources don't record them yet. */
export function guideArticleJsonLd(guide: Guide): string {
  const url = `https://valu8.uk${guide.path}`;
  return JSON.stringify({
    "@context": "https://schema.org",
    "@type": "Article",
    headline: guide.h1,
    description: guide.description,
    inLanguage: "en-GB",
    mainEntityOfPage: { "@type": "WebPage", "@id": url },
    url,
    author: { "@type": "Organization", name: "Valu8", url: "https://valu8.uk/" },
    publisher: { "@type": "Organization", name: "Valu8", url: "https://valu8.uk/", logo: { "@type": "ImageObject", url: "https://valu8.uk/logo-v2.png" } },
  }).replace(/</g, "\\u003c");
}

export const GUIDE_ARTICLE_JSONLD_ID = "guide-article-jsonld";

/** Number of popular model links shown under each guide. */
export const GUIDE_POPULAR_MODELS = 8;

export const GUIDES_INDEX_H1 = "Car valuation, buying and selling guides";

export function guidesIndexBodyHtml(): string {
  const items = GUIDES.map((g) => `<li><a href="${g.path}">${esc(g.h1)}</a><p>${esc(g.description)}</p></li>`).join("");
  return `<main id="main"><h1>${esc(GUIDES_INDEX_H1)}</h1><ul>${items}</ul></main>`;
}

/** Article typography, shared by the React page (Guide.tsx) and the prerendered HTML so they lay out identically. */
export const GUIDE_ARTICLE_CLASSES = [
  "guide-body max-w-none text-foreground/85 leading-relaxed",
  "[&_h1]:text-3xl [&_h1]:font-semibold [&_h1]:tracking-tight [&_h1]:text-foreground [&_h1]:mb-6",
  "[&_h2]:text-xl [&_h2]:font-semibold [&_h2]:text-foreground [&_h2]:mt-10 [&_h2]:mb-3",
  "[&_h3]:text-lg [&_h3]:font-semibold [&_h3]:text-foreground [&_h3]:mt-6 [&_h3]:mb-2",
  "[&_p]:my-4 [&_strong]:text-foreground [&_strong]:font-semibold",
  "[&_ul]:list-disc [&_ul]:pl-6 [&_ul]:my-4 [&_ol]:list-decimal [&_ol]:pl-6 [&_ol]:my-4 [&_li]:my-1.5",
  "[&_a]:text-primary [&_a]:underline [&_a]:underline-offset-2",
  "[&_hr]:my-10 [&_hr]:border-border",
  "[&_.guide-table]:my-6 [&_.guide-table]:overflow-x-auto [&_.guide-table]:rounded-xl [&_.guide-table]:border [&_.guide-table]:border-border",
  "[&_table]:w-full [&_table]:text-sm [&_th]:text-left [&_th]:font-medium [&_th]:text-muted-foreground [&_th]:px-4 [&_th]:py-3 [&_td]:px-4 [&_td]:py-3 [&_tr]:border-b [&_tr]:border-border [&_tbody_tr:last-child]:border-0",
].join(" ");

export function guideArticleHtml(guide: Guide): string {
  // Same layout classes as Guide.tsx: the static page paints at its final size, so React's swap doesn't move it.
  return `<main id="main" class="flex-1 container max-w-3xl lg:max-w-6xl py-10 md:py-14"><div class="lg:grid lg:grid-cols-[minmax(0,1fr)_300px] lg:items-start lg:gap-14"><div class="min-w-0 lg:max-w-[720px]">`
    + `<article class="${GUIDE_ARTICLE_CLASSES}">${guideBodyHtml(guide.markdown)}</article>${popularModelsHtml(GUIDE_POPULAR_MODELS)}</div></div></main>`;
}
