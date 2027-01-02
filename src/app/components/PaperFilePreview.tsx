import { memo, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { ChevronLeft, ChevronRight, FileText, Presentation } from 'lucide-react';
import type { PDFDocumentProxy, PDFPageProxy, RenderTask, TextLayer as PdfTextLayer } from 'pdfjs-dist';
import { DocumentCanvasShell, DocumentPaperSheet, docToolbarButton } from './DocumentCanvasShell';
import { detectDocKind, documentStats, sliceDocxHtmlForSection, type DocxSectionWindow, type UnifiedDocKind } from '../utils/documentViewer';
import { extractPptxSlides, type PptxSlide } from '../utils/pptxPreview';
import './paper-preview.css';

export const readerControl = docToolbarButton;

export function PreviewMessage({ title, detail, state }: { title: string; detail: string; state?: 'status' | 'alert' }) {
  const Icon = title === 'Slide deck' ? Presentation : FileText;
  return (
    <div role={state} className="flex min-h-64 flex-col items-center justify-center gap-2.5 px-6 py-12 text-center">
      <span className="grid size-11 place-items-center rounded-lg border border-border bg-muted text-primary">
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
    <div
      className="doc-paper-sheet relative m-auto shrink-0 rounded-[2px] bg-[#ffffff] shadow-[0_1px_3px_rgba(0,0,0,0.08),0_6px_20px_rgba(0,0,0,0.05)] ring-1 ring-black/10 dark:ring-white/15"
      style={{ width, height, '--total-scale-factor': scale * viewport.userUnit } as CSSProperties}
    >
      <canvas ref={canvasRef} aria-hidden="true" className="block size-full" />
      <div ref={textRef} className="paper-pdf-text" role="region" aria-label={`Text on page ${page.pageNumber}`} />
    </div>
  );
}

type PdfSource = { doc: PDFDocumentProxy; lib: PdfModule };
type PageRange = { first: number; last: number };

function pageScale(zoom: string, available: number, width: number) {
  return zoom === 'fit' ? Math.min(1.33, Math.max(1, available - 48) / width) : Number(zoom);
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
        : <div className="grid h-full place-items-center rounded-[2px] bg-card px-4 text-center text-sm text-muted-foreground shadow-sm ring-1 ring-black/15">Loading page {number}…</div>)}
    </div>
  );
});

function PageNavigator({
  page,
  count,
  label,
  pageInput,
  onPageInputChange,
  onJump,
}: {
  page: number;
  count: number;
  label: string;
  pageInput: string;
  onPageInputChange: (value: string) => void;
  onJump: (target: number) => void;
}) {
  return (
    <div role="group" aria-label={`${label} navigation`} className="flex items-center gap-0.5">
      <button
        type="button"
        className="grid size-7 place-items-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-40"
        aria-label={`Previous ${label.toLowerCase()}`}
        disabled={page <= 1}
        onClick={() => onJump(page - 1)}
      >
        <ChevronLeft className="size-3.5" aria-hidden="true" />
      </button>
      <form
        className="flex items-center gap-1 text-xs tabular-nums text-muted-foreground"
        onSubmit={event => {
          event.preventDefault();
          const target = Number(pageInput);
          if (!pageInput.trim() || !Number.isInteger(target)) {
            onPageInputChange(String(page));
            return;
          }
          const destination = Math.min(count, Math.max(1, target));
          onJump(destination);
          onPageInputChange(String(destination));
        }}
      >
        <input
          aria-label={`Go to ${label.toLowerCase()}`}
          inputMode="numeric"
          value={pageInput}
          onChange={event => onPageInputChange(event.target.value)}
          onBlur={() => onPageInputChange(String(page))}
          className="h-7 w-11 rounded-md border border-input bg-background px-1 text-center text-xs font-semibold tabular-nums text-foreground focus-visible:outline-2 focus-visible:outline-ring"
        />
        <span className="whitespace-nowrap text-muted-foreground">/ {count}</span>
      </form>
      <button
        type="button"
        className="grid size-7 place-items-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-40"
        aria-label={`Next ${label.toLowerCase()}`}
        disabled={page >= count}
        onClick={() => onJump(page + 1)}
      >
        <ChevronRight className="size-3.5" aria-hidden="true" />
      </button>
    </div>
  );
}

