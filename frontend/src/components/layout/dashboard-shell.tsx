"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ArrowLeftRight,
  Bell,
  ChevronRight,
  LogOut,
  Menu,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { BrandLogo } from "@/components/ui/brand-logo";
import { DemoNoticeBanner } from "@/components/shared/states";
import { BanglaAssistantWidget } from "@/components/intelligence/bangla-assistant";

export interface NavItem {
  label: string;
  href: string;
  icon: React.ReactNode;
  badge?: string;
}

interface DashboardShellProps {
  portalLabel: string;
  portalSubtitle: string;
  navItems: NavItem[];
  switchHref: string;
  switchLabel: string;
  userName: string;
  userRole: string;
  notificationsHref?: string;
  showDemoBanner?: boolean;
  headerExtra?: React.ReactNode;
  onLogout?: () => void;
  logoutLabel?: string;
  children: React.ReactNode;
}

export function DashboardShell({
  portalLabel,
  portalSubtitle,
  navItems,
  switchHref,
  switchLabel,
  userName,
  userRole,
  notificationsHref,
  showDemoBanner = true,
  headerExtra,
  onLogout,
  logoutLabel = "Sign Out",
  children,
}: DashboardShellProps) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = React.useState(false);

  const initials = userName
    .split(" ")
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  const isActive = (href: string) => {
    if (href === "/citizen" || href === "/admin") {
      return pathname === href;
    }
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  const renderNav = (onNavigate?: () => void) => (
    <nav className="flex flex-1 flex-col gap-1 px-3 py-4" aria-label={portalLabel}>
      <p className="px-3 pb-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-500">
        {portalLabel}
      </p>
      {navItems.map((item) => {
        const active = isActive(item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            className={cn(
              "group flex items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors",
              active
                ? "bg-teal-500/12 text-teal-200 border border-teal-500/25 shadow-sm"
                : "text-slate-400 hover:bg-slate-800/55 hover:text-slate-100 border border-transparent"
            )}
          >
            <span className="flex items-center gap-3 min-w-0">
              <span
                className={cn(
                  "shrink-0 transition-colors",
                  active ? "text-teal-300" : "text-slate-500 group-hover:text-slate-300"
                )}
              >
                {item.icon}
              </span>
              <span className="truncate">{item.label}</span>
            </span>
            {item.badge && (
              <span className="rounded-full bg-teal-500/15 px-2 py-0.5 text-[11px] font-semibold text-teal-300 tabular-nums">
                {item.badge}
              </span>
            )}
          </Link>
        );
      })}

      <div className="mt-auto pt-4 space-y-2 border-t border-slate-800/80">
        <Link
          href={switchHref}
          onClick={onNavigate}
          className="flex items-center justify-between rounded-xl border border-slate-800 bg-navy-900/70 px-3 py-2.5 text-xs font-medium text-slate-300 hover:border-teal-500/35 hover:text-teal-200 transition-colors"
        >
          <span className="flex items-center gap-2">
            <ArrowLeftRight className="h-3.5 w-3.5 text-teal-400" />
            {switchLabel}
          </span>
          <ChevronRight className="h-3.5 w-3.5 text-slate-500" />
        </Link>
        <Link
          href="/"
          onClick={onNavigate}
          className="flex items-center px-3 py-2 text-xs text-slate-400 hover:text-slate-200 transition-colors"
        >
          ← Back to Landing Page
        </Link>
      </div>
    </nav>
  );

  return (
    <div className="min-h-screen bg-navy-950 text-slate-100 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 border-r border-slate-800/80 bg-navy-900/90 backdrop-blur-md z-30">
        <div className="flex h-16 items-center px-5 border-b border-slate-800/80">
          <BrandLogo subtitle={portalSubtitle} />
        </div>
        {renderNav()}
        <div className="border-t border-slate-800/80 p-4">
          <div className="flex items-center gap-3 rounded-xl bg-navy-850/90 border border-slate-800 px-3 py-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-teal-500/25 to-emerald-500/15 border border-teal-500/30 text-xs font-bold text-teal-200">
              {initials}
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-slate-100">
                {userName}
              </p>
              <p className="truncate text-[11px] text-slate-400">{userRole}</p>
            </div>
          </div>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 flex w-72 max-w-[85vw] flex-col bg-navy-900 border-r border-slate-800 shadow-2xl">
            <div className="flex h-16 items-center justify-between px-4 border-b border-slate-800/80">
              <BrandLogo subtitle={portalSubtitle} />
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                className="rounded-lg p-2 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
                aria-label="Close navigation menu"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            {renderNav(() => setMobileOpen(false))}
          </aside>
        </div>
      )}

      {/* Main content area */}
      <div className="flex flex-1 flex-col min-w-0 lg:pl-64">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-slate-800/80 bg-navy-950/85 backdrop-blur-md px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-800 bg-navy-900 text-slate-300 hover:bg-slate-800 hover:text-white"
              aria-label="Open navigation menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <p className="text-xs font-medium text-teal-400 uppercase tracking-wider truncate">
                Dhaka Metropolitan • {portalLabel}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {headerExtra}
            {showDemoBanner && (
              <span className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-slate-700/80 bg-navy-900 px-2.5 py-1 text-[11px] font-medium text-slate-300">
                <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />
                Demo Mode
              </span>
            )}
            {notificationsHref && (
              <Link
                href={notificationsHref}
                className="relative inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-800 bg-navy-900 text-slate-300 hover:border-teal-500/40 hover:text-teal-200 transition-colors"
                aria-label="Notifications"
              >
                <Bell className="h-4 w-4" />
                <span className="absolute right-2 top-2 h-1.5 w-1.5 rounded-full bg-teal-400" />
              </Link>
            )}
            {onLogout && (
              <button
                type="button"
                onClick={onLogout}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-800 bg-navy-900 px-3 text-xs font-medium text-slate-300 hover:border-rose-500/40 hover:text-rose-200 transition-colors cursor-pointer"
                title={logoutLabel}
              >
                <LogOut className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{logoutLabel}</span>
              </button>
            )}
          </div>
        </header>

        <main className="flex-1 w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6 animate-fade-in">
          {showDemoBanner && <DemoNoticeBanner compact />}
          {children}
        </main>
        <BanglaAssistantWidget />
      </div>
    </div>
  );
}
