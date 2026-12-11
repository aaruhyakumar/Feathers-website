"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useMutation } from "@tanstack/react-query";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Download,
  UploadCloud,
} from "lucide-react";
import { getAdminApiClient } from "@/lib/api/client";
import {
  parseCsvText,
  SAMPLE_PRODUCT_IMPORT_CSV,
  validateMappedImportRows,
  type ImportNormalizedRow,
  type ImportValidationResult,
} from "@/lib/domain/import-csv";
import { AdminShell } from "@/components/admin/AdminShell";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

const TARGET_FIELDS: Array<{ key: keyof ImportNormalizedRow; label: string }> = [
  { key: "productName", label: "Product Name" },
  { key: "brand", label: "Brand" },
  { key: "series", label: "Series" },
  { key: "category", label: "Category" },
  { key: "sku", label: "SKU" },
  { key: "barcode", label: "Barcode" },
  { key: "colour", label: "Colour" },
  { key: "sizeOrSpec", label: "Size / Spec" },
  { key: "priceRs", label: "Selling Price (Rs)" },
  { key: "costPriceRs", label: "Cost Price (Rs)" },
  { key: "stockQty", label: "Stock Qty" },
  { key: "hsnCode", label: "HSN Code" },
  { key: "gstRatePercent", label: "GST Rate (%)" },
];

