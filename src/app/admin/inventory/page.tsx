"use client";

import React, { useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { ColumnDef } from "@tanstack/react-table";
import { Barcode, ClipboardList, History, SlidersHorizontal } from "lucide-react";
import { getAdminApiClient } from "@/lib/api/client";
import type { InventoryAdjustmentInput, VariantWithProduct } from "@/lib/api/types";
import { formatAdminDateTime } from "@/lib/format";
import { useAdminAuth } from "@/components/admin/AdminProviders";
import { AdminModal } from "@/components/admin/AdminModal";
import { AdminShell } from "@/components/admin/AdminShell";
import {
  DataTable,
  type DataTableFilterConfig,
} from "@/components/admin/DataTable";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

type InventoryTableRow = VariantWithProduct & { id: string };

const INV_FILTERS: DataTableFilterConfig[] = [
  {
    key: "stockHealth",
    label: "Stock Status",
    options: [
      { value: "all", label: "All Stock" },
      { value: "in_stock", label: "In Stock" },
      { value: "low_stock", label: "Low Stock" },
      { value: "out_of_stock", label: "Out of Stock" },
    ],
  },
  {
    key: "category",
    label: "Category",
    options: [
      { value: "all", label: "All Categories" },
      { value: "racquets", label: "Racquets" },
      { value: "shoes", label: "Shoes" },
      { value: "bags", label: "Bags" },
      { value: "apparel", label: "Apparel" },
      { value: "grips", label: "Grips" },
      { value: "accessories", label: "Accessories" },
    ],
  },
];

export default function AdminInventoryPage() {
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();
  const { user, permissions } = useAdminAuth();
  const api = useMemo(() => getAdminApiClient(), []);

  const [tab, setTab] = useState<"levels" | "stocktake">("levels");
  const [queryState, setQueryState] = useState<{
    page: number;
    pageSize: number;
    sort?: string;
    search?: string;
    filters?: Record<string, string | undefined>;
  }>({
    page: Number(searchParams.get("page") || 1),
    pageSize: Number(searchParams.get("pageSize") || 20),
    sort: searchParams.get("sort") || "stockQty:asc",
    search: searchParams.get("search") || "",
    filters: {
      stockHealth: searchParams.get("stockHealth") || "all",
      category: searchParams.get("category") || "all",
    },
  });

  const [notice, setNotice] = useState<string | null>(null);
  const [adjustTarget, setAdjustTarget] = useState<InventoryTableRow | null>(null);
  const [adjustMode, setAdjustMode] = useState<InventoryAdjustmentInput["mode"]>("add");
  const [adjustQty, setAdjustQty] = useState("5");
  const [adjustReason, setAdjustReason] =
    useState<InventoryAdjustmentInput["reason"]>("count_correction");
  const [adjustNote, setAdjustNote] = useState("");
  const [ledgerTarget, setLedgerTarget] = useState<InventoryTableRow | null>(null);

  // Physical Stock Take state
  const [scanCode, setScanCode] = useState("");
  const [countedMap, setCountedMap] = useState<
    Record<string, { item: VariantWithProduct; countedQty: number }>
  >({});
  const [stockTakeNote, setStockTakeNote] = useState("End-of-day rack count");

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["admin-inventory", queryState],
    queryFn: () => api.inventory.listVariants(queryState),
    enabled: Boolean(user && permissions?.canAdjustStock),
  });

  const { data: movements = [] } = useQuery({
    queryKey: ["admin-inventory-movements", ledgerTarget?.id],
    queryFn: () => api.inventory.listMovements(ledgerTarget?.id),
    enabled: Boolean(ledgerTarget),
  });

  const refreshAll = () => {
    queryClient.invalidateQueries({ queryKey: ["admin-inventory"] });
    queryClient.invalidateQueries({ queryKey: ["admin-inventory-movements"] });
    queryClient.invalidateQueries({ queryKey: ["admin-dashboard"] });
  };

  const adjustMutation = useMutation({
    mutationFn: (input: InventoryAdjustmentInput) => api.inventory.adjustStock(input),
    onSuccess: (updated) => {
      setAdjustTarget(null);
      setAdjustNote("");
      setNotice(`Updated ${updated.variant.sku} stock to ${updated.variant.stockQty}.`);
      refreshAll();
    },
  });

  const stockTakeMutation = useMutation({
    mutationFn: () =>
      api.inventory.applyStockTake(
        Object.values(countedMap).map((v) => ({
          variantId: v.item.variant.id,
          countedQty: v.countedQty,
        })),
        stockTakeNote
      ),
    onSuccess: (res) => {
      setCountedMap({});
      setNotice(`Stock take approved: adjusted ${res.adjustedCount} SKU(s).`);
      refreshAll();
      setTab("levels");
    },
  });

  const rows: InventoryTableRow[] = useMemo(
    () => (data?.items ?? []).map((item) => ({ ...item, id: item.variant.id })),
    [data]
  );

  const columns = useMemo<ColumnDef<InventoryTableRow, unknown>[]>(
    () => [
      {
        accessorKey: "sku",
        header: "SKU / Barcode",
        cell: ({ row }) => (
          <div>
            <div className="font-mono font-semibold text-xs text-[var(--admin-text)]">
              {row.original.variant.sku}
            </div>
            <div className="text-[11px] font-mono text-[var(--admin-muted)]">
              {row.original.variant.barcode}
            </div>
          </div>
        ),
      },
      {
        accessorKey: "productName",
        header: "Product & Variant",
        cell: ({ row }) => (
          <div>
            <div className="font-medium text-[var(--admin-text)]">
              {row.original.productName}
            </div>
            <div className="text-[11px] text-[var(--admin-muted)]">
              {row.original.brand} · {row.original.variant.optionSummary}
            </div>
          </div>
        ),
      },
      {
        accessorKey: "stockQty",
        header: "On Hand",
        cell: ({ row }) => (
          <span className="font-bold tabular-nums">{row.original.variant.stockQty}</span>
        ),
      },
      {
        id: "available",
        header: "Available",
        enableSorting: false,
        cell: ({ row }) => (
          <span className="tabular-nums text-[var(--admin-muted)]">
            {row.original.availableQty} (res: {row.original.variant.reservedQty})
          </span>
        ),
      },
      {
        id: "health",
        header: "Status",
        enableSorting: false,
        cell: ({ row }) => <StatusBadge status={row.original.stockHealth} />,
      },
      {
        id: "actions",
        header: "Actions",
        enableSorting: false,
        cell: ({ row }) => (
          <div className="flex items-center gap-1.5">
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => {
                setAdjustTarget(row.original);
                setAdjustMode("add");
                setAdjustQty("5");
                setAdjustNote("");
              }}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              Adjust
            </Button>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => setLedgerTarget(row.original)}
            >
              <History className="w-3.5 h-3.5" />
              Ledger
            </Button>
          </div>
        ),
      },
    ],
    []
  );

  const handleStockTakeScan = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = scanCode.trim();
    if (!q) return;
    const res = await api.inventory.listVariants({
      page: 1,
      pageSize: 5,
      search: q,
    });
    const match = res.items[0];
    if (!match) {
      setNotice(`No SKU or barcode found matching "${q}".`);
      return;
    }
    setCountedMap((prev) => {
      const existing = prev[match.variant.id];
      return {
        ...prev,
        [match.variant.id]: {
          item: match,
          countedQty: (existing?.countedQty ?? 0) + 1,
        },
      };
    });
    setScanCode("");
  };

  if (user && !permissions?.canAdjustStock) {
    return (
      <AdminShell title="Inventory" subtitle="Stock adjustments require Staff, Manager, or Owner access.">
        <div className="admin-card p-8 text-center text-sm text-[var(--admin-muted)]">
          Permission denied for {permissions?.label} role.
        </div>
      </AdminShell>
    );
  }

  return (
    <AdminShell
      title="Inventory & Stock Take"
      subtitle="Per-variant stock ledger, safety thresholds, adjustments, and barcode physical counts."
      actions={
        <div className="inline-flex rounded-xl border border-[var(--admin-border)] bg-[var(--admin-card)] p-1 gap-1">
          <button
            type="button"
            onClick={() => setTab("levels")}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
              tab === "levels"
                ? "bg-[#FFD60A] text-[#111111]"
                : "text-[var(--admin-muted)]"
            }`}
          >
            Stock Levels
          </button>
          <button
            type="button"
            onClick={() => setTab("stocktake")}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 ${
              tab === "stocktake"
                ? "bg-[#FFD60A] text-[#111111]"
                : "text-[var(--admin-muted)]"
            }`}
          >
            <ClipboardList className="w-3.5 h-3.5" />
            Stock Take
          </button>
        </div>
      }
    >
      <div className="space-y-4 admin-fade-in">
        {notice && (
          <div className="rounded-xl border border-[#16A34A]/30 bg-[#16A34A]/10 text-[#16A34A] px-4 py-2.5 text-xs font-medium">
            {notice}
          </div>
        )}

        {tab === "levels" ? (
          <DataTable<InventoryTableRow>
            data={rows}
            total={data?.total ?? 0}
            columns={columns}
            page={queryState.page}
            pageSize={queryState.pageSize}
            sort={queryState.sort}
            search={queryState.search}
            filters={queryState.filters}
            filterConfigs={INV_FILTERS}
            isLoading={isLoading}
            error={error ? (error as Error).message : null}
            onRetry={() => refetch()}
            onQueryChange={setQueryState}
            searchPlaceholder="Scan barcode, SKU, product name, or brand..."
            csvFilename="feathers-inventory-variants.csv"
            csvMapper={(r) => ({
              sku: r.variant.sku,
              barcode: r.variant.barcode,
              product: r.productName,
              option: r.variant.optionSummary,
              onHand: r.variant.stockQty,
              available: r.availableQty,
              status: r.stockHealth,
            })}
          />
        ) : (
          <Card>
            <CardHeader>
              <CardTitle>Physical Barcode Stock Take</CardTitle>
              <Button
                type="button"
                variant="accent"
                disabled={Object.keys(countedMap).length === 0 || stockTakeMutation.isPending}
                onClick={() => stockTakeMutation.mutate()}
              >
                Approve &amp; Post Count ({Object.keys(countedMap).length} SKUs)
              </Button>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex flex-wrap gap-3">
                <form onSubmit={handleStockTakeScan} className="flex flex-1 min-w-[260px] gap-2">
                  <div className="relative flex-1">
                    <Barcode className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[var(--admin-muted)]" />
                    <Input
                      autoFocus
                      aria-label="Barcode or SKU stock take input"
                      placeholder="Scan barcode or type SKU (e.g. FB-SHO-001-1) & press Enter..."
                      value={scanCode}
                      onChange={(e) => setScanCode(e.target.value)}
                      className="pl-9 min-h-[44px]"
                    />
                  </div>
                  <Button type="submit" variant="accent" className="min-h-[44px]">
                    Add +1
                  </Button>
                </form>

                <Input
                  aria-label="Stock take note"
                  placeholder="Count reference note..."
                  value={stockTakeNote}
                  onChange={(e) => setStockTakeNote(e.target.value)}
                  className="w-64 min-h-[44px]"
                />
              </div>

              <div className="overflow-x-auto border border-[var(--admin-border)] rounded-xl">
                <table className="w-full text-left text-xs border-collapse">
                  <thead className="bg-[var(--admin-card-subtle)] border-b border-[var(--admin-border)]">
                    <tr>
                      <th className="py-2.5 px-3">SKU</th>
                      <th className="py-2.5 px-3">Product</th>
                      <th className="py-2.5 px-3 text-right">System</th>
                      <th className="py-2.5 px-3 text-right">Counted</th>
                      <th className="py-2.5 px-3 text-right">Variance</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--admin-border)]">
                    {Object.keys(countedMap).length === 0 ? (
                      <tr>
                        <td colSpan={5} className="py-8 text-center text-[var(--admin-muted)]">
                          Scan or enter a variant SKU above to start counting physical stock.
                        </td>
                      </tr>
                    ) : (
                      Object.values(countedMap).map(({ item, countedQty }) => {
                        const variance = countedQty - item.variant.stockQty;
                        return (
                          <tr key={item.variant.id}>
                            <td className="py-2.5 px-3 font-mono font-semibold">
                              {item.variant.sku}
                            </td>
                            <td className="py-2.5 px-3">
                              {item.productName} · {item.variant.optionSummary}
                            </td>
                            <td className="py-2.5 px-3 text-right tabular-nums">
                              {item.variant.stockQty}
                            </td>
                            <td className="py-2.5 px-3 text-right">
                              <Input
                                type="number"
                                min={0}
                                value={countedQty}
                                onChange={(e) =>
                                  setCountedMap((prev) => ({
                                    ...prev,
                                    [item.variant.id]: {
                                      item,
                                      countedQty: Math.max(0, Number(e.target.value) || 0),
                                    },
                                  }))
                                }
                                className="w-20 ml-auto text-right tabular-nums"
                              />
                            </td>
                            <td
                              className={`py-2.5 px-3 text-right font-bold tabular-nums ${
                                variance === 0
                                  ? "text-[#16A34A]"
                                  : variance < 0
                                  ? "text-[#DC2626]"
                                  : "text-[#2563EB]"
                              }`}
                            >
                              {variance > 0 ? `+${variance}` : variance}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        )}
      </div>

      {/* Adjust Stock Modal */}
      <AdminModal
        open={Boolean(adjustTarget)}
        onClose={() => setAdjustTarget(null)}
        title={adjustTarget ? `Adjust Stock · ${adjustTarget.variant.sku}` : "Adjust Stock"}
        subtitle="Every adjustment requires a reason and appends to the stock ledger."
      >
        {adjustTarget && (
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              adjustMutation.mutate({
                variantId: adjustTarget.variant.id,
                mode: adjustMode,
                quantity: Number(adjustQty),
                reason: adjustReason,
                note: adjustNote,
              });
            }}
          >
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1.5">Operation</label>
                <select
                  value={adjustMode}
                  onChange={(e) =>
                    setAdjustMode(e.target.value as InventoryAdjustmentInput["mode"])
                  }
                  className="h-9 w-full rounded-xl border border-[var(--admin-border)] bg-[var(--admin-card)] px-3 text-sm"
                >
                  <option value="add">Add (+)</option>
                  <option value="remove">Remove (-)</option>
                  <option value="set">Set Exact Qty</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1.5">Quantity</label>
                <Input
                  type="number"
                  min={0}
                  required
                  value={adjustQty}
                  onChange={(e) => setAdjustQty(e.target.value)}
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1.5">Reason Category</label>
              <select
                value={adjustReason}
                onChange={(e) =>
                  setAdjustReason(e.target.value as InventoryAdjustmentInput["reason"])
                }
                className="h-9 w-full rounded-xl border border-[var(--admin-border)] bg-[var(--admin-card)] px-3 text-sm"
              >
                <option value="count_correction">Count correction</option>
                <option value="damage">Damage</option>
                <option value="loss">Loss / Shrinkage</option>
                <option value="supplier_return">Supplier return</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1.5">Required Note</label>
              <Input
                required
                placeholder="Shelf recount or damaged grommet..."
                value={adjustNote}
                onChange={(e) => setAdjustNote(e.target.value)}
              />
            </div>

            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setAdjustTarget(null)}>
                Cancel
              </Button>
              <Button type="submit" variant="accent">
                Save Adjustment
              </Button>
            </div>
          </form>
        )}
      </AdminModal>

      {/* Variant Stock Ledger Modal */}
      <AdminModal
        open={Boolean(ledgerTarget)}
        onClose={() => setLedgerTarget(null)}
        title={ledgerTarget ? `Stock Ledger · ${ledgerTarget.variant.sku}` : "Stock Ledger"}
        subtitle={ledgerTarget?.productName}
        maxWidthClass="max-w-2xl"
      >
        <div className="space-y-2">
          {movements.length === 0 ? (
            <p className="text-xs text-[var(--admin-muted)] py-6 text-center">
              No stock movements logged for this SKU yet.
            </p>
          ) : (
            movements.map((m) => (
              <div
                key={m.id}
                className="flex items-center justify-between gap-3 rounded-xl border border-[var(--admin-border)] px-3.5 py-2.5 text-xs"
              >
                <div>
                  <div className="font-semibold text-[var(--admin-text)] capitalize">
                    {m.reason.replace(/_/g, " ")} · {m.reference}
                  </div>
                  <div className="text-[11px] text-[var(--admin-muted)]">
                    By {m.actorName} · {formatAdminDateTime(m.createdAt)}
                  </div>
                </div>
                <span
                  className={`font-bold tabular-nums ${
                    m.delta > 0 ? "text-[#16A34A]" : "text-[#DC2626]"
                  }`}
                >
                  {m.delta > 0 ? `+${m.delta}` : m.delta}
                </span>
              </div>
            ))
          )}
        </div>
      </AdminModal>
    </AdminShell>
  );
}
