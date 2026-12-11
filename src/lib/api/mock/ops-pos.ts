import { format } from "date-fns";
import { ROLE_PERMISSIONS } from "@/config/admin";
import { assertRefundAllowed } from "@/lib/domain/orders";
import { STORE_STATE } from "@/lib/domain/tax";
import { formatRs } from "@/lib/format";
import type { AdminApiClient } from "../client";
import type {
  Coupon,
  Customer,
  PurchaseOrder,
  ReportsSummary,
  ReturnRecord,
  Supplier,
  User,
} from "../types";
import {
  appendAudit,
  delay,
  findVariantAndProduct,
  getStoreAndRequire,
  paginateAndSort,
  recomputeProductTotals,
} from "./helpers";
import { getMockStore } from "./seed";

export const mockOpsPosApi: Pick<
  AdminApiClient,
  | "purchasing"
  | "customers"
  | "returns"
  | "coupons"
  | "tournaments"
  | "content"
  | "reports"
  | "settings"
  | "sync"
> = {
  purchasing: {
    async listSuppliers() {
      await delay(30);
      return getMockStore().suppliers;
    },

    async createSupplier(input) {
      await delay(40);
      const { store, actor } = getStoreAndRequire("canManagePurchasing");
      const sup: Supplier = { ...input, id: `sup-${Date.now()}` };
      store.suppliers.unshift(sup);
      appendAudit(store, actor, {
        action: "purchasing.supplier_created",
        entityType: "Supplier",
        entityId: sup.name,
      });
      return sup;
    },

    async listPurchaseOrders(query) {
      await delay(40);
      const store = getMockStore();
      const q = query.search?.trim().toLowerCase() ?? "";
      const filtered = store.purchaseOrders.filter((po) => {
        if (!q) return true;
        return (
          po.poNumber.toLowerCase().includes(q) ||
          po.supplierName.toLowerCase().includes(q)
        );
      });
      return paginateAndSort<PurchaseOrder>(filtered, query, (item) => item.createdAt);
    },

    async createPurchaseOrder(input) {
      await delay(50);
      const { store, actor } = getStoreAndRequire("canManagePurchasing");
      const sup = store.suppliers.find((s) => s.id === input.supplierId);
      if (!sup) throw new Error("Supplier not found.");
      const totalPaise = input.items.reduce(
        (s, l) => s + l.quantity * l.unitCostPaise,
        0
      );
      const po: PurchaseOrder = {
        id: `po-${Date.now()}`,
        poNumber: `PO-2026-${100 + store.purchaseOrders.length}`,
        supplierId: sup.id,
        supplierName: sup.name,
        status: "ordered",
        totalPaise,
        itemsCount: input.items.reduce((s, l) => s + l.quantity, 0),
        createdAt: new Date().toISOString(),
      };
      store.purchaseOrders.unshift(po);
      appendAudit(store, actor, {
        action: "purchasing.po_created",
        entityType: "PurchaseOrder",
        entityId: po.poNumber,
        afterSummary: `${sup.name} · ${formatRs(totalPaise)}`,
      });
      return po;
    },

    async receiveGoods(poId, supplierInvoiceNo, supplierGstin) {
      await delay(60);
      const { store, actor } = getStoreAndRequire("canManagePurchasing");
      const po = store.purchaseOrders.find((p) => p.id === poId);
      if (!po) throw new Error("Purchase order not found.");
      if (po.status === "received") throw new Error("PO already received.");
      po.status = "received";

      // Increment first few matching SKUs in demo seed proportionally
      const samplePair = store.products[0]?.variants[0];
      if (samplePair && store.products[0]) {
        samplePair.stockQty += po.itemsCount;
        recomputeProductTotals(store.products[0]);
        store.stockMovements.unshift({
          id: `sm-${Date.now()}`,
          variantId: samplePair.id,
          sku: samplePair.sku,
          productName: store.products[0].name,
          delta: po.itemsCount,
          reason: "goods_received",
          reference: `${po.poNumber} (${supplierInvoiceNo})`,
          actorName: actor.name,
          createdAt: new Date().toISOString(),
        });
      }

      appendAudit(store, actor, {
        action: "purchasing.goods_received",
        entityType: "PurchaseOrder",
        entityId: po.poNumber,
        reason: `Supplier Inv ${supplierInvoiceNo} · GSTIN ${supplierGstin}`,
        beforeSummary: "ordered",
        afterSummary: "received",
      });
      return { ...po };
    },
  },

  customers: {
    async list(query) {
      await delay(40);
      const store = getMockStore();
      const q = query.search?.trim().toLowerCase() ?? "";
      const filtered = store.customers.filter((c) => {
        if (!q) return true;
        return (
          c.name.toLowerCase().includes(q) ||
          c.email.toLowerCase().includes(q) ||
          c.phone.toLowerCase().includes(q) ||
          c.city.toLowerCase().includes(q)
        );
      });
      return paginateAndSort<Customer>(filtered, query, (item, field) => {
        if (field === "totalSpentPaise") return item.totalSpentPaise;
        if (field === "ordersCount") return item.ordersCount;
        return item.name;
      });
    },

    async getById(id) {
      await delay(30);
      const store = getMockStore();
      const customer = store.customers.find((c) => c.id === id);
      if (!customer) return null;
      const orders = store.orders
        .filter((o) => o.customerId === id)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      return { customer, orders };
    },

    async create(input) {
      await delay(40);
      const { store, actor } = getStoreAndRequire("canManageCustomers");
      const cust: Customer = {
        id: `cust-${Date.now()}`,
        name: input.name.trim(),
        phone: input.phone.trim(),
        email: input.email?.trim() || `player${Date.now()}@feathers.in`,
        city: input.city.trim() || "Bengaluru",
        state: input.state.trim() || STORE_STATE,
        pincode: input.pincode.trim() || "560038",
        gstin: input.gstin ?? null,
        ordersCount: 0,
        totalSpentPaise: 0,
        notes: null,
        lastOrderAt: new Date().toISOString(),
      };
      store.customers.unshift(cust);
      appendAudit(store, actor, {
        action: "customer.created",
        entityType: "Customer",
        entityId: cust.name,
      });
      return cust;
    },

    async updateNotes(id, notes) {
      await delay(30);
      const { store } = getStoreAndRequire("canManageCustomers");
      const cust = store.customers.find((c) => c.id === id);
      if (!cust) throw new Error("Customer not found.");
      cust.notes = notes;
      return { ...cust };
    },
  },

  returns: {
    async list(query) {
      await delay(40);
      const store = getMockStore();
      const q = query.search?.trim().toLowerCase() ?? "";
      const f = query.filters ?? {};
      const filtered = store.returns.filter((r) => {
        if (f.status && f.status !== "all" && r.status !== f.status) return false;
        if (!q) return true;
        return (
          r.orderNumber.toLowerCase().includes(q) ||
          r.customerName.toLowerCase().includes(q) ||
          r.reason.toLowerCase().includes(q)
        );
      });
      return paginateAndSort<ReturnRecord>(filtered, query, (item) => item.createdAt);
    },

    async advanceStatus(id, nextStatus, restock) {
      await delay(50);
      const { store, actor } = getStoreAndRequire(
        nextStatus === "refunded" ? "canRefund" : "canManageOrders"
      );
      const ret = store.returns.find((r) => r.id === id);
      if (!ret) throw new Error("Return record not found.");
      const ALLOWED_RETURN_NEXT: Record<ReturnRecord["status"], ReturnRecord["status"] | null> = {
        requested: "approved",
        approved: "received",
        received: "refunded",
        refunded: null,
      };
      if (ALLOWED_RETURN_NEXT[ret.status] !== nextStatus) {
        throw new Error(`Invalid return transition from "${ret.status}" to "${nextStatus}".`);
      }

      const before = ret.status;
      if (nextStatus === "refunded") {
        const order = store.orders.find((o) => o.id === ret.orderId);
        if (order) {
          if (order.paymentStatus !== "paid" && order.paymentStatus !== "partially_refunded") {
            throw new Error("Only paid or partially refunded orders can be refunded.");
          }
          const alreadyRefunded = order.refundedPaise ?? 0;
          assertRefundAllowed(
            actor.role,
            ret.refundAmountPaise,
            order.totalPaise,
            alreadyRefunded
          );
          const nextRefunded = alreadyRefunded + ret.refundAmountPaise;
          order.refundedPaise = nextRefunded;
          order.paymentStatus = nextRefunded >= order.totalPaise ? "refunded" : "partially_refunded";
          order.payment.status = order.paymentStatus;
          order.status = "returned";
          if (restock) {
            for (const item of order.items) {
              const pair = findVariantAndProduct(store, item.variantId);
              if (pair) {
                pair.variant.stockQty += item.quantity;
                recomputeProductTotals(pair.product);
                store.stockMovements.unshift({
                  id: `sm-${Date.now()}-${store.stockMovements.length}`,
                  variantId: item.variantId,
                  sku: item.sku,
                  productName: item.productName,
                  delta: item.quantity,
                  reason: "restock",
                  reference: ret.orderNumber,
                  actorName: actor.name,
                  createdAt: new Date().toISOString(),
                });
              }
            }
          }
        }
      }

      ret.status = nextStatus;
      ret.restock = restock;

      appendAudit(store, actor, {
        action: `return.${nextStatus}`,
        entityType: "Return",
        entityId: ret.orderNumber,
        beforeSummary: before,
        afterSummary: `${nextStatus} (restock: ${restock})`,
      });
      return { ...ret };
    },
  },

  coupons: {
    async list(query) {
      await delay(30);
      const store = getMockStore();
      const q = query.search?.trim().toLowerCase() ?? "";
      const filtered = store.coupons.filter((c) =>
        !q ? true : c.code.toLowerCase().includes(q)
      );
      return paginateAndSort<Coupon>(filtered, query, (item) => item.code);
    },

    async upsert(input) {
      await delay(40);
      const { store, actor } = getStoreAndRequire("canManageCoupons");
      const idx = input.id ? store.coupons.findIndex((c) => c.id === input.id) : -1;
      const coupon: Coupon = {
        id: idx >= 0 ? store.coupons[idx].id : `cpn-${Date.now()}`,
        code: input.code.trim().toUpperCase(),
        discountType: input.discountType,
        discountValue: input.discountValue,
        minOrderPaise: input.minOrderPaise,
        categoryLimit: input.categoryLimit,
        usageCount: idx >= 0 ? store.coupons[idx].usageCount : 0,
        usageLimit: input.usageLimit,
        isActive: input.isActive,
        startsAt: input.startsAt,
        endsAt: input.endsAt,
      };
      if (idx >= 0) store.coupons[idx] = coupon;
      else store.coupons.unshift(coupon);

      appendAudit(store, actor, {
        action: idx >= 0 ? "coupon.updated" : "coupon.created",
        entityType: "Coupon",
        entityId: coupon.code,
      });
      return coupon;
    },

    async toggleActive(id) {
      await delay(30);
      const { store, actor } = getStoreAndRequire("canManageCoupons");
      const cpn = store.coupons.find((c) => c.id === id);
      if (!cpn) throw new Error("Coupon not found.");
      cpn.isActive = !cpn.isActive;
      appendAudit(store, actor, {
        action: "coupon.toggled",
        entityType: "Coupon",
        entityId: cpn.code,
        afterSummary: cpn.isActive ? "Active" : "Paused",
      });
      return { ...cpn };
    },
  },

  tournaments: {
    async list() {
      await delay(40);
      const store = getMockStore();
      return store.tournaments.map((t) => ({
        tournament: t,
        rules: store.tournamentExtras[t.id]?.rules ?? "",
        draws: store.tournamentExtras[t.id]?.draws ?? [],
        galleryUrls: store.tournamentExtras[t.id]?.galleryUrls ?? [],
      }));
    },

    async upsert(input) {
      await delay(50);
      const { store, actor } = getStoreAndRequire("canManageTournaments");
      const idx = input.id ? store.tournaments.findIndex((t) => t.id === input.id) : -1;
      const trnId = idx >= 0 ? store.tournaments[idx].id : `trn-${Date.now()}`;
      const tournament = {
        id: trnId,
        title: input.title.trim(),
        city: input.city.trim(),
        venue: input.venue.trim(),
        startDate: input.startDate,
        categories: input.categories,
        entryFeePaise: input.entryFeePaise,
        capacity: input.capacity,
        registrationsCount: idx >= 0 ? store.tournaments[idx].registrationsCount : 0,
        status: input.status,
      };
      if (idx >= 0) store.tournaments[idx] = tournament;
      else store.tournaments.unshift(tournament);
      store.tournamentExtras[trnId] = {
        rules: input.rules,
        draws: store.tournamentExtras[trnId]?.draws ?? [],
        galleryUrls: store.tournamentExtras[trnId]?.galleryUrls ?? [],
      };
      appendAudit(store, actor, {
        action: idx >= 0 ? "tournament.updated" : "tournament.created",
        entityType: "Tournament",
        entityId: tournament.title,
      });
      return {
        tournament,
        ...store.tournamentExtras[trnId],
      };
    },

    async listRegistrations(tournamentId) {
      await delay(30);
      return getMockStore().registrations.filter(
        (r) => r.tournamentId === tournamentId
      );
    },

    async toggleRegistrationPayment(registrationId) {
      await delay(30);
      const { store } = getStoreAndRequire("canManageTournaments");
      const reg = store.registrations.find((r) => r.id === registrationId);
      if (!reg) throw new Error("Registration not found.");
      reg.paymentStatus = reg.paymentStatus === "paid" ? "pending" : "paid";
      return { ...reg };
    },

    async saveDrawsAndGallery(tournamentId, draws, galleryUrls) {
      await delay(40);
      const { store } = getStoreAndRequire("canManageTournaments");
      const tournament = store.tournaments.find((t) => t.id === tournamentId);
      if (!tournament) throw new Error("Tournament not found.");
      store.tournamentExtras[tournamentId] = {
        rules: store.tournamentExtras[tournamentId]?.rules ?? "",
        draws,
        galleryUrls,
      };
      return { tournament, ...store.tournamentExtras[tournamentId] };
    },
  },

  content: {
    async get() {
      await delay(30);
      return getMockStore().content;
    },

    async saveBanners(banners) {
      await delay(40);
      const { store, actor } = getStoreAndRequire("canManageContent");
      store.content.banners = banners;
      appendAudit(store, actor, {
        action: "content.banners_saved",
        entityType: "Content",
        entityId: `${banners.length} banners`,
      });
      return { ...store.content };
    },

    async saveRails(rails) {
      await delay(40);
      const { store, actor } = getStoreAndRequire("canManageContent");
      store.content.rails = rails;
      appendAudit(store, actor, {
        action: "content.rails_saved",
        entityType: "Content",
        entityId: `${rails.length} rails`,
      });
      return { ...store.content };
    },
  },

  reports: {
    async getSummary(fromDate, toDate) {
      await delay(60);
      const { store, actor } = getStoreAndRequire("canViewReports");
      const canSeeCost = ROLE_PERMISSIONS[actor.role].canViewCostAndProfit;

      const filteredOrders = store.orders.filter((o) => {
        const day = o.createdAt.slice(0, 10);
        if (fromDate && day < fromDate) return false;
        if (toDate && day > toDate) return false;
        return o.status !== "cancelled" && o.paymentStatus !== "failed";
      });

      const grossRevenuePaise = filteredOrders.reduce((s, o) => s + o.totalPaise, 0);
      const netRevenuePaise = filteredOrders.reduce((s, o) => s + o.subtotalPaise, 0);
      const ordersCount = filteredOrders.length;
      const avgOrderValuePaise = ordersCount > 0 ? Math.round(grossRevenuePaise / ordersCount) : 0;

      const dayMap = new Map<string, { revenuePaise: number; orders: number }>();
      const catMap = new Map<string, { revenuePaise: number; units: number }>();
      const brandMap = new Map<string, { revenuePaise: number; units: number }>();
      const methodMap = new Map<string, { revenuePaise: number; orders: number }>();
      const itemSalesMap = new Map<string, { name: string; units: number; revenuePaise: number; costPaise: number }>();

      const prodMap = new Map(store.products.map((p) => [p.id, p]));
      let totalEstimatedCost = 0;

      for (const o of filteredOrders) {
        const dKey = format(new Date(o.createdAt), "dd MMM");
        const dm = dayMap.get(dKey) ?? { revenuePaise: 0, orders: 0 };
        dm.revenuePaise += o.totalPaise;
        dm.orders += 1;
        dayMap.set(dKey, dm);

        const mm = methodMap.get(o.paymentMethod) ?? { revenuePaise: 0, orders: 0 };
        mm.revenuePaise += o.totalPaise;
        mm.orders += 1;
        methodMap.set(o.paymentMethod, mm);

        for (const item of o.items) {
          const prod = prodMap.get(item.productId);
          const cat = prod?.category ?? "accessories";
          const brand = prod?.brand ?? "Yonex";
          const variant = prod?.variants.find((v) => v.id === item.variantId);
          const unitCost = variant?.costPricePaise ?? Math.round(item.unitPricePaise * 0.65);
          totalEstimatedCost += unitCost * item.quantity;

          const cm = catMap.get(cat) ?? { revenuePaise: 0, units: 0 };
          cm.revenuePaise += item.totalPaise;
          cm.units += item.quantity;
          catMap.set(cat, cm);

          const bm = brandMap.get(brand) ?? { revenuePaise: 0, units: 0 };
          bm.revenuePaise += item.totalPaise;
          bm.units += item.quantity;
          brandMap.set(brand, bm);

          const im = itemSalesMap.get(item.productId) ?? {
            name: item.productName,
            units: 0,
            revenuePaise: 0,
            costPaise: 0,
          };
          im.units += item.quantity;
          im.revenuePaise += item.totalPaise;
          im.costPaise += unitCost * item.quantity;
          itemSalesMap.set(item.productId, im);
        }
      }

      let stockRetail = 0;
      let stockCost = 0;
      for (const p of store.products) {
        for (const v of p.variants) {
          stockRetail += v.stockQty * v.pricePaise;
          stockCost += v.stockQty * v.costPricePaise;
        }
      }

      const hsnGroups = new Map<
        string,
        {
          gstRatePercent: number;
          b2bCount: number;
          b2cCount: number;
          taxablePaise: number;
          cgstPaise: number;
          sgstPaise: number;
          igstPaise: number;
          creditNotesPaise: number;
        }
      >();
      for (const inv of store.invoices) {
        const gKey = "9506-12";
        const prev = hsnGroups.get(gKey) ?? {
          gstRatePercent: 12,
          b2bCount: 0,
          b2cCount: 0,
          taxablePaise: 0,
          cgstPaise: 0,
          sgstPaise: 0,
          igstPaise: 0,
          creditNotesPaise: 0,
        };
        if (inv.customerGstin) prev.b2bCount++;
        else prev.b2cCount++;
        prev.taxablePaise += inv.taxablePaise;
        prev.cgstPaise += inv.cgstPaise;
        prev.sgstPaise += inv.sgstPaise;
        prev.igstPaise += inv.igstPaise;
        hsnGroups.set(gKey, prev);
      }
      const totalCn = store.creditNotes.reduce((s, c) => s + c.amountPaise, 0);
      const firstHsn = hsnGroups.get("9506-12");
      if (firstHsn) firstHsn.creditNotesPaise = totalCn;

      const summary: ReportsSummary = {
        fromDate,
        toDate,
        grossRevenuePaise,
        netRevenuePaise,
        ordersCount,
        avgOrderValuePaise,
        estimatedProfitPaise: canSeeCost
          ? Math.max(0, netRevenuePaise - totalEstimatedCost)
          : null,
        stockValuationRetailPaise: stockRetail,
        stockValuationCostPaise: canSeeCost ? stockCost : null,
        salesByDay: Array.from(dayMap.entries()).map(([date, v]) => ({ date, ...v })).slice(-14),
        salesByCategory: Array.from(catMap.entries()).map(([category, v]) => ({ category, ...v })),
        salesByBrand: Array.from(brandMap.entries()).map(([brand, v]) => ({ brand, ...v })),
        salesByPaymentMethod: Array.from(methodMap.entries()).map(([method, v]) => ({ method, ...v })),
        gstSummaryByHsn: Array.from(hsnGroups.entries()).map(([k, v]) => ({
          hsnCode: k.split("-")[0],
          ...v,
        })),
        deadStockProducts: store.products
          .filter((p) => !itemSalesMap.has(p.id) && p.totalStock > 0)
          .slice(0, 10)
          .map((p) => ({
            productId: p.id,
            name: p.name,
            brand: p.brand,
            stockTotal: p.totalStock,
            retailValuePaise: p.variants.reduce((s, v) => s + v.stockQty * v.pricePaise, 0),
          })),
        profitabilityByItem: Array.from(itemSalesMap.entries())
          .map(([productId, v]) => {
            const profit = v.revenuePaise - v.costPaise;
            return {
              productId,
              name: v.name,
              unitsSold: v.units,
              revenuePaise: v.revenuePaise,
              costPaise: canSeeCost ? v.costPaise : null,
              profitPaise: canSeeCost ? profit : null,
              marginPercent: canSeeCost && v.revenuePaise > 0
                ? Math.round((profit / v.revenuePaise) * 100)
                : null,
            };
          })
          .sort((a, b) => b.revenuePaise - a.revenuePaise)
          .slice(0, 12),
        settlementReconciliation: [
          {
            date: "11 Dec 2026",
            gatewayPaidPaise: 8316000,
            settledPaise: 8149680,
            gatewayFeePaise: 166320,
            variancePaise: 0,
            status: "matched",
          },
          {
            date: "10 Dec 2026",
            gatewayPaidPaise: 9920000,
            settledPaise: 9721600,
            gatewayFeePaise: 198400,
            variancePaise: 0,
            status: "matched",
          },
          {
            date: "09 Dec 2026",
            gatewayPaidPaise: 7640000,
            settledPaise: 7452000,
            gatewayFeePaise: 152800,
            variancePaise: 35200,
            status: "variance",
          },
        ],
      };

      return summary;
    },
  },

  settings: {
    async get() {
      await delay(30);
      return getMockStore().settings;
    },

    async update(nextSettings) {
      await delay(50);
      const { store, actor } = getStoreAndRequire("canEditSettings");
      const beforeCod = store.settings.payments.codEnabled;
      store.settings = nextSettings;
      store.syncHealth.billingMode = nextSettings.integrations.billingMode;
      appendAudit(store, actor, {
        action: "settings.updated",
        entityType: "StoreSettings",
        entityId: nextSettings.gstin,
        beforeSummary: `COD=${beforeCod}`,
        afterSummary: `COD=${nextSettings.payments.codEnabled}, Billing=${nextSettings.integrations.billingMode}`,
      });
      return store.settings;
    },

    async listStaff() {
      await delay(30);
      const { store } = getStoreAndRequire("canManageStaff");
      return store.users.map((u) => ({
        id: u.id,
        name: u.name,
        email: u.email,
        phone: u.phone,
        role: u.role,
        twoFactorEnabled: u.twoFactorEnabled,
        isActive: u.isActive,
        lastLoginAt: u.lastLoginAt,
      }));
    },

    async upsertStaff(input) {
      await delay(50);
      const { store, actor } = getStoreAndRequire("canManageStaff");
      const normalizedEmail = input.email.trim().toLowerCase();
      const duplicate = store.users.some(
        (u) => u.email.toLowerCase() === normalizedEmail && u.id !== input.id
      );
      if (duplicate) {
        throw new Error("A staff account with this email already exists.");
      }

      const toPublicUser = (u: User): User => ({
        id: u.id,
        name: u.name,
        email: u.email,
        phone: u.phone,
        role: u.role,
        twoFactorEnabled: u.twoFactorEnabled,
        isActive: u.isActive,
        lastLoginAt: u.lastLoginAt,
      });

      const idx = input.id ? store.users.findIndex((u) => u.id === input.id) : -1;
      if (idx >= 0) {
        const u = store.users[idx];
        if (u.id === actor.id && (input.role !== "owner" || !input.isActive)) {
          throw new Error("Cannot demote or deactivate your own Owner account.");
        }
        const prevRole = u.role;
        u.name = input.name.trim();
        u.email = normalizedEmail;
        u.phone = input.phone.trim();
        u.role = input.role;
        u.isActive = input.isActive;
        u.twoFactorEnabled = input.role === "owner" ? true : input.twoFactorEnabled;
        appendAudit(store, actor, {
          action: "staff.updated",
          entityType: "User",
          entityId: u.email,
          beforeSummary: prevRole,
          afterSummary: `${u.role} (active=${u.isActive})`,
        });
        return toPublicUser(u);
      }

      const randBytes = new Uint8Array(12);
      if (typeof globalThis.crypto !== "undefined" && globalThis.crypto.getRandomValues) {
        globalThis.crypto.getRandomValues(randBytes);
      }
      const generatedSecret = Array.from(randBytes, (b) => b.toString(16).padStart(2, "0")).join("");

      const created: User & { password: string; failedAttempts: number; lockedUntil: number | null } = {
        id: `usr-${Date.now()}`,
        name: input.name.trim(),
        email: normalizedEmail,
        phone: input.phone.trim(),
        role: input.role,
        twoFactorEnabled: input.role === "owner" ? true : input.twoFactorEnabled,
        isActive: input.isActive,
        lastLoginAt: null,
        password: generatedSecret,
        failedAttempts: 0,
        lockedUntil: null,
      };
      store.users.push(created);
      appendAudit(store, actor, {
        action: "staff.created",
        entityType: "User",
        entityId: created.email,
        afterSummary: created.role,
      });
      return toPublicUser(created);
    },

    async testIntegration(target) {
      await delay(120);
      const { store, actor } = getStoreAndRequire("canEditSettings");
      appendAudit(store, actor, {
        action: `integration.tested_${target}`,
        entityType: "Integration",
        entityId: target,
        afterSummary: "200 OK",
      });
      if (target === "gateway") {
        return {
          ok: true,
          latencyMs: 112,
          message: `${store.settings.integrations.gatewayProvider} webhook & API handshake verified.`,
        };
      }
      if (target === "courier") {
        return {
          ok: true,
          latencyMs: 145,
          message: `${store.settings.integrations.courierProvider} serviceability API connected.`,
        };
      }
      return {
        ok: true,
        latencyMs: 84,
        message: `${store.settings.integrations.billingMode} sync connector healthy.`,
      };
    },
  },

  sync: {
    async listJobs() {
      await delay(30);
      getStoreAndRequire("canViewSyncLogs");
      return getMockStore().syncJobs;
    },

    async retryJob(jobId) {
      await delay(80);
      const { store, actor } = getStoreAndRequire("canViewSyncLogs");
      const job = store.syncJobs.find((j) => j.id === jobId);
      if (!job) throw new Error("Sync job not found.");
      job.status = "completed";
      job.attempts += 1;
      job.lastError = null;
      job.updatedAt = new Date().toISOString();
      store.syncHealth.failedJobsCount = store.syncJobs.filter((j) => j.status === "failed").length;
      store.syncHealth.queueSize = store.syncJobs.filter((j) => j.status === "queued").length;
      store.syncHealth.status = store.syncHealth.failedJobsCount > 0 ? "sync_error" : "healthy";
      store.syncHealth.lastSuccessfulSyncAt = job.updatedAt;
      appendAudit(store, actor, {
        action: "sync.job_retried",
        entityType: "SyncJob",
        entityId: job.reference,
        afterSummary: "completed",
      });
      return { ...job };
    },

    async retryAllFailed() {
      await delay(100);
      const { store, actor } = getStoreAndRequire("canViewSyncLogs");
      let retriedCount = 0;
      const now = new Date().toISOString();
      for (const job of store.syncJobs) {
        if (job.status === "failed") {
          job.status = "completed";
          job.attempts += 1;
          job.lastError = null;
          job.updatedAt = now;
          retriedCount++;
        }
      }
      store.syncHealth.failedJobsCount = 0;
      store.syncHealth.status = "healthy";
      store.syncHealth.lastSuccessfulSyncAt = now;
      if (retriedCount > 0) {
        appendAudit(store, actor, {
          action: "sync.retry_all",
          entityType: "SyncJob",
          entityId: `${retriedCount} jobs`,
        });
      }
      return { retriedCount };
    },
  },
};
