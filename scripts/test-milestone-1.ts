import test from "node:test";
import assert from "node:assert/strict";
import {
  ADMIN_COLORS,
  ADMIN_SESSION_CONFIG,
  ADMIN_STATUS_CONFIG,
  ORDER_STATUS_FLOW,
  ROLE_PERMISSIONS,
} from "../src/config/admin";
import {
  formatAdminDate,
  formatIndianPhone,
  formatRs,
  formatRsWhole,
} from "../src/lib/format";
import { getMockStore, resetMockStore } from "../src/lib/api/mock/seed";
import { mockAdminApi } from "../src/lib/api/mock/provider";

test("formatting: Indian rupees, dates, and phones", () => {
  assert.equal(formatRs(12345600), "Rs 1,23,456.00");
  assert.equal(formatRs(0), "Rs 0.00");
  assert.equal(formatRsWhole(12345600), "Rs 1,23,456");
  assert.equal(formatAdminDate("2026-01-14T10:00:00.000Z"), "14 Jan 2026");
  assert.equal(formatIndianPhone("9845022110"), "+91 98450 22110");
  assert.equal(formatIndianPhone("+919845022110"), "+91 98450 22110");
});

test("config: design tokens and semantic statuses", () => {
  assert.equal(ADMIN_COLORS.sidebar, "#111111");
  assert.equal(ADMIN_COLORS.page, "#F4F5F7");
  assert.equal(ADMIN_COLORS.accentYellow, "#FFD60A");
  assert.equal(ADMIN_COLORS.accentTextOnYellow, "#111111");
  for (const status of Object.values(ADMIN_STATUS_CONFIG)) {
    assert.ok(status.label.length > 0);
    assert.ok(status.icon.length > 0);
  }
});

test("config: ORDER_STATUS_FLOW enforces valid order lifecycle transitions", () => {
  assert.deepEqual(ORDER_STATUS_FLOW.placed, ["paid", "cancelled"]);
  assert.ok(ORDER_STATUS_FLOW.paid.includes("packed"));
  assert.ok(!ORDER_STATUS_FLOW.placed.includes("delivered"));
  assert.deepEqual(ORDER_STATUS_FLOW.cancelled, []);
  assert.deepEqual(ORDER_STATUS_FLOW.returned, []);
});

test("config: ROLE_PERMISSIONS enforces Owner, Manager, Staff, Viewer boundaries", () => {
  assert.equal(ROLE_PERMISSIONS.owner.requires2fa, true);
  assert.equal(ROLE_PERMISSIONS.owner.canManageStaff, true);
  assert.equal(ROLE_PERMISSIONS.manager.canManageStaff, false);
  assert.equal(ROLE_PERMISSIONS.manager.canEditSettings, false);
  assert.equal(ROLE_PERMISSIONS.manager.canEditPrices, true);

  assert.equal(ROLE_PERMISSIONS.staff.canManageOrders, true);
  assert.equal(ROLE_PERMISSIONS.staff.canPackOrders, true);
  assert.equal(ROLE_PERMISSIONS.staff.canAdjustStock, true);
  assert.equal(ROLE_PERMISSIONS.staff.canEditPrices, false);
  assert.equal(ROLE_PERMISSIONS.staff.canViewCostAndProfit, false);
  assert.equal(ROLE_PERMISSIONS.staff.canManageProducts, false);
  assert.equal(ROLE_PERMISSIONS.staff.maxRefundPaise, 200000);

  assert.equal(ROLE_PERMISSIONS.viewer.canViewReports, true);
  assert.equal(ROLE_PERMISSIONS.viewer.canViewDashboard, false);
  assert.equal(ROLE_PERMISSIONS.viewer.canManageOrders, false);
});

test("seed: creates 200 products with variants, 500 orders, 80 customers, 3 tournaments", () => {
  const store = resetMockStore();
  assert.equal(store.products.length, 200);
  assert.ok(store.products.every((p) => p.variants.length >= 1));
  assert.equal(store.orders.length, 500);
  assert.equal(store.customers.length, 80);
  assert.equal(store.tournaments.length, 3);
  assert.equal(store.users.length, 4);
});

test("mock auth: enforces Owner 2FA and 5-attempt lockout", async () => {
  resetMockStore();
  // Owner missing 2FA
  await assert.rejects(
    () =>
      mockAdminApi.auth.login({
        email: "owner@feathersbadminton.in",
        password: "FeathersOwner!2026",
      }),
    (err: Error & { requiresTwoFactor?: boolean }) =>
      err.requiresTwoFactor === true
  );

  // Owner with valid 6-digit code
  const ownerSession = await mockAdminApi.auth.login({
    email: "owner@feathersbadminton.in",
    password: "FeathersOwner!2026",
    totpCode: "123456",
  });
  assert.equal(ownerSession.user.role, "owner");

  const me = await mockAdminApi.auth.me();
  assert.equal(me?.user.email, "owner@feathersbadminton.in");
  await mockAdminApi.auth.logout();
  assert.equal(await mockAdminApi.auth.me(), null);

  // 5 failed attempts lock out staff account
  for (let i = 1; i < ADMIN_SESSION_CONFIG.maxFailedAttempts; i++) {
    await assert.rejects(
      () =>
        mockAdminApi.auth.login({
          email: "staff@feathersbadminton.in",
          password: "wrong",
        }),
      /Invalid email or password/
    );
  }
  await assert.rejects(
    () =>
      mockAdminApi.auth.login({
        email: "staff@feathersbadminton.in",
        password: "wrong",
      }),
    /Account locked/
  );
  // Even with right password while locked
  await assert.rejects(
    () =>
      mockAdminApi.auth.login({
        email: "staff@feathersbadminton.in",
        password: "FeathersStaff!2026",
      }),
    /Account locked/
  );
  resetMockStore();
});

test("mock api: server-side pagination, filtering, and globalSearch work cleanly", async () => {
  getMockStore();
  await mockAdminApi.auth.login({
    email: "owner@feathersbadminton.in",
    password: "FeathersOwner!2026",
    totpCode: "123456",
  });
  const page1 = await mockAdminApi.orders.list({
    page: 1,
    pageSize: 20,
    sort: "placedAt:desc",
  });
  assert.equal(page1.items.length, 20);
  assert.equal(page1.total, 500);
  assert.equal(page1.nextCursor, 2);

  const codOnly = await mockAdminApi.orders.list({
    page: 1,
    pageSize: 50,
    filters: { paymentMethod: "cod" },
  });
  assert.ok(codOnly.items.length > 0);
  assert.ok(codOnly.items.every((o) => o.paymentMethod === "cod"));

  const prodSearch = await mockAdminApi.products.list({
    page: 1,
    pageSize: 10,
    search: "Astrox",
  });
  assert.ok(prodSearch.items.length > 0);
  assert.ok(
    prodSearch.items.every(
      (p) =>
        p.name.toLowerCase().includes("astrox") ||
        p.series.toLowerCase().includes("astrox")
    )
  );

  const firstOrderNo = page1.items[0]?.orderNumber ?? "";
  assert.ok(firstOrderNo.length > 0);
  const orderSearch = await mockAdminApi.shell.globalSearch(firstOrderNo);
  assert.ok(orderSearch.orders.some((o) => o.orderNumber === firstOrderNo));

  const brandSearch = await mockAdminApi.shell.globalSearch("Yonex");
  assert.ok(brandSearch.products.length > 0);
});
