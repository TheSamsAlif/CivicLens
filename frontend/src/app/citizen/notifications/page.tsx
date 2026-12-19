"use client";

import * as React from "react";
import Link from "next/link";
import { Bell, Check } from "lucide-react";
import {
  apiRequest,
  ApiError,
  type ApiNotification,
} from "@/lib/api";
import {
  EmptyState,
  ErrorState,
  LoadingState,
  PageHeader,
} from "@/components/shared/states";
import { Button } from "@/components/ui/button";
import { useLanguage } from "@/components/providers/language-context";
import { cn, formatDateTime } from "@/lib/utils";

export default function NotificationsPage() {
  const { t } = useLanguage();
  const [items, setItems] = React.useState<ApiNotification[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const load = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await apiRequest<ApiNotification[]>("/auth/notifications");
      setItems(data);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Unable to load notifications."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    load();
  }, [load]);

  const markRead = async (id: string) => {
    try {
      const updated = await apiRequest<ApiNotification>(
        `/auth/notifications/${id}/read`,
        { method: "PATCH" }
      );
      setItems((prev) => prev.map((n) => (n.id === id ? updated : n)));
    } catch {
      // Keep UI unchanged on failure
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={t("notifications")}
        description="Live updates triggered by your report submissions and administrator actions."
      />

      {error ? (
        <ErrorState
          description={error}
          action={
            <Button variant="secondary" size="sm" onClick={load}>
              Retry
            </Button>
          }
        />
      ) : loading ? (
        <LoadingState label="Loading notifications..." />
      ) : items.length === 0 ? (
        <EmptyState
          title="No notifications yet"
          description="You will receive updates here whenever a report is submitted or its status changes."
        />
      ) : (
        <div className="space-y-3">
          {items.map((item) => (
            <div
              key={item.id}
              className={cn(
                "surface-card rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-start justify-between gap-4",
                !item.is_read && "border-teal-500/35 bg-teal-500/5"
              )}
            >
              <div className="flex items-start gap-3.5 min-w-0">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-navy-900 border border-slate-700/80 text-teal-300">
                  <Bell className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-semibold text-slate-100">
                      {item.title}
                    </h3>
                    {!item.is_read && (
                      <span className="h-2 w-2 rounded-full bg-teal-400" />
                    )}
                  </div>
                  <p className="mt-1 text-xs text-slate-400 leading-relaxed">
                    {item.body}
                  </p>
                  <div className="mt-2 flex items-center gap-3 text-[11px] font-mono text-slate-500">
                    <span>{formatDateTime(item.created_at)}</span>
                    {item.issue_id && (
                      <Link
                        href={`/citizen/reports/${item.issue_id}`}
                        className="text-teal-400 hover:underline"
                      >
                        View Issue
                      </Link>
                    )}
                  </div>
                </div>
              </div>

              {!item.is_read && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => markRead(item.id)}
                >
                  <Check className="h-3.5 w-3.5" />
                  Mark read
                </Button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
