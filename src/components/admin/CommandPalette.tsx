"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { Package, Search, ShoppingCart, Users, X } from "lucide-react";
import { getAdminApiClient } from "@/lib/api/client";
import { formatRs } from "@/lib/format";
import { StatusBadge } from "./StatusBadge";

export function CommandPalette({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const router = useRouter();
  const api = useMemo(() => getAdminApiClient(), []);
  const [query, setQuery] = useState("");

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, open]);

  const { data, isFetching } = useQuery({
    queryKey: ["admin-global-search", query],
    queryFn: () => api.shell.globalSearch(query),
    enabled: open && query.trim().length > 0,
  });

  if (!open) return null;

  const go = (href: string) => {
    onClose();
    setQuery("");
    router.push(href);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Global Command Palette"
      className="fixed inset-0 z-50 bg-black/50 flex items-start justify-center pt-[12vh] p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl rounded-[18px] border border-[var(--admin-border)] bg-[var(--admin-card)] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 px-4 py-3 border-b border-[var(--admin-border)]">
          <Search className="w-4 h-4 text-[var(--admin-muted)]" aria-hidden="true" />
          <input
            autoFocus
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search orders (# or phone), products (SKU or name), customers..."
            aria-label="Global search"
            className="flex-1 bg-transparent text-sm text-[var(--admin-text)] placeholder:text-[var(--admin-muted)] focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close command palette"
            className="p-1 rounded-lg text-[var(--admin-muted)] hover:text-[var(--admin-text)]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-[420px] overflow-y-auto p-3 space-y-4">
          {!query.trim() ? (
            <div className="py-8 text-center text-xs text-[var(--admin-muted)] space-y-1">
              <p>Type an order number (e.g. FB-10001), phone, SKU, or customer name.</p>
              <p>Press Esc to close.</p>
            </div>
          ) : isFetching ? (
            <div className="py-6 text-center text-xs text-[var(--admin-muted)]">
              Searching across 500 orders, 200 products, and 80 customers...
            </div>
          ) : (
            <>
              {data && data.orders.length > 0 && (
                <div>
                  <div className="px-2 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--admin-muted)] flex items-center gap-1.5">
                    <ShoppingCart className="w-3.5 h-3.5" /> Orders
                  </div>
                  <div className="space-y-1">
                    {data.orders.map((o) => (
                      <button
                        key={o.id}
                        type="button"
                        onClick={() => go(`/admin/orders?search=${encodeURIComponent(o.orderNumber)}`)}
                        className="w-full flex items-center justify-between gap-3 px-3 py-2 rounded-xl text-left text-xs hover:bg-[var(--admin-card-subtle)]"
                      >
                        <div>
                          <span className="font-semibold text-[var(--admin-text)]">
                            {o.orderNumber}
                          </span>
                          <span className="text-[var(--admin-muted)] ml-2">
                            {o.customerName} · {o.customerPhone}
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <StatusBadge status={o.status} />
                          <span className="font-semibold tabular-nums">
                            {formatRs(o.totalPaise)}
                          </span>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {data && data.products.length > 0 && (
                <div>
                  <div className="px-2 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--admin-muted)] flex items-center gap-1.5">
                    <Package className="w-3.5 h-3.5" /> Products &amp; SKUs
                  </div>
                  <div className="space-y-1">
                    {data.products.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => go(`/admin/products?search=${encodeURIComponent(p.sku)}`)}
                        className="w-full flex items-center justify-between gap-3 px-3 py-2 rounded-xl text-left text-xs hover:bg-[var(--admin-card-subtle)]"
                      >
                        <div>
                          <span className="font-semibold text-[var(--admin-text)]">
                            {p.name}
                          </span>
                          <span className="text-[var(--admin-muted)] ml-2">
                            {p.sku} · Stock {p.totalStock}
                          </span>
                        </div>
                        <span className="font-semibold tabular-nums">
                          {formatRs(p.pricePaise)}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {data && data.customers.length > 0 && (
                <div>
                  <div className="px-2 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--admin-muted)] flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5" /> Customers
                  </div>
                  <div className="space-y-1">
                    {data.customers.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => go(`/admin/customers?search=${encodeURIComponent(c.name)}`)}
                        className="w-full flex items-center justify-between gap-3 px-3 py-2 rounded-xl text-left text-xs hover:bg-[var(--admin-card-subtle)]"
                      >
                        <div>
                          <span className="font-semibold text-[var(--admin-text)]">
                            {c.name}
                          </span>
                          <span className="text-[var(--admin-muted)] ml-2">
                            {c.phone} · {c.city}
                          </span>
                        </div>
                        <span className="text-[var(--admin-muted)]">
                          {c.ordersCount} orders
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {data &&
                data.orders.length === 0 &&
                data.products.length === 0 &&
                data.customers.length === 0 && (
                  <div className="py-6 text-center text-xs text-[var(--admin-muted)]">
                    No matching orders, products, or customers found.
                  </div>
                )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
