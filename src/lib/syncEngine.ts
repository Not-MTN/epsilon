'use client';
import {db} from './db';
import {mergeSnapshots, parseSnapshot, type SyncSnapshot} from './sync';
import {api} from './cloudApi';


export type SyncState = 'checking' | 'unconfigured' | 'signed-out' | 'signed-in' | 'offline' | 'syncing' | 'synced' | 'error';
export type CloudUser = {id: string; email: string; name: string; grade: number; track: string; skin: string; theme: string; emailVerified: boolean};

export const LABELS: Record<SyncState, string> = {
  checking: 'بررسی حساب…',
  unconfigured: 'ذخیره‌سازی محلی فعال • همگام‌سازی ابری آماده پیکربندی',
  'signed-out': 'ذخیره محلی • ورود برای همگام‌سازی',
  'signed-in': 'ذخیره محلی • همگام‌سازی آماده',
  offline: 'آفلاین • ذخیره در دستگاه',
  syncing: 'در حال همگام‌سازی...',
  synced: 'همگام‌سازی شده ✓',
  error: 'همگام‌سازی ناموفق • تلاش دوباره',
};

type Store = {state: SyncState; user: CloudUser | null; lastSyncedAt: number | null};
let store: Store = {state: 'checking', user: null, lastSyncedAt: null};
const listeners = new Set<() => void>();
const emit = () => listeners.forEach(l => l());

export function subscribeSync(fn: () => void) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
export const getSyncStore = (): Store => store;
function set(patch: Partial<Store>) {
  store = {...store, ...patch};
  emit();
}

const META_KEY = 'epsilon-sync-meta';
type Meta = Record<string, {h: string; at: number}>;
const readMeta = (): Meta => {
  try {
    return JSON.parse(localStorage.getItem(META_KEY) || '{}');
  } catch {
    return {};
  }
};
const writeMeta = (m: Meta) => localStorage.setItem(META_KEY, JSON.stringify(m));
/** Small FNV-1a hash used to detect local edits to profile/preferences without touching the Dexie schema. */
function fnv(s: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193);
  return (h >>> 0).toString(16);
}
function stampFor(meta: Meta, key: string, value: string): number {
  const h = fnv(value);
  if (!meta[key] || meta[key].h !== h) meta[key] = {h, at: Date.now()};
  return meta[key].at;
}

const PREF_KEYS: Record<string, string> = {theme: 'epsilon-theme', skin: 'epsilon_skin', mapPrefs: 'epsilon-map-prefs'};

export async function buildSnapshot(): Promise<SyncSnapshot> {
  const meta = readMeta();
  const [profiles, reviews, sessions, labs] = await Promise.all([db.profiles.toArray(), db.reviews.toArray(), db.telemetrySessions.toArray(), db.labCompletions.toArray()]);
  const p = profiles[0];
  const profile = p ? {name: p.name, track: p.track, grade: p.grade, skin: p.skin, night: p.night, updatedAt: stampFor(meta, 'profile', JSON.stringify([p.name, p.track, p.grade, p.skin, p.night]))} : null;
  const prefs: Record<string, unknown> = {};
  for (const [k, storageKey] of Object.entries(PREF_KEYS)) {
    const v = localStorage.getItem(storageKey);
    if (v !== null) prefs[k] = v;
  }
  const prefsUpdatedAt = stampFor(meta, 'prefs', JSON.stringify(prefs));
  writeMeta(meta);
  return {
    version: 1,
    updatedAt: Date.now(),
    profile,
    prefs,
    prefsUpdatedAt,
    lessonSteps: {},
    reviews: reviews
      .filter(r => typeof r.reviewedAt === 'number')
      .map(r => ({id: `${r.cardId}:${r.reviewedAt}`, cardId: r.cardId, reviewedAt: r.reviewedAt as number, due: r.due, rating: r.rating, state: r.state, stability: r.stability, difficulty: r.difficulty})),
    sessions: sessions.map(s => ({id: `${s.chapterId}:${s.timestamp}`, timestamp: s.timestamp, chapterId: s.chapterId, subject: s.subject, readingSec: s.readingSec, setupSec: s.setupSec, calcSec: s.calcSec, totalSec: s.totalSec, outcome: s.outcome})),
    labCompletions: labs.map(l => ({expId: l.expId, completedAt: l.completedAt, count: l.count})),
  };
}

let applying = false;

