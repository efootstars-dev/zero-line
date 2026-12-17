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
  Highlighter,
  StickyNote,
  MousePointer,
  Trash2,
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

type UserHighlight = {
  id: string;
  page: number;
  leftRatio: number;
  topRatio: number;
  widthRatio: number;
  heightRatio: number;
};

type UserNote = {
  id: string;
  page: number;
  leftRatio: number;
  topRatio: number;
  text: string;
};

type ToolMode = "browse" | "highlight" | "note";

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

export default function ReadBookPage() {
  const params = useParams<{ productId: string }>();
  const productId = params?.productId ?? "";

  const readerShellRef = useRef<HTMLDivElement | null>(null);
  const pageBoxRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const [pdfDoc, setPdfDoc] = useState<ReaderDocument | null>(null);
  const [numPages, setNumPages] = useState<number>(0);
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [pageInput, setPageInput] = useState<string>("1");
  const [scale, setScale] = useState<number>(1.2);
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
  const [highlights, setHighlights] = useState<UserHighlight[]>([]);
  const [notes, setNotes] = useState<UserNote[]>([]);
  const [draftHighlight, setDraftHighlight] = useState<{
    startX: number;
    startY: number;
    currentX: number;
    currentY: number;
  } | null>(null);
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
    const el = readerShellRef.current;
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

  function getRelativePoint(e: React.MouseEvent<HTMLDivElement>) {
    const box = pageBoxRef.current;
    if (!box) return { x: 0, y: 0 };
    const rect = box.getBoundingClientRect();
    return {
      x: Math.max(0, Math.min(rect.width, e.clientX - rect.left)),
      y: Math.max(0, Math.min(rect.height, e.clientY - rect.top)),
    };
  }

  function handleOverlayMouseDown(e: React.MouseEvent<HTMLDivElement>) {
    if (toolMode === "browse") return;
    const pt = getRelativePoint(e);

    if (toolMode === "highlight") {
      e.preventDefault();
      setDraftHighlight({
        startX: pt.x,
        startY: pt.y,
        currentX: pt.x,
        currentY: pt.y,
      });
    } else if (toolMode === "note" && pageSize.width > 0 && pageSize.height > 0) {
      e.preventDefault();
      const id = `${currentPage}-${Date.now()}`;
      const newNote: UserNote = {
        id,
        page: currentPage,
        leftRatio: pt.x / pageSize.width,
        topRatio: pt.y / pageSize.height,
        text: "",
      };
      setNotes((prev) => [...prev, newNote]);
      setActiveNoteId(id);
    }
  }

  function handleOverlayMouseMove(e: React.MouseEvent<HTMLDivElement>) {
    if (!draftHighlight || toolMode !== "highlight") return;
    const pt = getRelativePoint(e);
    setDraftHighlight((prev) =>
      prev ? { ...prev, currentX: pt.x, currentY: pt.y } : null
    );
  }

  function handleOverlayMouseUp() {
    if (!draftHighlight || toolMode !== "highlight") return;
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

  function clearPageMarkups() {
    setHighlights((prev) => prev.filter((h
