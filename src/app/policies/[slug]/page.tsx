import { Suspense } from "react";
import { TransitionLink } from "@/components/TransitionLink";

const POLICIES: Record<
  string,
  { title: string; updated: string; sections: Array<{ heading: string; body: string }> }
> = {
  privacy: {
    title: "Privacy Policy",
    updated: "December 2026",
    sections: [
      {
        heading: "1. Data Collected",
        body: "We collect only the customer contact, shipping, and GST billing information required to process orders, arrange courier delivery, issue GST tax invoices, and support returns.",
      },
      {
        heading: "2. Payment Security",
        body: "Card, UPI, and net-banking credentials are handled exclusively by our PCI-DSS compliant Indian payment gateway partners. Feathers Badminton never stores card numbers or bank PINs.",
      },
      {
        heading: "3. Data Retention & Requests",
        body: "Tax invoice records are retained as mandated under Indian GST law. Contact support@feathersbadminton.in to request correction or deletion of account records.",
      },
    ],
  },
  terms: {
    title: "Terms of Service",
    updated: "December 2026",
    sections: [
      {
        heading: "1. Pricing & GST",
        body: "All prices displayed on Feathers Badminton are in Indian Rupees (INR) inclusive of applicable GST unless noted otherwise. Final order totals and discounts are computed authoritatively on the server.",
      },
      {
        heading: "2. Stock Reservations",
        body: "Checkout initiates a temporary 15-minute stock reservation. Unpaid prepaid orders expire automatically and release inventory back to the store.",
      },
    ],
  },
  shipping: {
    title: "Shipping Policy",
    updated: "December 2026",
    sections: [
      {
        heading: "1. Dispatch & Transit",
        body: "Orders confirmed before 2:00 PM IST ship the same business day via insured courier partners. Metro cities deliver in 2–3 business days; rest of India in 4–6 business days.",
      },
      {
        heading: "2. Free Shipping & COD",
        body: "Orders above ₹4,999 qualify for free shipping. Cash on Delivery is subject to PIN-code serviceability and configured order caps.",
      },
    ],
  },
  returns: {
    title: "Returns & Refunds",
    updated: "December 2026",
    sections: [
      {
        heading: "1. 7-Day Court Gear Return Window",
        body: "Unused racquets (with factory grip plastic intact), unworn indoor shoes, and sealed bags may be returned within 7 days of delivery via the Orders portal (/account).",
      },
      {
        heading: "2. Refunds",
        body: "Approved returns are inspected and refunded to the original payment method within 3–5 business days, accompanied by a GST credit note.",
      },
    ],
  },
  contact: {
    title: "Contact & Support",
    updated: "December 2026",
    sections: [
      {
        heading: "Flagship Pro Shop",
        body: "Feathers Badminton Pvt. Ltd., 100ft Road, Indiranagar, Bengaluru, Karnataka 560038. Open Daily 10:00 AM – 8:30 PM IST.",
      },
      {
        heading: "Order & Stringing Support",
        body: "Email: support@feathersbadminton.in · Phone: +91 98000 10001 · Track existing orders anytime at /account.",
      },
    ],
  },
};

export function generateStaticParams() {
  return Object.keys(POLICIES).map((slug) => ({ slug }));
}

async function PolicyContent({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const doc = POLICIES[slug] ?? POLICIES.contact;

  return (
    <div className="site-container max-w-3xl space-y-8">
      <div className="border-b border-black pb-6">
        <span className="type-label block mb-2">
          FEATHERS POLICY · UPDATED {doc.updated}
        </span>
        <h1 className="type-display uppercase">{doc.title}</h1>
      </div>

      <div className="space-y-6">
        {doc.sections.map((s) => (
          <div key={s.heading} className="space-y-2 border-b border-black/15 pb-5">
            <h2 className="font-semibold text-lg">{s.heading}</h2>
            <p className="type-body text-black/75">{s.body}</p>
          </div>
        ))}
      </div>

      <TransitionLink href="/" className="btn-solid-black px-7 py-3.5 type-label inline-flex">
        Back to Storefront
      </TransitionLink>
    </div>
  );
}

export default function PolicyPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  return (
    <div
      data-theme="light"
      className="min-h-screen bg-white text-black pt-[120px] pb-24"
    >
      <Suspense fallback={<div className="site-container type-label">LOADING...</div>}>
        <PolicyContent params={params} />
      </Suspense>
    </div>
  );
}
