import { ROLE_PERMISSIONS, type RolePermissionSet } from "@/config/admin";
import type { PaginatedQuery, PaginatedResult, Product, User } from "../types";
import { getMockStore, type MockStore } from "./seed";

export const globalForAuth = globalThis as unknown as {
  __feathersMockSession?: { userId: string; expiresAt: string } | null;
};

export function delay(ms = 45) {
  return new Promise<void>((r) => setTimeout(r, ms));
}

export function paginateAndSort<T>(
  rows: T[],
  query: PaginatedQuery,
  getField: (item: T, field: string) => string | number
): PaginatedResult<T> {
  const sortStr = query.sort || "";
  const [sortField, sortDir] = sortStr.split(":");

  const sorted = sortField
    ? [...rows].sort((a, b) => {
        const av = getField(a, sortField);
        const bv = getField(b, sortField);
        const cmp =
          typeof av === "number" && typeof bv === "number"
            ? av - bv
            : String(av).localeCompare(String(bv));
        return sortDir === "asc" ? cmp : -cmp;
      })
    : rows;

  const total = sorted.length;
  const page = Math.max(1, query.page);
  const pageSize = Math.max(1, query.pageSize);
  const start = (page - 1) * pageSize;
  const items = sorted.slice(start, start + pageSize);
  const nextCursor = start + pageSize < total ? page + 1 : null;
  return { items, total, nextCursor };
}

export function getActiveActor(store: MockStore): User | null {
  const getter = (
    globalThis as unknown as { __feathersGetServerActor?: () => User | null }
  ).__feathersGetServerActor;
  if (typeof getter === "function") {
    const serverActor = getter();
    return serverActor && serverActor.isActive ? serverActor : null;
  }
  const session = globalForAuth.__feathersMockSession;
  if (!session) return null;
  if (new Date(session.expiresAt).getTime() <= Date.now()) {
    globalForAuth.__feathersMockSession = null;
    return null;
  }
  const found = store.users.find((u) => u.id === session.userId);
  return found && found.isActive ? found : null;
}

export function requirePermission(
  store: MockStore,
  permKey: keyof RolePermissionSet
): User {
  const actor = getActiveActor(store);
  if (!actor) {
    throw new Error("Unauthorized: please sign in.");
  }
  const perms = ROLE_PERMISSIONS[actor.role];
  if (!perms[permKey]) {
    throw new Error(
      `Permission denied: "${perms.label}" cannot perform this action (${String(permKey)}).`
    );
  }
  return actor;
}

export function appendAudit(
  store: MockStore,
  actor: User,
  params: {
    action: string;
    entityType: string;
    entityId: string;
    reason?: string | null;
    beforeSummary?: string | null;
    afterSummary?: string | null;
  }
) {
  store.auditLogs.unshift({
    id: `aud-${Date.now()}-${store.auditLogs.length + 1}`,
    actorId: actor.id,
    actorName: actor.name,
    actorRole: actor.role,
    action: params.action,
    entityType: params.entityType,
    entityId: params.entityId,
    reason: params.reason ?? null,
    beforeSummary: params.beforeSummary ?? null,
    afterSummary: params.afterSummary ?? null,
    createdAt: new Date().toISOString(),
  });
}

export function recomputeProductTotals(product: Product) {
  const totalStock = product.variants.reduce((sum, v) => sum + v.stockQty, 0);
  const maxThreshold = product.variants.reduce(
    (max, v) => Math.max(max, v.lowStockThreshold),
    4
  );
  product.totalStock = totalStock;
  product.stockHealth =
    totalStock === 0
      ? "out_of_stock"
      : totalStock <= maxThreshold * 2
      ? "low_stock"
      : "in_stock";
  if (product.variants.length > 0) {
    product.pricePaise = Math.min(...product.variants.map((v) => v.pricePaise));
  }
  product.updatedAt = new Date().toISOString();
}

export function findVariantAndProduct(store: MockStore, variantId: string) {
  for (const product of store.products) {
    const variant = product.variants.find((v) => v.id === variantId);
    if (variant) return { product, variant };
  }
  return null;
}

export function getStoreAndRequire(permKey: keyof RolePermissionSet) {
  const store = getMockStore();
  const actor = requirePermission(store, permKey);
  return { store, actor };
}
