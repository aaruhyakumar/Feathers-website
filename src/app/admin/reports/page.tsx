"use client";

import React, { useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { useQuery } from "@tanstack/react-query";
import { Download, FileSpreadsheet } from "lucide-react";
import { getAdminApiClient } from "@/lib/api/client";
import { formatRs } from "@/lib/format";
import { csvCell, escapeXml } from "@/lib/security/sanitize";
import { useAdminAuth } from "@/components/admin/AdminProviders";
import { AdminShell } from "@/components/admin/AdminShell";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";

const ReportsCharts = dynamic(
  () => import("@/components/admin/ReportsCharts"),
  {
    ssr: false,
    loading: () => <Skeleton className="h-[260px] w-full rounded-2xl" />,
  }
);

function downloadFile(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export default function AdminReportsPage() {
  const { user, permissions } = useAdminAuth();
  const api = useMemo(() => getAdminApiClient(), []);

  const [fromDate, setFromDate] = useState("2026-11-10");
  const [toDate, setToDate] = useState("2026-12-12");
  const [tab, setTab] = useState<
    "sales" | "gst" | "stock" | "profit" | "reconcile"
  >("sales");

  const { data, isLoading } = useQuery({
    queryKey: ["admin-reports", fromDate, toDate],
    queryFn: () => api.reports.getSummary(fromDate, toDate),
    enabled: Boolean(user && permissions?.canViewReports),
  });

  const exportCsv = () => {
    if (!data) return;
    const rows = [
      ["HSN", "Rate%", "B2B", "B2C", "Taxable", "CGST", "SGST", "IGST", "CreditNotes"].join(","),
      ...data.gstSummaryByHsn.map((g) =>
        [
          csvCell(g.hsnCode),
          csvCell(g.gstRatePercent),
          csvCell(g.b2bCount),
          csvCell(g.b2cCount),
          csvCell(formatRs(g.taxablePaise)),
          csvCell(formatRs(g.cgstPaise)),
          csvCell(formatRs(g.sgstPaise)),
          csvCell(formatRs(g.igstPaise)),
          csvCell(formatRs(g.creditNotesPaise)),
        ].join(",")
      ),
    ].join("\n");
    downloadFile("feathers-gst-sales-report.csv", rows, "text/csv;charset=utf-8;");
  };

  const exportExcelXml = () => {
    if (!data) return;
    const rowsXml = data.salesByCategory
      .map(
        (c) =>
          `<Row><Cell><Data ss:Type="String">${escapeXml(c.category)}</Data></Cell><Cell><Data ss:Type="Number">${escapeXml(c.units)}</Data></Cell><Cell><Data ss:Type="Number">${escapeXml((c.revenuePaise / 100).toFixed(2))}</Data></Cell></Row>`
      )
      .join("");
    const xml = `<?xml version="1.0"?><Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet"><Worksheet ss:Name="SalesByCategory"><Table><Row><Cell><Data ss:Type="String">Category</Data></Cell><Cell><Data ss:Type="String">Units</Data></Cell><Cell><Data ss:Type="String">Revenue (INR)</Data></Cell></Row>${rowsXml}</Table></Worksheet></Workbook>`;
    downloadFile("feathers-reports.xls", xml, "application/vnd.ms-excel");
  };

  const exportTallyXml = () => {
    if (!data) return;
    const vouchers = data.salesByDay
      .map(
        (d, idx) =>
          `<TALLYMESSAGE><VOUCHER VCHTYPE="Sales" ACTION="Create"><DATE>202612${String((idx % 28) + 1).padStart(2, "0")}</DATE><NARRATION>Feathers Daily Sales ${escapeXml(d.date)} (${escapeXml(d.orders)} orders)</NARRATION><AMOUNT>${escapeXml((d.revenuePaise / 100).toFixed(2))}</AMOUNT></VOUCHER></TALLYMESSAGE>`
      )
      .join("");
    const tally = `<ENVELOPE><HEADER><TALLYREQUEST>Import Data</TALLYREQUEST></HEADER><BODY><IMPORTDATA><REQUESTDESC><REPORTNAME>Vouchers</REPORTNAME></REQUESTDESC><REQUESTDATA>${vouchers}</REQUESTDATA></IMPORTDATA></BODY></ENVELOPE>`;
    downloadFile("feathers-tally-vouchers.xml", tally, "application/xml");
  };

  if (user && !permissions?.canViewReports) {
    return (
      <AdminShell title="Reports" subtitle="Reports are not enabled for Staff accounts.">
        <div className="admin-card p-8 text-center text-sm text-[var(--admin-muted)]">
          Permission required: Reports &amp; GST registers are restricted to Viewer, Manager, and Owner roles.
        </div>
      </AdminShell>
    );
  }

  return (
    <AdminShell
      title="Reports & GST Exports"
      subtitle="Sales breakdown, B2B/B2C GST HSN summary, stock valuation, profitability, and settlement reconciliation."
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <Button type="button" variant="outline" size="sm" onClick={exportCsv}>
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </Button>
          <Button type="button" variant="outline" size="sm" onClick={exportExcelXml}>
            <FileSpreadsheet className="w-3.5 h-3.5" />
            Excel (.xls)
          </Button>
          <Button type="button" variant="accent" size="sm" onClick={exportTallyXml}>
            Tally XML Export
          </Button>
        </div>
      }
    >
      <div className="space-y-5 admin-fade-in">
        {/* Controls & Tab Strip */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1 rounded-xl border border-[var(--admin-border)] bg-[var(--admin-card)] p-1">
            {(
              [
                ["sales", "Sales"],
                ["gst", "GST Summary"],
                ["stock", "Stock & Dead Stock"],
                ["profit", "Profitability"],
                ["reconcile", "Settlements"],
              ] as const
            ).map(([k, label]) => (
              <button
                key={k}
                type="button"
                onClick={() => setTab(k)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                  tab === k ? "bg-[#FFD60A] text-[#111111]" : "text-[var(--admin-muted)]"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 text-xs">
            <Input
              type="date"
              aria-label="From date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className="w-36"
            />
            <span>to</span>
            <Input
              type="date"
              aria-label="To date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              className="w-36"
            />
          </div>
        </div>

        {isLoading || !data ? (
          <Skeleton className="h-64 w-full rounded-2xl" />
        ) : (
          <>
            {/* Top Metrics */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <Card>
                <CardContent className="space-y-1">
                  <div className="text-xs text-[var(--admin-muted)]">Gross Sales</div>
                  <div className="admin-stat-number">{formatRs(data.grossRevenuePaise)}</div>
                  <div className="text-xs text-[var(--admin-muted)] tabular-nums">
                    {data.ordersCount} orders
                  </div>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="space-y-1">
                  <div className="text-xs text-[var(--admin-muted)]">Net Taxable Sales</div>
                  <div className="admin-stat-number">{formatRs(data.netRevenuePaise)}</div>
                  <div className="text-xs text-[var(--admin-muted)] tabular-nums">
                    AOV {formatRs(data.avgOrderValuePaise)}
                  </div>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="space-y-1">
                  <div className="text-xs text-[var(--admin-muted)]">Inventory Retail Value</div>
                  <div className="admin-stat-number">
                    {formatRs(data.stockValuationRetailPaise)}
                  </div>
                  <div className="text-xs text-[var(--admin-muted)]">Across 200 SKUs</div>
                </CardContent>
              </Card>
              <Card>
                <CardContent className="space-y-1">
                  <div className="text-xs text-[var(--admin-muted)]">Estimated Gross Profit</div>
                  <div className="admin-stat-number">
                    {data.estimatedProfitPaise !== null
                      ? formatRs(data.estimatedProfitPaise)
                      : "Redacted"}
                  </div>
                  <div className="text-xs text-[var(--admin-muted)]">
                    Cost valuation:{" "}
                    {data.stockValuationCostPaise !== null
                      ? formatRs(data.stockValuationCostPaise)
                      : "Restricted"}
                  </div>
                </CardContent>
              </Card>
            </div>

            {tab === "sales" && (
              <div className="space-y-5">
                <ReportsCharts
                  salesByDay={data.salesByDay}
                  salesByCategory={data.salesByCategory}
                />
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                  <Card>
                    <CardHeader>
                      <CardTitle>Sales by Brand</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-2 text-xs">
                      {data.salesByBrand.map((b) => (
                        <div key={b.brand} className="flex justify-between py-1.5 border-b border-[var(--admin-border)] last:border-0">
                          <span className="font-semibold">{b.brand} ({b.units} units)</span>
                          <span className="font-bold tabular-nums">{formatRs(b.revenuePaise)}</span>
                        </div>
                      ))}
                    </CardContent>
                  </Card>
                  <Card>
                    <CardHeader>
                      <CardTitle>Sales by Payment Method</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-2 text-xs">
                      {data.salesByPaymentMethod.map((m) => (
                        <div key={m.method} className="flex justify-between py-1.5 border-b border-[var(--admin-border)] last:border-0">
                          <span className="font-semibold uppercase">{m.method} ({m.orders} orders)</span>
                          <span className="font-bold tabular-nums">{formatRs(m.revenuePaise)}</span>
                        </div>
                      ))}
                    </CardContent>
                  </Card>
                </div>
              </div>
            )}

            {tab === "gst" && (
              <Card>
                <CardHeader>
                  <CardTitle>GST Summary by HSN (B2B + B2C, Credit Notes Included)</CardTitle>
                </CardHeader>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead className="bg-[var(--admin-card-subtle)] border-y border-[var(--admin-border)]">
                      <tr>
                        <th className="py-2.5 px-4">HSN</th>
                        <th className="py-2.5 px-4">Rate</th>
                        <th className="py-2.5 px-4">B2B / B2C</th>
                        <th className="py-2.5 px-4 text-right">Taxable</th>
                        <th className="py-2.5 px-4 text-right">CGST</th>
                        <th className="py-2.5 px-4 text-right">SGST</th>
                        <th className="py-2.5 px-4 text-right">IGST</th>
                        <th className="py-2.5 px-4 text-right">Credit Notes</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--admin-border)] tabular-nums">
                      {data.gstSummaryByHsn.map((row) => (
                        <tr key={row.hsnCode}>
                          <td className="py-3 px-4 font-mono font-semibold">{row.hsnCode}</td>
                          <td className="py-3 px-4">{row.gstRatePercent}%</td>
                          <td className="py-3 px-4">
                            {row.b2bCount} / {row.b2cCount}
                          </td>
                          <td className="py-3 px-4 text-right">{formatRs(row.taxablePaise)}</td>
                          <td className="py-3 px-4 text-right">{formatRs(row.cgstPaise)}</td>
                          <td className="py-3 px-4 text-right">{formatRs(row.sgstPaise)}</td>
                          <td className="py-3 px-4 text-right">{formatRs(row.igstPaise)}</td>
                          <td className="py-3 px-4 text-right text-[#DC2626]">
                            -{formatRs(row.creditNotesPaise)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Card>
            )}

            {tab === "stock" && (
              <Card>
                <CardHeader>
                  <CardTitle>Slow / Dead Stock Inventory (No Sales in Period)</CardTitle>
                </CardHeader>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead className="bg-[var(--admin-card-subtle)] border-y border-[var(--admin-border)]">
                      <tr>
                        <th className="py-2.5 px-4">Product</th>
                        <th className="py-2.5 px-4">Brand</th>
                        <th className="py-2.5 px-4 text-right">Stock Units</th>
                        <th className="py-2.5 px-4 text-right">Retail Tied Capital</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--admin-border)] tabular-nums">
                      {data.deadStockProducts.length === 0 ? (
                        <tr>
                          <td colSpan={4} className="py-6 text-center text-[var(--admin-muted)]">
                            All stocked products recorded movement during this period.
                          </td>
                        </tr>
                      ) : (
                        data.deadStockProducts.map((d) => (
                          <tr key={d.productId}>
                            <td className="py-2.5 px-4 font-semibold">{d.name}</td>
                            <td className="py-2.5 px-4">{d.brand}</td>
                            <td className="py-2.5 px-4 text-right">{d.stockTotal}</td>
                            <td className="py-2.5 px-4 text-right font-semibold">
                              {formatRs(d.retailValuePaise)}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </Card>
            )}

            {tab === "profit" && (
              <Card>
                <CardHeader>
                  <CardTitle>Profitability by Item</CardTitle>
                </CardHeader>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead className="bg-[var(--admin-card-subtle)] border-y border-[var(--admin-border)]">
                      <tr>
                        <th className="py-2.5 px-4">Product</th>
                        <th className="py-2.5 px-4 text-right">Units</th>
                        <th className="py-2.5 px-4 text-right">Revenue</th>
                        <th className="py-2.5 px-4 text-right">Cost</th>
                        <th className="py-2.5 px-4 text-right">Profit</th>
                        <th className="py-2.5 px-4 text-right">Margin</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--admin-border)] tabular-nums">
                      {data.profitabilityByItem.map((p) => (
                        <tr key={p.productId}>
                          <td className="py-2.5 px-4 font-semibold">{p.name}</td>
                          <td className="py-2.5 px-4 text-right">{p.unitsSold}</td>
                          <td className="py-2.5 px-4 text-right">{formatRs(p.revenuePaise)}</td>
                          <td className="py-2.5 px-4 text-right">
                            {p.costPaise !== null ? formatRs(p.costPaise) : "Restricted"}
                          </td>
                          <td className="py-2.5 px-4 text-right font-semibold text-[#16A34A]">
                            {p.profitPaise !== null ? formatRs(p.profitPaise) : "Restricted"}
                          </td>
                          <td className="py-2.5 px-4 text-right">
                            {p.marginPercent !== null ? `${p.marginPercent}%` : "—"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Card>
            )}

            {tab === "reconcile" && (
              <Card>
                <CardHeader>
                  <CardTitle>Payment Gateway Settlement Reconciliation</CardTitle>
                </CardHeader>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead className="bg-[var(--admin-card-subtle)] border-y border-[var(--admin-border)]">
                      <tr>
                        <th className="py-2.5 px-4">Settlement Date</th>
                        <th className="py-2.5 px-4 text-right">Website Paid</th>
                        <th className="py-2.5 px-4 text-right">Gateway Settled</th>
                        <th className="py-2.5 px-4 text-right">Fee</th>
                        <th className="py-2.5 px-4 text-right">Variance</th>
                        <th className="py-2.5 px-4">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--admin-border)] tabular-nums">
                      {data.settlementReconciliation.map((s) => (
                        <tr key={s.date}>
                          <td className="py-2.5 px-4 font-semibold">{s.date}</td>
                          <td className="py-2.5 px-4 text-right">{formatRs(s.gatewayPaidPaise)}</td>
                          <td className="py-2.5 px-4 text-right">{formatRs(s.settledPaise)}</td>
                          <td className="py-2.5 px-4 text-right">{formatRs(s.gatewayFeePaise)}</td>
                          <td className="py-2.5 px-4 text-right font-semibold">
                            {formatRs(s.variancePaise)}
                          </td>
                          <td className="py-2.5 px-4">
                            <StatusBadge
                              status={s.status === "matched" ? "paid" : "pending"}
                              labelOverride={s.status === "matched" ? "Matched" : "Variance Flagged"}
                            />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Card>
            )}
          </>
        )}
      </div>
    </AdminShell>
  );
}
