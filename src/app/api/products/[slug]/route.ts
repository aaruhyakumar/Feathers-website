import { and, eq } from "drizzle-orm";
import { NextResponse, type NextRequest } from "next/server";
import { getDb, schema } from "@/db";
import { ensureDbReady } from "@/db/bootstrap";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params;
  await ensureDbReady();
  const db = getDb();

  const [product] = await db
    .select()
    .from(schema.products)
    .where(
      and(eq(schema.products.slug, slug), eq(schema.products.status, "published"))
    )
    .limit(1);

  if (!product) {
    return NextResponse.json({ error: "Product not found" }, { status: 404 });
  }

  const variants = await db
    .select()
    .from(schema.productVariants)
    .where(eq(schema.productVariants.productId, product.id));

  return NextResponse.json({
    product: {
      id: product.id,
      slug: product.slug,
      name: product.name,
      brand: product.brand,
      series: product.series,
      category: product.category,
      description: product.description,
      pricePaise: product.pricePaise,
      compareAtPricePaise: product.compareAtPricePaise,
      hsnCode: product.hsnCode,
      gstRateBps: product.gstRateBps,
      theme: product.theme,
      badges: product.badges,
      specs: product.specs,
      images: product.images,
      variants: variants.map((v) => {
        const availableOnline = Math.max(
          0,
          v.onlineAllocation - v.safetyBuffer - v.reservedStock
        );
        return {
          id: v.id,
          productId: v.productId,
          sku: v.sku,
          title: v.title,
          colourName: v.colourName,
          colourHex: v.colourHex,
          sizeLabel: v.sizeLabel,
          pricePaise: v.pricePaise,
          inStock: availableOnline > 0,
          availableOnline,
        };
      }),
    },
  });
}
