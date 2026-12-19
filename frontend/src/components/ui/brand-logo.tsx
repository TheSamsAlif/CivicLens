import Link from "next/link";
import { cn } from "@/lib/utils";

interface BrandLogoProps {
  href?: string;
  compact?: boolean;
  subtitle?: string;
  className?: string;
}

export function BrandLogo({
  href = "/",
  compact = false,
  subtitle,
  className,
}: BrandLogoProps) {
  const content = (
    <span className={cn("inline-flex items-center gap-2.5 select-none", className)}>
      <span className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-teal-400/25 via-emerald-500/15 to-navy-800 border border-teal-400/35 shadow-sm">
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
          className="text-teal-300"
        >
          <path
            d="M12 2.5C7.86 2.5 4.5 5.86 4.5 10c0 5.05 6.3 10.65 7.05 11.3a.7.7 0 0 0 .9 0C13.2 20.65 19.5 15.05 19.5 10c0-4.14-3.36-7.5-7.5-7.5Z"
            stroke="currentColor"
            strokeWidth="1.8"
          />
          <circle cx="12" cy="10" r="3.2" stroke="currentColor" strokeWidth="1.8" />
          <circle cx="12" cy="10" r="1.1" fill="#34d399" />
        </svg>
      </span>
      {!compact && (
        <span className="flex flex-col leading-none">
          <span className="text-[15px] font-bold tracking-tight text-slate-100">
            Civic<span className="text-teal-400">Lens</span>
          </span>
          <span className="mt-1 text-[10px] font-medium uppercase tracking-[0.14em] text-slate-400">
            {subtitle ?? "Dhaka Intelligence"}
          </span>
        </span>
      )}
    </span>
  );

  if (href) {
    return (
      <Link
        href={href}
        className="focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500/60 rounded-lg"
      >
        {content}
      </Link>
    );
  }
  return content;
}
