import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { ChevronLeft, ChevronRight, FileText, Presentation } from 'lucide-react';
import type { PDFDocumentProxy, PDFPageProxy, RenderTask, TextLayer as PdfTextLayer } from 'pdfjs-dist';
import './paper-preview.css';

export const readerControl = 'inline-flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-md px-2.5 text-sm font-semibold text-foreground hover:bg-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:text-muted-foreground disabled:hover:bg-transparent';

export function PreviewMessage({ title, detail, state }: { title: string; detail: string; state?: 'status' | 'alert' }) {
  const Icon = title === 'Slide deck' ? Presentation : FileText;
  return (
    <div role={state} className="flex min-h-36 flex-col items-center justify-center gap-2 rounded-b-xl bg-muted px-4 py-6 text-center">
      <span className="grid size-10 place-items-center rounded-lg border border-border bg-card text-primary">
        <Icon className="size-5" aria-hidden="true" />
      </span>
      <p className="text-base font-semibold text-foreground">{title}</p>
      <p className="max-w-md text-sm leading-relaxed text-muted-foreground">{detail}</p>
    </div>
  );
}

type PdfModule = typeof import('pdfjs-dist');

function PdfPage({ page, scale, lib }: { page: PDFPageProxy; scale: number; lib: PdfModule }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const textRef = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);
  const viewport = page.getViewport({ scale });
  const { width, height } = viewport;

  useEffect(() => {
    const canvas = canvasRef.current;
    const text = textRef.current;
    if (!canvas || !text) return;
    let active = true;
    let render: RenderTask | undefined;
    let layer: PdfTextLayer | undefined;
    try {
      const ratio = Math.min(window.devicePixelRatio || 1, Math.sqrt(12_000_000 / (width * height)), 8192 / Math.max(width, height));
      canvas.width = Math.max(1, Math.floor(width * ratio));
      canvas.height = Math.max(1, Math.floor(height * ratio));
      const view = page.getViewport({ scale });
      render = page.render({ canvas, viewport: view, transform: [ratio, 0, 0, ratio, 0, 0] });
      void render.promise.catch(() => { if (active) setFailed(true); });
    } catch {
      setFailed(true);
    }
    try {
      layer = new lib.TextLayer({ textContentSource: page.streamTextContent(), container: text, viewport });
      void layer.render().catch(() => { if (active) text.replaceChildren(); });
    } catch {
      text.replaceChildren();
    }
    return () => {
      active = false;
      render?.cancel();
      layer?.cancel();
      text.replaceChildren();
    };
  }, [height, width, lib, page, scale]);

  if (failed) return <PreviewMessage title="Page preview unavailable" detail="Try changing the page or download the original PDF." state="alert" />;

  return (
    <div className="relative m-auto shrink-0 bg-white shadow-md ring-1 ring-black/10" style={{ width, height, '--total-scale-factor': scale * viewport.userUnit } as CSSProperties}>
      <canvas ref={canvasRef} aria-hidden="true" className="block size-full" />
      <div ref={textRef} className="paper-pdf-text" role="region" aria-label={`Text on page ${page.pageNumber}`} />
    </div>
  );
}

export function PdfPreview({ blob }: { blob: Blob }) {
  const [source, setSource] = useState<{ doc: PDFDocumentProxy; lib: PdfModule }>();
  const [issue, setIssue] = useState('');
  const [page, setPage] = useState(1);
  const [loadedPage, setLoadedPage] = useState<PDFPageProxy>();
  const [failedPage, setFailedPage] = useState(0);
  const [zoom, setZoom] = useState('fit');
  const [paneWidth, setPaneWidth] = useState(0);
  const paneRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const pane = paneRef.current;
    if (!pane) return;
    const observer = new ResizeObserver(([entry]) => setPaneWidth(Math.floor(entry.contentRect.width)));
    observer.observe(pane);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    let active = true;
    let loading: ReturnType<PdfModule['getDocument']> | undefined;
    void Promise.all([import('pdfjs-dist'), import('pdfjs-dist/build/pdf.worker.min.mjs?url'), blob.arrayBuffer()])
      .then(async ([lib, worker, data]) => {
        if (!active) return;
        lib.GlobalWorkerOptions.workerSrc = worker.default;
        loading = lib.getDocument({ data, useSystemFonts: true, stopAtErrors: true });
        const doc = await loading.promise;
        if (active) setSource({ doc, lib });
      }).catch(error => {
        if (!active) return;
        setIssue(error?.name === 'PasswordException'
          ? 'This PDF is password-protected. Download it to open it with your password.'
          : 'This PDF couldn’t be rendered. You can still download the original.');
      });
    return () => {
      active = false;
      void loading?.destroy().catch(() => {});
    };
  }, [blob]);

  const doc = source?.doc;
  useEffect(() => {
    if (!doc) return;
    let active = true;
    scrollRef.current?.scrollTo(0, 0);
    void doc.getPage(page).then(
      value => { if (active) { setLoadedPage(value); setFailedPage(0); } },
      () => { if (active) setFailedPage(page); },
    );
    return () => { active = false; };
  }, [doc, page]);

  const visiblePage = loadedPage?.pageNumber === page ? loadedPage : null;
  const scale = visiblePage && paneWidth > 0
    ? zoom === 'fit' ? Math.min(1.75, (Math.max(1, paneWidth - 32)) / visiblePage.getViewport({ scale: 1 }).width) : Number(zoom)
    : 0;

  return (
    <div ref={paneRef}>
      {!source ? issue ? (
        <PreviewMessage title="PDF preview unavailable" detail={issue} state="alert" />
      ) : (
        <PreviewMessage title="Preparing PDF" detail="Loading the document for reading…" state="status" />
      ) : (
        <>
          <div role="group" aria-label="PDF reading controls" className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-b border-border px-2 py-1 sm:px-4">
            <div className="flex items-center gap-1">
              <button type="button" className={readerControl} aria-label="Previous PDF page" disabled={page <= 1} onClick={() => setPage(p => Math.max(1, p - 1))}>
                <ChevronLeft className="size-4" aria-hidden="true" />
              </button>
              <p aria-live="polite" className="text-sm font-medium tabular-nums text-foreground">Page {page} of {source.doc.numPages}</p>
              <button type="button" className={readerControl} aria-label="Next PDF page" disabled={page >= source.doc.numPages} onClick={() => setPage(p => Math.min(source.doc.numPages, p + 1))}>
                <ChevronRight className="size-4" aria-hidden="true" />
              </button>
            </div>
            <label className="flex flex-wrap items-center gap-2 text-sm font-medium text-muted-foreground">
              Zoom
              <select value={zoom} onChange={event => setZoom(event.target.value)} className={`${readerControl} border border-border bg-card`}>
                <option value="fit">Fit width</option>
                <option value="0.75">75%</option>
                <option value="1">100%</option>
                <option value="1.25">125%</option>
                <option value="1.5">150%</option>
                <option value="2">200%</option>
              </select>
            </label>
          </div>
          <div ref={scrollRef} tabIndex={0} role="region" aria-label="PDF page viewport" className="max-h-[70dvh] overflow-auto rounded-b-xl bg-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring">
            {failedPage === page ? <PreviewMessage title="Page preview unavailable" detail="Try another page or download the original PDF." state="alert" />
              : visiblePage && scale > 0 ? <div className="flex min-w-max p-4"><PdfPage key={`${page}:${scale}`} lib={source.lib} page={visiblePage} scale={scale} /></div>
              : <PreviewMessage title={`Loading page ${page}`} detail="Preparing the page for reading…" state="status" />}
          </div>
        </>
      )}
    </div>
  );
}

