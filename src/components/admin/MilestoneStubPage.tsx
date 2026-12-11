"use client";

import React from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { useAdminAuth } from "@/components/admin/AdminProviders";
import { AdminShell } from "@/components/admin/AdminShell";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import type { NavPermissionKey } from "@/config/admin";

export function MilestoneStubPage({
  title,
  milestoneNumber,
  description,
  requiredPermission,
}: {
  title: string;
  milestoneNumber: number;
  description: string;
  requiredPermission?: NavPermissionKey;
}) {
  const { permissions, user } = useAdminAuth();
  const allowed =
    !requiredPermission || Boolean(permissions?.[requiredPermission]);

  return (
    <AdminShell
      title={title}
      subtitle={`Scheduled for Milestone ${milestoneNumber}`}
    >
      <Card>
        <CardContent className="py-10 space-y-4">
          {!allowed ? (
            <>
              <h2 className="text-lg font-semibold text-[#DC2626]">
                Access Restricted for Role: {user?.role}
              </h2>
              <p className="text-sm text-[var(--admin-muted)] max-w-xl">
                Your current role does not have permission to view or manage{" "}
                {title}.
              </p>
            </>
          ) : (
            <>
              <span className="inline-flex px-3 py-1 rounded-full bg-[#FFD60A] text-[#111111] text-xs font-semibold">
                Milestone {milestoneNumber}
              </span>
              <h2 className="text-xl font-semibold text-[var(--admin-text)]">
                {title} Screen
              </h2>
              <p className="text-sm text-[var(--admin-muted)] max-w-xl">
                {description}
              </p>
            </>
          )}
          <div>
            <Link href="/admin">
              <Button type="button" variant="outline" size="sm">
                <ArrowLeft className="w-3.5 h-3.5" />
                Back to Shell Preview
              </Button>
            </Link>
          </div>
        </CardContent>
      </Card>
    </AdminShell>
  );
}
