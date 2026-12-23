'use client';
import {useEffect, useMemo, useRef, useState, type CSSProperties} from 'react';
import {useSearchParams, useRouter, usePathname} from 'next/navigation';
import dynamic from 'next/dynamic';
import {
  Lightbulb, ChevronDown, ArrowLeft, ArrowRight, Info, Play, Pause, RotateCcw,
  ScanLine, BookOpen, GraduationCap, Activity, ListChecks, Sparkles, Layers,
  Eye, Target, Clock, Flag, CheckCircle2, RotateCw, Lock, FlaskConical,
} from 'lucide-react';
import {createEmptyCard, fsrs, Rating, type Card} from 'ts-fsrs';
import {renderSafeMath} from '@/lib/math';
import {lessonDemos, textbookDemos, solverDemos, rubricDemos} from '@/data/demos';
import {db, saveProfileRecord} from './AppShell';
import {Formula, useActiveChapter} from './engineShared';
import {RATING_LABELS, formatFsrsInterval as fmtInterval, ratingIndexForKey} from '@/lib/speedModel';
import {useSplitTimer} from '@/hooks/useSplitTimer';
import {chapters, type Track} from '@/data/curriculum-graph';
import {toPersianDigits} from '@/lib/persian';
import {resolveChapter, normalizePersianText} from '@/lib/core';
import {publishSync} from '@/lib/crossTab';

const EmbeddedLab = dynamic(() => import('@/components/labs/LabSuite'), {ssr: false});

const GRADE_FA = ['', 'دهم', 'یازدهم', 'دوازدهم'];

/* ================================================================== */
/*  /lesson                                                            */
/* ================================================================== */
const LESSON_STEPS = ['شهود', 'کاوش', 'رابطه', 'تمرین', 'جمع‌بندی'];

function LessonHeader({chapterId, index, onStep}: {chapterId: string; index: number; onStep: (n: number) => void}) {
  const activeChapter = useActiveChapter();
  const router = useRouter();
  const track = activeChapter?.track || 'math';
  const list = chapters.filter(c => c.track === track);
  const current = chapters.find(c => c.id === chapterId) || activeChapter;
  const groups = Array.from(new Set(list.map(c => `${c.grade}|${c.subject}`)));
  return <div className="lsn-bar">
    <div className="lsn-pill" title={current?.title}><i /><span>فصل فعال · {current?.title || 'فصل آغازین'}</span></div>
    <div className="lsn-steps" role="tablist" aria-label="مراحل درس">
      {LESSON_STEPS.map((label, i) => {
        const n = i + 1;
        const done = n < index + 1, cur = n === index + 1;
        return <span className="lsn-step-wrap" key={label}>
          <button type="button" role="tab" aria-selected={cur} className={`lsn-step${cur ? ' current' : done ? ' done' : ''}`} onClick={() => onStep(i)}>
            <i>{done ? '✓' : toPersianDigits(n)}</i><span className="lsn-step-label">{label}</span>
          </button>
          {i < 4 && <span className="lsn-link" aria-hidden="true" style={{'--fill': done || cur ? 1 : 0} as CSSProperties} />}
        </span>;
      })}
    </div>
    <div className="lsn-select">
      <label htmlFor="lesson-chapter-select">فصل</label>
      <select id="lesson-chapter-select" value={chapterId} onChange={e => router.replace(`/lesson?chapter=${encodeURIComponent(e.target.value)}`)}>
        {groups.map(g => {
          const [grade, subject] = g.split('|');
          return <optgroup key={g} label={`${GRADE_FA[Number(grade)]} · ${subject}`}>
            {list.filter(c => `${c.grade}|${c.subject}` === g).map(c => <option key={c.id} value={c.id}>{c.title}</option>)}
          </optgroup>;
        })}
      </select>
    </div>
  </div>;
}

