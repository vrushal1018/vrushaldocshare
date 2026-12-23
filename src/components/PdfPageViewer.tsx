"use client";

import React, { useEffect, useRef, useState } from "react";
import { ZoomIn, ZoomOut, RotateCcw, ExternalLink, Loader2, AlertCircle } from "lucide-react";

interface PdfPageViewerProps {
  url: string;
  title?: string;
}

export default function PdfPageViewer({ url, title }: PdfPageViewerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const pagesRef = useRef<HTMLDivElement>(null);

  const [numPages, setNumPages] = useState<number>(0);
  const [zoom, setZoom] = useState<number>(1);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [containerWidth, setContainerWidth] = useState<number>(720);

  // Track available width responsively
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const updateWidth = () => {
      const w = el.clientWidth;
      if (w > 0) setContainerWidth(w);
    };
    updateWidth();

    const observer = new ResizeObserver(updateWidth);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Load and render all PDF pages onto high-DPI canvases
  useEffect(() => {
    let cancelled = false;
    const renderTasks: Array<{ cancel: () => void }> = [];

    async function loadAndRender() {
      setLoading(true);
      setError(null);

      try {
        const pdfjs = await import("pdfjs-dist");
        pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";

        const loadingTask = pdfjs.getDocument({ url });
        const pdf = await loadingTask.promise;

        if (cancelled) {
          pdf.destroy();
          return;
        }

        setNumPages(pdf.numPages);

        const targetEl = pagesRef.current;
        if (!targetEl) return;
        targetEl.innerHTML = "";

        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const baseWidth = Math.max(280, Math.min(containerWidth, 960));

        for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
          if (cancelled) break;

          const page = await pdf.getPage(pageNum);
          const unscaledViewport = page.getViewport({ scale: 1 });
          const fitScale = baseWidth / unscaledViewport.width;
          const displayScale = fitScale * zoom;
          const viewport = page.getViewport({ scale: displayScale });

          const wrapper = document.createElement("div");
          wrapper.className = "w-full flex flex-col items-center";

          if (pdf.numPages > 1) {
            const label = document.createElement("div");
            label.className =
              "text-[11px] font-semibold uppercase tracking-wider text-stone-400 mb-2";
            label.textContent = `Page ${pageNum} of ${pdf.numPages}`;
            wrapper.appendChild(label);
          }

          const frame = document.createElement("div");
          frame.className =
            "bg-white rounded-xl border border-[#e6e1d6] shadow-sm overflow-hidden";

          const canvas = document.createElement("canvas");
          const ctx = canvas.getContext("2d");
          if (!ctx) continue;

          canvas.width = Math.floor(viewport.width * dpr);
          canvas.height = Math.floor(viewport.height * dpr);
          canvas.style.width = `${Math.floor(viewport.width)}px`;
          canvas.style.height = `${Math.floor(viewport.height)}px`;
          canvas.style.display = "block";

          ctx.scale(dpr, dpr);

          frame.appendChild(canvas);
          wrapper.appendChild(frame);
          targetEl.appendChild(wrapper);

          const renderTask = page.render({ canvasContext: ctx, viewport });
          renderTasks.push(renderTask);
          await renderTask.promise;
        }

        if (!cancelled) setLoading(false);
      } catch (err) {
        if (!cancelled) {
          console.error("PDF render error:", err);
          setError(
            err instanceof Error
              ? err.message
              : "Could not render PDF pages in browser."
          );
          setLoading(false);
        }
      }
    }

    loadAndRender();

    return () => {
      cancelled = true;
      renderTasks.forEach((t) => {
        try {
          t.cancel();
        } catch {
          // ignore cancelled render task
        }
      });
    };
  }, [url, zoom, containerWidth]);

  return (
    <div ref={containerRef} className="w-full font-sans">
      {/* Minimal PDF Reader Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2 mb-5 px-3.5 py-2.5 rounded-xl bg-[#faf9f6] border border-[#e6e1d6]">
        <div className="text-xs font-semibold text-stone-600">
          {loading
            ? "Rendering PDF pages..."
            : `${numPages} ${numPages === 1 ? "page" : "pages"}`}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.6, +(z - 0.15).toFixed(2)))}
            className="p-1.5 rounded-lg border border-[#d4cdbe] bg-white hover:border-stone-800 text-stone-700 transition"
            title="Zoom out"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <span className="text-xs font-semibold text-stone-600 w-11 text-center tabular-nums">
            {Math.round(zoom * 100)}%
          </span>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(2.0, +(z + 0.15).toFixed(2)))}
            className="p-1.5 rounded-lg border border-[#d4cdbe] bg-white hover:border-stone-800 text-stone-700 transition"
            title="Zoom in"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
          {zoom !== 1 && (
            <button
              type="button"
              onClick={() => setZoom(1)}
              className="p-1.5 rounded-lg border border-[#d4cdbe] bg-white hover:border-stone-800 text-stone-700 transition"
              title="Reset zoom"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          )}
          <a
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 ml-1 px-2.5 py-1.5 rounded-lg border border-[#d4cdbe] bg-white hover:border-stone-800 text-xs font-semibold text-stone-700 transition"
            title={title || "Open PDF in new tab"}
          >
            Open
            <ExternalLink className="w-3 h-3" />
          </a>
        </div>
      </div>

      {/* Loading Indicator */}
      {loading && (
        <div className="flex items-center justify-center gap-2 py-12 text-sm text-stone-500">
          <Loader2 className="w-4 h-4 animate-spin text-blue-700" />
          Loading document pages...
        </div>
      )}

      {/* Error Fallback */}
      {error && (
        <div className="p-5 rounded-xl bg-amber-50 border border-amber-200 text-sm text-amber-900 flex items-start gap-2.5">
          <AlertCircle className="w-4 h-4 mt-0.5 shrink-0 text-amber-700" />
          <div>
            <p className="font-semibold">Unable to render PDF preview inline</p>
            <p className="text-xs mt-1 text-amber-800">
              {error}{" "}
              <a
                href={url}
                target="_blank"
                rel="noopener noreferrer"
                className="underline font-semibold"
              >
                Open the original PDF directly &#8599;
              </a>
            </p>
          </div>
        </div>
      )}

      {/* Direct Rendered PDF Pages */}
      <div
        ref={pagesRef}
        className={`w-full space-y-6 overflow-x-auto pb-2 ${loading ? "opacity-0 h-0 overflow-hidden" : "opacity-100"}`}
      />
    </div>
  );
}

