"use client";

import React, { useMemo, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  Boxes,
  CalendarDays,
  ChevronRight,
  IndianRupee,
  Minus,
  PackageCheck,
  ShoppingBag,
  Trophy,
  Truck,
} from "lucide-react";
import { getAdminApiClient } from "@/lib/api/client";
import type {
  DashboardChartRange,
  DashboardStatMetric,
} from "@/lib/api/types";
import { formatAdminDate, formatRs } from "@/lib/format";
import { useAdminAuth } from "@/components/admin/AdminProviders";
import { AdminShell } from "@/components/admin/AdminShell";
import { CountUpNumber } from "@/components/admin/CountUpNumber";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

const DashboardSalesChart = dynamic(
  () => import("@/components/admin/DashboardSalesChart"),
  {
    ssr: false,
    loading: () => <Skeleton className="h-[270px] w-full rounded-xl" />,
  }
);

const RANGE_OPTIONS: Array<{ value: DashboardChartRange; label: string }> = [
  { value: "day", label: "Day" },
  { value: "week", label: "Week" },
  { value: "month", label: "Month" },
];

function TrendPill({
  metric,
  invertPolarity = false,
}: {
  metric: DashboardStatMetric;
  invertPolarity?: boolean;
}) {
  const isPositiveGood = invertPolarity
    ? metric.deltaPercent < 0
    : metric.deltaPercent > 0;
  const isNegativeBad = invertPolarity
    ? metric.deltaPercent > 0
    : metric.deltaPercent < 0;

  const toneClass =
    metric.deltaPercent === 0
      ? "text-[var(--admin-muted)] bg-[var(--admin-card-subtle)]"
      : isPositiveGood
      ? "text-[#16A34A] bg-[#16A34A]/10"
      : isNegativeBad
      ? "text-[#DC2626] bg-[#DC2626]/10"
      : "text-[var(--admin-muted)] bg-[var(--admin-card-subtle)]";

  const sign = metric.deltaPercent > 0 ? "+" : "";
  const Icon =
    metric.trend === "up"
      ? ArrowUpRight
      : metric.trend === "down"
      ? ArrowDownRight
      : Minus;

  return (
    <span
      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold tabular-nums ${toneClass}`}
    >
      <Icon className="w-3 h-3 shrink-0" aria-hidden="true" />
      <span>{sign}{metric.deltaPercent}% vs yesterday</span>
    </span>
  );
}

export default function AdminDashboardPage() {
  const { user, permissions } = useAdminAuth();
  const router = useRouter();
  const api = useMemo(() => getAdminApiClient(), []);
  const [range, setRange] = useState<DashboardChartRange>("week");

  const canView = Boolean(permissions?.canViewDashboard);

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ["admin-dashboard", range],
    queryFn: () => api.dashboard.getSummary(range),
    enabled: Boolean(user && canView),
  });

  if (user && !canView) {
    return (
      <AdminShell
        title={`Welcome back, ${user.name}`}
        subtitle="Your account role is scoped to operational reports."
      >
        <Card className="admin-fade-in">
          <CardContent className="py-10 text-center space-y-4">
            <p className="text-sm text-[var(--admin-muted)] max-w-md mx-auto">
              Viewer accounts can inspect GST, sales, stock valuation, and
              settlement reconciliation reports without modifying orders or
              inventory.
            </p>
            <Button
              type="button"
              variant="accent"
              onClick={() => router.push("/admin/reports")}
            >
              Open Reports
              <ArrowRight className="w-4 h-4" />
            </Button>
          </CardContent>
        </Card>
      </AdminShell>
    );
  }

  const attentionCount =
    data?.attentionItems.reduce((sum, item) => sum + item.count, 0) ?? 0;

  const summarySubtitle = data
    ? `${data.todayOrders.value} new orders today · ${data.ordersToShip.value} orders awaiting shipment · ${attentionCount} item(s) need attention.`
    : "Loading today's shop and online store summary...";

  const rangeRevenueTotal =
    data?.chartSeries.reduce((sum, pt) => sum + pt.revenuePaise, 0) ?? 0;
  const rangeOrdersTotal =
    data?.chartSeries.reduce((sum, pt) => sum + pt.orders, 0) ?? 0;

  return (
    <AdminShell
      title={`Welcome back, ${user?.name ?? "Team"}`}
      subtitle={summarySubtitle}
      actions={
        <>
          {permissions?.canManageOrders && (
            <Link href="/admin/orders">
              <Button type="button" variant="outline" size="sm">
                View Orders
              </Button>
            </Link>
          )}
          {permissions?.canManageProducts && (
            <Link href="/admin/products">
              <Button type="button" variant="accent" size="sm">
                Catalogue
              </Button>
            </Link>
          )}
        </>
      }
    >
      {error ? (
        <Card className="admin-fade-in">
          <CardContent className="py-10 text-center space-y-3">
            <p className="text-sm font-medium text-[#DC2626]">
              Failed to load dashboard metrics: {(error as Error).message}
            </p>
            <Button type="button" variant="outline" onClick={() => refetch()}>
              Retry
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-6 admin-fade-in">
          {/* 4 KPI Stat Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <Card>
              <CardContent className="space-y-2.5">
                <div className="flex items-center justify-between text-xs font-medium text-[var(--admin-muted)]">
                  <span>New orders today</span>
                  <ShoppingBag className="w-4 h-4" aria-hidden="true" />
                </div>
                {isLoading || !data ? (
                  <Skeleton className="h-9 w-24" />
                ) : (
                  <div className="admin-stat-number text-[var(--admin-text)]">
                    <CountUpNumber value={data.todayOrders.value} />
                  </div>
                )}
                {isLoading || !data ? (
                  <Skeleton className="h-5 w-32" />
                ) : (
                  <TrendPill metric={data.todayOrders} />
                )}
              </CardContent>
            </Card>

            <Card>
              <CardContent className="space-y-2.5">
                <div className="flex items-center justify-between text-xs font-medium text-[var(--admin-muted)]">
                  <span>Revenue today</span>
                  <IndianRupee className="w-4 h-4" aria-hidden="true" />
                </div>
                {isLoading || !data ? (
                  <Skeleton className="h-9 w-40" />
                ) : (
                  <div className="admin-stat-number text-[var(--admin-text)]">
                    <CountUpNumber
                      value={data.todayRevenue.value}
                      formatter={(n) => formatRs(n)}
                    />
                  </div>
                )}
                {isLoading || !data ? (
                  <Skeleton className="h-5 w-32" />
                ) : (
                  <TrendPill metric={data.todayRevenue} />
                )}
              </CardContent>
            </Card>

            <Card>
              <CardContent className="space-y-2.5">
                <div className="flex items-center justify-between text-xs font-medium text-[var(--admin-muted)]">
                  <span>Orders to ship</span>
                  <PackageCheck className="w-4 h-4" aria-hidden="true" />
                </div>
                {isLoading || !data ? (
                  <Skeleton className="h-9 w-20" />
                ) : (
                  <div className="admin-stat-number text-[var(--admin-text)]">
                    <CountUpNumber value={data.ordersToShip.value} />
                  </div>
                )}
                {isLoading || !data ? (
                  <Skeleton className="h-5 w-32" />
                ) : (
                  <TrendPill metric={data.ordersToShip} invertPolarity />
                )}
              </CardContent>
            </Card>

            <Card>
              <CardContent className="space-y-2.5">
                <div className="flex items-center justify-between text-xs font-medium text-[var(--admin-muted)]">
                  <span>Low-stock items</span>
                  <Boxes className="w-4 h-4" aria-hidden="true" />
                </div>
                {isLoading || !data ? (
                  <Skeleton className="h-9 w-20" />
                ) : (
                  <div className="admin-stat-number text-[var(--admin-text)]">
                    <CountUpNumber value={data.lowStockItems.value} />
                  </div>
                )}
                {isLoading || !data ? (
                  <Skeleton className="h-5 w-32" />
                ) : (
                  <TrendPill metric={data.lowStockItems} invertPolarity />
                )}
              </CardContent>
            </Card>
          </div>

          {/* Sales Overview Chart + Needs Attention Panel */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <Card className="lg:col-span-8">
              <CardHeader className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <CardTitle>Sales overview</CardTitle>
                  <p className="text-xs text-[var(--admin-muted)] mt-1 tabular-nums">
                    {isLoading || !data
                      ? "Loading chart..."
                      : `${formatRs(rangeRevenueTotal)} across ${rangeOrdersTotal} order(s)`}
                  </p>
                </div>

                <div
                  role="group"
                  aria-label="Sales overview timeframe"
                  className="inline-flex items-center rounded-xl border border-[var(--admin-border)] bg-[var(--admin-card-subtle)] p-1 gap-1"
                >
                  {RANGE_OPTIONS.map((opt) => {
                    const active = range === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setRange(opt.value)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                          active
                            ? "bg-[#FFD60A] text-[#111111]"
                            : "text-[var(--admin-muted)] hover:text-[var(--admin-text)]"
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </CardHeader>

              <CardContent>
                {isLoading || !data ? (
                  <Skeleton className="h-[270px] w-full rounded-xl" />
                ) : (
                  <DashboardSalesChart data={data.chartSeries} />
                )}
              </CardContent>
            </Card>

            <Card className="lg:col-span-4 flex flex-col">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <AlertTriangle
                    className="w-4 h-4 text-[#D97706]"
                    aria-hidden="true"
                  />
                  Needs attention
                </CardTitle>
                <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-[var(--admin-card-subtle)] border border-[var(--admin-border)] tabular-nums">
                  {attentionCount}
                </span>
              </CardHeader>

              <CardContent className="flex-1 space-y-2.5">
                {isLoading || !data ? (
                  Array.from({ length: 5 }).map((_, i) => (
                    <Skeleton key={i} className="h-14 w-full rounded-xl" />
                  ))
                ) : (
                  data.attentionItems.map((item) => {
                    const pillColor =
                      item.count === 0
                        ? "bg-[#16A34A]/10 text-[#16A34A]"
                        : item.severity === "red"
                        ? "bg-[#DC2626]/10 text-[#DC2626]"
                        : item.severity === "amber"
                        ? "bg-[#D97706]/10 text-[#D97706]"
                        : "bg-[#2563EB]/10 text-[#2563EB]";

                    return (
                      <Link
                        key={item.id}
                        href={item.href}
                        className="flex items-center justify-between gap-3 rounded-xl border border-[var(--admin-border)] px-3.5 py-2.5 hover:bg-[var(--admin-card-subtle)] transition-colors group"
                      >
                        <div className="min-w-0">
                          <div className="text-[13px] font-semibold text-[var(--admin-text)] truncate">
                            {item.title}
                          </div>
                          <div className="text-[11px] text-[var(--admin-muted)] truncate">
                            {item.detail}
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <span
                            className={`px-2 py-0.5 rounded-full text-xs font-bold tabular-nums ${pillColor}`}
                          >
                            {item.count}
                          </span>
                          <ChevronRight
                            className="w-4 h-4 text-[var(--admin-muted)] group-hover:text-[var(--admin-text)]"
                            aria-hidden="true"
                          />
                        </div>
                      </Link>
                    );
                  })
                )}
              </CardContent>
            </Card>
          </div>

          {/* Recent Orders (Last 10) */}
          <Card>
            <CardHeader className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <CardTitle>Recent orders</CardTitle>
                <p className="text-xs text-[var(--admin-muted)] mt-0.5">
                  Latest 10 online and counter orders — click any row to inspect
                  order details
                </p>
              </div>
              <Link href="/admin/orders">
                <Button type="button" variant="outline" size="sm">
                  All orders
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </Button>
              </Link>
            </CardHeader>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead className="bg-[var(--admin-card-subtle)] border-y border-[var(--admin-border)]">
                  <tr>
                    <th className="py-2.5 px-3 xl:px-4 text-xs font-semibold text-[var(--admin-muted)]">
                      Order #
                    </th>
                    <th className="py-2.5 px-3 xl:px-4 text-xs font-semibold text-[var(--admin-muted)]">
                      Customer
                    </th>
                    <th className="py-2.5 px-3 xl:px-4 text-xs font-semibold text-[var(--admin-muted)]">
                      Items
                    </th>
                    <th className="py-2.5 px-3 xl:px-4 text-xs font-semibold text-[var(--admin-muted)] text-right">
                      Amount
                    </th>
                    <th className="py-2.5 px-3 xl:px-4 text-xs font-semibold text-[var(--admin-muted)]">
                      Payment
                    </th>
                    <th className="py-2.5 px-3 xl:px-4 text-xs font-semibold text-[var(--admin-muted)]">
                      Order status
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--admin-border)] text-[13px]">
                  {isLoading || !data
                    ? Array.from({ length: 6 }).map((_, idx) => (
                        <tr key={idx}>
                          <td className="py-3 px-4" colSpan={6}>
                            <Skeleton className="h-5 w-full" />
                          </td>
                        </tr>
                      ))
                    : data.recentOrders.map((order) => (
                        <tr
                          key={order.id}
                          tabIndex={0}
                          onClick={() =>
                            router.push(`/admin/orders/${order.id}`)
                          }
                          onKeyDown={(e) => {
                            if (e.key === "Enter" || e.key === " ") {
                              e.preventDefault();
                              router.push(`/admin/orders/${order.id}`);
                            }
                          }}
                          className="cursor-pointer hover:bg-[var(--admin-card-subtle)] focus-visible:outline-none focus-visible:bg-[var(--admin-card-subtle)] transition-colors"
                        >
                          <td className="py-3 px-3 xl:px-4 font-semibold text-[var(--admin-text)] tabular-nums whitespace-nowrap">
                            <div>{order.orderNumber}</div>
                            <div className="text-[11px] font-normal text-[var(--admin-muted)]">
                              {formatAdminDate(order.createdAt)}
                            </div>
                          </td>
                          <td className="py-3 px-3 xl:px-4">
                            <div className="font-medium text-[var(--admin-text)] whitespace-nowrap">
                              {order.customerName}
                            </div>
                            <div className="text-[11px] text-[var(--admin-muted)] whitespace-nowrap">
                              {order.city} · {order.paymentMethod.toUpperCase()}
                            </div>
                          </td>
                          <td className="py-3 px-3 xl:px-4 text-[var(--admin-text)] max-w-[190px] xl:max-w-[260px]">
                            <div className="truncate">
                              {order.items[0]?.productName ?? "Badminton gear"}
                            </div>
                            <div className="text-[11px] text-[var(--admin-muted)] tabular-nums">
                              {order.itemsCount} item(s)
                            </div>
                          </td>
                          <td className="py-3 px-3 xl:px-4 text-right font-semibold text-[var(--admin-text)] tabular-nums whitespace-nowrap">
                            {formatRs(order.totalPaise)}
                          </td>
                          <td className="py-3 px-3 xl:px-4 whitespace-nowrap">
                            <StatusBadge status={order.paymentStatus} />
                          </td>
                          <td className="py-3 px-3 xl:px-4 whitespace-nowrap">
                            <StatusBadge status={order.status} />
                          </td>
                        </tr>
                      ))}
                </tbody>
              </table>
            </div>
          </Card>

          {/* Bottom 3 Panels: Top Sellers, Today's Shipments, Upcoming Tournament */}
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
            {/* Top Sellers This Week */}
            <Card>
              <CardHeader className="flex flex-row items-center justify-between gap-2">
                <CardTitle>Top sellers this week</CardTitle>
                <Link
                  href="/admin/products"
                  className="text-xs font-medium text-[var(--admin-muted)] hover:text-[var(--admin-text)]"
                >
                  Catalogue
                </Link>
              </CardHeader>
              <CardContent className="space-y-3">
                {isLoading || !data ? (
                  Array.from({ length: 4 }).map((_, i) => (
                    <Skeleton key={i} className="h-12 w-full rounded-xl" />
                  ))
                ) : data.topSellersWeek.length === 0 ? (
                  <p className="text-xs text-[var(--admin-muted)] py-4 text-center">
                    No completed orders recorded in the last 7 days.
                  </p>
                ) : (
                  data.topSellersWeek.map((seller, idx) => (
                    <div
                      key={seller.productId}
                      className="flex items-center justify-between gap-3 rounded-xl border border-[var(--admin-border)] px-3 py-2.5"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="w-6 h-6 rounded-lg bg-[#FFD60A] text-[#111111] flex items-center justify-center text-xs font-bold shrink-0 tabular-nums">
                          {idx + 1}
                        </span>
                        <div className="min-w-0">
                          <div className="text-[13px] font-medium text-[var(--admin-text)] truncate">
                            {seller.name}
                          </div>
                          <div className="text-[11px] text-[var(--admin-muted)] capitalize">
                            {seller.brand} · {seller.unitsSold} sold
                          </div>
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="text-[13px] font-semibold text-[var(--admin-text)] tabular-nums">
                          {formatRs(seller.revenuePaise)}
                        </div>
                        <div className="text-[11px] text-[var(--admin-muted)] tabular-nums">
                          {seller.stockTotal} in stock
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>

            {/* Today's Shipments */}
            <Card>
              <CardHeader className="flex flex-row items-center justify-between gap-2">
                <CardTitle className="flex items-center gap-2">
                  <Truck className="w-4 h-4" aria-hidden="true" />
                  Today&apos;s shipments
                </CardTitle>
                <Link
                  href="/admin/orders?status=shipped"
                  className="text-xs font-medium text-[var(--admin-muted)] hover:text-[var(--admin-text)]"
                >
                  Dispatch queue
                </Link>
              </CardHeader>
              <CardContent className="space-y-3">
                {isLoading || !data ? (
                  Array.from({ length: 4 }).map((_, i) => (
                    <Skeleton key={i} className="h-12 w-full rounded-xl" />
                  ))
                ) : data.todaysShipments.length === 0 ? (
                  <p className="text-xs text-[var(--admin-muted)] py-4 text-center">
                    No packed or dispatched shipments yet today.
                  </p>
                ) : (
                  data.todaysShipments.map((shp) => (
                    <Link
                      key={shp.id}
                      href={`/admin/orders/${shp.id}`}
                      className="flex items-center justify-between gap-3 rounded-xl border border-[var(--admin-border)] px-3 py-2.5 hover:bg-[var(--admin-card-subtle)] transition-colors"
                    >
                      <div className="min-w-0">
                        <div className="text-[13px] font-semibold text-[var(--admin-text)] tabular-nums truncate">
                          {shp.orderNumber} · {shp.customerName}
                        </div>
                        <div className="text-[11px] text-[var(--admin-muted)] truncate">
                          {shp.courier}
                          {shp.trackingNumber
                            ? ` · ${shp.trackingNumber}`
                            : ` · ${shp.city}`}
                        </div>
                      </div>
                      <StatusBadge status={shp.status} />
                    </Link>
                  ))
                )}
              </CardContent>
            </Card>

            {/* Upcoming Tournament */}
            <Card className="flex flex-col">
              <CardHeader className="flex flex-row items-center justify-between gap-2">
                <CardTitle className="flex items-center gap-2">
                  <Trophy
                    className="w-4 h-4 text-[#D97706]"
                    aria-hidden="true"
                  />
                  Upcoming tournament
                </CardTitle>
                <Link
                  href="/admin/tournaments"
                  className="text-xs font-medium text-[var(--admin-muted)] hover:text-[var(--admin-text)]"
                >
                  Manage
                </Link>
              </CardHeader>
              <CardContent className="flex-1 flex flex-col justify-between gap-4">
                {isLoading || !data ? (
                  <Skeleton className="h-44 w-full rounded-xl" />
                ) : !data.upcomingTournament ? (
                  <p className="text-xs text-[var(--admin-muted)] py-6 text-center">
                    No upcoming tournaments scheduled.
                  </p>
                ) : (
                  <>
                    <div className="space-y-3">
                      <div>
                        <div className="text-base font-semibold text-[var(--admin-text)]">
                          {data.upcomingTournament.title}
                        </div>
                        <div className="text-xs text-[var(--admin-muted)] mt-1 flex items-center gap-1.5">
                          <CalendarDays
                            className="w-3.5 h-3.5 shrink-0"
                            aria-hidden="true"
                          />
                          <span>
                            {formatAdminDate(
                              data.upcomingTournament.startDate
                            )}{" "}
                            · {data.upcomingTournament.venue}
                          </span>
                        </div>
                      </div>

                      <div className="rounded-xl border border-[var(--admin-border)] bg-[var(--admin-card-subtle)] p-3.5 space-y-2">
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-[var(--admin-muted)] font-medium">
                            Player Registrations
                          </span>
                          <span className="font-bold text-[var(--admin-text)] tabular-nums">
                            {data.upcomingTournament.registrationsCount} /{" "}
                            {data.upcomingTournament.capacity}
                          </span>
                        </div>
                        <div className="h-2 rounded-full bg-[var(--admin-border)] overflow-hidden">
                          <div
                            className="h-full rounded-full bg-[#FFD60A]"
                            style={{
                              width: `${Math.min(
                                100,
                                Math.round(
                                  (data.upcomingTournament.registrationsCount /
                                    data.upcomingTournament.capacity) *
                                    100
                                )
                              )}%`,
                            }}
                          />
                        </div>
                        <div className="flex items-center justify-between text-[11px] text-[var(--admin-muted)] pt-1">
                          <span>Entry Fee</span>
                          <span className="font-semibold text-[var(--admin-text)] tabular-nums">
                            {formatRs(data.upcomingTournament.entryFeePaise)}
                          </span>
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-1.5">
                        {data.upcomingTournament.categories.map((cat) => (
                          <span
                            key={cat}
                            className="px-2 py-0.5 rounded-md border border-[var(--admin-border)] text-[11px] font-medium text-[var(--admin-text)]"
                          >
                            {cat}
                          </span>
                        ))}
                      </div>
                    </div>

                    <Link href="/admin/tournaments" className="block">
                      <Button
                        type="button"
                        variant="accent"
                        className="w-full"
                      >
                        View Registrations &amp; Draws
                        <ArrowRight
                          className="w-4 h-4"
                          aria-hidden="true"
                        />
                      </Button>
                    </Link>
                  </>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      )}
    </AdminShell>
  );
}
