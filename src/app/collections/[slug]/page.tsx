import { Suspense } from "react";
import { PRODUCTS, formatINR } from "@/data/products";
import { TransitionLink } from "@/components/TransitionLink";
import { AccessoryArtwork } from "@/components/AccessoryArtwork";

export function generateStaticParams() {
  return [
    { slug: "racquets" },
    { slug: "shoes" },
    { slug: "bags" },
    { slug: "apparel" },
    { slug: "accessories" },
  ];
}

async function CollectionContent({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const items = PRODUCTS.filter(
    (p) => p.category.toLowerCase() === slug.toLowerCase()
  );
  const displayItems = items.length > 0 ? items : PRODUCTS.slice(0, 6);

  return (
    <div className="site-container">
      <div className="border-b border-black pb-8 mb-12 flex flex-wrap items-end justify-between gap-6">
        <div>
          <span className="type-label block mb-4">
            COLLECTION · MILESTONE 01 STUB
          </span>
          <h1 className="type-display uppercase">{slug}</h1>
        </div>
        <TransitionLink
          href="/"
          className="btn-solid-black px-7 py-3.5 type-label"
        >
          Back to Home
        </TransitionLink>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {displayItems.map((product) => (
          <TransitionLink
            key={product.slug}
            href={`/products/${product.slug}`}
            data-cursor="view"
            className="group border border-black rounded-[28px] p-6 flex flex-col justify-between bg-white text-black hover:bg-black hover:text-white transition-colors duration-300"
          >
            <div className="flex items-center justify-between">
              <span className="type-label">{product.series}</span>
              <span className="type-label">{formatINR(product.price)}</span>
            </div>
            <div className="h-[260px] my-6 flex items-center justify-center">
              <AccessoryArtwork
                product={product}
                className="max-h-full max-w-full"
              />
            </div>
            <div>
              <span className="type-label block mb-1">{product.brand}</span>
              <h2 className="type-heading text-[24px]">{product.name}</h2>
            </div>
          </TransitionLink>
        ))}
      </div>
    </div>
  );
}

export default function CollectionStubPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  return (
    <div
      data-theme="light"
      className="min-h-screen bg-white text-black pt-[120px] pb-24"
    >
      <Suspense fallback={<div className="site-container type-label">LOADING COLLECTION...</div>}>
        <CollectionContent params={params} />
      </Suspense>
    </div>
  );
}
