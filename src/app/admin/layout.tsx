import React, { Suspense } from "react";
import "./admin.css";
import { AdminProviders } from "@/components/admin/AdminProviders";

export default function AdminRootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#F4F5F7] flex items-center justify-center text-sm text-[#5B6068]">
          Loading Feathers Admin...
        </div>
      }
    >
      <AdminProviders>{children}</AdminProviders>
    </Suspense>
  );
}
