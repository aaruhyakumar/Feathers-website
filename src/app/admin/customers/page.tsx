"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { ColumnDef } from "@tanstack/react-table";
import { Plus } from "lucide-react";
import { getAdminApiClient } from "@/lib/api/client";
import type { Customer } from "@/lib/api/types";
import { formatAdminDate, formatIndianPhone, formatRs } from "@/lib/format";
import { useAdminAuth } from "@/components/admin/AdminProviders";
import { AdminModal } from "@/components/admin/AdminModal";
import { AdminShell } from "@/components/admin/AdminShell";
import { DataTable } from "@/components/admin/DataTable";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export default function AdminCustomersPage() {
  const queryClient = useQueryClient();
  const { user, permissions } = useAdminAuth();
  const api = useMemo(() => getAdminApiClient(), []);

  const [queryState, setQueryState] = useState<{
    page: number;
    pageSize: number;
    sort?: string;
    search?: string;
    filters?: Record<string, string | undefined>;
  }>({ page: 1, pageSize: 20, sort: "name:asc", search: "" });

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [notesDraft, setNotesDraft] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [newForm, setNewForm] = useState({
    name: "",
    phone: "",
    email: "",
    city: "Bengaluru",
    state: "Karnataka",
    pincode: "560038",
    gstin: "",
  });

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["admin-customers", queryState],
    queryFn: () => api.customers.list(queryState),
    enabled: Boolean(user && permissions?.canManageCustomers),
  });

  const { data: detail } = useQuery({
    queryKey: ["admin-customer-detail", selectedId],
    queryFn: async () => {
      if (!selectedId) return null;
      const d = await api.customers.getById(selectedId);
      setNotesDraft(d?.customer.notes ?? "");
      return d;
    },
    enabled: Boolean(selectedId),
  });

  const saveNoteMutation = useMutation({
    mutationFn: () => api.customers.updateNotes(selectedId!, notesDraft),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin-customer-detail", selectedId] });
      queryClient.invalidateQueries({ queryKey: ["admin-customers"] });
    },
  });

  const createMutation = useMutation({
    mutationFn: () =>
      api.customers.create({
        ...newForm,
        gstin: newForm.gstin || null,
      }),
    onSuccess: () => {
      setCreateOpen(false);
      queryClient.invalidateQueries({ queryKey: ["admin-customers"] });
    },
  });

  const columns = useMemo<ColumnDef<Customer, unknown>[]>(
    () => [
      {
        accessorKey: "name",
        header: "Customer",
        cell: ({ row }) => (
          <div>
            <div className="font-semibold text-[var(--admin-text)]">{row.original.name}</div>
            <div className="text-[11px] text-[var(--admin-muted)]">{row.original.email}</div>
          </div>
        ),
      },
      {
        id: "phone",
        header: "Phone",
        enableSorting: false,
        cell: ({ row }) => formatIndianPhone(row.original.phone),
      },
      {
        id: "city",
        header: "City & State",
        enableSorting: false,
        cell: ({ row }) => `${row.original.city}, ${row.original.state}`,
      },
      {
        accessorKey: "ordersCount",
        header: "Orders",
        cell: ({ row }) => (
          <span className="font-semibold tabular-nums">{row.original.ordersCount}</span>
        ),
      },
      {
        accessorKey: "totalSpentPaise",
        header: "Lifetime Spend",
        cell: ({ row }) => (
          <span className="font-semibold tabular-nums">
            {formatRs(row.original.totalSpentPaise)}
          </span>
        ),
      },
    ],
    []
  );

  if (user && !permissions?.canManageCustomers) {
    return (
      <AdminShell title="Customers" subtitle="Access restricted for this role.">
        <div className="admin-card p-8 text-center text-sm text-[var(--admin-muted)]">
          Permission required.
        </div>
      </AdminShell>
    );
  }

  return (
    <AdminShell
      title="Customers"
      subtitle="Customer directory, B2B GSTINs, order history, and stringing preferences."
      actions={
        <Button type="button" variant="accent" size="sm" onClick={() => setCreateOpen(true)}>
          <Plus className="w-4 h-4" />
          Add Customer
        </Button>
      }
    >
      <DataTable<Customer>
        data={data?.items ?? []}
        total={data?.total ?? 0}
        columns={columns}
        page={queryState.page}
        pageSize={queryState.pageSize}
        sort={queryState.sort}
        search={queryState.search}
        isLoading={isLoading}
        error={error ? (error as Error).message : null}
        onRetry={() => refetch()}
        onQueryChange={setQueryState}
        onRowClick={(c) => setSelectedId(c.id)}
        searchPlaceholder="Search name, phone, email, or city..."
        csvFilename="feathers-customers.csv"
      />

      <AdminModal
        open={Boolean(selectedId && detail)}
        onClose={() => setSelectedId(null)}
        title={detail?.customer.name ?? "Customer"}
        subtitle={`${detail?.customer.city ?? ""} · ${detail?.customer.phone ?? ""}`}
        maxWidthClass="max-w-2xl"
      >
        {detail && (
          <div className="space-y-5 text-xs">
            <div className="space-y-2">
              <label className="block font-semibold">Internal Player Notes</label>
              <div className="flex gap-2">
                <Input value={notesDraft} onChange={(e) => setNotesDraft(e.target.value)} />
                <Button type="button" variant="accent" onClick={() => saveNoteMutation.mutate()}>
                  Save Notes
                </Button>
              </div>
            </div>

            <div className="space-y-2">
              <div className="font-semibold">
                Order History ({detail.orders.length})
              </div>
              {detail.orders.length === 0 ? (
                <p className="text-[var(--admin-muted)]">No orders recorded yet.</p>
              ) : (
                <div className="space-y-2 max-h-72 overflow-y-auto">
                  {detail.orders.map((o) => (
                    <Link
                      key={o.id}
                      href={`/admin/orders/${o.id}`}
                      className="flex items-center justify-between rounded-xl border border-[var(--admin-border)] p-3 hover:bg-[var(--admin-card-subtle)]"
                    >
                      <div>
                        <div className="font-semibold">{o.orderNumber}</div>
                        <div className="text-[var(--admin-muted)]">
                          {formatAdminDate(o.createdAt)} · {o.itemsCount} item(s)
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        <StatusBadge status={o.status} />
                        <span className="font-bold tabular-nums">{formatRs(o.totalPaise)}</span>
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </AdminModal>

      <AdminModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Add Customer"
      >
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            createMutation.mutate();
          }}
        >
          <Input
            required
            placeholder="Full Name"
            value={newForm.name}
            onChange={(e) => setNewForm((p) => ({ ...p, name: e.target.value }))}
          />
          <Input
            required
            placeholder="Mobile (+91 ...)"
            value={newForm.phone}
            onChange={(e) => setNewForm((p) => ({ ...p, phone: e.target.value }))}
          />
          <Input
            type="email"
            placeholder="Email"
            value={newForm.email}
            onChange={(e) => setNewForm((p) => ({ ...p, email: e.target.value }))}
          />
          <div className="grid grid-cols-2 gap-2">
            <Input
              placeholder="City"
              value={newForm.city}
              onChange={(e) => setNewForm((p) => ({ ...p, city: e.target.value }))}
            />
            <Input
              placeholder="PIN Code"
              value={newForm.pincode}
              onChange={(e) => setNewForm((p) => ({ ...p, pincode: e.target.value }))}
            />
          </div>
          <Input
            placeholder="Business GSTIN (optional)"
            value={newForm.gstin}
            onChange={(e) => setNewForm((p) => ({ ...p, gstin: e.target.value }))}
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="accent">
              Create Customer
            </Button>
          </div>
        </form>
      </AdminModal>
    </AdminShell>
  );
}
