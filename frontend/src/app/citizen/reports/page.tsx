"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowUpRight, FilePlus2, Search } from "lucide-react";
import {
  apiRequest,
  ApiError,
  type ApiIssue,
  type ApiPaginated,
} from "@/lib/api";
import {
  EmptyState,
  ErrorState,
  LoadingState,
  PageHeader,
} from "@/components/shared/states";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { StatusBadge } from "@/components/issues/issue-badges";
import { useLanguage } from "@/components/providers/language-context";
import { formatRelativeDate } from "@/lib/utils";

export default function MyReportsPage() {
  const { t } = useLanguage();
  const [data, setData] = React.useState<ApiPaginated<ApiIssue> | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const [query, setQuery] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState("all");
  const [page, setPage] = React.useState(1);

  const fetchReports = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({
        page: String(page),
        page_size: "10",
      });
      if (statusFilter !== "all") params.set("status", statusFilter);
      if (query.trim()) params.set("search", query.trim());

      const res = await apiRequest<ApiPaginated<ApiIssue>>(
        `/issues/my?${params.toString()}`
      );
      setData(res);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Unable to fetch your reports."
      );
    } finally {
      setLoading(false);
    }
  }, [page, statusFilter, query]);

  React.useEffect(() => {
    const timer = setTimeout(fetchReports, 200);
    return () => clearTimeout(timer);
  }, [fetchReports]);

  return (
    <div className="space-y-6">
      <PageHeader
        title={t("myReports")}
        description="Every report below is fetched live from your CivicLens account."
        actions={
          <Link href="/citizen/report">
            <Button>
              <FilePlus2 className="h-4 w-4" />
              {t("submitNewReport")}
            </Button>
          </Link>
        }
      />

      <div className="surface-card rounded-2xl p-4 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="h-4 w-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
          <Input
            placeholder="Search by report ID, title, or address..."
            value={query}
            onChange={(e) => {
              setPage(1);
              setQuery(e.target.value);
            }}
            className="pl-9"
          />
        </div>
        <Select
          value={statusFilter}
          onChange={(e) => {
            setPage(1);
            setStatusFilter(e.target.value);
          }}
          className="sm:w-52"
          aria-label="Filter by status"
        >
          <option value="all">All Statuses</option>
          <option value="submitted">Submitted</option>
          <option value="under_review">Under Review</option>
          <option value="verified">Verified</option>
          <option value="in_progress">In Progress</option>
          <option value="resolved">Resolved</option>
          <option value="rejected">Rejected</option>
          <option value="duplicate">Duplicate</option>
        </Select>
      </div>

      {error ? (
        <ErrorState
          description={error}
          action={
            <Button variant="secondary" size="sm" onClick={fetchReports}>
              Retry
            </Button>
          }
        />
      ) : loading ? (
        <LoadingState label={t("loadingReports")} />
      ) : !data || data.items.length === 0 ? (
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
        <>
          <Card>
            <CardContent className="p-0 overflow-x-auto">
              <table className="w-full min-w-[780px] text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-800 bg-navy-900/50 text-[11px] uppercase tracking-wider text-slate-400">
                    <th className="py-3.5 px-5 font-medium">{t("reportId")}</th>
                    <th className="py-3.5 px-4 font-medium">{t("category")}</th>
                    <th className="py-3.5 px-4 font-medium">{t("submittedDate")}</th>
                    <th className="py-3.5 px-4 font-medium">{t("location")}</th>
                    <th className="py-3.5 px-4 font-medium">{t("status")}</th>
                    <th className="py-3.5 px-4 font-medium">{t("verification")}</th>
                    <th className="py-3.5 px-5 font-medium text-right">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {data.items.map((issue) => (
                    <tr
                      key={issue.id}
                      className="hover:bg-navy-900/45 transition-colors"
                    >
                      <td className="py-3.5 px-5">
                        <p className="font-mono text-xs font-semibold text-teal-400">
                          {issue.tracking_code}
                        </p>
                        <p className="text-xs text-slate-300 max-w-[200px] truncate mt-0.5">
                          {issue.title}
                        </p>
                      </td>
                      <td className="py-3.5 px-4 text-xs text-slate-300">
                        {issue.category_name || issue.category_slug}
                      </td>
                      <td className="py-3.5 px-4 text-xs font-mono text-slate-400">
                        {formatRelativeDate(issue.created_at)}
                      </td>
                      <td className="py-3.5 px-4 text-xs text-slate-300 max-w-[200px] truncate">
                        {issue.address_text ||
                          issue.ward ||
                          `${issue.latitude.toFixed(4)}, ${issue.longitude.toFixed(4)}`}
                      </td>
                      <td className="py-3.5 px-4">
                        <StatusBadge status={issue.complaint_status} />
                      </td>
                      <td className="py-3.5 px-4">
                        <Badge
                          variant={
                            issue.verification_status === "verified"
                              ? "accent"
                              : issue.verification_status === "rejected"
                                ? "danger"
                                : "outline"
                          }
                          className="capitalize"
                        >
                          {issue.verification_status.replace("_", " ")}
                        </Badge>
                      </td>
                      <td className="py-3.5 px-5 text-right">
                        <Link
                          href={`/citizen/reports/${issue.id}`}
                          className="inline-flex items-center gap-1 text-xs font-medium text-teal-400 hover:text-teal-300"
                        >
                          View <ArrowUpRight className="h-3.5 w-3.5" />
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </CardContent>
          </Card>

          {data.total_pages > 1 && (
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>
                Page {data.page} of {data.total_pages} ({data.total} total)
              </span>
              <div className="flex gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => p - 1)}
                >
                  Previous
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={page >= data.total_pages}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Next
                </Button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
