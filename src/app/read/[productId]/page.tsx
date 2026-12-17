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
  PenTool,
  Highlighter,
  StickyNote,
  MousePointer,
  Trash2,
} from "lucide-react";
import BrandLogo from "@/components/BrandLogo";
import {
  attachGlobalPdfJs,
  extractPageLinks,
  loadPdfJsScript,
  resolveDestinationPage,
  type OverlayLink,
  type ReaderDocument,
} from "@/lib/pdfjs-reader";

type ToolMode = "browse" | "pen" | "highlight" | "note";

type PointRatio = {
  x: number;
  y: number;
};

type PenStroke = {
  id: string;
  page: number;
  points: PointRatio[];
};

type HighlightBox = {
  id: string;
  page: number;
  leftRatio: number;
  topRatio: number;
  widthRatio: number;
  heightRatio: number;
};

type StickyNoteItem = {
  id: string;
  page: number;
  leftRatio: number;
  topRatio: number;
  text: string;
};

type DraftRect = {
  startX: number;
  startY: number;
  currentX: number;
  currentY: number;
};

export default function ReadBookPage() {
  const params = useParams<{ productId: string }>();
  const productId = params?.productId ?? "";

  const readerShellRef = useRef<HTMLDivElement | null>(null);
  const viewerAreaRef = useRef<HTMLDivElement | null>(null);
  const pageBoxRef = useRef<HTMLDivElement | null>(null);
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

  const [toolMode, setToolMode] = useState<ToolMode>("browse");
  const [strokes, setStrokes] = useState<PenStroke[]>([]);
  const [highlights, setHighlights] = useState<HighlightBox[]>([]);
  const [notes, setNotes] = useState<StickyNoteItem[]>([]);
  const [draftStroke, setDraftStroke] = useState<PenStroke | null>(null);
  const [draftHighlight, setDraftHighlight] = useState<DraftRect | null>(null);
  const [activeNoteId, setActiveNoteId] = useState<string | null>(null);

  const goToPage = useCallback(
    (target: number) => {
      if (numPages <= 0) return;
      const clamped = Math.max(1, Math.min(numPages, target));
      setCurrentPage(clamped);
      setPageInput(String(clamped));
      setActiveNoteId(null);
    },
    [numPages]
  );

  const fitPageToScreen = useCallback(
    async (doc: ReaderDocument, pageNum: number, fullscreenMode: boolean) => {
      const container = viewerAreaRef.current;
      if (!container) return;

      const page = await doc.getPage(pageNum);
      const baseViewport = page.getViewport({ scale: 1 });
      const padX = fullscreenMode ? 12 : 32;
      const padY = fullscreenMode ? 12 : 40;
      const availWidth = Math.max(240, container.clientWidth - padX);
      const availHeight = Math.max(240, container.clientHeight - padY);

      const widthScale = availWidth / baseViewport.width;
      const heightScale = availHeight / baseViewport.height;
      const targetScale = fullscreenMode
        ? Math.min(widthScale, heightScale)
        : Math.min(widthScale, 1.35);

      setScale(Math.max(0.6, Math.min(2.4, Number(targetScale.toFixed(2)))));
    },
    []
  );

  async function handleLinkClick(
    e: React.MouseEvent<HTMLAnchorElement>,
    link: OverlayLink
  ) {
    if (toolMode !== "browse") return;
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
      if (document.fullscreenElement) {
        setIsFullscreen(true);
      }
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
      } else if (e.key === "Escape" && isFullscreen) {
        setIsFullscreen(false);
        if (document.fullscreenElement && document.exitFullscreen) {
          document.exitFullscreen().catch(() => {});
        }
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [currentPage, goToPage, isFullscreen, loading, pdfDoc]);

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
        attachGlobalPdfJs(pdfjs);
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
        if (!cancelled) setLoading(false);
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
        canvas.style.display = "block";
        canvas.draggable = false;

        context.setTransform(dpr, 0, 0, dpr, 0, 0);
        context.clearRect(0, 0, viewport.width, viewport.height);

        await page.render({ canvasContext: context, viewport }).promise;
        if (cancelled) return;

        setPageSize({ width: cssWidth, height: cssHeight });
        const links = await extractPageLinks(doc, page, viewport, currentPage);
        if (cancelled) return;
        setOverlayLinks(links);
      } finally {
        if (!cancelled) setRendering(false);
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
    if (!Number.isNaN(parsed)) goToPage(parsed);
    else setPageInput(String(currentPage));
  }

  async function toggleFullscreen() {
    const nextState = !isFullscreen;
    setIsFullscreen(nextState);

    const el = readerShellRef.current;
    try {
      if (nextState && el?.requestFullscreen && !document.fullscreenElement) {
        await el.requestFullscreen();
      } else if (
        !nextState &&
        document.fullscreenElement &&
        document.exitFullscreen
      ) {
        await document.exitFullscreen();
      }
    } catch {
      // iOS/iPadOS Safari may block requestFullscreen on divs; viewport mode stays active.
    }

    if (pdfDoc) {
      requestAnimationFrame(() => {
        fitPageToScreen(pdfDoc, currentPage, nextState).catch(() => {});
      });
    }
  }

  function getRelativePoint(e: React.PointerEvent<HTMLDivElement>) {
    const box = pageBoxRef.current;
    if (!box) return { x: 0, y: 0 };
    const rect = box.getBoundingClientRect();
    return {
      x: Math.max(0, Math.min(rect.width, e.clientX - rect.left)),
      y: Math.max(0, Math.min(rect.height, e.clientY - rect.top)),
    };
  }

  function handleOverlayPointerDown(e: React.PointerEvent<HTMLDivElement>) {
    if (toolMode === "browse" || pageSize.width <= 0 || pageSize.height <= 0) return;
    const pt = getRelativePoint(e);
    const ratio: PointRatio = {
      x: pt.x / pageSize.width,
      y: pt.y / pageSize.height,
    };

    if (toolMode === "pen") {
      e.currentTarget.setPointerCapture(e.pointerId);
      setDraftStroke({
        id: `${currentPage}-${Date.now()}`,
        page: currentPage,
        points: [ratio],
      });
    } else if (toolMode === "highlight") {
      e.currentTarget.setPointerCapture(e.pointerId);
      setDraftHighlight({
        startX: pt.x,
        startY: pt.y,
        currentX: pt.x,
        currentY: pt.y,
      });
    } else if (toolMode === "note") {
      const id = `${currentPage}-${Date.now()}`;
      setNotes((prev) => [
        ...prev,
        { id, page: currentPage, leftRatio: ratio.x, topRatio: ratio.y, text: "" },
      ]);
      setActiveNoteId(id);
    }
  }

  function handleOverlayPointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (
      toolMode === "pen" &&
      draftStroke &&
      pageSize.width > 0 &&
      pageSize.height > 0
    ) {
      const pt = getRelativePoint(e);
      setDraftStroke((prev) =>
        prev
          ? {
              ...prev,
              points: [
                ...prev.points,
                { x: pt.x / pageSize.width, y: pt.y / pageSize.height },
              ],
            }
          : null
      );
    } else if (toolMode === "highlight" && draftHighlight) {
      const pt = getRelativePoint(e);
      setDraftHighlight((prev) =>
        prev ? { ...prev, currentX: pt.x, currentY: pt.y } : null
      );
    }
  }

  function handleOverlayPointerUp(e: React.PointerEvent<HTMLDivElement>) {
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }

    if (toolMode === "pen" && draftStroke) {
      if (draftStroke.points.length >= 2) {
        setStrokes((prev) => [...prev, draftStroke]);
      }
      setDraftStroke(null);
      return;
    }

    if (toolMode === "highlight" && draftHighlight) {
      const left = Math.min(draftHighlight.startX, draftHighlight.currentX);
      const top = Math.min(draftHighlight.startY, draftHighlight.currentY);
      const width = Math.abs(draftHighlight.currentX - draftHighlight.startX);
      const height = Math.abs(draftHighlight.currentY - draftHighlight.startY);
      setDraftHighlight(null);

      if (width >= 8 && height >= 6 && pageSize.width > 0 && pageSize.height > 0) {
        setHighlights((prev) => [
          ...prev,
          {
            id: `${currentPage}-${Date.now()}`,
            page: currentPage,
            leftRatio: left / pageSize.width,
            topRatio: top / pageSize.height,
            widthRatio: width / pageSize.width,
            heightRatio: height / pageSize.height,
          },
        ]);
      }
    }
  }

  function clearPageMarkups() {
    setStrokes((prev) => prev.filter((s) => s.page !== currentPage));
    setHighlights((prev) => prev.filter((h) => h.page !== currentPage));
    setNotes((prev) => prev.filter((n) => n.page !== currentPage));
    setActiveNoteId(null);
  }

  const pageStrokes = strokes.filter((s) => s.page === currentPage);
  const pageHighlights = highlights.filter((h) => h.page === currentPage);
  const pageNotes = notes.filter((n) => n.page === currentPage);

  function buildSvgPath(points: PointRatio[]): string {
    if (points.length === 0 || pageSize.width <= 0 || pageSize.height <= 0) {
      return "";
    }
    return points
      .map((pt, idx) => {
        const px = (pt.x * pageSize.width).toFixed(1);
        const py = (pt.y * pageSize.height).toFixed(1);
        return `${idx === 0 ? "M" : "L"} ${px} ${py}`;
      })
      .join(" ");
  }

  return (
    <div className="min-h-dvh bg-obsidian text-slate-100 flex flex-col">
      {!isFullscreen && (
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
      )}

      <main
        className={`flex flex-1 flex-col ${
          isFullscreen ? "p-0" : "px-4 py-5 sm:px-6"
        }`}
      >
        <div
          ref={readerShellRef}
          className={`flex flex-1 flex-col bg-surface select-none ${
            isFullscreen
              ? "fixed inset-0 z-50 h-dvh w-screen rounded-none border-0"
              : "mx-auto w-full max-w-6xl overflow-hidden rounded-2xl border border-white/10 shadow-lg"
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

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setToolMode("browse")}
                className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 transition ${
                  toolMode === "browse"
                    ? "border-gold bg-gold/20 text-gold"
                    : "border-white/15 bg-surface text-slate-300 hover:text-white"
                }`}
                title="Browse and click links"
              >
                <MousePointer className="h-3.5 w-3.5" />
                <span className="hidden md:inline">Links</span>
              </button>

              <button
                type="button"
                onClick={() => setToolMode("pen")}
                className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 transition ${
                  toolMode === "pen"
                    ? "border-amber-400 bg-amber-400/20 text-amber-300"
                    : "border-white/15 bg-surface text-slate-300 hover:text-white"
                }`}
                title="Draw freehand on page"
              >
                <PenTool className="h-3.5 w-3.5" />
                <span className="hidden md:inline">Pen</span>
              </button>

              <button
                type="button"
                onClick={() => setToolMode("highlight")}
                className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 transition ${
                  toolMode === "highlight"
                    ? "border-amber-400 bg-amber-400/20 text-amber-300"
                    : "border-white/15 bg-surface text-slate-300 hover:text-white"
                }`}
                title="Drag to highlight on page"
              >
                <Highlighter className="h-3.5 w-3.5" />
                <span className="hidden md:inline">Highlight</span>
              </button>

              <button
                type="button"
                onClick={() => setToolMode("note")}
                className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 transition ${
                  toolMode === "note"
                    ? "border-amber-400 bg-amber-400/20 text-amber-300"
                    : "border-white/15 bg-surface text-slate-300 hover:text-white"
                }`}
                title="Click page to add a note"
              >
                <StickyNote className="h-3.5 w-3.5" />
                <span className="hidden md:inline">Note</span>
              </button>

              {(pageStrokes.length > 0 ||
                pageHighlights.length > 0 ||
                pageNotes.length > 0) && (
                <button
                  type="button"
                  onClick={clearPageMarkups}
                  className="inline-flex items-center gap-1 rounded-lg border border-red-400/30 bg-red-500/10 px-2.5 py-1.5 text-red-300 transition hover:bg-red-500/20"
                  title="Clear markups on this page"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span className="hidden md:inline">Clear</span>
                </button>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  setScale((prev) =>
                    Math.max(0.6, Number((prev - 0.15).toFixed(2)))
                  )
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
                  setScale((prev) =>
                    Math.min(2.4, Number((prev + 0.15).toFixed(2)))
                  )
                }
                className="inline-flex items-center rounded-lg border border-white/15 bg-surface px-2.5 py-1.5 text-slate-200 transition hover:border-white/30 hover:text-white"
                aria-label="Zoom in"
              >
                <ZoomIn className="h-3.5 w-3.5" />
              </button>

              <button
                type="button"
                onClick={() => {
                  if (pdfDoc) {
                    fitPageToScreen(pdfDoc, currentPage, isFullscreen).catch(() =>
                      setScale(1.15)
                    );
                  } else {
                    setScale(1.15);
                  }
                }}
                className="inline-flex items-center rounded-lg border border-white/15 bg-surface px-2.5 py-1.5 text-slate-200 transition hover:border-white/30 hover:text-white"
                aria-label="Fit page to screen"
                title="Fit to screen"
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
            ref={viewerAreaRef}
            className={`flex flex-1 items-center justify-center overflow-auto bg-obsidian/90 ${
              isFullscreen ? "h-full w-full p-2" : "p-4 sm:p-6"
            } ${loading || error ? "hidden" : ""}`}
          >
            <div
              ref={pageBoxRef}
              onPointerDown={handleOverlayPointerDown}
              onPointerMove={handleOverlayPointerMove}
              onPointerUp={handleOverlayPointerUp}
              className={`relative shrink-0 overflow-hidden rounded-xl border border-white/10 bg-white shadow-2xl ${
                toolMode === "pen" || toolMode === "highlight"
                  ? "cursor-crosshair touch-none"
                  : toolMode === "note"
                  ? "cursor-cell"
                  : ""
              }`}
              style={
                pageSize.width > 0 && pageSize.height > 0
                  ? { width: pageSize.width, height: pageSize.height }
                  : undefined
              }
            >
              <canvas ref={canvasRef} />

              {pageSize.width > 0 && pageSize.height > 0 && (
                <div
                  className="pointer-events-none absolute inset-0"
                  style={{ width: pageSize.width, height: pageSize.height }}
                >
                  {pageHighlights.map((h) => (
                    <div
                      key={h.id}
                      className="absolute rounded-sm bg-amber-300/40 mix-blend-multiply"
                      style={{
                        left: `${h.leftRatio * pageSize.width}px`,
                        top: `${h.topRatio * pageSize.height}px`,
                        width: `${h.widthRatio * pageSize.width}px`,
                        height: `${h.heightRatio * pageSize.height}px`,
                      }}
                    />
                  ))}

                  {draftHighlight && (
                    <div
                      className="absolute rounded-sm border border-amber-500 bg-amber-300/35"
                      style={{
                        left: `${Math.min(
                          draftHighlight.startX,
                          draftHighlight.currentX
                        )}px`,
                        top: `${Math.min(
                          draftHighlight.startY,
                          draftHighlight.currentY
                        )}px`,
                        width: `${Math.abs(
                          draftHighlight.currentX - draftHighlight.startX
                        )}px`,
                        height: `${Math.abs(
                          draftHighlight.currentY - draftHighlight.startY
                        )}px`,
                      }}
                    />
                  )}

                  {(pageStrokes.length > 0 || draftStroke) && (
                    <svg
                      width={pageSize.width}
                      height={pageSize.height}
                      viewBox={`0 0 ${pageSize.width} ${pageSize.height}`}
                      className="absolute inset-0 h-full w-full"
                    >
                      {pageStrokes.map((stroke) => {
                        const d = buildSvgPath(stroke.points);
                        if (!d) return null;
                        return (
                          <path
                            key={stroke.id}
                            d={d}
                            fill="none"
                            stroke="#d97706"
                            strokeWidth={2.5}
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                        );
                      })}
                      {draftStroke && (
                        <path
                          d={buildSvgPath(draftStroke.points)}
                          fill="none"
                          stroke="#f59e0b"
                          strokeWidth={2.5}
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      )}
                    </svg>
                  )}

                  {toolMode === "browse" &&
                    overlayLinks.map((link) => (
                      <a
                        key={link.key}
                        href={link.url || "#"}
                        onClick={(e) => handleLinkClick(e, link)}
                        title={
                          link.targetPage
                            ? `Go to page ${link.targetPage}`
                            : link.url || "Go to PDF destination"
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

                  {pageNotes.map((note) => {
                    const leftPx = note.leftRatio * pageSize.width;
                    const topPx = note.topRatio * pageSize.height;
                    const isOpen = activeNoteId === note.id;

                    return (
                      <div
                        key={note.id}
                        className="pointer-events-auto absolute z-20"
                        style={{ left: `${leftPx}px`, top: `${topPx}px` }}
                        onPointerDown={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          onClick={() =>
                            setActiveNoteId((prev) =>
                              prev === note.id ? null : note.id
                            )
                          }
                          className="flex h-6 w-6 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-amber-600 bg-amber-300 text-slate-950 shadow-md transition hover:scale-110"
                          title={note.text || "Note"}
                        >
                          <StickyNote className="h-3.5 w-3.5" />
                        </button>

                        {isOpen && (
                          <div className="mt-1 w-56 rounded-xl border border-amber-400/60 bg-slate-950/95 p-2.5 text-xs text-slate-100 shadow-2xl">
                            <textarea
                              rows={3}
                              value={note.text}
                              onChange={(e) => {
                                const val = e.target.value;
                                setNotes((prev) =>
                                  prev.map((item) =>
                                    item.id === note.id
                                      ? { ...item, text: val }
                                      : item
                                  )
                                );
                              }}
                              placeholder="Write a note..."
                              className="w-full resize-none rounded-lg border border-white/15 bg-slate-900 p-2 text-xs text-white focus:border-amber-400 focus:outline-none"
                            />
                            <div className="mt-2 flex items-center justify-between">
                              <button
                                type="button"
                                onClick={() => {
                                  setNotes((prev) =>
                                    prev.filter((item) => item.id !== note.id)
                                  );
                                  setActiveNoteId(null);
                                }}
                                className="text-[11px] text-red-400 hover:underline"
                              >
                                Delete
                              </button>
                              <button
                                type="button"
                                onClick={() => setActiveNoteId(null)}
                                className="rounded-md bg-amber-400 px-2.5 py-1 text-[11px] font-semibold text-slate-950"
                              >
                                Done
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
