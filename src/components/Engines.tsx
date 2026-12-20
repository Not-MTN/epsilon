'use client';
import {useEffect, useMemo, useState, type CSSProperties} from 'react';
import {useSearchParams, useRouter, usePathname} from 'next/navigation';
import dynamic from 'next/dynamic';
import {
  Lightbulb, ChevronDown, ArrowLeft, ArrowRight, Info, Play, Pause, RotateCcw,
  ScanLine, BookOpen, GraduationCap, Activity, ListChecks,
} from 'lucide-react';
import {createEmptyCard, fsrs, Rating, type Card} from 'ts-fsrs';
import {renderSafeMath} from '@/lib/math';
import {lessonDemos, textbookDemos, solverDemos, rubricDemos} from '@/data/demos';
import {db, saveProfileRecord} from './AppShell';
import {useSplitTimer} from '@/hooks/useSplitTimer';
import {chapters, type Track} from '@/data/curriculum-graph';
import {toPersianDigits} from '@/lib/persian';
import {resolveChapter, normalizePersianText} from '@/lib/core';
import {publishSync} from '@/lib/crossTab';

const EmbeddedLab = dynamic(() => import('@/components/labs/LabSuite'), {ssr: false});

function Formula({value}: {value: string}) {
  return <span dir="ltr" className="math" dangerouslySetInnerHTML={{__html: renderSafeMath(value)}} />;
}

