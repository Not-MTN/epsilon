/**
 * Nahaei (امتحان نهایی) rubric grader. Pure functions only, so the marking rules are unit-tested.
 * Each step has criteria worth a fixed number of marks. A criterion is met when every keyword
 * it lists appears in the student's answer (after Persian normalisation). A missed criterion
 * is a deduction and carries the rubric's "تله مصحح" explanation.
 */
/** Same rules as core.normalizePersianText (inlined so the module stays self-contained for tests). */
const normalizePersianText = (value: string): string =>
  value
    .replace(/[۰-۹]/g, d => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[٠-٩]/g, d => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .replace(/[يى]/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/[\u200c\u200f\u200e]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();

export type RubricCriterion = {id: string; label: string; keys: string[]; points: number; trap: string};
export type RubricStep = {id: string; part: string; prompt: string; criteria: RubricCriterion[]; model: string};
export type RubricSet = {id: string; track: string; steps: RubricStep[]};

const PTS = 0.25;

/** Official-style rubrics for the two demo questions. Keys are matched after normalisation. */
export const RUBRICS: Record<string, RubricSet> = {
  r1: {
    id: 'r1',
    track: 'ریاضی و فیزیک',
    steps: [
      {
        id: 'r1-1', part: 'فرمول پایه', prompt: 'قضیه را با واژهٔ کار خالص بیان کنید.',
        model: 'کار خالص وارد بر جسم برابر تغییر انرژی جنبشی آن است.',
        criteria: [
          {id: 'r1-1a', label: 'عبارت «کار خالص»', keys: ['کار خالص'], points: PTS, trap: 'قضیه باید «کار خالص» (کار نیروی برآیند) را داشته باشد؛ نوشتن «کار نیرو» نمرهٔ این بند را نمی‌دهد.'},
          {id: 'r1-1b', label: 'واژهٔ «برابر»', keys: ['برابر'], points: PTS, trap: 'رابطهٔ تساوی باید صریح بیان شود؛ «کار با انرژی مرتبط است» کافی نیست.'},
        ],
      },
      {
        id: 'r1-2', part: 'تعریف کمیت', prompt: 'کمیت تغییرکرده را مشخص کنید.',
        model: 'تغییر انرژی جنبشی برابر اختلاف انرژی جنبشی پایانی و آغازین است.',
        criteria: [
          {id: 'r1-2a', label: 'عبارت «تغییر انرژی جنبشی»', keys: ['تغییر انرژی جنبشی'], points: PTS, trap: 'کمیتی که تغییر می‌کند «تغییر انرژی جنبشی» است، نه خود انرژی جنبشی.'},
          {id: 'r1-2b', label: 'واژهٔ «اختلاف»', keys: ['اختلاف'], points: PTS, trap: 'تغییر یک کمیت باید به‌صورت اختلاف پایانی و آغازین بیان شود؛ بدون «اختلاف» بند کامل نیست.'},
        ],
      },
      {
        id: 'r1-3', part: 'شرط کاربرد', prompt: 'شرط سامانه را ذکر کنید.',
        model: 'این بیان برای سامانهٔ منزوی (بدون تبادل جرم و انرژی با محیط) برقرار است.',
        criteria: [
          {id: 'r1-3a', label: 'واژهٔ «منزوی»', keys: ['منزوی'], points: PTS, trap: 'شرط کاربرد قضیه برای سامانهٔ منزوی است؛ این واژه باید در پاسخ باشد.'},
          {id: 'r1-3b', label: 'واژهٔ «سامانه»', keys: ['سامانه'], points: PTS, trap: 'باید صریحاً بگویید شرط برای «سامانه» برقرار است، نه برای «محیط».'},
        ],
      },
    ],
  },
  r2: {
    id: 'r2',
    track: 'علوم تجربی',
    steps: [
      {
        id: 'r2-1', part: 'منبع انرژی', prompt: 'منبع انرژی فرایند را بنویسید.',
        model: 'فرایند فتوسنتز انرژی نور را به انرژی شیمیایی تبدیل می‌کند.',
        criteria: [
          {id: 'r2-1a', label: 'عبارت «انرژی شیمیایی»', keys: ['انرژی شیمیایی'], points: PTS, trap: 'محصول فتوسنتز «انرژی شیمیایی» است؛ منبع انرژی ورودی را «نور» بنویسید.'},
          {id: 'r2-1b', label: 'واژهٔ «نور»', keys: ['نور'], points: PTS, trap: 'منبع انرژی فتوسنتز نور خورشید است؛ بدون ذکر نور این بند نمره ندارد.'},
        ],
      },
      {
        id: 'r2-2', part: 'رنگ‌دانه', prompt: 'رنگ‌دانهٔ جذب‌کنندهٔ نور را نام ببرید.',
        model: 'کلروفیل نور را جذب می‌کند.',
        criteria: [
          {id: 'r2-2a', label: 'واژهٔ «کلروفیل»', keys: ['کلروفیل'], points: PTS, trap: 'رنگ‌دانهٔ اصلی فتوسنتز کلروفیل است؛ کاروتنوئیدها نقش کمکی دارند.'},
          {id: 'r2-2b', label: 'واژهٔ «جذب»', keys: ['جذب'], points: PTS, trap: 'نام بردن رنگ‌دانه کافی نیست؛ نقش آن (جذب نور) باید نوشته شود.'},
        ],
      },
      {
        id: 'r2-3', part: 'شرط آغاز', prompt: 'شرط لازم برای آغاز فرایند را ذکر کنید.',
        model: 'وجود نور برای آغاز فتوسنتز لازم است.',
        criteria: [
          {id: 'r2-3a', label: 'واژهٔ «نور»', keys: ['نور'], points: PTS, trap: 'شرط آغاز فرایند حضور نور است؛ این واژه باید در پاسخ بیاید.'},
          {id: 'r2-3b', label: 'واژهٔ «لازم»', keys: ['لازم'], points: PTS, trap: 'باید شرط را به‌صورت «لازم» بیان کنید؛ «کمک می‌کند» معیار رسمی نیست.'},
        ],
      },
    ],
  },
};

export type CriterionResult = {id: string; label: string; ok: boolean; points: number; deduction: number; trap: string};
export type StepResult = {stepId: string; part: string; earned: number; max: number; criteria: CriterionResult[]};
export type GradeResult = {steps: StepResult[]; earned: number; total: number; scaled20: number; missed: CriterionResult[]; ratio: number};

const round2 = (n: number) => Math.round(n * 100) / 100;

/** Grades one answer per step. `answers[i]` belongs to `set.steps[i]`. Missing answers score zero. */
export function gradeRubric(set: RubricSet, answers: string[]): GradeResult {
  const steps: StepResult[] = set.steps.map((step, i) => {
    const text = normalizePersianText(answers[i] || '');
    const criteria: CriterionResult[] = step.criteria.map(c => {
      const ok = c.keys.every(k => text.includes(normalizePersianText(k)));
      return {id: c.id, label: c.label, ok, points: ok ? c.points : 0, deduction: ok ? 0 : -c.points, trap: c.trap};
    });
    const earned = round2(criteria.reduce((s, c) => s + c.points, 0));
    const max = round2(step.criteria.reduce((s, c) => s + c.points, 0));
    return {stepId: step.id, part: step.part, earned, max, criteria};
  });
  const earned = round2(steps.reduce((s, x) => s + x.earned, 0));
  const total = round2(steps.reduce((s, x) => s + x.max, 0));
  const missed = steps.flatMap(s => s.criteria.filter(c => !c.ok));
  return {steps, earned, total, scaled20: total ? round2((earned / total) * 20) : 0, missed, ratio: total ? earned / total : 0};
}

/** Distinct traps from missed criteria, largest deduction first. Used for "تله‌های پرتکرار مصححان". */
export function topTraps(result: GradeResult, limit = 3): CriterionResult[] {
  const seen = new Set<string>();
  return result.missed
    .slice()
    .sort((a, b) => a.deduction - b.deduction)
    .filter(c => (seen.has(c.trap) ? false : (seen.add(c.trap), true)))
    .slice(0, limit);
}

/** Official-style model answer for one step (used by "پاسخ‌نامه نمونه رسمی"). */
export const modelAnswers = (set: RubricSet): string[] => set.steps.map(s => s.model);

/** Answer that fails exactly one criterion in the middle step, for the demo "پاسخ با یک نقص". */
export function answerWithOneFlaw(set: RubricSet): string[] {
  return set.steps.map((s, i) => {
    if (i !== 1) return s.model;
    const key = s.criteria[0]?.keys[0];
    return key ? s.model.replace(key, '') : s.model;
  });
}
