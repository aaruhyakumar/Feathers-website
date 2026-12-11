import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { ProductCategorySchema } from "@/lib/api/types";
import { mockAdminApi } from "@/lib/api/mock/provider";
import { isSafeUrl } from "@/lib/security/sanitize";
import {
  parsePaginationQuery,
  requireAdminApi,
  runWithServerActor,
} from "@/lib/server/admin-gateway";

export async function GET(request: NextRequest) {
  const auth = await requireAdminApi(request, "canManageProducts");
  if ("errorResponse" in auth) return auth.errorResponse;
  const query = parsePaginationQuery(request);
  const data = await runWithServerActor(auth.user, () =>
    mockAdminApi.products.list(query)
  );
  return NextResponse.json(data);
}

const ProductUpsertSchema = z.object({
  id: z.string().optional(),
  name: z.string().trim().min(2),
  slug: z.string().optional(),
  brand: z.string().trim().min(1),
  series: z.string().trim().min(1),
  category: ProductCategorySchema,
  description: z.string().trim().min(2),
  attributes: z.record(z.string(), z.string()),
  hsnCode: z.string().trim().min(4),
  gstRateBps: z.number().int().min(0).max(2800),
  status: z.enum(["published", "draft", "archived"]),
  images: z.array(z.string().refine(isSafeUrl, "Invalid image URL.")),
  seoTitle: z.string().optional(),
  seoDescription: z.string().optional(),
  variants: z
    .array(
      z.object({
        id: z.string().optional(),
        sku: z.string().trim().min(2),
        barcode: z.string().trim().min(4),
        optionSummary: z.string(),
        colour: z.string(),
        sizeOrSpec: z.string(),
        pricePaise: z.number().int().nonnegative(),
        compareAtPricePaise: z.number().int().nonnegative().nullable(),
        costPricePaise: z.number().int().nonnegative(),
        stockQty: z.number().int().nonnegative(),
        lowStockThreshold: z.number().int().nonnegative(),
      })
    )
    .min(1),
});

export async function POST(request: NextRequest) {
  const auth = await requireAdminApi(request, "canManageProducts");
  if ("errorResponse" in auth) return auth.errorResponse;
  const body = await request.json().catch(() => null);
  const parsed = ProductUpsertSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid product payload." },
      { status: 400 }
    );
  }
  try {
    const product = await runWithServerActor(auth.user, () =>
      mockAdminApi.products.upsert(parsed.data)
    );
    return NextResponse.json(product);
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 403 });
  }
}