interface UnifiedSlotProps {
  subtitle?: string;
  leading?: ReactNode;
  actions?: ReactNode;
  banner?: ReactNode;
}

function PdfDesk({ source, subtitle, leading, actions, banner, focusPage, pageWindow }: UnifiedSlotProps & {
  source: PdfSource;
  focusPage?: { page: number; thread: string };
  pageWindow?: { startPage: number; endPage: number };
}) {
  const firstPage = pageWindow ? Math.max(1, Math.min(source.doc.numPages, pageWindow.startPage)) : 1;
  const lastPage = pageWindow ? Math.max(firstPage, Math.min(source.doc.numPages, pageWindow.endPage)) : source.doc.numPages;
  const pageNumbers = useMemo(
    () => Array.from({ length: lastPage - firstPage + 1 }, (_, i) => firstPage + i),
    [firstPage, lastPage],
  );
  const isScoped = Boolean(pageWindow && (firstPage > 1 || lastPage < source.doc.numPages));
  const [page, setPage] = useState(1);
  const [pageInput, setPageInput] = useState('1');
  const [range, setRange] = useState<PageRange>({ first: 1, last: 2 });
  const [zoom, setZoom] = useState('fit');
  const [paneWidth, setPaneWidth] = useState(0);
  const [pageSize, setPageSize] = useState({ width: 612, height: 792 });
  const scroller = useRef<HTMLDivElement>(null);
  const stack = useRef<HTMLDivElement>(null);
  const zoomAnchor = useRef<number | null>(null);
  const count = pageNumbers.length;

  useEffect(() => {
    let active = true;
    void source.doc.getPage(firstPage).then(first => {
      if (active) {
        const { width, height } = first.getViewport({ scale: 1 });
        setPageSize({ width, height });
      }
    }).catch(() => {});
    return () => { active = false; };
  }, [source, firstPage]);

  function jumpTo(number: number) {
    const target = stack.current?.children.item(number - 1) as HTMLElement | null | undefined;
    if (target && scroller.current) scroller.current.scrollTop = Math.max(0, target.offsetTop - 24);
    setPage(number);
  }

  useLayoutEffect(() => {
    if (zoomAnchor.current != null) {
      jumpTo(zoomAnchor.current);
      zoomAnchor.current = null;
    }
  }, [zoom]);

  useEffect(() => {
    if (!focusPage || !paneWidth) return;
    const localPage = focusPage.page - firstPage + 1;
    if (localPage >= 1 && localPage <= count) jumpTo(localPage);
  }, [count, firstPage, focusPage?.page, focusPage?.thread, paneWidth]);

  useEffect(() => {
    const viewport = scroller.current;
    const paperStack = stack.current;
    if (!viewport || !paperStack) return;
    const pane = viewport;
    const pages = paperStack;
    let frame = 0;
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
      const padding = `${Math.max(24, clientHeight - (lastSheet?.offsetHeight ?? 0) - 24)}px`;
      if (pages.style.paddingBottom !== padding) pages.style.paddingBottom = padding;
      const first = pageAt(scrollTop);
      const last = pageAt(scrollTop + clientHeight);
      const readingPage = pageAt(scrollTop + 24);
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
    <DocumentCanvasShell
      kind="PDF"
      subtitle={subtitle}
      zoom={zoom}
      onZoomChange={next => { zoomAnchor.current = page; setZoom(next); }}
      scrollerRef={scroller}
      ariaLabel="PDF document pages"
      banner={banner}
      status={isScoped ? <span>{firstPage === lastPage ? `p. ${firstPage}` : `pp. ${firstPage}–${lastPage}`}</span> : undefined}
      onPrint={() => window.print()}
      leading={
        <>
          {leading}
          <PageNavigator
            page={page}
            count={count}
            label="PDF page"
            pageInput={pageInput}
            onPageInputChange={setPageInput}
            onJump={jumpTo}
          />
        </>
      }
      actions={actions}
    >
      <div ref={stack} className="flex w-max min-w-full flex-col items-center gap-5 px-3 py-6 sm:px-6 sm:py-8">
        {pageNumbers.map((pdfPageNum, index) => (
          <PdfSheet
            key={pdfPageNum}
            source={source}
            number={pdfPageNum}
            active={paneWidth > 0 && index + 1 >= range.first && index + 1 <= range.last}
            defaultWidth={pageSize.width}
            defaultHeight={pageSize.height}
            available={paneWidth || 360}
            zoom={zoom}
          />
        ))}
      </div>
    </DocumentCanvasShell>
  );
}

export function PdfPreview({
  blob,
  actions,
  focusPage,
  pageWindow,
  subtitle,
  leading,
  banner,
}: UnifiedSlotProps & { blob: Blob; focusPage?: { page: number; thread: string }; pageWindow?: { startPage: number; endPage: number } }) {
  const [source, setSource] = useState<PdfSource>();
  const [issue, setIssue] = useState('');
  const [zoom, setZoom] = useState('fit');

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

  if (source) {
    return (
      <PdfDesk
        source={source}
        subtitle={subtitle}
        leading={leading}
        actions={actions}
        banner={banner}
        focusPage={focusPage}
        pageWindow={pageWindow}
      />
    );
  }

  return (
    <DocumentCanvasShell kind="PDF" subtitle={subtitle} zoom={zoom} onZoomChange={setZoom} leading={leading} actions={actions} banner={banner}>
      <div className="px-3 py-6 sm:px-6 sm:py-8">
        <DocumentPaperSheet zoom={zoom} className="min-h-[60dvh] p-6 sm:p-12">
          {issue ? (
            <PreviewMessage title="PDF preview unavailable" detail={issue} state="alert" />
          ) : (
            <PreviewMessage title="Preparing PDF" detail="Loading the document for reading…" state="status" />
          )}
        </DocumentPaperSheet>
      </div>
    </DocumentCanvasShell>
  );
}

export function DocxPreview({ blob, subtitle, leading, actions, banner, sectionWindow }: UnifiedSlotProps & { blob: Blob; sectionWindow?: DocxSectionWindow }) {
  const [content, setContent] = useState<string>();
  const [plainText, setPlainText] = useState('');
  const [failed, setFailed] = useState(false);
  const [zoom, setZoom] = useState('fit');

  useEffect(() => {
    let active = true;
    void Promise.all([import('mammoth'), import('dompurify'), blob.arrayBuffer()])
      .then(async ([{ default: mammoth }, { default: sanitize }, arrayBuffer]) => {
        if (!active) return;
        const [htmlResult, rawResult] = await Promise.all([
          mammoth.convertToHtml({ arrayBuffer }, {
            externalFileAccess: false,
            includeEmbeddedStyleMap: false,
            convertImage: mammoth.images.imgElement(async image => {
              if (!/^image\/(png|jpe?g|gif|webp)$/i.test(image.contentType)) return { src: '' };
              return { src: `data:${image.contentType};base64,${await image.readAsBase64String()}` };
            }),
          }),
          mammoth.extractRawText({ arrayBuffer }),
        ]);
        const html = sanitize.sanitize(htmlResult.value, {
          ALLOWED_TAGS: ['p', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'ol', 'ul', 'li', 'strong', 'em', 's', 'u', 'sup', 'sub', 'br', 'blockquote', 'table', 'thead', 'tbody', 'tfoot', 'tr', 'th', 'td', 'img'],
          ALLOWED_ATTR: ['src', 'alt', 'rowspan', 'colspan'],
          ALLOW_DATA_ATTR: false,
          ALLOW_ARIA_ATTR: false,
          ALLOWED_URI_REGEXP: /^data:image\/(?:png|jpe?g|gif|webp);base64,/i,
        });
        if (active) {
          setContent(html);
          setPlainText(rawResult.value || '');
        }
      }).catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, [blob]);

  const scopedHtml = useMemo(
    () => (content ? sliceDocxHtmlForSection(content, sectionWindow) : content),
    [content, sectionWindow],
  );
  const statsText = useMemo(() => {
    if (!scopedHtml) return plainText;
    if (scopedHtml === content) return plainText;
    return scopedHtml.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  }, [scopedHtml, content, plainText]);
  const stats = useMemo(() => documentStats(statsText), [statsText]);
  const scale = zoom === 'fit' ? 1 : Number(zoom);

  return (
    <DocumentCanvasShell
      kind="DOCX"
      subtitle={subtitle}
      zoom={zoom}
      onZoomChange={setZoom}
      leading={leading}
      actions={actions}
      banner={banner}
      onPrint={scopedHtml ? () => window.print() : undefined}
      ariaLabel="Word document reading view"
      status={
        stats.words > 0 ? (
          <span>{stats.words.toLocaleString()} words · ~{stats.pages} {stats.pages === 1 ? 'page' : 'pages'}</span>
        ) : undefined
      }
    >
      <div className="px-3 py-6 sm:px-6 sm:py-8">
        <DocumentPaperSheet zoom={zoom} className="min-h-[70dvh] px-6 py-8 sm:px-14 sm:py-14">
          {failed ? (
            <PreviewMessage title="Document preview unavailable" detail="Download the original to open it in your word processor." state="alert" />
          ) : scopedHtml == null ? (
            <PreviewMessage title="Preparing document" detail="Loading the document for reading…" state="status" />
          ) : !scopedHtml.trim() ? (
            <PreviewMessage title="Nothing to preview" detail="This document has no supported content. You can still download the original." />
          ) : (
            <div
              data-paper-docx
              tabIndex={0}
              role="region"
              aria-label="Document reading view"
              style={{ fontSize: `${Math.round(16 * scale)}px` }}
              className="overflow-x-auto wrap-anywhere font-serif leading-[1.75] text-foreground focus-visible:outline-2 focus-visible:outline-ring [&_blockquote]:border-l [&_blockquote]:border-border [&_blockquote]:pl-4 [&_blockquote]:italic [&_blockquote]:text-muted-foreground [&_h1]:mt-6 [&_h1]:mb-3 [&_h1]:text-[1.75em] [&_h1]:font-semibold [&_h1]:leading-tight [&_h2]:mt-5 [&_h2]:mb-2.5 [&_h2]:text-[1.35em] [&_h2]:font-semibold [&_h2]:leading-snug [&_h3]:mt-4 [&_h3]:mb-2 [&_h3]:text-[1.15em] [&_h3]:font-semibold [&_img]:mx-auto [&_img]:my-5 [&_img]:max-w-full [&_li]:my-1 [&_ol]:mb-4 [&_ol]:list-decimal [&_ol]:pl-6 [&_p]:mb-3.5 [&_table]:my-5 [&_table]:w-full [&_table]:border-collapse [&_td]:border [&_td]:border-border [&_td]:p-2.5 [&_th]:border [&_th]:border-border [&_th]:bg-muted [&_th]:p-2.5 [&_th]:text-left [&_ul]:mb-4 [&_ul]:list-disc [&_ul]:pl-6"
              dangerouslySetInnerHTML={{ __html: scopedHtml }}
            />
          )}
        </DocumentPaperSheet>
      </div>
    </DocumentCanvasShell>
  );
}

export function PptxPreview({ blob, subtitle, leading, actions, banner }: UnifiedSlotProps & { blob: Blob }) {
  const [slides, setSlides] = useState<PptxSlide[]>();
  const [failed, setFailed] = useState(false);
  const [zoom, setZoom] = useState('fit');
  const [slide, setSlide] = useState(1);
  const [slideInput, setSlideInput] = useState('1');
  const scroller = useRef<HTMLDivElement>(null);
  const stack = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let active = true;
    void blob.arrayBuffer()
      .then(buffer => extractPptxSlides(buffer))
      .then(parsed => { if (active) setSlides(parsed); })
      .catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, [blob]);

  const count = slides?.length ?? 0;

  function jumpTo(number: number) {
    const target = stack.current?.children.item(number - 1) as HTMLElement | null | undefined;
    if (target && scroller.current) scroller.current.scrollTop = Math.max(0, target.offsetTop - 24);
    setSlide(number);
  }

  useEffect(() => { setSlideInput(String(slide)); }, [slide]);

  useEffect(() => {
    const pane = scroller.current;
    const list = stack.current;
    if (!pane || !list || !count) return;
    let frame = 0;
    const onScroll = () => {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        const y = pane.scrollTop + 40;
        let current = 1;
        for (let i = 0; i < list.children.length; i++) {
          const el = list.children[i] as HTMLElement;
          if (el.offsetTop <= y) current = i + 1;
          else break;
        }
        setSlide(current);
      });
    };
    pane.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      pane.removeEventListener('scroll', onScroll);
      cancelAnimationFrame(frame);
    };
  }, [count]);

  const scale = zoom === 'fit' ? 1 : Number(zoom);

  return (
    <DocumentCanvasShell
      kind="PPTX"
      subtitle={subtitle}
      zoom={zoom}
      onZoomChange={setZoom}
      scrollerRef={scroller}
      ariaLabel="Presentation slides"
      banner={banner}
      onPrint={count > 0 ? () => window.print() : undefined}
      leading={
        <>
          {leading}
          {count > 0 && (
            <PageNavigator
              page={slide}
              count={count}
              label="Slide"
              pageInput={slideInput}
              onPageInputChange={setSlideInput}
              onJump={jumpTo}
            />
          )}
        </>
      }
      status={count > 0 ? <span>{count} {count === 1 ? 'slide' : 'slides'}</span> : undefined}
      actions={actions}
    >
      <div className="px-3 py-6 sm:px-6 sm:py-8">
        {failed ? (
          <DocumentPaperSheet zoom={zoom} className="min-h-[60dvh] p-6 sm:p-12">
            <PreviewMessage
              title="Slide deck"
              detail="This presentation couldn’t be previewed inline. Download the original to view it in PowerPoint or Google Slides."
              state="alert"
            />
          </DocumentPaperSheet>
        ) : slides == null ? (
          <DocumentPaperSheet zoom={zoom} className="min-h-[60dvh] p-6 sm:p-12">
            <PreviewMessage title="Preparing presentation" detail="Extracting slides for reading…" state="status" />
          </DocumentPaperSheet>
        ) : slides.length === 0 ? (
          <DocumentPaperSheet zoom={zoom} className="min-h-[60dvh] p-6 sm:p-12">
            <PreviewMessage
              title="Slide deck"
              detail="No text content was found in these slides. Download the original to view visual layouts and media."
            />
          </DocumentPaperSheet>
        ) : (
          <div ref={stack} data-paper-docx className="flex flex-col items-center gap-6">
            {slides.map(item => (
              <DocumentPaperSheet
                key={item.number}
                zoom={zoom}
                baseWidth={864}
                className="flex min-h-[26rem] flex-col justify-between px-8 py-8 sm:px-14 sm:py-12"
              >
                <div style={{ fontSize: `${Math.round(16 * scale)}px` }} className="space-y-4">
                  <div className="flex items-baseline justify-between gap-4 border-b border-border/70 pb-3">
                    <h2 className="wrap-anywhere font-serif text-[1.5em] font-semibold leading-snug text-foreground">
                      {item.title}
                    </h2>
                    <span className="shrink-0 text-xs tabular-nums text-muted-foreground">
                      Slide {item.number} of {count}
                    </span>
                  </div>
                  {item.paragraphs.length > 0 ? (
                    <ul className="space-y-2.5 pl-5 font-serif text-[1em] leading-relaxed text-foreground list-disc">
                      {item.paragraphs.map((line, index) => (
                        <li key={index} className="wrap-anywhere">{line}</li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-sm text-muted-foreground">Visual slide — download the original file to view embedded graphics.</p>
                  )}
                </div>
                {item.notes && (
                  <div className="mt-6 border-t border-border/70 pt-3">
                    <p className="text-xs font-semibold text-muted-foreground">Speaker notes</p>
                    <p className="mt-1 whitespace-pre-wrap wrap-anywhere text-sm leading-relaxed text-muted-foreground">{item.notes}</p>
                  </div>
                )}
              </DocumentPaperSheet>
            ))}
          </div>
        )}
      </div>
    </DocumentCanvasShell>
  );
}

export function UnifiedFileViewer({
  blob,
  fileType,
  subtitle,
  leading,
  actions,
  banner,
  focusPage,
  pageWindow,
  sectionWindow,
  loading,
  failed,
  missing,
  onRetry,
}: UnifiedSlotProps & {
  blob?: Blob;
  fileType?: string;
  focusPage?: { page: number; thread: string };
  pageWindow?: { startPage: number; endPage: number };
  sectionWindow?: DocxSectionWindow;
  loading?: boolean;
  failed?: boolean;
  missing?: boolean;
  onRetry?: () => void;
}) {
  const [zoom, setZoom] = useState('fit');
  const kind: UnifiedDocKind = detectDocKind(fileType, blob?.type);

  if (blob && kind === 'PDF') {
    return (
      <PdfPreview
        blob={blob}
        subtitle={subtitle}
        leading={leading}
        actions={actions}
        banner={banner}
        focusPage={focusPage}
        pageWindow={pageWindow}
      />
    );
  }

  if (blob && kind === 'DOCX') {
    return (
      <DocxPreview
        blob={blob}
        subtitle={subtitle}
        leading={leading}
        actions={actions}
        banner={banner}
        sectionWindow={sectionWindow}
      />
    );
  }

  if (blob && kind === 'PPTX') {
    return (
      <PptxPreview
        blob={blob}
        subtitle={subtitle}
        leading={leading}
        actions={actions}
        banner={banner}
      />
    );
  }

  return (
    <DocumentCanvasShell
      kind={kind}
      subtitle={subtitle}
      zoom={zoom}
      onZoomChange={setZoom}
      leading={leading}
      actions={
        <>
          {failed && onRetry && (
            <button type="button" className={docToolbarButton} onClick={onRetry}>
              Retry download
            </button>
          )}
          {actions}
        </>
      }
      banner={banner}
    >
      <div className="px-3 py-6 sm:px-6 sm:py-8">
        <DocumentPaperSheet zoom={zoom} className="min-h-[60dvh] p-6 sm:p-12">
          {blob ? (
            <PreviewMessage
              title="No in-app preview"
              detail="Download the original to open this file in a compatible application."
            />
          ) : failed ? (
            <PreviewMessage
              title="File couldn’t be loaded"
              detail="Retry the download to open this document."
              state="alert"
            />
          ) : loading ? (
            <PreviewMessage
              title="Loading document"
              detail="Retrieving the private file…"
              state="status"
            />
          ) : missing ? (
            <PreviewMessage
              title="File unavailable"
              detail="This version has no private file attached. Add a replacement from the Paper tab."
            />
          ) : (
            <PreviewMessage
              title="Loading document"
              detail="Retrieving the private file…"
              state="status"
            />
          )}
        </DocumentPaperSheet>
      </div>
    </DocumentCanvasShell>
  );
}
