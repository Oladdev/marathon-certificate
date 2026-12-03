"use client";

import React, { useEffect, useRef, useState } from "react";
import { AlertCircle } from "lucide-react";
import { drawCertificateToCanvas } from "@/lib/certificate-renderer";
import { CertificateSettings } from "@/lib/types";
import { BusaLoader } from "./BusaLoader";

interface CertificatePreviewCanvasProps {
  participantName: string;
  settings: CertificateSettings;
  showGuideBox?: boolean;
  interactive?: boolean;
  onPositionChange?: (xPercent: number, yPercent: number) => void;
  className?: string;
}

export function CertificatePreviewCanvas({
  participantName,
  settings,
  showGuideBox = false,
  interactive = false,
  onPositionChange,
  className = "",
}: CertificatePreviewCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const lastTemplateUrlRef = useRef<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const draggingRef = useRef(false);

  useEffect(() => {
    let cancelled = false;
    const canvas = canvasRef.current;
    if (!canvas) return;

    // Show loader when template URL changes (not during smooth slider drags)
    if (lastTemplateUrlRef.current !== settings.template_url) {
      setLoading(true);
      lastTemplateUrlRef.current = settings.template_url;
    }
    setError(null);

    drawCertificateToCanvas(canvas, participantName, settings, {
      targetWidth: 1440,
      showGuideBox,
    })
      .then(() => {
        if (!cancelled) {
          setLoading(false);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setLoading(false);
          setError(
            err instanceof Error
              ? err.message
              : "Failed to render certificate preview."
          );
        }
      });

    return () => {
      cancelled = true;
    };
  }, [participantName, settings, showGuideBox]);

  const updatePointerPosition = (clientX: number, clientY: number) => {
    if (!interactive || !onPositionChange || !canvasRef.current) return;
    const rect = canvasRef.current.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;

    const x = ((clientX - rect.left) / rect.width) * 100;
    const y = ((clientY - rect.top) / rect.height) * 100;

    const clampedX = Math.round(Math.min(95, Math.max(5, x)) * 10) / 10;
    const clampedY = Math.round(Math.min(95, Math.max(5, y)) * 10) / 10;
    onPositionChange(clampedX, clampedY);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!interactive) return;
    draggingRef.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);
    updatePointerPosition(e.clientX, e.clientY);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!interactive || !draggingRef.current) return;
    updatePointerPosition(e.clientX, e.clientY);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!interactive) return;
    draggingRef.current = false;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  return (
    <div
      className={`relative overflow-hidden rounded-xl bg-[#0b1f6b] shadow-2xl ring-1 ring-[#e5c267]/40 ${className}`}
    >
      {loading && (
        <div className="absolute inset-0 z-10 flex items-center justify-center bg-[#0b1f6b]/92 backdrop-blur-[2px]">
          <BusaLoader
            size="md"
            variant="dark"
            label="Rendering your official BUSA certificate..."
          />
        </div>
      )}

      {error && (
        <div className="flex aspect-[3/2] flex-col items-center justify-center gap-2 p-6 text-center text-red-100">
          <AlertCircle className="h-8 w-8 text-red-300" />
          <p className="text-sm font-medium">{error}</p>
        </div>
      )}

      <canvas
        ref={canvasRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        className={`block h-auto w-full select-none ${
          interactive ? "cursor-crosshair touch-none" : ""
        } ${error ? "hidden" : ""}`}
      />
    </div>
  );
}
