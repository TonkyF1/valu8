# Frontend SEO task

## Car pictures
- [x] Finish adding the 12 generated model pictures and verify model/year selection.
- [x] Keep every model picture in its original white finish; disable registration-colour repainting.
- [x] Check the homepage pictures and targeted tests.

- [x] Share metadata between route pages and build-time HTML.
- [x] Generate dual HTML shells, 404 shell and sitemap without backend changes.
- [x] Reuse/clear noindex metadata and remove blind-test sample cards.
- [x] Verify SEO tests, lint and generated head behaviour.
- [ ] Inspect production dist HTML after the platform build exposes its artifacts; manual builds are disallowed in this environment.
- [ ] Verify published route HTML after next publish; hosting must serve generated files rather than always rewriting to the homepage.
- [x] Lookup resilience fixes (DVSA retry/timeout, 503 vs 404, reg normalising, error copy)

## Photos
- [x] "Upload all" button next to the Photos heading fills empty photo cards in order (max 6).

## Price arc grade
- [x] Grade each car Poor → Excellent (mileage, latest MOT, photos, mileage drop) and colour its fifth of the semi-circle, end grades filling to the ends.
- [x] Mileage box: use newest real DVSA odometer reading (km→miles) and explain when there's none (e.g. under 3 years, no MOT yet).

## SEO consolidation (step 1 of 6)
- [x] P0-1: /value/{model} is the only indexable model page; matched /car-values model pages redirect there; links updated; tests added.
- [x] P0-2 + P0-3: add-only /value slug registry with no-price fallback pages; unknown /value and /car-values slugs treated as not found.
- [x] P1-1 + P1-4: 'How much is my X worth?' titles/H1/answer line on /value pages (titles <=60, descriptions <=155) and one display-name helper.

## Agent integrations
- [x] Enable the managed OAuth authorization server.
- [x] Add OAuth-protected, owner-scoped valuation tools and generate the MCP manifest.
- [x] Add the consent page and preserve its return path through every sign-in method.
- [x] Add read-only browser tools with telemetry.
- [x] Run targeted and full tests, verify the consent flow, and commit the changes.

## Commercial readiness (draft)
- [x] Refund promise: one route (email hello@valu8.uk), same wording on pricing, terms and the paid report.
- [x] Advert text on shared links and in the seller PDF; link viewers never rewrite it.
- [x] Selling tips never empty; shared links keep the buying / selling switch and the view bought.
- [x] Purchase events: browser inserts refused, unique per payment, retry when logging fails; tested with signed sample events in the draft.
- [ ] Tony: confirm mail to hello@valu8.uk reaches an inbox you read (the address accepts mail; forwarding can't be checked from here).
- [ ] Tony: run the Stripe test-mode checklist (Files: valu8-stripe-test-checklist_v2.md) on the app after accepting the draft and deploying stripe-webhook and generate-advert.
- [ ] Not exercised here: the AI writing the first advert on a shared link (needs one AI call), and a real Stripe checkout.
- [x] Final independent review of the committed diff: migration 0009 applied, purchase idempotency, advert access paths, report/PDF copy, full check runs.
- [x] Review fixes: signed-in advert writing needs own + paid valuation; link viewers can't set a location; Meta call can't stall the payment handler.
- [ ] Tony: when going live, deploy generate-advert and publish the site together (the old page sends no valuation id and would be asked to refresh).
- [ ] Pre-existing, not touched: supabase/functions/guest-valuations.test.ts has 3 failing bun tests; the generated mcp/index.ts fails a strict deno check.
