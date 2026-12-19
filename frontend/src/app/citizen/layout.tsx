"use client";

import * as React from "react";
import { Suspense } from "react";
import { useRouter } from "next/navigation";
import {
  Bell,
  FilePlus2,
  FileText,
  Languages,
  LayoutDashboard,
  Settings,
} from "lucide-react";
import { DashboardShell, type NavItem } from "@/components/layout/dashboard-shell";
import { useAuth } from "@/components/providers/auth-context";
import { useLanguage } from "@/components/providers/language-context";
import { LoadingState } from "@/components/shared/states";

function CitizenProtectedShell({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const { user, loading, logout } = useAuth();
  const { locale, toggleLocale, t } = useLanguage();

  React.useEffect(() => {
    if (!loading && !user) {
      router.replace("/login");
    }
  }, [loading, user, router]);

  if (loading) {
    return (
      <div className="min-h-screen bg-navy-950 flex items-center justify-center p-6">
        <LoadingState label="Verifying your CivicLens session..." className="w-full max-w-md" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen bg-navy-950 flex items-center justify-center p-6">
        <LoadingState label="Redirecting to sign in..." className="w-full max-w-md" />
      </div>
    );
  }

  const navItems: NavItem[] = [
    {
      label: t("overview"),
      href: "/citizen",
      icon: <LayoutDashboard className="h-4 w-4" />,
    },
    {
      label: t("reportProblem"),
      href: "/citizen/report",
      icon: <FilePlus2 className="h-4 w-4" />,
    },
    {
      label: t("myReports"),
      href: "/citizen/reports",
      icon: <FileText className="h-4 w-4" />,
    },
    {
      label: t("notifications"),
      href: "/citizen/notifications",
      icon: <Bell className="h-4 w-4" />,
    },
    {
      label: t("profileSettings"),
      href: "/citizen/settings",
      icon: <Settings className="h-4 w-4" />,
    },
  ];

  const handleLogout = async () => {
    await logout();
    router.replace("/login");
  };

  return (
    <DashboardShell
      portalLabel={t("citizenPortal")}
      portalSubtitle={t("citizenPortal")}
      navItems={navItems}
      switchHref="/admin"
      switchLabel={t("switchToAdmin")}
      userName={user.full_name}
      userRole={`${user.role === "administrator" ? "Admin" : "Citizen"} • ${user.assigned_zone || user.city_code}`}
      notificationsHref="/citizen/notifications"
      showDemoBanner={false}
      onLogout={handleLogout}
      logoutLabel={t("signOut")}
      headerExtra={
        <button
          type="button"
          onClick={toggleLocale}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-800 bg-navy-900 px-2.5 text-xs font-medium text-teal-300 hover:border-teal-500/40 transition-colors cursor-pointer"
          aria-label="Toggle language between English and Bangla"
        >
          <Languages className="h-3.5 w-3.5" />
          <span>{locale === "en" ? "বাংলা" : "English"}</span>
        </button>
      }
    >
      {children}
    </DashboardShell>
  );
}

export default function CitizenLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense fallback={<div className="min-h-screen bg-navy-950" />}>
      <CitizenProtectedShell>{children}</CitizenProtectedShell>
    </Suspense>
  );
}
