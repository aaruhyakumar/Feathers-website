"use client";

import React, { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { ColumnDef } from "@tanstack/react-table";
import { Plus } from "lucide-react";
import { getAdminApiClient } from "@/lib/api/client";
import type { Coupon } from "@/lib/api/types";
import { formatAdminDate, formatRs } from "@/lib/format";
import { useAdminAuth } from "@/components/admin/AdminProviders";
import { AdminModal } from "@/components/admin/AdminModal";
import { AdminShell } from "@/components/admin/AdminShell";
import { DataTable } from "@/components/admin/DataTable";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export default function AdminCouponsPage() {
  const queryClient = useQueryClient();
  const { user, permissions } = useAdminAuth();
  const api = useMemo(() => getAdminApiClient(), []);

  const [queryState, setQueryState] = useState({ page: 1, pageSize: 20, sort: "code:asc", search: "" });
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    code: "",
    discountType: "percent" as "percent" | "flat",
    discountValue: "10",
    minOrderRs: "1999",
    categoryLimit: "",
    usageLimit: "200",
    startsAt: "2026-12-01",
    endsAt: "",
  });

  const { data, isLoading, refetch } = useQuery({
    queryKey: ["admin-coupons", queryState],
    queryFn: () => api.coupons.list(queryState),
    enabled: Boolean(user && permissions?.canManageCoupons),
  });

  const toggleMutation = useMutation({
    mutationFn: (id: string) => api.coupons.toggleActive(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["admin-coupons"] }),
  });

  const saveMutation = useMutation({
    mutationFn: () =>
      api.coupons.upsert({
        code: form.code,
        discountType: form.discountType,
        discountValue:
          form.discountType === "flat"
            ? Math.round(Number(form.discountValue) * 100)
            : Number(form.discountValue),
        minOrderPaise: Math.round(Number(form.minOrderRs || 0) * 100),
        categoryLimit: form.categoryLimit || null,
        usageLimit: form.usageLimit ? Number(form.usageLimit) : null,
        isActive: true,
        startsAt: new Date(form.startsAt).toISOString(),
        endsAt: form.endsAt ? new Date(form.endsAt).toISOString() : null,
      }),
    onSuccess: () => {
      setModalOpen(false);
      queryClient.invalidateQueries({ queryKey: ["admin-coupons"] });
    },
  });

  const columns = useMemo<ColumnDef<Coupon, unknown>[]>(
    () => [
      {
        accessorKey: "code",
        header: "Code",
        cell: ({ row }) => (
          <span className="font-mono font-bold text-[var(--admin-text)]">{row.original.code}</span>
        ),
      },
      {
        id: "benefit",
        header: "Discount",
        enableSorting: false,
        cell: ({ row }) =>
          row.original.discountType === "percent"
            ? `${row.original.discountValue}% Off`
            : `${formatRs(row.original.discountValue)} Off`,
      },
      {
        id: "rules",
        header: "Eligibility",
        enableSorting: false,
        cell: ({ row }) => (
          <span className="text-xs text-[var(--admin-muted)]">
            Min {formatRs(row.original.minOrderPaise)}
            {row.original.categoryLimit ? ` · ${row.original.categoryLimit}` : " · All Categories"}
          </span>
        ),
      },
      {
        id: "usage",
        header: "Usage",
        enableSorting: false,
        cell: ({ row }) => (
          <span className="tabular-nums">
            {row.original.usageCount} / {row.original.usageLimit ?? "∞"}
          </span>
        ),
      },
      {
        id: "status",
        header: "Status",
        enableSorting: false,
        cell: ({ row }) => (
          <StatusBadge
            status={row.original.isActive ? "published" : "draft"}
            labelOverride={row.original.isActive ? "Active" : "Paused"}
          />
        ),
      },
      {
        id: "actions",
        header: "Actions",
        enableSorting: false,
        cell: ({ row }) => (
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => toggleMutation.mutate(row.original.id)}
          >
            {row.original.isActive ? "Pause" : "Activate"}
          </Button>
        ),
      },
    ],
    [toggleMutation]
  );

  if (user && !permissions?.canManageCoupons) {
    return (
      <AdminShell title="Coupons" subtitle="Coupons & offers are restricted for this role.">
        <div className="admin-card p-8 text-center text-sm text-[var(--admin-muted)]">
          Manager or Owner access required.
        </div>
      </AdminShell>
    );
  }

  return (
    <AdminShell
      title="Coupons & Offers"
      subtitle="Create promotional codes scoped by minimum cart value, category, usage cap, and schedule."
      actions={
        <Button type="button" variant="accent" size="sm" onClick={() => setModalOpen(true)}>
          <Plus className="w-4 h-4" />
          New Coupon
        </Button>
      }
    >
      <DataTable<Coupon>
        data={data?.items ?? []}
        total={data?.total ?? 0}
        columns={columns}
        page={queryState.page}
        pageSize={queryState.pageSize}
        sort={queryState.sort}
        search={queryState.search}
        isLoading={isLoading}
        onRetry={() => refetch()}
        onQueryChange={(q) =>
          setQueryState({
            page: q.page,
            pageSize: q.pageSize,
            sort: q.sort || "code:asc",
            search: q.search || "",
          })
        }
        searchPlaceholder="Search coupon code..."
        csvFilename="feathers-coupons.csv"
        csvMapper={(c) => ({
          code: c.code,
          type: c.discountType,
          value: c.discountValue,
          minOrder: formatRs(c.minOrderPaise),
          usage: c.usageCount,
          startsAt: formatAdminDate(c.startsAt),
        })}
      />

      <AdminModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Create Promotional Coupon"
      >
        <form
          className="space-y-3 text-xs"
          onSubmit={(e) => {
            e.preventDefault();
            saveMutation.mutate();
          }}
        >
          <div>
            <label className="block font-semibold mb-1">Coupon Code</label>
            <Input
              required
              placeholder="SMASH15"
              value={form.code}
              onChange={(e) => setForm((p) => ({ ...p, code: e.target.value.toUpperCase() }))}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold mb-1">Type</label>
              <select
                value={form.discountType}
                onChange={(e) =>
                  setForm((p) => ({ ...p, discountType: e.target.value as "percent" | "flat" }))
                }
                className="h-9 w-full rounded-xl border border-[var(--admin-border)] bg-[var(--admin-card)] px-3"
              >
                <option value="percent">Percentage (%)</option>
                <option value="flat">Flat Amount (Rs)</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold mb-1">
                {form.discountType === "percent" ? "Percent (%)" : "Amount (Rs)"}
              </label>
              <Input
                type="number"
                min={1}
                required
                value={form.discountValue}
                onChange={(e) => setForm((p) => ({ ...p, discountValue: e.target.value }))}
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold mb-1">Min Order (Rs)</label>
              <Input
                type="number"
                value={form.minOrderRs}
                onChange={(e) => setForm((p) => ({ ...p, minOrderRs: e.target.value }))}
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Usage Limit</label>
              <Input
                type="number"
                value={form.usageLimit}
                onChange={(e) => setForm((p) => ({ ...p, usageLimit: e.target.value }))}
              />
            </div>
          </div>
          <div>
            <label className="block font-semibold mb-1">Category Limit (Optional)</label>
            <select
              value={form.categoryLimit}
              onChange={(e) => setForm((p) => ({ ...p, categoryLimit: e.target.value }))}
              className="h-9 w-full rounded-xl border border-[var(--admin-border)] bg-[var(--admin-card)] px-3"
            >
              <option value="">All Categories</option>
              <option value="racquets">Racquets</option>
              <option value="shoes">Shoes</option>
              <option value="bags">Bags</option>
              <option value="apparel">Apparel</option>
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold mb-1">Starts On</label>
              <Input
                type="date"
                required
                value={form.startsAt}
                onChange={(e) => setForm((p) => ({ ...p, startsAt: e.target.value }))}
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Ends On (Optional)</label>
              <Input
                type="date"
                value={form.endsAt}
                onChange={(e) => setForm((p) => ({ ...p, endsAt: e.target.value }))}
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="accent">
              Save Coupon
            </Button>
          </div>
        </form>
      </AdminModal>
    </AdminShell>
  );
}
