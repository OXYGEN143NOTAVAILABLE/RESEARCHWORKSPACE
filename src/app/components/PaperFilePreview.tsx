import { memo, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { ChevronDown, ChevronLeft, ChevronRight, FileText, Presentation } from 'lucide-react';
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
    <div className="relative m-auto shrink-0 bg-white shadow-sm ring-1 ring-black/15" style={{ width, height, '--total-scale-factor': scale * viewport.userUnit } as CSSProperties}>
      <canvas ref={canvasRef} aria-hidden="true" className="block size-full" />
      <div ref={textRef} className="paper-pdf-text" role="region" aria-label={`Text on page ${page.pageNumber}`} />
    </div>
  );
}

type PdfSource = { doc: PDFDocumentProxy; lib: PdfModule };
type PageRange = { first: number; last: number };
const zoomOptions = [
  { value: 'fit', label: 'Fit width' }, { value: '0.75', label: '75%' },
  { value: '1', label: '100%' }, { value: '1.25', label: '125%' },
  { value: '1.5', label: '150%' }, { value: '2', label: '200%' },
];

function pageScale(zoom: string, available: number, width: number) {
  return zoom === 'fit' ? Math.min(1.25, Math.max(1, available - 32) / width) : Number(zoom);
}

const PdfSheet = memo(function PdfSheet({ source, number, active, defaultWidth, defaultHeight, available, zoom }: {
  source: PdfSource; number: number; active: boolean; defaultWidth: number; defaultHeight: number; available: number; zoom: string;
}) {
  const [page, setPage] = useState<PDFPageProxy>();
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!active || page || failed) return;
    let subscribed = true;
    void source.doc.getPage(number).then(
      value => { if (subscribed) setPage(value); },
      () => { if (subscribed) setFailed(true); },
    );
    return () => { subscribed = false; };
  }, [active, failed, number, page, source]);

  const natural = page?.getViewport({ scale: 1 });
  const width = natural?.width ?? defaultWidth;
  const height = natural?.height ?? defaultHeight;
  const scale = pageScale(zoom, available, width);
  return (
    <div data-pdf-page={number} className="mx-auto shrink-0" style={{ width: width * scale, height: height * scale }}>
      {active && (failed ? <PreviewMessage title={`Page ${number} unavailable`} detail="Continue reading or download the original PDF." state="alert" />
        : page ? <PdfPage key={scale} page={page} scale={scale} lib={source.lib} />
        : <div className="grid h-full place-items-center bg-card px-4 text-center text-sm text-muted-foreground shadow-sm ring-1 ring-black/15">Loading page {number}…</div>)}
    </div>
  );
});

