"use client";

import { useCallback, useEffect, useRef, useState } from "react";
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

type PdfDestItem = number | { num: number; gen?: number } | string | null;

type PdfAnnotation = {
  subtype?: string;
  rect?: number[];
  url?: string;
  dest?: PdfDestItem[] | string | null;
  unsafeUrl?: string;
};

type ReaderViewport = {
  width: number;
  height: number;
  convertToViewportRectangle?: (rect: number[]) => number[];
};

type ReaderPage = {
  getViewport: (params: { scale: number }) => ReaderViewport;
  render: (params: {
    canvasContext: CanvasRenderingContext2D;
    viewport: ReaderViewport;
  }) => { promise: Promise<void> };
  getAnnotations?: (params?: { intent?: string }) => Promise<PdfAnnotation[]>;
};

type ReaderDocument = {
  numPages: number;
  getPage: (pageNumber: number) => Promise<ReaderPage>;
  getDestination?: (dest: string) => Promise<PdfDestItem[] | null>;
  getPageIndex?: (ref: { num: number; gen?: number }) => Promise<number>;
};

type ReaderPdfJs = {
  GlobalWorkerOptions: { workerSrc: string };
  getDocument: (params: { data: ArrayBuffer }) => { promise: Promise<ReaderDocument> };
};

const PDFJS_VERSION = "4.10.38";
const PDFJS_SCRIPT_URL = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/${PDFJS_VERSION}/pdf.min.mjs`;
const PDFJS_WORKER_URL = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/${PDFJS_VERSION}/pdf.worker.min.mjs`;

function getGlobalPdfJs(): ReaderPdfJs | undefined {
  return (window as unknown as { pdfjsLib?: ReaderPdfJs }).pdfjsLib;
}

function setGlobalPdfJs(lib: ReaderPdfJs): void {
  (window as unknown as { pdfjsLib?: ReaderPdfJs }).pdfjsLib = lib;
}

