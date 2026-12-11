export type AdminRole = "owner" | "manager" | "staff" | "viewer";

export type OrderStatus =
  | "placed"
  | "paid"
  | "invoiced"
  | "packed"
  | "shipped"
  | "delivered"
  | "cancelled"
  | "returned";

export type PaymentStatus = "pending" | "paid" | "failed" | "refunded" | "partially_refunded";

export type StockHealth = "in_stock" | "low_stock" | "out_of_stock";

export type StatusSemanticTone = "green" | "amber" | "red" | "blue" | "grey";

export type StatusIconKey =
  | "check"
  | "clock"
  | "alert"
  | "x"
  | "package"
  | "truck"
  | "file"
  | "rotate";

export const ADMIN_COLORS = {
  sidebar: "#111111",
  page: "#F4F5F7",
  card: "#FFFFFF",
  border: "#E6E8EC",
  text: "#111111",
  muted: "#5B6068",
  accentYellow: "#FFD60A",
  accentTextOnYellow: "#111111",
  status: {
    green: "#16A34A",
    amber: "#D97706",
    red: "#DC2626",
    blue: "#2563EB",
    grey: "#6B7280",
  },
} as const;

export const ADMIN_STATUS_CONFIG: Record<
  string,
  { label: string; tone: StatusSemanticTone; icon: StatusIconKey }
> = {
  // Order statuses
  placed: { label: "Placed", tone: "amber", icon: "clock" },
  paid: { label: "Paid", tone: "green", icon: "check" },
  invoiced: { label: "Invoiced", tone: "blue", icon: "file" },
  packed: { label: "Packed", tone: "blue", icon: "package" },
  shipped: { label: "Shipped", tone: "blue", icon: "truck" },
  delivered: { label: "Delivered", tone: "green", icon: "check" },
  cancelled: { label: "Cancelled", tone: "red", icon: "x" },
  returned: { label: "Returned", tone: "red", icon: "rotate" },

  // Payment / stock / generic statuses
  pending: { label: "Pending", tone: "amber", icon: "clock" },
  failed: { label: "Failed", tone: "red", icon: "x" },
  refunded: { label: "Refunded", tone: "red", icon: "rotate" },
  partially_refunded: { label: "Partial Refund", tone: "amber", icon: "rotate" },
  in_stock: { label: "In Stock", tone: "green", icon: "check" },
  low_stock: { label: "Low Stock", tone: "amber", icon: "alert" },
  out_of_stock: { label: "Out of Stock", tone: "red", icon: "x" },
  published: { label: "Published", tone: "green", icon: "check" },
  draft: { label: "Draft", tone: "grey", icon: "file" },
  archived: { label: "Archived", tone: "grey", icon: "x" },
  requested: { label: "Requested", tone: "amber", icon: "clock" },
  approved: { label: "Approved", tone: "blue", icon: "check" },
  received: { label: "Received", tone: "blue", icon: "package" },
  healthy: { label: "Synced", tone: "green", icon: "check" },
  sync_error: { label: "Sync Error", tone: "red", icon: "alert" },
};

export const ORDER_STATUS_FLOW: Record<OrderStatus, readonly OrderStatus[]> = {
  placed: ["paid", "cancelled"],
  paid: ["invoiced", "packed", "cancelled"],
  invoiced: ["packed", "cancelled"],
  packed: ["shipped", "cancelled"],
  shipped: ["delivered", "returned"],
  delivered: ["returned"],
  cancelled: [],
  returned: [],
};

export interface RolePermissionSet {
  label: string;
  requires2fa: boolean;
  canViewDashboard: boolean;
  canManageOrders: boolean;
  canPackOrders: boolean;
  canRefund: boolean;
  maxRefundPaise: number | null; // null = unlimited
  canManageProducts: boolean;
  canEditPrices: boolean;
  canViewCostAndProfit: boolean;
  canAdjustStock: boolean;
  canManageInvoices: boolean;
  canApplyUnlimitedDiscount: boolean;
  canManagePurchasing: boolean;
  canManageCustomers: boolean;
  canManageCoupons: boolean;
  canManageTournaments: boolean;
  canManageContent: boolean;
  canViewReports: boolean;
  canEditSettings: boolean;
  canManageStaff: boolean;
  canViewSyncLogs: boolean;
}

