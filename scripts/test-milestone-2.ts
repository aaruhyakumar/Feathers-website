import test from "node:test";
import assert from "node:assert/strict";
import { resetMockStore } from "../src/lib/api/mock/seed";
import { mockAdminApi } from "../src/lib/api/mock/provider";

test("dashboard: returns KPI stats, Day/Week/Month chart series, and attention items", async () => {
  resetMockStore();
  await mockAdminApi.auth.login({
    email: "owner@feathersbadminton.in",
    password: "FeathersOwner!2026",
    totpCode: "123456",
  });

  const day = await mockAdminApi.dashboard.getSummary("day");
  assert.ok(day.todayOrders.value > 0);
  assert.ok(day.todayRevenue.value > 0);
  assert.ok(day.ordersToShip.value > 0);
  assert.ok(day.lowStockItems.value >= 0);
  assert.equal(day.chartSeries.length, 6);
  assert.equal(day.recentOrders.length, 10);
  assert.equal(day.attentionItems.length, 5);
  assert.ok(day.attentionItems.every((a) => a.href.startsWith("/admin/")));
  assert.ok(day.topSellersWeek.length > 0 && day.topSellersWeek.length <= 5);
  assert.ok(day.todaysShipments.length > 0 && day.todaysShipments.length <= 5);
  assert.ok(day.upcomingTournament !== null);
  assert.equal(day.upcomingTournament.status, "open");

  const week = await mockAdminApi.dashboard.getSummary("week");
  assert.equal(week.chartSeries.length, 7);
  assert.equal(week.chartSeries[6]?.label, "Today");

  const month = await mockAdminApi.dashboard.getSummary("month");
  assert.equal(month.chartSeries.length, 30);
  assert.equal(month.chartSeries[29]?.label, "Today");
});

test("dashboard: recentOrders are sorted newest-first and valid for order lookup", async () => {
  resetMockStore();
  await mockAdminApi.auth.login({
    email: "owner@feathersbadminton.in",
    password: "FeathersOwner!2026",
    totpCode: "123456",
  });
  const summary = await mockAdminApi.dashboard.getSummary("week");
  for (let i = 1; i < summary.recentOrders.length; i++) {
    assert.ok(
      summary.recentOrders[i - 1].createdAt >=
        summary.recentOrders[i].createdAt
    );
  }
  const first = summary.recentOrders[0];
  const fetched = await mockAdminApi.orders.getById(first.id);
  assert.equal(fetched?.id, first.id);
  assert.equal(fetched?.orderNumber, first.orderNumber);
});
