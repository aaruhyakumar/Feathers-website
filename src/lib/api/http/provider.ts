import type { AdminApiClient } from "../client";
import type {
  AuditEntry,
  ContentState,
  Coupon,
  CreditNote,
  Customer,
  DashboardChartRange,
  DashboardSummary,
  DebitNote,
  Invoice,
  Order,
  OrderNotificationEntry,
  PaginatedQuery,
  PaginatedResult,
  Product,
  PurchaseOrder,
  Registration,
  ReportsSummary,
  ReturnRecord,
  StockMovement,
  StoreSettings,
  Supplier,
  SyncJob,
  TournamentExtended,
  User,
  VariantWithProduct,
} from "../types";

async function apiFetch<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    credentials: "same-origin",
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(json.error || `Request failed (${res.status})`) as Error & {
      requiresTwoFactor?: boolean;
    };
    if (json.requiresTwoFactor) err.requiresTwoFactor = true;
    throw err;
  }
  return json as T;
}

function toQueryString(q: PaginatedQuery): string {
  const params = new URLSearchParams();
  params.set("page", String(q.page));
  params.set("pageSize", String(q.pageSize));
  if (q.sort) params.set("sort", q.sort);
  if (q.search) params.set("search", q.search);
  if (q.filters) {
    Object.entries(q.filters).forEach(([k, v]) => {
      if (v && v !== "all") params.set(k, v);
    });
  }
  return params.toString();
}

