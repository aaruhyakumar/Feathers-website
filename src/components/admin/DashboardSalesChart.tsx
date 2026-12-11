"use client";

import React from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { DashboardChartPoint } from "@/lib/api/types";
import { formatRs, formatRsWhole } from "@/lib/format";

interface DashboardSalesChartProps {
  data: DashboardChartPoint[];
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: Array<{ payload: DashboardChartPoint }>;
  label?: string;
}

function ChartTooltip({ active, payload, label }: CustomTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  const point = payload[0].payload;

  return (
    <div className="rounded-xl border border-[var(--admin-border)] bg-[var(--admin-card)] px-3.5 py-2.5 shadow-md text-xs">
      <div className="font-semibold text-[var(--admin-text)] mb-1">
        {label}
      </div>
      <div className="flex items-center justify-between gap-4 text-[var(--admin-text)]">
        <span className="text-[var(--admin-muted)]">Revenue</span>
        <span className="font-bold tabular-nums">
          {formatRs(point.revenuePaise)}
        </span>
      </div>
      <div className="flex items-center justify-between gap-4 mt-0.5 text-[var(--admin-text)]">
        <span className="text-[var(--admin-muted)]">Orders</span>
        <span className="font-semibold tabular-nums">{point.orders}</span>
      </div>
    </div>
  );
}

export default function DashboardSalesChart({
  data,
}: DashboardSalesChartProps) {
  const formatYAxis = (paise: number) => {
    if (paise === 0) return "Rs 0";
    const rs = paise / 100;
    if (rs >= 100000) return `Rs ${(rs / 100000).toFixed(1)}L`;
    if (rs >= 1000) return `Rs ${Math.round(rs / 1000)}k`;
    return formatRsWhole(paise);
  };

  return (
    <div className="h-[270px] w-full" aria-label="Sales overview bar chart">
      <ResponsiveContainer width="100%" height={270} minWidth={0}>
        <BarChart
          data={data}
          margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
        >
          <CartesianGrid
            strokeDasharray="3 3"
            vertical={false}
            stroke="var(--admin-border)"
          />
          <XAxis
            dataKey="label"
            axisLine={false}
            tickLine={false}
            tick={{ fill: "var(--admin-muted)", fontSize: 11 }}
            interval={data.length > 15 ? 4 : 0}
          />
          <YAxis
            axisLine={false}
            tickLine={false}
            width={62}
            tickFormatter={formatYAxis}
            tick={{ fill: "var(--admin-muted)", fontSize: 11 }}
          />
          <Tooltip
            cursor={{ fill: "rgba(255, 214, 10, 0.14)" }}
            content={<ChartTooltip />}
          />
          <Bar
            dataKey="revenuePaise"
            fill="#FFD60A"
            stroke="#111111"
            strokeWidth={1}
            radius={[6, 6, 0, 0]}
            maxBarSize={36}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
