"use client";

import React, { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { ColumnDef } from "@tanstack/react-table";
import { FileMinus2, FilePlus2, Mail, Printer } from "lucide-react";
import { getAdminApiClient } from "@/lib/api/client";
import type { CreditNote, Invoice } from "@/lib/api/types";
import { formatAdminDate, formatRs } from "@/lib/format";
import { useAdminAuth } from "@/components/admin/AdminProviders";
import { AdminModal } from "@/components/admin/AdminModal";
import { AdminShell } from "@/components/admin/AdminShell";
import { DataTable, type DataTableFilterConfig } from "@/components/admin/DataTable";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const INVOICE_FILTERS: DataTableFilterConfig[] = [
  {
    key: "status",
    label: "Invoice Status",
    options: [
      { value: "all", label: "All Invoices" },
      { value: "issued", label: "Issued" },
      { value: "cancelled_by_credit_note", label: "Cancelled by Credit Note" },
    ],
  },
];

export default function AdminInvoicesPage() {
  const queryClient = useQueryClient();
  const { user, permissions } = useAdminAuth();
  const api = useMemo(() => getAdminApiClient(), []);

  const [tab, setTab] = useState<"invoices" | "creditNotes" | "debitNotes">("invoices");
  const [queryState, setQueryState] = useState<{
    page: number;
    pageSize: number;
    sort?: string;
    search?: string;
    filters?: Record<string, string | undefined>;
  }>({
    page: 1,
    pageSize: 20,
    sort: "issuedAt:desc",
    search: "",
    filters: { status: "all" },
  });

  const [notice, setNotice] = useState<string | null>(null);
  const [viewInvoice, setViewInvoice] = useState<Invoice | null>(null);
  const [noteTarget, setNoteTarget] = useState<{
    kind: "credit" | "debit";
    invoice: Invoice;
  } | null>(null);
  const [noteAmountRs, setNoteAmountRs] = useState("");
  const [noteReason, setNoteReason] = useState("");

  const { data: invData, isLoading: invLoading } = useQuery({
    queryKey: ["admin-invoices", queryState],
    queryFn: () => api.invoices.listInvoices(queryState),
    enabled: Boolean(user && permissions?.canManageInvoices && tab === "invoices"),
  });

  const { data: cnData, isLoading: cnLoading } = useQuery({
    queryKey: ["admin-credit-notes", queryState],
    queryFn: () => api.invoices.listCreditNotes(queryState),
    enabled: Boolean(user && permissions?.canManageInvoices && tab === "creditNotes"),
  });

  const { data: dnData = [] } = useQuery({
    queryKey: ["admin-debit-notes"],
    queryFn: () => api.invoices.listDebitNotes(),
    enabled: Boolean(user && permissions?.canManageInvoices && tab === "debitNotes"),
  });

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ["admin-invoices"] });
    queryClient.invalidateQueries({ queryKey: ["admin-credit-notes"] });
    queryClient.invalidateQueries({ queryKey: ["admin-debit-notes"] });
  };

  const issueNoteMutation = useMutation({
    mutationFn: async () => {
      if (!noteTarget) return;
      const paise = Math.round(Number(noteAmountRs) * 100);
      if (noteTarget.kind === "credit") {
        return api.invoices.issueCreditNote(noteTarget.invoice.id, paise, noteReason);
      }
      return api.invoices.issueDebitNote(noteTarget.invoice.id, paise, noteReason);
    },
    onSuccess: () => {
      setNoteTarget(null);
      setNoteReason("");
      setNotice("Tax adjustment note issued (read-only invoice preserved).");
      refresh();
    },
  });

  const invoiceColumns = useMemo<ColumnDef<Invoice, unknown>[]>(
    () => [
      {
        accessorKey: "invoiceNumber",
        header: "Invoice #",
        cell: ({ row }) => (
          <div>
            <div className="font-semibold tabular-nums">{row.original.invoiceNumber}</div>
            <div className="text-[11px] text-[var(--admin-muted)]">
              Order {row.original.orderNumber} · {formatAdminDate(row.original.issuedAt)}
            </div>
          </div>
        ),
      },
      {
        accessorKey: "customerName",
        header: "Customer",
        cell: ({ row }) => (
          <div>
            <div className="font-medium">{row.original.customerName}</div>
            <div className="text-[11px] font-mono text-[var(--admin-muted)]">
              {row.original.customerGstin || "B2C Unregistered"}
            </div>
          </div>
        ),
      },
      {
        id: "tax",
        header: "GST Split",
        enableSorting: false,
        cell: ({ row }) => (
          <div className="text-xs tabular-nums">
            {row.original.igstPaise > 0
              ? `IGST ${formatRs(row.original.igstPaise)}`
              : `CGST ${formatRs(row.original.cgstPaise)} + SGST ${formatRs(row.original.sgstPaise)}`}
          </div>
        ),
      },
      {
        accessorKey: "totalPaise",
        header: "Total",
        cell: ({ row }) => (
          <span className="font-semibold tabular-nums">
            {formatRs(row.original.totalPaise)}
          </span>
        ),
      },
      {
        id: "status",
        header: "Status",
        enableSorting: false,
        cell: ({ row }) => (
          <StatusBadge
            status={row.original.status === "issued" ? "paid" : "cancelled"}
            labelOverride={row.original.status === "issued" ? "Issued" : "Cancelled by CN"}
          />
        ),
      },
      {
        id: "actions",
        header: "Actions",
        enableSorting: false,
        cell: ({ row }) => (
          <div
            className="flex items-center gap-1"
            onClick={(e) => e.stopPropagation()}
          >
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => setViewInvoice(row.original)}
            >
              <Printer className="w-3.5 h-3.5" />
              A4
            </Button>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              aria-label="Issue credit note"
              onClick={() => {
                setNoteAmountRs(String(Math.round(row.original.totalPaise / 100)));
                setNoteReason("");
                setNoteTarget({ kind: "credit", invoice: row.original });
              }}
            >
              <FileMinus2 className="w-3.5 h-3.5" />
            </Button>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              aria-label="Issue debit note"
              onClick={() => {
                setNoteAmountRs("500");
                setNoteReason("");
                setNoteTarget({ kind: "debit", invoice: row.original });
              }}
            >
              <FilePlus2 className="w-3.5 h-3.5" />
            </Button>
          </div>
        ),
      },
    ],
    []
  );

  const cnColumns = useMemo<ColumnDef<CreditNote, unknown>[]>(
    () => [
      {
        accessorKey: "creditNoteNumber",
        header: "Credit Note #",
        cell: ({ row }) => (
          <span className="font-semibold tabular-nums">{row.original.creditNoteNumber}</span>
        ),
      },
      {
        accessorKey: "invoiceNumber",
        header: "Original Invoice",
      },
      {
        accessorKey: "reason",
        header: "Reason",
      },
      {
        accessorKey: "amountPaise",
        header: "Amount",
        cell: ({ row }) => (
          <span className="font-semibold tabular-nums">{formatRs(row.original.amountPaise)}</span>
        ),
      },
      {
        accessorKey: "issuedAt",
        header: "Date",
        cell: ({ row }) => formatAdminDate(row.original.issuedAt),
      },
    ],
    []
  );

  if (user && !permissions?.canManageInvoices) {
    return (
      <AdminShell title="Invoices & Credit Notes" subtitle="Access restricted for this role.">
        <div className="admin-card p-8 text-center text-sm text-[var(--admin-muted)]">
          Permission required.
        </div>
      </AdminShell>
    );
  }

  return (
    <AdminShell
      title="GST Invoices & Notes"
      subtitle="Sequential gap-free GST invoices (immutable once issued; adjustments via credit/debit notes)."
      actions={
        <div className="inline-flex rounded-xl border border-[var(--admin-border)] bg-[var(--admin-card)] p-1 gap-1">
          {(
            [
              ["invoices", "GST Invoices"],
              ["creditNotes", "Credit Notes"],
              ["debitNotes", "Debit Notes"],
            ] as const
          ).map(([k, label]) => (
            <button
              key={k}
              type="button"
              onClick={() => setTab(k)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                tab === k ? "bg-[#FFD60A] text-[#111111]" : "text-[var(--admin-muted)]"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      }
    >
      <div className="space-y-4 admin-fade-in">
        {notice && (
          <div className="rounded-xl border border-[#16A34A]/30 bg-[#16A34A]/10 text-[#16A34A] px-4 py-2.5 text-xs font-medium">
            {notice}
          </div>
        )}

        {tab === "invoices" && (
          <DataTable<Invoice>
            data={invData?.items ?? []}
            total={invData?.total ?? 0}
            columns={invoiceColumns}
            page={queryState.page}
            pageSize={queryState.pageSize}
            sort={queryState.sort}
            search={queryState.search}
            filters={queryState.filters}
            filterConfigs={INVOICE_FILTERS}
            isLoading={invLoading}
            onQueryChange={setQueryState}
            onRowClick={(inv) => setViewInvoice(inv)}
            searchPlaceholder="Search invoice #, order #, customer, or GSTIN..."
            csvFilename="feathers-gst-invoices.csv"
          />
        )}

        {tab === "creditNotes" && (
          <DataTable<CreditNote>
            data={cnData?.items ?? []}
            total={cnData?.total ?? 0}
            columns={cnColumns}
            page={queryState.page}
            pageSize={queryState.pageSize}
            sort={queryState.sort}
            search={queryState.search}
            isLoading={cnLoading}
            onQueryChange={setQueryState}
            searchPlaceholder="Search credit note #, invoice #..."
            csvFilename="feathers-credit-notes.csv"
          />
        )}

        {tab === "debitNotes" && (
          <div className="admin-card overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-[var(--admin-card-subtle)] border-b border-[var(--admin-border)]">
                <tr>
                  <th className="py-3 px-4">Debit Note #</th>
                  <th className="py-3 px-4">Invoice #</th>
                  <th className="py-3 px-4">Reason</th>
                  <th className="py-3 px-4 text-right">Amount</th>
                  <th className="py-3 px-4">Issued</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--admin-border)]">
                {dnData.map((dn) => (
                  <tr key={dn.id}>
                    <td className="py-3 px-4 font-semibold tabular-nums">{dn.debitNoteNumber}</td>
                    <td className="py-3 px-4 tabular-nums">{dn.invoiceNumber}</td>
                    <td className="py-3 px-4">{dn.reason}</td>
                    <td className="py-3 px-4 text-right font-semibold tabular-nums">
                      {formatRs(dn.amountPaise)}
                    </td>
                    <td className="py-3 px-4">{formatAdminDate(dn.issuedAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Immutable A4 Invoice Preview */}
      <AdminModal
        open={Boolean(viewInvoice)}
        onClose={() => setViewInvoice(null)}
        title={`GST Tax Invoice · ${viewInvoice?.invoiceNumber ?? ""}`}
        subtitle="Read-only statutory GST record."
        maxWidthClass="max-w-2xl"
      >
        {viewInvoice && (
          <div className="space-y-4 text-xs">
            <div className="rounded-xl border border-[var(--admin-border)] p-4 space-y-3 bg-[var(--admin-card-subtle)]">
              <div className="flex justify-between items-start">
                <div>
                  <div className="font-bold text-sm">FEATHERS BADMINTON</div>
                  <div className="text-[var(--admin-muted)]">
                    100 Feet Road, Indiranagar, Bengaluru 560038
                  </div>
                  <div className="font-mono mt-0.5">GSTIN: 29AAACF4412M1Z9</div>
                </div>
                <div className="text-right">
                  <div className="font-bold tabular-nums">{viewInvoice.invoiceNumber}</div>
                  <div>Date: {formatAdminDate(viewInvoice.issuedAt)}</div>
                  <div>Order: {viewInvoice.orderNumber}</div>
                </div>
              </div>

              <div className="border-t border-[var(--admin-border)] pt-3">
                <div className="font-semibold">Billed To: {viewInvoice.customerName}</div>
                <div className="text-[var(--admin-muted)] font-mono">
                  {viewInvoice.customerGstin || "Consumer (B2C)"}
                </div>
              </div>

              <div className="border-t border-[var(--admin-border)] pt-3 space-y-1 tabular-nums">
                <div className="flex justify-between">
                  <span>Taxable Value</span>
                  <span>{formatRs(viewInvoice.taxablePaise)}</span>
                </div>
                {viewInvoice.igstPaise > 0 ? (
                  <div className="flex justify-between">
                    <span>IGST</span>
                    <span>{formatRs(viewInvoice.igstPaise)}</span>
                  </div>
                ) : (
                  <>
                    <div className="flex justify-between">
                      <span>CGST</span>
                      <span>{formatRs(viewInvoice.cgstPaise)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>SGST</span>
                      <span>{formatRs(viewInvoice.sgstPaise)}</span>
                    </div>
                  </>
                )}
                <div className="flex justify-between font-bold text-sm pt-2 border-t border-[var(--admin-border)]">
                  <span>Grand Total</span>
                  <span>{formatRs(viewInvoice.totalPaise)}</span>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={async () => {
                  const url = await api.invoices.getSignedPdfUrl(viewInvoice.id);
                  window.open(url, "_blank", "noopener,noreferrer");
                }}
              >
                Open Signed PDF
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={async () => {
                  const res = await api.invoices.resendEmail(viewInvoice.id);
                  setNotice(res.message);
                }}
              >
                <Mail className="w-3.5 h-3.5" />
                Resend Email
              </Button>
              <Button
                type="button"
                variant="accent"
                onClick={() => window.print()}
              >
                <Printer className="w-3.5 h-3.5" />
                Print A4 Invoice
              </Button>
            </div>
          </div>
        )}
      </AdminModal>

      {/* Credit / Debit Note Modal */}
      <AdminModal
        open={Boolean(noteTarget)}
        onClose={() => setNoteTarget(null)}
        title={
          noteTarget?.kind === "credit"
            ? `Issue Credit Note · ${noteTarget.invoice.invoiceNumber}`
            : `Issue Debit Note · ${noteTarget?.invoice.invoiceNumber ?? ""}`
        }
      >
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            issueNoteMutation.mutate();
          }}
        >
          <div>
            <label className="block text-xs font-semibold mb-1.5">Amount (Rs)</label>
            <Input
              type="number"
              min={1}
              required
              value={noteAmountRs}
              onChange={(e) => setNoteAmountRs(e.target.value)}
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1.5">Required Reason</label>
            <Input
              required
              placeholder="Return refund / extra stringing charge..."
              value={noteReason}
              onChange={(e) => setNoteReason(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setNoteTarget(null)}>
              Cancel
            </Button>
            <Button type="submit" variant="accent">
              Issue Note
            </Button>
          </div>
        </form>
      </AdminModal>
    </AdminShell>
  );
}
