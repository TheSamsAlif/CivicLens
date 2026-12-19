"use client";

import * as React from "react";
import { AlertCircle, CheckCircle2, Loader2 } from "lucide-react";
import { PageHeader } from "@/components/shared/states";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/components/providers/auth-context";
import { useLanguage } from "@/components/providers/language-context";
import { ApiError } from "@/lib/api";

export default function CitizenSettingsPage() {
  const { user, updateProfile } = useAuth();
  const { locale, setLocale, t } = useLanguage();

  const [fullName, setFullName] = React.useState(user?.full_name || "");
  const [phone, setPhone] = React.useState(user?.phone || "");
  const [zone, setZone] = React.useState(user?.assigned_zone || "DNCC Zone 4 (Mirpur)");
  const [saving, setSaving] = React.useState(false);
  const [saved, setSaved] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (user) {
      setFullName(user.full_name);
      setPhone(user.phone || "");
      setZone(user.assigned_zone || "DNCC Zone 4 (Mirpur)");
    }
  }, [user]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaved(false);
    if (fullName.trim().length < 2) {
      setError("Full name must be at least 2 characters.");
      return;
    }
    setSaving(true);
    try {
      await updateProfile({
        full_name: fullName.trim(),
        phone: phone.trim() || undefined,
        assigned_zone: zone,
      });
      setSaved(true);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : "Unable to save profile changes."
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <PageHeader
        title={t("profileSettings")}
        description="Update your profile information stored securely in PostgreSQL."
      />

      {saved && (
        <div
          role="status"
          className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3.5 text-xs text-emerald-200 flex items-center gap-2"
        >
          <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
          Profile updated successfully.
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3.5 text-xs text-rose-200 flex items-center gap-2"
        >
          <AlertCircle className="h-4 w-4 text-rose-400 shrink-0" />
          {error}
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Personal Information</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSave} className="space-y-4">
            <div className="grid sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-slate-300">
                  Full Name
                </label>
                <Input
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  disabled={saving}
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-slate-300">
                  Phone Number
                </label>
                <Input
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+880 17XX-XXXXXX"
                  disabled={saving}
                />
              </div>
            </div>
            <div className="grid sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-slate-300">
                  Email Address (read-only)
                </label>
                <Input value={user?.email || ""} disabled />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-medium text-slate-300">
                  Default Dhaka Zone
                </label>
                <Select
                  value={zone}
                  onChange={(e) => setZone(e.target.value)}
                  disabled={saving}
                >
                  <option>DNCC Zone 1 (Uttara)</option>
                  <option>DNCC Zone 3 (Gulshan / Banani)</option>
                  <option>DNCC Zone 4 (Mirpur)</option>
                  <option>DNCC Zone 5 (Farmgate / Tejgaon)</option>
                  <option>DSCC Zone 1 (Dhanmondi)</option>
                  <option>DSCC Zone 2 (Motijheel)</option>
                </Select>
              </div>
            </div>
            <div className="pt-2">
              <Button type="submit" disabled={saving}>
                {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                Save Profile
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Language / ভাষা</CardTitle>
        </CardHeader>
        <CardContent className="flex gap-3">
          <Button
            variant={locale === "en" ? "primary" : "secondary"}
            size="sm"
            onClick={() => setLocale("en")}
          >
            English
          </Button>
          <Button
            variant={locale === "bn" ? "primary" : "secondary"}
            size="sm"
            onClick={() => setLocale("bn")}
          >
            বাংলা (Bangla)
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