export function LessonPage() {
  const activeChapter = useActiveChapter();
  const chapterKey = activeChapter?.chapterId || '';
  const [selected, setSelected] = useState(0);
  const [noteOpen, setNoteOpen] = useState(false);
  const [check, setCheck] = useState(false);
  const [labOpen, setLabOpen] = useState(false);

  useEffect(() => {
    const m = chapters.find(c => c.id === chapterKey);
    if (!m) return;
    const idx = lessonDemos.findIndex(d => m.title.includes(d.title) || d.title.includes(m.subject));
    if (idx >= 0) setSelected(idx);
  }, [chapterKey]);

  useEffect(() => { setNoteOpen(false); setCheck(false); }, [selected]);

  const data = lessonDemos[selected % lessonDemos.length];
  const [index, setIndex] = useState(0);
  const stepLabels = ['شهود', 'کاوش', 'رابطه', 'تمرین', 'جمع‌بندی'];
  const go = (n: number) => setIndex(Math.max(0, Math.min(4, n)));

  return <div className="ws lesson-page">
    <LessonHeader chapterId={chapterKey} index={index} onStep={go} />
    <div className="lsn-grid">
      {/* Right column (5/12): lesson narrative */}
      <article className="lsn-narrative lsn-card">
        <span className="lsn-eyebrow"><Sparkles size={12} />{stepLabels[index]} · گام {toPersianDigits(index + 1)} از ۵</span>
        <h2>{data.title}</h2>
        <p className="lsn-body">{data.intuition}</p>
        {data.formula && <div className="lsn-formula">
          <span className="lsn-formula-label">فرمول کلیدی</span>
          <div className="lsn-formula-well"><Formula value={data.formula} /></div>
        </div>}
        <button type="button" className="lsn-note-btn" aria-expanded={noteOpen} onClick={() => setNoteOpen(o => !o)}>
          <span className="lsn-note-title"><Lightbulb size={16} />نکته خط‌به‌خط کتاب درسی</span>
          <ChevronDown size={17} />
        </button>
        {noteOpen && <p className="lsn-note-body">{data.bookNote}</p>}
        <div className={`lsn-curiosity${check ? ' is-open' : ''}`}>
          <div className="lsn-curiosity-head">
            <strong><span className="lsn-qmark">؟</span>حدس مفهومی</strong>
            <small>پیش از دیدن پاسخ، خودت حدس بزن</small>
          </div>
          <p>{data.question}</p>
          {check
            ? <p className="lsn-answer"><CheckCircle2 size={15} /><span>{data.answer}</span></p>
            : <button type="button" className="ep-btn-secondary lsn-reveal" onClick={() => setCheck(true)}><Info size={14} />مشاهده پاسخ و تحلیل</button>}
        </div>
        <div className="lsn-actions">
          <button type="button" className="ep-btn-secondary" disabled={index === 0} onClick={() => go(index - 1)}><ArrowRight size={15} />پیشین</button>
          <button type="button" className="ep-btn-primary" disabled={index === 4} onClick={() => go(index + 1)}>ادامهٔ درس<ArrowLeft size={15} /></button>
        </div>
      </article>

      {/* Left column (7/12): embedded interactive experiment */}
      <div className="lsn-stage">
        {index === 0 && !labOpen
          ? <div className="lsn-lab-gate lsn-card">
              <span className="lsn-eyebrow"><FlaskConical size={12} />آزمایش تعاملی</span>
              <p>در گام شهود، فقط مفهوم را بخوان و حدس بزن. آزمایش تعاملی این فصل از گام «کاوش» به بعد نمایش داده می‌شود؛ اگر زودتر می‌خواهی، همین حالا باز کن.</p>
              <button type="button" className="ep-btn-secondary" onClick={() => setLabOpen(true)}><FlaskConical size={15} />باز کردن آزمایش تعاملی این فصل</button>
            </div>
          : <EmbeddedLab lab={data.embeddedLab || 'incline'} />}
        <div className="lsn-card lsn-steps-card">
          <span className="lsn-eyebrow is-mint"><Flag size={12} />گام‌های حل · مسیر پیشنهادی</span>
          <div className="lsn-steps-list">
            {data.steps.map((st, i) => <span key={st}><b>{toPersianDigits(i + 1)}</b>{st}</span>)}
          </div>
        </div>
      </div>
    </div>
  </div>;
}

/* ================================================================== */
/*  /lab                                                               */
/* ================================================================== */

