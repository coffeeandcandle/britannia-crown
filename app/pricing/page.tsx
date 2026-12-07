import AccountBand from "../components/AccountBand";
import type { Metadata } from "next";
import Link from "next/link";
import { pageMetadata } from "../lib/seo";
import JsonLd from "../components/JsonLd";
import { collectionSchema } from "../lib/schema";
import { offerForProduct, offerPath } from "../lib/offers";
import Breadcrumbs from "../components/Breadcrumbs";
import BuyButton from "../components/BuyButton";
import FaqSection from "../components/FaqSection";
import { products, formatPrice, getProduct, checkoutOptionsFor, type Product } from "../lib/products";
import { sessionTypes, isBookable, priceLabel } from "../lib/sessions";
import { paymentsEnabled } from "../lib/stripe";
import ConsultationBand from "../components/ConsultationBand";

export const metadata: Metadata = pageMetadata({
  title: "Prices and Plans | Britannia Crown",
  description:
    "Clear prices for Britannia Crown's tutoring membership, consultations and UAE relocation packages. Pay securely online or start with a free consultation.",
  path: "/pricing",
});

const membershipIds = ["membership-foundation", "membership-partner", "membership-full-partner"];
const membershipPerks: Record<string, string[]> = {
  "membership-foundation": ["4 hours of online tutoring a month", "Monthly 15-minute parent check-in", "Message support (48-hour reply)", "Notes after every session"],
  "membership-partner": ["8 hours of online tutoring a month", "The same tutor, at a fixed weekly time", "Monthly 30-minute consultant call", "Same-day message support", "A termly exam strategy session"],
  "membership-full-partner": ["14 hours a month, across up to 2 subjects", "Everything in Partner", "Termly plan review with your consultant", "A direct line to your consultant"],
};
const advocacyIds = ["advocacy-essential", "advocacy-standard", "advocacy-priority"];
const advocacyPerks: Record<string, string[]> = {
  "advocacy-essential": ["2 advocacy hours a month", "Emails drafted and sent to school for you", "One call with the school each month", "Monthly written summary", "WhatsApp replies within 48 hours"],
  "advocacy-standard": ["4 advocacy hours a month", "Everything in Essential", "One online school meeting a month", "Review of reports, IEPs and learning plans", "Written action plan after every meeting", "Same-day WhatsApp replies"],
  "advocacy-priority": ["8 advocacy hours a month", "Everything in Standard", "For active issues: bullying, SEN disputes, exam access, risk of exclusion", "One in-person school visit a month within Greater London (outside Greater London, an additional travel expenses fee applies)", "Priority booking for urgent meetings", "Formal escalation, including complaints to the DfE or local authority (UK) or the KHDA (UAE)", "Weekly updates and WhatsApp replies within 4 working hours"],
};
const uaeIds = ["uae-nursery-search", "uae-school-search", "uae-exam-prep-term", "uae-homeschool-term", "uae-concierge"];

const pick = (ids: string[]) => ids.map((id) => products.find((p) => p.id === id)).filter((p): p is Product => Boolean(p));

const faqs = [
  { q: "How does paying online work?", a: "Choose a service and you'll go to a secure Stripe checkout page. You can pay by card, Apple Pay or Google Pay. You get a receipt by email straight away, and an education consultant contacts you within one working day to get started." },
  { q: "Can I cancel a membership?", a: "Yes. Memberships are monthly with no long-term contract. You can cancel or change your plan at any time from the Billing page in your family portal, or by emailing us." },
  { q: "What currency are the prices in?", a: "All prices are in pounds sterling (GBP) and include all fees. If you pay with a card in another currency, such as UAE dirhams, your card provider converts it automatically." },
  { q: "What if I change my mind?", a: "You can cancel within 14 days of buying for a refund, less the value of any sessions already delivered. Memberships can be cancelled at any time and stop at the end of the month you've paid for. Our refunds and cancellations policy has the full details." },
  { q: "I'm not sure which option is right for us", a: "Book a free 30-minute consultation. We'll talk through your child's needs and recommend the right option, with no obligation to buy anything." },
  { q: "Is my payment secure?", a: "Payments are handled by Stripe, which is used by millions of businesses. We never see or store your card details." },
];