function useActiveChapter() {
  const params = useSearchParams(), router = useRouter(), pathname = usePathname();
  const [track, ST] = useState<Track>('math'), [profileActive, PA] = useState(''), [ready, READY] = useState(false);
  useEffect(() => {
    db.profiles.toCollection().first().then((p: any) => {
      if (p?.track) ST(p.track);
      if (p?.active) PA(p.active);
      READY(true);
    }).catch(() => READY(true));
  }, []);
  const requested = params.get('chapter') || profileActive;
  const id = resolveChapter(requested, track, chapters);
  useEffect(() => {
    if (!ready) return;
    if (requested !== id && id) router.replace(`${pathname}?chapter=${encodeURIComponent(id)}`);
  }, [ready, requested, id, router, pathname]);
  const chapter = chapters.find(c => c.id === id);
  return chapter ? {...chapter, chapterId: chapter.id} : undefined;
}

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
        return <span key={label} style={{display: 'flex', alignItems: 'center'}}>
          <button type="button" role="tab" aria-selected={cur} className={`lsn-step${cur ? ' current' : done ? ' done' : ''}`} onClick={() => onStep(i)}>
            <i>{toPersianDigits(n)}</i><span className="lsn-step-label">{label}</span>
          </button>
          {i < 4 && <span className="lsn-link" aria-hidden="true" style={{'--fill': done ? 1 : 0} as CSSProperties} />}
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

  useEffect(() => {
    const m = chapters.find(c => c.id === chapterKey);
    if (!m) return;
    const idx = lessonDemos.findIndex(d => m.title.includes(d.title) || d.title.includes(m.subject));
    if (idx >= 0) setSelected(idx);
  }, [chapterKey]);

  useEffect(() => { setNoteOpen(false); setCheck(false); }, [selected]);

  const data = lessonDemos[selected % lessonDemos.length];
  const [index, setIndex] = useState(0);
  const stepLabels = ['حدس اولیه', 'کاوش تعاملی', 'رابطهٔ ریاضی', 'تمرین و تثبیت', 'جمع‌بندی'];
  const go = (n: number) => setIndex(Math.max(0, Math.min(4, n)));

  return <div className="ws">
    <LessonHeader chapterId={chapterKey} index={index} onStep={go} />
    <div className="lsn-grid">
      {/* Right column (5/12): lesson narrative */}
      <article className="lsn-narrative lsn-card">
        <span className="lsn-eyebrow">{stepLabels[index]} · گام {toPersianDigits(index + 1)} از ۵</span>
        <h2>{data.title}</h2>
        <p className="lsn-body">{data.intuition}</p>
        {data.formula && <div className="lsn-formula"><Formula value={data.formula} /></div>}
        <button type="button" className="lsn-note-btn" aria-expanded={noteOpen} onClick={() => setNoteOpen(o => !o)}>
          <span style={{display: 'inline-flex', alignItems: 'center', gap: 8}}><Lightbulb size={15} />نکته خط‌به‌خط کتاب درسی</span>
          <ChevronDown size={16} />
        </button>
        {noteOpen && <p className="lsn-note-body">{data.bookNote}</p>}
        <div className="lsn-curiosity">
          <strong><Info size={13} />حدس مفهومی</strong>
          <p>{data.question}</p>
          {check
            ? <p className="lsn-answer">{data.answer}</p>
            : <button type="button" className="btn btn-mini" style={{alignSelf: 'flex-start'}} onClick={() => setCheck(true)}>دیدن پاسخ</button>}
        </div>
        <div className="lsn-actions">
          <button type="button" className="btn" disabled={index === 0} onClick={() => go(index - 1)}><ArrowRight size={14} />پیشین</button>
          <button type="button" className="btn btn-primary" disabled={index === 4} onClick={() => go(index + 1)}>ادامهٔ درس<ArrowLeft size={14} /></button>
        </div>
      </article>

      {/* Left column (7/12): embedded interactive experiment */}
      <div className="lsn-stage">
        <EmbeddedLab embedded initial={data.embeddedLab || 'physics'} />
        <div className="lsn-card" style={{padding: '14px 16px', gap: 10}}>
          <span className="lsn-eyebrow" style={{background: 'var(--mint-soft)', color: 'var(--mint-ink)'}}>گام‌های حل · مسیر پیشنهادی</span>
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
export function LabPage() {
  const activeChapter = useActiveChapter();
  return <div className="ws">
    <div className="page-bar">
      <div className="page-bar-title">
        <h1>آزمایشگاه مجازی</h1>
        <span className="page-sub">با سه شبیه‌سازی تعاملی، مفهوم را با آزمایش کشف کنید.</span>
      </div>
      <div className="page-bar-tools">
        <span className="chapter-pill" title={activeChapter?.title}><i /><span>فصل فعال · {activeChapter?.title || 'فصل آغازین'}</span></span>
      </div>
    </div>
    <EmbeddedLab />
  </div>;
}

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

  return <div className="ws">
    <div className="page-bar">
      <div className="page-bar-title">
        <h1>کتاب درسی</h1>
        <span className="page-sub">متن را بخوانید، دام‌ها را بررسی کنید و میان فصل‌ها پیوند بزنید.</span>
      </div>
      <div className="page-bar-tools">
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
          <div>
            <span className="demo-tag">{item.tag}</span>
            <h2>{item.title}</h2>
          </div>
          <select aria-label="انتخاب فصل نمونه" value={sel} onChange={e => { S(Number(e.target.value)); I(null); }}>
            {textbookDemos.map((t, i) => <option key={t.id} value={i}>{t.title}</option>)}
          </select>
        </div>

        {mode === 'پیوندهای ترکیبی' ? <>
          <p className="tb-lead">این فصل با مفاهیم زیر پیوند دارد. هر مورد را برای دیدن توضیح و رفتن به فصل انتخاب کنید.</p>
          <div className="cross-link-list">
            {item.links.map(link => (
              <button type="button" key={link} className={inspector?.phrase === link ? 'selected' : ''}
                onClick={() => I({phrase: link, kind: 'نکته ترکیبی', chapter: link, explanation: `این مفهوم با «${item.title}» ارتباط دارد؛ دانستن پیش‌نیاز آن، فهم دقیق‌تر و پاسخ‌گویی ترکیبی را آسان می‌کند.`})}>
                {link}<span>پیوند میان‌فصلی</span>
              </button>
            ))}
          </div>
        </> : <>
          {mode === 'تله‌های خط‌به‌خط' && <div className="trap-list">
            {terms.map((term, i) => <button type="button" key={term} onClick={() => inspect(term)}><b>{toPersianDigits(i + 1)}.</b> «{term}» <span>بازکردن نکته</span></button>)}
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
            <span style={{display: 'inline-flex', alignItems: 'center', gap: 6}}><ListChecks size={14} />فعالیت کتاب درسی</span>
            <b>{activity ? '−' : '＋'}</b>
          </button>
          {activity && <div className="activity-body">
            <p>گام {toPersianDigits(step + 1)} از {toPersianDigits(3)} · یک نمونه را از مشاهده تا نتیجه دنبال کنید.</p>
            <ol>
              <li className={step >= 0 ? 'revealed' : ''}>متن و شرط‌های مسئله را مشخص کنید.</li>
              <li className={step >= 1 ? 'revealed' : ''}>مفهوم یا رابطهٔ مرتبط را انتخاب کنید.</li>
              <li className={step >= 2 ? 'revealed' : ''}>نتیجه را با قیدهای کتاب بسنجید.</li>
            </ol>
            <button type="button" className="soft-button" onClick={() => ST((step + 1) % 3)}>نمایش گام بعدی</button>
          </div>}
        </div>
      </article>

      <aside className="card tb-side" aria-live="polite">
        <div className="demo-tag" style={{alignSelf: 'flex-start'}}><BookOpen size={12} />بازرس نکته و پیوند</div>
        {inspector ? <>
          <span className={`inspector-kind ${inspector.kind === 'نکته ترکیبی' ? 'kind-combined' : ''}`}>{inspector.kind}</span>
          <h3>«{inspector.phrase}»</h3>
          <p>{inspector.explanation}</p>
          {inspector.chapter && <button type="button" className="primary" onClick={() => gotoChapter(inspector.chapter!)}>رفتن به فصل مرتبط ←</button>}
        </> : <div className="inspector-empty">
          <span>◇</span>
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

/* ================================================================== */
/*  /solver                                                            */
/* ================================================================== */
export function SolverPage() {
  const activeChapter = useActiveChapter();
  const [stage, ST] = useState(0);
  const [playing, P] = useState(false);
  const [fast, F] = useState(false);
  const [prediction, PR] = useState<number | null>(null);
  const [answered, ANS] = useState<number | null>(null);
  const [showAll, SA] = useState(false);
  const [rapid, R] = useState(false);
  const [problem, QP] = useState(0);
  const timer = useSplitTimer(activeChapter?.id || 'بدون فصل', 'ریاضی');
  const q = solverDemos[problem];
  const labels = ['۱. تجسم مسئله', '۲. تله تستی', '۳. تبدیل به روش سریع', '۴. سرعت ۴۵ ثانیه'];

  useEffect(() => {
    if (!playing) return;
    if (stage === 1 && prediction === null) { P(false); return; }
    const id = window.setTimeout(() => {
      if (stage >= 3) { P(false); return; }
      ST(stage + 1);
      if (stage + 1 === 1 && prediction === null) P(false);
    }, fast ? 1100 : 1700);
    return () => clearTimeout(id);
  }, [playing, stage, fast, prediction]);

  const clauses = q.prompt.split(/(?<=[.؟!])\s*/).filter(Boolean);
  const why = (i: number) => {
    if (i === q.answer) return q.proof;
    if (q.id === 's1') return [
      'تناسب خطی انرژی با سرعت را فرض کرده‌اید؛ انرژی جنبشی با مربع سرعت تغییر می‌کند.',
      'نسبت سرعت را درست گرفته‌اید، اما باید آن را به توان دو برسانید.',
      'رابطه را وارونه کرده‌اید؛ با افزایش سرعت، انرژی جنبشی کاهش نمی‌یابد.',
    ][i] || 'این گزینه با نسبت مربع سرعت سازگار نیست.';
    return [
      'اختلاف مختصات را برعکس تقسیم کرده‌اید؛ شیب برابر تغییر عمودی بر تغییر افقی است.',
      'این مقدار از تقسیم جابه‌جایی عمودی بر افقی به‌دست نمی‌آید.',
      'ضرب مختصات، شیب خط را نشان نمی‌دهد.',
    ][i] || 'این گزینه با تعریف شیب سازگار نیست.';
  };
  const choose = (i: number) => {
    ANS(i);
    if (stage === 1) { PR(i); P(true); }
  };
  const goStage = (i: number) => {
    ST(i);
    if (i === 1 && prediction === null) P(false);
    ANS(null);
  };
  const nextStep = () => {
    if (stage === 3) { ST(0); PR(null); ANS(null); QP((problem + 1) % solverDemos.length); SA(false); }
    else goStage(stage + 1);
  };

  return <div className="ws" style={{maxWidth: 1120}}>
    <div className="page-bar">
      <div className="page-bar-title">
        <h1>تست و حل متحرک</h1>
        <span className="page-sub">از تصویرسازی مسئله تا میانبر، گام‌به‌گام پیش بروید.</span>
      </div>
      <div className="page-bar-tools">
        <span className="chapter-pill" title={activeChapter?.title}><i /><span>فصل فعال · {activeChapter?.title || 'فصل آغازین'}</span></span>
      </div>
    </div>

    <div className="solver-timeline">
      <div className="solver-steps" role="tablist" aria-label="مراحل حل">
        <div className="subswitch" style={{margin: 0, border: 0, boxShadow: 'none', padding: 0, background: 'transparent', flexWrap: 'nowrap', width: 'auto', maxWidth: 'none'}}>
          {labels.map((x, i) => (
            <button type="button" role="tab" aria-selected={i === stage} key={x} className={i === stage ? 'active' : ''} onClick={() => goStage(i)}>{x}</button>
          ))}
        </div>
      </div>
      <div className="autoplay-controls">
        <button type="button" className="btn btn-mini" onClick={() => P(!playing)}>
          {playing ? <Pause size={13} /> : <Play size={13} />}{playing ? 'توقف' : 'پخش خودکار'}
        </button>
        <button type="button" className="speed-pill" onClick={() => F(!fast)} aria-label="سرعت پخش">{fast ? '۱٫۵×' : '۱×'}</button>
      </div>
    </div>

    <article className="card solver-card">
      <div className="engine-card-top">
        <div className="demo-tag">{q.tag} · دشواری متوسط</div>
        <div className="mode-switch" role="tablist" aria-label="روش حل">
          <button type="button" role="tab" aria-selected={!rapid} className={!rapid ? 'selected' : ''} onClick={() => R(false)}>روش تشریحی نهایی</button>
          <button type="button" role="tab" aria-selected={rapid} className={rapid ? 'selected' : ''} onClick={() => R(true)}>میانبر کنکوری</button>
        </div>
      </div>

      <h2>{q.title}</h2>
      <div className="clause-prompt">
        {clauses.map((clause, i) => <span className={stage >= i ? 'clause-lit' : ''} key={`${i}-${clause}`}>{clause} </span>)}
      </div>

      <div className="solver-timer">
        <strong>{timer.phases[timer.phase]}</strong>
        <span>· {toPersianDigits(timer.times[timer.phase])} ثانیه</span>
        <button type="button" className="soft-button" onClick={() => timer.setRunning(!timer.running)}>{timer.running ? 'توقف زمان‌سنج' : 'شروع زمان‌سنج'}</button>
        <button type="button" className="soft-button" onClick={() => { timer.next(); if (timer.phase === 2) timer.save('درست'); }}>گام بعدی</button>
        <span style={{marginInlineStart: 'auto'}}>مرحلهٔ {toPersianDigits(timer.phase + 1)} از {toPersianDigits(3)}</span>
      </div>

      <div className="morph-card">
        <div className="morph-head">
          <strong>{rapid ? 'میانبر سریع کنکوری' : 'روش تشریحی نهایی'}</strong>
          <span className="morph-hint">{rapid ? 'کوتاه‌ترین مسیر تا پاسخ درست' : 'گام‌های کامل برای گرفتن نمرهٔ برگه'}</span>
        </div>
        <div className="morph-body" key={`${problem}-${rapid}-${stage}`}>
          <p>{stage === 0
            ? 'داده‌ها و خواسته را از متن جدا کنید.'
            : stage === 1
              ? (prediction === null ? 'پیش از دیدن تحلیل، گزینهٔ خود را انتخاب و دام آن را بررسی کنید.' : 'پیش‌بینی ثبت شد؛ ادامه بدهید تا کالبدشکافی هر ۴ گزینه را ببینید.')
              : stage === 2
                ? (rapid ? q.shortcut : q.proof)
                : 'اکنون روش را در زمان هدف ۴۵ ثانیه مرور کنید.'}</p>
          {stage === 2 && <small>{rapid ? 'میانبر: بدون محاسبهٔ کامل، الگو را بشناسید.' : 'روش تشریحی: گام‌های قابل نمره‌گرفتن در برگه.'}</small>}
        </div>
      </div>

      {stage === 1 && prediction === null && (
        <div className="trap-alert">پخش در این گام مکث می‌کند؛ برای ادامه، یک گزینه را به‌عنوان پیش‌بینی برگزینید.</div>
      )}

      <div className="option-dissection">
        <div className="engine-card-top">
          <h3>کالبدشکافی هر ۴ گزینه</h3>
          <button type="button" className="soft-button" onClick={() => SA(!showAll)}>
            {showAll ? 'پنهان کردن تحلیل‌ها' : 'نمایش تحلیل هر ۴ گزینه'}
          </button>
        </div>
        <div className="option-list">
          {q.options.map((o, i) => (
            <button type="button" key={i}
              className={`dissection-option ${answered === i ? 'answer-picked' : ''} ${answered !== null || showAll ? (i === q.answer ? 'option-right' : 'option-wrong') : ''}`}
              onClick={() => choose(i)}>
              <b>{['الف', 'ب', 'ج', 'د'][i]}</b>
              <span>{o}</span>
              {(answered !== null || showAll) && <small>{why(i)}</small>}
            </button>
          ))}
        </div>
      </div>

      <div className="engine-actions">
        <button type="button" className="soft-button" onClick={() => { ST(Math.max(0, stage - 1)); P(false); }}>گام قبلی →</button>
        <button type="button" className="primary" onClick={nextStep}>{stage === 3 ? 'تمرین دوباره' : 'گام بعدی ←'}</button>
      </div>
    </article>
  </div>;
}

/* ================================================================== */
/*  /nahaei                                                            */
/* ================================================================== */
export function NahaeiPage() {
  const activeChapter = useActiveChapter();
  const [idx, I] = useState(0);
  const [answers, A] = useState(['', '', '']);
  const [submitted, S] = useState(false);
  const q = rubricDemos[idx];
  const steps = idx === 0
    ? [
        {prompt: 'قضیه را با واژهٔ کار خالص بیان کنید.', key: 'کار خالص', key2: 'برابر'},
        {prompt: 'کمیت تغییرکرده را مشخص کنید.', key: 'تغییر انرژی جنبشی', key2: 'اختلاف'},
        {prompt: 'شرط سامانه را ذکر کنید.', key: 'منزوی', key2: 'سامانه'},
      ]
    : [
        {prompt: 'منبع انرژی فرایند را بنویسید.', key: 'انرژی شیمیایی', key2: 'نور'},
        {prompt: 'رنگ‌دانهٔ جذب‌کنندهٔ نور را نام ببرید.', key: 'کلروفیل', key2: 'جذب'},
        {prompt: 'شرط لازم برای آغاز فرایند را ذکر کنید.', key: 'نور', key2: 'لازم'},
      ];
  const matched = steps.map((st, i) => {
    const answer = normalizePersianText(answers[i] || '');
    return [answer.includes(normalizePersianText(st.key)), answer.includes(normalizePersianText(st.key2))];
  });
  const complete = matched.map(v => v.every(Boolean));
  const score = matched.reduce((sum, v) => sum + v.filter(Boolean).length * 0.25, 0);
  const missingKeywords = steps.flatMap((st, i) => [...(!matched[i][0] ? [st.key] : []), ...(!matched[i][1] ? [st.key2] : [])]);
  const full = idx === 0
    ? ['کار خالص برابر تغییر انرژی جنبشی است.', 'تغییر انرژی جنبشی برابر اختلاف انرژی جنبشی پایانی و آغازین است.', 'این بیان برای سامانهٔ منزوی است.']
    : ['نور فراهم‌کنندهٔ انرژی شیمیایی فرایند است.', 'کلروفیل انرژی نور را جذب می‌کند.', 'وجود نور برای آغاز فتوسنتز لازم است.'];
  const fill = (missing: boolean) => {
    const next = [...full];
    if (missing) next[1] = idx === 0 ? 'تغییر انرژی جنبشی با کار خالص برابر است.' : 'کلروفیل انرژی نور را دریافت می‌کند.';
    A(next);
    S(true);
  };
  const pct = submitted ? Math.max(0, Math.min(100, (score / 1.5) * 100)) : 0;
  const R = 46;
  const C = 2 * Math.PI * R;

  return <div className="ws" style={{maxWidth: 1180}}>
    <div className="page-bar">
      <div className="page-bar-title">
        <h1>امتحان نهایی ۶۰٪</h1>
        <span className="page-sub">هر گام را جداگانه بنویسید؛ بازخورد بر پایهٔ کلیدواژه‌های پاسخ‌نامه است.</span>
      </div>
      <div className="page-bar-tools">
        <span className="chapter-pill" title={activeChapter?.title}><i /><span>فصل فعال · {activeChapter?.title || 'فصل آغازین'}</span></span>
      </div>
    </div>

    <div className="exam-grid">
      <article className="card exam-card">
        <div className="engine-card-top">
          <div className="demo-tag">{q.tag} · پایه دوازدهم</div>
          <span className="exam-score-badge">۱٫۵ نمره</span>
        </div>
        <h2>{q.title}</h2>
        <p className="question-line">{q.prompt}</p>

        {steps.map((st, i) => (
          <section className="answer-step" key={st.key}>
            <div className="step-top">
              <strong>گام {toPersianDigits(i + 1)} · {st.prompt}</strong>
              <span className={`step-status ${!submitted ? 'waiting' : complete[i] ? 'complete' : 'incomplete'}`}>
                {!submitted ? 'در انتظار بررسی' : complete[i] ? 'کامل +۰٫۵ نمره' : 'ناقص • کلیدواژه جاافتاده'}
              </span>
            </div>
            <textarea
              value={answers[i]}
              aria-label={`پاسخ گام ${toPersianDigits(i + 1)}`}
              onChange={e => { A(v => v.map((x, j) => (j === i ? e.target.value : x))); S(false); }}
              placeholder="پاسخ این گام را بنویسید…"
            />
          </section>
        ))}

        <div className="exam-actions">
          <button type="button" className="soft-button" onClick={() => fill(false)}>پاسخ نمونه کامل</button>
          <button type="button" className="soft-button" onClick={() => fill(true)}>پاسخ نمونه با یک نقص</button>
          <button type="button" className="soft-button scan-placeholder" disabled><ScanLine size={13} style={{verticalAlign: -2, marginInlineEnd: 5}} />اسکن برگه دست‌نویس (به‌زودی)</button>
          <button type="button" className="primary" onClick={() => S(true)}>تصحیح برگه</button>
        </div>
      </article>

      <aside className="card rubric-card exam-side" aria-live="polite">
        <div className="demo-tag" style={{alignSelf: 'flex-start'}}><GraduationCap size={12} />بارم‌بندی رسمی مصحح</div>
        <div className="score-ring" role="img" aria-label={`نمره ${faNum(submitted ? score : 0, 2)} از ۱٫۵`}>
          <svg viewBox="0 0 118 118" aria-hidden="true">
            <circle className="ring-track" cx="59" cy="59" r={R} />
            <circle className="ring-fill" cx="59" cy="59" r={R}
              strokeDasharray={C.toFixed(1)} strokeDashoffset={(C * (1 - pct / 100)).toFixed(1)} />
          </svg>
          <strong>{faNum(submitted ? score : 0, 2)}</strong>
          <small>از ۱٫۵ نمره</small>
        </div>
        <div className="rubric-checklist">
          {steps.map((st, i) => (
            <div className={submitted ? (complete[i] ? 'rubric-ok' : 'rubric-needed') : ''} key={st.key}>
              <span>{submitted ? (complete[i] ? '✓' : '!') : '·'}</span>
              <label>{st.key} · {st.key2}</label>
              <b>{submitted ? `+${faNum(matched[i].filter(Boolean).length * 0.25, 2)}` : 'در انتظار'}</b>
            </div>
          ))}
        </div>
        {submitted && missingKeywords.length > 0 && (
          <div className="rubric-warning">
            کلیدواژه‌های رسمی جاافتاده: «{missingKeywords.join('، ')}»؛ هر مورد ۰٫۲۵ نمره از دست‌رفته دارد (مجموع: −{faNum(missingKeywords.length * 0.25, 2)}).
          </div>
        )}
        <div className="workspace-rule" />
        <h3>فعالیت کتاب درسی</h3>
        <p>{q.activity}</p>
        <button type="button" className="soft-button" style={{alignSelf: 'flex-start', margin: 0}} onClick={() => { I((idx + 1) % rubricDemos.length); A(['', '', '']); S(false); }}>فعالیت بعدی</button>
      </aside>
    </div>
  </div>;
}

/* ================================================================== */
/*  /speed                                                             */
/* ================================================================== */
function RingTimer({progress, children, label}: {progress: number; children: React.ReactNode; label: string}) {
  const R = 40, C = 2 * Math.PI * R;
  const p = Math.max(0, Math.min(1, progress));
  return <div className="ring-timer" role="img" aria-label={label}>
    <svg viewBox="0 0 92 92" aria-hidden="true">
      <circle className="rt-track" cx="46" cy="46" r={R} />
      <circle className="rt-fill" cx="46" cy="46" r={R} strokeDasharray={C.toFixed(1)} strokeDashoffset={(C * (1 - p)).toFixed(1)} />
    </svg>
    <span>{children}</span>
  </div>;
}

export function SpeedPage() {
  const [tab, T] = useState(0);
  const [num, N] = useState(0);
  const [choice, C] = useState<number | null>(null);
  const [left, L] = useState(60);
  const [category, K] = useState('عبارات زیست');
  const [rating, R] = useState('');
  const tabs = ['باشگاه محاسبات ذهنی', 'تریاژ ۱۰ ثانیه‌ای', 'سنجش زمان تفکیکی', 'خزانه حفظیات و مرور هوشمند'];
  return <div className="ws" style={{maxWidth: 1060}}>
    <div className="page-bar">
      <div className="page-bar-title">
        <h1>سرعت و مرور</h1>
        <span className="page-sub">محاسبهٔ ذهنی، اولویت‌بندی، سنجش زمان و مرور هوشمند.</span>
      </div>
    </div>
    <div className="subswitch" role="tablist" aria-label="ابزارهای سرعت و مرور">
      {tabs.map((x, i) => (
        <button type="button" role="tab" aria-selected={tab === i} key={x} className={tab === i ? 'active' : ''} onClick={() => T(i)}>{x}</button>
      ))}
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
  return <article className="card speed-card">
    <div className="engine-card-top">
      <div className="demo-tag">شیمی و فیزیک · محاسبهٔ بی‌ماشین</div>
      <div className="badge-row">
        <span>درستی {total ? toPersianDigits(Math.round(correct / total * 100)) : '۰'}٪</span>
        <span>پیاپی {toPersianDigits(streak)}</span>
      </div>
    </div>

    <div className="drill-head">
      <div className="drill-q">
        <h2><span dir="ltr" className="math-line">{faTrim(a, 3)} × {toPersianDigits(b)} ÷ {faTrim(c, 2)}</span></h2>
        <p>پیش از انتخاب، اندازهٔ پاسخ را روی خط برآورد مشخص کنید.</p>
      </div>
      <RingTimer progress={left / 60} label={`زمان باقی‌مانده ${toPersianDigits(left)} ثانیه`}>
        {toPersianDigits(left)}<small>ثانیه</small>
      </RingTimer>
    </div>

    <div className="number-line">
      <span>{faNum(ans * 0.5, 1)}</span>
      <input aria-label="تخمین مقدار پاسخ" type="range" min="0" max="100" value={estimate} onChange={e => E(+e.target.value)} />
      <span>{faNum(ans * 1.5, 1)}</span>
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
      <div className="drill-feedback">
        <p>{choice === 1 ? 'درست! ' : 'پاسخ دقیق گزینهٔ «ب» بود. '}ترفند ذهنی: {faTime(a)}×{toPersianDigits(b)} را ساده کنید و سپس بر {faNum(c, 1)} تقسیم کنید.</p>
        <button type="button" className="primary" onClick={() => { setNum(num + 1); setChoice(null); setLeft(60); E(50); }}>تمرین بعدی ←</button>
      </div>
    )}
  </article>;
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
  return <article className="card speed-card">
    <div className="engine-card-top">
      <div className="demo-tag">تریاژ سریع · نمرهٔ منفی هر پاسخ غلط: −⅓</div>
      <div className="badge-row"><span>امتیاز تصمیم</span></div>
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
    <div className={`triage-question ${done ? 'revealed' : ''}`}>جسمی از سکون با شتاب ثابت حرکت می‌کند. جابه‌جایی آن در ۴ ثانیهٔ نخست چقدر است؟</div>
    <div className="triage-options">
      {([['حل فوری (✓)', 1], ['دور دوم (×)', 0], ['رد شدن (−)', -1]] as Array<[string, number]>).map(([x, v]) => (
        <button type="button" disabled={!done} key={x} onClick={() => decide(v)}>{x}</button>
      ))}
    </div>
    <div className="negative-score">
      <span>امتیاز تصمیم</span>
      <strong>{score < 0 ? `−${toPersianDigits(Math.abs(score))}` : toPersianDigits(score)}</strong>
      <i style={{width: `${Math.max(4, Math.min(100, 50 + score * 8))}%`}} />
    </div>
    <p>{done ? 'گزینه‌ها فعال است؛ تصمیم خود را ثبت کنید.' : 'پس از پایان شمارش، گزینه‌ها و تصمیم‌ها فعال می‌شوند.'}</p>
    <div className="engine-actions" style={{justifyContent: 'flex-end'}}>
      <button type="button" className="soft-button" style={{margin: 0, padding: '10px 14px'}} onClick={() => { D(false); R(10); S(0); }}><RotateCcw size={13} style={{verticalAlign: -2, marginInlineEnd: 5}} />شروع دوباره</button>
    </div>
  </article>;
}

function Telemetry() {
  const activeChapter = useActiveChapter();
  const [subject, U] = useState('فیزیک');
  const [history, H] = useState<any[]>([]);
  const timer = useSplitTimer(activeChapter?.chapterId || 'فصل فعال', subject);
  const budget = subject === 'فیزیک' ? 77 : subject === 'شیمی و زیست‌شناسی' ? 60 : 105;
  const refresh = () => db.table('telemetrySessions').orderBy('timestamp').reverse().limit(12).toArray().then(H).catch(() => {});
  useEffect(() => { refresh(); }, [subject]);
  const save = async () => { await timer.save('درجریان'); await refresh(); timer.reset(); };
  const avg = (key: 'readingSec' | 'setupSec' | 'calcSec' | 'totalSec') =>
    history.length ? Math.round(history.reduce((a, x) => a + x[key], 0) / history.length) : 0;
  const phasesFa = timer.phases;
  return <article className="card speed-card">
    <div className="engine-card-top">
      <div className="demo-tag">زمان‌سنج تفکیکی · ذخیره‌شده روی دستگاه</div>
      <select aria-label="انتخاب درس" value={subject} onChange={e => U(e.target.value)}>
        <option>فیزیک</option><option>شیمی و زیست‌شناسی</option><option>ریاضی</option>
      </select>
    </div>
    <h2>سنجش زمان تفکیکی</h2>
    <p>میانگین پیشنهادی برای هر پرسش: {toPersianDigits(budget)} ثانیه · مرحلهٔ فعال: <b style={{color: 'var(--ink)'}}>{phasesFa[timer.phase]}</b></p>
    <div className="telemetry">
      {phasesFa.map((x, i) => (
        <div key={x}>
          <span>{x}</span>
          <strong>{toPersianDigits(timer.times[i])} ثانیه</strong>
          <i style={{width: `${Math.min(100, timer.times[i] / budget * 100)}%`}} />
        </div>
      ))}
    </div>
    <div className="solver-timer">
      <strong>{phasesFa[timer.phase]}</strong>
      <span>· {toPersianDigits(timer.times[timer.phase])} ثانیه</span>
      <button type="button" className="primary" style={{padding: '8px 14px', fontSize: 11}} onClick={() => timer.setRunning(!timer.running)}>{timer.running ? 'توقف' : 'آغاز'} زمان‌سنج</button>
      <button type="button" className="soft-button" onClick={timer.next}>مرحلهٔ بعدی</button>
      <button type="button" className="soft-button" onClick={save}>ذخیرهٔ جلسه</button>
    </div>
    <h3>میانگین ثبت‌شده</h3>
    <div className="badge-row">
      <span>خواندن: {toPersianDigits(avg('readingSec'))} ثانیه</span>
      <span>مدل‌سازی: {toPersianDigits(avg('setupSec'))} ثانیه</span>
      <span>محاسبه: {toPersianDigits(avg('calcSec'))} ثانیه</span>
      <span>کل: {toPersianDigits(avg('totalSec'))} از {toPersianDigits(budget)} ثانیه</span>
    </div>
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
      <button type="button" className="soft-button" style={{margin: 0}} onClick={() => { db.table('telemetrySessions').clear().then(refresh).catch(() => {}); }}>پاک‌سازی تاریخچه</button>
    </div>
  </article>;
}

function formatFsrsInterval(ms: number) {
  const mins = Math.max(0, Math.round(ms / 60000));
  if (mins < 60) return mins < 1 ? 'کمتر از یک دقیقه' : `${toPersianDigits(mins)} دقیقه`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${toPersianDigits(hours)} ساعت`;
  const days = Math.round(hours / 24);
  if (days < 7) return `${toPersianDigits(days)} روز`;
  const weeks = Math.round(days / 7);
  if (weeks < 5) return `${toPersianDigits(weeks)} هفته`;
  return `${toPersianDigits(Math.max(1, Math.round(days / 30)))} ماه`;
}

const DECKS = [
  {front: 'همواره، همهٔ آنزیم‌ها درون یاخته فعال‌اند.', back: 'این گزاره نادرست است؛ کارکرد آنزیم به دما، پی‌اچ و محیط وابسته است.', trap: 'همواره', link: 'تنظیم عصبی'},
  {front: 'در شرایط یکسان، افزایش دما سرعت واکنش را افزایش می‌دهد.', back: 'در بازهٔ معمول، افزایش دما تعداد برخوردهای مؤثر را بیشتر می‌کند.', trap: 'در شرایط یکسان', link: 'سرعت واکنش'},
  {front: 'انرژی جنبشی با مربع سرعت متناسب است.', back: 'با دو برابر شدن سرعت، انرژی جنبشی چهار برابر می‌شود.', trap: 'مربع سرعت', link: 'کار و انرژی'},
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
  const cardId = `vault:${category}:${cardIndex}`;

  useEffect(() => {
    let live = true;
    LOAD(true);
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
  const ratings = [['دوباره', Rating.Again], ['سخت', Rating.Hard], ['خوب', Rating.Good], ['تسلط کامل', Rating.Easy]] as const;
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
        CI(next);
        db.table('reviews').where('cardId').equals(`vault:${category}:${next}`).last().then((saved: any) => CA(saved?.fsrsCard || createEmptyCard(new Date())));
      } else DU(0);
      V(false);
    }).catch(() => {});
  };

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
            <span className="demo-tag">همهٔ کارت‌های امروز زمان‌بندی شدند</span>
          </div>
        : <>
            <div className="engine-card-top">
              <div className="demo-tag">نمونهٔ آزمایشی · کارت {toPersianDigits(cardIndex + 1)} از ۳</div>
              <span className="due-chip">سررسید امروز {toPersianDigits(due)} کارت</span>
            </div>
            <div className="recall-card">
              <h2>{item.front}</h2>
              <p>پاسخ را در ذهن بازیابی کنید، سپس توضیح را ببینید.</p>
              <span className="trap-text">واژهٔ دام: <mark>{item.trap}</mark></span>
              {revealed && <div className="lsn-note-body">{item.back}<br />پیوند ترکیبی: {item.link}</div>}
              <button type="button" className="primary" style={{alignSelf: 'flex-start'}} onClick={() => V(!revealed)}>
                {revealed ? 'پنهان کردن پاسخ' : 'نمایش پاسخ'}
              </button>
            </div>
            {revealed && <>
              <p className="rating-hint">بر اساس کیفیت بازیابی، فاصلهٔ مرور بعدی را انتخاب کنید.</p>
              <div className="review-buttons">
                {ratings.map(([label, value]) => {
                  const preview = previews[value as Exclude<Rating, Rating.Manual>];
                  const interval = formatFsrsInterval(preview.card.due.getTime() - Date.now());
                  return (
                    <button type="button" key={label} className={rating === label ? 'selected' : ''} onClick={() => commit(label, value)}>
                      <strong>{label}</strong><small>{interval}</small>
                    </button>
                  );
                })}
              </div>
            </>}
          </>}
    </article>

    <aside className="card vault-status">
      <div className="demo-tag" style={{alignSelf: 'flex-start'}}>وضعیت حافظهٔ بلندمدت</div>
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
          <path d={retLine} fill="none" stroke="var(--amber)" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
          {[0, 0.25, 0.5, 0.75, 1].map(f => (
            <text key={f} x={34 + 270 * f} y="128" textAnchor="middle" style={{fontSize: 9.5, fill: 'var(--muted)'}}>{toPersianDigits(Math.round(f * 30))}</text>
          ))}
          {[0, 0.5, 1].map(f => (
            <text key={f} x="28" y={112 - 84 * f + 3} textAnchor="end" style={{fontSize: 9.5, fill: 'var(--muted)'}}>{toPersianDigits(Math.round(f * 100))}٪</text>
          ))}
          <circle cx={retPts[12].x} cy={retPts[12].y} r="4" fill="var(--amber)" stroke="var(--surface)" strokeWidth="2" />
          <text x="304" y="22" textAnchor="end" style={{fontSize: 10, fontWeight: 700, fill: 'var(--amber-ink)'}}>پیش‌بینی {toPersianDigits(Math.round(retPts[12].v * 100))}٪</text>
        </svg>
        <small>برآورد ماندگاری آموخته‌ها در ۳۰ روز آینده</small>
      </div>
      <p>زمان‌بندی مرور با الگوریتم محلی فاصله‌گذاری تطبیقی تنظیم می‌شود و داده‌ها در همین دستگاه می‌مانند.</p>
    </aside>
  </div>;
}

export {default as MapPage} from './KnowledgeMap';
