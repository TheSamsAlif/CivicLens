"use client";

import * as React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  Calendar,
  ImageIcon,
  MapPin,
  ScanEye,
  ShieldCheck,
} from "lucide-react";
import {
  apiRequest,
  ApiError,
  fetchProtectedImageBlobUrl,
  type ApiIssue,
} from "@/lib/api";
import { ErrorState, LoadingState } from "@/components/shared/states";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { SeverityBadge, StatusBadge } from "@/components/issues/issue-badges";
import { DhakaMap } from "@/components/maps/dhaka-map-client";
import { formatDateTime } from "@/lib/utils";
import type { CivicIssue, IssueCategorySlug } from "@/types";

export default function IssueDetailPage() {
  const params = useParams<{ id: string }>();
  const issueId = params?.id;

  const [issue, setIssue] = React.useState<ApiIssue | null>(null);
  const [imageUrl, setImageUrl] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!issueId) return;
    let active = true;
    let objectUrl: string | null = null;

    setLoading(true);
    setError(null);
    apiRequest<ApiIssue>(`/issues/${issueId}`)
      .then(async (data) => {
        if (!active) return;
        setIssue(data);
        if (data.images && data.images.length > 0) {
          try {
            objectUrl = await fetchProtectedImageBlobUrl(
              data.id,
              data.images[0].id
            );
            if (active) setImageUrl(objectUrl);
          } catch {
            // Keep view functional if image preview fails
          }
        }
      })
      .catch((err) => {
        if (!active) return;
        setError(
          err instanceof ApiError
            ? err.message
            : "Unable to load issue details."
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [issueId]);

  if (loading) return <LoadingState label="Loading issue details..." />;
  if (error || !issue) {
    return (
      <div className="space-y-4">
        <Link
          href="/citizen/reports"
          className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-teal-300"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back to My Reports
        </Link>
        <ErrorState
          title="Issue unavailable"
          description={error || "The requested issue could not be found."}
        />
      </div>
    );
  }

  const mapIssue: CivicIssue = {
    id: issue.id,
    trackingCode: issue.tracking_code,
    title: issue.title,
    description: issue.description,
    category: (issue.category_slug as IssueCategorySlug) || "pothole",
    status: issue.complaint_status,
    severity: issue.severity_level,
    city: issue.city_code,
    zone: issue.zone || "",
    ward: issue.ward || "",
    address: issue.address_text || "",
    coordinates: { lat: issue.latitude, lng: issue.longitude },
    reporterName: "You",
    reporterId: issue.reporter_id,
    createdAt: issue.created_at,
    updatedAt: issue.updated_at,
    upvotes: 0,
    timeline: [],
  };

  return (
    <div className="space-y-6">
      <Link
        href="/citizen/reports"
        className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 hover:text-teal-300 transition-colors"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to My Reports
      </Link>

      {/* Header */}
      <div className="surface-card rounded-2xl p-6 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="font-mono text-xs font-semibold text-teal-400">
              {issue.tracking_code} • {issue.category_name || issue.category_slug}
            </p>
            <h1 className="mt-1 text-xl sm:text-2xl font-bold tracking-tight text-slate-50">
              {issue.title}
            </h1>
            <p className="mt-2 text-sm text-slate-300 leading-relaxed max-w-3xl">
              {issue.description}
            </p>
          </div>
          <div className="flex items-center gap-2 flex-wrap shrink-0">
            <SeverityBadge severity={issue.severity_level} />
            <StatusBadge status={issue.complaint_status} />
            <Badge variant="outline" className="capitalize">
              <ShieldCheck className="h-3 w-3 text-teal-400" />
              {issue.verification_status.replace("_", " ")}
            </Badge>
          </div>
        </div>

        {issue.status_reason && (
          <div className="rounded-xl border border-amber-500/30 bg-amber-500/8 p-3.5 text-xs text-amber-200">
            <span className="font-semibold">Latest Admin Update: </span>
            {issue.status_reason}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-4 border-t border-slate-800/80 text-xs text-slate-400">
          <div className="flex items-center gap-2">
            <MapPin className="h-4 w-4 text-teal-400 shrink-0" />
            <span className="truncate">
              {issue.address_text || issue.zone || "Pinned location"}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <Calendar className="h-4 w-4 text-teal-400 shrink-0" />
            <span>Submitted {formatDateTime(issue.created_at)}</span>
          </div>
          <div className="font-mono">
            {issue.latitude.toFixed(5)}° N, {issue.longitude.toFixed(5)}° E
          </div>
        </div>
      </div>

      {/* Original Image & Map */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <Card className="lg:col-span-6">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ImageIcon className="h-4 w-4 text-teal-400" />
              Original Submitted Image
            </CardTitle>
          </CardHeader>
          <CardContent>
            {imageUrl ? (
              <div className="rounded-xl overflow-hidden border border-slate-800 bg-navy-950">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={imageUrl}
                  alt={issue.title}
                  className="w-full max-h-[340px] object-contain"
                />
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-slate-700 bg-navy-900/50 py-14 text-center text-xs text-slate-400">
                No photograph was attached to this report.
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-6">
          <CardHeader>
            <CardTitle>Location on Map</CardTitle>
            <p className="text-xs text-slate-400">
              {issue.zone} {issue.ward ? `• ${issue.ward}` : ""}
            </p>
          </CardHeader>
          <CardContent>
            <DhakaMap issues={[mapIssue]} heightClass="h-[320px]" />
          </CardContent>
        </Card>
      </div>

      {/* AI Detection Result (only when backend recorded one) */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ScanEye className="h-4 w-4 text-teal-400" />
            AI Detection Result
          </CardTitle>
        </CardHeader>
        <CardContent>
          {issue.ai_results && issue.ai_results.length > 0 ? (
            <div className="space-y-3">
              {issue.ai_results.map((res) => (
                <div
                  key={res.id}
                  className="rounded-xl border border-slate-800 bg-navy-900/60 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div>
                    <p className="text-xs font-mono text-teal-400">
                      Model: {res.model_version}
                    </p>
                    <p className="mt-1 text-sm font-semibold text-slate-100 capitalize">
                      Predicted: {res.predicted_category}
                    </p>
                    {res.review_decision && (
                      <p className="text-xs text-slate-400 mt-0.5 capitalize">
                        Review decision: {res.review_decision}
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-2.5">
                    <Badge variant="accent">
                      {Math.round(res.confidence_score * 100)}% confidence
                    </Badge>
                    <SeverityBadge severity={res.suggested_severity} />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-slate-400">
              No AI detection result has been recorded for this report yet. Once
              the backend AI worker analyzes uploaded photos, results will appear
              here automatically.
            </p>
          )}
        </CardContent>
      </Card>

      {/* Status History */}
      <Card>
        <CardHeader>
          <CardTitle>Status History</CardTitle>
          <p className="text-xs text-slate-400">
            Complete audit timeline of citizen submission and admin updates
          </p>
        </CardHeader>
        <CardContent>
          <ol className="relative border-l border-slate-800 ml-3 space-y-6">
            {issue.status_history.map((event) => (
              <li key={event.id} className="ml-6 relative">
                <span className="absolute -left-[31px] top-1 flex h-3 w-3 rounded-full bg-teal-400 ring-4 ring-navy-950" />
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <StatusBadge status={event.to_status} />
                  <span className="text-[11px] font-mono text-slate-500">
                    {formatDateTime(event.created_at)}
                  </span>
                </div>
                {event.reason && (
                  <p className="mt-1.5 text-xs text-slate-300 leading-relaxed">
                    {event.reason}
                  </p>
                )}
              </li>
            ))}
          </ol>
        </CardContent>
      </Card>
    </div>
  );
}
