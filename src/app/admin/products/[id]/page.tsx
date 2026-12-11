"use client";

import React, { useMemo } from "react";
import { useParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { getAdminApiClient } from "@/lib/api/client";
import { AdminShell } from "@/components/admin/AdminShell";
import { ProductEditorForm } from "@/components/admin/ProductEditorForm";
import { Skeleton } from "@/components/ui/skeleton";

export default function AdminEditProductPage() {
  const params = useParams<{ id: string }>();
  const api = useMemo(() => getAdminApiClient(), []);

  const { data: product, isLoading } = useQuery({
    queryKey: ["admin-product-detail", params.id],
    queryFn: () => api.products.getById(params.id),
    enabled: Boolean(params.id),
  });

  return (
    <AdminShell
      title={product ? product.name : "Edit Product"}
      subtitle={
        product
          ? `${product.brand} · ${product.series} · ${product.variants.length} variant(s)`
          : "Loading product details..."
      }
    >
      {isLoading ? (
        <Skeleton className="h-96 w-full rounded-2xl" />
      ) : !product ? (
        <div className="admin-card p-8 text-center text-sm text-[var(--admin-muted)]">
          Product not found ({params.id}).
        </div>
      ) : (
        <ProductEditorForm product={product} />
      )}
    </AdminShell>
  );
}
