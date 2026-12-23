'use client';
import {useEffect, useState} from 'react';
import {db} from './db';

export type ProgressSnapshot = {
  /** number of distinct chapters with a recorded study session */
  studiedChapters: string[];
  /** sessions stored in telemetrySessions */
  totalSessions: number;
  /** sessions recorded today */
  todaySessions: number;
  /** memory reviews recorded today */
  todayReviews: number;
  /** consecutive days with at least one recorded session, ending today or yesterday */
  streak: number;
  /** due review cards (3 vault cards per category = 9 total) */
  dueReviews: number;
  /** review cards already scheduled */
  totalReviews: number;
  /** 0..1 share of currently-due cards that were already reviewed once */
  reviewedShare: number;
};

const VAULT_CATEGORIES = 3;
const VAULT_CARDS_PER_CATEGORY = 3;
const TOTAL_VAULT_CARDS = VAULT_CATEGORIES * VAULT_CARDS_PER_CATEGORY;

const dayKey = (ts: number) => {
  const d = new Date(ts);
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
};

export function emptyProgress(): ProgressSnapshot {
  return {studiedChapters: [], totalSessions: 0, todaySessions: 0, todayReviews: 0, streak: 0, dueReviews: TOTAL_VAULT_CARDS, totalReviews: 0, reviewedShare: 0};
}

export function mergeProgress(rows: {sessions: any[]; reviews: any[]}): ProgressSnapshot {
  const sessions = rows.sessions || [];
  const reviews = rows.reviews || [];
  const now = Date.now();
  const today = dayKey(now);
  const days = new Set(sessions.map(s => dayKey(Number(s.timestamp) || 0)));
  let streak = 0;
  const cursor = new Date();
  if (!days.has(dayKey(cursor.getTime()))) cursor.setDate(cursor.getDate() - 1);
  while (days.has(dayKey(cursor.getTime()))) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  const studied = new Set<string>();
  sessions.forEach(s => {
    if (s.chapterId && s.chapterId !== 'بدون فصل' && s.chapterId !== 'فصل فعال') studied.add(String(s.chapterId));
  });
  const todaySessions = sessions.filter(s => dayKey(Number(s.timestamp) || 0) === today).length;
  const todayReviews = reviews.filter(r => dayKey(Number(r.reviewedAt || 0) || 0) === today).length;
  // latest review per card id
  const latest = new Map<string, any>();
  reviews.forEach(r => {
    if (!r?.cardId) return;
    const prev = latest.get(r.cardId);
    if (!prev || Number(r.id || 0) > Number(prev.id || 0)) latest.set(r.cardId, r);
  });
  const cardIds = new Set<string>(latest.keys());
  // count the fixed vault cards that are due
  let due = 0;
  let seen = 0;
  // categories follow the same naming as the vault: vault:<category>:<i>
  const categoryNames = ['عبارات زیست', 'حفظیات شیمی', 'فرمول‌نامه بصری'];
  categoryNames.forEach(cat => {
    for (let i = 0; i < VAULT_CARDS_PER_CATEGORY; i++) {
      const row = latest.get(`vault:${cat}:${i}`);
      if (row) seen += 1;
      if (!row || Number(row.due) <= now) due += 1;
    }
  });
  // any extra cards outside the vault count toward due as well
  cardIds.forEach(id => {
    if (id.startsWith('vault:')) return;
    const row = latest.get(id);
    if (!row || Number(row.due) <= now) due += 1;
  });
  return {
    studiedChapters: [...studied],
    totalSessions: sessions.length,
    todaySessions,
    todayReviews,
    streak,
    dueReviews: due,
    totalReviews: seen,
    reviewedShare: seen ? Math.min(1, seen / TOTAL_VAULT_CARDS) : 0,
  };
}

/** Persist a completed lab mission (idempotent per experiment; `count` tallies repeat completions). */
export async function recordLabCompletion(expId: string): Promise<void> {
  try {
    const prev = await db.labCompletions.get(expId);
    await db.labCompletions.put({expId, completedAt: Date.now(), count: (prev?.count ?? 0) + 1});
  } catch {
    /* storage may be unavailable; progress simply stays unrecorded */
  }
}

/** Set of experiment ids with at least one recorded completion. Empty on first visit. */
export function useLabCompletions(): {completed: Set<string>; ready: boolean} {
  const [completed, setCompleted] = useState<Set<string>>(new Set());
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let live = true;
    db.labCompletions.toArray().then(rows => {
      if (!live) return;
      setCompleted(new Set(rows.map(r => r.expId)));
      setReady(true);
    }).catch(() => { if (live) setReady(true); });
    return () => { live = false; };
  }, []);
  return {completed, ready};
}

export function useProgress(): {progress: ProgressSnapshot; ready: boolean; refresh: () => void} {
  const [progress, setProgress] = useState<ProgressSnapshot>(emptyProgress);
  const [ready, setReady] = useState(false);
  const [tick, setTick] = useState(0);
  useEffect(() => {
    let live = true;
    Promise.all([
      db.table('telemetrySessions').toArray().catch(() => [] as any[]),
      db.table('reviews').toArray().catch(() => [] as any[]),
    ]).then(([sessions, reviews]) => {
      if (!live) return;
      setProgress(mergeProgress({sessions, reviews}));
      setReady(true);
    }).catch(() => { if (live) setReady(true); });
    return () => { live = false; };
  }, [tick]);
  return {progress, ready, refresh: () => setTick(t => t + 1)};
}