function ProductCard({ p, perks, featured }: { p: Product; perks?: string[]; featured?: boolean }) {
  const checkoutOptions = checkoutOptionsFor(p);
  const hasBillingChoice = checkoutOptions.length > 1;
  return (
    <article className={`shop-card${featured ? " is-featured" : ""}`}>
      <h3>{p.name.replace("Academic Partner Membership: ", "").replace("Advocacy Plan: ", "").replace(" (Dubai)", "")}</h3>
      <p className="shop-price">
        <span>{formatPrice(p)}</span> {p.unit}
      </p>
      <p className="shop-desc">{p.description}</p>
      {perks && (
        <ul className="shop-perks">
          {perks.map((x) => <li key={x}>{x}</li>)}
        </ul>
      )}
      <div className="shop-actions">
        {paymentsEnabled ? checkoutOptions.map((option, index) => (
          <BuyButton
            key={option.id}
            product={option}
            enabled
            label={hasBillingChoice
              ? option.mode === "subscription" ? "Subscribe monthly" : "Buy one month"
              : option.mode === "subscription" ? (p.id.startsWith("advocacy-") ? "Start plan" : "Start membership") : "Buy now"}
            className={index === 0 && featured ? "btn-primary" : "btn-secondary"}
          />
        )) : (
          <BuyButton product={p} enabled={false} label="Enquire about this" className={featured ? "btn-primary" : "btn-secondary"} />
        )}
        {checkoutOptions.some((option) => option.mode === "subscription") && <span className="shop-note">Subscription renews monthly until cancelled.</span>}
      </div>
    </article>
  );
}

