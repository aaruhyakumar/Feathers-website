import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { mockAdminApi } from "@/lib/api/mock/provider";
import { requireAdminApi, runWithServerActor } from "@/lib/server/admin-gateway";

export async function GET(request: NextRequest) {
  const auth = await requireAdminApi(request, "canEditSettings");
  if ("errorResponse" in auth) return auth.errorResponse;
  const res = await runWithServerActor(auth.user, () => mockAdminApi.settings.get());
  return NextResponse.json(res);
}

const SettingsSchema = z.object({
  storeName: z.string().min(2),
  gstin: z.string().min(10),
  state: z.string().min(2),
  address: z.string().min(2),
  supportPhone: z.string().min(5),
  supportEmail: z.string().email(),
  hsnRates: z.array(
    z.object({
      hsnCode: z.string(),
      description: z.string(),
      gstRateBps: z.number().int().min(0).max(2800),
    })
  ),
  shipping: z.object({
    freeShippingThresholdPaise: z.number().int().nonnegative(),
    standardFeePaise: z.number().int().nonnegative(),
    localDeliveryPincodes: z.string(),
  }),
  payments: z.object({
    upiEnabled: z.boolean(),
    netbankingEnabled: z.boolean(),
    cardEnabled: z.boolean(),
    codEnabled: z.boolean(),
    codMaxOrderPaise: z.number().int().nonnegative(),
    codAllowedPinPrefixes: z.string(),
  }),
  templates: z.object({
    orderPlacedSms: z.string(),
    shippedWhatsapp: z.string(),
    invoiceEmailSubject: z.string(),
  }),
  integrations: z.object({
    gatewayProvider: z.enum(["Razorpay", "Cashfree", "PayU"]),
    courierProvider: z.enum(["Delhivery", "Shiprocket"]),
    billingMode: z.enum([
      "Case A · Live API",
      "Case B1 · Allocated Online Stock",
      "Case C · In-House POS & GST",
    ]),
  }),
});

export async function POST(request: NextRequest) {
  const auth = await requireAdminApi(request, "canEditSettings");
  if ("errorResponse" in auth) return auth.errorResponse;
  const body = await request.json().catch(() => null);
  const parsed = SettingsSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid settings payload." }, { status: 400 });
  }
  const res = await runWithServerActor(auth.user, () =>
    mockAdminApi.settings.update(parsed.data)
  );
  return NextResponse.json(res);
}

export async function PATCH(request: NextRequest) {
  const auth = await requireAdminApi(request, "canEditSettings");
  if ("errorResponse" in auth) return auth.errorResponse;
  const body = await request.json().catch(() => null);
  const parsed = z
    .object({ target: z.enum(["gateway", "courier", "billing"]) })
    .safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid integration target." }, { status: 400 });
  }
  const res = await runWithServerActor(auth.user, () =>
    mockAdminApi.settings.testIntegration(parsed.data.target)
  );
  return NextResponse.json(res);
}
