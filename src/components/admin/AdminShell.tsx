"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import {
  Activity,
  BarChart3,
  Bell,
  Boxes,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  FileText,
  HelpCircle,
  LayoutDashboard,
  LayoutTemplate,
  LogOut,
  Menu,
  Moon,
  Package,
  PanelLeftClose,
  PanelLeftOpen,
  RotateCcw,
  Search,
  Settings,
  ShoppingCart,
  Sun,
  Tag,
  Trophy,
  Truck,
  Users,
  X,
} from "lucide-react";
import { ADMIN_NAV_GROUPS, type AdminNavItem } from "@/config/admin";
import { getAdminApiClient } from "@/lib/api/client";
import { formatAdminDate } from "@/lib/format";
import { useAdminAuth } from "./AdminProviders";
import { CommandPalette } from "./CommandPalette";
import { StatusBadge } from "./StatusBadge";

function renderNavIcon(icon: AdminNavItem["icon"]) {
  const cls = "w-4 h-4 shrink-0";
  switch (icon) {
    case "dashboard":
      return <LayoutDashboard className={cls} aria-hidden="true" />;
    case "orders":
      return <ShoppingCart className={cls} aria-hidden="true" />;
    case "products":
      return <Package className={cls} aria-hidden="true" />;
    case "inventory":
      return <Boxes className={cls} aria-hidden="true" />;
    case "invoices":
      return <FileText className={cls} aria-hidden="true" />;
    case "purchasing":
      return <Truck className={cls} aria-hidden="true" />;
    case "customers":
      return <Users className={cls} aria-hidden="true" />;
    case "returns":
      return <RotateCcw className={cls} aria-hidden="true" />;
    case "coupons":
      return <Tag className={cls} aria-hidden="true" />;
    case "tournaments":
      return <Trophy className={cls} aria-hidden="true" />;
    case "content":
      return <LayoutTemplate className={cls} aria-hidden="true" />;
    case "reports":
      return <BarChart3 className={cls} aria-hidden="true" />;
    case "sync":
      return <Activity className={cls} aria-hidden="true" />;
    case "settings":
      return <Settings className={cls} aria-hidden="true" />;
    case "help":
      return <HelpCircle className={cls} aria-hidden="true" />;
  }
}

