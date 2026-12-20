import {
  Atom, FlaskConical, Sigma, Shapes, Network, Dna, Mountain,
  Waves, Magnet, BatteryCharging, Rocket, ChartLine, TrendingUp,
  Triangle, Circle, Layers, Shuffle, Dices, PieChart, Beaker, TestTube,
  FunctionSquare, Spline, Ruler, Microscope, Leaf, Wind, Droplets,
  Compass, Orbit, Gauge, Scale, TreePine, ChartSpline, Binary, Activity,
  GitBranch,
} from 'lucide-react';
import type {LucideIcon} from 'lucide-react';
import {chapters, type Track} from '@/data/curriculum-graph';

export type Chapter = (typeof chapters)[number];
export type Family = 'physics' | 'chemistry' | 'math' | 'geometry' | 'discrete' | 'biology' | 'geology';

export const FAMILY_META: Record<Family, {label: string; color: string; Icon: LucideIcon}> = {
  physics: {label: 'فیزیک', color: '#3B66F5', Icon: Atom},
  chemistry: {label: 'شیمی', color: '#0D9488', Icon: FlaskConical},
  math: {label: 'ریاضی', color: '#7C3AED', Icon: Sigma},
  geometry: {label: 'هندسه', color: '#D97706', Icon: Shapes},
  discrete: {label: 'گسسته', color: '#DB2777', Icon: Network},
  biology: {label: 'زیست', color: '#059669', Icon: Dna},
  geology: {label: 'زمین', color: '#B45309', Icon: Mountain},
};

/** Subject families shown for each track, in the order they appear on the map. */
export const FAMILY_ORDER: Record<Track, Family[]> = {
  math: ['physics', 'chemistry', 'math', 'geometry', 'discrete'],
  bio: ['biology', 'chemistry', 'physics', 'math', 'geology'],
};

export type FilterDef = {key: string; label: string; families: Family[] | null};
export const FILTERS: Record<Track, FilterDef[]> = {
  math: [
    {key: 'all', label: 'همه دروس', families: null},
    {key: 'physics', label: 'فیزیک', families: ['physics']},
    {key: 'chemistry', label: 'شیمی', families: ['chemistry']},
    {key: 'math', label: 'حسابان و ریاضی', families: ['math']},
    {key: 'geometry', label: 'هندسه', families: ['geometry']},
    {key: 'discrete', label: 'گسسته و آمار', families: ['discrete']},
  ],
  bio: [
    {key: 'all', label: 'همه دروس', families: null},
    {key: 'biology', label: 'زیست‌شناسی', families: ['biology']},
    {key: 'chemistry', label: 'شیمی', families: ['chemistry']},
    {key: 'physics', label: 'فیزیک', families: ['physics']},
    {key: 'math', label: 'ریاضی', families: ['math']},
    {key: 'geology', label: 'زمین‌شناسی', families: ['geology']},
  ],
};

export const GRADE_NAME: Record<number, string> = {10: 'دهم', 11: 'یازدهم', 12: 'دوازدهم'};
export const GRADE_ORDER: Array<12 | 11 | 10> = [12, 11, 10];

export function familyOf(c: {subject: string}): Family {
  const s = c.subject;
  if (s.startsWith('فیزیک')) return 'physics';
  if (s.startsWith('شیمی')) return 'chemistry';
  if (s.startsWith('زیست')) return 'biology';
  if (s.startsWith('زمین')) return 'geology';
  if (s.startsWith('هندسه')) return 'geometry';
  if (s.startsWith('گسسته')) return 'discrete';
  return 'math';
}

