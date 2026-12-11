import type {
  AuditEntry,
  ContentState,
  Coupon,
  CreditNote,
  Customer,
  DebitNote,
  HeldBill,
  Invoice,
  NotificationAlert,
  Order,
  OrderNotificationEntry,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
  PosDayClosing,
  Product,
  PurchaseOrder,
  Registration,
  ReturnRecord,
  StockMovement,
  StoreSettings,
  Supplier,
  SyncHealth,
  SyncJob,
  Tournament,
  TournamentDrawMatch,
  User,
  Variant,
} from "../types";

export interface MockStore {
  users: Array<User & { password: string; failedAttempts: number; lockedUntil: number | null }>;
  products: Product[];
  orders: Order[];
  customers: Customer[];
  tournaments: Tournament[];
  tournamentExtras: Record<string, { rules: string; draws: TournamentDrawMatch[]; galleryUrls: string[] }>;
  registrations: Registration[];
  invoices: Invoice[];
  creditNotes: CreditNote[];
  debitNotes: DebitNote[];
  returns: ReturnRecord[];
  coupons: Coupon[];
  stockMovements: StockMovement[];
  suppliers: Supplier[];
  purchaseOrders: PurchaseOrder[];
  auditLogs: AuditEntry[];
  syncHealth: SyncHealth;
  syncJobs: SyncJob[];
  alerts: NotificationAlert[];
  orderNotifications: Record<string, OrderNotificationEntry[]>;
  content: ContentState;
  settings: StoreSettings;
  heldBills: HeldBill[];
  posClosings: PosDayClosing[];
}

// Deterministic seeded PRNG so mock store is 100% consistent across renders/tests
function createRng(seed = 20261211) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const BRANDS = ["Yonex", "Li-Ning", "Victor", "Carlton"] as const;
const SERIES_BY_CAT = {
  racquets: ["Astrox", "Nanoflare", "Arcsaber", "Axforce", "Thruster", "Auraspeed"],
  shoes: ["Power Cushion 65Z", "Aerus Z", "Eclipsion", "Blade Pro", "A970"],
  bags: ["Pro Racquet 9pcs", "Tournament Rect", "Team Duffel", "Club 6pcs"],
  apparel: ["Tour Dry Tee", "Match Shorts", "Court Polo", "Warmup Jacket"],
  grips: ["Super Grap AC102", "Towel Grip AC402", "Aero Cushion", "Dry Tech"],
  accessories: ["Aerosensa 50", "BG80 Power", "EXBOLT 65", "Court Towel"],
} as const;

const FIRST_NAMES = [
  "Aarav", "Rohan", "Neha", "Vikram", "Priya", "Karthik", "Ananya", "Siddharth",
  "Meera", "Arjun", "Divya", "Aditya", "Sneha", "Nikhil", "Kavya", "Pranav",
];
const LAST_NAMES = [
  "Mehta", "Kulkarni", "Iyer", "Rao", "Nair", "Sharma", "Reddy", "Patel",
  "Menon", "Verma", "Desai", "Joshi", "Bhat", "Kapoor", "Krishnan", "Sen",
];
const CITIES = [
  { city: "Bengaluru", state: "Karnataka", pin: "560038" },
  { city: "Pune", state: "Maharashtra", pin: "411001" },
  { city: "Chennai", state: "Tamil Nadu", pin: "600028" },
  { city: "Hyderabad", state: "Telangana", pin: "500032" },
  { city: "Mumbai", state: "Maharashtra", pin: "400050" },
  { city: "New Delhi", state: "Delhi", pin: "110016" },
  { city: "Kochi", state: "Kerala", pin: "682020" },
  { city: "Ahmedabad", state: "Gujarat", pin: "380015" },
];

const BASE_ANCHOR_MS = new Date("2026-12-11T08:00:00.000Z").getTime();

