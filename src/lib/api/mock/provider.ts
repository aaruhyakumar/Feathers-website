import { format } from "date-fns";
import { ADMIN_SESSION_CONFIG, ROLE_PERMISSIONS } from "@/config/admin";
import type { AdminApiClient } from "../client";
import type {
  AuditEntry,
  DashboardAttentionItem,
  DashboardChartPoint,
  DashboardShipmentSummary,
  DashboardStatMetric,
  DashboardTopSeller,
  Order,
  User,
} from "../types";
import {
  clearStoredMockSession,
  delay,
  getActiveActor,
  getStoredMockSession,
  getStoreAndRequire,
  paginateAndSort,
  setStoredMockSession,
} from "./helpers";
import { mockOrdersProductsApi } from "./orders-products";
import { mockOpsPosApi } from "./ops-pos";
import { getMockStore } from "./seed";

function recordLoginFailure(
  user: ReturnType<typeof getMockStore>["users"][number],
  reasonMessage: string,
  requiresTwoFactor = false
): never {
  user.failedAttempts += 1;
  if (user.failedAttempts >= ADMIN_SESSION_CONFIG.maxFailedAttempts) {
    user.failedAttempts = 0;
    user.lockedUntil =
      Date.now() + ADMIN_SESSION_CONFIG.lockoutMinutes * 60_000;
    throw new Error(
      `Too many failed attempts. Account locked for ${ADMIN_SESSION_CONFIG.lockoutMinutes} minutes.`
    );
  }
  const err = new Error(reasonMessage) as Error & { requiresTwoFactor?: boolean };
  if (requiresTwoFactor) err.requiresTwoFactor = true;
  throw err;
}

