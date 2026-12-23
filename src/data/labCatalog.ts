/**
 * Typed lab taxonomy for the 4-level Lab Explorer:
 * subject → topic → experiment → focused workspace.
 */

export type EngineType = 'practical' | 'discovery' | 'graphing';
export type LabKey = 'circuit' | 'titration' | 'incline' | 'graph' | 'calculus';
export type SchematicKind = LabKey;

export type Experiment = {
  id: string;
  title: string;
  grade: 10 | 11 | 12;
  engine: EngineType;
  lab: LabKey;
  /** one-line Persian explanation of what the student discovers */
  discover: string;
  minutes: number;
  schematic: SchematicKind;
};

export type Topic = {
  id: string;
  title: string;
  /** ready topics list their experiments; 'soon' topics are shown disabled */
  status: 'ready' | 'soon';
  experiments: Experiment[];
};

export type Subject = {
  id: string;
  title: string;
  short: string;
  track: 'math' | 'bio' | 'both';
  topics: Topic[];
};

export const ENGINE_META: Record<EngineType, {label: string; sub: string; tone: string}> = {
  practical: {label: 'آزمایشگاه عملی', sub: 'Hands-On Sandbox', tone: 'emerald'},
  discovery: {label: 'چالش کشف', sub: 'Guided Discovery', tone: 'amber'},
  graphing: {label: 'کارگاه نمودار', sub: 'Pro Graphing & Trials', tone: 'blue'},
};

const EXP = {
  circuit: {id: 'circuit-ohm', title: 'مدار الکتریکی و قانون اهم', grade: 11 as const, engine: 'practical' as const, lab: 'circuit' as const, discover: 'با تغییر ولتاژ و مقاومت ببین جریان چگونه تغییر می‌کند و چرا لامپ روشن‌تر می‌شود.', minutes: 12, schematic: 'circuit' as const},
  incline: {id: 'incline-friction', title: 'حرکت روی سطح شیب‌دار و اصطکاک', grade: 12 as const, engine: 'discovery' as const, lab: 'incline' as const, discover: 'کشف کن زاویهٔ شیب و اصطکاک چگونه توقف جسم را تعیین می‌کنند.', minutes: 10, schematic: 'incline' as const},
  titration: {id: 'titration-acid-base', title: 'تیتراسیون اسید و باز و نمودار pH', grade: 11 as const, engine: 'practical' as const, lab: 'titration' as const, discover: 'قطره‌به‌قطره به نقطهٔ هم‌ارزی برس و ببین pH و رنگ محلول چگونه تغییر می‌کنند.', minutes: 12, schematic: 'titration' as const},
  graph: {id: 'graph-handshake', title: 'کشف لم دست‌دادن و مدل‌سازی گراف', grade: 12 as const, engine: 'discovery' as const, lab: 'graph' as const, discover: 'با رأس و یال بساز و کشف کن چرا تعداد رأس‌های با درجهٔ فرد همیشه زوج است.', minutes: 10, schematic: 'graph' as const},
  calculus: {id: 'calculus-tangent', title: 'کارگاه تابع، خط مماس و تقاطع نمودارها', grade: 11 as const, engine: 'graphing' as const, lab: 'calculus' as const, discover: 'دو تابع را رسم کن، نقاط تقاطع را بیاب و ببین شیب خط مماس چگونه از حد به‌دست می‌آید.', minutes: 15, schematic: 'calculus' as const},
};

