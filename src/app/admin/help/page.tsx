"use client";

import React from "react";
import { ROLE_PERMISSIONS } from "@/config/admin";
import { AdminShell } from "@/components/admin/AdminShell";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default function AdminHelpPage() {
  return (
    <AdminShell
      title="Operations Guide & Shortcuts"
      subtitle="Keyboard shortcuts and RBAC permission boundaries."
    >
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 admin-fade-in">
        <Card>
          <CardHeader>
            <CardTitle>Keyboard Shortcuts</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-xs">
            <div className="flex justify-between py-1.5 border-b border-[var(--admin-border)]">
              <span>Global Command Palette</span>
              <kbd className="px-2 py-0.5 rounded border border-[var(--admin-border)] font-mono">Ctrl / Cmd + K</kbd>
            </div>
            <div className="flex justify-between py-1.5">
              <span>Collapse / Expand Sidebar</span>
              <kbd className="px-2 py-0.5 rounded border border-[var(--admin-border)] font-mono">Ctrl / Cmd + B</kbd>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Role-Based Access Matrix</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2.5 text-xs">
            {Object.entries(ROLE_PERMISSIONS).map(([role, perm]) => (
              <div
                key={role}
                className="rounded-xl border border-[var(--admin-border)] p-3 flex justify-between items-center gap-3"
              >
                <div>
                  <div className="font-semibold">
                    {perm.label} {perm.requires2fa ? "(2FA Required)" : ""}
                  </div>
                  <div className="text-[11px] text-[var(--admin-muted)] mt-0.5">
                    Prices: {perm.canEditPrices ? "Yes" : "No"} · Cost/Profit:{" "}
                    {perm.canViewCostAndProfit ? "Yes" : "Hidden"} · Refund Cap:{" "}
                    {perm.maxRefundPaise === null
                      ? "Unlimited"
                      : perm.maxRefundPaise === 0
                        ? "None"
                        : "Rs 2,000.00"}
                  </div>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </AdminShell>
  );
}
