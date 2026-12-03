import Link from "next/link";
import { ArrowLeft } from "lucide-react";

export default function NotFound() {
  return (
    <div className="busa-hero-pattern flex min-h-screen flex-col items-center justify-center px-4 text-center text-white">
      <div className="w-full max-w-md rounded-2xl border border-white/15 bg-white/10 p-8 shadow-2xl backdrop-blur-md">
        <div className="mx-auto mb-5 h-16 w-16 overflow-hidden rounded-2xl bg-[#0028d6] p-1 shadow-lg ring-2 ring-[#e5c267]/60">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/busa-logo.png"
            alt="BUSA Logo"
            className="h-full w-full rounded-xl object-cover"
          />
        </div>
        <p className="text-xs font-bold tracking-widest text-[#e5c267] uppercase">
          Error 404
        </p>
        <h1 className="mt-2 font-serif text-3xl font-bold text-white">
          Page Not Found
        </h1>
        <p className="mt-2 text-sm text-blue-100">
          The page you&apos;re looking for doesn&apos;t exist on the 2026 BUSA
          Marathon Certificate Portal.
        </p>
        <Link
          href="/"
          className="mt-6 inline-flex items-center gap-2 rounded-xl bg-[#e5c267] px-5 py-3 text-sm font-semibold text-[#0a1c63] shadow-md transition hover:bg-[#f4df9e]"
        >
          <ArrowLeft className="h-4 w-4" />
          Return to Certificate Portal
        </Link>
      </div>
    </div>
  );
}
