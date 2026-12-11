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
import { formatRs, formatRsWhole } from "@/lib/format";

interface ReportsChartsProps {
  salesByDay: Array<{ date: string; revenuePaise: number; orders: number }>;
  salesByCategory: Array<{ category: string; revenuePaise: number; units: number }>;
}

export default function ReportsCharts({
  salesByDay,
  salesByCategory,
}: ReportsChartsProps) {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
      <div className="admin-card p-5">
        <h3 className="text-sm font-semibold mb-3">Revenue Trend</h3>
        <div className="h-[240px]">
          <ResponsiveContainer width="100%" height={240} minWidth={0}>
            <BarChart data={salesByDay}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--admin-border)" />
              <XAxis dataKey="date" tick={{ fill: "var(--admin-muted)", fontSize: 11 }} />
              <YAxis
                tick={{ fill: "var(--admin-muted)", fontSize: 11 }}
                tickFormatter={(v) => formatRsWhole(Number(v))}
                width={75}
              />
              <Tooltip
                formatter={(v) => [formatRs(Number(v)), "Revenue"]}
                contentStyle={{
                  backgroundColor: "var(--admin-card)",
                  borderColor: "var(--admin-border)",
                  borderRadius: "12px",
                  fontSize: "12px",
                }}
              />
              <Bar dataKey="revenuePaise" fill="#FFD60A" stroke="#111111" radius={[5, 5, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="admin-card p-5">
        <h3 className="text-sm font-semibold mb-3">Revenue by Category</h3>
        <div className="h-[240px]">
          <ResponsiveContainer width="100%" height={240} minWidth={0}>
            <BarChart data={salesByCategory}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--admin-border)" />
              <XAxis dataKey="category" tick={{ fill: "var(--admin-muted)", fontSize: 11 }} />
              <YAxis
                tick={{ fill: "var(--admin-muted)", fontSize: 11 }}
                tickFormatter={(v) => formatRsWhole(Number(v))}
                width={75}
              />
              <Tooltip
                formatter={(v) => [formatRs(Number(v)), "Revenue"]}
                contentStyle={{
                  backgroundColor: "var(--admin-card)",
                  borderColor: "var(--admin-border)",
                  borderRadius: "12px",
                  fontSize: "12px",
                }}
              />
              <Bar dataKey="revenuePaise" fill="#111111" radius={[5, 5, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
