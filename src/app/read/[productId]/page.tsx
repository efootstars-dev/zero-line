"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ZoomIn,
  ZoomOut,
  RotateCcw,
  ChevronLeft,
  ChevronRight,
  Maximize2,
  Minimize2,
  Loader2,
  AlertCircle,
} from "lucide-react";
import BrandLogo from "@/components/BrandLogo";

type PdfJsPage = {
  getViewport: (params: { scale: number }) => { width: number; height: number };
  render: (params: {
    canvasContext: CanvasRenderingContext2D;
    viewport: { width: number; height: number };
  }) => { promise: Promise<void> };
};

type PdfJsDocument = {
  numPages: number;
  getPage: (pageNumber: number) => Promise<PdfJsPage>;
};

type PdfJsGlobal = {
  GlobalWorkerOptions: { workerSrc: string };
  getDocument: (params: { data: ArrayBuffer }) => { promise: Promise<PdfJsDocument> };
};

declare global {
  interface Window {
    pdfjsLib?: PdfJsGlobal;
  }
}

const PDFJS_VERSION = "4.10.38";
const PDFJS_SCRIPT_URL = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/${PDFJS_VERSION}/pdf.min.mjs`;
const PDFJS_WORKER_URL = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/${PDFJS_VERSION}/pdf.worker.min.mjs`;

function loadPdfJsScript(): Promise<PdfJsGlobal> {
  return new Promise((resolve, reject) => {
    if (window.pdfjsLib) {
      resolve(window.pdfjsLib);
      return;
    }

    const existing = document.querySelector<HTMLScriptElement>(
      'script[data-pdfjs="true"]'
    );
    if (existing) {
      existing.addEventListener("load", () => {
        if (window.pdfjsLib) resolve(window.pdfjsLib);
        else reject(new Error("Failed to initialize the PDF reader."));
      });
      existing.addEventListener("error", () =>
        reject(new Error("Could not load the reader script."))
      );
      return;
    }

    const script = document.createElement("script");
    script.type = "module";
    script.dataset.pdfjs = "true";
    script.innerHTML = `
      import * as pdfjsLib from "${PDFJS_SCRIPT_URL}";
      pdfjsLib.GlobalWorkerOptions.workerSrc = "${PDFJS_WORKER_URL}";
      window.pdfjsLib = pdfjsLib;
      window.dispatchEvent(new Event("pdfjs-ready"));
    `;

    const onReady = () => {
      window.removeEventListener("pdfjs-ready", onReady);
      if (window.pdfjsLib) resolve(window.pdfjsLib);
      else reject(new Error("Failed to load the PDF engine."));
    };

    window.addEventListener("pdfjs-ready", onReady);
    script.onerror = () => {
      window.removeEventListener("pdfjs-ready", onReady);
      reject(new Error("Error downloading the PDF reader engine."));
    };

    document.head.appendChild(script);
  });
}

