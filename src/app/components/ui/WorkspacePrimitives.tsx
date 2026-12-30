import React, { useEffect, useId } from 'react';
import * as SelectPrimitive from '@radix-ui/react-select';
import { Check, ChevronDown, X } from 'lucide-react';
import { cn } from './utils';

interface WorkspaceSectionHeaderProps {
  title: string;
  subtitle?: string;
  count?: number;
  serifTitle?: boolean;
  actions?: React.ReactNode;
  className?: string;
}

export function WorkspaceSectionHeader({
  title,
  subtitle,
  count,
  serifTitle = false,
  actions,
  className = '',
}: WorkspaceSectionHeaderProps) {
  return (
    <div className={`flex flex-wrap items-start justify-between gap-3 ${className}`}>
      <div className="min-w-0">
        <div className="flex items-baseline gap-2.5 flex-wrap">
          <h2
            className={
              serifTitle
                ? 'font-serif text-2xl sm:text-3xl font-semibold tracking-tight text-foreground text-balance'
                : 'text-lg font-semibold tracking-tight text-foreground'
            }
          >
            {title}
          </h2>
          {typeof count === 'number' && (
            <span className="text-xs font-medium text-muted-foreground tabular-nums">
              {count}
            </span>
          )}
        </div>
        {subtitle && (
          <p className="mt-1 text-sm text-muted-foreground max-w-2xl leading-relaxed">
            {subtitle}
          </p>
        )}
      </div>
      {actions && (
        <div className="flex items-center gap-2 shrink-0 flex-wrap">
          {actions}
        </div>
      )}
    </div>
  );
}

interface WorkspaceEmptyStateProps {
  icon?: React.ReactNode;
  title: string;
  description: string;
  tone?: 'default' | 'error';
  action?: React.ReactNode;
  secondaryAction?: React.ReactNode;
  className?: string;
}

export function WorkspaceEmptyState({
  icon,
  title,
  description,
  tone = 'default',
  action,
  secondaryAction,
  className = '',
}: WorkspaceEmptyStateProps) {
  return (
    <div
      className={`rounded-xl border border-border bg-card px-6 py-12 text-center ${className}`}
    >
      {icon && (
        <div
          className={`mx-auto mb-3.5 flex h-11 w-11 items-center justify-center rounded-xl ${
            tone === 'error'
              ? 'bg-destructive/10 text-destructive'
              : 'bg-muted text-muted-foreground'
          }`}
        >
          {icon}
        </div>
      )}
      <h3 className="text-base font-semibold text-foreground">{title}</h3>
      <p className="mx-auto mt-1.5 max-w-md text-sm text-muted-foreground leading-relaxed">
        {description}
      </p>
      {(action || secondaryAction) && (
        <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
          {action}
          {secondaryAction}
        </div>
      )}
    </div>
  );
}

export interface FilterSegmentedOption<T extends string> {
  value: T;
  label: string;
  count?: number;
}

interface FilterSegmentedBarProps<T extends string> {
  label: string;
  options: FilterSegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
  className?: string;
}

export function FilterSegmentedBar<T extends string>({
  label,
  options,
  value,
  onChange,
  className = '',
}: FilterSegmentedBarProps<T>) {
  return (
    <div
      role="group"
      aria-label={label}
      className={`inline-flex flex-wrap items-center gap-1 rounded-lg border border-border bg-muted p-1 ${className}`}
    >
      {options.map((option) => {
        const active = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(option.value)}
            className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
              active
                ? 'bg-card text-foreground shadow-xs'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            <span>{option.label}</span>
            {typeof option.count === 'number' && (
              <span className="tabular-nums opacity-75">{option.count}</span>
            )}
          </button>
        );
      })}
    </div>
  );
}

interface InlineMetaRowProps {
  items: Array<React.ReactNode | null | undefined | false>;
  className?: string;
}

export function InlineMetaRow({ items, className = '' }: InlineMetaRowProps) {
  const visible = items.filter((item) => item !== null && item !== undefined && item !== false && item !== '');
  if (visible.length === 0) return null;
  return (
    <div className={`flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground tabular-nums ${className}`}>
      {visible.map((item, idx) => (
        <React.Fragment key={idx}>
          {idx > 0 && <span aria-hidden="true" className="opacity-50">·</span>}
          <span>{item}</span>
        </React.Fragment>
      ))}
    </div>
  );
}

