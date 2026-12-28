import { useEffect, useSyncExternalStore } from 'react';
import { toast } from 'sonner';
import { useAuth } from './AuthContext';
import { readKV, writeKV } from '../utils/api';

type Updater<T> = T | ((previous: T) => T);
type Snapshot<T> = { value: T; status: 'loading' | 'ready' | 'error' };

function makeRecord<T>(key: string | null, initial: T) {
  let snapshot: Snapshot<T> = { value: initial, status: key ? 'loading' : 'ready' };
  let load: Promise<void> | undefined;
  let writes = Promise.resolve();
  const collaborative = !!key && /:(paper|tasks|comments):\d+$/.test(key);
  const listeners = new Set<() => void>();
  const publish = (next: Snapshot<T>) => {
    snapshot = next;
    listeners.forEach(listener => listener());
  };
  const hydrate = () => {
    if (!key || snapshot.status === 'ready') return Promise.resolve();
    if (!load) {
      publish({ ...snapshot, status: 'loading' });
      load = readKV<T>(key).then(value => {
        publish({ value: value ?? initial, status: 'ready' });
      }).catch(error => {
        publish({ ...snapshot, status: 'error' });
        throw error;
      }).finally(() => { load = undefined; });
    }
    return load;
  };
  return {
    hydrate,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
    getSnapshot: () => snapshot,
    save(updater: Updater<T>) {
      const operation = writes.then(async () => {
        if (!key) throw new Error('No workspace is selected.');
        await hydrate();
        const expected = collaborative ? await readKV<T>(key) : undefined;
        const previous = collaborative ? expected ?? initial : snapshot.value;
        const value = typeof updater === 'function' ? (updater as (previous: T) => T)(previous) : updater;
        const saved = await writeKV(key, value, expected);
        publish({ value: saved, status: 'ready' });
      });
      // Keep the queue usable after a failed write; callers can still await the rejection.
      writes = operation.catch(() => { toast.error('Changes could not be saved. Please try again.'); });
      return operation;
    },
  };
}

const records = new Map<string, ReturnType<typeof makeRecord<unknown>>>();

export function useWorkspaceRecord<T>(suffix: string | null, initial: T) {
  const { user } = useAuth();
  const key = user && suffix ? `${user.id}:${suffix}` : null;
  const cacheKey = key ?? `disabled:${suffix}`;
  let record = records.get(cacheKey) as ReturnType<typeof makeRecord<T>> | undefined;
  if (!record) {
    record = makeRecord(key, initial);
    records.set(cacheKey, record as ReturnType<typeof makeRecord<unknown>>);
  }
  const { subscribe, getSnapshot, hydrate, save } = record;
  const snapshot = useSyncExternalStore(subscribe, getSnapshot);
  useEffect(() => {
    void hydrate().catch(() => { toast.error('Workspace data could not be loaded.'); });
  }, [hydrate]);
  return [snapshot.value, save, snapshot.status, hydrate] as const;
}
