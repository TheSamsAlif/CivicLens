"use client";

import * as React from "react";
import { ShieldCheck } from "lucide-react";
import { apiRequest, ApiError } from "@/lib/api";
import { ErrorState, LoadingState, PageHeader } from "@/components/shared/states";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { formatDateTime } from "@/lib/utils";

interface AuditLogEntry {
  id: string;
  admin_id: string;
  action_type: string;
  target_type: string;
  target_id: string;
  notes: string | null;
  action_metadata: Record<string, unknown> | null;
  created_at: string;
}

export default function AdminAuditLogsPage() {
  const [logs, setLogs] = React.useState<AuditLogEntry[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const load = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await apiRequest<AuditLogEntry[]>("/admin/audit-logs?limit=100");
      setLogs(data);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Unable to load audit logs.");
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Administrative Audit Logs"
        description="Read-only immutable record of administrative actions (actor, action, target, timestamp)."
      />

      {error ? (
        <ErrorState description={error} action={<Button variant="secondary" size="sm" onClick={load}>Retry</Button>} />
      ) : loading ? (
        <LoadingState label="Loading audit logs..." />
      ) : (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-teal-400" />
              Recent Actions ({logs.length})
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0 overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 bg-navy-900/50 text-[11px] uppercase tracking-wider text-slate-400">
                  <th className="py-3 px-5 font-medium">Action</th>
                  <th className="py-3 px-4 font-medium">Target</th>
                  <th className="py-3 px-4 font-medium">Notes</th>
                  <th className="py-3 px-4 font-medium">Actor ID</th>
                  <th className="py-3 px-5 font-medium text-right">Timestamp</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {logs.map((entry) => (
                  <tr key={entry.id} className="hover:bg-navy-900/45">
                    <td className="py-3 px-5 font-mono text-teal-300">{entry.action_type}</td>
                    <td className="py-3 px-4 text-slate-300 font-mono">
                      {entry.target_type} ({entry.target_id.slice(0, 8)}...)
                    </td>
                    <td className="py-3 px-4 text-slate-300 max-w-[260px] truncate">
                      {entry.notes || "—"}
                    </td>
                    <td className="py-3 px-4 font-mono text-slate-400">
                      {entry.admin_id.slice(0, 8)}...
                    </td>
                    <td className="py-3 px-5 text-right font-mono text-slate-400">
                      {formatDateTime(entry.created_at)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
