"use client";

import React, { useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { ColumnDef } from "@tanstack/react-table";
import { FileText, PackageCheck, Printer } from "lucide-react";
import { getAdminApiClient } from "@/lib/api/client";
import type { Order } from "@/lib/api/types";
import { formatAdminDate, formatRs } from "@/lib/format";
import { escapeHtml } from "@/lib/security/sanitize";
import { useAdminAuth } from "@/components/admin/AdminProviders";
import { AdminShell } from "@/components/admin/AdminShell";
import {
  DataTable,
  type DataTableFilterConfig,
} from "@/components/admin/DataTable";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const SAVED_VIEWS = [
  { key: "all", label: "All Orders", filters: { view: undefined, paymentMethod: "all" } },
  { key: "to_pack", label: "To pack", filters: { view: "to_pack", paymentMethod: "all" } },
  { key: "awaiting_payment", label: "Awaiting payment", filters: { view: "awaiting_payment", paymentMethod: "all" } },
  { key: "needs_attention", label: "Needs attention", filters: { view: "needs_attention", paymentMethod: "all" } },
  { key: "cod", label: "COD", filters: { view: undefined, paymentMethod: "cod" } },
] as const;

const ORDER_FILTER_CONFIGS: DataTableFilterConfig[] = [
  {
    key: "status",
    label: "Order Status",
    options: [
      { value: "all", label: "All Statuses" },
      { value: "placed", label: "Placed" },
      { value: "paid", label: "Paid" },
      { value: "invoiced", label: "Invoiced" },
      { value: "packed", label: "Packed" },
      { value: "shipped", label: "Shipped" },
      { value: "delivered", label: "Delivered" },
      { value: "cancelled", label: "Cancelled" },
      { value: "returned", label: "Returned" },
    ],
  },
  {
    key: "paymentStatus",
    label: "Payment Status",
    options: [
      { value: "all", label: "All Payment Status" },
      { value: "paid", label: "Paid" },
      { value: "pending", label: "Pending" },
      { value: "failed", label: "Failed" },
      { value: "refunded", label: "Refunded" },
      { value: "partially_refunded", label: "Partially Refunded" },
    ],
  },
  {
    key: "paymentMethod",
    label: "Method",
    options: [
      { value: "all", label: "All Methods" },
      { value: "upi", label: "UPI" },
      { value: "netbanking", label: "Net Banking" },
      { value: "card", label: "Card" },
      { value: "cod", label: "COD" },
      { value: "cash", label: "Cash" },
    ],
  },
];

export default function AdminOrdersPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();
  const { user, permissions } = useAdminAuth();
  const api = useMemo(() => getAdminApiClient(), []);

  const [queryState, setQueryState] = useState<{
    page: number;
    pageSize: number;
    sort?: string;
    search?: string;
    filters?: Record<string, string | undefined>;
  }>({
    page: Number(searchParams.get("page") || 1),
    pageSize: Number(searchParams.get("pageSize") || 20),
    sort: searchParams.get("sort") || "createdAt:desc",
    search: searchParams.get("search") || "",
    filters: {
      status: searchParams.get("status") || "all",
      paymentStatus: searchParams.get("paymentStatus") || "all",
      paymentMethod: searchParams.get("paymentMethod") || "all",
      view: searchParams.get("view") || undefined,
      cityOrPin: searchParams.get("cityOrPin") || "",
      dateFrom: searchParams.get("dateFrom") || "",
      dateTo: searchParams.get("dateTo") || "",
      minAmountRs: searchParams.get("minAmountRs") || "",
    },
  });

  const [notice, setNotice] = useState<string | null>(null);

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["admin-orders", queryState],
    queryFn: () => api.orders.list(queryState),
    enabled: Boolean(user && permissions?.canManageOrders),
  });

  const bulkPackMutation = useMutation({
    mutationFn: (ids: string[]) => api.orders.bulkMarkPacked(ids),
    onSuccess: (res) => {
      setNotice(`Marked ${res.updatedCount} eligible order(s) as Packed.`);
      queryClient.invalidateQueries({ queryKey: ["admin-orders"] });
      queryClient.invalidateQueries({ queryKey: ["admin-dashboard"] });
    },
  });

  const activeViewKey = useMemo(() => {
    if (queryState.filters?.view) return queryState.filters.view;
    if (queryState.filters?.paymentMethod === "cod") return "cod";
    return "all";
  }, [queryState.filters]);

  const columns = useMemo<ColumnDef<Order, unknown>[]>(
    () => [
      {
        accessorKey: "orderNumber",
        header: "Order #",
        cell: ({ row }) => (
          <div>
            <div className="font-semibold text-[var(--admin-text)] tabular-nums">
              {row.original.orderNumber}
            </div>
            <div className="text-[11px] text-[var(--admin-muted)] uppercase">
              {row.original.channel} · {formatAdminDate(row.original.createdAt)}
            </div>
          </div>
        ),
      },
      {
        accessorKey: "customerName",
        header: "Customer",
        cell: ({ row }) => (
          <div>
            <div className="font-medium text-[var(--admin-text)]">
              {row.original.customerName}
            </div>
            <div className="text-[11px] text-[var(--admin-muted)]">
              {row.original.customerPhone} · {row.original.city} {row.original.pincode}
            </div>
          </div>
        ),
      },
      {
        id: "items",
        header: "Items",
        enableSorting: false,
        cell: ({ row }) => (
          <div className="max-w-[220px]">
            <div className="truncate text-[var(--admin-text)]">
              {row.original.items[0]?.productName ?? "Badminton gear"}
            </div>
            <div className="text-[11px] text-[var(--admin-muted)] tabular-nums">
              {row.original.itemsCount} item(s) · {row.original.paymentMethod.toUpperCase()}
            </div>
          </div>
        ),
      },
      {
        accessorKey: "totalPaise",
        header: "Amount",
        cell: ({ row }) => (
          <span className="font-semibold text-[var(--admin-text)] tabular-nums whitespace-nowrap">
            {formatRs(row.original.totalPaise)}
          </span>
        ),
      },
      {
        id: "paymentStatus",
        header: "Payment",
        enableSorting: false,
        cell: ({ row }) => <StatusBadge status={row.original.paymentStatus} />,
      },
      {
        accessorKey: "status",
        header: "Order Status",
        cell: ({ row }) => <StatusBadge status={row.original.status} />,
      },
    ],
    []
  );

  const openPrintBatch = (rows: Order[], kind: "labels" | "invoices") => {
    const win = window.open("", "_blank", "width=820,height=700");
    if (!win) {
      setNotice(`Pop-up blocked; ${rows.length} ${kind} ready.`);
      return;
    }
    win.opener = null;
    const html = rows
      .map(
        (o) => `
      <div style="border:1px solid #111;padding:16px;margin-bottom:14px;border-radius:10px;font-family:sans-serif;">
        <div style="display:flex;justify-content:space-between;font-weight:700;font-size:15px;">
          <span>${kind === "labels" ? "SHIPPING LABEL" : "GST TAX INVOICE"} · ${escapeHtml(o.orderNumber)}</span>
          <span>${escapeHtml(o.invoiceNumber ?? "Pending Invoice")}</span>
        </div>
        <p style="margin:8px 0 4px;"><strong>${escapeHtml(o.customerName)}</strong> (${escapeHtml(o.customerPhone)})</p>
        <p style="margin:0 0 8px;color:#555;">${escapeHtml(o.addressLine)}, ${escapeHtml(o.city)}, ${escapeHtml(o.state)} ${escapeHtml(o.pincode)}</p>
        <p style="margin:0;font-size:13px;">Items: ${o.items.map((i) => `${escapeHtml(i.productName)} x${escapeHtml(i.quantity)}`).join(", ")} · <strong>${escapeHtml(formatRs(o.totalPaise))}</strong> (${escapeHtml(o.paymentMethod.toUpperCase())})</p>
      </div>`
      )
      .join("");
    win.document.write(`<html><body style="padding:20px;">${html}<script>window.print();</script></body></html>`);
    win.document.close();
  };

  if (user && !permissions?.canManageOrders) {
    return (
      <AdminShell title="Orders" subtitle="Order access is not enabled for this role.">
        <div className="admin-card p-8 text-center text-sm text-[var(--admin-muted)]">
          Permission required: Orders management is restricted for Viewer accounts.
        </div>
      </AdminShell>
    );
  }

  return (
    <AdminShell
      title="Orders"
      subtitle="Search, filter, pack via barcode scan, ship, refund, and manage GST invoices."
    >
      <div className="space-y-4 admin-fade-in">
        {/* Saved View Pills */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {SAVED_VIEWS.map((sv) => {
              const active = activeViewKey === sv.key;
              return (
                <button
                  key={sv.key}
                  type="button"
                  onClick={() =>
                    setQueryState((prev) => ({
                      ...prev,
                      page: 1,
                      filters: {
                        ...prev.filters,
                        view: sv.filters.view,
                        paymentMethod: sv.filters.paymentMethod,
                      },
                    }))
                  }
                  className={`px-3.5 py-1.5 rounded-full text-xs font-semibold border transition-colors ${
                    active
                      ? "bg-[#FFD60A] text-[#111111] border-[#111111]/20"
                      : "bg-[var(--admin-card)] text-[var(--admin-muted)] border-[var(--admin-border)] hover:text-[var(--admin-text)]"
                  }`}
                >
                  {sv.label}
                </button>
              );
            })}
          </div>

          {/* Extra Range & City Filters */}
          <div className="flex flex-wrap items-center gap-2">
            <Input
              aria-label="Filter by city or PIN"
              placeholder="City or PIN..."
              value={queryState.filters?.cityOrPin ?? ""}
              onChange={(e) =>
                setQueryState((prev) => ({
                  ...prev,
                  page: 1,
                  filters: { ...prev.filters, cityOrPin: e.target.value || undefined },
                }))
              }
              className="w-36"
            />
            <Input
              type="number"
              aria-label="Minimum amount Rs"
              placeholder="Min Rs..."
              value={queryState.filters?.minAmountRs ?? ""}
              onChange={(e) =>
                setQueryState((prev) => ({
                  ...prev,
                  page: 1,
                  filters: { ...prev.filters, minAmountRs: e.target.value || undefined },
                }))
              }
              className="w-28"
            />
            <Input
              type="date"
              aria-label="From date"
              value={queryState.filters?.dateFrom ?? ""}
              onChange={(e) =>
                setQueryState((prev) => ({
                  ...prev,
                  page: 1,
                  filters: { ...prev.filters, dateFrom: e.target.value || undefined },
                }))
              }
              className="w-36"
            />
            <Input
              type="date"
              aria-label="To date"
              value={queryState.filters?.dateTo ?? ""}
              onChange={(e) =>
                setQueryState((prev) => ({
                  ...prev,
                  page: 1,
                  filters: { ...prev.filters, dateTo: e.target.value || undefined },
                }))
              }
              className="w-36"
            />
          </div>
        </div>

        {notice && (
          <div className="rounded-xl border border-[#16A34A]/30 bg-[#16A34A]/10 text-[#16A34A] px-4 py-2.5 text-xs font-medium">
            {notice}
          </div>
        )}

        <DataTable<Order>
          data={data?.items ?? []}
          total={data?.total ?? 0}
          columns={columns}
          page={queryState.page}
          pageSize={queryState.pageSize}
          sort={queryState.sort}
          search={queryState.search}
          filters={queryState.filters}
          filterConfigs={ORDER_FILTER_CONFIGS}
          isLoading={isLoading}
          error={error ? (error as Error).message : null}
          onRetry={() => refetch()}
          onQueryChange={setQueryState}
          onRowClick={(row) => router.push(`/admin/orders/${row.id}`)}
          searchPlaceholder="Search order #, name, phone, email, city..."
          csvFilename="feathers-orders-filtered.csv"
          csvMapper={(o) => ({
            orderNumber: o.orderNumber,
            date: formatAdminDate(o.createdAt),
            customer: o.customerName,
            phone: o.customerPhone,
            city: o.city,
            pincode: o.pincode,
            paymentMethod: o.paymentMethod,
            paymentStatus: o.paymentStatus,
            status: o.status,
            total: formatRs(o.totalPaise),
          })}
          bulkActions={(rows, clear) => (
            <div className="flex flex-wrap items-center gap-2">
              {permissions?.canPackOrders && (
                <Button
                  type="button"
                  variant="accent"
                  size="sm"
                  onClick={() => {
                    bulkPackMutation.mutate(rows.map((r) => r.id));
                    clear();
                  }}
                >
                  <PackageCheck className="w-3.5 h-3.5" aria-hidden="true" />
                  Mark Packed ({rows.length})
                </Button>
              )}
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => openPrintBatch(rows, "labels")}
              >
                <Printer className="w-3.5 h-3.5" aria-hidden="true" />
                Print Labels
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => openPrintBatch(rows, "invoices")}
              >
                <FileText className="w-3.5 h-3.5" aria-hidden="true" />
                Print Invoices
              </Button>
            </div>
          )}
        />
      </div>
    </AdminShell>
  );
}
