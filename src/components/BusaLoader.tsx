"use client";

import React from "react";

interface BusaLoaderProps {
  label?: string;
  size?: "sm" | "md" | "lg";
  variant?: "light" | "dark";
  fullscreen?: boolean;
}

const SIZE_MAP = {
  sm: {
    ring: "h-12 w-12",
    logo: "h-8 w-8",
    text: "text-xs",
  },
  md: {
    ring: "h-16 w-16",
    logo: "h-11 w-11",
    text: "text-xs",
  },
  lg: {
    ring: "h-20 w-20",
    logo: "h-14 w-14",
    text: "text-sm",
  },
};

export function BusaLoader({
  label = "Loading...",
  size = "md",
  variant = "light",
  fullscreen = false,
}: BusaLoaderProps) {
  const dims = SIZE_MAP[size];
  const isDark = variant === "dark";

  const content = (
    <div
      role="status"
      aria-live="polite"
      className="flex flex-col items-center justify-center gap-3"
    >
      <div className={`relative flex items-center justify-center ${dims.ring}`}>
        {/* Outer spinning gold & royal ring */}
        <span
          className={`absolute inset-0 animate-spin rounded-full border-[3px] ${
            isDark
              ? "border-white/15 border-t-[#e5c267] border-r-[#e5c267]/60"
              : "border-[#0e257e]/15 border-t-[#0e257e] border-r-[#e5c267]"
          }`}
        />
        {/* Inner BUSA logo emblem */}
        <div
          className={`relative overflow-hidden rounded-full bg-[#0028d6] p-0.5 shadow-md ring-2 ${
            isDark ? "ring-[#e5c267]/50" : "ring-white"
          } ${dims.logo}`}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/busa-logo.png"
            alt="BUSA Logo"
            className="h-full w-full animate-pulse rounded-full object-cover"
          />
        </div>
      </div>

      {label && (
        <span
          className={`font-medium tracking-wide ${dims.text} ${
            isDark ? "text-blue-100" : "text-slate-600"
          }`}
        >
          {label}
        </span>
      )}
    </div>
  );

  if (fullscreen) {
    return (
      <div className="busa-hero-pattern flex min-h-screen w-full items-center justify-center px-4">
        {content}
      </div>
    );
  }

  return content;
}