export function AdminShell({
  title,
  subtitle,
  actions,
  children,
}: {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const { user, permissions, isLoading, logout, theme, toggleTheme } =
    useAdminAuth();
  const api = useMemo(() => getAdminApiClient(), []);

  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);

  const canSearchOrAlerts = Boolean(permissions?.canViewDashboard);

  const { data: shellStatus } = useQuery({
    queryKey: ["admin-shell-status"],
    queryFn: () => api.shell.getStatus(),
    enabled: Boolean(user && canSearchOrAlerts),
  });

  // Global keyboard shortcuts: Cmd/Ctrl+K (Command Palette), Cmd/Ctrl+B (Sidebar)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        if (!canSearchOrAlerts) return;
        e.preventDefault();
        setCmdOpen((v) => !v);
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "b") {
        e.preventDefault();
        setCollapsed((v) => !v);
      } else if (e.key === "Escape") {
        setNotifOpen(false);
        setUserMenuOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [canSearchOrAlerts]);

  // Guard flash while auth session loads
  if (isLoading || !user) {
    return (
      <div className="min-h-screen bg-[var(--admin-bg)] flex items-center justify-center text-sm text-[var(--admin-muted)]">
        Verifying session...
      </div>
    );
  }

  const initials = user.name
    .split(" ")
    .map((n) => n[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  const renderSidebar = (isMobile = false) => {
    const isCollapsed = !isMobile && collapsed;
    return (
      <div className="flex flex-col h-full bg-[#111111] text-white select-none border-r border-[#242426]">
        {/* Brand Row */}
        <div
          className={
            isCollapsed
              ? "py-3 px-2 flex flex-col items-center gap-2 border-b border-[#242426]"
              : "h-16 px-4 flex items-center justify-between border-b border-[#242426]"
          }
        >
          <Link href="/admin" className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-[#FFD60A] text-[#111111] flex items-center justify-center font-bold text-xs shrink-0">
              FB
            </div>
            {!isCollapsed && (
              <div className="min-w-0">
                <div className="text-sm font-semibold tracking-tight leading-none text-white truncate">
                  FEATHERS
                </div>
                <div className="text-[11px] text-[#9ca3af] mt-0.5 truncate">
                  Badminton Ops
                </div>
              </div>
            )}
          </Link>

          {isMobile ? (
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              aria-label="Close navigation menu"
              className="p-1.5 rounded-lg text-[#9ca3af] hover:text-white hover:bg-white/10"
            >
              <X className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setCollapsed((v) => !v)}
              aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              className="p-1.5 rounded-lg text-[#9ca3af] hover:text-white hover:bg-white/10"
            >
              {collapsed ? (
                <PanelLeftOpen className="w-4 h-4" />
              ) : (
                <PanelLeftClose className="w-4 h-4" />
              )}
            </button>
          )}
        </div>

        {/* Navigation Groups */}
        <nav
          aria-label="Admin Navigation"
          className="flex-1 overflow-y-auto px-3 py-4 space-y-5"
        >
          {ADMIN_NAV_GROUPS.map((group) => {
            const visibleItems = group.items.filter(
              (item) =>
                !item.permission ||
                Boolean(permissions?.[item.permission])
            );
            if (visibleItems.length === 0) return null;

            return (
              <div key={group.heading}>
                {!isCollapsed && (
                  <div className="px-3 mb-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#9ca3af]">
                    {group.heading}
                  </div>
                )}
                <div className="space-y-1">
                  {visibleItems.map((item) => {
                    const active =
                      item.href === "/admin"
                        ? pathname === "/admin"
                        : pathname?.startsWith(item.href);

                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        onClick={() => setMobileOpen(false)}
                        title={isCollapsed ? item.label : undefined}
                        className={`flex items-center ${isCollapsed ? "justify-center px-2" : "gap-3 px-3"
                          } py-2 rounded-xl text-[13px] font-medium transition-colors ${active
                            ? "bg-[#FFD60A] text-[#111111] font-semibold"
                            : "text-[#d1d5db] hover:text-white hover:bg-white/[0.07]"
                          }`}
                      >
                        {renderNavIcon(item.icon)}
                        {!isCollapsed && (
                          <span className="truncate">{item.label}</span>
                        )}
                      </Link>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </nav>

        {/* Bottom Status Card: Sync Status & Next Tournament */}
        {!isCollapsed && canSearchOrAlerts && (
          <div className="p-3 border-t border-[#242426]">
            <div className="rounded-2xl bg-[#1a1b20] border border-[#2a2b32] p-3.5 space-y-2.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#9ca3af] font-medium">Billing Sync</span>
                <StatusBadge
                  status={shellStatus?.syncHealth.status ?? "healthy"}
                />
              </div>
              <div className="text-[11px] text-[#9ca3af] truncate">
                {shellStatus?.syncHealth.billingMode ?? "Case B1 · Allocated Stock"}
              </div>
              {shellStatus?.nextTournament && (
                <div className="pt-2 border-t border-[#2a2b32]">
                  <div className="text-[11px] font-medium text-white truncate">
                    {shellStatus.nextTournament.title}
                  </div>
                  <div className="text-[11px] text-[#9ca3af] mt-0.5 flex items-center justify-between">
                    <span>
                      {formatAdminDate(shellStatus.nextTournament.startDate)}
                    </span>
                    <span className="tabular-nums text-[#FFD60A]">
                      {shellStatus.nextTournament.registrationsCount}/
                      {shellStatus.nextTournament.capacity}
                    </span>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="min-h-screen flex bg-[var(--admin-bg)] text-[var(--admin-text)]">
      {/* Desktop Sidebar */}
      <aside
        className={`hidden md:block shrink-0 sticky top-0 h-screen transition-[width] duration-200 ${collapsed ? "w-[72px]" : "w-[252px]"
          }`}
      >
        {renderSidebar(false)}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex">
          <div
            className="fixed inset-0 bg-black/60"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 w-[260px] h-full">
            {renderSidebar(true)}
          </aside>
        </div>
      )}

      {/* Main Workspace */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 h-16 bg-[var(--admin-card)] border-b border-[var(--admin-border)] px-4 lg:px-7 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 flex-1 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open sidebar navigation"
              className="md:hidden p-2 rounded-xl border border-[var(--admin-border)] hover:bg-[var(--admin-card-subtle)]"
            >
              <Menu className="w-4 h-4" />
            </button>

            {canSearchOrAlerts && (
              <button
                type="button"
                onClick={() => setCmdOpen(true)}
                className="flex items-center justify-between gap-3 w-full max-w-md h-9 px-3 rounded-xl border border-[var(--admin-border)] bg-[var(--admin-card-subtle)] text-[13px] text-[var(--admin-muted)] hover:border-[var(--admin-text)] transition-colors"
              >
                <span className="inline-flex items-center gap-2 truncate">
                  <Search className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span className="truncate">
                    Search orders, SKUs, customers...
                  </span>
                </span>
                <kbd className="hidden sm:inline-block px-1.5 py-0.5 rounded bg-[var(--admin-card)] border border-[var(--admin-border)] text-[11px] font-mono">
                  Ctrl+K
                </kbd>
              </button>
            )}
          </div>

          <div className="flex items-center gap-2 relative">
            <Link
              href="/"
              className="hidden sm:inline-flex items-center gap-1.5 h-9 px-3 rounded-xl border border-[var(--admin-border)] bg-[var(--admin-card)] text-xs font-medium text-[var(--admin-text)] hover:bg-[var(--admin-card-subtle)]"
            >
              Storefront
              <ExternalLink className="w-3.5 h-3.5 text-[var(--admin-muted)]" />
            </Link>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={
                theme === "light"
                  ? "Switch to dark mode"
                  : "Switch to light mode"
              }
              className="h-9 w-9 rounded-xl border border-[var(--admin-border)] bg-[var(--admin-card)] flex items-center justify-center hover:bg-[var(--admin-card-subtle)]"
            >
              {theme === "light" ? (
                <Moon className="w-4 h-4" />
              ) : (
                <Sun className="w-4 h-4" />
              )}
            </button>

            {/* Notifications Bell */}
            {canSearchOrAlerts && (
              <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setNotifOpen((v) => !v);
                  setUserMenuOpen(false);
                }}
                aria-label="Open notifications"
                aria-expanded={notifOpen}
                className="relative h-9 w-9 rounded-xl border border-[var(--admin-border)] bg-[var(--admin-card)] flex items-center justify-center hover:bg-[var(--admin-card-subtle)]"
              >
                <Bell className="w-4 h-4" />
                {(shellStatus?.alerts.length ?? 0) > 0 && (
                  <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-[#DC2626]" />
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 top-11 z-40 w-80 rounded-2xl border border-[var(--admin-border)] bg-[var(--admin-card)] shadow-xl p-3 space-y-2">
                  <div className="px-2 py-1 text-xs font-semibold text-[var(--admin-text)] border-b border-[var(--admin-border)] pb-2">
                    Attention &amp; Alerts
                  </div>
                  {(shellStatus?.alerts ?? []).map((a) => (
                    <Link
                      key={a.id}
                      href={a.href}
                      onClick={() => setNotifOpen(false)}
                      className="block rounded-xl p-2.5 hover:bg-[var(--admin-card-subtle)] space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-[var(--admin-text)]">
                          {a.title}
                        </span>
                        <span
                          className="w-2 h-2 rounded-full shrink-0"
                          style={{
                            backgroundColor:
                              a.severity === "red"
                                ? "#DC2626"
                                : a.severity === "amber"
                                  ? "#D97706"
                                  : "#2563EB",
                          }}
                        />
                      </div>
                      <p className="text-[11px] text-[var(--admin-muted)]">
                        {a.detail}
                      </p>
                    </Link>
                  ))}
                </div>
              )}
              </div>
            )}

            {/* User Menu */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setUserMenuOpen((v) => !v);
                  setNotifOpen(false);
                }}
                aria-label="Open user menu"
                aria-expanded={userMenuOpen}
                className="h-9 pl-2 pr-3 rounded-xl border border-[var(--admin-border)] bg-[var(--admin-card)] flex items-center gap-2 hover:bg-[var(--admin-card-subtle)]"
              >
                <span className="w-6 h-6 rounded-lg bg-[#FFD60A] text-[#111111] flex items-center justify-center text-[11px] font-bold">
                  {initials}
                </span>
                <span className="hidden sm:inline text-xs font-medium text-[var(--admin-text)]">
                  {user.name}
                </span>
                <span className="hidden lg:inline px-1.5 py-0.5 rounded-md bg-[var(--admin-card-subtle)] border border-[var(--admin-border)] text-[10px] font-semibold uppercase text-[var(--admin-muted)]">
                  {user.role}
                </span>
              </button>

              {userMenuOpen && (
                <div className="absolute right-0 top-11 z-40 w-60 rounded-2xl border border-[var(--admin-border)] bg-[var(--admin-card)] shadow-xl p-2 space-y-1">
                  <div className="px-3 py-2 border-b border-[var(--admin-border)]">
                    <div className="text-xs font-semibold text-[var(--admin-text)]">
                      {user.name}
                    </div>
                    <div className="text-[11px] text-[var(--admin-muted)] truncate">
                      {user.email}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setUserMenuOpen(false);
                      logout();
                    }}
                    className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-medium text-[#DC2626] hover:bg-[#DC2626]/10"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    Sign Out
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Page Body */}
        <main className="flex-1 max-w-[1440px] w-full mx-auto px-4 lg:px-7 py-6">
          <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
            <div>
              <h1 className="admin-page-title text-[var(--admin-text)]">
                {title}
              </h1>
              {subtitle && (
                <p className="text-[14px] text-[var(--admin-muted)] mt-1">
                  {subtitle}
                </p>
              )}
            </div>
            {actions && (
              <div className="flex flex-wrap items-center gap-2.5">
                {actions}
              </div>
            )}
          </div>

          {children}
        </main>
      </div>

      <CommandPalette open={cmdOpen} onClose={() => setCmdOpen(false)} />
    </div>
  );
}

// Re-export unused icons safely avoided; clean icon check helper
export { ChevronLeft, ChevronRight };
