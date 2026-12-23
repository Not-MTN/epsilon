/**
 * Typed lab taxonomy for the 4-level Lab Explorer:
 * subject → sub-topic → experiment → focused workspace.
 * Every sub-topic is available and has at least one playable experiment.
 */

export type EngineType = 'practical' | 'discovery' | 'graphing';

/** Every playable workspace. Each key maps to one component in `labs/LabRegistry.tsx`. */
export type LabKey =
  | 'circuit' | 'titration' | 'wave' | 'thermo' | 'kinetics'
  | 'incline' | 'graph' | 'counting'
  | 'calculus' | 'function' | 'limit' | 'conic'
  | 'thales' | 'similarity'
  | 'mitosis' | 'enzyme' | 'neuron' | 'genetics';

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
  /** always true in the live catalog; kept as a field so the UI never shows a placeholder */
  available: boolean;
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

export const ENGINE_FILTERS: Array<{id: 'all' | EngineType; label: string}> = [
  {id: 'all', label: 'همه'},
  {id: 'practical', label: 'آزمایشگاه عملی'},
  {id: 'discovery', label: 'چالش کشف'},
  {id: 'graphing', label: 'کارگاه نمودار'},
];

type ExpSeed = Omit<Experiment, 'schematic'>;
const E = (s: ExpSeed): Experiment => ({...s, schematic: s.lab});

const EXP = {
  circuit: E({id: 'circuit-ohm', title: 'مدار الکتریکی و قانون اهم', grade: 11, engine: 'practical', lab: 'circuit', discover: 'با تغییر ولتاژ و مقاومت ببین جریان چگونه تغییر می‌کند.', minutes: 12}),
  titration: E({id: 'titration-acid-base', title: 'تیتراسیون اسید و باز و نمودار pH', grade: 11, engine: 'practical', lab: 'titration', discover: 'قطره‌به‌قطره به نقطهٔ هم‌ارزی برس و ببین pH و رنگ محلول چگونه تغییر می‌کنند.', minutes: 12}),
  wave: E({id: 'wave-spring', title: 'نوسان فنر و پایستگی انرژی', grade: 12, engine: 'practical', lab: 'wave', discover: 'با تغییر جرم و سفتی فنر، دورهٔ نوسان و تبادل انرژی جنبشی و پتانسیل را ببین.', minutes: 10}),
  thermo: E({id: 'gas-pv', title: 'گاز ایده‌آل و نمودار P–V', grade: 11, engine: 'practical', lab: 'thermo', discover: 'با فرایندهای هم‌دما، هم‌فشار و هم‌حجم ببین فشار، حجم و کار چگونه به هم وابسته‌اند.', minutes: 12}),
  kinetics: E({id: 'kinetics-arrhenius', title: 'سرعت واکنش و نقش کاتالیزور', grade: 11, engine: 'practical', lab: 'kinetics', discover: 'با افزایش دما و کاتالیزور، ببین انرژی فعال‌سازی و سرعت واکنش چگونه تغییر می‌کنند.', minutes: 10}),
  incline: E({id: 'incline-friction', title: 'حرکت روی سطح شیب‌دار و اصطکاک', grade: 12, engine: 'discovery', lab: 'incline', discover: 'کشف کن زاویهٔ شیب و اصطکاک چگونه توقف جسم را تعیین می‌کنند.', minutes: 10}),
  graph: E({id: 'graph-handshake', title: 'کشف لم دست‌دادن و مدل‌سازی گراف', grade: 12, engine: 'discovery', lab: 'graph', discover: 'با رأس و یال بساز و کشف کن چرا تعداد رأس‌های با درجهٔ فرد همیشه زوج است.', minutes: 10}),
  counting: E({id: 'counting-pigeon', title: 'اصل لانه کبوتری و جایگشت در برابر ترکیب', grade: 10, engine: 'discovery', lab: 'counting', discover: 'با توزیع اشیا در صندوق‌ها و شمارش ترتیب‌ها، کشف کن کدام شمارش ترتیب را مهم می‌داند.', minutes: 10}),
  calculus: E({id: 'calculus-tangent', title: 'کارگاه تابع، خط مماس و تقاطع نمودارها', grade: 11, engine: 'graphing', lab: 'calculus', discover: 'دو تابع را رسم کن، نقاط تقاطع را بیاب و ببین شیب خط مماس چگونه از حد به‌دست می‌آید.', minutes: 15}),
  function: E({id: 'function-transform', title: 'انتقال، کشیدگی و وارون تابع', grade: 11, engine: 'graphing', lab: 'function', discover: 'با a·f(b(x−h))+k، دامنه و برد را تغییر بده و ببین کدام تابع وارون‌پذیر است.', minutes: 12}),
  limit: E({id: 'limit-continuity', title: 'حد چپ و راست و پیوستگی', grade: 11, engine: 'graphing', lab: 'limit', discover: 'به نقطه نزدیک شو و ببین حد وجود دارد یا نه، و تابع در آن نقطه پیوسته است یا نه.', minutes: 12}),
  conic: E({id: 'conic-ellipse', title: 'بیضی، دایره و سهمی', grade: 11, engine: 'graphing', lab: 'conic', discover: 'با تغییر a و b ببین کانون‌ها کجا می‌روند و مجموع فاصله‌ها چگونه ثابت می‌ماند.', minutes: 12}),
  thales: E({id: 'thales-parallel', title: 'خط موازی و نسبت‌های برابر', grade: 10, engine: 'discovery', lab: 'thales', discover: 'خط موازی قاعده را جابه‌جا کن و کشف کن چرا نسبت ضلع‌ها برابر می‌ماند.', minutes: 8}),
  similarity: E({id: 'similarity-ratio', title: 'ضریب تشابه، مساحت و محیط', grade: 10, engine: 'discovery', lab: 'similarity', discover: 'ضریب تشابه را تغییر بده و کشف کن مساحت با k² و محیط با k تغییر می‌کند.', minutes: 8}),
  mitosis: E({id: 'mitosis-stages', title: 'مراحل میتوز و تقسیم یاخته', grade: 11, engine: 'discovery', lab: 'mitosis', discover: 'مراحل میتوز را پشت سر بگذار و ببین هر یاختهٔ دختری چند کروموزوم دارد.', minutes: 10}),
  enzyme: E({id: 'enzyme-digestion', title: 'فعالیت آنزیم‌های گوارشی', grade: 10, engine: 'practical', lab: 'enzyme', discover: 'دما و pH را تغییر بده و ببین آمیلاز و پپسین در چه شرایطی بیشترین فعالیت را دارند.', minutes: 10}),
  genetics: E({id: 'genetics-punnett', title: 'مربع پانت و نسبت‌های مندلی', grade: 12, engine: 'discovery', lab: 'genetics', discover: 'نسبت ۳:۱ و ۹:۳:۳:۱ را از روی مربع پانت بیاب و گروه خونی فرزندان را حساب کن.', minutes: 12}),
  neuron: E({id: 'neuron-action', title: 'پتانسیل عمل و قانون همه‌یا‌هیچ', grade: 11, engine: 'discovery', lab: 'neuron', discover: 'محرک را بالا ببر تا از آستانه بگذرد و ببین چرا پیک پیام عصبی همیشه یکسان است.', minutes: 10}),
};

