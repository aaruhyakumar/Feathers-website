import {
  boolean,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";

export const userRoleEnum = pgEnum("user_role", [
  "owner",
  "manager",
  "staff",
  "viewer",
  "customer",
]);

export const productStatusEnum = pgEnum("product_status", [
  "draft",
  "published",
  "archived",
]);

export const orderStatusEnum = pgEnum("order_status", [
  "pending_payment",
  "paid",
  "invoiced",
  "packed",
  "shipped",
  "delivered",
  "cancelled",
  "return_requested",
  "payment_failed",
]);

export const paymentMethodEnum = pgEnum("payment_method", [
  "upi",
  "netbanking",
  "card",
  "cod",
]);

export const paymentStatusEnum = pgEnum("payment_status", [
  "pending",
  "paid",
  "failed",
  "refunded",
]);

export const billingModeEnum = pgEnum("billing_mode", [
  "case_a_api",
  "case_a_file",
  "case_b_allocated",
  "case_c_builtin",
]);

export const billingSyncStatusEnum = pgEnum("billing_sync_status", [
  "not_applicable",
  "pending",
  "synced",
  "failed",
  "manual_pending",
]);

export const stockMovementReasonEnum = pgEnum("stock_movement_reason", [
  "initial_seed",
  "admin_adjustment",
  "checkout_reserve",
  "checkout_release",
  "order_commit",
  "return_restock",
  "billing_sync",
]);

export const discountTypeEnum = pgEnum("discount_type", ["percent", "flat"]);

export const returnStatusEnum = pgEnum("return_status", [
  "requested",
  "approved",
  "rejected",
  "refunded_restocked",
]);

export const notificationChannelEnum = pgEnum("notification_channel", [
  "email",
  "sms",
  "whatsapp",
]);

export const notificationStatusEnum = pgEnum("notification_status", [
  "queued",
  "sent",
  "failed",
]);

export interface AddressSnapshot {
  fullName: string;
  phone: string;
  line1: string;
  line2?: string;
  city: string;
  state: string;
  pincode: string;
  gstin?: string;
}

export interface ProductSpecsJson {
  weight: string;
  balance: string;
  flex: string;
  level: string;
  playStyle?: string;
  accessoryGroup?: string;
}

export const users = pgTable("users", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  phone: text("phone"),
  passwordHash: text("password_hash").notNull(),
  role: userRoleEnum("role").notNull().default("customer"),
  isActive: boolean("is_active").notNull().default(true),
  twoFactorEnabled: boolean("two_factor_enabled").notNull().default(false),
  twoFactorSecret: text("two_factor_secret"),
  failedLoginAttempts: integer("failed_login_attempts").notNull().default(0),
  lockedUntil: timestamp("locked_until", { withTimezone: true }),
  lastLoginAt: timestamp("last_login_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const sessions = pgTable("sessions", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  tokenHash: text("token_hash").notNull().unique(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const products = pgTable("products", {
  id: uuid("id").defaultRandom().primaryKey(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  brand: text("brand").notNull(),
  series: text("series").notNull(),
  category: text("category").notNull(),
  description: text("description").notNull().default(""),
  pricePaise: integer("price_paise").notNull(),
  compareAtPricePaise: integer("compare_at_price_paise"),
  hsnCode: text("hsn_code").notNull().default("9506"),
  gstRateBps: integer("gst_rate_bps").notNull().default(1800),
  theme: text("theme").notNull().default("light"),
  badges: jsonb("badges").$type<string[]>().notNull().default([]),
  specs: jsonb("specs").$type<ProductSpecsJson>().notNull(),
  images: jsonb("images").$type<string[]>().notNull().default([]),
  seoTitle: text("seo_title"),
  seoDescription: text("seo_description"),
  status: productStatusEnum("status").notNull().default("published"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const productVariants = pgTable("product_variants", {
  id: uuid("id").defaultRandom().primaryKey(),
  productId: uuid("product_id")
    .notNull()
    .references(() => products.id, { onDelete: "cascade" }),
  sku: text("sku").notNull().unique(),
  barcode: text("barcode"),
  billingCode: text("billing_code"),
  title: text("title").notNull(),
  colourName: text("colour_name").notNull().default("Standard"),
  colourHex: text("colour_hex").notNull().default("#000000"),
  sizeLabel: text("size_label").notNull().default("Standard"),
  pricePaise: integer("price_paise").notNull(),
  costPricePaise: integer("cost_price_paise").notNull().default(0),
  physicalStock: integer("physical_stock").notNull().default(0),
  onlineAllocation: integer("online_allocation").notNull().default(0),
  safetyBuffer: integer("safety_buffer").notNull().default(1),
  reservedStock: integer("reserved_stock").notNull().default(0),
  lowStockThreshold: integer("low_stock_threshold").notNull().default(3),
  inStock: boolean("in_stock").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const stockMovements = pgTable("stock_movements", {
  id: uuid("id").defaultRandom().primaryKey(),
  variantId: uuid("variant_id")
    .notNull()
    .references(() => productVariants.id, { onDelete: "cascade" }),
  delta: integer("delta").notNull(),
  reason: stockMovementReasonEnum("reason").notNull(),
  referenceId: text("reference_id"),
  actorUserId: uuid("actor_user_id").references(() => users.id, {
    onDelete: "set null",
  }),
  note: text("note"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const orders = pgTable("orders", {
  id: uuid("id").defaultRandom().primaryKey(),
  orderNumber: text("order_number").notNull().unique(),
  idempotencyKey: text("idempotency_key").unique(),
  customerId: uuid("customer_id").references(() => users.id, {
    onDelete: "set null",
  }),
  customerName: text("customer_name").notNull(),
  customerEmail: text("customer_email").notNull(),
  customerPhone: text("customer_phone").notNull(),
  shippingAddress: jsonb("shipping_address").$type<AddressSnapshot>().notNull(),
  billingAddress: jsonb("billing_address").$type<AddressSnapshot>(),
  status: orderStatusEnum("status").notNull().default("pending_payment"),
  paymentMethod: paymentMethodEnum("payment_method").notNull(),
  paymentStatus: paymentStatusEnum("payment_status")
    .notNull()
    .default("pending"),
  paymentGatewayRef: text("payment_gateway_ref"),
  subtotalPaise: integer("subtotal_paise").notNull(),
  gstPaise: integer("gst_paise").notNull().default(0),
  shippingPaise: integer("shipping_paise").notNull().default(0),
  discountPaise: integer("discount_paise").notNull().default(0),
  totalPaise: integer("total_paise").notNull(),
  billingSyncStatus: billingSyncStatusEnum("billing_sync_status")
    .notNull()
    .default("manual_pending"),
  billingInvoiceNumber: text("billing_invoice_number"),
  billingInvoiceUrl: text("billing_invoice_url"),
  courierName: text("courier_name"),
  trackingNumber: text("tracking_number"),
  notes: text("notes"),
  reservedUntil: timestamp("reserved_until", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const orderItems = pgTable("order_items", {
  id: uuid("id").defaultRandom().primaryKey(),
  orderId: uuid("order_id")
    .notNull()
    .references(() => orders.id, { onDelete: "cascade" }),
  variantId: uuid("variant_id").references(() => productVariants.id, {
    onDelete: "set null",
  }),
  sku: text("sku").notNull(),
  productName: text("product_name").notNull(),
  variantLabel: text("variant_label").notNull(),
  hsnCode: text("hsn_code").notNull().default("9506"),
  gstRateBps: integer("gst_rate_bps").notNull().default(1800),
  quantity: integer("quantity").notNull(),
  unitPricePaise: integer("unit_price_paise").notNull(),
  gstPaise: integer("gst_paise").notNull().default(0),
  totalPaise: integer("total_paise").notNull(),
});

export const storeSettings = pgTable("store_settings", {
  id: integer("id").primaryKey().default(1),
  codEnabled: boolean("cod_enabled").notNull().default(true),
  codMaxOrderPaise: integer("cod_max_order_paise").notNull().default(1500000),
  codAllowedPincodes: jsonb("cod_allowed_pincodes")
    .$type<string[]>()
    .notNull()
    .default([]),
  freeShippingThresholdPaise: integer("free_shipping_threshold_paise")
    .notNull()
    .default(499900),
  defaultShippingPaise: integer("default_shipping_paise")
    .notNull()
    .default(14900),
  defaultSafetyBuffer: integer("default_safety_buffer").notNull().default(1),
  reservationMinutes: integer("reservation_minutes").notNull().default(15),
  billingMode: billingModeEnum("billing_mode")
    .notNull()
    .default("case_b_allocated"),
  sellerName: text("seller_name")
    .notNull()
    .default("Feathers Badminton Pvt. Ltd."),
  sellerGstin: text("seller_gstin").notNull().default("29AAACF1234K1Z9"),
  sellerState: text("seller_state").notNull().default("Karnataka"),
  sellerAddress: text("seller_address")
    .notNull()
    .default("100ft Road, Indiranagar, Bengaluru 560038"),
  invoicePrefix: text("invoice_prefix").notNull().default("FB/26-27/"),
  nextInvoiceSeq: integer("next_invoice_seq").notNull().default(105),
  billingSyncLastSuccessAt: timestamp("billing_sync_last_success_at", {
    withTimezone: true,
  }),
  billingSyncLastError: text("billing_sync_last_error"),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const auditLogs = pgTable("audit_logs", {
  id: uuid("id").defaultRandom().primaryKey(),
  actorUserId: uuid("actor_user_id").references(() => users.id, {
    onDelete: "set null",
  }),
  actorEmail: text("actor_email").notNull(),
  actorRole: text("actor_role").notNull(),
  action: text("action").notNull(),
  entityType: text("entity_type").notNull(),
  entityId: text("entity_id").notNull(),
  beforeData: jsonb("before_data").$type<Record<string, unknown> | null>(),
  afterData: jsonb("after_data").$type<Record<string, unknown> | null>(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const coupons = pgTable("coupons", {
  id: uuid("id").defaultRandom().primaryKey(),
  code: text("code").notNull().unique(),
  description: text("description").notNull().default(""),
  discountType: discountTypeEnum("discount_type").notNull().default("percent"),
  discountValue: integer("discount_value").notNull(), // percent (1..100) or paise if flat
  minOrderPaise: integer("min_order_paise").notNull().default(0),
  maxDiscountPaise: integer("max_discount_paise"),
  categoryFilter: text("category_filter"), // null = all categories
  isActive: boolean("is_active").notNull().default(true),
  usageCount: integer("usage_count").notNull().default(0),
  maxUsageCount: integer("max_usage_count"),
  expiresAt: timestamp("expires_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const returnRequests = pgTable("return_requests", {
  id: uuid("id").defaultRandom().primaryKey(),
  orderId: uuid("order_id")
    .notNull()
    .references(() => orders.id, { onDelete: "cascade" }),
  orderNumber: text("order_number").notNull(),
  customerEmail: text("customer_email").notNull(),
  reason: text("reason").notNull(),
  status: returnStatusEnum("status").notNull().default("requested"),
  refundAmountPaise: integer("refund_amount_paise").notNull().default(0),
  restocked: boolean("restocked").notNull().default(false),
  adminNote: text("admin_note"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const notifications = pgTable("notifications", {
  id: uuid("id").defaultRandom().primaryKey(),
  orderId: uuid("order_id").references(() => orders.id, {
    onDelete: "set null",
  }),
  channel: notificationChannelEnum("channel").notNull().default("email"),
  recipient: text("recipient").notNull(),
  eventType: text("event_type").notNull(),
  subject: text("subject").notNull(),
  body: text("body").notNull(),
  status: notificationStatusEnum("status").notNull().default("queued"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const billingSyncJobs = pgTable("billing_sync_jobs", {
  id: uuid("id").defaultRandom().primaryKey(),
  mode: billingModeEnum("mode").notNull(),
  direction: text("direction").notNull(), // inbound | outbound | reconciliation | stock_diff
  status: text("status").notNull(), // success | failed | partial
  itemsProcessed: integer("items_processed").notNull().default(0),
  summary: text("summary").notNull().default(""),
  actorUserId: uuid("actor_user_id").references(() => users.id, {
    onDelete: "set null",
  }),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const tournaments = pgTable("tournaments", {
  id: uuid("id").defaultRandom().primaryKey(),
  slug: text("slug").notNull().unique(),
  title: text("title").notNull(),
  city: text("city").notNull(),
  venue: text("venue").notNull(),
  startDate: text("start_date").notNull(),
  category: text("category").notNull(),
  entryFeePaise: integer("entry_fee_paise").notNull().default(0),
  maxSlots: integer("max_slots").notNull().default(64),
  registeredCount: integer("registered_count").notNull().default(0),
  isOpen: boolean("is_open").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const tournamentRegistrations = pgTable("tournament_registrations", {
  id: uuid("id").defaultRandom().primaryKey(),
  tournamentId: uuid("tournament_id")
    .notNull()
    .references(() => tournaments.id, { onDelete: "cascade" }),
  playerName: text("player_name").notNull(),
  email: text("email").notNull(),
  phone: text("phone").notNull(),
  division: text("division").notNull(),
  clubName: text("club_name").notNull().default(""),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export type UserRole = (typeof userRoleEnum.enumValues)[number];
export type ProductStatus = (typeof productStatusEnum.enumValues)[number];
export type OrderStatus = (typeof orderStatusEnum.enumValues)[number];
export type PaymentMethod = (typeof paymentMethodEnum.enumValues)[number];
export type PaymentStatus = (typeof paymentStatusEnum.enumValues)[number];
export type BillingMode = (typeof billingModeEnum.enumValues)[number];
