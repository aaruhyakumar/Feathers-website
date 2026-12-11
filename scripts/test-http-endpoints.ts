import test from "node:test";
import assert from "node:assert/strict";

const BASE = process.env.TEST_BASE_URL || "http://localhost:3000";

function extractCookie(res: Response): string {
  const raw = res.headers.get("set-cookie") || "";
  return raw.split(";")[0] || "";
}

test("http backend: unauthenticated, CSRF, Owner 2FA, Staff RBAC, and signed invoice URL", async () => {
  // 1. Unauthenticated access blocked with 401
  const unauth = await fetch(`${BASE}/api/admin/orders`);
  assert.equal(unauth.status, 401);

  // 2. CSRF rejection on mismatched Origin
  const csrfRes = await fetch(`${BASE}/api/auth/login`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Origin: "https://attacker.example",
    },
    body: JSON.stringify({
      email: "staff@feathersbadminton.in",
      password: "FeathersStaff!2026",
    }),
  });
  assert.equal(csrfRes.status, 403);

  // 3. Owner login requires 2FA first
  const no2fa = await fetch(`${BASE}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      email: "owner@feathersbadminton.in",
      password: "FeathersOwner!2026",
    }),
  });
  assert.equal(no2fa.status, 403);
  const no2faJson = (await no2fa.json()) as { requiresTwoFactor?: boolean };
  assert.equal(no2faJson.requiresTwoFactor, true);

  // 4. Owner login succeeds with TOTP and sets HttpOnly cookie
  const ownerLogin = await fetch(`${BASE}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      email: "owner@feathersbadminton.in",
      password: "FeathersOwner!2026",
      totpCode: "123456",
    }),
  });
  assert.equal(ownerLogin.status, 200);
  const ownerCookie = extractCookie(ownerLogin);
  assert.ok(ownerCookie.startsWith("feathers_session="));

  // 5. Authenticated /api/admin/dashboard returns real summary
  const dashRes = await fetch(`${BASE}/api/admin/dashboard?range=week`, {
    headers: { Cookie: ownerCookie },
  });
  assert.equal(dashRes.status, 200);
  const dashJson = (await dashRes.json()) as {
    todayOrders: { value: number };
    recentOrders: Array<{ id: string }>;
  };
  assert.ok(dashJson.todayOrders.value > 0);
  assert.equal(dashJson.recentOrders.length, 10);

  // 6. Signed Invoice PDF URL works cleanly & rejects tampered sig
  const invRes = await fetch(`${BASE}/api/admin/billing?kind=invoices&page=1&pageSize=1`, {
    headers: { Cookie: ownerCookie },
  });
  assert.equal(invRes.status, 200);
  const invList = (await invRes.json()) as { items: Array<{ id: string }> };
  const firstInvId = invList.items[0]?.id;
  assert.ok(firstInvId);

  const signRes = await fetch(
    `${BASE}/api/admin/billing?signPdf=${encodeURIComponent(firstInvId)}`,
    { headers: { Cookie: ownerCookie } }
  );
  const { url: signedPath } = (await signRes.json()) as { url: string };
  assert.ok(signedPath.includes("sig="));

  const pdfOk = await fetch(`${BASE}${signedPath}`);
  assert.equal(pdfOk.status, 200);

  const tampered = await fetch(`${BASE}${signedPath}tamper`);
  assert.equal(tampered.status, 403);

  // 7. Staff login -> blocked on Settings (403), Reports (403), Bulk Price (403)
  const staffLogin = await fetch(`${BASE}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      email: "staff@feathersbadminton.in",
      password: "FeathersStaff!2026",
    }),
  });
  assert.equal(staffLogin.status, 200);
  const staffCookie = extractCookie(staffLogin);

  const staffSettings = await fetch(`${BASE}/api/admin/settings`, {
    headers: { Cookie: staffCookie },
  });
  assert.equal(staffSettings.status, 403);

  const staffReports = await fetch(`${BASE}/api/admin/reports`, {
    headers: { Cookie: staffCookie },
  });
  assert.equal(staffReports.status, 403);

  const staffPriceBulk = await fetch(`${BASE}/api/admin/products/bulk`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", Cookie: staffCookie },
    body: JSON.stringify({
      productIds: ["prod-1"],
      action: "price_percent",
      value: 5,
      reason: "Unauthorized price test",
    }),
  });
  assert.equal(staffPriceBulk.status, 403);

  // 8. Staff inventory costPricePaise is redacted (0)
  const staffInvRes = await fetch(`${BASE}/api/admin/inventory?page=1&pageSize=5`, {
    headers: { Cookie: staffCookie },
  });
  assert.equal(staffInvRes.status, 200);
  const staffInvJson = (await staffInvRes.json()) as {
    items: Array<{ variant: { costPricePaise: number } }>;
  };
  assert.ok(staffInvJson.items.every((i) => i.variant.costPricePaise === 0));

  // 9. Invoice PDF sets CSP & nosniff headers
  assert.ok(pdfOk.headers.get("content-security-policy")?.includes("default-src 'none'"));
  assert.equal(pdfOk.headers.get("x-content-type-options"), "nosniff");

  // 10. Viewer role blocked from /api/admin/products, /api/admin/search, /api/admin/shell-status
  const viewerLogin = await fetch(`${BASE}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      email: "viewer@feathersbadminton.in",
      password: "FeathersViewer!2026",
    }),
  });
  assert.equal(viewerLogin.status, 200);
  const viewerCookie = extractCookie(viewerLogin);

  const viewerProds = await fetch(`${BASE}/api/admin/products`, {
    headers: { Cookie: viewerCookie },
  });
  assert.equal(viewerProds.status, 403);

  const viewerSearch = await fetch(`${BASE}/api/admin/search?q=yonex`, {
    headers: { Cookie: viewerCookie },
  });
  assert.equal(viewerSearch.status, 403);

  const viewerShell = await fetch(`${BASE}/api/admin/shell-status`, {
    headers: { Cookie: viewerCookie },
  });
  assert.equal(viewerShell.status, 403);

  // 11. Logout revokes JWT jti immediately
  const logoutRes = await fetch(`${BASE}/api/auth/logout`, {
    method: "POST",
    headers: { Cookie: ownerCookie },
  });
  assert.equal(logoutRes.status, 200);
  const afterLogout = await fetch(`${BASE}/api/admin/orders`, {
    headers: { Cookie: ownerCookie },
  });
  assert.equal(afterLogout.status, 401);

  // 12. Health check returns minimal payload without sensitive metadata
  const healthRes = await fetch(`${BASE}/api/health`);
  const healthJson = (await healthRes.json()) as Record<string, unknown>;
  assert.equal("driver" in healthJson, false);
  assert.equal("productCount" in healthJson, false);

  // 13. Production webhook rejects sandbox header bypass
  if (process.env.NODE_ENV === "production" || process.env.EXPECT_PROD_WEBHOOK_STRICT === "1") {
    const sandboxHook = await fetch(`${BASE}/api/webhooks/payments`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-feathers-sandbox": "1",
      },
      body: JSON.stringify({
        event: "payment.captured",
        orderNumber: "FB-2026-1001",
        paymentId: "pay_bypass_123",
      }),
    });
    assert.equal(sandboxHook.status, 401);
  }
});
