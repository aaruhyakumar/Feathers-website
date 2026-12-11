import { z } from "zod";
import type { AdminRole, OrderStatus, PaymentStatus } from "@/config/admin";

export const RoleSchema = z.enum(["owner", "manager", "staff", "viewer"]);
export type Role = z.infer<typeof RoleSchema>;

export const UserSchema = z.object({
  id: z.string(),
  name: z.string().min(2),
  email: z.string().email(),
  phone: z.string(),
  role: RoleSchema,
  twoFactorEnabled: z.boolean(),
  isActive: z.boolean(),
  lastLoginAt: z.string().nullable(),
});
export type User = z.infer<typeof UserSchema>;

export const VariantSchema = z.object({
  id: z.string(),
  productId: z.string(),
  sku: z.string().min(2),
  barcode: z.string(),
  optionSummary: z.string(),
  colour: z.string(),
  sizeOrSpec: z.string(),
  pricePaise: z.number().int().nonnegative(),
  compareAtPricePaise: z.number().int().nonnegative().nullable(),
  costPricePaise: z.number().int().nonnegative(),
  stockQty: z.number().int().nonnegative(),
  reservedQty: z.number().int().nonnegative(),
  lowStockThreshold: z.number().int().nonnegative(),
});
export type Variant = z.infer<typeof VariantSchema>;

export const ProductCategorySchema = z.enum([
  "racquets",
  "shoes",
  "bags",
  "apparel",
  "grips",
  "accessories",
]);

export const ProductSchema = z.object({
  id: z.string(),
  slug: z.string(),
  name: z.string().min(2),
  brand: z.string().min(1),
  series: z.string(),
  category: ProductCategorySchema,
  description: z.string(),
  attributes: z.record(z.string(), z.string()),
  hsnCode: z.string(),
  gstRateBps: z.number().int().min(0).max(2800),
  status: z.enum(["published", "draft", "archived"]),
  thumbnailUrl: z.string(),
  images: z.array(z.string()),
  pricePaise: z.number().int().nonnegative(),
  totalStock: z.number().int().nonnegative(),
  stockHealth: z.enum(["in_stock", "low_stock", "out_of_stock"]),
  variants: z.array(VariantSchema),
  updatedAt: z.string(),
});
export type Product = z.infer<typeof ProductSchema>;

export const OrderItemSchema = z.object({
  id: z.string(),
  productId: z.string(),
  variantId: z.string(),
  sku: z.string(),
  productName: z.string(),
  variantLabel: z.string(),
  thumbnailUrl: z.string(),
  hsnCode: z.string(),
  gstRateBps: z.number().int(),
  quantity: z.number().int().positive(),
  unitPricePaise: z.number().int().nonnegative(),
  gstPaise: z.number().int().nonnegative(),
  totalPaise: z.number().int().nonnegative(),
});
export type OrderItem = z.infer<typeof OrderItemSchema>;

export const PaymentMethodSchema = z.enum(["upi", "netbanking", "card", "cod", "cash"]);
export type PaymentMethod = z.infer<typeof PaymentMethodSchema>;
export const PaymentSchema = z.object({
  id: z.string(),
  method: PaymentMethodSchema,
  status: z.enum(["pending", "paid", "failed", "refunded", "partially_refunded"]),
  gatewayRef: z.string().nullable(),
  amountPaise: z.number().int().nonnegative(),
  paidAt: z.string().nullable(),
});
export type Payment = z.infer<typeof PaymentSchema>;

export const ShipmentSchema = z.object({
  id: z.string(),
  courier: z.string().nullable(),
  trackingNumber: z.string().nullable(),
  labelUrl: z.string().nullable(),
  shippedAt: z.string().nullable(),
  deliveredAt: z.string().nullable(),
});
export type Shipment = z.infer<typeof ShipmentSchema>;

export const OrderStatusSchema = z.enum([
  "placed",
  "paid",
  "invoiced",
  "packed",
  "shipped",
  "delivered",
  "cancelled",
  "returned",
]);