function loadPdfJsScript(): Promise<ReaderPdfJs> {
  return new Promise((resolve, reject) => {
    const existingLib = getGlobalPdfJs();
    if (existingLib) {
      resolve(existingLib);
      return;
    }

    const existing = document.querySelector<HTMLScriptElement>(
      'script[data-pdfjs="true"]'
    );
    if (existing) {
      existing.addEventListener("load", () => {
        const loaded = getGlobalPdfJs();
        if (loaded) resolve(loaded);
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
      const loaded = getGlobalPdfJs();
      if (loaded) resolve(loaded);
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

type OverlayLink = {
  key: string;
  left: number;
  top: number;
  width: number;
  height: number;
  url?: string;
  targetPage?: number;
  rawDest?: PdfDestItem[] | string | null;
};

export default function ReadBookPage() {
  const params = useParams<{ productId: string }>();
  const productId = params?.productId ?? "";

  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const [pdfDoc, setPdfDoc] = useState<ReaderDocument | null>(null);
  const [numPages, setNumPages] = useState<number>(0);
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [pageInput, setPageInput] = useState<string>("1");
  const [scale, setScale] = useState<number>(1.15);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(true);
  const [rendering, setRendering] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [overlayLinks, setOverlayLinks] = useState<OverlayLink[]>([]);
  const [pageSize, setPageSize] = useState<{ width: number; height: number }>({
    width: 0,
    height: 0,
  });

  const goToPage = useCallback(
    (target: number) => {
      if (numPages <= 0) return;
      const clamped = Math.max(1, Math.min(numPages, target));
      setCurrentPage(clamped);
      setPageInput(String(clamped));
    },
    [numPages]
  );

  async function resolveDestinationPage(
    doc: ReaderDocument,
    dest: PdfDestItem[] | string | null | undefined
  ): Promise<number | null> {
    if (!dest) return null;

    let explicitDest: PdfDestItem[] | null = null;
    if (typeof dest === "string") {
      if (!doc.getDestination) return null;
      explicitDest = await doc.getDestination(dest);
    } else if (Array.isArray(dest)) {
      explicitDest = dest;
    }

    if (!explicitDest || explicitDest.length === 0) return null;

    const pageRef = explicitDest[0];
    if (typeof pageRef === "number") {
      return pageRef + 1;
    }
    if (pageRef && typeof pageRef === "object" && "num" in pageRef) {
      if (!doc.getPageIndex) return null;
      const pageIndex = await doc.getPageIndex(pageRef);
      return pageIndex + 1;
    }

    return null;
  }

  async function handleLinkClick(
    e: React.MouseEvent<HTMLAnchorElement>,
    link: OverlayLink
  ) {
    e.preventDefault();
    e.stopPropagation();

    if (link.targetPage) {
      goToPage(link.targetPage);
      return;
    }

    if (link.rawDest && pdfDoc) {
      const resolved = await resolveDestinationPage(pdfDoc, link.rawDest);
      if (resolved) {
        goToPage(resolved);
        return;
      }
    }

    const href = link.url;
    if (href && /^https?:\/\//i.test(href)) {
      window.open(href, "_blank", "noopener,noreferrer");
    }
  }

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
    function handleKeyDown(e: KeyboardEvent) {
      const target = e.target as HTMLElement | null;
      const isInput =
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable);
      if (isInput || loading || !pdfDoc) return;

      if (e.key === "ArrowRight") {
        e.preventDefault();
        goToPage(currentPage + 1);
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        goToPage(currentPage - 1);
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [currentPage, goToPage, loading, pdfDoc]);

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
        setGlobalPdfJs(pdfjs);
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

        const cssWidth = Math.floor(viewport.width);
        const cssHeight = Math.floor(viewport.height);

        canvas.width = Math.floor(viewport.width * dpr);
        canvas.height = Math.floor(viewport.height * dpr);
        canvas.style.width = `${cssWidth}px`;
        canvas.style.height = `${cssHeight}px`;
        canvas.style.maxWidth = "100%";
        canvas.style.display = "block";
        canvas.draggable = false;

        context.setTransform(dpr, 0, 0, dpr, 0, 0);
        context.clearRect(0, 0, viewport.width, viewport.height);

        await page.render({ canvasContext: context, viewport }).promise;
        if (cancelled) return;

        setPageSize({ width: cssWidth, height: cssHeight });

        const annotations = page.getAnnotations
          ? await page.getAnnotations({ intent: "display" })
          : [];
        if (cancelled) return;

        const links: OverlayLink[] = [];
        for (let i = 0; i < annotations.length; i++) {
          const ann = annotations[i];
          if (
            ann.subtype !== "Link" ||
            !ann.rect ||
            ann.rect.length < 4 ||
            typeof viewport.convertToViewportRectangle !== "function"
          ) {
            continue;
          }

          const [x1, y1, x2, y2] = viewport.convertToViewportRectangle(ann.rect);
          const left = Math.min(x1, x2);
          const top = Math.min(y1, y2);
          const width = Math.abs(x2 - x1);
          const height = Math.abs(y2 - y1);

          let targetPage: number | undefined;
          if (ann.dest) {
            const resolved = await resolveDestinationPage(doc, ann.dest);
            if (resolved) targetPage = resolved;
          }

          const externalUrl =
            ann.url && /^https?:\/\//i.test(ann.url)
              ? ann.url
              : ann.unsafeUrl && /^https?:\/\//i.test(ann.unsafeUrl)
              ? ann.unsafeUrl
              : undefined;

          if (targetPage || ann.dest || externalUrl) {
            links.push({
              key: `${currentPage}-${i}`,
              left,
              top,
              width,
              height,
              url: externalUrl,
              targetPage,
              rawDest: ann.dest,
            });
          }
        }

        setOverlayLinks(links);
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
              <div
                className="relative w-fit max-w-full overflow-hidden rounded-xl border border-white/10 bg-white shadow-2xl"
                style={
                  pageSize.width > 0 && pageSize.height > 0
                    ? { width: pageSize.width, height: pageSize.height }
                    : undefined
                }
              >
                <canvas ref={canvasRef} />

                {overlayLinks.length > 0 && (
                  <div
                    className="pointer-events-none absolute inset-0"
                    style={
                      pageSize.width > 0 && pageSize.height > 0
                        ? { width: pageSize.width, height: pageSize.height }
                        : undefined
                    }
                  >
                    {overlayLinks.map((link) => (
                      <a
                        key={link.key}
                        href={link.url || "#"}
                        onClick={(e) => handleLinkClick(e, link)}
                        title={
                          link.targetPage
                            ? `Ir para a página ${link.targetPage}`
                            : link.url || "Ir para destino no PDF"
                        }
                        className="pointer-events-auto absolute cursor-pointer rounded transition hover:bg-amber-400/20 hover:ring-1 hover:ring-amber-400/60"
                        style={{
                          left: `${link.left}px`,
                          top: `${link.top}px`,
                          width: `${link.width}px`,
                          height: `${link.height}px`,
                        }}
                      />
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
