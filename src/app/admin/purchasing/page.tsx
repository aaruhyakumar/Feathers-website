"use client";

import React, { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { ColumnDef } from "@tanstack/react-table";
import { PackagePlus, Plus } from "lucide-react";
import { getAdminApiClient } from "@/lib/api/client";
import type { PurchaseOrder } from "@/lib/api/types";
import { formatAdminDate, formatRs } from "@/lib/format";
import { useAdminAuth } from "@/components/admin/AdminProviders";
import { AdminModal } from "@/components/admin/AdminModal";
import { AdminShell } from "@/components/admin/AdminShell";
import { DataTable } from "@/components/admin/DataTable";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

export default function AdminPurchasingPage() {
  const { user, permissions } = useAdminAuth();
  const queryClient = useQueryClient();
  const api = useMemo(() => getAdminApiClient(), []);

  const [tab, setTab] = useState<"pos" | "suppliers">("pos");
  const [queryState, setQueryState] = useState({ page: 1, pageSize: 20, sort: "createdAt:desc", search: "" });
  const [notice, setNotice] = useState<string | null>(null);

  const [poModalOpen, setPoModalOpen] = useState(false);
  const [poSupplierId, setPoSupplierId] = useState("sup-1");
  const [poQty, setPoQty] = useState("20");
  const [poCostRs, setPoCostRs] = useState("6500");

  const [supModalOpen, setSupModalOpen] = useState(false);
  const [supForm, setSupForm] = useState({
    name: "",
    gstin: "",
    phone: "",
    email: "",
    city: "Bengaluru",
  });

  const [receiveTarget, setReceiveTarget] = useState<PurchaseOrder | null>(null);
  const [supInvNo, setSupInvNo] = useState("");
  const [supGstin, setSupGstin] = useState("");

  const { data: poData, isLoading, refetch } = useQuery({
    queryKey: ["admin-pos", queryState],
    queryFn: () => api.purchasing.listPurchaseOrders(queryState),
    enabled: Boolean(user && permissions?.canManagePurchasing),
  });

  const { data: suppliers = [] } = useQuery({
    queryKey: ["admin-suppliers"],
    queryFn: () => api.purchasing.listSuppliers(),
    enabled: Boolean(user && permissions?.canManagePurchasing),
  });

  const createPoMutation = useMutation({
    mutationFn: () =>
      api.purchasing.createPurchaseOrder({
        supplierId: poSupplierId,
        items: [
          {
            variantId: "var-1-1",
            quantity: Math.max(1, Number(poQty) || 1),
            unitCostPaise: Math.round((Number(poCostRs) || 0) * 100),
          },
        ],
      }),
    onSuccess: (po) => {
      setPoModalOpen(false);
      setNotice(`Created ${po.poNumber} for ${po.supplierName}.`);
      queryClient.invalidateQueries({ queryKey: ["admin-pos"] });
    },
  });

  const receiveMutation = useMutation({
    mutationFn: () =>
      api.purchasing.receiveGoods(receiveTarget!.id, supInvNo, supGstin),
    onSuccess: (po) => {
      setReceiveTarget(null);
      setSupInvNo("");
      setNotice(`Goods received for ${po.poNumber}: variant stock & ledger updated.`);
      queryClient.invalidateQueries({ queryKey: ["admin-pos"] });
      queryClient.invalidateQueries({ queryKey: ["admin-inventory"] });
    },
  });

  const createSupMutation = useMutation({
    mutationFn: () => api.purchasing.createSupplier(supForm),
    onSuccess: (s) => {
      setSupModalOpen(false);
      setNotice(`Added supplier ${s.name}.`);
      queryClient.invalidateQueries({ queryKey: ["admin-suppliers"] });
    },
  });

  const columns = useMemo<ColumnDef<PurchaseOrder, unknown>[]>(
    () => [
      {
        accessorKey: "poNumber",
        header: "PO #",
        cell: ({ row }) => (
          <div>
            <div className="font-semibold tabular-nums">{row.original.poNumber}</div>
            <div className="text-[11px] text-[var(--admin-muted)]">
              {formatAdminDate(row.original.createdAt)}
            </div>
          </div>
        ),
      },
      { accessorKey: "supplierName", header: "Supplier" },
      {
        id: "itemsCount",
        header: "Units",
        enableSorting: false,
        cell: ({ row }) => <span className="tabular-nums">{row.original.itemsCount}</span>,
      },
      {
        id: "totalPaise",
        header: "PO Total",
        enableSorting: false,
        cell: ({ row }) => (
          <span className="font-semibold tabular-nums">{formatRs(row.original.totalPaise)}</span>
        ),
      },
      {
        id: "status",
        header: "Status",
        enableSorting: false,
        cell: ({ row }) => (
          <StatusBadge
            status={row.original.status === "received" ? "paid" : "pending"}
            labelOverride={row.original.status}
          />
        ),
      },
      {
        id: "actions",
        header: "Goods Receipt",
        enableSorting: false,
        cell: ({ row }) =>
          row.original.status === "ordered" ? (
            <Button
              type="button"
              size="sm"
              variant="accent"
              onClick={() => {
                setReceiveTarget(row.original);
                setSupInvNo(`SUP-${Math.floor(1000 + Math.random() * 8999)}`);
                setSupGstin("29AAACS4421K1Z8");
              }}
            >
              <PackagePlus className="w-3.5 h-3.5" />
              Receive Goods
            </Button>
          ) : (
            <span className="text-xs text-[var(--admin-muted)]">Stock posted</span>
          ),
      },
    ],
    []
  );

  if (user && !permissions?.canManagePurchasing) {
    return (
      <AdminShell title="Purchasing" subtitle="Access restricted for this role.">
        <div className="admin-card p-8 text-center text-sm text-[var(--admin-muted)]">
          Manager or Owner access required.
        </div>
      </AdminShell>
    );
  }

  return (
    <AdminShell
      title="Purchasing & Goods Received"
      subtitle="Manage suppliers, purchase orders, incoming GST purchase invoices, and stock intake."
      actions={
        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-xl border border-[var(--admin-border)] bg-[var(--admin-card)] p-1 gap-1">
            <button
              type="button"
              onClick={() => setTab("pos")}
              className={`px-3 py-1 rounded-lg text-xs font-semibold ${
                tab === "pos" ? "bg-[#FFD60A] text-[#111111]" : "text-[var(--admin-muted)]"
              }`}
            >
              Purchase Orders
            </button>
            <button
              type="button"
              onClick={() => setTab("suppliers")}
              className={`px-3 py-1 rounded-lg text-xs font-semibold ${
                tab === "suppliers" ? "bg-[#FFD60A] text-[#111111]" : "text-[var(--admin-muted)]"
              }`}
            >
              Suppliers ({suppliers.length})
            </button>
          </div>
          <Button
            type="button"
            variant="accent"
            size="sm"
            onClick={() => (tab === "pos" ? setPoModalOpen(true) : setSupModalOpen(true))}
          >
            <Plus className="w-4 h-4" />
            {tab === "pos" ? "New PO" : "New Supplier"}
          </Button>
        </div>
      }
    >
      <div className="space-y-4 admin-fade-in">
        {notice && (
          <div className="rounded-xl border border-[#16A34A]/30 bg-[#16A34A]/10 text-[#16A34A] px-4 py-2.5 text-xs font-medium">
            {notice}
          </div>
        )}

        {tab === "pos" ? (
          <DataTable<PurchaseOrder>
            data={poData?.items ?? []}
            total={poData?.total ?? 0}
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
                sort: q.sort || "createdAt:desc",
                search: q.search || "",
              })
            }
            searchPlaceholder="Search PO # or supplier name..."
            csvFilename="feathers-purchase-orders.csv"
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {suppliers.map((s) => (
              <Card key={s.id}>
                <CardHeader>
                  <CardTitle>{s.name}</CardTitle>
                </CardHeader>
                <CardContent className="space-y-1 text-xs">
                  <div className="font-mono">GSTIN: {s.gstin}</div>
                  <div className="text-[var(--admin-muted)]">
                    {s.phone} · {s.email} · {s.city}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>

      <AdminModal open={poModalOpen} onClose={() => setPoModalOpen(false)} title="Create Purchase Order">
        <form
          className="space-y-3 text-xs"
          onSubmit={(e) => {
            e.preventDefault();
            createPoMutation.mutate();
          }}
        >
          <div>
            <label className="block font-semibold mb-1">Supplier</label>
            <select
              value={poSupplierId}
              onChange={(e) => setPoSupplierId(e.target.value)}
              className="h-9 w-full rounded-xl border border-[var(--admin-border)] bg-[var(--admin-card)] px-3"
            >
              {suppliers.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold mb-1">Units</label>
              <Input type="number" min={1} value={poQty} onChange={(e) => setPoQty(e.target.value)} />
            </div>
            <div>
              <label className="block font-semibold mb-1">Unit Cost (Rs)</label>
              <Input type="number" min={1} value={poCostRs} onChange={(e) => setPoCostRs(e.target.value)} />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setPoModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="accent">
              Issue Purchase Order
            </Button>
          </div>
        </form>
      </AdminModal>

      <AdminModal
        open={Boolean(receiveTarget)}
        onClose={() => setReceiveTarget(null)}
        title={`Receive Goods · ${receiveTarget?.poNumber ?? ""}`}
        subtitle="Logs purchase invoice GST details and posts stock immediately."
      >
        <form
          className="space-y-3 text-xs"
          onSubmit={(e) => {
            e.preventDefault();
            receiveMutation.mutate();
          }}
        >
          <div>
            <label className="block font-semibold mb-1">Supplier Tax Invoice #</label>
            <Input required value={supInvNo} onChange={(e) => setSupInvNo(e.target.value)} />
          </div>
          <div>
            <label className="block font-semibold mb-1">Supplier GSTIN</label>
            <Input required value={supGstin} onChange={(e) => setSupGstin(e.target.value)} />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setReceiveTarget(null)}>
              Cancel
            </Button>
            <Button type="submit" variant="accent">
              Confirm Goods Received
            </Button>
          </div>
        </form>
      </AdminModal>

      <AdminModal open={supModalOpen} onClose={() => setSupModalOpen(false)} title="Add Supplier">
        <form
          className="space-y-3 text-xs"
          onSubmit={(e) => {
            e.preventDefault();
            createSupMutation.mutate();
          }}
        >
          <Input
            required
            placeholder="Supplier Company Name"
            value={supForm.name}
            onChange={(e) => setSupForm((p) => ({ ...p, name: e.target.value }))}
          />
          <Input
            required
            placeholder="GSTIN (15 characters)"
            value={supForm.gstin}
            onChange={(e) => setSupForm((p) => ({ ...p, gstin: e.target.value.toUpperCase() }))}
          />
          <Input
            required
            placeholder="Phone"
            value={supForm.phone}
            onChange={(e) => setSupForm((p) => ({ ...p, phone: e.target.value }))}
          />
          <Input
            required
            type="email"
            placeholder="Email"
            value={supForm.email}
            onChange={(e) => setSupForm((p) => ({ ...p, email: e.target.value }))}
          />
          <Input
            required
            placeholder="City"
            value={supForm.city}
            onChange={(e) => setSupForm((p) => ({ ...p, city: e.target.value }))}
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setSupModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="accent">
              Save Supplier
            </Button>
          </div>
        </form>
      </AdminModal>
    </AdminShell>
  );
}