export function DocxPreview({ blob }: { blob: Blob }) {
  const [content, setContent] = useState<string>();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    void Promise.all([import('mammoth'), import('dompurify'), blob.arrayBuffer()])
      .then(async ([{ default: mammoth }, { default: sanitize }, arrayBuffer]) => {
        if (!active) return;
        const result = await mammoth.convertToHtml({ arrayBuffer }, {
          externalFileAccess: false,
          includeEmbeddedStyleMap: false,
          convertImage: mammoth.images.imgElement(async image => {
            if (!/^image\/(png|jpe?g|gif|webp)$/i.test(image.contentType)) return { src: '' };
            return { src: `data:${image.contentType};base64,${await image.readAsBase64String()}` };
          }),
        });
        const html = sanitize.sanitize(result.value, {
          ALLOWED_TAGS: ['p', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'ol', 'ul', 'li', 'strong', 'em', 's', 'u', 'sup', 'sub', 'br', 'blockquote', 'table', 'thead', 'tbody', 'tfoot', 'tr', 'th', 'td', 'img'],
          ALLOWED_ATTR: ['src', 'alt', 'rowspan', 'colspan'],
          ALLOW_DATA_ATTR: false,
          ALLOW_ARIA_ATTR: false,
          ALLOWED_URI_REGEXP: /^data:image\/(?:png|jpe?g|gif|webp);base64,/i,
        });
        if (active) setContent(html);
      }).catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, [blob]);

  if (failed) return <PreviewMessage title="Document preview unavailable" detail="Download the original to open it in your word processor." state="alert" />;
  if (content == null) return <PreviewMessage title="Preparing document" detail="Loading the document for reading…" state="status" />;
  if (!content.trim()) return <PreviewMessage title="Nothing to preview" detail="This document has no supported content. You can still download the original." />;

  return (
    <div className="rounded-b-xl bg-muted p-2 sm:p-5">
      <p className="mx-auto mb-3 max-w-3xl text-sm text-muted-foreground">Reading view · Download the original to see its exact formatting.</p>
      <div className="mx-auto max-w-3xl rounded-md border border-border bg-card p-4 shadow-sm sm:p-8">
        <div tabIndex={0} role="region" aria-label="Document reading view" className="overflow-x-auto wrap-anywhere font-serif text-base leading-relaxed text-foreground focus-visible:outline-2 focus-visible:outline-ring [&_blockquote]:border-l-2 [&_blockquote]:border-border [&_blockquote]:pl-4 [&_h1]:mt-5 [&_h1]:mb-3 [&_h1]:text-2xl [&_h2]:mt-5 [&_h2]:mb-2 [&_h2]:text-xl [&_h3]:mt-4 [&_h3]:mb-2 [&_h3]:text-lg [&_img]:mx-auto [&_img]:my-4 [&_img]:max-w-full [&_li]:my-1 [&_ol]:mb-4 [&_ol]:list-decimal [&_ol]:pl-6 [&_p]:mb-3 [&_table]:my-4 [&_table]:w-full [&_table]:border-collapse [&_td]:border [&_td]:border-border [&_td]:p-2 [&_th]:border [&_th]:border-border [&_th]:p-2 [&_ul]:mb-4 [&_ul]:list-disc [&_ul]:pl-6" dangerouslySetInnerHTML={{ __html: content }} />
      </div>
    </div>
  );
}