export default function PricingPage() {
  const memberships = pick(membershipIds);
  const uae = pick(uaeIds);
  const advocacy = pick(advocacyIds);

  return (
    <>
      <JsonLd data={collectionSchema({ name: "Britannia Crown prices and plans", description: "Prices for tutoring membership, consultations and UAE relocation packages.", path: "/pricing", items: [...memberships, ...uae].map((p) => { const o = offerForProduct(p.id); return { name: p.name, path: o ? offerPath(o) : "/pricing" }; }) })} />
      <section className="uk-sub-hero">
        <div className="uk-wrap">
          <Breadcrumbs crumbs={[{ name: "Home", path: "/" }, { name: "Prices", path: "/pricing" }]} />
          <h1>Clear prices, and you can pay online</h1>
          <p>Choose a service and pay securely, or start with a free consultation if you&apos;d like advice first.</p>
          <ul className="shop-trust">
            <li>Secure payment by Stripe</li>
            <li>Memberships cancel anytime</li>
            <li>First consultation free</li>
          </ul>
        </div>
      </section>

      <nav className="shop-jump uk-wrap" aria-label="On this page">
        <a href="#consultation">Strategy session (£150)</a>
        <a href="#consultations">Free call, trial lesson &amp; level assessment</a>
        <a href="#membership">Tutoring membership</a>
        <a href="#advocacy">School advocacy</a>
        <a href="#tailored">Consultancy</a>
        <a href="#uae">Moving to Dubai</a>
      </nav>

      <ConsultationBand tone="white" />

      <section className="uk-section cream" id="consultations">
        <div className="uk-wrap">
          <div className="uk-head">
            <h2 className="uk-h2">Consultations, trial lessons and level assessments</h2>
            <p className="uk-lead">Not sure what you need? Most families start with a free call.</p>
          </div>
          <div className="shop-grid">
            {sessionTypes.map((s) => (
              <article className={`shop-card${s.price === null ? " is-featured" : ""}`} key={s.id}>
                <h3>{s.name}</h3>
                <p className="shop-price">
                  <span>{priceLabel(s)}</span> {s.minutes} minutes
                </p>
                <p className="shop-desc">{s.summary}</p>
                <ul className="shop-perks">{s.includes.map((x) => <li key={x}>{x}</li>)}</ul>
                <div className="shop-actions">
                  {s.productId ? (
                    <a href={`/api/checkout?product=${s.productId}&return_path=/pricing`} className="btn-secondary">Pay and book</a>
                  ) : (
                    <Link href={`/book-consultation?session=${s.id}`} className={s.price === null ? "btn-primary" : "btn-secondary"}>
                      {isBookable(s) ? "Choose a time" : "Request this session"}
                    </Link>
                  )}
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="uk-section white" id="membership">
        <div className="uk-wrap">
          <div className="uk-head">
            <h2 className="uk-h2">Academic Partner Membership</h2>
            <p className="uk-lead">
              Regular online tutoring with vetted UK tutors, overseen by your own education consultant.{" "}
              <Link href="/membership">How membership works</Link>.
            </p>
          </div>
          <div className="shop-grid">
            {memberships.map((p) => (
              <ProductCard key={p.id} p={p} perks={membershipPerks[p.id]} featured={p.id === "membership-partner"} />
            ))}
          </div>
        </div>
      </section>

      <section className="uk-section cream" id="advocacy">
        <div className="uk-wrap">
          <div className="uk-head">
            <h2 className="uk-h2">Advocacy Plan</h2>
            <p className="uk-lead">
              We speak to the school, so you don&apos;t have to. A dedicated consultant liaises with teachers, the SENCO and senior leaders on your behalf.{" "}
              <Link href="/advocacy-plan">How the Advocacy Plan works</Link>.
            </p>
          </div>
          <div className="shop-grid">
            {advocacy.map((p) => (
              <ProductCard key={p.id} p={p} perks={advocacyPerks[p.id]} featured={p.id === "advocacy-standard"} />
            ))}
          </div>
          <p className="shop-terms">
            Extra hours £120 each, agreed in advance. Academic Partner members get 10% off, applied automatically at checkout. Unused hours roll over for one month. Billed monthly with a one-term
            minimum, then rolling monthly. We advocate and liaise; we don&apos;t give legal advice.
          </p>
        </div>
      </section>

      <section className="uk-section white" id="tailored">
        <div className="uk-wrap uk-split">
          <div>
            <h2 className="uk-h2">Tutoring, home education and school placement in the UK</h2>
          </div>
          <div className="uk-prose">
            <p>These services depend on your child&apos;s subjects, stage and goals, so we quote after a short conversation. You&apos;ll get a clear price before you commit to anything.</p>
            <div className="uk-hero-actions">
              <Link href="/contact" className="btn-primary">Ask for a quote</Link>
              <Link href="/book-consultation" className="btn-secondary">Book a free call</Link>
            </div>
          </div>
        </div>
      </section>

      <section className="uk-section cream" id="uae">
        <div className="uk-wrap">
          <div className="uk-head">
            <h2 className="uk-h2">Packages for families relocating to Dubai</h2>
            <p className="uk-lead">
              Fixed prices for school and nursery placement, exam preparation and ongoing support.{" "}
              <Link href="/uae">More about our UAE services</Link>.
            </p>
          </div>
          <div className="shop-grid">
            {uae.map((p) => <ProductCard key={p.id} p={p} />)}
          </div>
        </div>
      </section>

      <AccountBand variant="inline" location="pricing_page" />

      <FaqSection faqs={faqs} tone="cream" />

      <section className="uk-section white">
        <div className="uk-wrap">
          <p className="shop-terms">
            Prices include all fees. By paying online you agree to our <Link href="/terms-and-conditions">terms and conditions</Link> and <Link href="/refunds-and-cancellations">refunds and cancellations policy</Link>.
            Questions before you buy? <Link href="/contact">Send us an enquiry</Link>.
          </p>
        </div>
      </section>
    </>
  );
}
