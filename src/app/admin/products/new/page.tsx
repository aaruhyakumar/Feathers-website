"use client";

import React from "react";
import { AdminShell } from "@/components/admin/AdminShell";
import { ProductEditorForm } from "@/components/admin/ProductEditorForm";

export default function AdminNewProductPage() {
  return (
    <AdminShell
      title="New Product"
      subtitle="Add a model, category attributes, variant SKUs, and product images."
    >
      <ProductEditorForm />
    </AdminShell>
  );
}
