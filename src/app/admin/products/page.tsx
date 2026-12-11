"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { ColumnDef } from "@tanstack/react-table";
import { Archive, Copy, FileSpreadsheet, Plus } from "lucide-react";
import { getAdminApiClient } from "@/lib/api/client";
import type { Product } from "@/lib/api/types";
import { formatRs } from "@/lib/format";
import { useAdminAuth } from "@/components/admin/AdminProviders";
import { AdminModal } from "@/components/admin/AdminModal";
import { AdminShell } from "@/components/admin/AdminShell";
import {
  DataTable,
  type DataTableFilterConfig,
} from "@/components/admin/DataTable";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const PRODUCT_FILTERS: DataTableFilterConfig[] = [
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
  {
    key: "brand",
    label: "Brand",
    options: [
      { value: "all", label: "All Brands" },
      { value: "Yonex", label: "Yonex" },
      { value: "Li-Ning", label: "Li-Ning" },
      { value: "Victor", label: "Victor" },
      { value: "Carlton", label: "Carlton" },
    ],
  },
  {
    key: "stockHealth",
    label: "Stock Health",
    options: [
      { value: "all", label: "All Stock" },
      { value: "in_stock", label: "In Stock" },
      { value: "low_stock", label: "Low Stock" },
      { value: "out_of_stock", label: "Out of Stock" },
    ],
  },
  {
    key: "status",
    label: "Status",
    options: [
      { value: "all", label: "All Status" },
      { value: "published", label: "Published" },
      { value: "draft", label: "Draft" },
      { value: "archived", label: "Archived" },
    ],
  },
];

