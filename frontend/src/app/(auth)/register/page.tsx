"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, ArrowRight, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/input";
import { useAuth } from "@/components/providers/auth-context";
import { ApiError } from "@/lib/api";

export default function RegisterPage() {
  const router = useRouter();
  const { register, user, loading } = useAuth();
  const [fullName, setFullName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [phone, setPhone] = React.useState("");
  const [zone, setZone] = React.useState("DNCC Zone 4 (Mirpur)");
  const [password, setPassword] = React.useState("");
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  const [apiError, setApiError] = React.useState<string | null>(null);
  const [submitting, setSubmitting] = React.useState(false);

  React.useEffect(() => {
    if (!loading && user) {
      router.replace("/citizen");
    }
  }, [user, loading, router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setApiError(null);
    const next: Record<string, string> = {};
    if (fullName.trim().length < 2) next.fullName = "Enter your full name.";
    if (!email.trim() || !email.includes("@")) next.email = "Enter a valid email address.";
    if (password.length < 8) next.password = "Use at least 8 characters.";
    setErrors(next);
    if (Object.keys(next).length > 0) return;

    setSubmitting(true);
    try {
      await register({
        full_name: fullName.trim(),
        email: email.trim().toLowerCase(),
        password,
        phone: phone.trim() || undefined,
        city_code: "DAC",
        assigned_zone: zone,
      });
      router.replace("/citizen");
    } catch (err) {
      if (err instanceof ApiError) {
        setApiError(err.message);
      } else {
        setApiError("Unable to create account. Please try again.");
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="surface-card rounded-2xl p-6 sm:p-8 space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight text-slate-50">
          Create your account
        </h2>
        <p className="mt-1 text-sm text-slate-400">
          Register as a Dhaka citizen to submit and track infrastructure issues.
        </p>
      </div>

      {apiError && (
        <div
          role="alert"
          className="rounded-xl border border-rose-500/35 bg-rose-500/10 p-3.5 text-xs text-rose-200 flex items-start gap-2.5"
        >
          <AlertCircle className="h-4 w-4 shrink-0 text-rose-400 mt-0.5" />
          <p>{apiError}</p>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <div className="space-y-1.5">
          <label htmlFor="reg-name" className="text-xs font-medium text-slate-300">
            Full name
          </label>
          <Input
            id="reg-name"
            placeholder="e.g., Nafis Rahman"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            aria-invalid={Boolean(errors.fullName)}
            disabled={submitting}
          />
          {errors.fullName && (
            <p className="text-xs text-rose-400 flex items-center gap-1">
              <AlertCircle className="h-3.5 w-3.5" />
              {errors.fullName}
            </p>
          )}
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label htmlFor="reg-email" className="text-xs font-medium text-slate-300">
              Email address
            </label>
            <Input
              id="reg-email"
              type="email"
              placeholder="you@example.org"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={submitting}
            />
            {errors.email && (
              <p className="text-xs text-rose-400">{errors.email}</p>
            )}
          </div>
          <div className="space-y-1.5">
            <label htmlFor="reg-phone" className="text-xs font-medium text-slate-300">
              Phone number (optional)
            </label>
            <Input
              id="reg-phone"
              type="tel"
              placeholder="+880 17XX-XXXXXX"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              disabled={submitting}
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="reg-zone" className="text-xs font-medium text-slate-300">
            Primary Dhaka zone
          </label>
          <Select
            id="reg-zone"
            value={zone}
            onChange={(e) => setZone(e.target.value)}
            disabled={submitting}
          >
            <option>DNCC Zone 1 (Uttara)</option>
            <option>DNCC Zone 3 (Gulshan / Banani)</option>
            <option>DNCC Zone 4 (Mirpur)</option>
            <option>DNCC Zone 5 (Farmgate / Mohammadpur)</option>
            <option>DSCC Zone 1 (Dhanmondi / New Market)</option>
            <option>DSCC Zone 2 (Motijheel / Khilgaon)</option>
          </Select>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="reg-password" className="text-xs font-medium text-slate-300">
            Password
          </label>
          <Input
            id="reg-password"
            type="password"
            placeholder="Minimum 8 characters"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            disabled={submitting}
          />
          {errors.password && (
            <p className="text-xs text-rose-400">{errors.password}</p>
          )}
        </div>

        <Button type="submit" size="lg" className="w-full" disabled={submitting}>
          {submitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Creating account...
            </>
          ) : (
            <>
              Create Account
              <ArrowRight className="h-4 w-4" />
            </>
          )}
        </Button>
      </form>

      <div className="pt-4 border-t border-slate-800/80 flex items-center justify-between text-xs text-slate-400">
        <span>Already have an account?</span>
        <Link href="/login" className="font-semibold text-teal-400 hover:text-teal-300">
          Sign in
        </Link>
      </div>
    </div>
  );
}
