"use client";

import * as React from "react";
import { ScanEye } from "lucide-react";
import { apiRequest, ApiError, type ApiIssue, type ApiPaginated } from "@/lib/api";
import { ErrorState, LoadingState, PageHeader } from "@/components/shared/states";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

interface AIStatusResponse {
  ready: boolean;
  production_ready: boolean;
  model_name: string;
  model_version: string;
  supported_classes: string[];
  target_categories: string[];
  error: string | null;
}

export default function AIDetectionsPage() {
  const [aiStatus, setAiStatus] = React.useState<AIStatusResponse | null>(null);
  const [issues, setIssues] = React.useState<ApiIssue[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const load = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [statusRes, issuesRes] = await Promise.all([
        apiRequest<AIStatusResponse>("/ai/status"),
        apiRequest<ApiPaginated<ApiIssue>>("/admin/issues?page=1&page_size=50"),
      ]);
      setAiStatus(statusRes);
      setIssues(issuesRes.items.filter((i) => i.ai_results && i.ai_results.length > 0));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to load AI status.");
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    load();
  }, [load]);

  if (loading) return <LoadingState label="Checking AI model status and predictions..." />;
  if (error) return <ErrorState description={error} action={<Button variant="secondary" size="sm" onClick={load}>Retry</Button>} />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="AI Detection Results"
        description="Live AI inference model readiness and recorded predictions from the database."
        badge={
          <Badge variant={aiStatus?.production_ready ? "accent" : "warning"}>
            {aiStatus?.production_ready ? "Model Ready" : "Not Production-Ready"}
          </Badge>
        }
      />

      {aiStatus && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ScanEye className="h-4 w-4 text-teal-400" />
              Model Status: {aiStatus.model_name} ({aiStatus.model_version})
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-xs text-slate-300">
            <p>
              Target Categories:{" "}
              <span className="font-mono text-teal-300">
                {aiStatus.target_categories.join(", ")}
              </span>
            </p>
            <p>
              Verified Loaded Classes:{" "}
              <span className="font-mono text-slate-200">
                {aiStatus.supported_classes.length > 0
                  ? aiStatus.supported_classes.join(", ")
                  : "None loaded"}
              </span>
            </p>
            {aiStatus.error && (
              <p className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-amber-200">
                {aiStatus.error}
              </p>
            )}
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Recorded Inference Results ({issues.length})</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {issues.length === 0 ? (
            <p className="text-xs text-slate-400">
              No AI detection records exist yet. Upload an issue photograph to record an inference attempt.
            </p>
          ) : (
            issues.map((issue) => {
              const latest = issue.ai_results[issue.ai_results.length - 1];
              return (
                <div
                  key={issue.id}
                  className="rounded-xl border border-slate-800 bg-navy-900/60 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div>
                    <p className="font-mono text-xs text-teal-400">{issue.tracking_code}</p>
                    <p className="text-sm font-semibold text-slate-100">{issue.title}</p>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Status: {latest.inference_status} • Predicted: {latest.predicted_category} ({Math.round(latest.confidence_score * 100)}%)
                    </p>
                  </div>
                  <Badge variant={latest.inference_status === "completed" ? "accent" : "warning"}>
                    {latest.confidence_tier.replace("_", " ")}
                  </Badge>
                </div>
              );
            })
          )}
        </CardContent>
      </Card>
    </div>
  );
}
