"use client";

import { useEffect, useRef, useState } from "react";
import {
  ZoomIn,
  ZoomOut,
  RotateCcw,
  ExternalLink,
  Loader2,
  AlertCircle,
} from "lucide-react";

type PdfReaderProps = {
  src: string;
  title: string;
};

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
        else reject(new Error("Falha ao inicializar o leitor de PDF."));
      });
      existing.addEventListener("error", () =>
        reject(new Error("Não foi possível carregar o script do leitor."))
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
      else reject(new Error("Falha ao carregar o motor do PDF."));
    };

    window.addEventListener("pdfjs-ready", onReady);
    script.onerror = () => {
      window.removeEventListener("pdfjs-ready", onReady);
      reject(new Error("Erro ao baixar o motor do leitor de PDF."));
    };

    document.head.appendChild(script);
  });
}

export default function PdfReader({ src, title }: PdfReaderProps) {
  const pagesContainerRef = useRef<HTMLDivElement | null>(null);
  const [pdfDoc, setPdfDoc] = useState<PdfJsDocument | null>(null);
  const [numPages, setNumPages] = useState<number>(0);
  const [scale, setScale] = useState<number>(1.1);
  const [loading, setLoading] = useState<boolean>(true);
  const [rendering, setRendering] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function initDocument() {
      setLoading(true);
      setError(null);

      try {
        const [pdfjs, res] = await Promise.all([
          loadPdfJsScript(),
          fetch(src, { cache: "no-store" }),
        ]);

        if (!res.ok) {
          throw new Error(`Não foi possível carregar o livro (${res.status}).`);
        }

        const arrayBuffer = await res.arrayBuffer();
        const doc = await pdfjs.getDocument({ data: arrayBuffer }).promise;

        if (cancelled) return;
        setPdfDoc(doc);
        setNumPages(doc.numPages);
      } catch (err) {
        if (cancelled) return;
        setError(
          err instanceof Error
            ? err.message
            : "Ocorreu um erro ao abrir o arquivo PDF."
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
  }, [src]);

  useEffect(() => {
    const doc = pdfDoc;
    const container = pagesContainerRef.current;
    if (!doc || !container) return;

    let cancelled = false;

    async function renderAllPages() {
      if (!doc || !container) return;
      setRendering(true);
      container.innerHTML = "";

      const dpr = Math.min(window.devicePixelRatio || 1, 2);

      try {
        for (let pageNumber = 1; pageNumber <= doc.numPages; pageNumber++) {
          if (cancelled) return;

          const page = await doc.getPage(pageNumber);
          const viewport = page.getViewport({ scale });

          const card = document.createElement("div");
          card.className =
            "mx-auto w-fit max-w-full overflow-hidden rounded-xl border border-white/10 bg-white shadow-xl";

          const canvas = document.createElement("canvas");
          const context = canvas.getContext("2d");
          if (!context) continue;

          canvas.width = Math.floor(viewport.width * dpr);
          canvas.height = Math.floor(viewport.height * dpr);
          canvas.style.width = `${Math.floor(viewport.width)}px`;
          canvas.style.height = `${Math.floor(viewport.height)}px`;
          canvas.style.maxWidth = "100%";
          canvas.style.display = "block";

          context.setTransform(dpr, 0, 0, dpr, 0, 0);

          card.appendChild(canvas);
          container.appendChild(card);

          await page.render({ canvasContext: context, viewport }).promise;
        }
      } finally {
        if (!cancelled) {
          setRendering(false);
        }
      }
    }

    renderAllPages();

    return () => {
      cancelled = true;
    };
  }, [pdfDoc, scale]);

  return (
    <div className="flex flex-1 flex-col">
      {/* Barra de controles */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 bg-surfaceElevated/70 px-4 py-2.5 text-xs text-slate-200">
        <div className="flex items-center gap-3">
          <span className="font-mono text-slate-300">
            {numPages > 0 ? `${numPages} páginas` : "Preparando livro..."}
          </span>
          {rendering && (
            <span className="inline-flex items-center gap-1.5 text-gold">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              Renderizando páginas...
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() =>
              setScale((prev) => Math.max(0.7, Number((prev - 0.15).toFixed(2))))
            }
            className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-surface px-2.5 py-1.5 text-slate-200 transition hover:border-white/30 hover:text-white"
            aria-label="Diminuir zoom"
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
            className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-surface px-2.5 py-1.5 text-slate-200 transition hover:border-white/30 hover:text-white"
            aria-label="Aumentar zoom"
          >
            <ZoomIn className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={() => setScale(1.1)}
            className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-surface px-2.5 py-1.5 text-slate-200 transition hover:border-white/30 hover:text-white"
            aria-label="Resetar zoom"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>

          <a
            href={src}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-lg border border-gold/40 bg-gold/10 px-3 py-1.5 font-medium text-gold transition hover:bg-gold/20"
          >
            <span>Abrir PDF</span>
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </div>
      </div>

      {/* Estado de carregamento */}
      {loading && (
        <div className="flex flex-1 flex-col items-center justify-center gap-3 p-10 text-sm text-slate-300">
          <Loader2 className="h-6 w-6 animate-spin text-gold" />
          <p>Carregando {title}...</p>
        </div>
      )}

      {/* Estado de erro */}
      {error && !loading && (
        <div className="flex flex-1 flex-col items-center justify-center gap-2 p-10 text-center text-sm text-red-300">
          <AlertCircle className="h-6 w-6 text-red-400" />
          <p>{error}</p>
        </div>
      )}

      {/* Área de leitura com rolagem */}
      <div
        ref={pagesContainerRef}
        className={`flex-1 space-y-6 overflow-y-auto bg-obsidian/80 p-4 sm:p-6 ${
          loading || error ? "hidden" : ""
        }`}
      />
    </div>
  );
}
