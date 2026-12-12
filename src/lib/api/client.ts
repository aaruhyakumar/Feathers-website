import type { OrderStatus } from "@/config/admin";
import type {
  AuditEntry,
  BulkProductUpdateInput,
  ContentState,
  Coupon,
  CreditNote,
  CuratedRail,
  Customer,
  DashboardChartRange,
  DashboardSummary,
  DebitNote,
  GlobalSearchResults,
  HomepageBanner,
  InventoryAdjustmentInput,
  Invoice,
  LoginFormInput,
  NotificationAlert,
  Order,
  OrderNotificationEntry,
  PaginatedQuery,
  PaginatedResult,
  Product,
  ProductUpsertInput,
  PurchaseOrder,
  Registration,
  ReportsSummary,
  ReturnRecord,
  StockMovement,
  StockTakeEntryInput,
  StoreSettings,
  Supplier,
  SyncHealth,
  SyncJob,
  Tournament,
  TournamentExtended,
  User,
  VariantWithProduct,
} from "./types";
import type { ImportNormalizedRow } from "@/lib/domain/import-csv";
import { mockAdminApi } from "./mock/provider";
import { httpAdminApi } from "./http/provider";

export interface AuthSessionResponse {
  user: User;
  expiresAt: string;
}

export interface ShellStatusResponse {
  syncHealth: SyncHealth;
  nextTournament: Tournament | null;
  alerts: NotificationAlert[];
}

