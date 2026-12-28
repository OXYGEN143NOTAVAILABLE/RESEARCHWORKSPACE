import { createContext, useContext, useLayoutEffect, useState, type ReactNode } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { Settings, X } from 'lucide-react';
import { APPEARANCE_KEY } from '../utils/appearance';

const modes = [['system', 'System'], ['light', 'Light'], ['dark', 'Dark']] as const;
const palettes = [
  ['paper', 'Warm Paper', 'Ivory, charcoal, and ink blue', 'bg-[#eee8de] text-[#35485f]'],
  ['neutral', 'Neutral', 'Cool gray with slate accents', 'bg-[#e7ebf0] text-[#344353]'],
  ['contrast', 'High Contrast', 'Stronger text, borders, and focus rings', 'bg-black text-white'],
] as const;
type Appearance = { mode: typeof modes[number][0]; palette: typeof palettes[number][0] };
type AppearanceContextValue = {
  appearance: Appearance;
  setAppearance: React.Dispatch<React.SetStateAction<Appearance>>;
};

const AppearanceContext = createContext<AppearanceContextValue | null>(null);

function readAppearance(): Appearance {
  try {
    const value = JSON.parse(localStorage.getItem(APPEARANCE_KEY) ?? '{}');
    return {
      mode: modes.find(([id]) => id === value?.mode)?.[0] ?? 'system',
      palette: palettes.find(([id]) => id === value?.palette)?.[0] ?? 'paper',
    };
  } catch {
    return { mode: 'system', palette: 'paper' };
  }
}

function useAppearanceState(): AppearanceContextValue {
  const [appearance, setAppearance] = useState(readAppearance);
  useLayoutEffect(() => {
    const system = window.matchMedia('(prefers-color-scheme: dark)');
    const root = document.documentElement;
    const sync = () => root.classList.toggle('dark', appearance.mode === 'dark' || (appearance.mode === 'system' && system.matches));
    sync();
    root.dataset.workspacePalette = appearance.palette;
    try { localStorage.setItem(APPEARANCE_KEY, JSON.stringify(appearance)); } catch {}
    system.addEventListener('change', sync);
    return () => {
      system.removeEventListener('change', sync);
    };
  }, [appearance]);

  return { appearance, setAppearance };
}

export function AppearanceProvider({ children }: { children: ReactNode }) {
  const value = useAppearanceState();
  return <AppearanceContext.Provider value={value}>{children}</AppearanceContext.Provider>;
}

export function useAppearance(): AppearanceContextValue {
  const ctx = useContext(AppearanceContext);
  if (!ctx) throw new Error('useAppearance must be used within AppearanceProvider');
  return ctx;
}

export function AppearanceSettings({ appearance, setAppearance, placement = 'header' }: ReturnType<typeof useAppearance> & { placement?: 'header' | 'sidebar' }) {
  return (
    <Dialog.Root>
      <Dialog.Trigger asChild>
        <button type="button" className={`flex min-h-11 items-center rounded-lg px-3 text-sm focus-visible:outline-2 ${
          placement === 'sidebar' ? 'w-full gap-3 text-left hover:bg-sidebar-accent focus-visible:outline-sidebar-ring' : 'gap-2 font-medium hover:bg-accent focus-visible:outline-ring'
        }`}>
          <Settings className="size-4 shrink-0" aria-hidden="true" /> Appearance
        </button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/50" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-50 max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-2xl border border-border bg-card p-5 text-foreground shadow-xl sm:p-6">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-sm font-medium text-muted-foreground">Workspace settings</p>
              <Dialog.Title className="mt-1 font-serif text-3xl">Appearance</Dialog.Title>
            </div>
            <Dialog.Close asChild><button type="button" aria-label="Close settings" className="grid size-11 shrink-0 place-items-center rounded-lg hover:bg-muted"><X className="size-5" /></button></Dialog.Close>
          </div>
          <Dialog.Description className="mt-3 text-sm text-muted-foreground">Changes apply immediately and are saved in this browser.</Dialog.Description>
          <fieldset className="mt-6">
            <legend className="mb-2 text-sm font-semibold">Display mode</legend>
            <div className="flex flex-wrap gap-2">
              {modes.map(([id, label]) => (
                <label key={id} className="flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border border-border px-3 text-sm has-checked:border-ring has-checked:bg-accent">
                  <input type="radio" name="appearance-mode" className="accent-primary" checked={appearance.mode === id} onChange={() => setAppearance(value => ({ ...value, mode: id }))} />{label}
                </label>
              ))}
            </div>
          </fieldset>
          <fieldset className="mt-6 space-y-2">
            <legend className="mb-2 text-sm font-semibold">Color scheme</legend>
            {palettes.map(([id, label, description, swatch]) => (
              <label key={id} className="flex min-h-14 cursor-pointer items-center gap-3 rounded-lg border border-border p-2.5 text-sm has-checked:border-ring has-checked:bg-accent">
                <input type="radio" name="appearance-palette" className="accent-primary" checked={appearance.palette === id} onChange={() => setAppearance(value => ({ ...value, palette: id }))} />
                <span className={`grid size-9 shrink-0 place-items-center rounded-md border border-current font-serif ${swatch}`} aria-hidden="true">Aa</span>
                <span><span className="block font-semibold">{label}</span><span className="block text-muted-foreground">{description}</span></span>
              </label>
            ))}
          </fieldset>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
