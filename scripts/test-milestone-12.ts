import test from "node:test";
import assert from "node:assert/strict";
import { assertRefundAllowed, assertValidOrderTransition } from "../src/lib/domain/orders";
import { computeInclusiveGstSplit, computeOrderAndGstTotals } from "../src/lib/domain/tax";
import {
  parseCsvText,
  SAMPLE_PRODUCT_IMPORT_CSV,
  validateMappedImportRows,
  type ImportNormalizedRow,
} from "../src/lib/domain/import-csv";
import { resetMockStore } from "../src/lib/api/mock/seed";
import { mockAdminApi } from "../src/lib/api/mock/provider";
import { hashPassword, verifyPassword } from "../src/lib/password";
import { csvCell, escapeHtml, escapeXml, isSafeUrl } from "../src/lib/security/sanitize";

test("orders: ORDER_STATUS_FLOW allows valid lifecycle & blocks invalid transitions", () => {
  assert.doesNotThrow(() => assertValidOrderTransition("placed", "paid"));
  assert.doesNotThrow(() => assertValidOrderTransition("paid", "packed"));
  assert.doesNotThrow(() => assertValidOrderTransition("packed", "shipped"));
  assert.doesNotThrow(() => assertValidOrderTransition("shipped", "delivered"));
  assert.throws(
    () => assertValidOrderTransition("placed", "delivered"),
    /Invalid status transition/
  );
  assert.throws(
    () => assertValidOrderTransition("cancelled", "paid"),
    /terminal status/
  );
});

test("permissions: Staff refund ceiling, cost redaction, and API role guards", async () => {
  assert.doesNotThrow(() => assertRefundAllowed("staff", 150000, 500000));
  assert.throws(
    () => assertRefundAllowed("staff", 250000, 500000),
    /refund limit exceeded/
  );
  assert.doesNotThrow(() => assertRefundAllowed("owner", 500000, 500000));
  assert.throws(
    () => assertRefundAllowed("viewer", 10000, 500000),
    /not permitted/
  );

  resetMockStore();
  // Sign in as Staff
  await mockAdminApi.auth.login({
    email: "staff@feathersbadminton.in",
    password: "FeathersStaff!2026",
  });

  // Cost price redacted for Staff on inventory & products blocked for Staff
  const invList = await mockAdminApi.inventory.listVariants({ page: 1, pageSize: 5 });
  assert.ok(invList.items.length > 0);
  assert.ok(invList.items.every((item) => item.variant.costPricePaise === 0));
  await assert.rejects(
    () => mockAdminApi.products.list({ page: 1, pageSize: 5 }),
    /Permission denied/
  );

  // Staff blocked from bulk price update, settings update, and staff list
  await assert.rejects(
    () =>
      mockAdminApi.products.bulkUpdate({
        productIds: [invList.items[0].productId],
        action: "price_percent",
        value: 10,
        reason: "Unauthorized test",
      }),
    /Permission denied/
  );
  await assert.rejects(() => mockAdminApi.settings.listStaff(), /Permission denied/);

  await mockAdminApi.auth.logout();
  resetMockStore();
});

test("tax: computes CGST+SGST for intra-state Karnataka and IGST for inter-state", () => {
  // Rs 1,120.00 inclusive of 12% GST => Taxable Rs 1,000.00, Tax Rs 120.00
  const intra = computeInclusiveGstSplit(112000, 1200, "Karnataka");
  assert.equal(intra.taxablePaise, 100000);
  assert.equal(intra.cgstPaise, 6000);
  assert.equal(intra.sgstPaise, 6000);
  assert.equal(intra.igstPaise, 0);

  const inter = computeInclusiveGstSplit(112000, 1200, "Maharashtra");
  assert.equal(inter.taxablePaise, 100000);
  assert.equal(inter.cgstPaise, 0);
  assert.equal(inter.sgstPaise, 0);
  assert.equal(inter.igstPaise, 12000);

  const posTotals = computeOrderAndGstTotals(
    [
      { unitPricePaise: 112000, quantity: 2, gstRateBps: 1200 },
    ],
    24000, // Rs 240 discount -> Rs 2,000 net inclusive -> taxable ~1785.71
    "Karnataka"
  );
  assert.equal(posTotals.grossPaise, 224000);
  assert.equal(posTotals.discountPaise, 24000);
  assert.equal(posTotals.netPayablePaise, 200000);
  assert.equal(posTotals.taxablePaise + posTotals.gstPaise, 200000);
  assert.equal(posTotals.cgstPaise + posTotals.sgstPaise, posTotals.gstPaise);
});

