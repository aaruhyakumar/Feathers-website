import { Suspense } from "react";
import { PRODUCTS, formatINR, getProductBySlug } from "@/data/products";
import { TransitionLink } from "@/components/TransitionLink";
import { AccessoryArtwork } from "@/components/AccessoryArtwork";

export function generateStaticParams() {
  return PRODUCTS.map((p) => ({ slug: p.slug }));
}

async function ProductContent({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const product = getProductBySlug(slug) ?? PRODUCTS[0];

  return (
    <div className="site-container grid grid-cols-12 gap-8 items-start">
      <div className="col-span-12 lg:col-span-7 border border-black rounded-[28px] p-10 flex items-center justify-center min-h-[520px]">
        <AccessoryArtwork
          product={product}
          className="max-h-[440px] max-w-full"
        />
      </div>
      <div className="col-span-12 lg:col-span-5 flex flex-col gap-6">
        <span className="type-label">
          {product.brand} · {product.series} · MILESTONE 01 STUB
        </span>
        <h1 className="type-heading">{product.name}</h1>
        <p className="type-heading text-[28px]">{formatINR(product.price)}</p>
        <p className="type-body">
          Full PDP with 2.2x zoom, front/back flip, string tension selector, and
          Shopify integration arrives in Milestones 6 &amp; 7.
        </p>
        <div className="border-t border-black pt-6 flex flex-wrap gap-3">
          <TransitionLink
            href={`/collections/${product.category}`}
            className="btn-solid-black px-7 py-3.5 type-label"
          >
            Back to {product.category}
          </TransitionLink>
          <TransitionLink
            href="/"
            className="btn-solid-black px-7 py-3.5 type-label"
          >
            Home
          </TransitionLink>
        </div>
      </div>
    </div>
  );
}

export default function ProductStubPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  return (
    <div
      data-theme="light"
      className="min-h-screen bg-white text-black pt-[120px] pb-24"
    >
      <Suspense fallback={<div className="site-container type-label">LOADING PRODUCT...</div>}>
        <ProductContent params={params} />
      </Suspense>
    </div>
  );
}