/* ================================================================== */
/*  /textbook                                                          */
/* ================================================================== */
export function TextbookPage() {
  const activeChapter = useActiveChapter();
  const [mode, M] = useState('متن ساده کتاب');
  const [sel, S] = useState(0);
  const [inspector, I] = useState<{phrase: string; kind: string; explanation: string; chapter?: string} | null>(null);
  const [activity, A] = useState(false);
  const [step, ST] = useState(0);
  const router = useRouter();
  const item = textbookDemos[sel];
  const modes = ['متن ساده کتاب', 'تله‌های خط‌به‌خط', 'پیوندهای ترکیبی'];
  const inspect = (phrase: string) => I({
    phrase,
    kind: phrase === 'همواره' || phrase === 'نه' ? 'تله کنکوری' : 'کلیدواژه نهایی',
    explanation: phrase === 'منزوی'
      ? 'این قید، شرط اعتبار پایستگی انرژی را مشخص می‌کند؛ حذف آن باعث تعمیم نادرست گزاره می‌شود.'
      : phrase === 'همواره'
        ? 'واژهٔ مطلق‌ساز است و ممکن است یک مثال نقض، کل گزینه را رد کند.'
        : 'قید و شرط این عبارت را با دقت بخوانید؛ تعمیم بی‌شرط در گزینه‌ها دام رایجی است.',
  });
  const gotoChapter = (title: string) => {
    const found = chapters.find(c => c.title === title)
      || chapters.find(c => c.subject.includes(title))
      || chapters.find(c => title.split(/\s+/).some(word => word.length > 2 && c.title.includes(word)));
    const id = found?.id || title;
    router.push(`/lesson?chapter=${encodeURIComponent(id)}`);
  };
  const TRAP_RE = /(منزوی|همواره|افزایش دما)/;
  const terms = [...new Set(item.text.match(/منزوی|همواره|افزایش دما/g) || ['منزوی'])];

  return <div className="ws textbook-page">
    <div className="page-bar">
      <div className="page-bar-title">
        <span className="page-badge tone-violet"><BookOpen size={13} />کتاب درسی</span>
        <h1>مطالعهٔ عمیق متن کتاب</h1>
        <span className="page-sub">متن را بخوانید، دام‌ها را بررسی کنید و میان فصل‌ها پیوند بزنید.</span>
      </div>
      <div className="page-bar-tools">
        <span className="ep-pill"><Layers size={12} />متن {toPersianDigits(sel + 1)} از {toPersianDigits(textbookDemos.length)}</span>
        <span className="chapter-pill" title={activeChapter?.title}><i /><span>فصل فعال · {activeChapter?.title || 'فصل آغازین'}</span></span>
      </div>
    </div>

    <div className="subswitch" role="tablist" aria-label="نمای کتاب">
      {modes.map(m => (
        <button type="button" key={m} role="tab" aria-selected={mode === m} className={mode === m ? 'active' : ''} onClick={() => { M(m); I(null); }}>{m}</button>
      ))}
    </div>

    <div className="tb-grid">
      <article className="card tb-main">
        <div className="tb-head">
          <div className="tb-head-copy">
            <span className="tb-kicker">صفحهٔ {toPersianDigits(sel + 1)} · {item.tag.replace('درس‌نامه · ', '')}</span>
            <h2>{item.title}</h2>
          </div>
          <label className="tb-select">
            <span>انتخاب متن</span>
            <select aria-label="انتخاب فصل" value={sel} onChange={e => { S(Number(e.target.value)); I(null); }}>
              {textbookDemos.map((t, i) => <option key={t.id} value={i}>{t.title}</option>)}
            </select>
          </label>
        </div>

        {mode === 'پیوندهای ترکیبی' ? <>
          <p className="tb-lead">این فصل با مفاهیم زیر پیوند دارد. هر مورد را برای دیدن توضیح و رفتن به فصل انتخاب کنید.</p>
          <div className="cross-link-list">
            {item.links.map(link => (
              <button type="button" key={link} className={inspector?.phrase === link ? 'selected' : ''}
                onClick={() => I({phrase: link, kind: 'نکته ترکیبی', chapter: link, explanation: `این مفهوم با «${item.title}» ارتباط دارد؛ دانستن پیش‌نیاز آن، فهم دقیق‌تر و پاسخ‌گویی ترکیبی را آسان می‌کند.`})}>
                <span className="cross-link-dot" aria-hidden="true" />
                <strong>{link}</strong>
                <span className="cross-link-meta">پیوند میان‌فصلی</span>
              </button>
            ))}
          </div>
        </> : <>
          {mode === 'تله‌های خط‌به‌خط' && <div className="trap-list">
            {terms.map((term, i) => <button type="button" key={term} onClick={() => inspect(term)}>
              <b>{toPersianDigits(i + 1)}</b><span className="trap-quote">«{term}»</span><span className="trap-open">بازکردن نکته</span>
            </button>)}
          </div>}
          <p className="book-text">
            {item.text.split(TRAP_RE).map((phrase, i) => i % 2 === 1
              ? <mark key={i} className={inspector?.phrase === phrase ? 'active-trap' : ''} onClick={() => inspect(phrase)} tabIndex={0} role="button"
                  onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); inspect(phrase); } }}>{phrase}</mark>
              : phrase)}
          </p>
        </>}

        <div className="official-activity">
          <button type="button" className="activity-head" onClick={() => A(!activity)} aria-expanded={activity}>
            <span className="activity-title"><ListChecks size={15} />فعالیت کتاب درسی</span>
            <ChevronDown size={16} aria-hidden="true" />
          </button>
          {activity && <div className="activity-body">
            <p>گام {toPersianDigits(step + 1)} از {toPersianDigits(3)} · یک نمونه را از مشاهده تا نتیجه دنبال کنید.</p>
            <ol>
              <li className={step >= 0 ? 'revealed' : ''}>متن و شرط‌های مسئله را مشخص کنید.</li>
              <li className={step >= 1 ? 'revealed' : ''}>مفهوم یا رابطهٔ مرتبط را انتخاب کنید.</li>
              <li className={step >= 2 ? 'revealed' : ''}>نتیجه را با قیدهای کتاب بسنجید.</li>
            </ol>
            <button type="button" className="ep-btn-secondary" onClick={() => ST((step + 1) % 3)}>نمایش گام بعدی</button>
          </div>}
        </div>
      </article>

      <aside className="card tb-side" aria-live="polite">
        <span className="tb-side-tag"><Eye size={13} />بازرس نکته و پیوند</span>
        {inspector ? <>
          <span className={`inspector-kind ${inspector.kind === 'نکته ترکیبی' ? 'kind-combined' : ''}`}>{inspector.kind}</span>
          <h3>«{inspector.phrase}»</h3>
          <p>{inspector.explanation}</p>
          {inspector.chapter && <button type="button" className="ep-btn-primary" onClick={() => gotoChapter(inspector.chapter!)}>رفتن به فصل مرتبط <ArrowLeft size={14} /></button>}
        </> : <div className="inspector-empty">
          <span aria-hidden="true"><Eye size={20} /></span>
          <strong>نکته‌ای برای بررسی انتخاب کنید</strong>
          <small>روی عبارت رنگی یا یکی از پیوندها بزنید تا شرح کامل آن نمایش داده شود.</small>
        </div>}
      </aside>
    </div>
  </div>;
}

/* ================================================================== */
/*  Persian number helpers                                             */
/* ================================================================== */
const faNum = (value: number, digits = 0) =>
  toPersianDigits((Number.isFinite(value) ? value : 0).toFixed(digits).replace('-', '−').replace('.', '٫'));
const faTrim = (value: number, digits = 3) => {
  const raw = (Number.isFinite(value) ? value : 0).toFixed(digits).replace(/0+$/, '').replace(/\.$/, '');
  return toPersianDigits(raw.replace('-', '−').replace('.', '٫'));
};
const faTime = (value: number, maxDigits = 3) =>
  faNum(Number(value.toFixed(maxDigits)), Math.min(maxDigits, (value.toFixed(maxDigits).split('.')[1] || '').length));

export {SolverPage, NahaeiPage} from './ExamEngines';

/* ================================================================== */
/*  /speed                                                             */
/* ================================================================== */
function RingTimer({progress, children, label, low = false}: {progress: number; children: React.ReactNode; label: string; low?: boolean}) {
  const R = 40, C = 2 * Math.PI * R;
  const p = Math.max(0, Math.min(1, progress));
  return <div className={`ring-timer${low ? ' is-low' : ''}`} role="img" aria-label={label}>
    <svg viewBox="0 0 92 92" aria-hidden="true">
      <circle className="rt-track" cx="46" cy="46" r={R} />
      <circle className="rt-fill" cx="46" cy="46" r={R} strokeDasharray={C.toFixed(1)} strokeDashoffset={(C * (1 - p)).toFixed(1)} />
    </svg>
    <span>{children}</span>
  </div>;
}

