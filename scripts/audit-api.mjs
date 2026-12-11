import { createHmac } from "node:crypto";

const BASE = process.env.TEST_BASE_URL || "http://localhost:3000";
const SECRET =
  process.env.PAYMENT_WEBHOOK_SECRET ||
  process.env.AUTH_SECRET ||
  "feathers-dev-session-secret-change-in-production-32chars";

function assert(cond, msg) {
  if (!cond) throw new Error(`ASSERTION FAILED: ${msg}`);
}

async function login(email, password) {
  const res = await fetch(`${BASE}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  const setCookie = res.headers.get("set-cookie") || "";
  const cookie = setCookie.split(";")[0];
  return { status: res.status, cookie, json: await res.json() };
}

async function run() {
  console.log("1. Checking health & unauthenticated protection...");
  const health = await fetch(`${BASE}/api/health`).then((r) => r.json());
  assert(health.ok === true, "Health endpoint failed");

  const unauthDash = await fetch(`${BASE}/api/admin/dashboard`);
  assert(unauthDash.status === 401, `Expected 401 on unauth admin, got ${unauthDash.status}`);

  console.log("2. Testing RBAC (Staff blocked from price/settings, Owner allowed)...");
  const staffAuth = await login("staff@feathersbadminton.in", "FeathersStaff!2026");
  assert(staffAuth.status === 200 && staffAuth.cookie, "Staff login failed");

  const staffSettings = await fetch(`${BASE}/api/admin/settings`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", Cookie: staffAuth.cookie },
    body: JSON.stringify({ codEnabled: false }),
  });
  assert(staffSettings.status === 403, `Staff should get 403 on settings, got ${staffSettings.status}`);

  const ownerAuth = await login("owner@feathersbadminton.in", "FeathersOwner!2026");
  assert(ownerAuth.status === 200 && ownerAuth.cookie, "Owner login failed");

  const productsRes = await fetch(`${BASE}/api/admin/products`, {
    headers: { Cookie: ownerAuth.cookie },
  }).then((r) => r.json());
  const firstProduct = productsRes.products[0];
  const firstVariant = firstProduct.variants[0];

  const staffPriceAttempt = await fetch(
    `${BASE}/api/admin/products/${firstProduct.id}`,
    {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Cookie: staffAuth.cookie },
      body: JSON.stringify({ priceInr: 999 }),
    }
  );
  assert(
    staffPriceAttempt.status === 403,
    `Staff should get 403 on price edit, got ${staffPriceAttempt.status}`
  );

  console.log("3. Testing atomic last-item concurrency race...");
  // Set test SKU to exact 2 physical / 2 online / 1 buffer = 1 available unit
  const origPhysical = firstVariant.physicalStock;
  const origOnline = firstVariant.onlineAllocation;
  const origBuffer = firstVariant.safetyBuffer;

  await fetch(`${BASE}/api/admin/products/${firstProduct.id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", Cookie: ownerAuth.cookie },
    body: JSON.stringify({
      variantUpdates: [
        {
          id: firstVariant.id,
          physicalStock: 2 + firstVariant.reservedStock,
          onlineAllocation: 2 + firstVariant.reservedStock,
          safetyBuffer: 1,
        },
      ],
    }),
  });

  const makeCheckout = (idx) =>
    fetch(`${BASE}/api/checkout`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        idempotencyKey: `race_${Date.now()}_${idx}`,
        customerName: `Buyer ${idx}`,
        customerEmail: `buyer${idx}@example.in`,
        customerPhone: "+91 98450 00001",
        paymentMethod: "upi",
        shippingAddress: {
          fullName: `Buyer ${idx}`,
          phone: "+91 98450 00001",
          line1: "100ft Road",
          city: "Bengaluru",
          state: "Karnataka",
          pincode: "560038",
        },
        items: [{ sku: firstVariant.sku, quantity: 1 }],
      }),
    });

  const [r1, r2] = await Promise.all([makeCheckout(1), makeCheckout(2)]);
  const statuses = [r1.status, r2.status].sort();
  assert(
    statuses[0] === 201 && statuses[1] === 409,
    `Expected [201, 409] for concurrent last-item buy, got [${statuses.join(", ")}]`
  );

  const winnerJson = r1.status === 201 ? await r1.json() : await r2.json();
  const winnerOrder = winnerJson.order;

  console.log("4. Testing HMAC webhook signature rejection, capture, and idempotency...");
  const badSig = await fetch(`${BASE}/api/webhooks/payments`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-feathers-signature": "invalid-signature",
    },
    body: JSON.stringify({
      event: "payment.captured",
      orderNumber: winnerOrder.orderNumber,
      paymentId: "pay_hmac_test_1",
      amountPaise: winnerOrder.totalPaise,
    }),
  });
  assert(badSig.status === 401, `Expected 401 for bad webhook sig, got ${badSig.status}`);

  const payloadStr = JSON.stringify({
    event: "payment.captured",
    orderNumber: winnerOrder.orderNumber,
    paymentId: "pay_hmac_test_1",
    amountPaise: winnerOrder.totalPaise,
  });
  const goodSig = createHmac("sha256", SECRET).update(payloadStr).digest("hex");

  const capture1 = await fetch(`${BASE}/api/webhooks/payments`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-feathers-signature": goodSig,
    },
    body: payloadStr,
  });
  assert(capture1.status === 200, `Expected 200 on signed capture, got ${capture1.status}`);

  const captureDup = await fetch(`${BASE}/api/webhooks/payments`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-feathers-signature": goodSig,
    },
    body: payloadStr,
  });
  const dupJson = await captureDup.json();
  assert(dupJson.deduplicated === true, "Duplicate webhook should be deduplicated");

  // Restore variant stock cleanly
  await fetch(`${BASE}/api/admin/products/${firstProduct.id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", Cookie: ownerAuth.cookie },
    body: JSON.stringify({
      variantUpdates: [
        {
          id: firstVariant.id,
          physicalStock: origPhysical,
          onlineAllocation: origOnline,
          safetyBuffer: origBuffer,
        },
      ],
    }),
  });

  console.log("ALL AUDIT CHECKS PASSED!");
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
