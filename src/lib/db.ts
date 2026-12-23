'use client';
import Dexie, {type Table} from 'dexie';
import type {Skin} from './skin';
import type {Track} from '@/data/curriculum-graph';
import {notify} from '@/components/ToastHost';

export type ProfileRow = {
  id?: number;
  name: string;
  track: Track;
  grade: 10 | 11 | 12;
  night: boolean;
  links: boolean;
  active: string;
  skin?: Skin;
  lastVisitedChapterId?: string;
  lastVisitedRoute?: string;
};

export type TelemetrySessionRow = {
  id?: number;
  chapterId: string;
  subject: string;
  timestamp: number;
  readingSec: number;
  setupSec: number;
  calcSec: number;
  totalSec: number;
  outcome: 'درجریان' | 'درست' | 'نادرست';
};

export type ReviewRow = {
  id?: number;
  cardId: string;
  due: number;
  rating?: string;
  state?: number;
  stability?: number;
  difficulty?: number;
  fsrsCard?: unknown;
  reviewedAt?: number;
};

/** One row per experiment whose mission was completed. Written by the shared mission-done component. */
export type LabCompletionRow = {expId: string; completedAt: number; count: number};

class EpsilonDB extends Dexie {
  profiles!: Table<ProfileRow, number>;
  telemetry!: Table<Record<string, unknown>, number>;
  reviews!: Table<ReviewRow, number>;
  telemetrySessions!: Table<TelemetrySessionRow, number>;
  labCompletions!: Table<LabCompletionRow, string>;
  constructor() {
    super('epsilon-local');
    this.version(2).stores({profiles: '++id', telemetry: '++id,chapter,subject,created', reviews: '++id,cardId,due'});
    this.version(3).stores({
      profiles: '++id',
      telemetry: '++id,chapter,subject,created',
      reviews: '++id,cardId,due',
      telemetrySessions: '++id,chapterId,subject,timestamp,outcome',
    });
    this.version(4).stores({labCompletions: 'expId,completedAt'});
  }
}

export const db = new EpsilonDB();

export async function saveProfileRecord(patch: Partial<ProfileRow>) {
  try {
    await db.transaction('rw', db.profiles, async () => {
      const current = await db.profiles.toCollection().first();
      if (current?.id) await db.profiles.update(current.id, patch);
      else await db.profiles.add({name: 'دانش‌آموز', track: 'math', grade: 10, night: false, links: true, active: '', ...patch});
    });
  } catch {
    notify('ذخیره‌سازی محلی در دسترس نیست؛ داده‌ها را پشتیبان‌گیری کنید.');
  }
}