export function SpeedPage() {
  const sp = useSearchParams();
  const urlTab = sp.get('tab');
  const initialTab = urlTab === 'vault' ? 3 : urlTab === 'triage' ? 1 : urlTab === 'telemetry' ? 2 : 0;
  const [tab, T] = useState(initialTab);
  useEffect(() => { T(initialTab); }, [initialTab]);
  const [num, N] = useState(0);
  const [choice, C] = useState<number | null>(null);
  const [left, L] = useState(60);
  const [category, K] = useState('عبارات زیست');
  const [rating, R] = useState('');
  const tabs = ['باشگاه محاسبات ذهنی', 'تریاژ ۱۰ ثانیه‌ای', 'سنجش زمان تفکیکی', 'مرور فعال حافظه'];
  const tabIcons = [Sparkles, Clock, Activity, Layers];
  return <div className="ws speed-page">
    <div className="page-bar">
      <div className="page-bar-title">
        <span className="page-badge tone-teal"><RotateCcw size={13} />سرعت و مرور</span>
        <h1>باشگاه سرعت و حافظه</h1>
        <span className="page-sub">محاسبهٔ ذهنی، اولویت‌بندی، سنجش زمان و مرور فعال حافظه.</span>
      </div>
      <div className="page-bar-tools">
        <span className="ep-pill"><Target size={12} />هدف کنکور: ۴۵ ثانیه برای هر تست</span>
      </div>
    </div>
    <div className="subswitch speed-tabs" role="tablist" aria-label="ابزارهای سرعت و مرور">
      {tabs.map((x, i) => {
        const Ic = tabIcons[i];
        return <button type="button" role="tab" aria-selected={tab === i} key={x} className={tab === i ? 'active' : ''} onClick={() => T(i)}><Ic size={14} /><span>{x}</span></button>;
      })}
    </div>
    {tab === 0 && <Drill num={num} setNum={N} choice={choice} setChoice={C} left={left} setLeft={L} />}
    {tab === 1 && <Triage />}
    {tab === 2 && <Telemetry />}
    {tab === 3 && <Review category={category} setCategory={K} rating={rating} setRating={R} />}
  </div>;
}

function Drill({num, setNum, choice, setChoice, left, setLeft}: {num: number; setNum: (v: number) => void; choice: number | null; setChoice: (v: number | null) => void; left: number; setLeft: (v: number) => void}) {
  const vals: Array<[number, number, number]> = [[0.075, 342, 1.8], [0.25, 48, 1.5], [0.012, 250, 3], [0.16, 75, 2]];
  const [a, b, c] = vals[num % 4];
  const ans = a * b / c;
  const [estimate, E] = useState(50);
  const [streak, K] = useState(0);
  const [correct, C] = useState(0);
  const [total, T] = useState(0);
  useEffect(() => {
    if (left <= 0 || choice !== null) return;
    const id = window.setTimeout(() => setLeft(left - 1), 1000);
    return () => clearTimeout(id);
  }, [left, choice, setLeft]);
  const pick = (i: number) => {
    setChoice(i);
    T(total + 1);
    if (i === 1) { C(correct + 1); K(streak + 1); } else K(0);
  };
  const options = [ans * 0.9, ans, ans * 1.1, ans * 1.2];
  return <article className="card speed-card drill-card">
    <div className="engine-card-top">
      <span className="ep-pill"><FlaskIcon />شیمی و فیزیک · محاسبهٔ بی‌ماشین</span>
      <div className="hud" aria-label="شاخص‌های زنده">
        <span className="hud-stat"><small>درستی</small><b dir="ltr">{total ? toPersianDigits(Math.round(correct / total * 100)) : '۰'}٪</b></span>
        <span className="hud-stat"><small>پیاپی</small><b dir="ltr">{toPersianDigits(streak)}</b></span>
      </div>
    </div>

    <div className="drill-head">
      <div className="drill-q">
        <span className="drill-kicker">پیش‌بینی اندازهٔ پاسخ</span>
        <h2><span dir="ltr" className="math-line">{faTrim(a, 3)} × {toPersianDigits(b)} ÷ {faTrim(c, 2)}</span></h2>
        <p>پیش از انتخاب، اندازهٔ پاسخ را روی خط برآورد مشخص کنید.</p>
      </div>
      <RingTimer progress={left / 60} low={left <= 10} label={`زمان باقی‌مانده ${toPersianDigits(left)} ثانیه`}>
        {toPersianDigits(left)}<small>ثانیه</small>
      </RingTimer>
    </div>

    <div className="number-line">
      <span className="number-line-edge">{faNum(ans * 0.5, 1)}</span>
      <input aria-label="تخمین مقدار پاسخ" type="range" min="0" max="100" value={estimate} onChange={e => E(+e.target.value)} />
      <span className="number-line-edge">{faNum(ans * 1.5, 1)}</span>
      <b><span className="est-label">برآورد شما</span><span dir="ltr">{faTime(ans * 0.5 + estimate / 100 * ans, 2)}</span></b>
    </div>

    <div className="option-list four-options">
      {options.map((x, i) => (
        <button type="button" dir="rtl" className={choice === i ? (i === 1 ? 'correct' : 'option-wrong') : choice !== null && i === 1 ? 'correct' : ''} onClick={() => pick(i)} key={i}>
          <b>{['الف', 'ب', 'ج', 'د'][i]}</b><span>{faNum(x, 2)}</span>
        </button>
      ))}
    </div>

    {choice !== null && (
      <div className={`drill-feedback${choice === 1 ? ' is-right' : ' is-wrong'}`}>
        <p>{choice === 1 ? 'درست! ' : 'پاسخ دقیق گزینهٔ «ب» بود. '}ترفند ذهنی: <span dir="ltr">{faTime(a)}</span>×<span dir="ltr">{toPersianDigits(b)}</span> را ساده کنید و سپس بر <span dir="ltr">{faNum(c, 1)}</span> تقسیم کنید.</p>
        <button type="button" className="ep-btn-primary" onClick={() => { setNum(num + 1); setChoice(null); setLeft(60); E(50); }}>تمرین بعدی <ArrowLeft size={14} /></button>
      </div>
    )}
  </article>;
}

