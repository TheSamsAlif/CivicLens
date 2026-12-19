"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Loader2,
  LocateFixed,
  MapPin,
  UploadCloud,
  X,
} from "lucide-react";
import {
  apiRequest,
  ApiError,
  uploadIssueImageWithProgress,
  type ApiCategory,
  type ApiIssue,
} from "@/lib/api";
import { PageHeader } from "@/components/shared/states";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Select, Textarea } from "@/components/ui/input";
import { LocationPicker } from "@/components/maps/location-picker-client";
import { useLanguage } from "@/components/providers/language-context";
import { cn } from "@/lib/utils";

type Severity = "low" | "medium" | "high" | "critical";

export default function ReportProblemPage() {
  const router = useRouter();
  const { locale, t } = useLanguage();

  const [step, setStep] = React.useState<1 | 2 | 3>(1);
  const [categories, setCategories] = React.useState<ApiCategory[]>([]);
  const [loadingCats, setLoadingCats] = React.useState(true);
  const [catsError, setCatsError] = React.useState<string | null>(null);

  // Form state
  const [title, setTitle] = React.useState("");
  const [categorySlug, setCategorySlug] = React.useState("");
  const [severity, setSeverity] = React.useState<Severity>("medium");
  const [description, setDescription] = React.useState("");
  const [zone, setZone] = React.useState("DNCC Zone 4 (Mirpur)");
  const [ward, setWard] = React.useState("");
  const [addressText, setAddressText] = React.useState("");
  const [latitude, setLatitude] = React.useState(23.7806);
  const [longitude, setLongitude] = React.useState(90.4006);
  const [geoStatus, setGeoStatus] = React.useState<string | null>(null);
  const [geoLoading, setGeoLoading] = React.useState(false);

  // Photo state
  const [photoFile, setPhotoFile] = React.useState<File | null>(null);
  const [photoPreviewUrl, setPhotoPreviewUrl] = React.useState<string | null>(null);
  const [photoError, setPhotoError] = React.useState<string | null>(null);

  // Validation & submission state
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const [submitError, setSubmitError] = React.useState<string | null>(null);
  const [submitting, setSubmitting] = React.useState(false);
  const [uploadProgress, setUploadProgress] = React.useState<number>(0);
  const [createdIssue, setCreatedIssue] = React.useState<ApiIssue | null>(null);
  const submitLockRef = React.useRef(false);

  React.useEffect(() => {
    let active = true;
    setLoadingCats(true);
    setCatsError(null);
    apiRequest<ApiCategory[]>("/categories")
      .then((data) => {
        if (!active) return;
        setCategories(data);
        if (data.length > 0) setCategorySlug((prev) => prev || data[0].slug);
      })
      .catch((err) => {
        if (!active) return;
        setCatsError(
          err instanceof ApiError
            ? err.message
            : "Failed to load issue categories from the backend."
        );
      })
      .finally(() => {
        if (active) setLoadingCats(false);
      });
    return () => {
      active = false;
    };
  }, []);

  React.useEffect(() => {
    return () => {
      if (photoPreviewUrl) URL.revokeObjectURL(photoPreviewUrl);
    };
  }, [photoPreviewUrl]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setPhotoError(null);
    const file = e.target.files?.[0];
    if (!file) return;
    const allowed = ["image/jpeg", "image/png", "image/webp"];
    if (!allowed.includes(file.type)) {
      setPhotoError("Only JPEG, PNG, and WebP photographs are allowed.");
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setPhotoError("Image size must not exceed 10 MB.");
      return;
    }
    if (photoPreviewUrl) URL.revokeObjectURL(photoPreviewUrl);
    setPhotoFile(file);
    setPhotoPreviewUrl(URL.createObjectURL(file));
  };

  const handleUseMyLocation = () => {
    setGeoStatus(null);
    if (!("geolocation" in navigator)) {
      setGeoStatus("Browser geolocation is not supported on this device.");
      return;
    }
    setGeoLoading(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setLatitude(Number(position.coords.latitude.toFixed(6)));
        setLongitude(Number(position.coords.longitude.toFixed(6)));
        setGeoStatus("Current location applied from browser GPS.");
        setGeoLoading(false);
      },
      (err) => {
        setGeoStatus(
          err.code === err.PERMISSION_DENIED
            ? "Location permission was denied. Click on the map to place a pin manually."
            : "Unable to determine your location right now. Click on the map instead."
        );
        setGeoLoading(false);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const validateStep1 = () => {
    const next: Record<string, string> = {};
    if (title.trim().length < 5) {
      next.title = "Title must be at least 5 characters.";
    }
    if (!categorySlug) {
      next.category = "Select an issue category.";
    }
    if (description.trim().length < 10) {
      next.description = "Description must be at least 10 characters (Bangla or English).";
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const validateStep2 = () => {
    const next: Record<string, string> = {};
    if (latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180) {
      next.location = "Invalid map coordinates.";
    }
    if (addressText.trim().length < 3) {
      next.addressText = "Provide a brief road name or nearby landmark.";
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async () => {
    if (submitLockRef.current || submitting) return;
    setSubmitError(null);
    submitLockRef.current = true;
    setSubmitting(true);
    setUploadProgress(0);

    try {
      const issue = await apiRequest<ApiIssue>("/issues", {
        method: "POST",
        body: JSON.stringify({
          title: title.trim(),
          description: description.trim(),
          category_slug: categorySlug,
          latitude,
          longitude,
          address_text: addressText.trim() || undefined,
          city_code: "DAC",
          zone,
          ward: ward.trim() || undefined,
          severity_level: severity,
        }),
      });

      if (photoFile) {
        await uploadIssueImageWithProgress(issue.id, photoFile, (pct) =>
          setUploadProgress(pct)
        );
      }

      setCreatedIssue(issue);
      router.push(`/citizen/reports/${issue.id}`);
    } catch (err) {
      submitLockRef.current = false;
      setSubmitting(false);
      if (err instanceof ApiError) {
        setSubmitError(err.message);
      } else {
        setSubmitError("Failed to submit report. Please try again.");
      }
    }
  };

  const selectedCategory = categories.find((c) => c.slug === categorySlug);

  return (
    <div className="space-y-6 max-w-4xl">
      <PageHeader
        title={t("reportProblem")}
        description="Submit a verified civic infrastructure report directly to the CivicLens database."
      />

      {/* Step Indicator */}
      <div className="grid grid-cols-3 gap-2 sm:gap-3">
        {[
          { num: 1, label: t("detailsStep") },
          { num: 2, label: t("locationStep") },
          { num: 3, label: t("reviewStep") },
        ].map((item) => (
          <button
            key={item.num}
            type="button"
            disabled={item.num > step || submitting}
            onClick={() => setStep(item.num as 1 | 2 | 3)}
            className={cn(
              "rounded-xl border px-3 py-2.5 text-left transition-colors",
              step === item.num
                ? "border-teal-500/50 bg-teal-500/12 text-teal-200"
                : step > item.num
                  ? "border-emerald-500/30 bg-emerald-500/8 text-emerald-300 cursor-pointer"
                  : "border-slate-800 bg-navy-900/50 text-slate-500"
            )}
          >
            <span className="block font-mono text-[11px] font-semibold">
              0{item.num}
            </span>
            <span className="block text-xs font-medium truncate">{item.label}</span>
          </button>
        ))}
      </div>

      {catsError && (
        <div
          role="alert"
          className="rounded-xl border border-rose-500/35 bg-rose-500/10 p-4 text-xs text-rose-200 flex items-start gap-2.5"
        >
          <AlertCircle className="h-4 w-4 text-rose-400 shrink-0 mt-0.5" />
          <p>{catsError}</p>
        </div>
      )}

      {submitError && (
        <div
          role="alert"
          className="rounded-xl border border-rose-500/35 bg-rose-500/10 p-4 text-xs text-rose-200 flex items-start gap-2.5"
        >
          <AlertCircle className="h-4 w-4 text-rose-400 shrink-0 mt-0.5" />
          <p>{submitError}</p>
        </div>
      )}

      {createdIssue && (
        <div
          role="status"
          className="rounded-xl border border-emerald-500/35 bg-emerald-500/10 p-4 text-xs text-emerald-200 flex items-center gap-2.5"
        >
          <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
          <span>
            Report <strong className="font-mono">{createdIssue.tracking_code}</strong> saved!
            Redirecting to issue details...
          </span>
        </div>
      )}

      {/* STEP 1: Photo & Details */}
      {step === 1 && (
        <Card>
          <CardHeader>
            <CardTitle>{t("detailsStep")}</CardTitle>
            <p className="text-xs text-slate-400">
              You may write your title and description in Bangla (বাংলা) or English.
            </p>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="space-y-1.5">
              <label htmlFor="r-title" className="text-xs font-medium text-slate-300">
                Issue Title *
              </label>
              <Input
                id="r-title"
                placeholder="e.g., Deep pothole near Mirpur 10 / মিরপুর ১০ এর কাছে বড় গর্ত"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
              {errors.title && (
                <p className="text-xs text-rose-400">{errors.title}</p>
              )}
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label htmlFor="r-cat" className="text-xs font-medium text-slate-300">
                  {t("category")} *
                </label>
                <Select
                  id="r-cat"
                  value={categorySlug}
                  onChange={(e) => setCategorySlug(e.target.value)}
                  disabled={loadingCats || categories.length === 0}
                >
                  {loadingCats ? (
                    <option value="">Loading categories...</option>
                  ) : (
                    categories.map((cat) => (
                      <option key={cat.id} value={cat.slug}>
                        {locale === "bn" && cat.name_bn
                          ? `${cat.name_bn} (${cat.name_en})`
                          : cat.name_en}
                      </option>
                    ))
                  )}
                </Select>
                {errors.category && (
                  <p className="text-xs text-rose-400">{errors.category}</p>
                )}
              </div>

              <div className="space-y-1.5">
                <label htmlFor="r-sev" className="text-xs font-medium text-slate-300">
                  Severity Level
                </label>
                <Select
                  id="r-sev"
                  value={severity}
                  onChange={(e) => setSeverity(e.target.value as Severity)}
                >
                  <option value="low">Low — Minor inconvenience</option>
                  <option value="medium">Medium — Needs scheduled repair</option>
                  <option value="high">High — Safety / traffic hazard</option>
                  <option value="critical">Critical — Urgent intervention</option>
                </Select>
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="r-desc" className="text-xs font-medium text-slate-300">
                Description (Bangla or English) *
              </label>
              <Textarea
                id="r-desc"
                placeholder="Describe the issue clearly so ward officers can locate and resolve it..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
              {errors.description && (
                <p className="text-xs text-rose-400">{errors.description}</p>
              )}
            </div>

            {/* Photo Picker */}
            <div className="space-y-2">
              <span className="text-xs font-medium text-slate-300">
                {t("photoStep")} (JPEG, PNG, WebP — max 10 MB)
              </span>
              {photoPreviewUrl && photoFile ? (
                <div className="relative rounded-xl border border-slate-700 overflow-hidden bg-navy-950 p-3 flex items-center gap-4">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={photoPreviewUrl}
                    alt="Selected issue preview"
                    className="h-24 w-32 rounded-lg object-cover border border-slate-800 shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-slate-100 truncate">
                      {photoFile.name}
                    </p>
                    <p className="text-xs text-slate-400 font-mono">
                      {(photoFile.size / 1024).toFixed(1)} KB • {photoFile.type}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      if (photoPreviewUrl) URL.revokeObjectURL(photoPreviewUrl);
                      setPhotoFile(null);
                      setPhotoPreviewUrl(null);
                    }}
                    className="rounded-lg p-2 text-slate-400 hover:bg-slate-800 hover:text-rose-300"
                    aria-label="Remove photo"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              ) : (
                <label className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-700 bg-navy-900/60 px-6 py-7 text-center cursor-pointer hover:border-teal-500/50 transition-colors">
                  <UploadCloud className="h-6 w-6 text-teal-400 mb-2" />
                  <p className="text-xs font-medium text-slate-200">
                    Click to select a photograph
                  </p>
                  <p className="mt-1 text-[11px] text-slate-500">
                    Uploaded securely and verified server-side.
                  </p>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="sr-only"
                    onChange={handleFileChange}
                  />
                </label>
              )}
              {photoError && (
                <p className="text-xs text-rose-400">{photoError}</p>
              )}
            </div>

            <div className="flex justify-end pt-2">
              <Button
                onClick={() => {
                  if (validateStep1()) setStep(2);
                }}
                disabled={loadingCats || categories.length === 0}
              >
                {t("nextStep")}
                <ArrowRight className="h-4 w-4" />
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* STEP 2: Interactive Map Location */}
      {step === 2 && (
        <Card>
          <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <CardTitle>{t("locationStep")}</CardTitle>
              <p className="text-xs text-slate-400 mt-0.5">
                {t("geolocationHint")}
              </p>
            </div>
            <Button
              variant="secondary"
              size="sm"
              onClick={handleUseMyLocation}
              disabled={geoLoading}
            >
              {geoLoading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <LocateFixed className="h-3.5 w-3.5 text-teal-400" />
              )}
              {t("useMyLocation")}
            </Button>
          </CardHeader>
          <CardContent className="space-y-4">
            {geoStatus && (
              <p className="rounded-lg border border-slate-700 bg-navy-900 px-3 py-2 text-xs text-teal-200">
                {geoStatus}
              </p>
            )}

            <LocationPicker
              latitude={latitude}
              longitude={longitude}
              onChange={(lat, lng) => {
                setLatitude(lat);
                setLongitude(lng);
              }}
            />

            <div className="flex flex-wrap items-center gap-4 text-xs font-mono text-slate-300">
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="h-3.5 w-3.5 text-teal-400" />
                {latitude.toFixed(6)}° N, {longitude.toFixed(6)}° E
              </span>
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label htmlFor="r-zone" className="text-xs font-medium text-slate-300">
                  Dhaka Zone
                </label>
                <Select
                  id="r-zone"
                  value={zone}
                  onChange={(e) => setZone(e.target.value)}
                >
                  <option>DNCC Zone 1 (Uttara)</option>
                  <option>DNCC Zone 3 (Gulshan / Banani)</option>
                  <option>DNCC Zone 4 (Mirpur)</option>
                  <option>DNCC Zone 5 (Farmgate / Tejgaon)</option>
                  <option>DSCC Zone 1 (Dhanmondi)</option>
                  <option>DSCC Zone 2 (Motijheel)</option>
                </Select>
              </div>
              <div className="space-y-1.5">
                <label htmlFor="r-ward" className="text-xs font-medium text-slate-300">
                  Ward (optional)
                </label>
                <Input
                  id="r-ward"
                  placeholder="e.g., Ward 14"
                  value={ward}
                  onChange={(e) => setWard(e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="r-addr" className="text-xs font-medium text-slate-300">
                Road / Landmark *
              </label>
              <Input
                id="r-addr"
                placeholder="e.g., Begum Rokeya Sarani, opposite Mirpur 10 metro"
                value={addressText}
                onChange={(e) => setAddressText(e.target.value)}
              />
              {errors.addressText && (
                <p className="text-xs text-rose-400">{errors.addressText}</p>
              )}
            </div>

            <div className="flex items-center justify-between pt-2">
              <Button variant="ghost" onClick={() => setStep(1)}>
                <ArrowLeft className="h-4 w-4" />
                {t("prevStep")}
              </Button>
              <Button
                onClick={() => {
                  if (validateStep2()) setStep(3);
                }}
              >
                {t("nextStep")}
                <ArrowRight className="h-4 w-4" />
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* STEP 3: Review & Submit */}
      {step === 3 && (
        <Card>
          <CardHeader>
            <CardTitle>{t("reviewStep")}</CardTitle>
            <p className="text-xs text-slate-400">
              Review all details before submitting to the CivicLens backend.
            </p>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="grid sm:grid-cols-2 gap-4 rounded-xl border border-slate-800 bg-navy-900/60 p-4 text-sm">
              <div>
                <p className="text-[11px] uppercase tracking-wider text-slate-400">
                  Title
                </p>
                <p className="mt-1 font-semibold text-slate-100">{title}</p>
              </div>
              <div>
                <p className="text-[11px] uppercase tracking-wider text-slate-400">
                  {t("category")}
                </p>
                <p className="mt-1 font-semibold text-teal-300">
                  {selectedCategory?.name_en ?? categorySlug}
                </p>
              </div>
              <div className="sm:col-span-2">
                <p className="text-[11px] uppercase tracking-wider text-slate-400">
                  Description
                </p>
                <p className="mt-1 text-slate-300 leading-relaxed">{description}</p>
              </div>
              <div>
                <p className="text-[11px] uppercase tracking-wider text-slate-400">
                  {t("location")}
                </p>
                <p className="mt-1 text-slate-200">{addressText}</p>
                <p className="text-xs font-mono text-slate-400 mt-0.5">
                  {zone} {ward ? `• ${ward}` : ""} • {latitude.toFixed(5)}, {longitude.toFixed(5)}
                </p>
              </div>
              <div>
                <p className="text-[11px] uppercase tracking-wider text-slate-400">
                  Severity & Photo
                </p>
                <p className="mt-1 text-slate-200 capitalize">
                  {severity} • {photoFile ? photoFile.name : "No photo attached"}
                </p>
              </div>
            </div>

            {photoPreviewUrl && (
              <div className="rounded-xl border border-slate-800 overflow-hidden bg-navy-950 max-w-sm">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={photoPreviewUrl}
                  alt="Review attachment"
                  className="w-full h-44 object-cover"
                />
              </div>
            )}

            {submitting && photoFile && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs text-slate-300">
                  <span>Uploading photo evidence...</span>
                  <span className="font-mono text-teal-300">{uploadProgress}%</span>
                </div>
                <div className="h-2 w-full rounded-full bg-slate-800 overflow-hidden">
                  <div
                    className="h-full bg-teal-400 transition-all duration-150"
                    style={{ width: `${uploadProgress}%` }}
                  />
                </div>
              </div>
            )}

            <div className="flex items-center justify-between pt-2">
              <Button
                variant="ghost"
                onClick={() => setStep(2)}
                disabled={submitting}
              >
                <ArrowLeft className="h-4 w-4" />
                {t("prevStep")}
              </Button>
              <Button size="lg" onClick={handleSubmit} disabled={submitting}>
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    {t("submitting")}
                  </>
                ) : (
                  t("submitReport")
                )}
              </Button>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
