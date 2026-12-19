import Link from "next/link";
import {
  ArrowRight,
  BarChart3,
  Camera,
  CheckCircle2,
  CopyCheck,
  Flame,
  Layers,
  MapPin,
  MessageSquareText,
  ScanEye,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { BrandLogo } from "@/components/ui/brand-logo";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { DemoNoticeBanner } from "@/components/shared/states";
import {
  ISSUE_CATEGORIES,
  LANDING_DEMO_STATS,
  MOCK_AI_DETECTIONS,
} from "@/data/mock-data";
import { CategoryIcon } from "@/components/issues/issue-badges";
import { AIIntelligencePanel } from "@/components/ai/ai-intelligence-panel";

const HOW_IT_WORKS = [
  {
    step: "01",
    title: "Capture & Geolocate",
    description:
      "Citizens upload a photo of a road, drainage, waste, streetlight, or traffic hazard pinned to the exact Dhaka ward.",
    icon: <Camera className="h-5 w-5" />,
  },
  {
    step: "02",
    title: "AI Triage & Deduplication",
    description:
      "Planned YOLO + OpenCV pipeline classifies category, estimates severity, and flags nearby duplicate reports for officer review.",
    icon: <ScanEye className="h-5 w-5" />,
  },
  {
    step: "03",
    title: "Dispatch & Track Resolution",
    description:
      "DNCC/DSCC ward officers prioritize high-severity clusters on the city map and update citizens transparently until resolved.",
    icon: <CheckCircle2 className="h-5 w-5" />,
  },
];

const PLATFORM_FEATURES = [
  {
    title: "Interactive City Map",
    description:
      "OpenStreetMap + Leaflet viewport filtering by ward, status, severity, and category.",
    icon: <MapPin className="h-5 w-5" />,
    tag: "UI Ready",
  },
  {
    title: "Geographic Heatmaps",
    description:
      "Spot recurring waterlogging and pothole hotspots across Dhaka North and South zones.",
    icon: <Flame className="h-5 w-5" />,
    tag: "Demo Overlay",
  },
  {
    title: "AI Image Detection",
    description:
      "Bounding-box detection preview with confidence scoring and human-in-the-loop override.",
    icon: <Sparkles className="h-5 w-5" />,
    tag: "Planned ML",
  },
  {
    title: "Duplicate Detection",
    description:
      "PostGIS radius matching + perceptual hashing to link repeat citizen reports cleanly.",
    icon: <CopyCheck className="h-5 w-5" />,
    tag: "Planned API",
  },
  {
    title: "Analytics & SLA Reports",
    description:
      "Recharts dashboards for monthly trends, zone resolution rates, and backlog tracking.",
    icon: <BarChart3 className="h-5 w-5" />,
    tag: "UI Ready",
  },
  {
    title: "Bangla AI Assistant",
    description:
      "Planned bilingual (বাংলা / English) reporting helper and civic policy Q&A.",
    icon: <MessageSquareText className="h-5 w-5" />,
    tag: "Roadmap",
  },
];

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-navy-950 text-slate-100 flex flex-col">
      {/* Top Navbar */}
      <header className="sticky top-0 z-40 border-b border-slate-800/80 bg-navy-950/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <BrandLogo />
          <nav
            className="hidden md:flex items-center gap-7 text-sm text-slate-300"
            aria-label="Primary navigation"
          >
            <a href="#how-it-works" className="hover:text-teal-300 transition-colors">
              How it Works
            </a>
            <a href="#features" className="hover:text-teal-300 transition-colors">
              Features
            </a>
            <a href="#categories" className="hover:text-teal-300 transition-colors">
              Categories
            </a>
            <a href="#ai-preview" className="hover:text-teal-300 transition-colors">
              AI Panel
            </a>
          </nav>
          <div className="flex items-center gap-2.5 shrink-0">
            <Link href="/login">
              <Button variant="ghost" size="sm">
                Sign In
              </Button>
            </Link>
            <Link href="/citizen">
              <Button size="sm">
                Open Portal
                <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero */}
        <section className="relative overflow-hidden border-b border-slate-800/70">
          <div className="absolute inset-0 bg-city-grid opacity-55" />
          <div
            className="pointer-events-none absolute -top-28 left-1/2 -translate-x-1/2 h-[420px] w-[760px] rounded-full blur-3xl opacity-20"
            style={{
              background:
                "radial-gradient(circle, rgba(20,184,166,0.65) 0%, rgba(16,185,129,0.2) 45%, transparent 72%)",
            }}
          />

          <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-14 pb-16 sm:pt-20 sm:pb-24">
            <div className="max-w-3xl">
              <div className="flex items-center gap-2.5 flex-wrap mb-6">
                <Badge variant="accent">
                  <span className="h-1.5 w-1.5 rounded-full bg-teal-400" />
                  Dhaka-First • Multi-City Architecture
                </Badge>
                <Badge variant="outline">Frontend UI Prototype</Badge>
              </div>

              <h1 className="text-3xl sm:text-5xl lg:text-[54px] font-bold tracking-tight leading-[1.08] text-slate-50">
                Smart city intelligence for{" "}
                <span className="text-transparent bg-clip-text bg-gradient-to-r from-teal-300 via-emerald-300 to-cyan-300">
                  cleaner, safer Dhaka.
                </span>
              </h1>

              <p className="mt-5 text-base sm:text-lg text-slate-300/90 leading-relaxed max-w-2xl">
                CivicLens connects citizens and city corporations through structured
                issue reporting, geospatial monitoring, and AI-assisted triage —
                built to start in Dhaka and scale across Bangladesh.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3">
                <Link href="/citizen/report">
                  <Button size="lg">
                    Report an Issue (Demo)
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                </Link>
                <Link href="/admin">
                  <Button variant="secondary" size="lg">
                    Explore Admin Dashboard
                  </Button>
                </Link>
              </div>

              <div className="mt-8 max-w-2xl">
                <DemoNoticeBanner compact />
              </div>
            </div>

            {/* Demo Impact Stats */}
            <div className="mt-14 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {LANDING_DEMO_STATS.map((stat) => (
                <div
                  key={stat.label}
                  className="glass-panel rounded-2xl p-5 flex flex-col justify-between"
                >
                  <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
                    {stat.label}
                  </p>
                  <p className="mt-2.5 text-3xl font-bold tracking-tight text-slate-50 tabular-nums">
                    {stat.value}
                  </p>
                  <p className="mt-1 text-xs text-teal-300/80">{stat.detail}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* How It Works */}
        <section
          id="how-it-works"
          className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-16 sm:py-20"
        >
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-teal-400">
              Workflow
            </p>
            <h2 className="mt-2 text-2xl sm:text-3xl font-bold tracking-tight text-slate-50">
              From street-level photo to verified resolution
            </h2>
            <p className="mt-2.5 text-sm sm:text-base text-slate-400">
              Designed around transparent status logs and human-in-the-loop review
              so no citizen report is silently dropped.
            </p>
          </div>

          <div className="mt-10 grid grid-cols-1 md:grid-cols-3 gap-5">
            {HOW_IT_WORKS.map((item) => (
              <div
                key={item.step}
                className="surface-card-interactive rounded-2xl p-6 flex flex-col"
              >
                <div className="flex items-center justify-between mb-5">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-teal-500/12 border border-teal-500/25 text-teal-300">
                    {item.icon}
                  </div>
                  <span className="font-mono text-sm font-semibold text-slate-500">
                    {item.step}
                  </span>
                </div>
                <h3 className="text-lg font-semibold text-slate-100">{item.title}</h3>
                <p className="mt-2 text-sm text-slate-400 leading-relaxed">
                  {item.description}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Main Features */}
        <section
          id="features"
          className="border-y border-slate-800/70 bg-navy-900/40"
        >
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-16 sm:py-20">
            <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
              <div className="max-w-2xl">
                <p className="text-xs font-semibold uppercase tracking-[0.16em] text-teal-400">
                  Core Platform Modules
                </p>
                <h2 className="mt-2 text-2xl sm:text-3xl font-bold tracking-tight text-slate-50">
                  Engineered for operational clarity
                </h2>
              </div>
              <Badge variant="outline" className="self-start sm:self-auto">
                <ShieldCheck className="h-3.5 w-3.5 text-teal-400" />
                RBAC • PostGIS Ready
              </Badge>
            </div>

            <div className="mt-10 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {PLATFORM_FEATURES.map((feat) => (
                <div
                  key={feat.title}
                  className="surface-card-interactive rounded-2xl p-6 flex flex-col gap-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-navy-800 border border-slate-700/80 text-teal-300">
                      {feat.icon}
                    </div>
                    <span className="rounded-full border border-slate-700/70 bg-navy-950/60 px-2.5 py-0.5 text-[11px] font-medium text-slate-300">
                      {feat.tag}
                    </span>
                  </div>
                  <h3 className="text-base font-semibold text-slate-100">
                    {feat.title}
                  </h3>
                  <p className="text-sm text-slate-400 leading-relaxed">
                    {feat.description}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* AI Intelligence Panel Preview */}
        <section
          id="ai-preview"
          className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-16 sm:py-20"
        >
          <div className="mb-8 max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-teal-400">
              AI Intelligence Panel
            </p>
            <h2 className="mt-2 text-2xl sm:text-3xl font-bold tracking-tight text-slate-50">
              Transparent detection previews with human oversight
            </h2>
            <p className="mt-2 text-sm text-slate-400">
              Below is a simulated frontend preview illustrating how future YOLO
              and OpenCV outputs will be presented to ward officers.
            </p>
          </div>
          <AIIntelligencePanel detection={MOCK_AI_DETECTIONS[0]} />
        </section>

        {/* Initial Categories */}
        <section
          id="categories"
          className="border-t border-slate-800/70 bg-navy-900/35"
        >
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-16 sm:py-20">
            <div className="max-w-2xl mb-10">
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-teal-400">
                Phase 1 Scope
              </p>
              <h2 className="mt-2 text-2xl sm:text-3xl font-bold tracking-tight text-slate-50">
                Five initial urban issue categories
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
              {ISSUE_CATEGORIES.map((cat) => (
                <div
                  key={cat.id}
                  className="surface-card-interactive rounded-2xl p-5 flex flex-col gap-3"
                >
                  <div
                    className="flex h-10 w-10 items-center justify-center rounded-xl border"
                    style={{
                      backgroundColor: `${cat.accentColor}1a`,
                      borderColor: `${cat.accentColor}40`,
                      color: cat.accentColor,
                    }}
                  >
                    <CategoryIcon category={cat.slug} className="h-5 w-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-semibold text-slate-100 leading-snug">
                      {cat.nameEn}
                    </h3>
                    <p className="mt-0.5 text-xs text-teal-300/80">{cat.nameBn}</p>
                  </div>
                  <p className="text-xs text-slate-400 leading-relaxed flex-1">
                    {cat.description}
                  </p>
                  <div className="pt-2 border-t border-slate-800/80 flex items-center justify-between text-[11px] text-slate-400 font-mono">
                    <span>SLA {cat.defaultSlaHours}h</span>
                    <span>{cat.activeIssues} demo</span>
                  </div>
                </div>
              ))}
            </div>

            {/* Bottom CTA */}
            <div className="mt-14 glass-panel rounded-3xl p-8 sm:p-10 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
              <div className="max-w-xl">
                <div className="inline-flex items-center gap-2 text-xs font-semibold text-teal-300 mb-2">
                  <Layers className="h-4 w-4" />
                  Interactive Frontend Ready for Review
                </div>
                <h3 className="text-2xl font-bold tracking-tight text-slate-50">
                  Explore both Citizen and Admin experiences
                </h3>
                <p className="mt-2 text-sm text-slate-400">
                  Navigate the complete UI blueprint before connecting the FastAPI,
                  PostgreSQL/PostGIS, and YOLO/OpenCV backend services.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <Link href="/citizen">
                  <Button size="lg">Citizen Dashboard</Button>
                </Link>
                <Link href="/admin">
                  <Button variant="outline" size="lg">
                    Admin Console
                  </Button>
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-800/80 bg-navy-950">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
          <div className="space-y-2">
            <BrandLogo />
            <p className="text-xs text-slate-500 max-w-sm">
              CivicLens — AI-Powered Smart City Intelligence Platform. Prototype
              frontend using simulated Dhaka data for architectural review.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-5 text-xs text-slate-400">
            <Link href="/login" className="hover:text-teal-300 transition-colors">
              Login
            </Link>
            <Link href="/register" className="hover:text-teal-300 transition-colors">
              Register
            </Link>
            <Link href="/citizen" className="hover:text-teal-300 transition-colors">
              Citizen Portal
            </Link>
            <Link href="/admin" className="hover:text-teal-300 transition-colors">
              Admin Dashboard
            </Link>
            <Link href="/admin/map" className="hover:text-teal-300 transition-colors">
              Dhaka Map
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