export const httpAdminApi: AdminApiClient = {
  auth: {
    login: (input) =>
      apiFetch("/api/auth/login", {
        method: "POST",
        body: JSON.stringify(input),
      }),
    logout: async () => {
      await apiFetch("/api/auth/logout", { method: "POST" });
    },
    me: async () => {
      const res = await fetch("/api/auth/me", { credentials: "same-origin" });
      if (!res.ok) return null;
      return res.json();
    },
    forgotPassword: (email) =>
      apiFetch("/api/auth/login", {
        method: "PATCH",
        body: JSON.stringify({ email }),
      }),
  },

  shell: {
    getStatus: () => apiFetch("/api/admin/shell-status"),
    globalSearch: (query) =>
      apiFetch(`/api/admin/search?q=${encodeURIComponent(query)}`),
  },

  dashboard: {
    getSummary: (range: DashboardChartRange) =>
      apiFetch<DashboardSummary>(`/api/admin/dashboard?range=${range}`),
  },

  orders: {
    list: (query) =>
      apiFetch<PaginatedResult<Order>>(`/api/admin/orders?${toQueryString(query)}`),
    getById: async (id) => {
      try {
        return await apiFetch<Order>(`/api/admin/orders/${id}`);
      } catch {
        return null;
      }
    },
    confirm: (id) =>
      apiFetch(`/api/admin/orders/${id}`, {
        method: "PATCH",
        body: JSON.stringify({ action: "confirm" }),
      }),
    pack: (id, scannedSkus) =>
      apiFetch(`/api/admin/orders/${id}`, {
        method: "PATCH",
        body: JSON.stringify({ action: "pack", scannedSkus }),
      }),
    createLabel: (id, courier) =>
      apiFetch(`/api/admin/orders/${id}`, {
        method: "PATCH",
        body: JSON.stringify({ action: "createLabel", courier }),
      }),
    markShipped: (id, courier, trackingNumber) =>
      apiFetch(`/api/admin/orders/${id}`, {
        method: "PATCH",
        body: JSON.stringify({ action: "markShipped", courier, trackingNumber }),
      }),
    markDelivered: (id) =>
      apiFetch(`/api/admin/orders/${id}`, {
        method: "PATCH",
        body: JSON.stringify({ action: "markDelivered" }),
      }),
    markCodCollected: (id) =>
      apiFetch(`/api/admin/orders/${id}`, {
        method: "PATCH",
        body: JSON.stringify({ action: "markCodCollected" }),
      }),
    cancel: (id, reason) =>
      apiFetch(`/api/admin/orders/${id}`, {
        method: "PATCH",
        body: JSON.stringify({ action: "cancel", reason }),
      }),
    refund: (id, amountPaise, reason) =>
      apiFetch(`/api/admin/orders/${id}`, {
        method: "PATCH",
        body: JSON.stringify({ action: "refund", amountPaise, reason }),
      }),
    requestReturn: (id, reason) =>
      apiFetch(`/api/admin/orders/${id}`, {
        method: "PATCH",
        body: JSON.stringify({ action: "requestReturn", reason }),
      }),
    addNote: (id, note) =>
      apiFetch(`/api/admin/orders/${id}`, {
        method: "PATCH",
        body: JSON.stringify({ action: "addNote", note }),
      }),
    resendInvoice: (id) =>
      apiFetch(`/api/admin/orders/${id}`, {
        method: "PATCH",
        body: JSON.stringify({ action: "resendInvoice" }),
      }),
    resendNotification: (id, channel) =>
      apiFetch<OrderNotificationEntry>(`/api/admin/orders/${id}`, {
        method: "PATCH",
        body: JSON.stringify({ action: "resendNotification", channel }),
      }),
    getNotifications: (id) =>
      apiFetch<OrderNotificationEntry[]>(`/api/admin/orders/${id}?notifications=1`),
    bulkMarkPacked: (ids) =>
      apiFetch("/api/admin/orders", {
        method: "PATCH",
        body: JSON.stringify({ action: "bulkMarkPacked", ids }),
      }),
  },

  products: {
    list: (query) =>
      apiFetch<PaginatedResult<Product>>(`/api/admin/products?${toQueryString(query)}`),
    getById: async (id) => {
      try {
        return await apiFetch<Product>(`/api/admin/products/${id}`);
      } catch {
        return null;
      }
    },
    upsert: (input) =>
      apiFetch("/api/admin/products", {
        method: "POST",
        body: JSON.stringify(input),
      }),
    duplicate: (id) =>
      apiFetch(`/api/admin/products/${id}`, {
        method: "PATCH",
        body: JSON.stringify({ action: "duplicate" }),
      }),
    archive: (id, reason) =>
      apiFetch(`/api/admin/products/${id}`, {
        method: "PATCH",
        body: JSON.stringify({ action: "archive", reason }),
      }),
    bulkUpdate: (input) =>
      apiFetch("/api/admin/products/bulk", {
        method: "PATCH",
        body: JSON.stringify(input),
      }),
    importRows: (rows) =>
      apiFetch("/api/admin/products/bulk", {
        method: "POST",
        body: JSON.stringify({ rows }),
      }),
  },

  inventory: {
    listVariants: (query) =>
      apiFetch<PaginatedResult<VariantWithProduct>>(
        `/api/admin/inventory?${toQueryString(query)}`
      ),
    adjustStock: (input) =>
      apiFetch("/api/admin/inventory", {
        method: "POST",
        body: JSON.stringify({ action: "adjust", ...input }),
      }),
    listMovements: (variantId) =>
      apiFetch<StockMovement[]>(
        `/api/admin/inventory?movements=1${variantId ? `&variantId=${encodeURIComponent(variantId)}` : ""}`
      ),
    applyStockTake: (entries, note) =>
      apiFetch("/api/admin/inventory", {
        method: "POST",
        body: JSON.stringify({ action: "stockTake", entries, note }),
      }),
  },

  invoices: {
    listInvoices: (query) =>
      apiFetch<PaginatedResult<Invoice>>(
        `/api/admin/billing?kind=invoices&${toQueryString(query)}`
      ),
    listCreditNotes: (query) =>
      apiFetch<PaginatedResult<CreditNote>>(
        `/api/admin/billing?kind=creditNotes&${toQueryString(query)}`
      ),
    listDebitNotes: () =>
      apiFetch<DebitNote[]>("/api/admin/billing?kind=debitNotes"),
    issueCreditNote: (invoiceId, amountPaise, reason) =>
      apiFetch("/api/admin/billing", {
        method: "POST",
        body: JSON.stringify({ action: "creditNote", invoiceId, amountPaise, reason }),
      }),
    issueDebitNote: (invoiceId, amountPaise, reason) =>
      apiFetch("/api/admin/billing", {
        method: "POST",
        body: JSON.stringify({ action: "debitNote", invoiceId, amountPaise, reason }),
      }),
    resendEmail: (invoiceId) =>
      apiFetch("/api/admin/billing", {
        method: "POST",
        body: JSON.stringify({ action: "resendEmail", invoiceId }),
      }),
    getSignedPdfUrl: async (invoiceId) => {
      const data = await apiFetch<{ url: string }>(
        `/api/admin/billing?signPdf=${encodeURIComponent(invoiceId)}`
      );
      return data.url;
    },
  },

  purchasing: {
    listSuppliers: () => apiFetch<Supplier[]>("/api/admin/purchasing?kind=suppliers"),
    createSupplier: (input) =>
      apiFetch("/api/admin/purchasing", {
        method: "POST",
        body: JSON.stringify({ action: "createSupplier", ...input }),
      }),
    listPurchaseOrders: (query) =>
      apiFetch<PaginatedResult<PurchaseOrder>>(
        `/api/admin/purchasing?kind=pos&${toQueryString(query)}`
      ),
    createPurchaseOrder: (input) =>
      apiFetch("/api/admin/purchasing", {
        method: "POST",
        body: JSON.stringify({ action: "createPo", ...input }),
      }),
    receiveGoods: (poId, supplierInvoiceNo, supplierGstin) =>
      apiFetch("/api/admin/purchasing", {
        method: "POST",
        body: JSON.stringify({
          action: "receive",
          poId,
          supplierInvoiceNo,
          supplierGstin,
        }),
      }),
  },

  customers: {
    list: (query) =>
      apiFetch<PaginatedResult<Customer>>(`/api/admin/customers?${toQueryString(query)}`),
    getById: async (id) => {
      try {
        return await apiFetch(`/api/admin/customers?id=${encodeURIComponent(id)}`);
      } catch {
        return null;
      }
    },
    create: (input) =>
      apiFetch("/api/admin/customers", {
        method: "POST",
        body: JSON.stringify(input),
      }),
    updateNotes: (id, notes) =>
      apiFetch("/api/admin/customers", {
        method: "PATCH",
        body: JSON.stringify({ id, notes }),
      }),
  },

  returns: {
    list: (query) =>
      apiFetch<PaginatedResult<ReturnRecord>>(`/api/admin/returns?${toQueryString(query)}`),
    advanceStatus: (id, nextStatus, restock) =>
      apiFetch("/api/admin/returns", {
        method: "PATCH",
        body: JSON.stringify({ id, nextStatus, restock }),
      }),
  },

  coupons: {
    list: (query) =>
      apiFetch<PaginatedResult<Coupon>>(`/api/admin/coupons?${toQueryString(query)}`),
    upsert: (input) =>
      apiFetch("/api/admin/coupons", {
        method: "POST",
        body: JSON.stringify(input),
      }),
    toggleActive: (id) =>
      apiFetch("/api/admin/coupons", {
        method: "PATCH",
        body: JSON.stringify({ id }),
      }),
  },

  tournaments: {
    list: () => apiFetch<TournamentExtended[]>("/api/admin/tournaments"),
    upsert: (input) =>
      apiFetch("/api/admin/tournaments", {
        method: "POST",
        body: JSON.stringify(input),
      }),
    listRegistrations: (tournamentId) =>
      apiFetch<Registration[]>(
        `/api/admin/tournaments?registrationsFor=${encodeURIComponent(tournamentId)}`
      ),
    toggleRegistrationPayment: (registrationId) =>
      apiFetch("/api/admin/tournaments", {
        method: "PATCH",
        body: JSON.stringify({ action: "togglePayment", registrationId }),
      }),
    saveDrawsAndGallery: (tournamentId, draws, galleryUrls) =>
      apiFetch("/api/admin/tournaments", {
        method: "PATCH",
        body: JSON.stringify({ action: "drawsGallery", tournamentId, draws, galleryUrls }),
      }),
  },

  content: {
    get: () => apiFetch<ContentState>("/api/admin/content"),
    saveBanners: (banners) =>
      apiFetch("/api/admin/content", {
        method: "POST",
        body: JSON.stringify({ action: "banners", banners }),
      }),
    saveRails: (rails) =>
      apiFetch("/api/admin/content", {
        method: "POST",
        body: JSON.stringify({ action: "rails", rails }),
      }),
  },

  reports: {
    getSummary: (fromDate, toDate) =>
      apiFetch<ReportsSummary>(
        `/api/admin/reports?from=${encodeURIComponent(fromDate)}&to=${encodeURIComponent(toDate)}`
      ),
  },

  settings: {
    get: () => apiFetch<StoreSettings>("/api/admin/settings"),
    update: (settings) =>
      apiFetch("/api/admin/settings", {
        method: "POST",
        body: JSON.stringify(settings),
      }),
    listStaff: () => apiFetch<User[]>("/api/admin/staff"),
    upsertStaff: (input) =>
      apiFetch("/api/admin/staff", {
        method: "POST",
        body: JSON.stringify(input),
      }),
    testIntegration: (target) =>
      apiFetch("/api/admin/settings", {
        method: "PATCH",
        body: JSON.stringify({ target }),
      }),
  },

  sync: {
    listJobs: () => apiFetch<SyncJob[]>("/api/admin/sync"),
    retryJob: (jobId) =>
      apiFetch("/api/admin/sync", {
        method: "POST",
        body: JSON.stringify({ jobId }),
      }),
    retryAllFailed: () =>
      apiFetch("/api/admin/sync", {
        method: "POST",
        body: JSON.stringify({ retryAll: true }),
      }),
  },

  auditLogs: {
    list: (query) =>
      apiFetch<PaginatedResult<AuditEntry>>(`/api/admin/audit?${toQueryString(query)}`),
  },
};
