"use client";

import * as React from "react";
import { Suspense } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  BarChart3,
  ClipboardList,
  FolderKanban,
  LayoutDashboard,
  Map,
  ScanEye,
  Settings,
  ShieldAlert,
  Users,
} from "lucide-react";
import { DashboardShell, type NavItem } from "@/components/layout/dashboard-shell";
import { useAuth } from "@/components/providers/auth-context";
import { LoadingState } from "@/components/shared/states";
import { Button } from "@/components/ui/button";

const ADMIN_NAV: NavItem[] = [
  { label: "Overview", href: "/admin", icon: <LayoutDashboard className="h-4 w-4" /> },
  { label: "All Civic Issues", href: "/admin/issues", icon: <ClipboardList className="h-4 w-4" /> },
  { label: "Map & Heatmap", href: "/admin/map", icon: <Map className="h-4 w-4" /> },
  { label: "AI Predictions", href: "/admin/ai-detections", icon: <ScanEye className="h-4 w-4" /> },
  { label: "Reports & Analytics", href: "/admin/analytics", icon: <BarChart3 className="h-4 w-4" /> },
  { label: "User Management", href: "/admin/users", icon: <Users className="h-4 w-4" /> },
  { label: "Categories", href: "/admin/categories", icon: <FolderKanban className="h-4 w-4" /> },
  { label: "Audit Logs & System", href: "/admin/settings", icon: <Settings className="h-4 w-4" /> },
];

function AdminProtectedShell({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const { user, loading, logout } = useAuth();

  React.useEffect(() => {
    if (!loading && !user) {
      router.replace("/login");
    }
  }, [loading, user, router]);

  if (loading || !user) {
    return (
      <div className="min-h-screen bg-navy-950 flex items-center justify-center p-6">
        <LoadingState label="Verifying administrator credentials..." className="w-full max-w-md" />
      </div>
    );
  }

  if (user.role !== "administrator") {
    return (
      <div className="min-h-screen bg-navy-950 flex items-center justify-center p-6">
        <div className="surface-card rounded-2xl p-8 max-w-md w-full text-center space-y-4">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-500/15 border border-rose-500/30 text-rose-300">
            <ShieldAlert className="h-6 w-6" />
          </div>
          <h1 className="text-xl font-bold text-slate-50">Administrator Access Required</h1>
          <p className="text-sm text-slate-400">
            Your account ({user.email}) has role <span className="font-mono text-slate-200">{user.role}</span> and is not authorized to access the Admin Console.
          </p>
          <div className="flex justify-center gap-3 pt-2">
            <Link href="/citizen">
              <Button>Go to Citizen Portal</Button>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <DashboardShell
      portalLabel="Admin Console"
      portalSubtitle="City Operations"
      navItems={ADMIN_NAV}
      switchHref="/citizen"
      switchLabel="Switch to Citizen View"
      userName={user.full_name}
      userRole={`Administrator • ${user.assigned_zone || "All Zones"}`}
      notificationsHref="/citizen/notifications"
      showDemoBanner={false}
      onLogout={async () => {
        await logout();
        router.replace("/login");
      }}
    >
      {children}
    </DashboardShell>
  );
}

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<div className="min-h-screen bg-navy-950" />}>
      <AdminProtectedShell>{children}</AdminProtectedShell>
    </Suspense>
  );
}