const topic = (id: string, title: string, experiments: Experiment[]): Topic => ({id, title, available: true, experiments});

export const LAB_SUBJECTS: Subject[] = [
  {
    id: 'physics', title: 'فیزیک', short: 'مدار، حرکت، نوسان و گاز؛ قانون‌ها را با دست خودت ببین.', track: 'math',
    topics: [
      topic('electricity', 'الکتریسیته و مدارها', [EXP.circuit]),
      topic('motion', 'حرکت و دینامیک', [EXP.incline]),
      topic('waves', 'نوسان، موج و نور', [EXP.wave]),
      topic('pressure', 'فشار و ترمودینامیک', [EXP.thermo]),
    ],
  },
  {
    id: 'chemistry', title: 'شیمی', short: 'واکنش‌ها و محلول‌ها؛ تیتراسیون، گاز و سرعت واکنش.', track: 'both',
    topics: [
      topic('acid-base', 'اسید، باز و محلول‌ها', [EXP.titration]),
      topic('gases', 'گازها', [EXP.thermo]),
      topic('kinetics', 'سینتیک شیمیایی', [EXP.kinetics]),
    ],
  },
  {
    id: 'math', title: 'حسابان و ریاضی', short: 'تابع، حد، مشتق و تقاطع نمودارها در یک کارگاه گرافیکی.', track: 'math',
    topics: [
      topic('derivative', 'مشتق و کاربردها', [EXP.calculus]),
      topic('function', 'تابع و نمودار', [EXP.function]),
      topic('limit', 'حد و پیوستگی', [EXP.limit]),
    ],
  },
  {
    id: 'discrete', title: 'ریاضیات گسسته', short: 'گراف، شمارش و مدل‌سازی ارتباط میان اشیا.', track: 'math',
    topics: [
      topic('graph-theory', 'نظریه گراف', [EXP.graph]),
      topic('counting', 'ترکیبیات و شمارش', [EXP.counting]),
    ],
  },
  {
    id: 'geometry', title: 'هندسه', short: 'تالس، تشابه و مقطع‌های مخروطی.', track: 'math',
    topics: [
      topic('thales', 'قضیهٔ تالس', [EXP.thales]),
      topic('similarity', 'تشابه', [EXP.similarity]),
      topic('conics', 'هندسه تحلیلی و مقطع‌های مخروطی', [EXP.conic]),
    ],
  },
  {
    id: 'biology', title: 'زیست‌شناسی', short: 'یاخته، گوارش و تنظیم عصبی بدن.', track: 'bio',
    topics: [
      topic('cell', 'یاخته و تقسیم آن', [EXP.mitosis]),
      topic('digestion', 'گوارش و جذب مواد', [EXP.enzyme]),
      topic('nervous', 'تنظیم عصبی', [EXP.neuron]),
      topic('genetics', 'ژنتیک و وراثت', [EXP.genetics]),
    ],
  },
];