export const mockAdminApi: AdminApiClient = {
  auth: {
    async login(input) {
      await delay(120);
      const store = getMockStore();
      const email = input.email.trim().toLowerCase();
      const user = store.users.find((u) => u.email.toLowerCase() === email);

      if (!user || !user.isActive) {
        throw new Error("Invalid email or password.");
      }

      if (user.lockedUntil && user.lockedUntil > Date.now()) {
        const mins = Math.ceil((user.lockedUntil - Date.now()) / 60000);
        throw new Error(
          `Account locked after 5 failed attempts. Try again in ${mins} minute(s).`
        );
      }

      if (user.password !== input.password) {
        recordLoginFailure(user, "Invalid email or password.");
      }

      if (user.twoFactorEnabled) {
        const code = input.totpCode?.trim();
        if (!code) {
          const err = new Error(
            "Enter the 6-digit authenticator code for Owner sign in."
          ) as Error & { requiresTwoFactor?: boolean };
          err.requiresTwoFactor = true;
          throw err;
        }
        const totpSecret = process.env.OWNER_TOTP_SECRET?.trim();
        let codeValid = false;
        if (totpSecret && typeof window === "undefined") {
          const { verifyTotpCode } = await import("@/lib/totp");
          codeValid = verifyTotpCode(totpSecret, code);
        } else if (process.env.NODE_ENV !== "production" || !totpSecret) {
          codeValid = code === "123456";
        }
        if (!codeValid) {
          recordLoginFailure(user, "Invalid 6-digit authenticator code.", true);
        }
      }

      user.failedAttempts = 0;
      user.lockedUntil = null;
      user.lastLoginAt = new Date().toISOString();

      const expiresAt = new Date(
        Date.now() + ADMIN_SESSION_CONFIG.inactivityTimeoutMs
      ).toISOString();
      setStoredMockSession({ userId: user.id, expiresAt });

      // Strip sensitive password field
      const publicUser: User = {
        id: user.id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        role: user.role,
        twoFactorEnabled: user.twoFactorEnabled,
        isActive: user.isActive,
        lastLoginAt: user.lastLoginAt,
      };
      return { user: publicUser, expiresAt };
    },

    async loginAsDemoRole(role) {
      if (process.env.NEXT_PUBLIC_ADMIN_API_MODE !== "mock" && process.env.GITHUB_PAGES !== "true") {
        throw new Error("Demo role login is only enabled in static preview mode.");
      }
      await delay(60);
      const store = getMockStore();
      const user = store.users.find((u) => u.role === role && u.isActive);
      if (!user) throw new Error(`Demo ${role} account not found.`);
      user.failedAttempts = 0;
      user.lockedUntil = null;
      user.lastLoginAt = new Date().toISOString();
      const expiresAt = new Date(
        Date.now() + ADMIN_SESSION_CONFIG.inactivityTimeoutMs
      ).toISOString();
      setStoredMockSession({ userId: user.id, expiresAt });
      return {
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
          phone: user.phone,
          role: user.role,
          twoFactorEnabled: user.twoFactorEnabled,
          isActive: user.isActive,
          lastLoginAt: user.lastLoginAt,
        },
        expiresAt,
      };
    },

    async logout() {
      await delay(40);
      clearStoredMockSession();
    },

    async me() {
      await delay(30);
      const session = getStoredMockSession();
      if (!session) return null;
      const store = getMockStore();
      const user = store.users.find((u) => u.id === session.userId);
      if (!user || !user.isActive) return null;

      return {
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
          phone: user.phone,
          role: user.role,
          twoFactorEnabled: user.twoFactorEnabled,
          isActive: user.isActive,
          lastLoginAt: user.lastLoginAt,
        },
        expiresAt: session.expiresAt,
      };
    },

    async forgotPassword(email) {
      await delay(100);
      return {
        message: `If an account exists for ${email}, a reset link has been queued for the store owner.`,
      };
    },
  },

  shell: {
    async getStatus() {
      await delay(40);
      const { store } = getStoreAndRequire("canViewDashboard");
      const nextTournament =
        store.tournaments.find((t) => t.status === "open") ?? null;
      return {
        syncHealth: store.syncHealth,
        nextTournament,
        alerts: store.alerts,
      };
    },

    async globalSearch(query) {
      await delay(50);
      const { store, actor } = getStoreAndRequire("canViewDashboard");
      const perms = ROLE_PERMISSIONS[actor.role];
      const q = query.trim().toLowerCase();
      if (!q) return { orders: [], products: [], customers: [] };

      const orders = perms.canManageOrders
        ? store.orders
            .filter(
              (o) =>
                o.orderNumber.toLowerCase().includes(q) ||
                o.customerPhone.replace(/\s+/g, "").includes(q.replace(/\s+/g, "")) ||
                o.customerName.toLowerCase().includes(q)
            )
            .slice(0, 5)
            .map((o) => ({
              id: o.id,
              orderNumber: o.orderNumber,
              customerName: o.customerName,
              customerPhone: o.customerPhone,
              totalPaise: o.totalPaise,
              status: o.status,
            }))
        : [];

      const products =
        perms.canManageProducts || perms.canAdjustStock
          ? store.products
              .filter(
                (p) =>
                  p.name.toLowerCase().includes(q) ||
                  p.brand.toLowerCase().includes(q) ||
                  p.variants.some((v) => v.sku.toLowerCase().includes(q))
              )
              .slice(0, 5)
              .map((p) => ({
                id: p.id,
                name: p.name,
                sku: p.variants[0]?.sku ?? p.slug,
                brand: p.brand,
                pricePaise: p.pricePaise,
                totalStock: p.totalStock,
              }))
          : [];

      const customers = perms.canManageCustomers
        ? store.customers
            .filter(
              (c) =>
                c.name.toLowerCase().includes(q) ||
                c.phone.replace(/\s+/g, "").includes(q.replace(/\s+/g, "")) ||
                c.email.toLowerCase().includes(q)
            )
            .slice(0, 5)
            .map((c) => ({
              id: c.id,
              name: c.name,
              phone: c.phone,
              city: c.city,
              ordersCount: c.ordersCount,
            }))
        : [];

      return { orders, products, customers };
    },
  },

  dashboard: {
    async getSummary(range) {
      await delay(55);
      const { store } = getStoreAndRequire("canViewDashboard");

      const buildMetric = (
        value: number,
        yesterdayValue: number
      ): DashboardStatMetric => {
        if (yesterdayValue === 0) {
          return {
            value,
            yesterdayValue,
            deltaPercent: value > 0 ? 100 : 0,
            trend: value > 0 ? "up" : "flat",
          };
        }
        const delta = Math.round(((value - yesterdayValue) / yesterdayValue) * 100);
        return {
          value,
          yesterdayValue,
          deltaPercent: delta,
          trend: delta > 0 ? "up" : delta < 0 ? "down" : "flat",
        };
      };

      const orderTimes = store.orders.map((o) => Date.parse(o.createdAt));
      const anchorMs =
        orderTimes.length > 0 ? Math.max(...orderTimes) : Date.now();
      const anchorDateObj = new Date(anchorMs);
      const startOfAnchorDay = Date.UTC(
        anchorDateObj.getUTCFullYear(),
        anchorDateObj.getUTCMonth(),
        anchorDateObj.getUTCDate()
      );
      const dayMs = 86_400_000;
      const startOfYesterday = startOfAnchorDay - dayMs;

      const isCountedRevenue = (o: Order) =>
        o.status !== "cancelled" && o.paymentStatus !== "failed";

      const todayOrdersList = store.orders.filter((o) => {
        const t = Date.parse(o.createdAt);
        return t >= startOfAnchorDay && t <= startOfAnchorDay + dayMs;
      });
      const yesterdayOrdersList = store.orders.filter((o) => {
        const t = Date.parse(o.createdAt);
        return t >= startOfYesterday && t < startOfAnchorDay;
      });

      const todayRevenueVal = todayOrdersList
        .filter(isCountedRevenue)
        .reduce((acc, o) => acc + o.totalPaise, 0);
      const yesterdayRevenueVal = yesterdayOrdersList
        .filter(isCountedRevenue)
        .reduce((acc, o) => acc + o.totalPaise, 0);

      const toShipStatuses = new Set(["paid", "invoiced", "packed"]);
      const toShipCount = store.orders.filter((o) =>
        toShipStatuses.has(o.status)
      ).length;
      const yesterdayToShipBaseline = Math.max(1, toShipCount - 3);

      const lowStockCount = store.products.filter(
        (p) => p.stockHealth === "low_stock" || p.stockHealth === "out_of_stock"
      ).length;
      const yesterdayLowStockBaseline = Math.max(1, lowStockCount + 2);

      let chartSeries: DashboardChartPoint[] = [];
      if (range === "day") {
        const buckets = [
          { label: "00–04", startHr: 0, endHr: 4 },
          { label: "04–08", startHr: 4, endHr: 8 },
          { label: "08–12", startHr: 8, endHr: 12 },
          { label: "12–16", startHr: 12, endHr: 16 },
          { label: "16–20", startHr: 16, endHr: 20 },
          { label: "20–24", startHr: 20, endHr: 24 },
        ];
        const recentWindowStart = startOfAnchorDay - dayMs;
        chartSeries = buckets.map((b) => {
          const matching = store.orders.filter((o) => {
            const ms = Date.parse(o.createdAt);
            if (ms < recentWindowStart) return false;
            const hr = new Date(ms).getUTCHours();
            return hr >= b.startHr && hr < b.endHr && isCountedRevenue(o);
          });
          return {
            label: b.label,
            revenuePaise: matching.reduce((s, o) => s + o.totalPaise, 0),
            orders: matching.length,
          };
        });
      } else {
        const days = range === "week" ? 7 : 30;
        chartSeries = Array.from({ length: days }, (_, idx) => {
          const offset = days - 1 - idx;
          const bucketStart = startOfAnchorDay - offset * dayMs;
          const bucketEnd = bucketStart + dayMs;
          const matching = store.orders.filter((o) => {
            const ms = Date.parse(o.createdAt);
            return ms >= bucketStart && ms < bucketEnd && isCountedRevenue(o);
          });
          return {
            label:
              offset === 0
                ? "Today"
                : format(new Date(bucketStart), "dd MMM"),
            revenuePaise: matching.reduce((s, o) => s + o.totalPaise, 0),
            orders: matching.length,
          };
        });
      }

      const sortedOrders = [...store.orders].sort((a, b) =>
        b.createdAt.localeCompare(a.createdAt)
      );
      const recentOrders = sortedOrders.slice(0, 10);

      const failedCount = store.orders.filter(
        (o) => o.paymentStatus === "failed"
      ).length;
      const unpaidOver30Min = store.orders.filter(
        (o) =>
          o.paymentStatus === "pending" &&
          o.status === "placed" &&
          anchorMs - Date.parse(o.createdAt) > 30 * 60_000
      ).length;
      const unpackedOver24Hrs = store.orders.filter(
        (o) =>
          (o.status === "paid" || o.status === "invoiced") &&
          anchorMs - Date.parse(o.createdAt) > 24 * 3600_000
      ).length;
      const oosProducts = store.products.filter(
        (p) => p.stockHealth === "out_of_stock"
      );
      const oosIds = new Set(oosProducts.map((p) => p.id));
      const oosBestsellers = store.orders.reduce((set, o) => {
        for (const item of o.items) {
          if (oosIds.has(item.productId)) set.add(item.productId);
        }
        return set;
      }, new Set<string>()).size;

      const attentionItems: DashboardAttentionItem[] = [
        {
          id: "att-failed-pay",
          severity: "red",
          title: "Failed payments",
          count: failedCount,
          detail: "Gateway declined or expired UPI attempts",
          href: "/admin/orders?paymentStatus=failed",
        },
        {
          id: "att-unpaid-30m",
          severity: "amber",
          title: "Unpaid > 30 mins",
          count: unpaidOver30Min,
          detail: "Pending checkout reservations awaiting payment",
          href: "/admin/orders?paymentStatus=pending",
        },
        {
          id: "att-unpacked-24h",
          severity: "amber",
          title: "Not packed > 24 hrs",
          count: unpackedOver24Hrs,
          detail: "Paid / invoiced orders awaiting dispatch",
          href: "/admin/orders?status=paid",
        },
        {
          id: "att-oos-bestsellers",
          severity: "red",
          title: "Out-of-stock bestsellers",
          count: oosBestsellers,
          detail: "Previously ordered SKUs currently at 0 stock",
          href: "/admin/inventory?stockHealth=out_of_stock",
        },
        {
          id: "att-sync-errors",
          severity: store.syncHealth.failedJobsCount > 0 ? "red" : "blue",
          title: "Billing & courier sync queue",
          count: store.syncHealth.failedJobsCount,
          detail:
            store.syncHealth.failedJobsCount > 0
              ? `${store.syncHealth.failedJobsCount} failed job(s) need retry`
              : `${store.syncHealth.queueSize} queued · Sync healthy`,
          href: "/admin/sync",
        },
      ];

      const weekStart = startOfAnchorDay - 6 * dayMs;
      const productMap = new Map(store.products.map((p) => [p.id, p]));
      const sellerAgg = new Map<
        string,
        { units: number; revenuePaise: number }
      >();
      for (const o of store.orders) {
        if (Date.parse(o.createdAt) < weekStart || !isCountedRevenue(o)) {
          continue;
        }
        for (const item of o.items) {
          const prev = sellerAgg.get(item.productId) ?? {
            units: 0,
            revenuePaise: 0,
          };
          prev.units += item.quantity;
          prev.revenuePaise += item.totalPaise;
          sellerAgg.set(item.productId, prev);
        }
      }
      const topSellersWeek: DashboardTopSeller[] = Array.from(
        sellerAgg.entries()
      )
        .map(([productId, agg]) => {
          const prod = productMap.get(productId);
          return {
            productId,
            name: prod?.name ?? productId,
            brand: prod?.brand ?? "Yonex",
            category: prod?.category ?? "racquets",
            unitsSold: agg.units,
            revenuePaise: agg.revenuePaise,
            stockTotal: prod?.totalStock ?? 0,
          };
        })
        .sort((a, b) => b.revenuePaise - a.revenuePaise)
        .slice(0, 5);

      const shipmentStatuses = new Set(["packed", "shipped", "delivered"]);
      const todaysShipments: DashboardShipmentSummary[] = sortedOrders
        .filter((o) => shipmentStatuses.has(o.status))
        .slice(0, 5)
        .map((o) => ({
          id: o.id,
          orderNumber: o.orderNumber,
          customerName: o.customerName,
          city: o.city,
          courier: o.shipment.courier ?? "Awaiting Pickup",
          trackingNumber: o.shipment.trackingNumber,
          status: o.status,
          createdAt: o.createdAt,
        }));

      const upcomingTournament =
        store.tournaments.find((t) => t.status === "open") ??
        store.tournaments[0] ??
        null;

      return {
        anchorDate: anchorDateObj.toISOString(),
        todayOrders: buildMetric(
          todayOrdersList.length,
          yesterdayOrdersList.length
        ),
        todayRevenue: buildMetric(todayRevenueVal, yesterdayRevenueVal),
        ordersToShip: buildMetric(toShipCount, yesterdayToShipBaseline),
        lowStockItems: buildMetric(lowStockCount, yesterdayLowStockBaseline),
        range,
        chartSeries,
        recentOrders,
        attentionItems,
        topSellersWeek,
        todaysShipments,
        upcomingTournament,
      };
    },
  },

  ...mockOrdersProductsApi,
  ...mockOpsPosApi,

  auditLogs: {
    async list(query) {
      await delay(40);
      const { store } = getStoreAndRequire("canViewSyncLogs");
      const actor = getActiveActor(store);
      void actor;
      const q = query.search?.trim().toLowerCase() ?? "";
      const f = query.filters ?? {};
      const filtered = store.auditLogs.filter((entry) => {
        if (f.actorRole && f.actorRole !== "all" && entry.actorRole !== f.actorRole)
          return false;
        if (f.entityType && f.entityType !== "all" && entry.entityType !== f.entityType)
          return false;
        if (!q) return true;
        return (
          entry.action.toLowerCase().includes(q) ||
          entry.actorName.toLowerCase().includes(q) ||
          entry.entityId.toLowerCase().includes(q) ||
          (entry.reason?.toLowerCase().includes(q) ?? false)
        );
      });
      return paginateAndSort<AuditEntry>(
        filtered,
        query,
        (item) => item.createdAt
      );
    },
  },
};
