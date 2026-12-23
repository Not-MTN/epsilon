/**
 * Pure merge for cloud study sync. No I/O, so it is unit-tested in scripts/test-core.mjs.
 *  - Set-union by stable id for append-only records (reviews, sessions, lab completions, lesson steps).
 *    When both sides have the same id, the record with the newer timestamp wins (LWW per record).
 *  - Last-writer-wins for singleton state (profile, preferences) by `updatedAt`.
 */

export type SyncReview = {id: string; cardId: string; reviewedAt: number; [k: string]: unknown};
export type SyncSession = {id: string; timestamp: number; [k: string]: unknown};
export type SyncLabDone = {expId: string; completedAt: number; count: number};
export type SyncStep = {at: number; done: boolean};

export type SyncProfile = {name: string; track: string; grade: number; skin?: string; night?: boolean; updatedAt: number};

export type SyncSnapshot = {
  version: 1;
  updatedAt: number;
  profile: SyncProfile | null;
  prefs: Record<string, unknown>;
  prefsUpdatedAt: number;
  lessonSteps: Record<string, SyncStep>;
  reviews: SyncReview[];
  sessions: SyncSession[];
  labCompletions: SyncLabDone[];
};

export const EMPTY_SNAPSHOT: SyncSnapshot = {
  version: 1,
  updatedAt: 0,
  profile: null,
  prefs: {},
  prefsUpdatedAt: 0,
  lessonSteps: {},
  reviews: [],
  sessions: [],
  labCompletions: [],
};

/** Union by id; on collision keep the record with the larger stamp (ties keep `a`). */
export function unionById<T extends {id: string}>(a: T[], b: T[], stamp: (r: T) => number): T[] {
  const map = new Map<string, T>();
  for (const r of a) map.set(r.id, r);
  for (const r of b) {
    const cur = map.get(r.id);
    if (!cur || stamp(r) > stamp(cur)) map.set(r.id, r);
  }
  return [...map.values()].sort((x, y) => stamp(x) - stamp(y) || (x.id < y.id ? -1 : 1));
}

export function mergeLessonSteps(a: Record<string, SyncStep>, b: Record<string, SyncStep>): Record<string, SyncStep> {
  const out: Record<string, SyncStep> = {...a};
  for (const [k, v] of Object.entries(b)) {
    const cur = out[k];
    // A completion never gets un-done by a stale copy: done=true wins, then the newer time.
    if (!cur) out[k] = v;
    else if (v.done && !cur.done) out[k] = v;
    else if (v.done === cur.done && v.at > cur.at) out[k] = v;
  }
  return out;
}

export function mergeLabCompletions(a: SyncLabDone[], b: SyncLabDone[]): SyncLabDone[] {
  const map = new Map<string, SyncLabDone>();
  for (const r of [...a, ...b]) {
    const cur = map.get(r.expId);
    if (!cur) map.set(r.expId, {...r});
    else map.set(r.expId, {expId: r.expId, completedAt: Math.min(cur.completedAt, r.completedAt), count: Math.max(cur.count, r.count)});
  }
  return [...map.values()].sort((x, y) => (x.expId < y.expId ? -1 : 1));
}

export function mergeSnapshots(local: SyncSnapshot, remote: SyncSnapshot): SyncSnapshot {
  const profile =
    !local.profile ? remote.profile
    : !remote.profile ? local.profile
    : remote.profile.updatedAt > local.profile.updatedAt ? remote.profile
    : local.profile;
  const prefsNewer = remote.prefsUpdatedAt > local.prefsUpdatedAt;
  return {
    version: 1,
    updatedAt: Math.max(local.updatedAt, remote.updatedAt, Date.now()),
    profile,
    prefs: prefsNewer ? {...local.prefs, ...remote.prefs} : {...remote.prefs, ...local.prefs},
    prefsUpdatedAt: Math.max(local.prefsUpdatedAt, remote.prefsUpdatedAt),
    lessonSteps: mergeLessonSteps(local.lessonSteps, remote.lessonSteps),
    reviews: unionById(local.reviews, remote.reviews, r => r.reviewedAt),
    sessions: unionById(local.sessions, remote.sessions, r => r.timestamp),
    labCompletions: mergeLabCompletions(local.labCompletions, remote.labCompletions),
  };
}

/** Coerces untrusted JSON (from the client or the database) into a safe snapshot. Returns null if unusable. */
export function parseSnapshot(raw: unknown): SyncSnapshot | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, any>;
  const arr = (v: unknown) => (Array.isArray(v) ? v : []);
  const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : 0);
  const reviews = arr(r.reviews).filter(x => x && typeof x.id === 'string' && typeof x.cardId === 'string').map(x => ({...x, reviewedAt: num(x.reviewedAt)}));
  const sessions = arr(r.sessions).filter(x => x && typeof x.id === 'string').map(x => ({...x, timestamp: num(x.timestamp)}));
  const labCompletions = arr(r.labCompletions).filter(x => x && typeof x.expId === 'string').map(x => ({expId: String(x.expId), completedAt: num(x.completedAt), count: num(x.count)}));
  const lessonSteps: Record<string, SyncStep> = {};
  if (r.lessonSteps && typeof r.lessonSteps === 'object') {
    for (const [k, v] of Object.entries(r.lessonSteps as Record<string, any>)) {
      if (v && typeof v === 'object') lessonSteps[k] = {done: !!v.done, at: num(v.at)};
    }
  }
  const p = r.profile && typeof r.profile === 'object' ? r.profile : null;
  return {
    version: 1,
    updatedAt: num(r.updatedAt),
    profile: p ? {name: String(p.name ?? '').slice(0, 80), track: String(p.track ?? ''), grade: Number(p.grade) || 10, skin: p.skin, night: !!p.night, updatedAt: num(p.updatedAt)} : null,
    prefs: r.prefs && typeof r.prefs === 'object' && !Array.isArray(r.prefs) ? r.prefs : {},
    prefsUpdatedAt: num(r.prefsUpdatedAt),
    lessonSteps,
    reviews,
    sessions,
    labCompletions,
  };
}