export const subjectById = (id: string | null | undefined): Subject | undefined =>
  LAB_SUBJECTS.find(s => s.id === id);

export const topicIn = (subject: Subject | undefined, topicId: string | null | undefined): Topic | undefined =>
  subject?.topics.find(t => t.id === topicId);

export const experimentIn = (topic: Topic | undefined, expId: string | null | undefined): Experiment | undefined =>
  topic?.experiments.find(e => e.id === expId);

/** Every experiment, flattened with its location; used for the resume bar and deep links. */
export function allExperiments(): Array<{subject: Subject; topic: Topic; exp: Experiment}> {
  const out: Array<{subject: Subject; topic: Topic; exp: Experiment}> = [];
  LAB_SUBJECTS.forEach(subject => subject.topics.forEach(topic => topic.experiments.forEach(exp => out.push({subject, topic, exp}))));
  return out;
}

export function readyCounts(subject: Subject): {topics: number; experiments: number} {
  return {topics: subject.topics.length, experiments: subject.topics.reduce((n, t) => n + t.experiments.length, 0)};
}

/** Maps a curriculum chapter to its catalog location. Only real catalog keys are returned. */
export function labLinkForChapter(c: {title: string; subject: string}): {subject?: string; topic?: string; exp?: string} {
  const s = c.subject, t = c.title;
  if (s.startsWith('فیزیک')) {
    if (/الکتریسیته|جریان|مدار|مغناطیس/.test(t)) return {subject: 'physics', topic: 'electricity', exp: EXP.circuit.id};
    if (/حرکت|دینامیک|کار، انرژی/.test(t)) return {subject: 'physics', topic: 'motion', exp: EXP.incline.id};
    if (/نوسان|موج|نور/.test(t)) return {subject: 'physics', topic: 'waves', exp: EXP.wave.id};
    if (/فشار|گاز|ترمودینامیک|ویژگی‌های فیزیکی/.test(t)) return {subject: 'physics', topic: 'pressure', exp: EXP.thermo.id};
    return {subject: 'physics'};
  }
  if (s.startsWith('شیمی')) {
    if (/آب|اسید|باز|محلول/.test(t)) return {subject: 'chemistry', topic: 'acid-base', exp: EXP.titration.id};
    if (/گاز|هوا/.test(t)) return {subject: 'chemistry', topic: 'gases', exp: EXP.thermo.id};
    if (/واکنش|سرعت|انرژی/.test(t)) return {subject: 'chemistry', topic: 'kinetics', exp: EXP.kinetics.id};
    return {subject: 'chemistry'};
  }
  if (s.startsWith('گسسته') || /گراف/.test(t)) {
    if (/شمارش|ترکیب/.test(t)) return {subject: 'discrete', topic: 'counting', exp: EXP.counting.id};
    return {subject: 'discrete', topic: 'graph-theory', exp: EXP.graph.id};
  }
  if (s.startsWith('حسابان') || s.startsWith('ریاضی')) {
    if (/مشتق|کاربرد/.test(t)) return {subject: 'math', topic: 'derivative', exp: EXP.calculus.id};
    if (/حد|پیوستگی/.test(t)) return {subject: 'math', topic: 'limit', exp: EXP.limit.id};
    if (/تابع/.test(t)) return {subject: 'math', topic: 'function', exp: EXP.function.id};
    if (/شمارش/.test(t)) return {subject: 'discrete', topic: 'counting', exp: EXP.counting.id};
    return {subject: 'math'};
  }
  if (s.startsWith('هندسه')) {
    if (/تالس/.test(t)) return {subject: 'geometry', topic: 'thales', exp: EXP.thales.id};
    if (/تشابه/.test(t)) return {subject: 'geometry', topic: 'similarity', exp: EXP.similarity.id};
    if (/دایره|تحلیلی|مخروط/.test(t)) return {subject: 'geometry', topic: 'conics', exp: EXP.conic.id};
    return {subject: 'geometry'};
  }
  if (s.startsWith('زیست')) {
    if (/تقسیم/.test(t)) return {subject: 'biology', topic: 'cell', exp: EXP.mitosis.id};
    if (/گوارش/.test(t)) return {subject: 'biology', topic: 'digestion', exp: EXP.enzyme.id};
    if (/عصبی/.test(t)) return {subject: 'biology', topic: 'nervous', exp: EXP.neuron.id};
    if (/وراث|ژنتیک|نسل/.test(t)) return {subject: 'biology', topic: 'genetics', exp: EXP.genetics.id};
    return {subject: 'biology'};
  }
  return {};
}

/** Query string for `/lab` built from a chapter. Empty when the chapter has no catalog area (never a family alias). */
export function labQueryForChapter(c: {title: string; subject: string}): string {
  const link = labLinkForChapter(c);
  const q = new URLSearchParams();
  if (link.subject) q.set('subject', link.subject);
  if (link.topic) q.set('topic', link.topic);
  if (link.exp) q.set('exp', link.exp);
  return q.toString();
}
