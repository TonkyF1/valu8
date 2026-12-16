import { Header, TestModeBanner } from "@/components/Layout";
import { Footer } from "@/components/Footer";
import { CONTACT_EMAIL } from "@/lib/site";
import { useSeo } from "@/lib/seo";
import { getRouteMeta } from "@/data/routeMeta";

/**
 * ICO registration reference. Registered with the ICO on 4 November 2026 (reference ZC283979).
 * If ever emptied, the page falls back to saying the fee has been paid, without a number.
 */
export const ICO_REGISTRATION_NUMBER = "ZC283979";

const Mail = () => <a href={`mailto:${CONTACT_EMAIL}`} className="text-primary hover:underline">{CONTACT_EMAIL}</a>;

function Section({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <section>
      <h2 className="text-lg font-semibold text-foreground">{n}. {title}</h2>
      <div className="mt-2 space-y-2">{children}</div>
    </section>
  );
}

export default function Privacy() {
  useSeo(getRouteMeta("/privacy"));
  return (
    <div className="min-h-screen flex flex-col">
      <TestModeBanner /><Header />
      <main id="main" className="flex-1 container max-w-3xl py-12 md:py-16">
        <div className="text-xs uppercase tracking-widest text-primary font-semibold mb-2">Legal</div>
        <h1 className="text-4xl md:text-5xl font-bold tracking-tight text-gradient mb-6">Privacy Policy</h1>
        <p className="text-sm text-muted-foreground mb-10">Last updated: 21 November 2026</p>

        <div className="max-w-none space-y-8 text-sm leading-relaxed text-foreground/85">
          <Section n={1} title="Who we are">
            <p>Valu8 (valu8.uk) gives free car valuations to people in the United Kingdom. Valu8 is the data controller for the personal data described here. You can reach us at <Mail />.</p>
            <p>
              {ICO_REGISTRATION_NUMBER
                ? <>Registered with the Information Commissioner's Office, registration reference <strong className="text-foreground">{ICO_REGISTRATION_NUMBER}</strong>, registered 4 November 2026.</>
                : <>ICO: we have paid the Information Commissioner's Office data protection fee. Our registration number will be added here once it appears on the ICO's public register.</>}
            </p>
          </Section>

          <Section n={2} title="What we collect">
            <ul className="list-disc pl-5 space-y-1.5">
              <li><strong className="text-foreground">Your registration number</strong>, used to look up the car's official details and MOT history.</li>
              <li><strong className="text-foreground">Valuation inputs</strong>: make, model, trim, year, mileage, condition answers, notes, and any photos you choose to upload.</li>
              <li><strong className="text-foreground">Your email address (optional)</strong>: only if you create an account or ask us to email you, for example "Email me if this price changes".</li>
              <li><strong className="text-foreground">Anonymous funnel steps</strong>: which steps of the valuation form were reached (for example "registration entered" or "result seen"), a coarse traffic source (such as "facebook" or "direct"), any campaign tags in the link you arrived from (utm_source, utm_medium and utm_campaign, for example "facebook / paid / report299"), a device type (mobile, tablet or desktop) and the time. This uses a random number that lives only in memory for that one page visit. It sets no cookies and contains no personal data. The campaign tags are kept in your browser's session storage for that tab only (cleared when you close it) and are also saved with any valuation you run, so we can see which campaigns lead to valuations. If you buy a Premium Report, we record the purchase as an anonymous funnel step too.</li>
              <li><strong className="text-foreground">Anonymous usage analytics</strong>: which pages are viewed, which links and buttons are used, how far a page is scrolled and for how long, plus a coarse device type, browser family and the site you came from. It uses no cookies and stores nothing on your device, keeps no IP address or user agent, records no screen or keystrokes, and never includes your registration, email or any personal detail. A random visit number lives in the page&apos;s memory only and is gone when you close or reload it.</li>
              <li><strong className="text-foreground">Sale reports (optional)</strong>: if you tell us what your car sold for, we keep the price, the month and who bought it (private buyer, dealer, part-exchange or buying service). If you add proof (an advert marked sold, an invoice or the V5C new-keeper slip), please cover any names and addresses first. Proof is kept in private storage, seen only by the Valu8 team to verify the sale, and deleted once checked.</li>
              <li><strong className="text-foreground">How you found us</strong>: a campaign tag and referring site domain, kept in your browser's local storage (not a cookie).</li>
              <li><strong className="text-foreground">Analytics (only if you accept)</strong>: PostHog page and usage analytics, with text inputs masked, when switched on. Nothing loads until you click "Accept".</li>
              <li><strong className="text-foreground">Advertising measurement (only if you accept)</strong>: when switched on, the Meta Pixel tells Meta (Facebook and Instagram) that a visitor from our ads viewed a page, finished a free valuation, opened checkout or bought a Premium Report, so we can measure and improve our ads. If you accept and then buy a report, we also send Meta the purchase directly from our server (the Conversions API), with your email address scrambled (hashed) first so Meta can match it without us sending it in plain text. If you reject, or never choose, nothing is sent to Meta and no Meta script loads.</li>
            </ul>
          </Section>

          <Section n={3} title="Why we use it">
            <ul className="list-disc pl-5 space-y-1.5">
              <li>To produce and show your valuation, and to save it to your account (to provide the service you asked for).</li>
              <li>To send the emails you asked for, such as price-change alerts and follow-ups (your consent, which you can withdraw at any time).</li>
              <li>To see where people drop off in the form and make it easier to use, and to keep the service secure and prevent abuse (our legitimate interests).</li>
              <li>To improve our valuations, using an anonymised copy of vehicle and price details with your email, registration and photos removed (our legitimate interests).</li>
              <li>Optional analytics and advertising measurement (your consent, which you can withdraw at any time).</li>
            </ul>
            <p>We never sell your personal data. We only share data with Meta for advertising measurement if you accept advertising cookies.</p>
          </Section>

          <Section n={4} title="Who processes it for us">
            <ul className="list-disc pl-5 space-y-1.5">
              <li><strong className="text-foreground">Supabase</strong> (via Lovable Cloud): our processor for hosting, the database, sign-in and photo storage.</li>
              <li>Lovable AI gateway: reads vehicle details and photos to produce the report. Submissions are not used to train external models.</li>
              <li>DVSA MOT History API and vehicle data lookups: return official records for the registration you enter.</li>
              <li>Our email provider: sends the emails you asked for.</li>
              <li>Cloudflare Turnstile: bot protection.</li>
              <li>PostHog (EU): analytics, only with your consent.</li>
              <li>Meta Platforms Ireland: advertising measurement (Meta Pixel and Conversions API), only with your consent. Meta acts as a joint controller for this measurement and its own use is covered by Meta's privacy policy.</li>
              <li>Stripe: takes payment for the Premium Report. We never see your card details.</li>
              <li>carVertical (affiliate link): the "Full vehicle history check" button links to carVertical's own site. Valu8 earns a commission if you buy. If you click the vehicle history check link, the car's registration is passed to carVertical so it can open that car's check. We share no other personal data with them, and they handle any purchase under their own privacy policy.</li>
            </ul>
            <p>Each processor acts only on our instructions. Where data leaves the UK, it is protected by appropriate safeguards such as the UK International Data Transfer Addendum.</p>
          </Section>

          <Section n={5} title="How long we keep it">
            <ul className="list-disc pl-5 space-y-1.5">
              <li>Account and saved valuations: until you delete them or your account.</li>
              <li>Guest valuations (no account): kept so your link keeps working; ask us and we will delete them.</li>
              <li>Email for alerts: until you unsubscribe or ask us to delete it.</li>
              <li>Anonymous funnel steps and usage analytics: up to 13 months.</li>
              <li>Sale proof uploads: deleted once checked, and never kept longer than 30 days. Free-report credits expire after 12 months.</li>
              <li>Anonymised vehicle and price records: kept to improve our valuations, as they no longer identify you.</li>
            </ul>
          </Section>

          <Section n={6} title="Your rights">
            <p>Under UK GDPR you can ask to access, correct, export or delete your personal data, and to object to or restrict how we use it. You can withdraw consent for emails at any time using the unsubscribe link in any email.</p>
            <p>To delete your data, or for any other request, email <Mail />. You can also delete valuations from your dashboard and your whole account from your profile page. We will reply within one month.</p>
            <p>If you are unhappy with how we handle your data, you can complain to the Information Commissioner's Office at <a href="https://ico.org.uk/make-a-complaint/" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">ico.org.uk</a>.</p>
          </Section>

          <Section n={7} title="Cookies and browser storage">
            <p>We use only essential browser storage: to keep you signed in, to remember your cookie choice, to remember how you first found us and, for guests, a random token so you can reopen your own valuations. Campaign tags from the link you arrived from are kept in session storage for that tab only. The funnel steps above use no cookies.</p>
            <p>Optional cookies are set only if you click "Accept" in the cookie banner: PostHog analytics cookies, and Meta's advertising cookies (such as _fbp and _fbc) when the Meta Pixel is switched on. "Reject" is as easy as "Accept", and you can change your choice any time via "Cookie settings" in the footer. If you withdraw consent, we stop sending anything to Meta from that point.</p>
          </Section>

          <Section n={8} title="Contact">
            <p><Mail /></p>
          </Section>
        </div>
      </main>
      <Footer />
    </div>
  );
}