function buildSeedData(): MockStore {
  const rand = createRng(42091);
  const pick = <T,>(arr: readonly T[]): T => arr[Math.floor(rand() * arr.length)];

  // 1. Seed Users (Owner, Manager, Staff, Viewer)
  const users: MockStore["users"] = [
    {
      id: "usr-owner-1",
      name: "Arvind Rao",
      email: "owner@feathersbadminton.in",
      phone: "+91 98000 10001",
      role: "owner",
      twoFactorEnabled: true,
      isActive: true,
      lastLoginAt: new Date(BASE_ANCHOR_MS - 3600_000).toISOString(),
      password: "FeathersOwner!2026",
      failedAttempts: 0,
      lockedUntil: null,
    },
    {
      id: "usr-manager-1",
      name: "Meera Nair",
      email: "manager@feathersbadminton.in",
      phone: "+91 98000 10002",
      role: "manager",
      twoFactorEnabled: false,
      isActive: true,
      lastLoginAt: new Date(BASE_ANCHOR_MS - 7200_000).toISOString(),
      password: "FeathersManager!2026",
      failedAttempts: 0,
      lockedUntil: null,
    },
    {
      id: "usr-staff-1",
      name: "Kiran Gowda",
      email: "staff@feathersbadminton.in",
      phone: "+91 98000 10003",
      role: "staff",
      twoFactorEnabled: false,
      isActive: true,
      lastLoginAt: new Date(BASE_ANCHOR_MS - 1800_000).toISOString(),
      password: "FeathersStaff!2026",
      failedAttempts: 0,
      lockedUntil: null,
    },
    {
      id: "usr-viewer-1",
      name: "Suresh Iyer (CA)",
      email: "viewer@feathersbadminton.in",
      phone: "+91 98000 10004",
      role: "viewer",
      twoFactorEnabled: false,
      isActive: true,
      lastLoginAt: null,
      password: "FeathersViewer!2026",
      failedAttempts: 0,
      lockedUntil: null,
    },
  ];

  // 2. Seed 200 Products with realistic Variants (~600 variants)
  const categories = ["racquets", "shoes", "bags", "apparel", "grips", "accessories"] as const;
  const products: Product[] = [];
  const allVariants: Array<{ product: Product; variant: Variant }> = [];

  for (let i = 1; i <= 200; i++) {
    const cat = categories[i % categories.length];
    const brand = BRANDS[i % BRANDS.length];
    const seriesList = SERIES_BY_CAT[cat];
    const series = seriesList[i % seriesList.length];
    const modelNo = 10 + (i % 90);
    const name = `${brand} ${series} ${modelNo}`;
    const slug = `${brand}-${series}-${modelNo}-${i}`.toLowerCase().replace(/[^a-z0-9]+/g, "-");

    const basePriceRs =
      cat === "racquets"
        ? 4500 + (i % 15) * 1000
        : cat === "shoes"
        ? 3800 + (i % 10) * 900
        : cat === "bags"
        ? 2500 + (i % 8) * 600
        : cat === "apparel"
        ? 990 + (i % 6) * 300
        : 290 + (i % 6) * 250;
    const basePricePaise = basePriceRs * 100;

    const specOptions =
      cat === "racquets"
        ? ["3U / G5", "4U / G5", "5U / G6"]
        : cat === "shoes"
        ? ["UK 7", "UK 8", "UK 9"]
        : cat === "apparel"
        ? ["M", "L", "XL"]
        : ["Black", "White"];

    const variants: Variant[] = specOptions.map((opt, vi) => {
      const sku = `FB-${cat.slice(0, 3).toUpperCase()}-${String(i).padStart(3, "0")}-${vi + 1}`;
      // Give ~12% low stock and ~5% out of stock for realistic dashboard alerts
      const roll = rand();
      const stockQty = roll < 0.05 ? 0 : roll < 0.17 ? 2 : 5 + Math.floor(rand() * 25);
      const variant: Variant = {
        id: `var-${i}-${vi + 1}`,
        productId: `prod-${i}`,
        sku,
        barcode: `89041${String(i).padStart(4, "0")}${vi + 1}`,
        optionSummary: opt,
        colour: vi % 2 === 0 ? "Obsidian" : "Pearl White",
        sizeOrSpec: opt,
        pricePaise: basePricePaise + vi * 20000,
        compareAtPricePaise: basePricePaise + 150000,
        costPricePaise: Math.round((basePricePaise + vi * 20000) * 0.68),
        stockQty,
        reservedQty: stockQty > 2 && rand() < 0.1 ? 1 : 0,
        lowStockThreshold: 3,
      };
      return variant;
    });

    const totalStock = variants.reduce((s, v) => s + v.stockQty, 0);
    const stockHealth =
      totalStock === 0 ? "out_of_stock" : totalStock <= 6 ? "low_stock" : "in_stock";

    const product: Product = {
      id: `prod-${i}`,
      slug,
      name,
      brand,
      series,
      category: cat,
      description: `${brand} ${series} performance court edition.`,
      attributes:
        cat === "racquets"
          ? { weight: "4U (83g)", balance: "Head Heavy", flex: "Stiff", level: "Pro" }
          : cat === "shoes"
          ? { width: "Standard D", courtType: "Indoor Non-Marking" }
          : { spec: "Tournament Grade" },
      hsnCode: cat === "shoes" ? "6404" : cat === "apparel" ? "6109" : "9506",
      gstRateBps: cat === "apparel" ? 1200 : 1800,
      status: i % 25 === 0 ? "draft" : "published",
      thumbnailUrl: "/products/astrox-100-zz-kurenai/front.png",
      images: ["/products/astrox-100-zz-kurenai/front.png"],
      pricePaise: basePricePaise,
      totalStock,
      stockHealth,
      variants,
      updatedAt: new Date(BASE_ANCHOR_MS - i * 3600_000).toISOString(),
    };

    products.push(product);
    for (const v of variants) {
      allVariants.push({ product, variant: v });
    }
  }

  // 3. Seed 80 Customers
  const customers: Customer[] = [];
  for (let i = 1; i <= 80; i++) {
    const fn = FIRST_NAMES[i % FIRST_NAMES.length];
    const ln = LAST_NAMES[(i * 3) % LAST_NAMES.length];
    const loc = CITIES[i % CITIES.length];
    const name = `${fn} ${ln}`;
    customers.push({
      id: `cust-${i}`,
      name,
      email: `${fn.toLowerCase()}.${ln.toLowerCase()}${i}@example.in`,
      phone: `+91 98${String(100 + i).padStart(3, "0")} ${String(20000 + i * 73).slice(0, 5)}`,
      city: loc.city,
      state: loc.state,
      pincode: loc.pin,
      gstin: i % 7 === 0 ? `29AAAC${String(i).padStart(4, "0")}F1Z5` : null,
      ordersCount: 0,
      totalSpentPaise: 0,
      notes: i % 5 === 0 ? "Prefers 26 lbs BG80 stringing." : null,
      lastOrderAt: new Date(BASE_ANCHOR_MS - i * 7200_000).toISOString(),
    });
  }

  // 4. Seed 500 Orders + Invoices
  const orderStatuses: OrderStatus[] = [
    "placed",
    "paid",
    "invoiced",
    "packed",
    "shipped",
    "delivered",
    "delivered",
    "delivered",
    "cancelled",
    "returned",
  ];
  const payMethods: PaymentMethod[] = ["upi", "upi", "netbanking", "card", "cod"];
  const orders: Order[] = [];
  const invoices: Invoice[] = [];
  const creditNotes: CreditNote[] = [];
  const returns: ReturnRecord[] = [];
  let invoiceSeq = 1001;

  for (let i = 1; i <= 500; i++) {
    const cust = customers[(i * 7) % customers.length];
    const daysAgo = Math.floor((i - 1) / 16); // ~16 orders/day over 31 days
    const createdMs = BASE_ANCHOR_MS - daysAgo * 86_400_000 - (i % 16) * 1800_000;
    const createdAt = new Date(createdMs).toISOString();

    const status = i <= 6 ? (i <= 2 ? "paid" : i <= 4 ? "placed" : "packed") : pick(orderStatuses);
    const method = pick(payMethods);
    const paymentStatus: PaymentStatus =
      status === "cancelled" && rand() < 0.5
        ? "failed"
        : status === "returned"
        ? "refunded"
        : status === "placed" && method !== "cod"
        ? "pending"
        : status === "placed" && method === "cod"
        ? "pending"
        : "paid";

    const itemPair = allVariants[(i * 11) % allVariants.length];
    const qty = rand() < 0.8 ? 1 : 2;
    const totalPaise = itemPair.variant.pricePaise * qty;
    const gstPaise = Math.round(
      (totalPaise * itemPair.product.gstRateBps) / (10000 + itemPair.product.gstRateBps)
    );
    const subtotalPaise = totalPaise - gstPaise;

    const hasInvoice = ["invoiced", "packed", "shipped", "delivered", "returned"].includes(status);
    const invNo = hasInvoice ? `FB/26-27/${String(invoiceSeq++).padStart(5, "0")}` : null;
    const invId = hasInvoice ? `inv-${i}` : null;
    const orderNumber = `FB-${10000 + i}`;

    if (hasInvoice && invId && invNo) {
      const isIntra = cust.state === "Karnataka";
      invoices.push({
        id: invId,
        invoiceNumber: invNo,
        orderId: `ord-${i}`,
        orderNumber,
        customerName: cust.name,
        customerGstin: cust.gstin,
        taxablePaise: subtotalPaise,
        cgstPaise: isIntra ? Math.round(gstPaise / 2) : 0,
        sgstPaise: isIntra ? gstPaise - Math.round(gstPaise / 2) : 0,
        igstPaise: isIntra ? 0 : gstPaise,
        totalPaise,
        status: status === "returned" ? "cancelled_by_credit_note" : "issued",
        pdfUrl: `/api/admin/invoices/${invId}/pdf`,
        issuedAt: createdAt,
      });
    }

    if (status === "returned") {
      returns.push({
        id: `ret-${i}`,
        orderId: `ord-${i}`,
        orderNumber,
        customerName: cust.name,
        reason: "Grip / size mismatch",
        status: rand() < 0.5 ? "requested" : "refunded",
        refundAmountPaise: totalPaise,
        restock: true,
        createdAt,
      });
      if (invId && invNo) {
        creditNotes.push({
          id: `cn-${i}`,
          creditNoteNumber: `CN/26-27/${String(creditNotes.length + 101).padStart(4, "0")}`,
          invoiceId: invId,
          invoiceNumber: invNo,
          orderNumber,
          reason: "Customer return approved",
          amountPaise: totalPaise,
          gstPaise,
          issuedAt: createdAt,
        });
      }
    }

    if (status !== "cancelled") {
      cust.ordersCount += 1;
      cust.totalSpentPaise += totalPaise;
      cust.lastOrderAt = createdAt;
    }

    orders.push({
      id: `ord-${i}`,
      orderNumber,
      customerId: cust.id,
      customerName: cust.name,
      customerEmail: cust.email,
      customerPhone: cust.phone,
      city: cust.city,
      state: cust.state,
      pincode: cust.pincode,
      addressLine: `${10 + (i % 80)} Court Road, ${cust.city}`,
      gstin: cust.gstin,
      channel: i % 10 === 0 ? "pos" : "online",
      status,
      paymentStatus,
      paymentMethod: method,
      payment: {
        id: `pay-${i}`,
        method,
        status: paymentStatus,
        gatewayRef: paymentStatus === "paid" ? `pay_rzp_${100000 + i}` : null,
        amountPaise: totalPaise,
        paidAt: paymentStatus === "paid" ? createdAt : null,
      },
      shipment: {
        id: `shp-${i}`,
        courier: ["shipped", "delivered"].includes(status) ? "Delhivery Surface" : null,
        trackingNumber: ["shipped", "delivered"].includes(status) ? `DLV${900000 + i}IN` : null,
        labelUrl: ["packed", "shipped", "delivered"].includes(status) ? `/api/admin/orders/ord-${i}/label` : null,
        shippedAt: ["shipped", "delivered"].includes(status) ? createdAt : null,
        deliveredAt: status === "delivered" ? createdAt : null,
      },
      invoiceId: invId,
      invoiceNumber: invNo,
      itemsCount: qty,
      items: [
        {
          id: `oi-${i}-1`,
          productId: itemPair.product.id,
          variantId: itemPair.variant.id,
          sku: itemPair.variant.sku,
          productName: itemPair.product.name,
          variantLabel: itemPair.variant.optionSummary,
          thumbnailUrl: itemPair.product.thumbnailUrl,
          hsnCode: itemPair.product.hsnCode,
          gstRateBps: itemPair.product.gstRateBps,
          quantity: qty,
          unitPricePaise: itemPair.variant.pricePaise,
          gstPaise,
          totalPaise,
        },
      ],
      subtotalPaise,
      gstPaise,
      shippingPaise: 0,
      discountPaise: 0,
      totalPaise,
      notes: null,
      timeline: [
        {
          id: `tl-${i}-1`,
          status: "placed",
          actorName: "Storefront Checkout",
          note: "Order placed by customer",
          createdAt,
        },
        ...(status !== "placed"
          ? [
              {
                id: `tl-${i}-2`,
                status,
                actorName: "System Automation",
                note: `Order transitioned to ${status}`,
                createdAt,
              },
            ]
          : []),
      ],
      createdAt,
      updatedAt: createdAt,
    });
  }

  // 5. Seed 3 Tournaments
  const tournaments: Tournament[] = [
    {
      id: "trn-1",
      title: "Feathers Bengaluru Open 2026",
      city: "Bengaluru",
      venue: "Padukone-Dravid Centre for Sports Excellence",
      startDate: "2026-12-28T09:00:00.000Z",
      categories: ["Men's Singles", "Women's Singles", "Open Doubles", "U-19"],
      entryFeePaise: 120000,
      capacity: 128,
      registrationsCount: 94,
      status: "open",
    },
    {
      id: "trn-2",
      title: "Western India Carbon Classic",
      city: "Pune",
      venue: "Balewadi Badminton Arena",
      startDate: "2027-01-18T09:00:00.000Z",
      categories: ["Open Doubles", "Mixed Doubles"],
      entryFeePaise: 150000,
      capacity: 96,
      registrationsCount: 41,
      status: "open",
    },
    {
      id: "trn-3",
      title: "Chennai Feather Masters",
      city: "Chennai",
      venue: "Nehru Indoor Badminton Courts",
      startDate: "2027-02-07T09:00:00.000Z",
      categories: ["Masters 35+", "Corporate Cup"],
      entryFeePaise: 100000,
      capacity: 64,
      registrationsCount: 22,
      status: "open",
    },
  ];

  const coupons: Coupon[] = [
    {
      id: "cpn-1",
      code: "WELCOME10",
      discountType: "percent",
      discountValue: 10,
      minOrderPaise: 199900,
      categoryLimit: null,
      usageCount: 38,
      usageLimit: 500,
      isActive: true,
      startsAt: new Date(BASE_ANCHOR_MS - 30 * 86_400_000).toISOString(),
      endsAt: null,
    },
    {
      id: "cpn-2",
      code: "COURT500",
      discountType: "flat",
      discountValue: 50000,
      minOrderPaise: 499900,
      categoryLimit: "racquets",
      usageCount: 14,
      usageLimit: 200,
      isActive: true,
      startsAt: new Date(BASE_ANCHOR_MS - 15 * 86_400_000).toISOString(),
      endsAt: null,
    },
  ];

  const suppliers: Supplier[] = [
    {
      id: "sup-1",
      name: "Sunrise Sports India Pvt Ltd (Yonex)",
      gstin: "29AAACS4421K1Z8",
      phone: "+91 80 4123 8800",
      email: "orders@sunrisesports.in",
      city: "Bengaluru",
    },
    {
      id: "sup-2",
      name: "Sunlight Sports Distribution (Li-Ning)",
      gstin: "07AABCS9910M1Z2",
      phone: "+91 11 4900 2211",
      email: "supply@sunlightsports.in",
      city: "New Delhi",
    },
  ];

  const purchaseOrders: PurchaseOrder[] = [
    {
      id: "po-1",
      poNumber: "PO-2026-041",
      supplierId: "sup-1",
      supplierName: suppliers[0].name,
      status: "ordered",
      totalPaise: 24500000,
      itemsCount: 35,
      createdAt: new Date(BASE_ANCHOR_MS - 2 * 86_400_000).toISOString(),
    },
  ];

  const stockMovements: StockMovement[] = allVariants.slice(0, 20).map((pair, idx) => ({
    id: `sm-${idx + 1}`,
    variantId: pair.variant.id,
    sku: pair.variant.sku,
    productName: pair.product.name,
    delta: idx % 3 === 0 ? 10 : -1,
    reason: idx % 3 === 0 ? "goods_received" : "order",
    reference: idx % 3 === 0 ? "PO-2026-041" : `FB-${10001 + idx}`,
    actorName: idx % 3 === 0 ? "Meera Nair" : "System Checkout",
    createdAt: new Date(BASE_ANCHOR_MS - idx * 3600_000).toISOString(),
  }));

  const auditLogs: AuditEntry[] = [
    {
      id: "aud-1",
      actorId: "usr-owner-1",
      actorName: "Arvind Rao",
      actorRole: "owner",
      action: "settings.cod_limit_updated",
      entityType: "Settings",
      entityId: "store-1",
      reason: "Festival season COD limit adjustment",
      beforeSummary: "COD Max Rs 10,000.00",
      afterSummary: "COD Max Rs 15,000.00",
      createdAt: new Date(BASE_ANCHOR_MS - 5400_000).toISOString(),
    },
    {
      id: "aud-2",
      actorId: "usr-manager-1",
      actorName: "Meera Nair",
      actorRole: "manager",
      action: "product.price_updated",
      entityType: "Product",
      entityId: "prod-1",
      reason: "New Yonex MRP update",
      beforeSummary: "Rs 17,990.00",
      afterSummary: "Rs 18,990.00",
      createdAt: new Date(BASE_ANCHOR_MS - 10800_000).toISOString(),
    },
  ];

  const failedPayments = orders.filter((o) => o.paymentStatus === "failed").length;
  const lowStockItems = products.filter((p) => p.stockHealth !== "in_stock").length;

  const syncHealth: SyncHealth = {
    status: "healthy",
    billingMode: "Case B1 · Allocated Online Stock",
    lastSuccessfulSyncAt: new Date(BASE_ANCHOR_MS - 420_000).toISOString(),
    queueSize: 2,
    failedJobsCount: 0,
  };

  const alerts: NotificationAlert[] = [
    {
      id: "alt-1",
      severity: "red",
      title: `${failedPayments} failed payment orders`,
      detail: "Review unpaid reservations and trigger retry links",
      href: "/admin/orders?paymentStatus=failed",
      createdAt: new Date(BASE_ANCHOR_MS - 900_000).toISOString(),
    },
    {
      id: "alt-2",
      severity: "amber",
      title: `${lowStockItems} products low or out of stock`,
      detail: "Check safety buffers and replenish fast-moving racquets",
      href: "/admin/inventory?stockHealth=low_stock",
      createdAt: new Date(BASE_ANCHOR_MS - 1800_000).toISOString(),
    },
    {
      id: "alt-3",
      severity: "blue",
      title: `${returns.filter((r) => r.status === "requested").length} return requests awaiting review`,
      detail: "Approve pickup or issue refund & restock",
      href: "/admin/returns",
      createdAt: new Date(BASE_ANCHOR_MS - 3600_000).toISOString(),
    },
  ];

  const registrations: Registration[] = Array.from({ length: 18 }, (_, idx) => {
    const trn = tournaments[idx % tournaments.length];
    const cust = customers[idx % customers.length];
    return {
      id: `reg-${idx + 1}`,
      tournamentId: trn.id,
      playerName: cust.name,
      email: cust.email,
      phone: cust.phone,
      category: trn.categories[idx % trn.categories.length],
      paymentStatus: idx % 5 === 0 ? "pending" : "paid",
      createdAt: new Date(BASE_ANCHOR_MS - idx * 14400_000).toISOString(),
    };
  });

  const tournamentExtras: MockStore["tournamentExtras"] = {
    "trn-1": {
      rules:
        "BWF scoring 21x3. Yonex Aerosensa 50 shuttlecocks only. Players must report 20 minutes before court call.",
      draws: [
        {
          id: "drw-1",
          round: "Quarter Final 1",
          court: "Court 1",
          playerA: "Aarav Mehta",
          playerB: "Rohan Kulkarni",
          score: "21-18, 21-15",
          winner: "Aarav Mehta",
        },
        {
          id: "drw-2",
          round: "Quarter Final 2",
          court: "Court 2",
          playerA: "Vikram Rao",
          playerB: "Karthik Nair",
          score: "Scheduled 10:30 AM",
          winner: null,
        },
      ],
      galleryUrls: ["/hero/scene-1.jpg", "/hero/scene-2.jpg"],
    },
    "trn-2": {
      rules: "Knockout format up to Semi Finals. Non-marking court shoes mandatory.",
      draws: [],
      galleryUrls: ["/hero/scene-3.jpg"],
    },
    "trn-3": {
      rules: "Valid age proof required for Masters 35+ category.",
      draws: [],
      galleryUrls: [],
    },
  };

  const debitNotes: DebitNote[] = [
    {
      id: "dn-1",
      debitNoteNumber: "DN/26-27/0101",
      invoiceId: invoices[0]?.id ?? "inv-1",
      invoiceNumber: invoices[0]?.invoiceNumber ?? "FB/26-27/01001",
      orderNumber: invoices[0]?.orderNumber ?? "FB-10001",
      reason: "Custom BG80 28lbs stringing upgrade surcharge",
      amountPaise: 45000,
      gstPaise: 4821,
      issuedAt: new Date(BASE_ANCHOR_MS - 3600_000).toISOString(),
    },
  ];

  const orderNotifications: Record<string, OrderNotificationEntry[]> = {};
  for (const o of orders.slice(0, 40)) {
    orderNotifications[o.id] = [
      {
        id: `ntf-${o.id}-1`,
        channel: "whatsapp",
        template: "order_placed",
        recipient: o.customerPhone,
        status: "sent",
        sentAt: o.createdAt,
      },
      {
        id: `ntf-${o.id}-2`,
        channel: "email",
        template: "order_confirmation",
        recipient: o.customerEmail,
        status: "sent",
        sentAt: o.createdAt,
      },
    ];
  }

  const syncJobs: SyncJob[] = [
    {
      id: "job-101",
      jobType: "billing_invoice_push",
      reference: "FB-10016",
      status: "completed",
      attempts: 1,
      lastError: null,
      updatedAt: new Date(BASE_ANCHOR_MS - 300_000).toISOString(),
    },
    {
      id: "job-102",
      jobType: "stock_sync",
      reference: "EXPORT-11DEC-0800",
      status: "queued",
      attempts: 1,
      lastError: null,
      updatedAt: new Date(BASE_ANCHOR_MS - 180_000).toISOString(),
    },
    {
      id: "job-103",
      jobType: "courier_webhook",
      reference: "DLV900012IN",
      status: "failed",
      attempts: 3,
      lastError: "Delhivery webhook signature timeout (504)",
      updatedAt: new Date(BASE_ANCHOR_MS - 1200_000).toISOString(),
    },
  ];

  const content: ContentState = {
    banners: [
      {
        id: "ban-1",
        title: "YONEX ASTROX 100 ZZ KURENAI",
        subtitle: "Tour-grade head-heavy precision crafted in Japan.",
        ctaLabel: "Shop Racquets",
        ctaHref: "/collections/racquets",
        imageUrl: "/hero/scene-1.jpg",
        scheduledPublishAt: new Date(BASE_ANCHOR_MS - 5 * 86_400_000).toISOString(),
        isActive: true,
      },
      {
        id: "ban-2",
        title: "FEATHERS BENGALURU OPEN 2026",
        subtitle: "Entries closing 25 Dec · 128 player slots.",
        ctaLabel: "Register Now",
        ctaHref: "/tournaments",
        imageUrl: "/hero/scene-2.jpg",
        scheduledPublishAt: new Date(BASE_ANCHOR_MS - 2 * 86_400_000).toISOString(),
        isActive: true,
      },
    ],
    rails: [
      {
        id: "rail-1",
        key: "new_arrivals",
        title: "New Arrivals",
        scheduledPublishAt: new Date(BASE_ANCHOR_MS - 3 * 86_400_000).toISOString(),
        productIds: products.slice(0, 6).map((p) => p.id),
      },
      {
        id: "rail-2",
        key: "best_sellers",
        title: "Best Sellers",
        scheduledPublishAt: new Date(BASE_ANCHOR_MS - 10 * 86_400_000).toISOString(),
        productIds: products.slice(6, 12).map((p) => p.id),
      },
    ],
  };

  const settings: StoreSettings = {
    storeName: "Feathers Badminton",
    gstin: "29AAACF4412M1Z9",
    state: "Karnataka",
    address: "100 Feet Road, Indiranagar, Bengaluru 560038",
    supportPhone: "+91 80 4120 7788",
    supportEmail: "support@feathersbadminton.in",
    hsnRates: [
      { hsnCode: "9506", description: "Badminton Racquets, Shuttles & Grips", gstRateBps: 1200 },
      { hsnCode: "6404", description: "Court Footwear", gstRateBps: 1200 },
      { hsnCode: "6109", description: "Match Apparel & Jerseys", gstRateBps: 500 },
      { hsnCode: "4202", description: "Kit Bags & Backpacks", gstRateBps: 1800 },
    ],
    shipping: {
      freeShippingThresholdPaise: 299900,
      standardFeePaise: 14900,
      localDeliveryPincodes: "560001-560105",
    },
    payments: {
      upiEnabled: true,
      netbankingEnabled: true,
      cardEnabled: true,
      codEnabled: true,
      codMaxOrderPaise: 1500000,
      codAllowedPinPrefixes: "560, 411, 600, 500, 400",
    },
    templates: {
      orderPlacedSms: "Feathers Badminton: Order {{orderNumber}} for {{amount}} is confirmed.",
      shippedWhatsapp: "Hi {{name}}, your order {{orderNumber}} shipped via {{courier}} ({{tracking}}).",
      invoiceEmailSubject: "GST Tax Invoice {{invoiceNumber}} — Feathers Badminton",
    },
    integrations: {
      gatewayProvider: "Razorpay",
      courierProvider: "Delhivery",
      billingMode: "Case B1 · Allocated Online Stock",
    },
  };

  const heldBills: HeldBill[] = [];
  const posClosings: PosDayClosing[] = [
    {
      id: "cls-1",
      closedAt: new Date(BASE_ANCHOR_MS - 86_400_000).toISOString(),
      closedBy: "Meera Nair",
      expectedCashPaise: 1485000,
      countedCashPaise: 1485000,
      variancePaise: 0,
      upiTotalPaise: 2240000,
      cardTotalPaise: 890000,
      pendingCreditPaise: 0,
      billsCount: 14,
      note: "All counter denominations verified",
    },
  ];

  return {
    users,
    products,
    orders,
    customers,
    tournaments,
    tournamentExtras,
    registrations,
    invoices,
    creditNotes,
    debitNotes,
    returns,
    coupons,
    stockMovements,
    suppliers,
    purchaseOrders,
    auditLogs,
    syncHealth: {
      ...syncHealth,
      failedJobsCount: syncJobs.filter((j) => j.status === "failed").length,
      queueSize: syncJobs.filter((j) => j.status === "queued").length,
    },
    syncJobs,
    alerts,
    orderNotifications,
    content,
    settings,
    heldBills,
    posClosings,
  };
}

const globalForMock = globalThis as unknown as {
  __feathersMockStore?: MockStore;
};

export function getMockStore(): MockStore {
  if (!globalForMock.__feathersMockStore) {
    globalForMock.__feathersMockStore = buildSeedData();
  }
  return globalForMock.__feathersMockStore;
}

export function resetMockStore(): MockStore {
  globalForMock.__feathersMockStore = buildSeedData();
  return globalForMock.__feathersMockStore;
}