export const OrderTimelineEventSchema = z.object({
  id: z.string(),
  status: OrderStatusSchema,
  actorName: z.string(),
  note: z.string(),
  createdAt: z.string(),
});

export const OrderSchema = z.object({
  id: z.string(),
  orderNumber: z.string(),
  customerId: z.string(),
  customerName: z.string(),
  customerEmail: z.string().email(),
  customerPhone: z.string(),
  city: z.string(),
  state: z.string(),
  pincode: z.string(),
  addressLine: z.string(),
  gstin: z.string().nullable(),
  channel: z.enum(["online", "pos"]),
  status: OrderStatusSchema,
  paymentStatus: z.enum(["pending", "paid", "failed", "refunded", "partially_refunded"]),
  paymentMethod: PaymentMethodSchema,
  payment: PaymentSchema,
  shipment: ShipmentSchema,
  invoiceId: z.string().nullable(),
  invoiceNumber: z.string().nullable(),
  itemsCount: z.number().int().nonnegative(),
  items: z.array(OrderItemSchema),
  subtotalPaise: z.number().int().nonnegative(),
  gstPaise: z.number().int().nonnegative(),
  shippingPaise: z.number().int().nonnegative(),
  discountPaise: z.number().int().nonnegative(),
  totalPaise: z.number().int().nonnegative(),
  refundedPaise: z.number().int().nonnegative().optional(),
  notes: z.string().nullable(),
  timeline: z.array(OrderTimelineEventSchema),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type Order = z.infer<typeof OrderSchema>;

export const InvoiceSchema = z.object({
  id: z.string(),
  invoiceNumber: z.string(),
  orderId: z.string(),
  orderNumber: z.string(),
  customerName: z.string(),
  customerGstin: z.string().nullable(),
  taxablePaise: z.number().int(),
  cgstPaise: z.number().int(),
  sgstPaise: z.number().int(),
  igstPaise: z.number().int(),
  totalPaise: z.number().int(),
  status: z.enum(["issued", "cancelled_by_credit_note"]),
  pdfUrl: z.string(),
  issuedAt: z.string(),
});
export type Invoice = z.infer<typeof InvoiceSchema>;

export const CreditNoteSchema = z.object({
  id: z.string(),
  creditNoteNumber: z.string(),
  invoiceId: z.string(),
  invoiceNumber: z.string(),
  orderNumber: z.string(),
  reason: z.string(),
  amountPaise: z.number().int(),
  gstPaise: z.number().int(),
  issuedAt: z.string(),
});
export type CreditNote = z.infer<typeof CreditNoteSchema>;

export const CustomerSchema = z.object({
  id: z.string(),
  name: z.string(),
  email: z.string().email(),
  phone: z.string(),
  city: z.string(),
  state: z.string(),
  pincode: z.string(),
  gstin: z.string().nullable(),
  ordersCount: z.number().int().nonnegative(),
  totalSpentPaise: z.number().int().nonnegative(),
  notes: z.string().nullable(),
  lastOrderAt: z.string(),
});
export type Customer = z.infer<typeof CustomerSchema>;

export const ReturnSchema = z.object({
  id: z.string(),
  orderId: z.string(),
  orderNumber: z.string(),
  customerName: z.string(),
  reason: z.string(),
  status: z.enum(["requested", "approved", "received", "refunded"]),
  refundAmountPaise: z.number().int().nonnegative(),
  restock: z.boolean(),
  createdAt: z.string(),
});
export type ReturnRecord = z.infer<typeof ReturnSchema>;

export const CouponSchema = z.object({
  id: z.string(),
  code: z.string(),
  discountType: z.enum(["percent", "flat"]),
  discountValue: z.number().int().positive(),
  minOrderPaise: z.number().int().nonnegative(),
  categoryLimit: z.string().nullable(),
  usageCount: z.number().int().nonnegative(),
  usageLimit: z.number().int().nullable(),
  isActive: z.boolean(),
  startsAt: z.string(),
  endsAt: z.string().nullable(),
});
export type Coupon = z.infer<typeof CouponSchema>;

export const TournamentSchema = z.object({
  id: z.string(),
  title: z.string(),
  city: z.string(),
  venue: z.string(),
  startDate: z.string(),
  categories: z.array(z.string()),
  entryFeePaise: z.number().int().nonnegative(),
  capacity: z.number().int().positive(),
  registrationsCount: z.number().int().nonnegative(),
  status: z.enum(["open", "closed", "completed"]),
});
export type Tournament = z.infer<typeof TournamentSchema>;

export const RegistrationSchema = z.object({
  id: z.string(),
  tournamentId: z.string(),
  playerName: z.string(),
  email: z.string().email(),
  phone: z.string(),
  category: z.string(),
  paymentStatus: z.enum(["paid", "pending"]),
  createdAt: z.string(),
});
export type Registration = z.infer<typeof RegistrationSchema>;

export const StockMovementSchema = z.object({
  id: z.string(),
  variantId: z.string(),
  sku: z.string(),
  productName: z.string(),
  delta: z.number().int(),
  reason: z.enum([
    "order",
    "damage",
    "loss",
    "count_correction",
    "supplier_return",
    "goods_received",
    "restock",
  ]),
  reference: z.string(),
  actorName: z.string(),
  createdAt: z.string(),
});
export type StockMovement = z.infer<typeof StockMovementSchema>;

export const SupplierSchema = z.object({
  id: z.string(),
  name: z.string(),
  gstin: z.string(),
  phone: z.string(),
  email: z.string().email(),
  city: z.string(),
});
export type Supplier = z.infer<typeof SupplierSchema>;

export const PurchaseOrderSchema = z.object({
  id: z.string(),
  poNumber: z.string(),
  supplierId: z.string(),
  supplierName: z.string(),
  status: z.enum(["draft", "ordered", "received"]),
  totalPaise: z.number().int().nonnegative(),
  itemsCount: z.number().int().nonnegative(),
  createdAt: z.string(),
});
export type PurchaseOrder = z.infer<typeof PurchaseOrderSchema>;

export const AuditEntrySchema = z.object({
  id: z.string(),
  actorId: z.string(),
  actorName: z.string(),
  actorRole: RoleSchema,
  action: z.string(),
  entityType: z.string(),
  entityId: z.string(),
  reason: z.string().nullable(),
  beforeSummary: z.string().nullable(),
  afterSummary: z.string().nullable(),
  createdAt: z.string(),
});
export type AuditEntry = z.infer<typeof AuditEntrySchema>;

export interface NotificationAlert {
  id: string;
  severity: "red" | "amber" | "blue";
  title: string;
  detail: string;
  href: string;
  createdAt: string;
}

export interface SyncHealth {
  status: "healthy" | "sync_error";
  billingMode: string;
  lastSuccessfulSyncAt: string;
  queueSize: number;
  failedJobsCount: number;
}

export interface PaginatedQuery {
  page: number;
  pageSize: number;
  sort?: string; // e.g. "createdAt:desc"
  search?: string;
  filters?: Record<string, string | undefined>;
}

export interface PaginatedResult<T> {
  items: T[];
  total: number;
  nextCursor: number | null;
}

export interface GlobalSearchResults {
  orders: Array<{ id: string; orderNumber: string; customerName: string; customerPhone: string; totalPaise: number; status: OrderStatus }>;
  products: Array<{ id: string; name: string; sku: string; brand: string; pricePaise: number; totalStock: number }>;
  customers: Array<{ id: string; name: string; phone: string; city: string; ordersCount: number }>;
}

export type DashboardChartRange = "day" | "week" | "month";

export interface DashboardStatMetric {
  value: number;
  yesterdayValue: number;
  deltaPercent: number;
  trend: "up" | "down" | "flat";
}

export interface DashboardChartPoint {
  label: string;
  revenuePaise: number;
  orders: number;
}

export interface DashboardAttentionItem {
  id: string;
  severity: "red" | "amber" | "blue";
  title: string;
  count: number;
  detail: string;
  href: string;
}

export interface DashboardTopSeller {
  productId: string;
  name: string;
  brand: string;
  category: string;
  unitsSold: number;
  revenuePaise: number;
  stockTotal: number;
}

export interface DashboardShipmentSummary {
  id: string;
  orderNumber: string;
  customerName: string;
  city: string;
  courier: string;
  trackingNumber: string | null;
  status: OrderStatus;
  createdAt: string;
}

export interface DashboardSummary {
  anchorDate: string;
  todayOrders: DashboardStatMetric;
  todayRevenue: DashboardStatMetric;
  ordersToShip: DashboardStatMetric;
  lowStockItems: DashboardStatMetric;
  range: DashboardChartRange;
  chartSeries: DashboardChartPoint[];
  recentOrders: Order[];
  attentionItems: DashboardAttentionItem[];
  topSellersWeek: DashboardTopSeller[];
  todaysShipments: DashboardShipmentSummary[];
  upcomingTournament: Tournament | null;
}

export const LoginFormSchema = z.object({
  email: z.string().trim().email("Enter a valid email address"),
  password: z.string().min(1, "Password is required"),
  totpCode: z.string().trim().optional(),
});
export type LoginFormInput = z.infer<typeof LoginFormSchema>;

// --- Extended Admin Interfaces (Milestones 3-12) ---

export interface OrderNotificationEntry {
  id: string;
  channel: "email" | "sms" | "whatsapp";
  template: string;
  recipient: string;
  status: "sent" | "queued" | "failed";
  sentAt: string;
}

export interface DebitNote {
  id: string;
  debitNoteNumber: string;
  invoiceId: string;
  invoiceNumber: string;
  orderNumber: string;
  reason: string;
  amountPaise: number;
  gstPaise: number;
  issuedAt: string;
}

export interface VariantWithProduct {
  variant: Variant;
  productId: string;
  productName: string;
  brand: string;
  category: string;
  hsnCode: string;
  gstRateBps: number;
  availableQty: number;
  stockHealth: "in_stock" | "low_stock" | "out_of_stock";
}

export interface ProductUpsertInput {
  id?: string;
  name: string;
  slug?: string;
  brand: string;
  series: string;
  category: z.infer<typeof ProductCategorySchema>;
  description: string;
  attributes: Record<string, string>;
  hsnCode: string;
  gstRateBps: number;
  status: "published" | "draft" | "archived";
  images: string[];
  imageAltTexts?: Record<string, string>;
  seoTitle?: string;
  seoDescription?: string;
  variants: Array<{
    id?: string;
    sku: string;
    barcode: string;
    optionSummary: string;
    colour: string;
    sizeOrSpec: string;
    pricePaise: number;
    compareAtPricePaise: number | null;
    costPricePaise: number;
    stockQty: number;
    lowStockThreshold: number;
  }>;
}

export interface BulkProductUpdateInput {
  productIds: string[];
  action: "publish" | "draft" | "archive" | "price_percent" | "stock_delta" | "category";
  value?: string | number;
  reason: string;
}

export interface InventoryAdjustmentInput {
  variantId: string;
  mode: "add" | "remove" | "set";
  quantity: number;
  reason: "damage" | "loss" | "count_correction" | "supplier_return";
  note: string;
}

export interface StockTakeEntryInput {
  variantId: string;
  countedQty: number;
}

export interface PosSplitPaymentInput {
  method: "cash" | "upi" | "card" | "pending";
  amountPaise: number;
  reference?: string;
}

export interface PosCartLine {
  variantId: string;
  productId: string;
  sku: string;
  barcode: string;
  productName: string;
  variantLabel: string;
  hsnCode: string;
  gstRateBps: number;
  unitPricePaise: number;
  quantity: number;
}

export interface PosSaleInput {
  customerId?: string;
  customerName: string;
  customerPhone: string;
  customerGstin?: string | null;
  customerState?: string;
  lines: PosCartLine[];
  discountPaise: number;
  discountApprovedBy?: string;
  payments: PosSplitPaymentInput[];
}

export interface HeldBill {
  id: string;
  label: string;
  customerName: string;
  customerPhone: string;
  lines: PosCartLine[];
  discountPaise: number;
  heldAt: string;
  heldBy: string;
}

export interface PosDayClosing {
  id: string;
  closedAt: string;
  closedBy: string;
  expectedCashPaise: number;
  countedCashPaise: number;
  variancePaise: number;
  upiTotalPaise: number;
  cardTotalPaise: number;
  pendingCreditPaise: number;
  billsCount: number;
  note: string;
}

export interface TournamentDrawMatch {
  id: string;
  round: string;
  court: string;
  playerA: string;
  playerB: string;
  score: string;
  winner: string | null;
}

export interface TournamentExtended {
  tournament: Tournament;
  rules: string;
  draws: TournamentDrawMatch[];
  galleryUrls: string[];
}

export interface HomepageBanner {
  id: string;
  title: string;
  subtitle: string;
  ctaLabel: string;
  ctaHref: string;
  imageUrl: string;
  scheduledPublishAt: string;
  isActive: boolean;
}

export interface CuratedRail {
  id: string;
  key: "new_arrivals" | "best_sellers";
  title: string;
  scheduledPublishAt: string;
  productIds: string[];
}

export interface ContentState {
  banners: HomepageBanner[];
  rails: CuratedRail[];
}

export interface StoreSettings {
  storeName: string;
  gstin: string;
  state: string;
  address: string;
  supportPhone: string;
  supportEmail: string;
  hsnRates: Array<{ hsnCode: string; description: string; gstRateBps: number }>;
  shipping: {
    freeShippingThresholdPaise: number;
    standardFeePaise: number;
    localDeliveryPincodes: string;
  };
  payments: {
    upiEnabled: boolean;
    netbankingEnabled: boolean;
    cardEnabled: boolean;
    codEnabled: boolean;
    codMaxOrderPaise: number;
    codAllowedPinPrefixes: string;
  };
  templates: {
    orderPlacedSms: string;
    shippedWhatsapp: string;
    invoiceEmailSubject: string;
  };
  integrations: {
    gatewayProvider: "Razorpay" | "Cashfree" | "PayU";
    courierProvider: "Delhivery" | "Shiprocket";
    billingMode: "Case A · Live API" | "Case B1 · Allocated Online Stock" | "Case C · In-House POS & GST";
  };
}

export interface SyncJob {
  id: string;
  jobType: "billing_invoice_push" | "stock_sync" | "courier_webhook" | "settlement_reconcile";
  reference: string;
  status: "completed" | "queued" | "failed";
  attempts: number;
  lastError: string | null;
  updatedAt: string;
}

export interface ReportsSummary {
  fromDate: string;
  toDate: string;
  grossRevenuePaise: number;
  netRevenuePaise: number;
  ordersCount: number;
  avgOrderValuePaise: number;
  estimatedProfitPaise: number | null; // null when redacted for Staff
  stockValuationRetailPaise: number;
  stockValuationCostPaise: number | null; // null when redacted for Staff
  salesByDay: Array<{ date: string; revenuePaise: number; orders: number }>;
  salesByCategory: Array<{ category: string; revenuePaise: number; units: number }>;
  salesByBrand: Array<{ brand: string; revenuePaise: number; units: number }>;
  salesByPaymentMethod: Array<{ method: string; revenuePaise: number; orders: number }>;
  gstSummaryByHsn: Array<{
    hsnCode: string;
    gstRatePercent: number;
    b2bCount: number;
    b2cCount: number;
    taxablePaise: number;
    cgstPaise: number;
    sgstPaise: number;
    igstPaise: number;
    creditNotesPaise: number;
  }>;
  deadStockProducts: Array<{
    productId: string;
    name: string;
    brand: string;
    stockTotal: number;
    retailValuePaise: number;
  }>;
  profitabilityByItem: Array<{
    productId: string;
    name: string;
    unitsSold: number;
    revenuePaise: number;
    costPaise: number | null;
    profitPaise: number | null;
    marginPercent: number | null;
  }>;
  settlementReconciliation: Array<{
    date: string;
    gatewayPaidPaise: number;
    settledPaise: number;
    gatewayFeePaise: number;
    variancePaise: number;
    status: "matched" | "variance";
  }>;
}

export type { AdminRole, OrderStatus, PaymentStatus };
