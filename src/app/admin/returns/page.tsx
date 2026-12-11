"use client";

import React, { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { ColumnDef } from "@tanstack/react-table";
import { getAdminApiClient } from "@/lib/api/client";
import type { ReturnRecord } from "@/lib/api/types";
import { formatAdminDate, formatRs } from "@/lib/format";
import { useAdminAuth } from "@/components/admin/AdminProviders";
import { AdminShell } from "@/components/admin/AdminShell";
import { DataTable, type DataTableFilterConfig } from "@/components/admin/DataTable";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { Button } from "@/components/ui/button";

const RETURN_FILTERS: DataTableFilterConfig[] = [
  {
    key: "status",
    label: "Return Stage",
    options: [
      { value: "all", label: "All Stages" },
      { value: "requested", label: "Requested" },
      { value: "approved", label: "Approved" },
      { value: "received", label: "Received" },
      { value: "refunded", label: "Refunded" },
    ],
  },
];

export default function AdminReturnsPage() {
  const queryClient = useQueryClient();
  const { user, permissions } = useAdminAuth();
  const api = useMemo(() => getAdminApiClient(), []);

  const [queryState, setQueryState] = useState<{
    page: number;
    pageSize: number;
    sort?: string;
    search?: string;
    filters?: Record<string, string | undefined>;
  }>({ page: 1, pageSize: 20, sort: "createdAt:desc", search: "", filters: { status: "all" } });
  const [restockToggle, setRestockToggle] = useState(true);
  const [notice, setNotice] = useState<string | null>(null);

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["admin-returns", queryState],
    queryFn: () => api.returns.list(queryState),
    enabled: Boolean(user && permissions?.canManageOrders),
  });

  const advanceMutation = useMutation({
    mutationFn: ({
      id,
      nextStatus,
    }: {
      id: string;
      nextStatus: "approved" | "received" | "refunded";
    }) => api.returns.advanceStatus(id, nextStatus, restockToggle),
    onSuccess: (ret) => {
      setNotice(`Return ${ret.orderNumber} updated to "${ret.status}".`);
      queryClient.invalidateQueries({ queryKey: ["admin-returns"] });
      queryClient.invalidateQueries({ queryKey: ["admin-inventory"] });
      queryClient.invalidateQueries({ queryKey: ["admin-dashboard"] });
    },
  });

  const columns = useMemo<ColumnDef<ReturnRecord, unknown>[]>(
    () => [
      {
        accessorKey: "orderNumber",
        header: "Order #",
        cell: ({ row }) => (
          <div>
            <div className="font-semibold tabular-nums">{row.original.orderNumber}</div>
            <div className="text-[11px] text-[var(--admin-muted)]">
              {formatAdminDate(row.original.createdAt)}
            </div>
          </div>
        ),
      },
      { accessorKey: "customerName", header: "Customer" },
      { accessorKey: "reason", header: "Reason" },
      {
        accessorKey: "refundAmountPaise",
        header: "Refund Value",
        cell: ({ row }) => (
          <span className="font-semibold tabular-nums">
            {formatRs(row.original.refundAmountPaise)}
          </span>
        ),
      },
      {
        id: "status",
        header: "Stage",
        enableSorting: false,
        cell: ({ row }) => <StatusBadge status={row.original.status} />,
      },
      {
        id: "action",
        header: "Workflow",
        enableSorting: false,
        cell: ({ row }) => {
          const r = row.original;
          if (r.status === "requested") {
            return (
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => advanceMutation.mutate({ id: r.id, nextStatus: "approved" })}
              >
                Approve Pickup
              </Button>
            );
          }
          if (r.status === "approved") {
            return (
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => advanceMutation.mutate({ id: r.id, nextStatus: "received" })}
              >
                Mark Received
              </Button>
            );
          }
          if (r.status === "received") {
            return (
              <Button
                type="button"
                size="sm"
                variant="accent"
                onClick={() => advanceMutation.mutate({ id: r.id, nextStatus: "refunded" })}
              >
                Issue Refund
              </Button>
            );
          }
          return <span className="text-xs text-[var(--admin-muted)]">Settled</span>;
        },
      },
    ],
    [advanceMutation]
  );

  if (user && !permissions?.canManageOrders) {
    return (
      <AdminShell title="Returns" subtitle="Access restricted for this role.">
        <div className="admin-card p-8 text-center text-sm text-[var(--admin-muted)]">
          Permission required.
        </div>
      </AdminShell>
    );
  }

  return (
    <AdminShell
      title="Returns Queue"
      subtitle="Manage return requests from pickup approval through inspection, refund, and restocking."
      actions={
        <label className="inline-flex items-center gap-2 text-xs font-medium bg-[var(--admin-card)] border border-[var(--admin-border)] px-3 py-2 rounded-xl cursor-pointer">
          <input
            type="checkbox"
            checked={restockToggle}
            onChange={(e) => setRestockToggle(e.target.checked)}
            className="accent-[#111111]"
          />
          Restock items automatically upon refund
        </label>
      }
    >
      <div className="space-y-4 admin-fade-in">
        {notice && (
          <div className="rounded-xl border border-[#16A34A]/30 bg-[#16A34A]/10 text-[#16A34A] px-4 py-2.5 text-xs font-medium">
            {notice}
          </div>
        )}

        <DataTable<ReturnRecord>
          data={data?.items ?? []}
          total={data?.total ?? 0}
          columns={columns}
          page={queryState.page}
          pageSize={queryState.pageSize}
          sort={queryState.sort}
          search={queryState.search}
          filters={queryState.filters}
          filterConfigs={RETURN_FILTERS}
          isLoading={isLoading}
          error={error ? (error as Error).message : null}
          onRetry={() => refetch()}
          onQueryChange={setQueryState}
          searchPlaceholder="Search order #, customer, or return reason..."
          csvFilename="feathers-returns.csv"
        />
      </div>
    </AdminShell>
  );
}