export default function AdminProductImportPage() {
  const api = useMemo(() => getAdminApiClient(), []);
  const [rawText, setRawText] = useState("");
  const [headers, setHeaders] = useState<string[]>([]);
  const [rows, setRows] = useState<Array<Record<string, string>>>([]);
  const [colMap, setColMap] = useState<Record<keyof ImportNormalizedRow, string>>(
    () =>
      Object.fromEntries(TARGET_FIELDS.map((f) => [f.key, f.key])) as Record<
        keyof ImportNormalizedRow,
        string
      >
  );
  const [validation, setValidation] = useState<ImportValidationResult | null>(null);
  const [doneMsg, setDoneMsg] = useState<string | null>(null);

  const loadCsvContent = (text: string) => {
    setDoneMsg(null);
    setRawText(text);
    const parsed = parseCsvText(text);
    setHeaders(parsed.headers);
    setRows(parsed.rows);
    const nextMap = {} as Record<keyof ImportNormalizedRow, string>;
    for (const f of TARGET_FIELDS) {
      const exact = parsed.headers.find(
        (h) => h.toLowerCase() === f.key.toLowerCase()
      );
      nextMap[f.key] = exact ?? parsed.headers[0] ?? "";
    }
    setColMap(nextMap);
    setValidation(validateMappedImportRows(parsed.rows, nextMap));
  };

  const runValidation = (nextMap = colMap) => {
    setValidation(validateMappedImportRows(rows, nextMap));
  };

  const importMutation = useMutation({
    mutationFn: (validRows: ImportNormalizedRow[]) =>
      api.products.importRows(validRows),
    onSuccess: (res) => {
      setDoneMsg(
        `Import complete: ${res.createdCount} new product(s) created, ${res.updatedCount} updated.`
      );
    },
  });

  const downloadTemplate = () => {
    const blob = new Blob([SAMPLE_PRODUCT_IMPORT_CSV], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "feathers-products-template.csv";
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const canConfirm =
    validation !== null &&
    validation.errors.length === 0 &&
    validation.validRows.length > 0;

  return (
    <AdminShell
      title="Bulk Product Import Wizard"
      subtitle="Upload CSV, map columns, review row-level validation errors, and commit clean rows."
      actions={
        <div className="flex items-center gap-2">
          <Button type="button" variant="outline" size="sm" onClick={downloadTemplate}>
            <Download className="w-4 h-4" />
            Download Template
          </Button>
          <Link href="/admin/products">
            <Button type="button" variant="outline" size="sm">
              <ArrowLeft className="w-4 h-4" />
              Back to Products
            </Button>
          </Link>
        </div>
      }
    >
      <div className="space-y-6 admin-fade-in">
        {doneMsg && (
          <div className="rounded-xl border border-[#16A34A]/30 bg-[#16A34A]/10 text-[#16A34A] px-4 py-3 text-sm font-medium flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            {doneMsg}
          </div>
        )}

        {/* Step 1: Upload or Load Sample */}
        <Card>
          <CardHeader>
            <CardTitle>1. Upload Catalogue CSV</CardTitle>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => loadCsvContent(SAMPLE_PRODUCT_IMPORT_CSV)}
            >
              Load Sample 3-Row CSV
            </Button>
          </CardHeader>
          <CardContent className="space-y-4">
            <label className="flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-[var(--admin-border)] bg-[var(--admin-card-subtle)] py-6 px-4 text-center cursor-pointer">
              <UploadCloud className="w-6 h-6 text-[var(--admin-muted)] mb-2" />
              <span className="text-xs font-semibold text-[var(--admin-text)]">
                Choose a .csv file exported from Excel or Billing
              </span>
              <input
                type="file"
                accept=".csv,text/csv"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  file.text().then(loadCsvContent);
                }}
              />
            </label>

            <div>
              <label className="block text-xs font-semibold mb-1.5">
                Or paste CSV rows directly to test validation
              </label>
              <textarea
                rows={4}
                placeholder={SAMPLE_PRODUCT_IMPORT_CSV}
                value={rawText}
                onChange={(e) => loadCsvContent(e.target.value)}
                className="w-full rounded-xl border border-[var(--admin-border)] bg-[var(--admin-card)] p-3 font-mono text-xs"
              />
            </div>
          </CardContent>
        </Card>

        {/* Step 2: Column Mapping */}
        {headers.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle>2. Map Columns ({rows.length} row(s) detected)</CardTitle>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => runValidation(colMap)}
              >
                Re-Validate Rows
              </Button>
            </CardHeader>
            <CardContent className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {TARGET_FIELDS.map((tf) => (
                <div key={tf.key}>
                  <label className="block text-[11px] font-semibold text-[var(--admin-muted)] mb-1">
                    {tf.label}
                  </label>
                  <select
                    value={colMap[tf.key] ?? ""}
                    onChange={(e) => {
                      const next = { ...colMap, [tf.key]: e.target.value };
                      setColMap(next);
                      runValidation(next);
                    }}
                    className="h-9 w-full rounded-xl border border-[var(--admin-border)] bg-[var(--admin-card)] px-2.5 text-xs"
                  >
                    <option value="">-- Ignore --</option>
                    {headers.map((h) => (
                      <option key={h} value={h}>
                        {h}
                      </option>
                    ))}
                  </select>
                </div>
              ))}
            </CardContent>
          </Card>
        )}

        {/* Step 3: Validation Report */}
        {validation && (
          <Card>
            <CardHeader>
              <CardTitle>
                3. Validation Report ({validation.validRows.length} valid ·{" "}
                {validation.errors.length} error(s))
              </CardTitle>
              <Button
                type="button"
                variant="accent"
                disabled={!canConfirm || importMutation.isPending}
                onClick={() => importMutation.mutate(validation.validRows)}
              >
                {importMutation.isPending
                  ? "Importing..."
                  : `Confirm Import (${validation.validRows.length} Rows)`}
              </Button>
            </CardHeader>
            <CardContent className="space-y-4">
              {validation.errors.length > 0 ? (
                <div className="space-y-2">
                  <div className="rounded-xl border border-[#DC2626]/30 bg-[#DC2626]/10 text-[#DC2626] p-3 text-xs font-medium flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    Import blocked: fix all {validation.errors.length} validation error(s) before committing. Rows with errors are never published.
                  </div>
                  <div className="overflow-x-auto border border-[var(--admin-border)] rounded-xl">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead className="bg-[var(--admin-card-subtle)] border-b border-[var(--admin-border)]">
                        <tr>
                          <th className="py-2 px-3">Row #</th>
                          <th className="py-2 px-3">SKU</th>
                          <th className="py-2 px-3">Field</th>
                          <th className="py-2 px-3">Validation Error</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[var(--admin-border)]">
                        {validation.errors.map((err, i) => (
                          <tr key={i}>
                            <td className="py-2 px-3 font-semibold tabular-nums">
                              Row {err.rowNumber}
                            </td>
                            <td className="py-2 px-3 font-mono">{err.sku}</td>
                            <td className="py-2 px-3">{err.field}</td>
                            <td className="py-2 px-3 text-[#DC2626]">{err.message}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              ) : (
                <div className="overflow-x-auto border border-[var(--admin-border)] rounded-xl">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead className="bg-[var(--admin-card-subtle)] border-b border-[var(--admin-border)]">
                      <tr>
                        <th className="py-2 px-3">SKU</th>
                        <th className="py-2 px-3">Product</th>
                        <th className="py-2 px-3">Category</th>
                        <th className="py-2 px-3">Option</th>
                        <th className="py-2 px-3 text-right">Price (Rs)</th>
                        <th className="py-2 px-3 text-right">Stock</th>
                        <th className="py-2 px-3">HSN / GST</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--admin-border)]">
                      {validation.validRows.map((r) => (
                        <tr key={r.sku}>
                          <td className="py-2 px-3 font-mono">{r.sku}</td>
                          <td className="py-2 px-3 font-medium">
                            {r.brand} · {r.productName}
                          </td>
                          <td className="py-2 px-3 capitalize">{r.category}</td>
                          <td className="py-2 px-3">
                            {r.colour} / {r.sizeOrSpec}
                          </td>
                          <td className="py-2 px-3 text-right tabular-nums">
                            {r.priceRs.toLocaleString("en-IN")}
                          </td>
                          <td className="py-2 px-3 text-right tabular-nums">{r.stockQty}</td>
                          <td className="py-2 px-3 tabular-nums">
                            {r.hsnCode} ({r.gstRatePercent}%)
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        )}
      </div>
    </AdminShell>
  );
}