interface ModalShellProps {
  title: string;
  subtitle?: string;
  onClose: () => void;
  busy?: boolean;
  maxWidthClass?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}

export function ModalShell({
  title,
  subtitle,
  onClose,
  busy = false,
  maxWidthClass = 'max-w-lg',
  children,
  footer,
}: ModalShellProps) {
  const titleId = useId();

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !busy) {
        event.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [busy, onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-[2px]"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !busy) {
          onClose();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={`flex max-h-[90vh] w-full ${maxWidthClass} flex-col overflow-hidden rounded-xl border border-border bg-card text-foreground shadow-xl`}
      >
        <div className="flex items-start justify-between gap-4 border-b border-border px-6 py-4">
          <div className="min-w-0">
            <h2 id={titleId} className="font-serif text-xl font-semibold text-foreground">
              {title}
            </h2>
            {subtitle && (
              <p className="mt-0.5 text-sm text-muted-foreground">{subtitle}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            aria-label="Close dialog"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:opacity-40"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="overflow-y-auto px-6 py-5">{children}</div>

        {footer && (
          <div className="flex items-center justify-end gap-2.5 border-t border-border bg-muted/40 px-6 py-3.5">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}

export interface WorkspaceSelectOption {
  value: string;
  label: string;
}

const EMPTY_SELECT_VALUE = '__workspace_select_empty__';

interface WorkspaceSelectProps {
  value: string;
  onValueChange: (value: string) => void;
  options: readonly WorkspaceSelectOption[];
  ariaLabel: string;
  disabled?: boolean;
  name?: string;
  placeholder?: string;
  triggerClassName?: string;
  contentClassName?: string;
}

export function WorkspaceSelect({
  value,
  onValueChange,
  options,
  ariaLabel,
  disabled = false,
  name,
  placeholder,
  triggerClassName,
  contentClassName,
}: WorkspaceSelectProps) {
  const mappedValue = value === '' ? EMPTY_SELECT_VALUE : value;

  return (
    <>
      {name && <input type="hidden" name={name} value={value} />}
      <SelectPrimitive.Root
        value={mappedValue}
        onValueChange={(next) => onValueChange(next === EMPTY_SELECT_VALUE ? '' : next)}
        disabled={disabled}
      >
        <SelectPrimitive.Trigger
          aria-label={ariaLabel}
          className={cn(
            'inline-flex items-center justify-between gap-2 whitespace-nowrap rounded-lg border border-border bg-card px-3 text-sm font-medium text-foreground transition-colors hover:bg-muted/60 focus-visible:outline-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-50',
            triggerClassName,
          )}
        >
          <span className="min-w-0 truncate">
            <SelectPrimitive.Value placeholder={placeholder} />
          </span>
          <SelectPrimitive.Icon asChild>
            <ChevronDown className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
          </SelectPrimitive.Icon>
        </SelectPrimitive.Trigger>
        <SelectPrimitive.Portal>
          <SelectPrimitive.Content
            position="popper"
            sideOffset={4}
            className={cn(
              'z-50 max-h-72 min-w-[var(--radix-select-trigger-width)] overflow-hidden rounded-lg border border-border bg-popover p-1 text-popover-foreground shadow-lg',
              contentClassName,
            )}
          >
            <SelectPrimitive.Viewport className="p-0.5">
              {options.map((option) => {
                const itemValue = option.value === '' ? EMPTY_SELECT_VALUE : option.value;
                return (
                  <SelectPrimitive.Item
                    key={itemValue}
                    value={itemValue}
                    className="relative flex w-full cursor-default select-none items-center rounded-md py-1.5 pl-2.5 pr-8 text-xs font-medium outline-none data-[disabled]:pointer-events-none data-[disabled]:opacity-50 data-[highlighted]:bg-accent data-[highlighted]:text-accent-foreground"
                  >
                    <SelectPrimitive.ItemText>{option.label}</SelectPrimitive.ItemText>
                    <span className="absolute right-2 flex size-3.5 items-center justify-center">
                      <SelectPrimitive.ItemIndicator>
                        <Check className="size-3.5 text-primary" aria-hidden="true" />
                      </SelectPrimitive.ItemIndicator>
                    </span>
                  </SelectPrimitive.Item>
                );
              })}
            </SelectPrimitive.Viewport>
          </SelectPrimitive.Content>
        </SelectPrimitive.Portal>
      </SelectPrimitive.Root>
    </>
  );
}
