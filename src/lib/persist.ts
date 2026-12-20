import { get, set, del, createStore } from 'idb-keyval';
import type { AppData } from './types';
import { emptyData } from './types';

const DATA_KEY = 'bloom-data';
const LS_KEY = 'bloom-data';

let dataStore: ReturnType<typeof createStore> | null = null;
let photoStore: ReturnType<typeof createStore> | null = null;

function stores() {
  if (!dataStore) {
    try {
      dataStore = createStore('bloom-db', 'data');
      photoStore = createStore('bloom-photos', 'photos');
    } catch {
      dataStore = null;
      photoStore = null;
    }
  }
  return { dataStore, photoStore };
}

export type StorageMode = 'indexeddb' | 'localstorage' | 'memory';
let mode: StorageMode = 'memory';
export const storageMode = () => mode;

function merge(saved: Partial<AppData> | null | undefined): AppData {
  const base = emptyData();
  if (!saved || typeof saved !== 'object') return base;
  return {
    ...base,
    ...saved,
    habits: (saved.habits || []).map((h) => ({ ...h, status: h.status || 'active' })),
    google: { ...base.google, ...(saved.google || {}) },
    settings: {
      ...base.settings,
      ...(saved.settings || {}),
      enabled: { ...base.settings.enabled, ...(saved.settings?.enabled || {}) },
      waterReminder: { ...base.settings.waterReminder, ...(saved.settings?.waterReminder || {}) },
    },
  };
}

export interface BackupSummary {
  drinks: number;
  meals: number;
  workouts: number;
  habits: number;
}

/** Parse a backup file's text. Returns normalized data plus counts, or an error message. */
export function parseBackup(text: string): { data: AppData; summary: BackupSummary } | { error: string } {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { error: 'That file is not a Daily Bloom backup. Choose the .json file you downloaded from Settings.' };
  }
  const o = raw as Partial<AppData> | null;
  const arraysOk = (['water', 'meals', 'sessions', 'habits', 'habitLogs', 'plans'] as const).every(
    (k) => o?.[k] === undefined || Array.isArray(o[k]),
  );
  if (!o || typeof o !== 'object' || typeof o.settings !== 'object' || !arraysOk) {
    return { error: 'That file is not a Daily Bloom backup. Choose the .json file you downloaded from Settings.' };
  }
  const data = merge(o);
  data.settings.setupDone = true;
  return {
    data,
    summary: { drinks: data.water.length, meals: data.meals.length, workouts: data.sessions.length, habits: data.habits.length },
  };
}

export async function loadData(): Promise<AppData> {
  const { dataStore } = stores();
  if (dataStore) {
    try {
      const saved = await get<AppData>(DATA_KEY, dataStore);
      mode = 'indexeddb';
      if (saved) return merge(saved);
      // migrate from localStorage if present
      try {
        const raw = localStorage.getItem(LS_KEY);
        if (raw) return merge(JSON.parse(raw));
      } catch {
        /* ignore */
      }
      return merge(null);
    } catch {
      /* fall through */
    }
  }
  try {
    const raw = localStorage.getItem(LS_KEY);
    mode = 'localstorage';
    return merge(raw ? JSON.parse(raw) : null);
  } catch {
    mode = 'memory';
    return merge(null);
  }
}

export async function saveData(data: AppData): Promise<void> {
  const { dataStore } = stores();
  if (dataStore && mode === 'indexeddb') {
    try {
      await set(DATA_KEY, data, dataStore);
      return;
    } catch {
      /* fall through */
    }
  }
  try {
    localStorage.setItem(LS_KEY, JSON.stringify(data));
    if (mode !== 'indexeddb') mode = 'localstorage';
  } catch {
    mode = 'memory';
  }
}

export async function clearAll(): Promise<void> {
  const { dataStore, photoStore } = stores();
  try {
    if (dataStore) await del(DATA_KEY, dataStore);
  } catch {
    /* ignore */
  }
  try {
    if (photoStore) {
      const { clear } = await import('idb-keyval');
      await clear(photoStore);
    }
  } catch {
    /* ignore */
  }
  try {
    localStorage.removeItem(LS_KEY);
  } catch {
    /* ignore */
  }
  memoryPhotos.clear();
}

// ---------- photos ----------
const memoryPhotos = new Map<string, Blob>();

export async function savePhoto(id: string, blob: Blob): Promise<void> {
  const { photoStore } = stores();
  if (photoStore) {
    try {
      await set(id, blob, photoStore);
      return;
    } catch {
      /* fall through */
    }
  }
  memoryPhotos.set(id, blob);
}

export async function loadPhoto(id: string): Promise<Blob | undefined> {
  const { photoStore } = stores();
  if (photoStore) {
    try {
      const b = await get<Blob>(id, photoStore);
      if (b) return b;
    } catch {
      /* fall through */
    }
  }
  return memoryPhotos.get(id);
}

export async function deletePhoto(id: string): Promise<void> {
  const { photoStore } = stores();
  if (photoStore) {
    try {
      await del(id, photoStore);
    } catch {
      /* ignore */
    }
  }
  memoryPhotos.delete(id);
}

/** Resize an image file to a small JPEG so the journal stays light. */
export function shrinkImage(file: File, maxSide = 1024): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
      const w = Math.round(img.width * scale);
      const h = Math.round(img.height * scale);
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        URL.revokeObjectURL(url);
        resolve(file);
        return;
      }
      ctx.drawImage(img, 0, 0, w, h);
      canvas.toBlob(
        (blob) => {
          URL.revokeObjectURL(url);
          resolve(blob || file);
        },
        'image/jpeg',
        0.82,
      );
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Could not read that image'));
    };
    img.src = url;
  });
}