function FlaskIcon() {
  return <Sparkles size={12} />;
}

function Triage() {
  const [score, S] = useState(0);
  const [remaining, R] = useState(10);
  const [done, D] = useState(false);
  useEffect(() => {
    if (done || remaining <= 0) { if (remaining <= 0) D(true); return; }
    const id = window.setTimeout(() => R(v => v - 1), 1000);
    return () => clearTimeout(id);
  }, [remaining, done]);
  const decide = (v: number) => {
    if (!done) return;
    S(score + v);
    D(false);
    R(10);
  };
  return <article className="card speed-card triage-card">
    <div className="engine-card-top">
      <span className="ep-pill"><Clock size={12} />تریاژ سریع · نمرهٔ منفی هر پاسخ غلط: <bdi dir="ltr">−⅓</bdi></span>
      <div className="hud"><span className="hud-stat"><small>امتیاز تصمیم</small><b dir="ltr">{score < 0 ? `−${toPersianDigits(Math.abs(score))}` : toPersianDigits(score)}</b></span></div>
    </div>
    <div className="triage-head">
      <div>
        <h2>آیا این پرسش را اکنون حل می‌کنید؟</h2>
        <p>فقط در ۱۰ ثانیه تصمیم بگیرید: همین حالا حل کنید، به دور دوم بسپارید یا رد شوید.</p>
      </div>
      <RingTimer progress={(10 - remaining) / 10} label={`شمارش معکوس ${toPersianDigits(remaining)} ثانیه`}>
        {done ? '۰' : toPersianDigits(remaining)}<small>ثانیه</small>
      </RingTimer>
    </div>
    <div className="triage-question-wrap">
      <div className={`triage-question ${done ? 'revealed' : ''}`}>جسمی از سکون با شتاب ثابت حرکت می‌کند. جابه‌جایی آن در ۴ ثانیهٔ نخست چقدر است؟</div>
      <div className="triage-mask" aria-hidden={done}><b><Lock size={13} />پرسش تا پایان شمارش پنهان است</b><span>تصمیم سریع بگیرید: حل، دور دوم یا رد</span></div>
    </div>
    <div className="triage-options">
      {([['حل فوری (✓)', 1, 'triage-now'], ['دور دوم (×)', 0, 'triage-later'], ['رد شدن (−)', -1, 'triage-skip']] as Array<[string, number, string]>).map(([x, v, cls]) => (
        <button type="button" disabled={!done} key={x} className={cls} onClick={() => decide(v)}>{x}</button>
      ))}
    </div>
    {done && (
      <div className="triage-reveal">
        <p>جسمی از سکون با شتاب ثابت در ۴ ثانیه جابه‌جا می‌شود؛ با <bdi dir="ltr">Δx = ½at²</bdi> جابه‌جایی چهار برابر جابه‌جایی ثانیهٔ نخست است.</p>
        <span className="ep-pill is-accent">پاسخ تکمیلی · گزینهٔ «چهار برابر»</span>
      </div>
    )}
    <div className="negative-score" role="meter" aria-valuemin={-10} aria-valuemax={10} aria-valuenow={score} aria-label="امتیاز تصمیم">
      <span>امتیاز تصمیم</span>
      <strong>{score < 0 ? `−${toPersianDigits(Math.abs(score))}` : toPersianDigits(score)}</strong>
      <div className="decision-meter" dir="ltr"><i className={score < 0 ? 'is-neg' : ''} style={{width: `${Math.min(50, Math.abs(score) * 8)}%`}} /></div>
      <small>میانه = تصمیم خنثی · چپ = جریمه · راست = پاداش</small>
    </div>
    <div className="engine-actions" style={{justifyContent: 'flex-end'}}>
      <button type="button" className="ep-btn-secondary tiny" style={{margin: 0}} onClick={() => { D(false); R(10); S(0); }}><RotateCcw size={13} />شروع دوباره</button>
    </div>
  </article>;
}

