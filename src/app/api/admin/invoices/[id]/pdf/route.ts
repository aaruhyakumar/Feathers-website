import { NextResponse, type NextRequest } from "next/server";
import { getMockStore } from "@/lib/api/mock/seed";
import { formatAdminDate, formatRs } from "@/lib/format";
import { escapeHtml } from "@/lib/security/sanitize";
import { verifyInvoicePdfSignature } from "@/lib/server/admin-gateway";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const exp = request.nextUrl.searchParams.get("exp");
  const sig = request.nextUrl.searchParams.get("sig");

  if (!verifyInvoicePdfSignature(id, exp, sig)) {
    return NextResponse.json(
      { error: "Invalid or expired signed invoice link." },
      { status: 403 }
    );
  }

  const store = getMockStore();
  const inv = store.invoices.find((i) => i.id === id);
  if (!inv) {
    return NextResponse.json({ error: "Invoice not found" }, { status: 404 });
  }

  const html = `<!doctype html>
<html>
<head><meta charset="utf-8"><title>${escapeHtml(inv.invoiceNumber)}</title></head>
<body style="font-family:Inter,sans-serif;max-width:720px;margin:32px auto;padding:24px;border:1px solid #111;">
  <h1>TAX INVOICE · ${escapeHtml(inv.invoiceNumber)}</h1>
  <p>Feathers Badminton · GSTIN 29AAACF4412M1Z9 · Bengaluru, Karnataka</p>
  <hr />
  <p><strong>Customer:</strong> ${escapeHtml(inv.customerName)} (${escapeHtml(inv.customerGstin || "Consumer")})</p>
  <p><strong>Order:</strong> ${escapeHtml(inv.orderNumber)} · <strong>Issued:</strong> ${escapeHtml(formatAdminDate(inv.issuedAt))}</p>
  <p><strong>Taxable:</strong> ${escapeHtml(formatRs(inv.taxablePaise))} | <strong>CGST:</strong> ${escapeHtml(formatRs(inv.cgstPaise))} | <strong>SGST:</strong> ${escapeHtml(formatRs(inv.sgstPaise))} | <strong>IGST:</strong> ${escapeHtml(formatRs(inv.igstPaise))}</p>
  <h2>Grand Total: ${escapeHtml(formatRs(inv.totalPaise))}</h2>
</body>
</html>`;

  return new NextResponse(html, {
    status: 200,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "private, no-store",
      "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
