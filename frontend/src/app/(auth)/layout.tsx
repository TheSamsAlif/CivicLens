import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import { BrandLogo } from "@/components/ui/brand-logo";
import { DemoNoticeBanner } from "@/components/shared/states";

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen bg-navy-950 text-slate-100 grid lg:grid-cols-12">
      {/* Brand panel on desktop */}
      <div className="hidden lg:flex lg:col-span-5 flex-col justify-between p-10 border-r border-slate-800/80 bg-navy-900/60 relative overflow-hidden">
        <div className="absolute inset-0 bg-city-grid opacity-50" />
        <div
          className="pointer-events-none absolute bottom-0 left-0 h-72 w-72 rounded-full blur-3xl opacity-20"
          style={{
            background: "radial-gradient(circle, #14b8a6 0%, transparent 70%)",
          }}
        />
        <div className="relative z-10">
          <BrandLogo subtitle="Smart City Platform" />
        </div>

        <div className="relative z-10 space-y-5 max-w-md">
          <div className="inline-flex items-center gap-2 rounded-full border border-teal-500/30 bg-teal-500/10 px-3 py-1 text-xs font-medium text-teal-300">
            <ShieldCheck className="h-3.5 w-3.5" />
            Planned JWT HttpOnly Cookie Auth
          </div>
          <h1 className="text-3xl font-bold tracking-tight leading-tight text-slate-50">
            Civic accountability built for Dhaka&apos;s scale.
          </h1>
          <p className="text-sm text-slate-400 leading-relaxed">
            Sign in to submit urban infrastructure reports, track ward response
            updates, or access the city administration console.
          </p>
          <DemoNoticeBanner compact />
        </div>

        <p className="relative z-10 text-xs text-slate-500">
          UI validation demo — authentication endpoints are planned for Phase 2
          (FastAPI + Argon2id).
        </p>
      </div>

      {/* Form column */}
      <div className="lg:col-span-7 flex flex-col justify-center px-4 sm:px-8 py-10">
        <div className="mx-auto w-full max-w-md space-y-6">
          <div className="flex items-center justify-between lg:hidden">
            <BrandLogo />
            <Link
              href="/"
              className="text-xs text-slate-400 hover:text-teal-300 transition-colors"
            >
              Back home
            </Link>
          </div>
          {children}
        </div>
      </div>
    </div>
  );
}
