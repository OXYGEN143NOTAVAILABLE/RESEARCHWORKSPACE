import { Link } from 'react-router';
import { ArrowLeft } from 'lucide-react';
import type { ReactNode } from 'react';

export const primary = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground hover:brightness-90 disabled:bg-muted disabled:text-muted-foreground';
export const secondary = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-input bg-card px-3 text-sm font-semibold text-foreground hover:bg-muted disabled:cursor-not-allowed disabled:text-muted-foreground';
export const field = 'min-h-11 w-full min-w-0 rounded-lg border border-input bg-input-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground';
export const panel = 'rounded-xl border border-border bg-card p-4 sm:p-5';

export function CommonsFrame({ children, narrow = false }: { children: ReactNode; narrow?: boolean }) {
  return <main className={`mx-auto space-y-5 px-4 py-6 sm:px-8 sm:py-10 ${narrow ? 'max-w-3xl' : 'max-w-6xl'}`}>{children}</main>;
}

export function BackToCommons() {
  return <Link to="/commons" className="inline-flex min-h-11 items-center gap-2 rounded-md text-sm font-semibold text-accent-foreground hover:underline">
    <ArrowLeft className="size-4" aria-hidden="true" /> Research Commons
  </Link>;
}

export function CommonsFeedback({ children, retry }: { children: ReactNode; retry?: () => void }) {
  return <div className={`${panel} space-y-3 text-sm text-muted-foreground`}>
    <p role={retry ? 'alert' : 'status'}>{children}</p>
    {retry && <button type="button" className={secondary} onClick={retry}>Try again</button>}
  </div>;
}