/** Writes a merged snapshot back into Dexie and localStorage. Existing rows are never overwritten by key collision. */
export async function applySnapshot(snap: SyncSnapshot): Promise<void> {
  applying = true;
  try {
    await db.transaction('rw', [db.profiles, db.reviews, db.telemetrySessions, db.labCompletions], async () => {
      if (snap.profile) {
        const existing = await db.profiles.toArray();
        const row = {name: snap.profile.name, track: snap.profile.track as any, grade: snap.profile.grade as 10 | 11 | 12, night: !!snap.profile.night, skin: snap.profile.skin as any, links: existing[0]?.links ?? false, active: existing[0]?.active ?? 'home'};
        if (existing[0]?.id !== undefined) await db.profiles.update(existing[0].id, row);
        else await db.profiles.add(row as any);
      }
      const reviewKeys = new Set((await db.reviews.toArray()).filter(r => typeof r.reviewedAt === 'number').map(r => `${r.cardId}:${r.reviewedAt}`));
      const newReviews = snap.reviews.filter(r => !reviewKeys.has(r.id)).map(r => ({cardId: r.cardId, due: Number(r.due) || r.reviewedAt, rating: r.rating as string | undefined, state: r.state as number | undefined, stability: r.stability as number | undefined, difficulty: r.difficulty as number | undefined, reviewedAt: r.reviewedAt}));
      if (newReviews.length) await db.reviews.bulkAdd(newReviews as any);
      const sessionKeys = new Set((await db.telemetrySessions.toArray()).map(s => `${s.chapterId}:${s.timestamp}`));
      const newSessions = snap.sessions.filter(s => !sessionKeys.has(s.id)).map(({id: _id, ...rest}) => rest);
      if (newSessions.length) await db.telemetrySessions.bulkAdd(newSessions as any);
      if (snap.labCompletions.length) await db.labCompletions.bulkPut(snap.labCompletions);
    });
    for (const [k, storageKey] of Object.entries(PREF_KEYS)) {
      const v = snap.prefs[k];
      if (typeof v === 'string') localStorage.setItem(storageKey, v);
    }
    const meta = readMeta();
    if (snap.profile) meta.profile = {h: fnv(JSON.stringify([snap.profile.name, snap.profile.track, snap.profile.grade, snap.profile.skin, snap.profile.night])), at: snap.profile.updatedAt};
    meta.prefs = {h: fnv(JSON.stringify(Object.fromEntries(Object.entries(snap.prefs)))), at: snap.prefsUpdatedAt};
    writeMeta(meta);
  } finally {
    applying = false;
  }
}

let timer: ReturnType<typeof setTimeout> | null = null;
/** Debounced push: called after completions. Coalesces bursts into one request 3 s after the last change. */
export function scheduleSync(delayMs = 3000) {
  if (store.state === 'unconfigured' || store.state === 'signed-out' || applying) return;
  if (timer) clearTimeout(timer);
  timer = setTimeout(() => {
    timer = null;
    void syncNow();
  }, delayMs);
}

let inflight: Promise<boolean> | null = null;
export function syncNow(): Promise<boolean> {
  if (inflight) return inflight;
  inflight = (async () => {
    if (store.state === 'unconfigured' || store.state === 'signed-out' || store.state === 'checking') return false;
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      set({state: 'offline'});
      return false;
    }
    set({state: 'syncing'});
    try {
      const local = await buildSnapshot();
      const res = await api<{snapshot?: unknown}>('/api/sync', {body: {snapshot: local}});
      if (res.status === 401) {
        set({state: 'signed-out', user: null});
        return false;
      }
      const remote = res.status === 200 ? parseSnapshot(res.body.snapshot) : null;
      if (!remote) {
        set({state: res.networkError ? 'offline' : 'error'});
        return false;
      }
      await applySnapshot(mergeSnapshots(local, remote));
      set({state: 'synced', lastSyncedAt: Date.now()});
      return true;
    } catch {
      set({state: 'error'});
      return false;
    } finally {
      inflight = null;
    }
  })();
  return inflight;
}

/** Reads the cloud session. A 503 means no database is configured, so the app stays in local-only mode. */
export async function refreshSession(): Promise<CloudUser | null> {
  const res = await api<{user?: CloudUser | null}>('/api/auth/me');
  if (res.status === 200 && res.body.user) {
    set({state: 'signed-in', user: res.body.user});
    return res.body.user;
  }
  if (res.status === 401) {
    set({state: 'signed-out', user: null});
    return null;
  }
  set({state: res.networkError ? 'offline' : 'unconfigured', user: null});
  return null;
}

export function onSignedInFlow(user: CloudUser) {
  set({state: 'signed-in', user});
  void syncNow();
}

export function markSignedOut() {
  set({state: 'signed-out', user: null});
}

export function setUser(user: CloudUser) {
  set({user});
}

let hooked = false;
/** Wires Dexie writes and connectivity changes to the sync engine. Safe to call more than once. */
export function startSyncEngine() {
  if (hooked || typeof window === 'undefined') return;
  hooked = true;
  const onWrite = () => {
    if (!applying) scheduleSync();
  };
  db.reviews.hook('creating', onWrite);
  db.telemetrySessions.hook('creating', onWrite);
  db.labCompletions.hook('creating', onWrite);
  db.labCompletions.hook('updating', onWrite);
  window.addEventListener('online', () => {
    if (store.state === 'offline' || store.state === 'error') {
      void refreshSession().then(u => u && syncNow());
    }
  });
  window.addEventListener('offline', () => set({state: store.user ? 'offline' : store.state}));
  void refreshSession();
}


