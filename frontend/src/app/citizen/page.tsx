"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowRight,
  Bell,
  CheckCircle2,
  Clock,
  FilePlus2,
  FileText,
} from "lucide-react";
import {
  apiRequest,
  ApiError,
  type ApiIssue,
  type ApiNotification,
  type ApiPaginated,
} from "@/lib/api";
import {
  EmptyState,
  ErrorState,
  LoadingState,
  PageHeader,
  StatCard,
} from "@/components/shared/states";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  CategoryIcon,
  SeverityBadge,
  StatusBadge,
} from "@/components/issues/issue-badges";
import { useAuth } from "@/components/providers/auth-context";
import { useLanguage } from "@/components/providers/language-context";
import { formatRelativeDate } from "@/lib/utils";
import type { IssueCategorySlug } from "@/types";

export default function CitizenOverviewPage() {
  const { user } = useAuth();
  const { t } = useLanguage();

  const [issues, setIssues] = React.useState<ApiIssue[]>([]);
  const [totalIssues, setTotalIssues] = React.useState(0);
  const [unreadCount, setUnreadCount] = React.useState(0);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const loadData = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [issuePage, notifs] = await Promise.all([
        apiRequest<ApiPaginated<ApiIssue>>("/issues/my?page=1&page_size=20"),
        apiRequest<ApiNotification[]>("/auth/notifications"),
      ]);
      setIssues(issuePage.items);
      setTotalIssues(issuePage.total);
      setUnreadCount(notifs.filter((n) => !n.is_read).length);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Unable to load your dashboard data."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    loadData();
  }, [loadData]);

  const activeCount = issues.filter((i) =>
    ["submitted", "under_review", "verified", "in_progress"].includes(
      i.complaint_status
    )
  ).length;
  const resolvedCount = issues.filter(
    (i) => i.complaint_status === "resolved"
  ).length;

  return (
    <div className="space-y-6">
      <PageHeader
        title={`${t("welcomePrefix")}, ${user?.full_name?.split(" ")[0] || "Citizen"}`}
        description="Your live CivicLens citizen dashboard connected directly to the FastAPI backend."
        actions={
          <Link href="/citizen/report">
            <Button>
              <FilePlus2 className="h-4 w-4" />
              {t("submitNewReport")}
            </Button>
          </Link>
        }
      />

      {error ? (
        <ErrorState
          title="Could not load dashboard"
          description={error}
          action={
            <Button variant="secondary" size="sm" onClick={loadData}>
              Retry
            </Button>
          }
        />
      ) : loading ? (
        <LoadingState label={t("loadingReports")} />
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <StatCard
              label={t("totalReports")}
              value={totalIssues}
              icon={<FileText className="h-4 w-4" />}
            />
            <StatCard
              label={t("activeReports")}
              value={activeCount}
              icon={<Clock className="h-4 w-4" />}
            />
            <StatCard
              label={t("resolvedReports")}
              value={resolvedCount}
              icon={<CheckCircle2 className="h-4 w-4" />}
            />
            <StatCard
              label={t("unreadAlerts")}
              value={unreadCount}
              icon={<Bell className="h-4 w-4" />}
            />
          </div>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-2">
              <CardTitle>{t("myReports")}</CardTitle>
              <Link
                href="/citizen/reports"
                className="text-xs font-medium text-teal-400 hover:text-teal-300 inline-flex items-center gap-1"
              >
                View all <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </CardHeader>
            <CardContent className="space-y-3">
              {issues.length === 0 ? (
                <EmptyState
                  title={t("noReportsTitle")}
                  description={t("noReportsDesc")}
                  action={
                    <Link href="/citizen/report">
                      <Button size="sm">
                        <FilePlus2 className="h-4 w-4" />
                        {t("submitNewReport")}
                      </Button>
                    </Link>
                  }
                />
              ) : (
                issues.slice(0, 5).map((issue) => (
                  <Link
                    key={issue.id}
                    href={`/citizen/reports/${issue.id}`}
                    className="block rounded-xl border border-slate-800 bg-navy-900/60 p-4 hover:border-teal-500/40 hover:bg-navy-850/90 transition-colors"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
                      <div className="flex items-start gap-3 min-w-0">
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-navy-800 border border-slate-700/70 text-teal-300">
                          <CategoryIcon
                            category={
                              (issue.category_slug as IssueCategorySlug) || "pothole"
                            }
                          />
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-mono text-teal-400">
                            {issue.tracking_code}
                          </p>
                          <h4 className="text-sm font-semibold text-slate-100 truncate">
                            {issue.title}
                          </h4>
                          <p className="mt-0.5 text-xs text-slate-400">
                            {issue.category_name || issue.category_slug} •{" "}
                            {formatRelativeDate(issue.created_at)}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0 flex-wrap">
                        <SeverityBadge severity={issue.severity_level} />
                        <StatusBadge status={issue.complaint_status} />
                      </div>
                    </div>
                  </Link>
                ))
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