function Telemetry() {
  const activeChapter = useActiveChapter();
  const [subject, U] = useState('فیزیک');
  const [history, H] = useState<any[]>([]);
  const timer = useSplitTimer(activeChapter?.chapterId || 'فصل فعال', subject);
  const budget = subject === 'فیزیک' ? 77 : subject === 'شیمی و زیست‌شناسی' ? 60 : 105;
  const targetSplit = subject === 'فیزیک' ? [25, 32, 20] : subject === 'شیمی و زیست‌شناسی' ? [20, 25, 15] : [35, 45, 25];
  const refresh = () => db.table('telemetrySessions').orderBy('timestamp').reverse().limit(12).toArray().then(H).catch(() => {});
  useEffect(() => { refresh(); }, [subject]);
  const save = async () => { await timer.save('درجریان'); await refresh(); timer.reset(); };
  const avg = (key: 'readingSec' | 'setupSec' | 'calcSec' | 'totalSec') =>
    history.length ? Math.round(history.reduce((a, x) => a + x[key], 0) / history.length) : 0;
  const phasesFa = timer.phases;
  const avgKeys = ['readingSec', 'setupSec', 'calcSec'] as const;
  const slowest = avgKeys.map((k, i) => ({i, over: avg(k) - targetSplit[i]})).sort((a, b) => b.over - a.over)[0];
  const advice = !history.length
    ? 'پس از نخستین جلسهٔ زمان‌سنج، اینجا تفاوت زمان شما با هدف کنکور و توصیهٔ اختصاصی نمایش داده می‌شود.'
    : slowest.over > 0
      ? `بیشترین فاصلهٔ شما با هدف کنکور در «${phasesFa[slowest.i]}» است (${toPersianDigits(slowest.over)} ثانیه کندتر از هدف)؛ این مرحله را در جلسه‌های بعد کوتاه‌تر کنید.`
      : 'هر سه مرحله در محدودهٔ هدف کنکور است؛ همین ریتم را در تست‌های زمان‌دار حفظ کنید.';
  return <article className="card speed-card telemetry-card">
    <div className="engine-card-top">
      <span className="ep-pill"><Activity size={12} />زمان‌سنج تفکیکی · ذخیره‌شده روی دستگاه</span>
      <label className="tb-select">
        <span>درس</span>
        <select aria-label="انتخاب درس" value={subject} onChange={e => U(e.target.value)}>
          <option>فیزیک</option><option>شیمی و زیست‌شناسی</option><option>ریاضی</option>
        </select>
      </label>
    </div>
    <h2>سنجش زمان تفکیکی</h2>
    <p>میانگین پیشنهادی برای هر پرسش: <b dir="ltr">{toPersianDigits(budget)}</b> ثانیه · مرحلهٔ فعال: <b style={{color: 'var(--ink)'}}>{phasesFa[timer.phase]}</b></p>
    <div className="telemetry">
      {phasesFa.map((x, i) => (
        <div key={x}>
          <span>{x}</span>
          <strong>{toPersianDigits(timer.times[i])} ثانیه</strong>
          <i style={{width: `${Math.min(100, timer.times[i] / budget * 100)}%`}} />
          <small className="telemetry-target">هدف: <bdi dir="ltr">{toPersianDigits(targetSplit[i])}</bdi> ثانیه</small>
        </div>
      ))}
    </div>
    <div className="solver-timer">
      <strong>{phasesFa[timer.phase]}</strong>
      <span className="timer-sec">· <span dir="ltr">{toPersianDigits(timer.times[timer.phase])}</span> ثانیه</span>
      <button type="button" className="ep-btn-primary tiny" onClick={() => timer.setRunning(!timer.running)}>{timer.running ? 'توقف' : 'آغاز'} زمان‌سنج</button>
      <button type="button" className="ep-btn-secondary tiny" onClick={timer.next}>مرحلهٔ بعدی</button>
      <button type="button" className="ep-btn-secondary tiny" onClick={save}>ذخیرهٔ جلسه</button>
    </div>

    <h3>میانگین شما در برابر هدف کنکور</h3>
    <div className="telemetry-chart" role="img" aria-label="نمودار مقایسهٔ میانگین زمان شما با هدف کنکور">
      {avgKeys.map((k, i) => {
        const mine = avg(k), target = targetSplit[i];
        const max = Math.max(mine, target, 1);
        return <div className="tc-row" key={k}>
          <span className="tc-label">{phasesFa[i]}</span>
          <div className="tc-bars">
            <div className="tc-bar tc-you"><span className="tc-track"><i style={{width: mine ? `${(mine / max) * 100}%` : '0%'}} /></span><b>{toPersianDigits(mine)} ثانیه</b></div>
            <div className="tc-bar tc-target"><span className="tc-track"><i style={{width: `${(target / max) * 100}%`}} /></span><b>{toPersianDigits(target)} ثانیه</b></div>
          </div>
          <span className={`tc-delta${mine > target ? ' is-over' : ''}`}>{history.length ? (mine > target ? `+${toPersianDigits(mine - target)}` : 'در هدف') : '—'}</span>
        </div>;
      })}
      <div className="tc-legend"><span><i className="dot-you" />زمان شما</span><span><i className="dot-target" />هدف کنکور</span></div>
    </div>
    <p className="advice"><Lightbulb size={14} />{advice}</p>

    <h3>جلسه‌های اخیر</h3>
    <div className="session-list">
      {history.length
        ? history.map((x, i) => (
          <div key={x.id || i}>
            <span>{x.subject} · {x.chapterId}</span>
            <b>{toPersianDigits(x.totalSec)} ثانیه</b>
            <small>{new Date(x.timestamp).toLocaleDateString('fa-IR')}</small>
          </div>
        ))
        : <p>هنوز جلسه‌ای ذخیره نشده است.</p>}
    </div>
    <div className="engine-actions" style={{justifyContent: 'flex-end'}}>
      <button type="button" className="ep-btn-secondary tiny" style={{margin: 0}} onClick={() => { db.table('telemetrySessions').clear().then(refresh).catch(() => {}); }}>پاک‌سازی تاریخچه</button>
    </div>
  </article>;
}

function formatFsrsInterval(ms: number) {
  return fmtInterval(ms, toPersianDigits);
}

