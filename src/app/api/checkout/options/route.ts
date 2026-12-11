import { eq } from "drizzle-orm";
import { NextResponse, type NextRequest } from "next/server";
import { getDb, schema } from "@/db";
import { ensureDbReady } from "@/db/bootstrap";

export async function GET(request: NextRequest) {
  await ensureDbReady();
  const db = getDb();

  const pincode = request.nextUrl.searchParams.get("pincode")?.trim() ?? "";

  const [settings] = await db
    .select()
    .from(schema.storeSettings)
    .where(eq(schema.storeSettings.id, 1))
    .limit(1);

  const codEnabled = settings?.codEnabled ?? true;
  const allowed = settings?.codAllowedPincodes ?? [];
  const codEligibleForPincode =
    codEnabled &&
    (!pincode || allowed.length === 0 || allowed.includes(pincode));

  const metroPrefix = ["1", "4", "5", "6"].includes(pincode.charAt(0));
  const estimatedDays = pincode ? (metroPrefix ? "2–3" : "4–6") : "3–5";

  return NextResponse.json({
    codEnabled,
    codMaxOrderPaise: settings?.codMaxOrderPaise ?? 1500000,
    codEligibleForPincode,
    freeShippingThresholdPaise:
      settings?.freeShippingThresholdPaise ?? 499900,
    defaultShippingPaise: settings?.defaultShippingPaise ?? 14900,
    estimatedDays,
  });
}
