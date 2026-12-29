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
  'inline-flex h-8 min-w-8 shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-md px-2 text-xs font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-45 disabled:hover:bg-transparent';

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
    <span className={`grid size-7 shrink-0 place-items-center rounded-md ${meta.tint}`} aria-hidden="true">
      <Icon className="size-3.5" />
    </span>
  );
}

function DocumentRuler({ width }: { width?: number }) {
  const inches = [1, 2, 3, 4, 5, 6, 7];
  return (
    <div
      aria-hidden="true"
      className="doc-viewer-chrome hidden shrink-0 select-none border-b border-border/80 bg-card/70 px-4 md:block"
    >
      <div
        className="mx-auto flex h-5 items-end justify-between border-x border-border/50 px-12 text-xs leading-none tabular-nums text-muted-foreground/70"
        style={width ? { width: `${Math.min(width, 1280)}px`, maxWidth: '100%' } : { maxWidth: '816px' }}
      >
        <span className="h-1.5 w-px bg-border/80" />
        {inches.map(mark => (
          <div key={mark} className="flex flex-col items-center gap-0.5 leading-none">
            <span>{mark}</span>
            <span className="h-1 w-px bg-border/80" />
          </div>
        ))}
        <span className="h-1.5 w-px bg-border/80" />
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
    <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-muted/50 dark:bg-background">
      {/* Streamlined single-row document ribbon */}
      <div
        role="toolbar"
        aria-label="Document controls"
        className="doc-viewer-chrome flex min-h-11 shrink-0 flex-wrap items-center justify-between gap-x-2.5 gap-y-1.5 border-b border-border bg-card/95 px-3 py-1.5 sm:px-4"
      >
        {/* Left: compact format label + version/page navigator */}
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <div className="flex min-w-0 items-center gap-2">
            <DocKindIcon kind={kind} />
            <div className="flex min-w-0 items-baseline gap-1.5 text-xs">
              <span className="shrink-0 font-semibold text-foreground">{meta.short}</span>
              {subtitle && (
                <>
                  <span aria-hidden="true" className="text-muted-foreground/60">·</span>
                  <span className="max-w-[11rem] truncate text-muted-foreground">{subtitle}</span>
                </>
              )}
            </div>
          </div>
          {leading && (
            <>
              <span aria-hidden="true" className="hidden h-4 w-px bg-border sm:block" />
              <div className="flex flex-wrap items-center gap-1">{leading}</div>
            </>
          )}
        </div>

        {/* Right: compact zoom stepper + optional status + document actions */}
        <div className="flex flex-wrap items-center gap-1">
          <div
            role="group"
            aria-label="Document zoom"
            className="flex h-8 items-center rounded-md border border-border bg-background/80 px-0.5"
          >
            <button
              type="button"
              className="grid size-7 place-items-center rounded text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-40"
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
                className="h-7 appearance-none bg-transparent pl-1.5 pr-5 text-xs font-medium tabular-nums text-foreground focus-visible:outline-2 focus-visible:outline-ring"
              >
                {VIEWER_ZOOM_OPTIONS.map(option => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
              <ChevronDown
                className="pointer-events-none absolute right-1 size-3 text-muted-foreground"
                aria-hidden="true"
              />
            </label>
            <button
              type="button"
              className="grid size-7 place-items-center rounded text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-40"
              aria-label="Zoom in"
              disabled={!canZoom(zoom, 'in')}
              onClick={() => onZoomChange(stepZoom(zoom, 'in'))}
            >
              <Plus className="size-3.5" aria-hidden="true" />
            </button>
          </div>

          {status && (
            <>
              <span aria-hidden="true" className="mx-0.5 hidden h-4 w-px bg-border lg:block" />
              <div className="px-1.5 text-xs tabular-nums text-muted-foreground">{status}</div>
            </>
          )}

          {(onPrint || actions) && (
            <span aria-hidden="true" className="mx-0.5 hidden h-4 w-px bg-border sm:block" />
          )}

          {onPrint && (
            <button
              type="button"
              className={docToolbarButton}
              onClick={onPrint}
              aria-label="Print document"
              title="Print"
            >
              <Printer className="size-3.5" aria-hidden="true" />
              <span className="hidden 2xl:inline">Print</span>
            </button>
          )}
          {actions}
        </div>
      </div>

      {/* Optional contextual banner (e.g. inline text selection or unsaved warning) */}
      {banner && (
        <div className="doc-viewer-chrome shrink-0 border-b border-border bg-card px-3 py-2 sm:px-4">
          {banner}
        </div>
      )}

      {/* Subtle Google Docs-style horizontal margin ruler */}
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
      className={`doc-paper-sheet mx-auto rounded-[2px] border border-border/80 bg-card text-foreground shadow-[0_1px_3px_rgba(0,0,0,0.06),0_6px_18px_rgba(0,0,0,0.04)] dark:shadow-[0_1px_4px_rgba(0,0,0,0.35)] ${className}`}
      style={width ? { width: `${width}px` } : { width: '100%', maxWidth: `${baseWidth}px` }}
    >
      {children}
    </div>
  );
}
