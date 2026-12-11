import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { mockAdminApi } from "@/lib/api/mock/provider";
import { isSafeUrl } from "@/lib/security/sanitize";
import { requireAdminApi, runWithServerActor } from "@/lib/server/admin-gateway";

export async function GET(request: NextRequest) {
  const auth = await requireAdminApi(request, "canManageContent");
  if ("errorResponse" in auth) return auth.errorResponse;
  const res = await runWithServerActor(auth.user, () => mockAdminApi.content.get());
  return NextResponse.json(res);
}

const ContentPostSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("banners"),
    banners: z.array(
      z.object({
        id: z.string(),
        title: z.string(),
        subtitle: z.string(),
        ctaLabel: z.string(),
        ctaHref: z.string().refine(isSafeUrl, "Unsafe CTA link URL."),
        imageUrl: z.string().refine(isSafeUrl, "Unsafe banner image URL."),
        scheduledPublishAt: z.string(),
        isActive: z.boolean(),
      })
    ),
  }),
  z.object({
    action: z.literal("rails"),
    rails: z.array(
      z.object({
        id: z.string(),
        key: z.enum(["new_arrivals", "best_sellers"]),
        title: z.string(),
        scheduledPublishAt: z.string(),
        productIds: z.array(z.string()),
      })
    ),
  }),
]);

export async function POST(request: NextRequest) {
  const auth = await requireAdminApi(request, "canManageContent");
  if ("errorResponse" in auth) return auth.errorResponse;
  const body = await request.json().catch(() => null);
  const parsed = ContentPostSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || "Invalid content payload." },
      { status: 400 }
    );
  }
  try {
    const res = await runWithServerActor(auth.user, () =>
      parsed.data.action === "banners"
        ? mockAdminApi.content.saveBanners(parsed.data.banners)
        : mockAdminApi.content.saveRails(parsed.data.rails)
    );
    return NextResponse.json(res);
  } catch (err) {
    const msg = (err as Error).message;
    const status = msg.toLowerCase().includes("permission") ? 403 : 400;
    return NextResponse.json({ error: msg }, { status });
  }
}
