import type { ReactNode } from 'react';
import {
  ChevronDown,
  FilePenLine,
  FileText,
  Link2,
  Minus,
  Plus,
  Presentation,
  Printer,
} from 'lucide-react';
import {
  VIEWER_ZOOM_OPTIONS,
  canZoom,
  formatDocKind,
  sheetWidthForZoom,
  stepZoom,
  type UnifiedDocKind,
} from '../utils/documentViewer';

export const docToolbarButton =
  'inline-flex min-h-10 min-w-10 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-md px-2.5 text-sm font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-45 disabled:hover:bg-transparent';

function DocKindIcon({ kind }: { kind: UnifiedDocKind }) {
  const meta = formatDocKind(kind);
  const Icon =
    kind === 'PPTX'
      ? Presentation
      : kind === 'DRAFT'
        ? FilePenLine
        : kind === 'LINK'
          ? Link2
          : FileText;
  return (
    <span className={`grid size-8 shrink-0 place-items-center rounded-md ${meta.tint}`} aria-hidden="true">
      <Icon className="size-4" />
    </span>
  );
}

function DocumentRuler({ width }: { width?: number }) {
  const inches = [1, 2, 3, 4, 5, 6, 7];
  return (
    <div
      aria-hidden="true"
      className="doc-viewer-chrome hidden shrink-0 select-none border-b border-border bg-card/85 px-4 md:block"
    >
      <div
        className="mx-auto flex h-6 items-end justify-between border-x border-border/60 px-12 text-[10px] tabular-nums text-muted-foreground/80"
        style={width ? { width: `${Math.min(width, 1280)}px`, maxWidth: '100%' } : { maxWidth: '816px' }}
      >
        <span className="h-2 w-px bg-border" />
        {inches.map(mark => (
          <div key={mark} className="flex flex-col items-center gap-0.5">
            <span>{mark}</span>
            <span className="h-1.5 w-px bg-border" />
          </div>
        ))}
        <span className="h-2 w-px bg-border" />
      </div>
    </div>
  );
}

export interface DocumentCanvasShellProps {
  kind: UnifiedDocKind;
  subtitle?: string;
  zoom: string;
  onZoomChange: (nextZoom: string) => void;
  showRuler?: boolean;
  leading?: ReactNode;
  status?: ReactNode;
  actions?: ReactNode;
  banner?: ReactNode;
  onPrint?: () => void;
  scrollerRef?: React.RefObject<HTMLDivElement | null>;
  ariaLabel?: string;
  children: ReactNode;
}

export function DocumentCanvasShell({
  kind,
  subtitle,
  zoom,
  onZoomChange,
  showRuler = true,
  leading,
  status,
  actions,
  banner,
  onPrint,
  scrollerRef,
  ariaLabel = 'Document viewer',
  children,
}: DocumentCanvasShellProps) {
  const meta = formatDocKind(kind);
  const sheetWidth = sheetWidthForZoom(zoom);

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-muted/65 dark:bg-background">
      {/* Unified Google Docs-style ribbon toolbar */}
      <div
        role="toolbar"
        aria-label="Document controls"
        className="doc-viewer-chrome flex shrink-0 flex-wrap items-center justify-between gap-x-3 gap-y-1.5 border-b border-border bg-card px-3 py-1.5 sm:px-4"
      >
        {/* Left: format identity + optional version/page navigation */}
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <DocKindIcon kind={kind} />
            <div className="min-w-0 leading-tight">
              <p className="truncate text-sm font-semibold text-foreground">{meta.label}</p>
              {subtitle && <p className="truncate text-xs text-muted-foreground">{subtitle}</p>}
            </div>
          </div>
          {leading && (
            <>
              <span aria-hidden="true" className="hidden h-5 w-px bg-border sm:block" />
              <div className="flex flex-wrap items-center gap-1">{leading}</div>
            </>
          )}
        </div>

        {/* Center/Right: unified zoom + status + actions */}
        <div className="flex flex-wrap items-center gap-1 sm:gap-1.5">
          <div role="group" aria-label="Document zoom" className="flex items-center gap-0.5 rounded-md border border-border bg-background p-0.5">
            <button
              type="button"
              className="grid size-9 place-items-center rounded text-foreground hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-40"
              aria-label="Zoom out"
              disabled={!canZoom(zoom, 'out')}
              onClick={() => onZoomChange(stepZoom(zoom, 'out'))}
            >
              <Minus className="size-3.5" aria-hidden="true" />
            </button>
            <label className="relative inline-flex items-center">
              <span className="sr-only">Zoom level</span>
              <select
                value={zoom}
                onChange={event => onZoomChange(event.target.value)}
                className="h-9 appearance-none bg-transparent pl-2 pr-6 text-xs font-semibold tabular-nums text-foreground focus-visible:outline-2 focus-visible:outline-ring"
              >
                {VIEWER_ZOOM_OPTIONS.map(option => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute right-1.5 size-3.5 text-muted-foreground" aria-hidden="true" />
            </label>
            <button
              type="button"
              className="grid size-9 place-items-center rounded text-foreground hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-40"
              aria-label="Zoom in"
              disabled={!canZoom(zoom, 'in')}
              onClick={() => onZoomChange(stepZoom(zoom, 'in'))}
            >
              <Plus className="size-3.5" aria-hidden="true" />
            </button>
          </div>

          {status && (
            <>
              <span aria-hidden="true" className="hidden h-5 w-px bg-border lg:block" />
              <div className="px-1.5 text-xs tabular-nums text-muted-foreground">{status}</div>
            </>
          )}

          {(onPrint || actions) && <span aria-hidden="true" className="hidden h-5 w-px bg-border sm:block" />}

          {onPrint && (
            <button type="button" className={docToolbarButton} onClick={onPrint} aria-label="Print document" title="Print">
              <Printer className="size-4" aria-hidden="true" />
              <span className="hidden xl:inline">Print</span>
            </button>
          )}
          {actions}
        </div>
      </div>

      {/* Optional contextual banner (e.g. inline text selection or unsaved warning) */}
      {banner && <div className="doc-viewer-chrome shrink-0 border-b border-border bg-card px-3 py-2 sm:px-4">{banner}</div>}

      {/* Google Docs-style horizontal margin ruler */}
      {showRuler && <DocumentRuler width={sheetWidth} />}

      {/* Scrollable centered document desk */}
      <div
        ref={scrollerRef}
        tabIndex={0}
        role="region"
        aria-label={ariaLabel}
        className="doc-viewer-canvas relative min-h-0 flex-1 overflow-auto focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
      >
        {children}
      </div>
    </div>
  );
}

export function DocumentPaperSheet({
  zoom = 'fit',
  baseWidth = 816,
  className = '',
  children,
}: {
  zoom?: string;
  baseWidth?: number;
  className?: string;
  children: ReactNode;
}) {
  const width = sheetWidthForZoom(zoom, baseWidth);
  return (
    <div
      className={`doc-paper-sheet mx-auto rounded-[2px] border border-border/80 bg-card text-foreground shadow-sm ${className}`}
      style={width ? { width: `${width}px` } : { width: '100%', maxWidth: `${baseWidth}px` }}
    >
      {children}
    </div>
  );
}
