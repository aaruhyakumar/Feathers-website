import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { mockAdminApi } from "@/lib/api/mock/provider";
import {
  parsePaginationQuery,
  requireAdminApi,
  runWithServerActor,
  signInvoicePdfUrl,
} from "@/lib/server/admin-gateway";

export async function GET(request: NextRequest) {
  const auth = await requireAdminApi(request, "canManageInvoices");
  if ("errorResponse" in auth) return auth.errorResponse;

  const signPdf = request.nextUrl.searchParams.get("signPdf");
  if (signPdf) {
    return NextResponse.json({ url: signInvoicePdfUrl(signPdf) });
  }

  const kind = request.nextUrl.searchParams.get("kind") || "invoices";
  const query = parsePaginationQuery(request);

  const res = await runWithServerActor<unknown>(auth.user, () => {
    if (kind === "creditNotes") return mockAdminApi.invoices.listCreditNotes(query);
    if (kind === "debitNotes") return mockAdminApi.invoices.listDebitNotes();
    return mockAdminApi.invoices.listInvoices(query);
  });
  return NextResponse.json(res);
}

const BillingPostSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("creditNote"),
    invoiceId: z.string(),
    amountPaise: z.number().int().positive(),
    reason: z.string().trim().min(2),
  }),
  z.object({
    action: z.literal("debitNote"),
    invoiceId: z.string(),
    amountPaise: z.number().int().positive(),
    reason: z.string().trim().min(2),
  }),
  z.object({
    action: z.literal("resendEmail"),
    invoiceId: z.string(),
  }),
]);

export async function POST(request: NextRequest) {
  const auth = await requireAdminApi(request, "canManageInvoices");
  if ("errorResponse" in auth) return auth.errorResponse;
  const body = await request.json().catch(() => null);
  const parsed = BillingPostSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid billing request." }, { status: 400 });
  }
  try {
    const res = await runWithServerActor<unknown>(auth.user, () => {
      if (parsed.data.action === "creditNote") {
        return mockAdminApi.invoices.issueCreditNote(
          parsed.data.invoiceId,
          parsed.data.amountPaise,
          parsed.data.reason
        );
      }
      if (parsed.data.action === "debitNote") {
        return mockAdminApi.invoices.issueDebitNote(
          parsed.data.invoiceId,
          parsed.data.amountPaise,
          parsed.data.reason
        );
      }
      return mockAdminApi.invoices.resendEmail(parsed.data.invoiceId);
    });
    return NextResponse.json(res);
  } catch (err) {
    const msg = (err as Error).message;
    const status = msg.toLowerCase().includes("not found") ? 404 : msg.toLowerCase().includes("permission") || msg.toLowerCase().includes("limit") ? 403 : 400;
    return NextResponse.json({ error: msg }, { status });
  }
}