export interface AdminApiClient {
  auth: {
    login: (input: LoginFormInput) => Promise<AuthSessionResponse>;
    loginAsDemoRole?: (role: User["role"]) => Promise<AuthSessionResponse>;
    logout: () => Promise<void>;
    me: () => Promise<AuthSessionResponse | null>;
    forgotPassword: (email: string) => Promise<{ message: string }>;
  };
  shell: {
    getStatus: () => Promise<ShellStatusResponse>;
    globalSearch: (query: string) => Promise<GlobalSearchResults>;
  };
  dashboard: {
    getSummary: (range: DashboardChartRange) => Promise<DashboardSummary>;
  };
  orders: {
    list: (query: PaginatedQuery) => Promise<PaginatedResult<Order>>;
    getById: (id: string) => Promise<Order | null>;
    confirm: (id: string) => Promise<Order>;
    pack: (id: string, scannedSkus: string[]) => Promise<Order>;
    createLabel: (id: string, courier: string) => Promise<Order>;
    markShipped: (id: string, courier: string, trackingNumber: string) => Promise<Order>;
    markDelivered: (id: string) => Promise<Order>;
    markCodCollected: (id: string) => Promise<Order>;
    cancel: (id: string, reason: string) => Promise<Order>;
    refund: (id: string, amountPaise: number, reason: string) => Promise<Order>;
    requestReturn: (id: string, reason: string) => Promise<Order>;
    addNote: (id: string, note: string) => Promise<Order>;
    resendInvoice: (id: string) => Promise<{ message: string }>;
    resendNotification: (id: string, channel: "email" | "sms" | "whatsapp") => Promise<OrderNotificationEntry>;
    getNotifications: (id: string) => Promise<OrderNotificationEntry[]>;
    bulkMarkPacked: (ids: string[]) => Promise<{ updatedCount: number }>;
  };
  products: {
    list: (query: PaginatedQuery) => Promise<PaginatedResult<Product>>;
    getById: (id: string) => Promise<Product | null>;
    upsert: (input: ProductUpsertInput) => Promise<Product>;
    duplicate: (id: string) => Promise<Product>;
    archive: (id: string, reason: string) => Promise<Product>;
    bulkUpdate: (input: BulkProductUpdateInput) => Promise<{ updatedCount: number }>;
    importRows: (rows: ImportNormalizedRow[]) => Promise<{ createdCount: number; updatedCount: number }>;
  };
  inventory: {
    listVariants: (query: PaginatedQuery) => Promise<PaginatedResult<VariantWithProduct>>;
    adjustStock: (input: InventoryAdjustmentInput) => Promise<VariantWithProduct>;
    listMovements: (variantId?: string) => Promise<StockMovement[]>;
    applyStockTake: (entries: StockTakeEntryInput[], note: string) => Promise<{ adjustedCount: number }>;
  };
  invoices: {
    listInvoices: (query: PaginatedQuery) => Promise<PaginatedResult<Invoice>>;
    listCreditNotes: (query: PaginatedQuery) => Promise<PaginatedResult<CreditNote>>;
    listDebitNotes: () => Promise<DebitNote[]>;
    issueCreditNote: (invoiceId: string, amountPaise: number, reason: string) => Promise<CreditNote>;
    issueDebitNote: (invoiceId: string, amountPaise: number, reason: string) => Promise<DebitNote>;
    resendEmail: (invoiceId: string) => Promise<{ message: string }>;
    getSignedPdfUrl: (invoiceId: string) => Promise<string>;
  };
  purchasing: {
    listSuppliers: () => Promise<Supplier[]>;
    createSupplier: (input: Omit<Supplier, "id">) => Promise<Supplier>;
    listPurchaseOrders: (query: PaginatedQuery) => Promise<PaginatedResult<PurchaseOrder>>;
    createPurchaseOrder: (input: {
      supplierId: string;
      items: Array<{ variantId: string; quantity: number; unitCostPaise: number }>;
    }) => Promise<PurchaseOrder>;
    receiveGoods: (
      poId: string,
      supplierInvoiceNo: string,
      supplierGstin: string
    ) => Promise<PurchaseOrder>;
  };
  customers: {
    list: (query: PaginatedQuery) => Promise<PaginatedResult<Customer>>;
    getById: (id: string) => Promise<{ customer: Customer; orders: Order[] } | null>;
    create: (input: {
      name: string;
      phone: string;
      email?: string;
      city: string;
      state: string;
      pincode: string;
      gstin?: string | null;
    }) => Promise<Customer>;
    updateNotes: (id: string, notes: string) => Promise<Customer>;
  };
  returns: {
    list: (query: PaginatedQuery) => Promise<PaginatedResult<ReturnRecord>>;
    advanceStatus: (
      id: string,
      nextStatus: "approved" | "received" | "refunded",
      restock: boolean
    ) => Promise<ReturnRecord>;
  };
  coupons: {
    list: (query: PaginatedQuery) => Promise<PaginatedResult<Coupon>>;
    upsert: (input: Omit<Coupon, "id" | "usageCount"> & { id?: string }) => Promise<Coupon>;
    toggleActive: (id: string) => Promise<Coupon>;
  };
  tournaments: {
    list: () => Promise<TournamentExtended[]>;
    upsert: (input: {
      id?: string;
      title: string;
      city: string;
      venue: string;
      startDate: string;
      categories: string[];
      entryFeePaise: number;
      capacity: number;
      status: "open" | "closed" | "completed";
      rules: string;
    }) => Promise<TournamentExtended>;
    listRegistrations: (tournamentId: string) => Promise<Registration[]>;
    toggleRegistrationPayment: (registrationId: string) => Promise<Registration>;
    saveDrawsAndGallery: (
      tournamentId: string,
      draws: TournamentExtended["draws"],
      galleryUrls: string[]
    ) => Promise<TournamentExtended>;
  };
  content: {
    get: () => Promise<ContentState>;
    saveBanners: (banners: HomepageBanner[]) => Promise<ContentState>;
    saveRails: (rails: CuratedRail[]) => Promise<ContentState>;
  };
  reports: {
    getSummary: (fromDate: string, toDate: string) => Promise<ReportsSummary>;
  };
  settings: {
    get: () => Promise<StoreSettings>;
    update: (settings: StoreSettings) => Promise<StoreSettings>;
    listStaff: () => Promise<User[]>;
    upsertStaff: (input: {
      id?: string;
      name: string;
      email: string;
      phone: string;
      role: User["role"];
      isActive: boolean;
      twoFactorEnabled: boolean;
    }) => Promise<User>;
    testIntegration: (target: "gateway" | "courier" | "billing") => Promise<{ ok: boolean; latencyMs: number; message: string }>;
  };
  sync: {
    listJobs: () => Promise<SyncJob[]>;
    retryJob: (jobId: string) => Promise<SyncJob>;
    retryAllFailed: () => Promise<{ retriedCount: number }>;
  };
  auditLogs: {
    list: (query: PaginatedQuery) => Promise<PaginatedResult<AuditEntry>>;
  };
}

export const ADMIN_API_MODE: "mock" | "http" =
  process.env.NEXT_PUBLIC_ADMIN_API_MODE === "mock" ||
    process.env.GITHUB_PAGES === "true"
    ? "mock"
    : "http";

export function getAdminApiClient(): AdminApiClient {
  return ADMIN_API_MODE === "http" ? httpAdminApi : mockAdminApi;
}

export type { OrderStatus };
