"use client";

import * as React from "react";
import Link from "next/link";
import {
  CheckCircle2,
  ClipboardList,
  Clock,
  Flame,
  ShieldAlert,
  Wrench,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { apiRequest, ApiError } from "@/lib/api";
import {
  ErrorState,
  LoadingState,
  PageHeader,
  StatCard,
} from "@/components/shared/states";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

interface AdminOverviewData {
  counts: {
    total_submitted: number;
    pending_verification: number;
    verified: number;
    in_progress: number;
    resolved: number;
    rejected: number;
    duplicate: number;
    under_review: number;
  };
  category_distribution: Array<{ category: string; count: number }>;
  zone_distribution: Array<{ zone: string; count: number }>;
  total_users: number;
}

export default function AdminOverviewPage() {
  const [data, setData] = React.useState<AdminOverviewData | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const load = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiRequest<AdminOverviewData>("/admin/overview");
      setData(res);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Unable to load admin overview statistics."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    load();
  }, [load]);

  if (loading) return <LoadingState label="Loading live database metrics..." />;
  if (error || !data) {
    return (
      <ErrorState
        description={error || "Overview unavailable."}
        action={
          <Button variant="secondary" size="sm" onClick={load}>
            Retry
          </Button>
        }
      />
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Admin Operations Overview"
        description="Real-time statistics calculated directly from PostgreSQL civic issue records."
        actions={
          <div className="flex gap-2">
            <Link href="/admin/map">
              <Button variant="secondary" size="sm">
                <Flame className="h-4 w-4 text-teal-400" />
                Map & Heatmap
              </Button>
            </Link>
            <Link href="/admin/issues">
              <Button size="sm">Manage Issues</Button>
            </Link>
          </div>
        }
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4">
        <StatCard
          label="Total Submitted"
          value={data.counts.total_submitted}
          icon={<ClipboardList className="h-4 w-4" />}
        />
        <StatCard
          label="Pending Verification"
          value={data.counts.pending_verification}
          icon={<Clock className="h-4 w-4" />}
        />
        <StatCard
          label="Verified"
          value={data.counts.verified}
          icon={<ShieldAlert className="h-4 w-4" />}
        />
        <StatCard
          label="In Progress"
          value={data.counts.in_progress}
          icon={<Wrench className="h-4 w-4" />}
        />
        <StatCard
          label="Resolved"
          value={data.counts.resolved}
          icon={<CheckCircle2 className="h-4 w-4" />}
        />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <Card className="xl:col-span-7">
          <CardHeader>
            <CardTitle>Category-Wise Distribution</CardTitle>
            <p className="text-xs text-slate-400">
              Counts from actual submitted reports
            </p>
          </CardHeader>
          <CardContent className="h-[280px]">
            {data.category_distribution.length === 0 ? (
              <p className="text-xs text-slate-400 pt-10 text-center">
                No issues in the database yet.
              </p>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={data.category_distribution}
                  margin={{ top: 10, right: 12, left: -18, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.12)" />
                  <XAxis
                    dataKey="category"
                    stroke="#64748b"
                    tick={{ fill: "#94a3b8", fontSize: 11 }}
                  />
                  <YAxis
                    allowDecimals={false}
                    stroke="#64748b"
                    tick={{ fill: "#94a3b8", fontSize: 11 }}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#0e182a",
                      border: "1px solid rgba(148,163,184,0.24)",
                      borderRadius: "10px",
                      color: "#f1f5f9",
                      fontSize: "12px",
                    }}
                  />
                  <Bar dataKey="count" name="Issues" fill="#14b8a6" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        <Card className="xl:col-span-5">
          <CardHeader>
            <CardTitle>Area / Zone Breakdown</CardTitle>
            <p className="text-xs text-slate-400">
              Registered users: {data.total_users} • Rejected: {data.counts.rejected} • Duplicate: {data.counts.duplicate}
            </p>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {data.zone_distribution.length === 0 ? (
              <p className="text-xs text-slate-400">No zone records yet.</p>
            ) : (
              data.zone_distribution.map((row) => (
                <div
                  key={row.zone}
                  className="flex items-center justify-between rounded-xl border border-slate-800 bg-navy-900/60 px-3.5 py-2.5 text-xs"
                >
                  <span className="text-slate-200 truncate">{row.zone}</span>
                  <span className="font-mono font-semibold text-teal-300 tabular-nums">
                    {row.count}
                  </span>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
