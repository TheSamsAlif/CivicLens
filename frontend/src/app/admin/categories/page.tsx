"use client";

import * as React from "react";
import { Plus } from "lucide-react";
import { apiRequest, ApiError, type ApiCategory } from "@/lib/api";
import { ErrorState, LoadingState, PageHeader } from "@/components/shared/states";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

export default function CategoryManagementPage() {
  const [cats, setCats] = React.useState<ApiCategory[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);
  const [slug, setSlug] = React.useState("");
  const [nameEn, setNameEn] = React.useState("");
  const [nameBn, setNameBn] = React.useState("");

  const load = React.useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setCats(await apiRequest<ApiCategory[]>("/categories?include_inactive=true"));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to load categories.");
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    load();
  }, [load]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await apiRequest("/categories", {
        method: "POST",
        body: JSON.stringify({
          slug: slug.trim().toLowerCase(),
          name_en: nameEn.trim(),
          name_bn: nameBn.trim() || undefined,
        }),
      });
      setSlug("");
      setNameEn("");
      setNameBn("");
      load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Failed to create category.");
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Category Management"
        description="Manage live civic issue categories stored in PostgreSQL."
      />

      {error && <ErrorState description={error} />}

      <Card>
        <CardHeader><CardTitle>Add Category</CardTitle></CardHeader>
        <CardContent>
          <form onSubmit={handleCreate} className="grid sm:grid-cols-4 gap-3">
            <Input placeholder="slug (e.g., drainage)" value={slug} onChange={(e) => setSlug(e.target.value)} required />
            <Input placeholder="Name (English)" value={nameEn} onChange={(e) => setNameEn(e.target.value)} required />
            <Input placeholder="নাম (বাংলা)" value={nameBn} onChange={(e) => setNameBn(e.target.value)} />
            <Button type="submit">
              <Plus className="h-4 w-4" />
              Create
            </Button>
          </form>
        </CardContent>
      </Card>

      {loading ? (
        <LoadingState label="Loading categories..." />
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {cats.map((c) => (
            <div key={c.id} className="surface-card rounded-2xl p-5 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-slate-100">{c.name_en}</h3>
                <Badge variant={c.is_active ? "accent" : "outline"}>
                  {c.is_active ? "Active" : "Inactive"}
                </Badge>
              </div>
              {c.name_bn && <p className="text-xs text-teal-300">{c.name_bn}</p>}
              <p className="text-xs font-mono text-slate-500">
                slug: {c.slug} • SLA: {c.default_sla_hours}h
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