const DECKS = [
  {front: 'همواره، همهٔ آنزیم‌ها درون یاخته فعال‌اند.', formula: '', back: 'این گزاره نادرست است؛ کارکرد آنزیم به دما، پی‌اچ و محیط وابسته است.', trap: 'همواره', link: 'تنظیم عصبی'},
  {front: 'رابطهٔ انرژی جنبشی', formula: 'E_k = \\frac{1}{2} m v^2', back: 'انرژی جنبشی با مربع سرعت متناسب است؛ با دو برابر شدن سرعت، چهار برابر می‌شود.', trap: 'مربع سرعت', link: 'کار و انرژی'},
  {front: 'در شرایط یکسان، افزایش دما سرعت واکنش را افزایش می‌دهد.', formula: '', back: 'در بازهٔ معمول، افزایش دما تعداد برخوردهای مؤثر را بیشتر می‌کند.', trap: 'در شرایط یکسان', link: 'سرعت واکنش'},
];
const CATEGORIES = [
  {key: 'عبارات زیست', offset: 0},
  {key: 'حفظیات شیمی', offset: 1},
  {key: 'فرمول‌نامه بصری', offset: 2},
];

function Review({category, setCategory, rating, setRating}: {category: string; setCategory: (v: string) => void; rating: string; setRating: (v: string) => void}) {
  const [revealed, V] = useState(false);
  const [cardIndex, CI] = useState(0);
  const [due, DU] = useState(3);
  const [card, CA] = useState<Card>(createEmptyCard());
  const [reviewCount, RC] = useState(0);
  const [loading, LOAD] = useState(true);
  const [seen, SEEN] = useState<number[]>([]);
  const [dueIndices, DI] = useState<number[]>([0, 1, 2]);
  const scheduler = useMemo(() => fsrs(), []);
  const ratingRef = useRef('');
  useEffect(() => { ratingRef.current = rating; }, [rating]);
  const cardId = `vault:${category}:${cardIndex}`;

  useEffect(() => {
    let live = true;
    LOAD(true);
    ratingRef.current = '';
    db.table('reviews').toArray().then(rows => {
      if (!live) return;
      const ids = [0, 1, 2].map(i => `vault:${category}:${i}`);
      const latest = ids.map(id => rows.filter((x: any) => x.cardId === id).sort((a: any, b: any) => b.id - a.id)[0]);
      const dueIds = latest.map((r, i) => (!r || r.due <= Date.now() ? i : -1)).filter(i => i >= 0);
      DU(dueIds.length);
      DI(dueIds);
      RC(latest.filter(Boolean).length);
      const first = dueIds[0] ?? 0;
      CI(first);
      const saved = latest[first] as any;
      CA(saved?.fsrsCard || createEmptyCard(new Date()));
      LOAD(false);
    }).catch(() => LOAD(false));
    return () => { live = false; };
  }, [category]);
  useEffect(() => { V(false); SEEN([]); }, [category]);

  const previews = scheduler.repeat(card, new Date());
  const ratings = [[RATING_LABELS[0], Rating.Again, 'r-again'], [RATING_LABELS[1], Rating.Hard, 'r-hard'], [RATING_LABELS[2], Rating.Good, 'r-good'], [RATING_LABELS[3], Rating.Easy, 'r-easy']] as const;
  const offset = CATEGORIES.find(c => c.key === category)?.offset ?? 0;
  const item = DECKS[(cardIndex + offset) % 3];

  const commit = (label: string, ratingValue: Rating) => {
    const result = scheduler.repeat(card, new Date());
    const scheduled = result[ratingValue as Exclude<Rating, Rating.Manual>];
    const nextCard = scheduled.card;
    setRating(label);
    db.table('reviews').add({
      cardId, due: nextCard.due.getTime(), rating: label, state: nextCard.state,
      stability: nextCard.stability, difficulty: nextCard.difficulty, fsrsCard: nextCard, reviewedAt: Date.now(),
    }).then(() => {
      const nextSeen = [...seen, cardIndex];
      SEEN(nextSeen);
      const next = dueIndices.find(i => !nextSeen.includes(i));
      RC(v => v + 1);
      DU(v => Math.max(0, v - 1));
      if (next !== undefined) {
        setRating('');
        CI(next);
        db.table('reviews').where('cardId').equals(`vault:${category}:${next}`).last().then((saved: any) => CA(saved?.fsrsCard || createEmptyCard(new Date())));
      } else DU(0);
      V(false);
    }).catch(() => {});
  };

  // Keyboard: 1–4 rate the revealed card, Space reveals it (only when focus is not in a field or button).
  const commitRef = useRef<(i: number) => void>(() => {});
  commitRef.current = i => { if (revealed && due > 0 && !loading) commit(ratings[i][0], ratings[i][1]); };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) return;
      const idx = ratingIndexForKey(e.key);
      if (idx !== null && revealed) { e.preventDefault(); commitRef.current(idx); return; }
      if (e.key === ' ' && (!target || target === document.body || target.tagName === 'BODY')) { e.preventDefault(); V(v => !v); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [revealed]);

  // retention curve (reviewCount pushes the curve up)
  const retPts = Array.from({length: 13}, (_, i) => {
    const x = i / 12;
    const y = Math.min(0.94, 0.42 + reviewCount * 0.035 + 0.5 * (1 - Math.exp(-3.2 * x)) * (0.45 + Math.min(0.55, reviewCount * 0.06)));
    return {x: 34 + 270 * x, y: 112 - 84 * y, v: y};
  });
  const retLine = retPts.map((p, i) => `${i ? 'L' : 'M'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
  const retArea = `${retLine} L 304 112 L 34 112 Z`;

  return <div className="vault-layout">
    <article className="card speed-card vault-main">
      <div className="subswitch" style={{margin: 0, alignSelf: 'flex-start'}} role="tablist" aria-label="دستهٔ کارت‌ها">
        {CATEGORIES.map(c => (
          <button type="button" role="tab" aria-selected={c.key === category} key={c.key} className={c.key === category ? 'active' : ''} onClick={() => setCategory(c.key)}>{c.key}</button>
        ))}
      </div>
      {due === 0 && !loading
        ? <div className="vault-complete">
            <span>✓</span>
            <h2>مرور امروز به پایان رسید</h2>
            <p>کارت‌های سررسیدشده را مرور کردید؛ زمان‌بندی بعدی در حافظهٔ همین دستگاه ثبت شد.</p>
            <span className="ep-pill"><CheckCircle2 size={12} />همهٔ کارت‌های امروز زمان‌بندی شدند</span>
          </div>
        : <>
            <div className="engine-card-top">
              <div className="badge-row">
                <span className="ep-pill">کارت {toPersianDigits(cardIndex + 1)} از ۳</span>
                <span className="due-chip"><Clock size={12} />سررسید امروز {toPersianDigits(due)} کارت</span>
              </div>
              <span className="vault-hint"><RotateCw size={12} />روی کارت بزن تا برگردد</span>
            </div>

            <div className={`flip-card${revealed ? ' is-flipped' : ''}`} onClick={() => V(!revealed)} role="button" tabIndex={0}
              aria-label={revealed ? 'نمایش صورت کارت' : 'برگرداندن کارت و نمایش پاسخ'}
              onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); V(!revealed); } }}>
              <div className="flip-inner">
                <div className="flip-face flip-front">
                  <span className="flip-tag">صورت سؤال</span>
                  {item.formula
                    ? <div className="vault-math" dir="ltr" dangerouslySetInnerHTML={{__html: renderSafeMath(item.formula)}} />
                    : <h2>{item.front}</h2>}
                  {item.formula && <p className="flip-sub">{item.front}</p>}
                  <p className="flip-note">پاسخ را در ذهن بازیابی کن، سپس کارت را برگردان.</p>
                  <span className="trap-text">واژهٔ دام: <mark>{item.trap}</mark></span>
                </div>
                <div className="flip-face flip-back">
                  <span className="flip-tag">پاسخ</span>
                  <h3>{item.back}</h3>
                  <p className="flip-link">پیوند ترکیبی: <b>{item.link}</b></p>
                  <span className="flip-hint">برای دیدن صورت سؤال دوباره بزن</span>
                </div>
              </div>
            </div>

            {revealed && <>
              <p className="rating-hint">بر اساس کیفیت بازیابی، فاصلهٔ مرور بعدی را انتخاب کنید.</p>
              <div className="review-buttons">
                {ratings.map(([label, value, cls]) => {
                  const preview = previews[value as Exclude<Rating, Rating.Manual>];
                  const interval = formatFsrsInterval(preview.card.due.getTime() - Date.now());
                  return (
                    <button type="button" key={label} className={`${cls}${rating === label ? ' selected' : ''}`} onClick={() => commit(label, value)}>
                      <strong>{label}</strong><small>{interval}</small>
                    </button>
                  );
                })}
              </div>
              <p className="shortcut-legend" aria-label="میان‌برهای صفحه‌کلید">
                <span><kbd>۱</kbd> دوباره</span><span><kbd>۲</kbd> سخت</span><span><kbd>۳</kbd> خوب</span><span><kbd>۴</kbd> عالی</span><span><kbd>Space</kbd> نمایش پاسخ</span>
              </p>
            </>}
          </>}
    </article>

    <aside className="card vault-status">
      <span className="tb-side-tag"><Layers size={13} />وضعیت حافظهٔ بلندمدت</span>
      <div className="due-total"><strong>{toPersianDigits(due)}</strong><span>کارت سررسید امروز</span></div>
      <div className="retention">
        <svg viewBox="0 0 320 140" role="img" aria-label="برآورد ماندگاری آموخته‌ها">
          <defs>
            <linearGradient id="retFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="var(--amber)" stopOpacity=".26" />
              <stop offset="1" stopColor="var(--amber)" stopOpacity=".02" />
            </linearGradient>
          </defs>
          {[28, 56, 84, 112].map(y => <line key={y} x1="34" y1={y} x2="304" y2={y} stroke="var(--lab-grid)" strokeWidth="1" />)}
          <line x1="34" y1="112" x2="304" y2="112" stroke="var(--lab-axis)" strokeWidth="1.4" />
          <line x1="34" y1="112" x2="34" y2="26" stroke="var(--lab-axis)" strokeWidth="1.4" />
          <path d={retArea} fill="url(#retFill)" />
          <path d={retLine} fill="none" stroke="var(--amber)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
          {[0, 0.25, 0.5, 0.75, 1].map(f => (
            <text key={f} x={34 + 270 * f} y="128" textAnchor="middle" direction="ltr" style={{fontSize: 10, fill: 'var(--muted)'}}>{toPersianDigits(Math.round(f * 30))}</text>
          ))}
          {[0, 0.5, 1].map(f => (
            <text key={f} x="28" y={112 - 84 * f + 3} textAnchor="end" direction="ltr" style={{fontSize: 10, fill: 'var(--muted)'}}>{toPersianDigits(Math.round(f *100))}٪</text>
          ))}
          <circle cx={retPts[12].x} cy={retPts[12].y} r="4.5" fill="var(--amber)" stroke="var(--surface)" strokeWidth="2" />
          <text x="304" y="22" textAnchor="end" style={{fontSize: 10.5, fontWeight: 800, fill: 'var(--amber-ink)'}}>پیش‌بینی {toPersianDigits(Math.round(retPts[12].v * 100))}٪</text>
        </svg>
        <small>برآورد ماندگاری آموخته‌ها در ۳۰ روز آینده</small>
      </div>
      <p>زمان‌بندی مرور با الگوریتم محلی فاصله‌گذاری تطبیقی تنظیم می‌شود و داده‌ها در همین دستگاه می‌مانند.</p>
    </aside>
  </div>;
}

export {default as MapPage} from './KnowledgeMap';