test("import validation: parses sample CSV cleanly and flags bad rows by line", () => {
  const parsedClean = parseCsvText(SAMPLE_PRODUCT_IMPORT_CSV);
  const identityMap = Object.fromEntries(
    parsedClean.headers.map((h) => [h, h])
  ) as Record<keyof ImportNormalizedRow, string>;

  const cleanResult = validateMappedImportRows(parsedClean.rows, identityMap);
  assert.equal(cleanResult.errors.length, 0);
  assert.equal(cleanResult.validRows.length, 3);

  const badCsv = [
    "productName,brand,series,category,sku,barcode,colour,sizeOrSpec,priceRs,costPriceRs,stockQty,hsnCode,gstRatePercent",
    "Yonex Astrox 99,Yonex,Astrox,racquets,FB-DUP-1,8901234567,Red,4U,-500,1000,-3,9506,15",
    "Bad Duplicate,Yonex,Astrox,racquets,FB-DUP-1,8901234568,Blue,4U,1000,2000,5,9506,12",
  ].join("\n");
  const parsedBad = parseCsvText(badCsv);
  const badResult = validateMappedImportRows(parsedBad.rows, identityMap);
  assert.equal(badResult.validRows.length, 0);
  assert.ok(badResult.errors.length >= 3);
  assert.ok(badResult.errors.some((e) => e.rowNumber === 1 && e.field === "priceRs"));
  assert.ok(badResult.errors.some((e) => e.rowNumber === 1 && e.field === "gstRatePercent"));
  assert.ok(badResult.errors.some((e) => e.rowNumber === 2 && e.field === "costPriceRs"));
});

test("security: password hashing rejects malformed key length & sanitizers neutralize injections", async () => {
  const validHash = hashPassword("StrongPass!123");
  assert.equal(verifyPassword("StrongPass!123", validHash), true);
  assert.equal(verifyPassword("WrongPass", validHash), false);
  const [salt] = validHash.split(":");
  assert.equal(verifyPassword("anything", `${salt}:`), false);
  assert.equal(verifyPassword("anything", `${salt}:abcd`), false);
  assert.equal(verifyPassword("anything", `${salt}:${"z".repeat(128)}`), false);

  assert.equal(escapeHtml('<script>alert(1)</script>'), "&lt;script&gt;alert(1)&lt;/script&gt;");
  assert.equal(escapeXml('A&B<"C">'), "A&amp;B&lt;&quot;C&quot;&gt;");
  assert.equal(csvCell("=CMD('calc')"), "'=CMD('calc')");
  assert.equal(csvCell("=1,2"), "\"'=1,2\"");
  assert.equal(csvCell("  +1+1"), "'  +1+1");
  assert.equal(csvCell("-SUM(A1)"), "'-SUM(A1)");
  assert.equal(csvCell("@SUM(A1)"), "'@SUM(A1)");
  assert.equal(csvCell("\t=1"), "'\t=1");
  assert.equal(isSafeUrl("https://feathersbadminton.in/hero/a.jpg"), true);
  assert.equal(isSafeUrl("/hero/scene-1.jpg"), true);
  assert.equal(isSafeUrl("javascript:alert(1)"), false);
  assert.equal(isSafeUrl("data:text/html,<script>"), false);
});

test("security: cumulative refunds, return state machine, credit notes, and staff secrets", async () => {
  resetMockStore();

  // Fail-open fix: no default owner when unauthenticated
  await assert.rejects(() => mockAdminApi.orders.list({ page: 1, pageSize: 5 }), /Unauthorized/);

  // Wrong 2FA rejects Owner and increments lockout
  await assert.rejects(
    () =>
      mockAdminApi.auth.login({
        email: "owner@feathersbadminton.in",
        password: "FeathersOwner!2026",
        totpCode: "000000",
      }),
    /Invalid 6-digit authenticator code/
  );

  // Staff cannot split-refund > Rs 2,000, advance return straight to refunded, or issue large credit note
  await mockAdminApi.auth.login({
    email: "staff@feathersbadminton.in",
    password: "FeathersStaff!2026",
  });
  const orders = await mockAdminApi.orders.list({ page: 1, pageSize: 30 });
  const largePaid = orders.items.find((o) => o.paymentStatus === "paid" && o.totalPaise >= 450000);
  assert.ok(largePaid);
  await mockAdminApi.orders.refund(largePaid.id, 150000, "Partial 1");
  await assert.rejects(
    () => mockAdminApi.orders.refund(largePaid.id, 100000, "Partial 2 split bypass"),
    /refund limit exceeded/
  );

  const returns = await mockAdminApi.returns.list({ page: 1, pageSize: 10 });
  const reqRet = returns.items.find((r) => r.status === "requested");
  if (reqRet) {
    await assert.rejects(
      () => mockAdminApi.returns.advanceStatus(reqRet.id, "refunded", true),
      /Invalid return transition/
    );
  }

  const invs = await mockAdminApi.invoices.listInvoices({ page: 1, pageSize: 10 });
  const bigInv = invs.items.find((i) => i.totalPaise >= 300000 && i.status === "issued");
  if (bigInv) {
    await assert.rejects(
      () => mockAdminApi.invoices.issueCreditNote(bigInv.id, 250000, "Over staff cap"),
      /refund limit exceeded/
    );
  }

  await mockAdminApi.auth.logout();

  // Owner upsertStaff must not return password/lockout metadata
  await mockAdminApi.auth.login({
    email: "owner@feathersbadminton.in",
    password: "FeathersOwner!2026",
    totpCode: "123456",
  });
  const createdStaff = await mockAdminApi.settings.upsertStaff({
    name: "New Counter Helper",
    email: "helper@feathersbadminton.in",
    phone: "+91 98000 10099",
    role: "staff",
    isActive: true,
    twoFactorEnabled: false,
  });
  assert.equal("password" in createdStaff, false);
  assert.equal("failedAttempts" in createdStaff, false);

  await mockAdminApi.auth.logout();
  resetMockStore();
});