export const LAB_SUBJECTS: Subject[] = [
  {
    id: 'physics', title: 'فیزیک', short: 'مدار، حرکت و نوسان؛ قانون‌ها را با دست خودت ببین.', track: 'math',
    topics: [
      {id: 'electricity', title: 'الکتریسیته و مدارها', status: 'ready', experiments: [EXP.circuit]},
      {id: 'motion', title: 'حرکت و دینامیک', status: 'ready', experiments: [EXP.incline]},
      {id: 'waves', title: 'نوسان، موج و نور', status: 'soon', experiments: []},
      {id: 'pressure', title: 'فشار و ترمودینامیک', status: 'soon', experiments: []},
    ],
  },
  {
    id: 'chemistry', title: 'شیمی', short: 'واکنش‌ها و محلول‌ها؛ تیتراسیون و رنگ‌سنجی آزمایشگاهی.', track: 'both',
    topics: [
      {id: 'acid-base', title: 'اسید، باز و محلول‌ها', status: 'ready', experiments: [EXP.titration]},
      {id: 'gases', title: 'گازها و سینتیک شیمیایی', status: 'soon', experiments: []},
    ],
  },
  {
    id: 'math', title: 'حسابان و ریاضی', short: 'تابع، مشتق و تقاطع نمودارها در یک کارگاه گرافیکی.', track: 'math',
    topics: [
      {id: 'derivative', title: 'مشتق و کاربردها', status: 'ready', experiments: [EXP.calculus]},
      {id: 'function', title: 'تابع و نمودار', status: 'soon', experiments: []},
      {id: 'limit', title: 'حد و پیوستگی', status: 'soon', experiments: []},
    ],
  },
  {
    id: 'discrete', title: 'ریاضیات گسسته', short: 'گراف، شمارش و مدل‌سازی ارتباط میان اشیا.', track: 'math',
    topics: [
      {id: 'graph-theory', title: 'نظریه گراف', status: 'ready', experiments: [EXP.graph]},
      {id: 'counting', title: 'ترکیبیات و شمارش', status: 'soon', experiments: []},
    ],
  },
  {
    id: 'geometry', title: 'هندسه', short: 'تالس، تشابه و تبدیل‌های هندسی.', track: 'math',
    topics: [
      {id: 'thales', title: 'قضیهٔ تالس', status: 'soon', experiments: []},
      {id: 'similarity', title: 'تشابه', status: 'soon', experiments: []},
    ],
  },
  {
    id: 'biology', title: 'زیست‌شناسی', short: 'یاخته، گوارش و تنظیم بدن.', track: 'bio',
    topics: [
      {id: 'cell', title: 'یاخته و تقسیم آن', status: 'soon', experiments: []},
      {id: 'digestion', title: 'گوارش و جذب مواد', status: 'soon', experiments: []},
    ],
  },
];

export const subjectById = (id: string | null | undefined): Subject | undefined =>
  LAB_SUBJECTS.find(s => s.id === id);

export const topicIn = (subject: Subject | undefined, topicId: string | null | undefined): Topic | undefined =>
  subject?.topics.find(t => t.id === topicId);

export const experimentIn = (topic: Topic | undefined, expId: string | null | undefined): Experiment | undefined =>
  topic?.experiments.find(e => e.id === expId);

/** Every ready experiment, flattened with its location; used for the resume bar and deep links. */
export function allExperiments(): Array<{subject: Subject; topic: Topic; exp: Experiment}> {
  const out: Array<{subject: Subject; topic: Topic; exp: Experiment}> = [];
  LAB_SUBJECTS.forEach(subject => subject.topics.forEach(topic => topic.experiments.forEach(exp => out.push({subject, topic, exp}))));
  return out;
}

export function readyCounts(subject: Subject): {topics: number; experiments: number} {
  const readyTopics = subject.topics.filter(t => t.status === 'ready');
  return {topics: readyTopics.length, experiments: readyTopics.reduce((n, t) => n + t.experiments.length, 0)};
}

/**
 * Maps a curriculum chapter to its ready lab (subject/topic/exp) when one exists.
 * Falls back to the subject level so the student still lands in the right area.
 */
export function labLinkForChapter(c: {title: string; subject: string}): {subject?: string; topic?: string; exp?: string} {
  const s = c.subject, t = c.title;
  if (s.startsWith('فیزیک')) {
    if (/الکتریسیته|جریان|مدار/.test(t)) return {subject: 'physics', topic: 'electricity', exp: EXP.circuit.id};
    if (/حرکت|دینامیک|انرژی/.test(t)) return {subject: 'physics', topic: 'motion', exp: EXP.incline.id};
    return {subject: 'physics'};
  }
  if (s.startsWith('شیمی')) {
    if (/آب|اسید|باز|محلول/.test(t)) return {subject: 'chemistry', topic: 'acid-base', exp: EXP.titration.id};
    return {subject: 'chemistry'};
  }
  if (s.startsWith('گسسته') || /گراف/.test(t)) return {subject: 'discrete', topic: 'graph-theory', exp: EXP.graph.id};
  if (s.startsWith('حسابان') || s.startsWith('ریاضی')) {
    if (/مشتق|تابع|کاربرد/.test(t)) return {subject: 'math', topic: 'derivative', exp: EXP.calculus.id};
    return {subject: 'math'};
  }
  if (s.startsWith('هندسه')) return {subject: 'geometry'};
  if (s.startsWith('زیست')) return {subject: 'biology'};
  return {};
}

/** Query string for `/lab` built from a chapter link (empty when the chapter has no lab area). */
export function labQueryForChapter(c: {title: string; subject: string}): string {
  const link = labLinkForChapter(c);
  const q = new URLSearchParams();
  if (link.subject) q.set('subject', link.subject);
  if (link.topic) q.set('topic', link.topic);
  if (link.exp) q.set('exp', link.exp);
  return q.toString();
}
