'use client';

import { useSyncExternalStore } from 'react';
import type { Crop, View } from '../components/Cropper';

/** A finished picture waiting in the cart. */
export interface CartItem {
  id: string;
  file: File;
  /** Object link to the file, for thumbnails. */
  url: string;
  natural: { w: number; h: number };
  /** How the photo was moved and scaled; the crop follows from it. Old carts have none. */
  view?: View;
  crop: Crop;
  orientation: 'PORTRAIT' | 'LANDSCAPE';
  led: boolean;
}

/** Pictures in one order; the API has the same limit. */
export const MAX_PICTURES = 10;

interface CartState {
  items: CartItem[];
  /** The side panel is shown. */
  open: boolean;
  /** The saved cart has been read from the browser. */
  loaded: boolean;
}

let state: CartState = { items: [], open: false, loaded: false };
const EMPTY: CartState = state;
const listeners = new Set<() => void>();
const set = (patch: Partial<CartState>) => {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
};

/**
 * The cart is kept in the browser's own database, photos included, so it is
 * still there after the page is reloaded. Nothing is sent anywhere until the
 * order is placed. If the database is not available the cart lives in memory.
 */
const DB = 'metalabilde';
const STORE = 'cart';
type Saved = Omit<CartItem, 'url'> & { at: number };

function db(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open(DB, 1);
    open.onupgradeneeded = () => open.result.createObjectStore(STORE, { keyPath: 'id' });
    open.onsuccess = () => resolve(open.result);
    open.onerror = () => reject(open.error);
  });
}
async function run<T>(mode: IDBTransactionMode, work: (s: IDBObjectStore) => IDBRequest<T>) {
  const base = await db();
  try {
    return await new Promise<T>((resolve, reject) => {
      const request = work(base.transaction(STORE, mode).objectStore(STORE));
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  } finally {
    base.close();
  }
}
const quiet = (work: Promise<unknown>) => void work.catch(() => undefined);

let loading = false;
function load() {
  if (loading || typeof indexedDB === 'undefined') return;
  loading = true;
  run<Saved[]>('readonly', (s) => s.getAll())
    .then((saved) => {
      const known = new Set(state.items.map((i) => i.id));
      const restored = saved
        .filter((i) => !known.has(i.id) && i.file instanceof Blob)
        .sort((a, b) => a.at - b.at)
        .map(({ at: _at, ...item }) => ({ ...item, url: URL.createObjectURL(item.file) }));
      set({ items: [...restored, ...state.items], loaded: true });
    })
    .catch(() => set({ loaded: true }));
}

export const cart = {
  add(item: Omit<CartItem, 'id'>) {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    set({ items: [...state.items, { ...item, id }] });
    const { url: _url, ...rest } = item;
    quiet(run('readwrite', (s) => s.put({ ...rest, id, at: Date.now() } satisfies Saved)));
  },
  /** Saves a picture that was changed after it went to the cart. */
  update(id: string, patch: Pick<CartItem, 'view' | 'crop' | 'orientation' | 'led'>) {
    const old = state.items.find((i) => i.id === id);
    if (!old) return;
    const item = { ...old, ...patch };
    set({ items: state.items.map((i) => (i.id === id ? item : i)) });
    quiet(
      run<Saved | undefined>('readonly', (s) => s.get(id)).then((saved) => {
        const { url: _url, ...rest } = item;
        return run('readwrite', (s) => s.put({ ...rest, at: saved?.at ?? Date.now() } satisfies Saved));
      }),
    );
  },
  remove(id: string) {
    const item = state.items.find((i) => i.id === id);
    if (!item) return;
    URL.revokeObjectURL(item.url);
    const items = state.items.filter((i) => i.id !== id);
    set({ items });
    quiet(run('readwrite', (s) => s.delete(id)));
  },
  clear() {
    state.items.forEach((i) => URL.revokeObjectURL(i.url));
    set({ items: [], open: false });
    // Resolves once the saved copy is gone, so a page change cannot cut it short.
    return run('readwrite', (s) => s.clear()).then(
      () => undefined,
      () => undefined,
    );
  },
  show(open: boolean) {
    set({ open });
  },
};

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  load();
  return () => void listeners.delete(listener);
};

export function useCart() {
  return useSyncExternalStore(
    subscribe,
    () => state,
    () => EMPTY,
  );
}
