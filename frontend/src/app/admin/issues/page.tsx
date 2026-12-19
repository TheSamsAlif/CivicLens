"use client";

import * as React from "react";
import {
  AlertCircle,
  CheckCircle2,
  Download,
  ImageIcon,
  Search,
  Trash2,
  X,
} from "lucide-react";
import {
  API_BASE_URL,
  apiRequest,
  ApiError,
  fetchProtectedImageBlobUrl,
  getStoredToken,
  type ApiCategory,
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
import { Input, Select, Textarea } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { SeverityBadge, StatusBadge } from "@/components/issues/issue-badges";
import { formatRelativeDate } from "@/lib/utils";

export default function AdminIssuesPage() {
  const [data, setData] = React.useState<ApiPaginated<ApiIssue> | null>(null);
  const [categories, setCategories] = React.useState<ApiCategory[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const [query, setQuery] = React.useState("");
  const [category, setCategory] = React.useState("all");
  const [statusFilter, setStatusFilter] = React.useState("all");
  const [page, setPage] = React.useState(1);

  const [selected, setSelected] = React.useState<ApiIssue | null>(null);
  const [selectedImageUrl, setSelectedImageUrl] = React.useState<string | null>(null);
  const [actionMsg, setActionMsg] = React.useState<string | null>(null);
  const [actionErr, setActionErr] = React.useState<string | null>(null);

  // Status transition form
  const [nextStatus, setNextStatus] = React.useState("under_review");
  const [reason, setReason] = React.useState("");
  const [duplicateRef, setDuplicateRef] = React.useState("");

  // AI correction form
  const [corrCategory, setCorrCategory] = React.useState("");
  const [corrSeverity, setCorrSeverity] = React.useState("medium");
  const [corrExplanation, setCorrExplanation] = React.useState("");

  const [confirmDelete, setConfirmDelete] = React.useState<ApiIssue | null>(null);

  const load = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const p = new URLSearchParams({ page: String(page), page_size: "15" });
      if (query.trim()) p.set("search", query.trim());
      if (category !== "all") p.set("category", category);
      if (statusFilter !== "all") p.set("status", statusFilter);

      const [cats, pageRes] = await Promise.all([
        apiRequest<ApiCategory[]>("/categories"),
        apiRequest<ApiPaginated<ApiIssue>>(`/admin/issues?${p.toString()}`),
      ]);
      setCategories(cats);
      setData(pageRes);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to load issues.");
    } finally {
      setLoading(false);
    }
  }, [page, query, category, statusFilter]);

  React.useEffect(() => {
    const t = setTimeout(load, 200);
    return () => clearTimeout(t);
  }, [load]);

  const openIssue = async (issue: ApiIssue) => {
    setSelected(issue);
    setActionMsg(null);
    setActionErr(null);
    setReason("");
    setDuplicateRef("");
    setCorrCategory(issue.category_slug || "");
    setCorrSeverity(issue.severity_level);
    setCorrExplanation("");
    setNextStatus(
      issue.complaint_status === "submitted"
        ? "under_review"
        : issue.complaint_status === "under_review"
          ? "verified"
          : issue.complaint_status === "verified"
            ? "in_progress"
            : "resolved"
    );
    if (selectedImageUrl) URL.revokeObjectURL(selectedImageUrl);
    setSelectedImageUrl(null);
    if (issue.images && issue.images.length > 0) {
      try {
        const url = await fetchProtectedImageBlobUrl(issue.id, issue.images[0].id);
        setSelectedImageUrl(url);
      } catch {
        // Ignore preview error
      }
    }
  };

  const handleStatusUpdate = async () => {
    if (!selected) return;
    setActionErr(null);
    setActionMsg(null);
    try {
      const payload: Record<string, unknown> = {
        new_status: nextStatus,
        reason: reason.trim() || undefined,
      };
      if (nextStatus === "duplicate") {
        payload.duplicate_of_issue_id = duplicateRef.trim();
      }
      const updated = await apiRequest<ApiIssue>(
        `/admin/issues/${selected.id}/status`,
        {
          method: "PATCH",
          body: JSON.stringify(payload),
        }
      );
      setSelected(updated);
      setActionMsg(`Status updated to "${updated.complaint_status}" and logged.`);
      load();
    } catch (err) {
      setActionErr(err instanceof ApiError ? err.message : "Status update failed.");
    }
  };

  const handleAICorrection = async () => {
    if (!selected) return;
    setActionErr(null);
    setActionMsg(null);
    try {
      const updated = await apiRequest<ApiIssue>(
        `/admin/issues/${selected.id}/ai-correction`,
        {
          method: "PATCH",
          body: JSON.stringify({
            corrected_category_slug: corrCategory || undefined,
            adjusted_severity: corrSeverity,
            explanation: corrExplanation.trim(),
          }),
        }
      );
      setSelected(updated);
      setActionMsg("Category / severity correction saved to audit log.");
      load();
    } catch (err) {
      setActionErr(err instanceof ApiError ? err.message : "Correction failed.");
    }
  };

  const handleConfirmDelete = async () => {
    if (!confirmDelete) return;
    try {
      await apiRequest(`/issues/${confirmDelete.id}`, { method: "DELETE" });
      setConfirmDelete(null);
      if (selected?.id === confirmDelete.id) setSelected(null);
      load();
    } catch (err) {
      setActionErr(err instanceof ApiError ? err.message : "Delete failed.");
      setConfirmDelete(null);
    }
  };

  const handleExportCsv = async () => {
    const p = new URLSearchParams();
    if (category !== "all") p.set("category", category);
    if (statusFilter !== "all") p.set("status", statusFilter);
    const token = getStoredToken();
    const res = await fetch(`${API_BASE_URL}/admin/reports/export?${p.toString()}`, {
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      credentials: "include",
    });
    if (!res.ok) return;
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "civiclens-issues-report.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="All Civic Issues"
        description="Search, verify, transition status, correct AI predictions, and export real database reports."
        actions={
          <Button variant="secondary" size="sm" onClick={handleExportCsv}>
            <Download className="h-4 w-4" />
            Export Filtered CSV
          </Button>
        }
      />

      <div className="surface-card rounded-2xl p-4 grid grid-cols-1 md:grid-cols-12 gap-3">
        <div className="relative md:col-span-6">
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
        <Select value={category} onChange={(e) => { setPage(1); setCategory(e.target.value); }} className="md:col-span-3">
          <option value="all">All Categories</option>
          {categories.map((c) => (
            <option key={c.id} value={c.slug}>{c.name_en}</option>
          ))}
        </Select>
        <Select value={statusFilter} onChange={(e) => { setPage(1); setStatusFilter(e.target.value); }} className="md:col-span-3">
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
        <ErrorState description={error} action={<Button variant="secondary" size="sm" onClick={load}>Retry</Button>} />
      ) : loading ? (
        <LoadingState label="Loading civic issues..." />
      ) : !data || data.items.length === 0 ? (
        <EmptyState title="No issues found" description="Try adjusting your filters or wait for citizen submissions." />
      ) : (
        <Card>
          <CardContent className="p-0 overflow-x-auto">
            <table className="w-full min-w-[820px] text-left text-sm">
              <thead>
                <tr className="border-b border-slate-800 bg-navy-900/50 text-[11px] uppercase tracking-wider text-slate-400">
                  <th className="py-3.5 px-5 font-medium">Report ID / Title</th>
                  <th className="py-3.5 px-4 font-medium">Category</th>
                  <th className="py-3.5 px-4 font-medium">Zone</th>
                  <th className="py-3.5 px-4 font-medium">Severity</th>
                  <th className="py-3.5 px-4 font-medium">Status</th>
                  <th className="py-3.5 px-4 font-medium">Date</th>
                  <th className="py-3.5 px-5 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {data.items.map((issue) => (
                  <tr key={issue.id} className="hover:bg-navy-900/45">
                    <td className="py-3.5 px-5">
                      <p className="font-mono text-xs text-teal-400">{issue.tracking_code}</p>
                      <p className="text-xs text-slate-200 max-w-[230px] truncate">{issue.title}</p>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-slate-300">{issue.category_name || issue.category_slug}</td>
                    <td className="py-3.5 px-4 text-xs text-slate-400">{issue.zone || "Unspecified"}</td>
                    <td className="py-3.5 px-4"><SeverityBadge severity={issue.severity_level} /></td>
                    <td className="py-3.5 px-4"><StatusBadge status={issue.complaint_status} /></td>
                    <td className="py-3.5 px-4 text-xs font-mono text-slate-400">{formatRelativeDate(issue.created_at)}</td>
                    <td className="py-3.5 px-5 text-right">
                      <div className="inline-flex items-center gap-2">
                        <Button variant="secondary" size="sm" onClick={() => openIssue(issue)}>
                          Review
                        </Button>
                        <Button
                          variant="danger"
                          size="icon"
                          onClick={() => setConfirmDelete(issue)}
                          aria-label={`Delete ${issue.tracking_code}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
      )}

      {/* Review Drawer / Modal */}
      {selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs">
          <div className="surface-card w-full max-w-3xl max-h-[90vh] overflow-y-auto rounded-2xl p-6 space-y-5">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="font-mono text-xs text-teal-400">{selected.tracking_code}</p>
                <h2 className="text-lg font-bold text-slate-50">{selected.title}</h2>
                <p className="text-xs text-slate-400 mt-1">{selected.description}</p>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {actionMsg && (
              <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2.5 text-xs text-emerald-200 flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
                {actionMsg}
              </div>
            )}
            {actionErr && (
              <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-200 flex items-center gap-2">
                <AlertCircle className="h-4 w-4 text-rose-400 shrink-0" />
                {actionErr}
              </div>
            )}

            <div className="flex flex-wrap gap-2">
              <StatusBadge status={selected.complaint_status} />
              <SeverityBadge severity={selected.severity_level} />
              <Badge variant="outline" className="capitalize">
                Verification: {selected.verification_status.replace("_", " ")}
              </Badge>
            </div>

            {/* Uploaded image */}
            <div className="rounded-xl border border-slate-800 bg-navy-950 p-3">
              <p className="text-xs font-medium text-slate-400 flex items-center gap-1.5 mb-2">
                <ImageIcon className="h-3.5 w-3.5 text-teal-400" />
                Uploaded Photograph
              </p>
              {selectedImageUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={selectedImageUrl} alt={selected.title} className="max-h-56 rounded-lg object-contain mx-auto" />
              ) : (
                <p className="text-xs text-slate-500 py-4 text-center">No image attached.</p>
              )}
            </div>

            {/* Status & Verification Update */}
            <div className="rounded-xl border border-slate-800 bg-navy-900/60 p-4 space-y-3">
              <h3 className="text-sm font-semibold text-slate-100">Status & Verification Workflow</h3>
              <div className="grid sm:grid-cols-2 gap-3">
                <Select value={nextStatus} onChange={(e) => setNextStatus(e.target.value)}>
                  <option value="under_review">Under Review</option>
                  <option value="verified">Verified</option>
                  <option value="in_progress">In Progress</option>
                  <option value="resolved">Resolved</option>
                  <option value="rejected">Rejected (reason required)</option>
                  <option value="duplicate">Duplicate (reason + ID required)</option>
                </Select>
                {nextStatus === "duplicate" && (
                  <Input
                    placeholder="Primary Issue UUID"
                    value={duplicateRef}
                    onChange={(e) => setDuplicateRef(e.target.value)}
                  />
                )}
              </div>
              <Textarea
                placeholder="Reason or officer note (required for Rejected / Duplicate)..."
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                className="min-h-[70px]"
              />
              <Button size="sm" onClick={handleStatusUpdate}>
                Apply Status Transition
              </Button>
            </div>

            {/* AI Category / Severity Correction */}
            <div className="rounded-xl border border-slate-800 bg-navy-900/60 p-4 space-y-3">
              <h3 className="text-sm font-semibold text-slate-100">
                Correct Category / Adjust Severity
              </h3>
              <div className="grid sm:grid-cols-2 gap-3">
                <Select value={corrCategory} onChange={(e) => setCorrCategory(e.target.value)}>
                  {categories.map((c) => (
                    <option key={c.id} value={c.slug}>{c.name_en}</option>
                  ))}
                </Select>
                <Select value={corrSeverity} onChange={(e) => setCorrSeverity(e.target.value)}>
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                  <option value="critical">Critical</option>
                </Select>
              </div>
              <Textarea
                placeholder="Explanation for correction / severity adjustment (min 5 chars)..."
                value={corrExplanation}
                onChange={(e) => setCorrExplanation(e.target.value)}
                className="min-h-[70px]"
              />
              <Button variant="secondary" size="sm" onClick={handleAICorrection}>
                Save Correction to Audit Log
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Confirmation Dialog for Destructive Delete */}
      {confirmDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
          <div className="surface-card w-full max-w-md rounded-2xl p-6 space-y-4">
            <h3 className="text-lg font-bold text-slate-50">Confirm Deletion</h3>
            <p className="text-xs text-slate-400">
              Permanently delete <strong className="font-mono text-rose-300">{confirmDelete.tracking_code}</strong>? This destructive action will be recorded in the administrative audit log.
            </p>
            <div className="flex justify-end gap-2">
              <Button variant="secondary" size="sm" onClick={() => setConfirmDelete(null)}>
                Cancel
              </Button>
              <Button variant="danger" size="sm" onClick={handleConfirmDelete}>
                Delete Permanently
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
