"use client";

import * as React from "react";
import Link from "next/link";
import { AlertCircle, ArrowLeft, CheckCircle2, Mail } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export default function ForgotPasswordPage() {
  const [email, setEmail] = React.useState("");
  const [error, setError] = React.useState("");
  const [sent, setSent] = React.useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !email.includes("@")) {
      setError("Enter a valid email address.");
      return;
    }
    setError("");
    setSent(true);
  };

  return (
    <div className="surface-card rounded-2xl p-6 sm:p-8 space-y-6">
      <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-teal-500/12 border border-teal-500/25 text-teal-300">
        <Mail className="h-5 w-5" />
      </div>

      <div>
        <h2 className="text-2xl font-bold tracking-tight text-slate-50">
          Reset your password
        </h2>
        <p className="mt-1 text-sm text-slate-400">
          Enter the email linked to your CivicLens account to preview the recovery
          flow.
        </p>
      </div>

      {sent ? (
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-xs text-emerald-200 flex items-start gap-2.5">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400 mt-0.5" />
          <div>
            <p className="font-semibold">Reset link simulated</p>
            <p className="text-emerald-200/80 mt-0.5">
              In production, a time-limited reset token would be emailed to{" "}
              <span className="font-mono">{email}</span>.
            </p>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          <div className="space-y-1.5">
            <label htmlFor="reset-email" className="text-xs font-medium text-slate-300">
              Email address
            </label>
            <Input
              id="reset-email"
              type="email"
              placeholder="name@example.bd"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            {error && (
              <p className="text-xs text-rose-400 flex items-center gap-1">
                <AlertCircle className="h-3.5 w-3.5" />
                {error}
              </p>
            )}
          </div>
          <Button type="submit" size="lg" className="w-full">
            Send Recovery Link (Demo)
          </Button>
        </form>
      )}

      <Link
        href="/login"
        className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-teal-300 transition-colors"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to sign in
      </Link>
    </div>
  );
}
