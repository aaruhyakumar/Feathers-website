"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowRight, KeyRound, Lock, ShieldCheck } from "lucide-react";
import { ADMIN_API_MODE, getAdminApiClient } from "@/lib/api/client";
import { LoginFormSchema, type LoginFormInput } from "@/lib/api/types";
import { useAdminAuth } from "@/components/admin/AdminProviders";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export default function AdminLoginPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = searchParams.get("next") || "/admin";
  const api = useMemo(() => getAdminApiClient(), []);
  const { refetchSession } = useAdminAuth();

  const [serverError, setServerError] = useState<string | null>(null);
  const [needs2fa, setNeeds2fa] = useState(false);
  const [forgotOpen, setForgotOpen] = useState(false);
  const [forgotEmail, setForgotEmail] = useState("");
  const [forgotMsg, setForgotMsg] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormInput>({
    resolver: zodResolver(LoginFormSchema),
    defaultValues: {
      email: "",
      password: "",
      totpCode: "",
    },
  });

  const onSubmit = async (values: LoginFormInput) => {
    setServerError(null);
    try {
      await api.auth.login(values);
      await refetchSession();
      const safeNext =
        nextPath === "/admin" || nextPath.startsWith("/admin/")
          ? nextPath
          : "/admin";
      router.push(safeNext);
    } catch (err) {
      const e = err as Error & { requiresTwoFactor?: boolean };
      if (e.requiresTwoFactor) setNeeds2fa(true);
      setServerError(e.message || "Sign in failed.");
    }
  };

  const fillRoleEmail = (
    role: "owner" | "manager" | "staff" | "viewer"
  ) => {
    setServerError(null);
    setValue("email", `${role}@feathersbadminton.in`);
    setValue("password", "");
    setValue("totpCode", "");
    setNeeds2fa(role === "owner");
  };

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-12 bg-[var(--admin-bg)] text-[var(--admin-text)]">
      {/* Left Brand Panel */}
      <div className="hidden lg:flex lg:col-span-5 bg-[#111111] text-white p-12 flex-col justify-between">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-[#FFD60A] text-[#111111] flex items-center justify-center font-bold text-xs">
            FB
          </div>
          <div>
            <div className="text-sm font-semibold tracking-tight">FEATHERS</div>
            <div className="text-[11px] text-[#9ca3af]">Badminton Ops</div>
          </div>
        </div>

        <div className="space-y-4">
          <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#FFD60A] text-[#111111] text-xs font-semibold">
            <ShieldCheck className="w-3.5 h-3.5" />
            Owner 2FA &amp; RBAC Protected
          </span>
          <h2 className="text-3xl font-semibold tracking-tight leading-snug">
            Run products, stock, orders, customers &amp; GST invoices in one
            place.
          </h2>
          <p className="text-sm text-[#9ca3af] leading-relaxed max-w-md">
            Built for speed on shop-floor PCs (1366×768) and tablets (1024px),
            backed by a typed API layer with 200 products, 500 orders, 80
            customers, and 3 tournaments.
          </p>
        </div>

        <div className="text-xs text-[#9ca3af]">
          5-Attempt Lockout · 30-Min Inactivity Timeout · Audit Logged
        </div>
      </div>

      {/* Right Sign-In Card */}
      <div className="lg:col-span-7 flex flex-col justify-between p-6 sm:p-12">
        <div className="flex items-center justify-between">
          <span className="lg:hidden font-semibold text-sm">
            FEATHERS · ADMIN
          </span>
          <Link
            href="/"
            className="ml-auto inline-flex items-center gap-1.5 text-xs font-medium text-[var(--admin-muted)] hover:text-[var(--admin-text)]"
          >
            Back to Storefront
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="w-full max-w-md mx-auto my-auto admin-card p-8">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[var(--admin-muted)] mb-2">
            <Lock className="w-3.5 h-3.5" />
            Admin Sign In
          </div>
          <h1 className="admin-page-title text-[var(--admin-text)] mb-1">
            Welcome back
          </h1>
          <p className="text-sm text-[var(--admin-muted)] mb-6">
            Sign in with your staff or owner account.
          </p>

          {serverError && (
            <div
              role="alert"
              className="mb-4 rounded-xl border border-[#DC2626]/30 bg-[#DC2626]/10 text-[#DC2626] px-4 py-3 text-xs font-medium"
            >
              {serverError}
            </div>
          )}

          {!forgotOpen ? (
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
              <div>
                <label
                  htmlFor="login-email"
                  className="block text-xs font-medium text-[var(--admin-text)] mb-1.5"
                >
                  Email
                </label>
                <Input
                  id="login-email"
                  type="email"
                  autoComplete="email"
                  {...register("email")}
                />
                {errors.email && (
                  <p className="text-xs text-[#DC2626] mt-1">
                    {errors.email.message}
                  </p>
                )}
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label
                    htmlFor="login-password"
                    className="block text-xs font-medium text-[var(--admin-text)]"
                  >
                    Password
                  </label>
                  <button
                    type="button"
                    onClick={() => setForgotOpen(true)}
                    className="text-xs text-[var(--admin-muted)] hover:text-[var(--admin-text)] underline"
                  >
                    Forgot password?
                  </button>
                </div>
                <Input
                  id="login-password"
                  type="password"
                  autoComplete="current-password"
                  {...register("password")}
                />
                {errors.password && (
                  <p className="text-xs text-[#DC2626] mt-1">
                    {errors.password.message}
                  </p>
                )}
              </div>

              {needs2fa && (
                <div>
                  <label
                    htmlFor="login-totp"
                    className="flex items-center gap-1.5 text-xs font-medium text-[var(--admin-text)] mb-1.5"
                  >
                    <KeyRound className="w-3.5 h-3.5" />
                    Owner 2FA Code (optional for staff)
                  </label>
                  <Input
                    id="login-totp"
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    placeholder="123456"
                    className="font-mono tracking-[0.2em]"
                    {...register("totpCode")}
                  />
                </div>
              )}

              <Button
                type="submit"
                variant="accent"
                disabled={isSubmitting}
                className="w-full h-10"
              >
                {isSubmitting ? "Signing In..." : "Sign In"}
              </Button>
            </form>
          ) : (
            <div className="space-y-4">
              <p className="text-xs text-[var(--admin-muted)]">
                Enter your staff email and we will notify the Store Owner to
                reset your access.
              </p>
              <Input
                type="email"
                value={forgotEmail}
                onChange={(e) => setForgotEmail(e.target.value)}
                placeholder="staff@feathersbadminton.in"
              />
              {forgotMsg && (
                <p className="text-xs text-[#16A34A] font-medium">{forgotMsg}</p>
              )}
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="accent"
                  className="flex-1"
                  onClick={async () => {
                    const res = await api.auth.forgotPassword(forgotEmail);
                    setForgotMsg(res.message);
                  }}
                >
                  Send Reset Request
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setForgotOpen(false)}
                >
                  Back
                </Button>
              </div>
            </div>
          )}

          {/* Role Email Hints (no secrets stored in client bundle) */}
          <div className="mt-6 pt-5 border-t border-[var(--admin-border)]">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--admin-muted)] mb-2.5">
              {ADMIN_API_MODE === "mock"
                ? "Static Preview · One-Click Demo Sign In"
                : "Select Role Account Email"}
            </div>
            <div className="grid grid-cols-4 gap-2">
              {(["owner", "manager", "staff", "viewer"] as const).map((r) => (
                <Button
                  key={r}
                  type="button"
                  variant={ADMIN_API_MODE === "mock" ? "accent" : "outline"}
                  size="sm"
                  disabled={isSubmitting}
                  onClick={async () => {
                    if (ADMIN_API_MODE === "mock" && api.auth.loginAsDemoRole) {
                      setServerError(null);
                      try {
                        await api.auth.loginAsDemoRole(r);
                        await refetchSession();
                        const safeNext =
                          nextPath === "/admin" || nextPath.startsWith("/admin/")
                            ? nextPath
                            : "/admin";
                        router.push(safeNext);
                      } catch (err) {
                        setServerError((err as Error).message);
                      }
                    } else {
                      fillRoleEmail(r);
                    }
                  }}
                  className="capitalize"
                >
                  {r}
                </Button>
              ))}
            </div>
          </div>
        </div>

        <div className="text-center text-xs text-[var(--admin-muted)]">
          Feathers Badminton · Milestone 1 Foundation
        </div>
      </div>
    </div>
  );
}