function PdfDesk({ source, actions, focusPage }: { source: PdfSource; actions: ReactNode; focusPage?: { page: number; thread: string } }) {
  const [page, setPage] = useState(1);
  const [pageInput, setPageInput] = useState('1');
  const [range, setRange] = useState<PageRange>({ first: 1, last: 2 });
  const [zoom, setZoom] = useState('fit');
  const [paneWidth, setPaneWidth] = useState(0);
  const [pageSize, setPageSize] = useState({ width: 612, height: 792 });
  const scroller = useRef<HTMLDivElement>(null);
  const stack = useRef<HTMLDivElement>(null);
  const zoomAnchor = useRef<number | null>(null);
  const count = source.doc.numPages;

  useEffect(() => {
    let active = true;
    void source.doc.getPage(1).then(first => {
      if (active) {
        const { width, height } = first.getViewport({ scale: 1 });
        setPageSize({ width, height });
      }
    }).catch(() => {});
    return () => { active = false; };
  }, [source]);

  function jumpTo(number: number) {
    const target = stack.current?.children.item(number - 1) as HTMLElement | null | undefined;
    if (target && scroller.current) scroller.current.scrollTop = Math.max(0, target.offsetTop - 16);
    setPage(number);
  }

  useLayoutEffect(() => {
    if (zoomAnchor.current != null) {
      jumpTo(zoomAnchor.current);
      zoomAnchor.current = null;
    }
  }, [zoom]);
  useEffect(() => {
    if (focusPage && paneWidth && focusPage.page >= 1 && focusPage.page <= count) jumpTo(focusPage.page);
  }, [count, focusPage?.page, focusPage?.thread, paneWidth]);

  useEffect(() => {
    const viewport = scroller.current;
    const paperStack = stack.current;
    if (!viewport || !paperStack) return;
    const pane = viewport;
    const pages = paperStack;
    let frame = 0;
    // Find pages by position without walking the full document on every scroll.
    function pageAt(y: number) {
      let low = 0;
      let high = pages.children.length - 1;
      while (low < high) {
        const mid = (low + high) >>> 1;
        const node = pages.children[mid] as HTMLElement;
        if (node.offsetTop + node.offsetHeight <= y) low = mid + 1;
        else high = mid;
      }
      return low + 1;
    }
    function update() {
      frame = 0;
      const { scrollTop, clientHeight, clientWidth } = pane;
      if (!clientWidth) return;
      const lastSheet = pages.lastElementChild as HTMLElement | null;
      // Leave enough room to align even a short last page to the top when jumping.
      const padding = `${Math.max(16, clientHeight - (lastSheet?.offsetHeight ?? 0) - 16)}px`;
      if (pages.style.paddingBottom !== padding) pages.style.paddingBottom = padding;
      const first = pageAt(scrollTop);
      const last = pageAt(scrollTop + clientHeight);
      const readingPage = pageAt(scrollTop + 16);
      setPaneWidth(clientWidth);
      setPage(readingPage);
      setRange(previous => {
        const next = { first: Math.max(1, first - 1), last: Math.min(count, last + 1) };
        return previous.first === next.first && previous.last === next.last ? previous : next;
      });
    }
    function schedule() {
      if (!frame) frame = requestAnimationFrame(update);
    }
    const observer = new ResizeObserver(schedule);
    observer.observe(pane);
    observer.observe(pages);
    pane.addEventListener('scroll', schedule, { passive: true });
    schedule();
    return () => {
      observer.disconnect();
      pane.removeEventListener('scroll', schedule);
      cancelAnimationFrame(frame);
    };
  }, [count]);

  useEffect(() => setPageInput(String(page)), [page]);

  return (
    <div className="min-w-0">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-b border-border bg-card px-2 py-1.5 sm:px-4">
        <div role="group" aria-label="PDF page navigation" className="flex max-w-full items-center gap-1">
          <button type="button" className={readerControl} aria-label="Previous PDF page" disabled={page <= 1} onClick={() => jumpTo(page - 1)}>
            <ChevronLeft className="size-4" aria-hidden="true" />
          </button>
          <form className="flex min-w-0 items-center gap-2 text-sm tabular-nums text-muted-foreground" onSubmit={event => {
            event.preventDefault();
            const target = Number(pageInput);
            if (!pageInput.trim() || !Number.isInteger(target)) {
              setPageInput(String(page));
              return;
            }
            const destination = Math.min(count, Math.max(1, target));
            jumpTo(destination);
            setPageInput(String(destination));
          }}>
            <input aria-label="Go to PDF page" inputMode="numeric" value={pageInput} onChange={event => setPageInput(event.target.value)} onBlur={() => setPageInput(String(page))} className="h-11 w-14 rounded-md border border-input bg-background px-1 text-center font-semibold text-foreground focus-visible:outline-2 focus-visible:outline-ring" />
            <span className="whitespace-nowrap">of {count}</span>
          </form>
          <button type="button" className={readerControl} aria-label="Next PDF page" disabled={page >= count} onClick={() => jumpTo(page + 1)}>
            <ChevronRight className="size-4" aria-hidden="true" />
          </button>
        </div>
        <div className="flex max-w-full flex-wrap items-center gap-1.5 sm:gap-2">
          <label className="relative inline-flex items-center">
            <span className="sr-only">PDF zoom</span>
            <select value={zoom} onChange={event => { zoomAnchor.current = page; setZoom(event.target.value); }} className={`${readerControl} appearance-none border border-border bg-card pr-8`}>
              {zoomOptions.map(option => <option key={option.value} value={option.value}>{option.label}</option>)}
            </select>
            <ChevronDown className="pointer-events-none absolute right-2.5 size-4 text-muted-foreground" aria-hidden="true" />
          </label>
          {actions}
        </div>
      </div>
      <div ref={scroller} tabIndex={0} role="region" aria-label="PDF document pages" className="relative h-[66dvh] min-h-64 overflow-auto rounded-b-xl bg-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring">
        <div ref={stack} className="flex w-max min-w-full flex-col items-center gap-4 p-4 sm:gap-5">
          {Array.from({ length: count }, (_, index) => (
            <PdfSheet key={index} source={source} number={index + 1} active={paneWidth > 0 && index + 1 >= range.first && index + 1 <= range.last}
              defaultWidth={pageSize.width} defaultHeight={pageSize.height} available={paneWidth || 360} zoom={zoom} />
          ))}
        </div>
      </div>
    </div>
  );
}

export function PdfPreview({ blob, actions, focusPage }: { blob: Blob; actions: ReactNode; focusPage?: { page: number; thread: string } }) {
  const [source, setSource] = useState<PdfSource>();
  const [issue, setIssue] = useState('');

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

  if (source) return <PdfDesk source={source} actions={actions} focusPage={focusPage} />;

  return (
    <div>
      <div className="flex justify-end border-b border-border px-2 py-1 sm:px-4">{actions}</div>
      {issue ? (
        <PreviewMessage title="PDF preview unavailable" detail={issue} state="alert" />
      ) : (
        <PreviewMessage title="Preparing PDF" detail="Loading the document for reading…" state="status" />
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
        <div data-paper-docx tabIndex={0} role="region" aria-label="Document reading view" className="overflow-x-auto wrap-anywhere font-serif text-base leading-relaxed text-foreground focus-visible:outline-2 focus-visible:outline-ring [&_blockquote]:border-l-2 [&_blockquote]:border-border [&_blockquote]:pl-4 [&_h1]:mt-5 [&_h1]:mb-3 [&_h1]:text-2xl [&_h2]:mt-5 [&_h2]:mb-2 [&_h2]:text-xl [&_h3]:mt-4 [&_h3]:mb-2 [&_h3]:text-lg [&_img]:mx-auto [&_img]:my-4 [&_img]:max-w-full [&_li]:my-1 [&_ol]:mb-4 [&_ol]:list-decimal [&_ol]:pl-6 [&_p]:mb-3 [&_table]:my-4 [&_table]:w-full [&_table]:border-collapse [&_td]:border [&_td]:border-border [&_td]:p-2 [&_th]:border [&_th]:border-border [&_th]:p-2 [&_ul]:mb-4 [&_ul]:list-disc [&_ul]:pl-6" dangerouslySetInnerHTML={{ __html: content }} />
      </div>
    </div>
  );
}