export default function ReadBookPage() {
  const params = useParams<{ productId: string }>();
  const productId = params?.productId ?? "";

  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const [pdfDoc, setPdfDoc] = useState<PdfJsDocument | null>(null);
  const [numPages, setNumPages] = useState<number>(0);
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [pageInput, setPageInput] = useState<string>("1");
  const [scale, setScale] = useState<number>(1.15);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(true);
  const [rendering, setRendering] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    function handleFullscreenChange() {
      setIsFullscreen(Boolean(document.fullscreenElement));
    }
    document.addEventListener("fullscreenchange", handleFullscreenChange);
    return () => {
      document.removeEventListener("fullscreenchange", handleFullscreenChange);
    };
  }, []);

  useEffect(() => {
    if (!productId) return;

    let cancelled = false;

    async function initDocument() {
      setLoading(true);
      setError(null);

      try {
        const readerUrl = `/api/reader?productId=${encodeURIComponent(productId)}`;
        const [pdfjs, res] = await Promise.all([
          loadPdfJsScript(),
          fetch(readerUrl, { cache: "no-store" }),
        ]);

        if (!res.ok) {
          throw new Error(`Unable to load book (${res.status}).`);
        }

        const arrayBuffer = await res.arrayBuffer();
        const doc = await pdfjs.getDocument({ data: arrayBuffer }).promise;

        if (cancelled) return;
        setPdfDoc(doc);
        setNumPages(doc.numPages);
        setCurrentPage(1);
        setPageInput("1");
      } catch (err) {
        if (cancelled) return;
        setError(
          err instanceof Error
            ? err.message
            : "An error occurred while opening the PDF file."
        );
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    initDocument();

    return () => {
      cancelled = true;
    };
  }, [productId]);

  useEffect(() => {
    const doc = pdfDoc;
    const canvas = canvasRef.current;
    if (!doc || !canvas) return;

    let cancelled = false;

    async function renderCurrentPage() {
      if (!doc || !canvas) return;
      setRendering(true);

      const dpr = Math.min(window.devicePixelRatio || 1, 2);

      try {
        const page = await doc.getPage(currentPage);
        if (cancelled) return;

        const viewport = page.getViewport({ scale });
        const context = canvas.getContext("2d");
        if (!context) return;

        canvas.width = Math.floor(viewport.width * dpr);
        canvas.height = Math.floor(viewport.height * dpr);
        canvas.style.width = `${Math.floor(viewport.width)}px`;
        canvas.style.height = `${Math.floor(viewport.height)}px`;
        canvas.style.maxWidth = "100%";
        canvas.style.display = "block";
        canvas.draggable = false;

        context.setTransform(dpr, 0, 0, dpr, 0, 0);
        context.clearRect(0, 0, viewport.width, viewport.height);

        await page.render({ canvasContext: context, viewport }).promise;
      } finally {
        if (!cancelled) {
          setRendering(false);
        }
      }
    }

    renderCurrentPage();

    return () => {
      cancelled = true;
    };
  }, [pdfDoc, currentPage, scale]);

  function goToPage(target: number) {
    if (numPages <= 0) return;
    const clamped = Math.max(1, Math.min(numPages, target));
    setCurrentPage(clamped);
    setPageInput(String(clamped));
  }

  function handlePageSubmit(e: React.FormEvent) {
    e.preventDefault();
    const parsed = Number.parseInt(pageInput, 10);
    if (!Number.isNaN(parsed)) {
      goToPage(parsed);
    } else {
      setPageInput(String(currentPage));
    }
  }

  async function toggleFullscreen() {
    const el = wrapperRef.current;
    if (!el) return;

    try {
      if (!document.fullscreenElement && el.requestFullscreen) {
        await el.requestFullscreen();
      } else if (document.fullscreenElement && document.exitFullscreen) {
        await document.exitFullscreen();
      } else {
        setIsFullscreen((prev) => !prev);
      }
    } catch {
      setIsFullscreen((prev) => !prev);
    }
  }

  return (
    <div className="min-h-screen bg-obsidian text-slate-100 flex flex-col">
      <header className="sticky top-0 z-20 border-b border-white/10 bg-surface/95 px-6 py-3.5 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4">
          <div className="flex min-w-0 items-center gap-5">
            <Link href="/dashboard" className="inline-flex shrink-0 items-center">
              <BrandLogo />
            </Link>

            <span className="hidden h-4 w-px bg-white/15 sm:inline-block" />

            <div className="min-w-0">
              <p className="font-mono text-[11px] tracking-[0.18em] text-gold uppercase">
                Reader Workspace
              </p>
              <h1 className="truncate text-sm font-semibold text-white sm:text-base">
                E-Book Reader
              </h1>
            </div>
          </div>

          <Link
            href="/dashboard"
            className="shrink-0 rounded-xl border border-white/15 bg-surfaceElevated px-4 py-2 text-xs font-medium text-slate-200 transition hover:border-white/30 hover:text-white"
          >
            Back to Library
          </Link>
        </div>
      </header>

      <main className="flex flex-1 flex-col px-4 py-5 sm:px-6">
        <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col overflow-hidden rounded-2xl border border-white/10 bg-surface shadow-lg">
          <div
            ref={wrapperRef}
            className={`flex flex-1 flex-col select-none ${
              isFullscreen ? "fixed inset-0 z-50 bg-obsidian" : ""
            }`}
            onContextMenu={(e) => e.preventDefault()}
            onDragStart={(e) => e.preventDefault()}
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 bg-surfaceElevated/80 px-4 py-2.5 text-xs text-slate-200">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => goToPage(currentPage - 1)}
                  disabled={currentPage <= 1 || loading}
                  className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-surface px-2.5 py-1.5 text-slate-200 transition hover:border-white/30 hover:text-white disabled:opacity-40"
                  aria-label="Previous page"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                </button>

                <form onSubmit={handlePageSubmit} className="flex items-center gap-1.5">
                  <input
                    type="text"
                    inputMode="numeric"
                    value={pageInput}
                    onChange={(e) => setPageInput(e.target.value)}
                    onBlur={() => setPageInput(String(currentPage))}
                    className="w-12 rounded-lg border border-white/15 bg-surface px-2 py-1 text-center font-mono text-white focus:border-gold focus:outline-none"
                    aria-label="Page number"
                  />
                  <span className="font-mono text-slate-400">
                    / {numPages > 0 ? numPages : "-"}
                  </span>
                </form>

                <button
                  type="button"
                  onClick={() => goToPage(currentPage + 1)}
                  disabled={numPages === 0 || currentPage >= numPages || loading}
                  className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-surface px-2.5 py-1.5 text-slate-200 transition hover:border-white/30 hover:text-white disabled:opacity-40"
                  aria-label="Next page"
                >
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>

                {rendering && (
                  <span className="ml-1 inline-flex items-center gap-1.5 text-gold">
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    <span className="hidden sm:inline">Rendering...</span>
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setScale((prev) => Math.max(0.75, Number((prev - 0.15).toFixed(2))))
                  }
                  className="inline-flex items-center rounded-lg border border-white/15 bg-surface px-2.5 py-1.5 text-slate-200 transition hover:border-white/30 hover:text-white"
                  aria-label="Zoom out"
                >
                  <ZoomOut className="h-3.5 w-3.5" />
                </button>

                <span className="min-w-[3.4rem] text-center font-mono text-white">
                  {Math.round(scale * 100)}%
                </span>

                <button
                  type="button"
                  onClick={() =>
                    setScale((prev) => Math.min(2.2, Number((prev + 0.15).toFixed(2))))
                  }
                  className="inline-flex items-center rounded-lg border border-white/15 bg-surface px-2.5 py-1.5 text-slate-200 transition hover:border-white/30 hover:text-white"
                  aria-label="Zoom in"
                >
                  <ZoomIn className="h-3.5 w-3.5" />
                </button>

                <button
                  type="button"
                  onClick={() => setScale(1.15)}
                  className="inline-flex items-center rounded-lg border border-white/15 bg-surface px-2.5 py-1.5 text-slate-200 transition hover:border-white/30 hover:text-white"
                  aria-label="Reset zoom"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                </button>

                <button
                  type="button"
                  onClick={toggleFullscreen}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-gold/40 bg-gold/10 px-3 py-1.5 font-medium text-gold transition hover:bg-gold/20"
                >
                  {isFullscreen ? (
                    <>
                      <Minimize2 className="h-3.5 w-3.5" />
                      <span>Exit Fullscreen</span>
                    </>
                  ) : (
                    <>
                      <Maximize2 className="h-3.5 w-3.5" />
                      <span>Fullscreen</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {loading && (
              <div className="flex flex-1 flex-col items-center justify-center gap-3 p-10 text-sm text-slate-300">
                <Loader2 className="h-6 w-6 animate-spin text-gold" />
                <p>Loading book...</p>
              </div>
            )}

            {error && !loading && (
              <div className="flex flex-1 flex-col items-center justify-center gap-2 p-10 text-center text-sm text-red-300">
                <AlertCircle className="h-6 w-6 text-red-400" />
                <p>{error}</p>
              </div>
            )}

            <div
              className={`flex flex-1 items-start justify-center overflow-auto bg-obsidian/85 p-4 sm:p-6 ${
                loading || error ? "hidden" : ""
              }`}
            >
              <div className="w-fit max-w-full overflow-hidden rounded-xl border border-white/10 bg-white shadow-2xl">
                <canvas ref={canvasRef} />
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
