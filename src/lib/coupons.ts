import { eq } from "drizzle-orm";
import { getDb, schema } from "@/db";

export interface CouponValidationResult {
  valid: boolean;
  error?: string;
  couponId?: string;
  code?: string;
  discountPaise: number;
  description?: string;
}

export async function validateCouponForOrder(params: {
  code: string;
  eligibleSubtotalPaise: number;
  categories: string[];
  items?: Array<{ category: string; lineTotalPaise: number }>;
}): Promise<CouponValidationResult> {
  const normalized = params.code.trim().toUpperCase();
  if (!normalized) {
    return { valid: false, discountPaise: 0, error: "Enter a coupon code." };
  }

  const db = getDb();
  const [coupon] = await db
    .select()
    .from(schema.coupons)
    .where(eq(schema.coupons.code, normalized))
    .limit(1);

  if (!coupon || !coupon.isActive) {
    return { valid: false, discountPaise: 0, error: "Invalid or inactive coupon code." };
  }
  if (coupon.expiresAt && coupon.expiresAt.getTime() < Date.now()) {
    return { valid: false, discountPaise: 0, error: "This coupon has expired." };
  }
  if (
    coupon.maxUsageCount !== null &&
    coupon.usageCount >= coupon.maxUsageCount
  ) {
    return { valid: false, discountPaise: 0, error: "Coupon usage limit reached." };
  }
  if (params.eligibleSubtotalPaise < coupon.minOrderPaise) {
    return {
      valid: false,
      discountPaise: 0,
      error: `Minimum order ₹${Math.round(
        coupon.minOrderPaise / 100
      ).toLocaleString("en-IN")} required for ${coupon.code}.`,
    };
  }
  if (
    coupon.categoryFilter &&
    !params.categories.includes(coupon.categoryFilter)
  ) {
    return {
      valid: false,
      discountPaise: 0,
      error: `${coupon.code} applies to ${coupon.categoryFilter} only.`,
    };
  }

  const discountBasePaise =
    coupon.categoryFilter && params.items
      ? params.items
          .filter((i) => i.category === coupon.categoryFilter)
          .reduce((s, i) => s + i.lineTotalPaise, 0)
      : params.eligibleSubtotalPaise;

  let discountPaise =
    coupon.discountType === "percent"
      ? Math.round((discountBasePaise * coupon.discountValue) / 100)
      : coupon.discountValue;

  if (coupon.maxDiscountPaise !== null && coupon.maxDiscountPaise > 0) {
    discountPaise = Math.min(discountPaise, coupon.maxDiscountPaise);
  }
  discountPaise = Math.min(discountPaise, discountBasePaise);

  return {
    valid: true,
    couponId: coupon.id,
    code: coupon.code,
    discountPaise,
    description: coupon.description,
  };
}
