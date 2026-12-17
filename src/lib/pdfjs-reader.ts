export type PdfDestItem = number | { num: number; gen?: number } | string | null;

export type PdfAnnotation = {
  subtype?: string;
  rect?: number[];
  url?: string;
  dest?: PdfDestItem[] | string | null;
  unsafeUrl?: string;
};

export type ReaderViewport = {
  width: number;
  height: number;
  convertToViewportRectangle?: (rect: number[]) => number[];
};

export type ReaderPage = {
  getViewport: (params: { scale: number }) => ReaderViewport;
  render: (params: {
    canvasContext: CanvasRenderingContext2D;
    viewport: ReaderViewport;
  }) => { promise: Promise<void> };
  getAnnotations?: (params?: { intent?: string }) => Promise<PdfAnnotation[]>;
};

export type ReaderDocument = {
  numPages: number;
  getPage: (pageNumber: number) => Promise<ReaderPage>;
  getDestination?: (dest: string) => Promise<PdfDestItem[] | null>;
  getPageIndex?: (ref: { num: number; gen?: number }) => Promise<number>;
};

export type ReaderPdfJs = {
  GlobalWorkerOptions: { workerSrc: string };
  getDocument: (params: { data: ArrayBuffer }) => {
    promise: Promise<ReaderDocument>;
  };
};

export type OverlayLink = {
  key: string;
  left: number;
  top: number;
  width: number;
  height: number;
  url?: string;
  targetPage?: number;
  rawDest?: PdfDestItem[] | string | null;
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

export function loadPdfJsScript(): Promise<ReaderPdfJs> {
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

export async function resolveDestinationPage(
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

export async function extractPageLinks(
  doc: ReaderDocument,
  page: ReaderPage,
  viewport: ReaderViewport,
  pageNumber: number
): Promise<OverlayLink[]> {
  const annotations = page.getAnnotations
    ? await page.getAnnotations({ intent: "display" })
    : [];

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
        key: `${pageNumber}-${i}`,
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

  return links;
}

export function attachGlobalPdfJs(lib: ReaderPdfJs): void {
  setGlobalPdfJs(lib);
}