export default function AdminProductsPage() {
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
    sort: searchParams.get("sort") || "updatedAt:desc",
    search: searchParams.get("search") || "",
    filters: {
      category: searchParams.get("category") || "all",
      brand: searchParams.get("brand") || "all",
      stockHealth: searchParams.get("stockHealth") || "all",
      status: searchParams.get("status") || "all",
    },
  });

  const [notice, setNotice] = useState<string | null>(null);
  const [bulkPriceModal, setBulkPriceModal] = useState<{
    ids: string[];
    clear: () => void;
  } | null>(null);
  const [pricePct, setPricePct] = useState("5");
  const [bulkReason, setBulkReason] = useState("Seasonal MRP revision");
  const [archiveTarget, setArchiveTarget] = useState<Product | null>(null);

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["admin-products", queryState],
    queryFn: () => api.products.list(queryState),
    enabled: Boolean(user && permissions?.canManageProducts),
  });

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ["admin-products"] });
    queryClient.invalidateQueries({ queryKey: ["admin-dashboard"] });
  };

  const dupMutation = useMutation({
    mutationFn: (id: string) => api.products.duplicate(id),
    onSuccess: (p) => {
      setNotice(`Duplicated as draft: ${p.name}`);
      refresh();
    },
  });

  const archiveMutation = useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) =>
      api.products.archive(id, reason),
    onSuccess: (p) => {
      setArchiveTarget(null);
      setNotice(`Archived product: ${p.name}`);
      refresh();
    },
  });

  const bulkMutation = useMutation({
    mutationFn: api.products.bulkUpdate,
    onSuccess: (res) => {
      setBulkPriceModal(null);
      setNotice(`Updated ${res.updatedCount} product(s).`);
      refresh();
    },
  });

  const columns = useMemo<ColumnDef<Product, unknown>[]>(
    () => [
      {
        accessorKey: "name",
        header: "Product",
        cell: ({ row }) => (
          <div className="flex items-center gap-3 min-w-[200px]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={row.original.thumbnailUrl}
              alt={row.original.name}
              className="w-10 h-10 rounded-lg object-cover border border-[var(--admin-border)] bg-white shrink-0"
            />
            <div className="min-w-0">
              <div className="font-semibold text-[var(--admin-text)] truncate">
                {row.original.name}
              </div>
              <div className="text-[11px] text-[var(--admin-muted)]">
                {row.original.variants.length} variant(s) · {row.original.variants[0]?.sku}
              </div>
            </div>
          </div>
        ),
      },
      {
        accessorKey: "brand",
        header: "Brand",
        cell: ({ row }) => row.original.brand,
      },
      {
        accessorKey: "category",
        header: "Category",
        cell: ({ row }) => (
          <span className="capitalize">{row.original.category}</span>
        ),
      },
      {
        accessorKey: "pricePaise",
        header: "Price",
        cell: ({ row }) => (
          <span className="font-semibold tabular-nums whitespace-nowrap">
            {formatRs(row.original.pricePaise)}
          </span>
        ),
      },
      {
        accessorKey: "totalStock",
        header: "Stock",
        cell: ({ row }) => (
          <div className="flex items-center gap-2">
            <span className="font-semibold tabular-nums">
              {row.original.totalStock}
            </span>
            <StatusBadge status={row.original.stockHealth} />
          </div>
        ),
      },
      {
        accessorKey: "status",
        header: "Publish",
        cell: ({ row }) => <StatusBadge status={row.original.status} />,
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
              variant="ghost"
              size="sm"
              aria-label={`Duplicate ${row.original.name}`}
              onClick={() => dupMutation.mutate(row.original.id)}
            >
              <Copy className="w-3.5 h-3.5" />
            </Button>
            {row.original.status !== "archived" && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                aria-label={`Archive ${row.original.name}`}
                onClick={() => setArchiveTarget(row.original)}
              >
                <Archive className="w-3.5 h-3.5 text-[#DC2626]" />
              </Button>
            )}
          </div>
        ),
      },
    ],
    [dupMutation]
  );

  if (user && !permissions?.canManageProducts) {
    return (
      <AdminShell title="Products" subtitle="Catalogue editing requires Manager or Owner role.">
        <div className="admin-card p-8 text-center text-sm text-[var(--admin-muted)]">
          Catalogue editing is hidden for {permissions?.label} accounts. Use Inventory for stock counts.
        </div>
      </AdminShell>
    );
  }

  return (
    <AdminShell
      title="Products & Variants"
      subtitle="Manage racquets, shoes, apparel, grips, multi-variant SKUs, and bulk CSV imports."
      actions={
        <>
          <Link href="/admin/products/import">
            <Button type="button" variant="outline" size="sm">
              <FileSpreadsheet className="w-4 h-4" />
              Import Wizard
            </Button>
          </Link>
          <Link href="/admin/products/new">
            <Button type="button" variant="accent" size="sm">
              <Plus className="w-4 h-4" />
              Add Product
            </Button>
          </Link>
        </>
      }
    >
      <div className="space-y-4 admin-fade-in">
        {notice && (
          <div className="rounded-xl border border-[#16A34A]/30 bg-[#16A34A]/10 text-[#16A34A] px-4 py-2.5 text-xs font-medium">
            {notice}
          </div>
        )}

        <DataTable<Product>
          data={data?.items ?? []}
          total={data?.total ?? 0}
          columns={columns}
          page={queryState.page}
          pageSize={queryState.pageSize}
          sort={queryState.sort}
          search={queryState.search}
          filters={queryState.filters}
          filterConfigs={PRODUCT_FILTERS}
          isLoading={isLoading}
          error={error ? (error as Error).message : null}
          onRetry={() => refetch()}
          onQueryChange={setQueryState}
          onRowClick={(row) => router.push(`/admin/products/${row.id}`)}
          searchPlaceholder="Search product name, brand, series, or SKU..."
          csvFilename="feathers-products-catalogue.csv"
          csvMapper={(p) => ({
            id: p.id,
            name: p.name,
            brand: p.brand,
            category: p.category,
            primarySku: p.variants[0]?.sku ?? "",
            price: formatRs(p.pricePaise),
            stock: p.totalStock,
            status: p.status,
          })}
          bulkActions={(rows, clear) => (
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="accent"
                size="sm"
                onClick={() => {
                  bulkMutation.mutate({
                    productIds: rows.map((r) => r.id),
                    action: "publish",
                    reason: "Bulk publish from catalogue",
                  });
                  clear();
                }}
              >
                Publish
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  bulkMutation.mutate({
                    productIds: rows.map((r) => r.id),
                    action: "draft",
                    reason: "Bulk draft from catalogue",
                  });
                  clear();
                }}
              >
                Set Draft
              </Button>
              {permissions?.canEditPrices && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    setBulkPriceModal({
                      ids: rows.map((r) => r.id),
                      clear,
                    })
                  }
                >
                  Adjust Price (%)
                </Button>
              )}
            </div>
          )}
        />
      </div>

      {/* Bulk Price Change Modal */}
      <AdminModal
        open={Boolean(bulkPriceModal)}
        onClose={() => setBulkPriceModal(null)}
        title="Bulk Price Percentage Adjustment"
        subtitle="Logged in audit trail with reason."
      >
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (!bulkPriceModal) return;
            bulkMutation.mutate({
              productIds: bulkPriceModal.ids,
              action: "price_percent",
              value: Number(pricePct),
              reason: bulkReason,
            });
            bulkPriceModal.clear();
          }}
        >
          <div>
            <label className="block text-xs font-semibold mb-1.5">
              Percentage Change (e.g. 5 for +5%, -10 for -10%)
            </label>
            <Input
              type="number"
              required
              value={pricePct}
              onChange={(e) => setPricePct(e.target.value)}
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1.5">Required Reason</label>
            <Input
              required
              value={bulkReason}
              onChange={(e) => setBulkReason(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setBulkPriceModal(null)}>
              Cancel
            </Button>
            <Button type="submit" variant="accent">
              Apply to {bulkPriceModal?.ids.length ?? 0} Product(s)
            </Button>
          </div>
        </form>
      </AdminModal>

      {/* Archive Confirmation Modal */}
      <AdminModal
        open={Boolean(archiveTarget)}
        onClose={() => setArchiveTarget(null)}
        title="Archive Product"
        subtitle="Products are archived (never hard deleted) to preserve historical GST invoices."
      >
        {archiveTarget && (
          <div className="space-y-4">
            <p className="text-sm text-[var(--admin-text)]">
              Archive <strong>{archiveTarget.name}</strong>? It will stay readable on past orders and invoices.
            </p>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setArchiveTarget(null)}>
                Cancel
              </Button>
              <Button
                type="button"
                variant="danger"
                onClick={() =>
                  archiveMutation.mutate({
                    id: archiveTarget.id,
                    reason: "Discontinued / archived from admin",
                  })
                }
              >
                Confirm Archive
              </Button>
            </div>
          </div>
        )}
      </AdminModal>
    </AdminShell>
  );
}
