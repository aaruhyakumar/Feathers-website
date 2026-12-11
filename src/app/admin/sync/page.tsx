"use client";

import React, { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { ColumnDef } from "@tanstack/react-table";
import { RefreshCw } from "lucide-react";
import { getAdminApiClient } from "@/lib/api/client";
import type { AuditEntry } from "@/lib/api/types";
import { formatAdminDateTime } from "@/lib/format";
import { useAdminAuth } from "@/components/admin/AdminProviders";
import { AdminShell } from "@/components/admin/AdminShell";
import { DataTable, type DataTableFilterConfig } from "@/components/admin/DataTable";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

const AUDIT_FILTERS: DataTableFilterConfig[] = [
  {
    key: "actorRole",
    label: "Role",
    options: [
      { value: "all", label: "All Roles" },
      { value: "owner", label: "Owner" },
      { value: "manager", label: "Manager" },
      { value: "staff", label: "Staff" },
    ],
  },
  {
    key: "entityType",
    label: "Entity",
    options: [
      { value: "all", label: "All Entities" },
      { value: "Order", label: "Order" },
      { value: "Product", label: "Product" },
      { value: "Variant", label: "Inventory" },
      { value: "Settings", label: "Settings" },
      { value: "PurchaseOrder", label: "Purchase Order" },
    ],
  },
];

export default function AdminSyncAndLogsPage() {
  const { user, permissions } = useAdminAuth();
  const queryClient = useQueryClient();
  const api = useMemo(() => getAdminApiClient(), []);

  const [queryState, setQueryState] = useState<{
    page: number;
    pageSize: number;
    sort?: string;
    search?: string;
    filters?: Record<string, string | undefined>;
  }>({
    page: 1,
    pageSize: 20,
    sort: "createdAt:desc",
    search: "",
    filters: { actorRole: "all", entityType: "all" },
  });
  const [notice, setNotice] = useState<string | null>(null);

  const { data: shellStatus } = useQuery({
    queryKey: ["admin-shell-status"],
    queryFn: () => api.shell.getStatus(),
    enabled: Boolean(user && permissions?.canViewSyncLogs),
  });

  const { data: jobs = [] } = useQuery({
    queryKey: ["admin-sync-jobs"],
    queryFn: () => api.sync.listJobs(),
    enabled: Boolean(user && permissions?.canViewSyncLogs),
  });

  const { data: auditData, isLoading: auditLoading, refetch } = useQuery({
    queryKey: ["admin-audit-logs", queryState],
    queryFn: () => api.auditLogs.list(queryState),
    enabled: Boolean(user && permissions?.canViewSyncLogs),
  });

  const retryMutation = useMutation({
    mutationFn: (jobId: string) => api.sync.retryJob(jobId),
    onSuccess: (job) => {
      setNotice(`Job ${job.reference} completed cleanly.`);
      queryClient.invalidateQueries({ queryKey: ["admin-sync-jobs"] });
      queryClient.invalidateQueries({ queryKey: ["admin-shell-status"] });
      queryClient.invalidateQueries({ queryKey: ["admin-audit-logs"] });
    },
  });

  const retryAllMutation = useMutation({
    mutationFn: () => api.sync.retryAllFailed(),
    onSuccess: (r) => {
      setNotice(`Retried ${r.retriedCount} failed sync job(s).`);
      queryClient.invalidateQueries({ queryKey: ["admin-sync-jobs"] });
      queryClient.invalidateQueries({ queryKey: ["admin-shell-status"] });
      queryClient.invalidateQueries({ queryKey: ["admin-audit-logs"] });
    },
  });

  const auditColumns = useMemo<ColumnDef<AuditEntry, unknown>[]>(
    () => [
      {
        accessorKey: "createdAt",
        header: "Timestamp",
        cell: ({ row }) => (
          <span className="text-xs tabular-nums whitespace-nowrap">
            {formatAdminDateTime(row.original.createdAt)}
          </span>
        ),
      },
      {
        id: "actor",
        header: "Actor",
        enableSorting: false,
        cell: ({ row }) => (
          <div>
            <div className="font-semibold text-xs">{row.original.actorName}</div>
            <div className="text-[11px] uppercase text-[var(--admin-muted)]">
              {row.original.actorRole}
            </div>
          </div>
        ),
      },
      {
        accessorKey: "action",
        header: "Action",
        cell: ({ row }) => (
          <span className="font-mono text-xs">{row.original.action}</span>
        ),
      },
      {
        id: "entity",
        header: "Entity",
        enableSorting: false,
        cell: ({ row }) => (
          <span className="text-xs">
            {row.original.entityType} · <strong>{row.original.entityId}</strong>
          </span>
        ),
      },
      {
        id: "change",
        header: "Before -> After & Reason",
        enableSorting: false,
        cell: ({ row }) => (
          <div className="text-xs max-w-[300px]">
            {(row.original.beforeSummary || row.original.afterSummary) && (
              <div className="truncate font-medium">
                {row.original.beforeSummary ?? "—"} → {row.original.afterSummary ?? "—"}
              </div>
            )}
            {row.original.reason && (
              <div className="text-[11px] text-[var(--admin-muted)] truncate">
                Reason: {row.original.reason}
              </div>
            )}
          </div>
        ),
      },
    ],
    []
  );

  if (user && !permissions?.canViewSyncLogs) {
    return (
      <AdminShell title="Sync & Audit Logs" subtitle="Access restricted for this role.">
        <div className="admin-card p-8 text-center text-sm text-[var(--admin-muted)]">
          Manager or Owner access required.
        </div>
      </AdminShell>
    );
  }

  return (
    <AdminShell
      title="Integration Health & Audit Log"
      subtitle="Monitor billing/courier sync queues, retry failed jobs, and inspect immutable change logs."
      actions={
        <Button
          type="button"
          variant="accent"
          size="sm"
          onClick={() => retryAllMutation.mutate()}
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Retry All Failed
        </Button>
      }
    >
      <div className="space-y-6 admin-fade-in">
        {notice && (
          <div className="rounded-xl border border-[#16A34A]/30 bg-[#16A34A]/10 text-[#16A34A] px-4 py-2.5 text-xs font-medium">
            {notice}
          </div>
        )}

        {/* Sync Health Summary */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <Card>
            <CardContent className="space-y-1.5">
              <div className="text-xs text-[var(--admin-muted)]">Billing Connector</div>
              <StatusBadge status={shellStatus?.syncHealth.status ?? "healthy"} />
              <div className="text-[11px] text-[var(--admin-muted)]">
                {shellStatus?.syncHealth.billingMode}
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="space-y-1">
              <div className="text-xs text-[var(--admin-muted)]">Last Successful Sync</div>
              <div className="text-sm font-bold tabular-nums">
                {shellStatus?.syncHealth.lastSuccessfulSyncAt
                  ? formatAdminDateTime(shellStatus.syncHealth.lastSuccessfulSyncAt)
                  : "—"}
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="space-y-1">
              <div className="text-xs text-[var(--admin-muted)]">Queued Jobs</div>
              <div className="admin-stat-number">{shellStatus?.syncHealth.queueSize ?? 0}</div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="space-y-1">
              <div className="text-xs text-[var(--admin-muted)]">Failed Jobs</div>
              <div className="admin-stat-number text-[#DC2626]">
                {shellStatus?.syncHealth.failedJobsCount ?? 0}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Sync Job Queue */}
        <Card>
          <CardHeader>
            <CardTitle>Background Sync Queue ({jobs.length})</CardTitle>
          </CardHeader>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-[var(--admin-card-subtle)] border-y border-[var(--admin-border)]">
                <tr>
                  <th className="py-2.5 px-4">Job Type</th>
                  <th className="py-2.5 px-4">Reference</th>
                  <th className="py-2.5 px-4">Attempts</th>
                  <th className="py-2.5 px-4">Status</th>
                  <th className="py-2.5 px-4">Error Detail</th>
                  <th className="py-2.5 px-4">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--admin-border)]">
                {jobs.map((job) => (
                  <tr key={job.id}>
                    <td className="py-2.5 px-4 font-mono">{job.jobType}</td>
                    <td className="py-2.5 px-4 font-semibold">{job.reference}</td>
                    <td className="py-2.5 px-4 tabular-nums">{job.attempts}</td>
                    <td className="py-2.5 px-4">
                      <StatusBadge
                        status={
                          job.status === "completed"
                            ? "paid"
                            : job.status === "failed"
                            ? "failed"
                            : "pending"
                        }
                        labelOverride={job.status}
                      />
                    </td>
                    <td className="py-2.5 px-4 text-[#DC2626]">
                      {job.lastError ?? "—"}
                    </td>
                    <td className="py-2.5 px-4">
                      {job.status === "failed" && (
                        <Button
                          type="button"
                          size="sm"
                          variant="accent"
                          onClick={() => retryMutation.mutate(job.id)}
                        >
                          Retry
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        {/* Audit Log Table */}
        <div>
          <h2 className="text-base font-semibold mb-3">Audit Log</h2>
          <DataTable<AuditEntry>
            data={auditData?.items ?? []}
            total={auditData?.total ?? 0}
            columns={auditColumns}
            page={queryState.page}
            pageSize={queryState.pageSize}
            sort={queryState.sort}
            search={queryState.search}
            filters={queryState.filters}
            filterConfigs={AUDIT_FILTERS}
            isLoading={auditLoading}
            onRetry={() => refetch()}
            onQueryChange={setQueryState}
            searchPlaceholder="Search action, actor, entity, or reason..."
            csvFilename="feathers-audit-log.csv"
          />
        </div>
      </div>
    </AdminShell>
  );
}