const ICON_RULES: Array<[RegExp, LucideIcon]> = [
  // physics
  [/اندازه‌گیری/, Gauge],
  [/انرژی/, Rocket],
  [/ویژگی‌های فیزیکی/, Scale],
  [/الکتریسیته/, BatteryCharging],
  [/جریان الکتریکی/, Activity],
  [/مغناطیس/, Magnet],
  [/حرکت بر خط/, ChartLine],
  [/دینامیک/, Layers],
  [/نوسان/, Waves],
  // chemistry
  [/کیهان/, Orbit],
  [/گازها/, Wind],
  [/آب، آهنگ/, Droplets],
  [/هدایای زمینی/, Beaker],
  [/غذای سالم/, Leaf],
  [/پوشاک/, Layers],
  [/مولکول‌ها/, Microscope],
  [/آسایش و رفاه/, FlaskConical],
  [/جلوه‌ای از هنر/, Compass],
  // mathematics
  [/مجموعه/, Shuffle],
  [/مثلثات/, Waves],
  [/توان‌های گویا|عبارت‌های جبری/, FunctionSquare],
  [/معادله و نامعادله/, Scale],
  [/^تابع$|^تابع\s/, ChartSpline],
  [/شمارش/, Dices],
  [/آمار/, PieChart],
  [/جبر و معادله/, FunctionSquare],
  [/حد و پیوستگی|^حد$|حدهای نامتناهی/, TrendingUp],
  [/مشتق/, Spline],
  [/نمایی و لگاریتمی/, TrendingUp],
  [/هندسه تحلیلی/, Ruler],
  [/احتمال/, Dices],
  // geometry
  [/ترسیم/, Compass],
  [/تالس/, Triangle],
  [/تشابه/, Shapes],
  [/تبدیل/, Layers],
  [/دایره/, Circle],
  [/روابط طولی/, Ruler],
  // discrete
  [/نظریه اعداد/, Binary],
  [/گراف/, GitBranch],
  [/ترکیبیات/, Dices],
  // biology
  [/دنیای زنده/, Leaf],
  [/گوارش/, Beaker],
  [/تبادلات گازی/, Wind],
  [/گردش مواد/, Activity],
  [/تنظیم اسمزی/, Droplets],
  [/از یاخته تا گیاه|جذب و انتقال/, TreePine],
  [/تنظیم عصبی/, Network],
  [/حواس/, Orbit],
  [/دستگاه حرکتی/, Ruler],
  [/تنظیم شیمیایی/, TestTube],
  [/ایمنی/, Scale],
  [/تقسیم یاخته/, Dna],
  [/تولیدمثل/, Leaf],
  [/پاسخ گیاهان/, TreePine],
  [/مولکول‌های اطلاعاتی/, Dna],
  [/جریان اطلاعات/, GitBranch],
  [/انتقال اطلاعات/, GitBranch],
  [/تغییر در اطلاعات/, Shuffle],
  [/از ماده به انرژی|از انرژی به ماده/, Activity],
  [/فناوری‌های نوین/, Microscope],
  [/رفتارهای جانوران/, Compass],
  // geology
  [/آفرینش کیهان/, Orbit],
  [/منابع معدنی/, Mountain],
  [/سرچشمه زندگی/, Droplets],
  [/سازه‌های مهندسی/, Ruler],
  [/زیست‌محیطی/, Leaf],
];

export function iconFor(c: {title: string; subject: string}): LucideIcon {
  for (const [re, Icon] of ICON_RULES) if (re.test(c.title)) return Icon;
  return FAMILY_META[familyOf(c)].Icon;
}

/** Split "فیزیک ۲" into the book family and its number, e.g. `فیزیک` + `۲`. */
export function bookNumber(subject: string): string {
  const m = subject.match(/\d+/);
  return m ? m[0] : '';
}

/** Chapters for a given track + grade + optional filter family. */
export function chaptersFor(track: Track, grade: 10 | 11 | 12, filter = 'all'): Chapter[] {
  const def = FILTERS[track].find(f => f.key === filter);
  const families = def?.families ?? null;
  return chapters.filter(c => c.track === track && c.grade === grade && (!families || families.includes(familyOf(c))));
}

/** Find the single combined-connection entry that references a chapter title, if any. */
export function combinedTagsFor(title: string, connections: ReadonlyArray<{from: string; to: string}>): string[] {
  return connections.filter(c => c.from === title || c.to === title).map(c => (c.from === title ? c.to : c.from));
}