export const ROLE_PERMISSIONS: Record<AdminRole, RolePermissionSet> = {
  owner: {
    label: "Owner",
    requires2fa: true,
    canViewDashboard: true,
    canManageOrders: true,
    canPackOrders: true,
    canRefund: true,
    maxRefundPaise: null,
    canManageProducts: true,
    canEditPrices: true,
    canViewCostAndProfit: true,
    canAdjustStock: true,
    canManageInvoices: true,
    canApplyUnlimitedDiscount: true,
    canManagePurchasing: true,
    canManageCustomers: true,
    canManageCoupons: true,
    canManageTournaments: true,
    canManageContent: true,
    canViewReports: true,
    canEditSettings: true,
    canManageStaff: true,
    canViewSyncLogs: true,
  },
  manager: {
    label: "Manager",
    requires2fa: false,
    canViewDashboard: true,
    canManageOrders: true,
    canPackOrders: true,
    canRefund: true,
    maxRefundPaise: null,
    canManageProducts: true,
    canEditPrices: true,
    canViewCostAndProfit: true,
    canAdjustStock: true,
    canManageInvoices: true,
    canApplyUnlimitedDiscount: true,
    canManagePurchasing: true,
    canManageCustomers: true,
    canManageCoupons: true,
    canManageTournaments: true,
    canManageContent: true,
    canViewReports: true,
    canEditSettings: false,
    canManageStaff: false,
    canViewSyncLogs: true,
  },
  staff: {
    label: "Staff",
    requires2fa: false,
    canViewDashboard: true,
    canManageOrders: true,
    canPackOrders: true,
    canRefund: true,
    maxRefundPaise: 200000, // Rs 2,000.00 staff refund cap
    canManageProducts: false,
    canEditPrices: false,
    canViewCostAndProfit: false,
    canAdjustStock: true,
    canManageInvoices: true,
    canApplyUnlimitedDiscount: false,
    canManagePurchasing: false,
    canManageCustomers: true,
    canManageCoupons: false,
    canManageTournaments: false,
    canManageContent: false,
    canViewReports: false,
    canEditSettings: false,
    canManageStaff: false,
    canViewSyncLogs: false,
  },
  viewer: {
    label: "Viewer",
    requires2fa: false,
    canViewDashboard: false,
    canManageOrders: false,
    canPackOrders: false,
    canRefund: false,
    maxRefundPaise: 0,
    canManageProducts: false,
    canEditPrices: false,
    canViewCostAndProfit: false,
    canAdjustStock: false,
    canManageInvoices: false,
    canApplyUnlimitedDiscount: false,
    canManagePurchasing: false,
    canManageCustomers: false,
    canManageCoupons: false,
    canManageTournaments: false,
    canManageContent: false,
    canViewReports: true,
    canEditSettings: false,
    canManageStaff: false,
    canViewSyncLogs: false,
  },
};

export const PAGE_SIZES = [10, 20, 50, 100, 150] as const;

export const ADMIN_SHORTCUTS = {
  commandPalette: "mod+k",
  toggleSidebar: "mod+b",
  closeModal: "Escape",
} as const;

export const ADMIN_SESSION_CONFIG = {
  maxFailedAttempts: 5,
  lockoutMinutes: 15,
  inactivityTimeoutMs: 30 * 60 * 1000, // 30 minutes
  inactivityWarningMs: 28 * 60 * 1000, // Warn 2 min before timeout
} as const;

export type NavPermissionKey = keyof RolePermissionSet;

export interface AdminNavItem {
  href: string;
  label: string;
  icon:
  | "dashboard"
  | "orders"
  | "products"
  | "inventory"
  | "invoices"
  | "purchasing"
  | "customers"
  | "returns"
  | "coupons"
  | "tournaments"
  | "content"
  | "reports"
  | "sync"
  | "settings"
  | "help";
  permission?: NavPermissionKey;
}

export const ADMIN_NAV_GROUPS: ReadonlyArray<{
  heading: "MAIN MENU" | "SETTINGS";
  items: readonly AdminNavItem[];
}> = [
  {
    heading: "MAIN MENU",
    items: [
      { href: "/admin", label: "Dashboard", icon: "dashboard", permission: "canViewDashboard" },
      { href: "/admin/orders", label: "Orders", icon: "orders", permission: "canManageOrders" },
      { href: "/admin/products", label: "Products", icon: "products", permission: "canManageProducts" },
      { href: "/admin/inventory", label: "Inventory", icon: "inventory", permission: "canAdjustStock" },
      { href: "/admin/invoices", label: "Invoices", icon: "invoices", permission: "canManageInvoices" },
      { href: "/admin/purchasing", label: "Purchasing", icon: "purchasing", permission: "canManagePurchasing" },
      { href: "/admin/customers", label: "Customers", icon: "customers", permission: "canManageCustomers" },
      { href: "/admin/returns", label: "Returns", icon: "returns", permission: "canManageOrders" },
      { href: "/admin/coupons", label: "Coupons", icon: "coupons", permission: "canManageCoupons" },
      { href: "/admin/tournaments", label: "Tournaments", icon: "tournaments", permission: "canManageTournaments" },
      { href: "/admin/content", label: "Content", icon: "content", permission: "canManageContent" },
      { href: "/admin/reports", label: "Reports", icon: "reports", permission: "canViewReports" },
    ],
  },
  {
    heading: "SETTINGS",
    items: [
      { href: "/admin/sync", label: "Sync & Logs", icon: "sync", permission: "canViewSyncLogs" },
      { href: "/admin/settings", label: "Settings", icon: "settings", permission: "canEditSettings" },
      { href: "/admin/help", label: "Help", icon: "help" },
    ],
  },
] as const;
