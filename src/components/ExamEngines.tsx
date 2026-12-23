'use client';
import {useEffect, useMemo, useRef, useState, type CSSProperties} from 'react';
import {Activity, ArrowLeft, ArrowRight, CheckCircle2, Clock, GraduationCap, Info, Layers, Play, Pause, Printer, ScanLine, Target} from 'lucide-react';
import {rubricDemos} from '@/data/demos';
import {db} from './AppShell';
import {notify} from './ToastHost';
import {Formula, useActiveChapter} from './engineShared';
import SolverStage from './SolverStage';
import {toPersianDigits} from '@/lib/persian';
import {normalizePersianText} from '@/lib/core';
import {solverProblems, SOLVER_SOURCE, SUBJECTS, type SolverSubject} from '@/data/solverProblems';
import {attemptSessionRow, evaluateAttempt} from '@/lib/solverModel';
import {RUBRICS, gradeRubric, modelAnswers, answerWithOneFlaw, topTraps} from '@/lib/examGrader';

const faNum = (value: number, digits = 0) =>
  toPersianDigits((Number.isFinite(value) ? value : 0).toFixed(digits).replace('-', '−').replace('.', '٫'));

/* ================================================================== */
/*  /solver                                                            */
/* ================================================================== */
const STAGE_LABELS = ['گام ۱: استخراج داده‌ها', 'گام ۲: فاز اول / راهبرد', 'گام ۳: محاسبه و فاز دوم', 'گام ۴: نتیجه و بررسی تله‌ها'];

export function SolverPage() {
  const activeChapter = useActiveChapter();
  const [subject, SUB] = useState<'همه' | SolverSubject>('همه');
  const pool = useMemo(() => (subject === 'همه' ? solverProblems : solverProblems.filter(p => p.subject === subject)), [subject]);
  const [pid, PID] = useState(solverProblems[0].id);
  const q = pool.find(p => p.id === pid) ?? pool[0] ?? solverProblems[0];
  const [stage, ST] = useState(0);
  const [playing, P] = useState(false);
  const [fast, F] = useState(false);
  const [prediction, PR] = useState<number | null>(null);
  const [answered, ANS] = useState<number | null>(null);
  const [showAll, SA] = useState(false);
  const [rapid, R] = useState(false);
  const [elapsed, EL] = useState(0);
  const [saved, SAVED] = useState<Record<string, boolean>>({});
  const recordedRef = useRef<Record<string, boolean>>({});

  // Select the first problem in the picked subject whenever the current one falls outside it.
  useEffect(() => { if (!pool.some(p => p.id === pid) && pool[0]) PID(pool[0].id); }, [pool, pid]);

  // Solve clock: runs until the first answer, then freezes.
  useEffect(() => {
    EL(0);
    if (answered !== null) return;
    const started = Date.now();
    const id = window.setInterval(() => EL(Math.round((Date.now() - started) / 1000)), 500);
    return () => clearInterval(id);
  }, [q.id, answered]);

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
  const activeClause = Math.min(clauses.length - 1, stage);
  const userSec = elapsed;

  const choose = (i: number) => {
    if (answered !== null) return;
    ANS(i);
    if (stage === 1) { PR(i); P(true); }
    const attempt = evaluateAttempt(i, q.answer, Math.max(1, elapsed), q.targetSec);
    if (!recordedRef.current[q.id]) {
      recordedRef.current[q.id] = true;
      db.table('telemetrySessions').add(attemptSessionRow(attempt, q.id, activeChapter?.chapterId || 'بدون فصل', q.subject))
        .then(() => { SAVED(s => ({...s, [q.id]: true})); notify(attempt.correct ? 'پاسخ درست ثبت شد؛ پیشرفت خانه به‌روز شد.' : 'پاسخ ثبت شد؛ کالبدشکافی را ببینید.'); })
        .catch(() => notify('ثبت پاسخ انجام نشد؛ دوباره تلاش کنید.'));
    }
  };
  const goStage = (i: number) => { ST(i); if (i === 1 && prediction === null) P(false); };
  const nextProblem = (id: string) => { PID(id); ST(0); PR(null); ANS(null); SA(false); P(false); };
  const nextStep = () => {
    if (stage === 3) {
      const idx = pool.findIndex(p => p.id === q.id);
      nextProblem(pool[(idx + 1) % pool.length].id);
    } else goStage(stage + 1);
  };

  const correct = answered !== null && answered === q.answer;
  const why = (i: number) => q.traps[i];

  return <div className="ws solver-page">
    <div className="page-bar">
      <div className="page-bar-title">
        <span className="page-badge tone-rose"><Activity size={13} />میدان کنکور</span>
        <h1>تست و حل متحرک</h1>
        <span className="page-sub">از تصویرسازی مسئله تا میانبر، گام‌به‌گام پیش بروید.</span>
      </div>
      <div className="page-bar-tools">
        <span className="ep-pill"><Target size={12} />دشواری {q.difficulty}</span>
        <span className="ep-pill"><Clock size={12} />هدف {faNum(q.targetSec)} ثانیه</span>
        <span className="chapter-pill" title={activeChapter?.title}><i /><span>فصل فعال · {activeChapter?.title || 'فصل آغازین'}</span></span>
      </div>
    </div>

    <section className="solver-picker" aria-label="انتخاب مسئله">
      <div className="subswitch solver-subjects" role="tablist" aria-label="درس">
        {SUBJECTS.map(s => <button key={s.key} type="button" role="tab" aria-selected={subject === s.key} className={subject === s.key ? 'active' : ''} onClick={() => SUB(s.key)}>{s.label}</button>)}
      </div>
      <div className="problem-strip" role="listbox" aria-label="فهرست مسئله‌ها">
        {pool.map(p => <button key={p.id} type="button" role="option" aria-selected={p.id === q.id} className={`problem-card${p.id === q.id ? ' is-active' : ''}`}
          onClick={() => nextProblem(p.id)}>
          <span className="problem-meta"><b>{p.subject}</b><i>{p.chapterLabel}</i></span>
          <strong>{p.title}</strong>
          <span className="problem-badges">
            <span className="ep-pill is-accent">{SOLVER_SOURCE}</span>
            <span className={`diff-badge diff-${p.difficulty === 'آسان' ? 'easy' : p.difficulty === 'متوسط' ? 'mid' : 'hard'}`}>{p.difficulty}</span>
            <span className="ep-pill"><Clock size={11} />{faNum(p.targetSec)} ثانیه</span>
            {saved[p.id] && <span className="ep-pill is-done"><CheckCircle2 size={11} />ثبت شد</span>}
          </span>
        </button>)}
      </div>
    </section>

    <div className="solver-grid">
      <section className="card solver-stage-card">
        <div className="engine-card-top">
          <div className="badge-row">
            <span className="ep-pill is-accent"><Activity size={12} />{SOLVER_SOURCE}</span>
            <span className="ep-pill">{q.chapterLabel}</span>
          </div>
          <span className="stage-live" aria-live="polite">{STAGE_LABELS[stage]}</span>
        </div>
        <h2>{q.title}</h2>
        <SolverStage problem={q} stage={stage} />
        <div className="solver-timeline">
          <div className="solver-steps" role="tablist" aria-label="مراحل حل">
            {STAGE_LABELS.map((x, i) => {
              const done = i < stage, cur = i === stage;
              return <span className="solver-step-wrap" key={x}>
                <button type="button" role="tab" aria-selected={cur} className={`solver-step${cur ? ' active' : done ? ' done' : ''}`} onClick={() => goStage(i)}>
                  <i>{done ? '✓' : toPersianDigits(i + 1)}</i><span>{x.replace(/^گام [^:]+: /, '')}</span>
                </button>
                {i < STAGE_LABELS.length - 1 && <span className="solver-link" aria-hidden="true" style={{'--fill': done || cur ? 1 : 0} as CSSProperties} />}
              </span>;
            })}
          </div>
          <div className="autoplay-controls">
            <button type="button" className="ep-btn-secondary autoplay-btn" onClick={() => P(!playing)}>
              {playing ? <Pause size={13} /> : <Play size={13} />}{playing ? 'توقف' : 'پخش خودکار'}
            </button>
            <button type="button" className="speed-pill" onClick={() => F(!fast)} aria-label="سرعت پخش">{fast ? '۱٫۵×' : '۱×'}</button>
          </div>
        </div>
        <div className="engine-actions">
          <button type="button" className="ep-btn-secondary" onClick={() => { ST(Math.max(0, stage - 1)); P(false); }}><ArrowRight size={14} />گام قبلی</button>
          <button type="button" className="ep-btn-primary" onClick={nextStep}>{stage === 3 ? 'مسئلهٔ بعدی' : 'گام بعدی'}<ArrowLeft size={14} /></button>
        </div>
      </section>

      <article className="card solver-card">
        <div className="engine-card-top">
          <div className="mode-switch" role="tablist" aria-label="روش حل">
            <button type="button" role="tab" aria-selected={!rapid} className={!rapid ? 'selected' : ''} onClick={() => R(false)}>روش تشریحی</button>
            <button type="button" role="tab" aria-selected={rapid} className={rapid ? 'selected' : ''} onClick={() => R(true)}>میانبر کنکوری</button>
          </div>
        </div>

        <div className="clause-prompt" aria-label="صورت سؤال">
          {clauses.map((clause, i) => <span className={`${stage >= i ? 'clause-lit' : ''}${i === activeClause ? ' clause-active' : ''}`} key={`${i}-${clause}`}>{clause} </span>)}
        </div>

        <div className="timer-strip" aria-label="زمان حل شما در برابر زمان استاندارد کنکور">
          <div className="timer-strip-row">
            <span className="timer-strip-label">زمان حل شما</span>
            <div className="timer-strip-bar"><i style={{width: `${Math.min(100, Math.max(2, (userSec / q.targetSec) * 100))}%`}} className={userSec > q.targetSec ? 'is-over' : ''} /></div>
            <span className="timer-strip-value">{faNum(userSec)} ثانیه</span>
          </div>
          <div className="timer-strip-row is-standard">
            <span className="timer-strip-label">زمان استاندارد کنکور</span>
            <div className="timer-strip-bar"><i style={{width: '100%'}} /></div>
            <span className="timer-strip-value">{faNum(q.targetSec)} ثانیه</span>
          </div>
        </div>

        <div className={`morph-card${rapid ? ' is-rapid' : ''}`}>
          <div className="morph-head">
            <span className="morph-badge"><Layers size={13} />{rapid ? 'میانبر سریع کنکوری' : 'روش تشریحی'}</span>
            <span className="morph-hint">{rapid ? 'کوتاه‌ترین مسیر تا پاسخ درست' : 'گام‌های کامل برای گرفتن نمره'}</span>
          </div>
          <div className="morph-body" key={`${q.id}-${rapid}-${stage}`}>
            <p>{stage === 1 && prediction === null ? 'پیش از دیدن تحلیل، یک گزینه را به‌عنوان پیش‌بینی انتخاب کنید.' : q.stages[stage]}</p>
            {stage === 2 && <p className="morph-formula" dir="ltr"><Formula value={q.formula} /></p>}
            {stage === 2 && <small>{rapid ? q.shortcut : q.proof}</small>}
          </div>
        </div>

        {stage === 1 && prediction === null && (
          <div className="trap-alert"><Info size={15} /><span>پخش در این گام مکث می‌کند؛ برای ادامه، یک گزینه را به‌عنوان پیش‌بینی برگزینید.</span></div>
        )}

        <div className="option-dissection">
          <div className="engine-card-top">
            <h3>گزینه‌ها و دام هر گزینه</h3>
            <button type="button" className="ep-btn-secondary tiny" onClick={() => SA(!showAll)}>{showAll ? 'پنهان کردن تحلیل‌ها' : 'تحلیل هر ۴ گزینه'}</button>
          </div>
          <div className="option-list">
            {q.options.map((o, i) => (
              <button type="button" key={`${q.id}-${i}`} aria-pressed={answered === i}
                className={`dissection-option ${answered === i ? 'answer-picked' : ''} ${answered !== null || showAll ? (i === q.answer ? 'option-right' : 'option-wrong') : ''}`}
                onClick={() => choose(i)}>
                <b>{['الف', 'ب', 'ج', 'د'][i]}</b>
                <span className="opt-text">{o}</span>
                {(answered !== null || showAll) && <small className={i === q.answer ? 'trap-right' : 'trap-wrong'}>{i === q.answer ? '✓ ' : '✗ دام: '}{why(i)}</small>}
              </button>
            ))}
          </div>
        </div>

        {answered !== null && (
          <div className={`solve-result ${correct ? 'is-correct' : 'is-wrong'}`} role="status">
            <CheckCircle2 size={16} />
            <div>
              <strong>{correct ? 'پاسخ درست است' : 'پاسخ نادرست است'}</strong>
              <span>زمان شما {faNum(elapsed)} ثانیه؛ {elapsed <= q.targetSec ? 'در زمان استاندارد کنکور' : `${faNum(elapsed - q.targetSec)} ثانیه بیشتر از هدف`}.</span>
            </div>
          </div>
        )}
      </article>
    </div>
  </div>;
}

/* ================================================================== */
/*  /nahaei                                                            */
/* ================================================================== */
const COURSE_BY_RUBRIC: Record<string, string> = {r1: 'فیزیک', r2: 'زیست‌شناسی'};

export function NahaeiPage() {
  const activeChapter = useActiveChapter();
  const [idx, I] = useState(0);
  const demo = rubricDemos[idx];
  const set = RUBRICS[demo.id] ?? RUBRICS.r1;
  const [answers, A] = useState<string[]>(['', '', '']);
  const [submitted, S] = useState(false);
  const [showRed, SR] = useState(true);
  const [showModel, SM] = useState(false);
  const [savedKey, SK] = useState<string | null>(null);
  const result = useMemo(() => gradeRubric(set, answers), [set, answers]);
  const traps = useMemo(() => topTraps(result, 3), [result]);
  const pct = submitted ? Math.max(0, Math.min(100, result.ratio * 100)) : 0;
  const R = 46, C = 2 * Math.PI * R;

  const submit = () => {
    S(true);
    const key = `${demo.id}:${answers.map(a => normalizePersianText(a)).join('|')}`;
    if (savedKey === key) return;
    SK(key);
    const correct = gradeRubric(set, answers);
    db.table('telemetrySessions').add({
      chapterId: activeChapter?.chapterId || 'بدون فصل', subject: 'امتحان نهایی', timestamp: Date.now(),
      readingSec: 0, setupSec: 0, calcSec: 0, totalSec: 0,
      outcome: correct.ratio >= 2 / 3 ? 'درست' : 'نادرست', source: 'nahaei', rubricId: demo.id,
      earned: correct.earned, total: correct.total,
    }).then(() => notify(`نمرهٔ برگه ثبت شد: ${faNum(correct.earned, 2)} از ${faNum(correct.total, 2)}`)).catch(() => {});
  };
  const edit = (i: number, v: string) => { A(x => x.map((y, j) => (j === i ? v : y))); S(false); SK(null); };
  const resetAll = () => { A(['', '', '']); S(false); SK(null); };
  const nextDemo = () => { I((idx + 1) % rubricDemos.length); resetAll(); };
  const modelText = modelAnswers(set);
  const partLabels = ['الف', 'ب', 'پ'];

  return <div className="ws nahaei-page">
    <div className="page-bar no-print">
      <div className="page-bar-title">
        <span className="page-badge tone-orange"><GraduationCap size={13} />امتحان نهایی ۶۰٪</span>
        <h1>میز امتحان نهایی</h1>
        <span className="page-sub">برگهٔ دیجیتال با بارم رسمی؛ پاسخ هر بخش را بنویسید، سپس برگه را تصحیح کنید.</span>
      </div>
      <div className="page-bar-tools">
        <span className="ep-pill is-accent"><Target size={12} />بارم سؤال: ۱٫۵ از ۲۰</span>
        <span className="ep-pill"><Clock size={12} />زمان پیشنهادی: ۶ دقیقه</span>
        <span className="chapter-pill" title={activeChapter?.title}><i /><span>فصل فعال · {activeChapter?.title || 'فصل آغازین'}</span></span>
      </div>
    </div>

    <div className="exam-grid">
      <article className="card exam-card exam-paper" id="exam-paper">
        <header className="paper-head">
          <div className="paper-head-row">
            <span>امتحان نهایی کشوری</span>
            <span>پایه دوازدهم • رشته {set.track}</span>
          </div>
          <div className="paper-head-row">
            <strong>درس: {COURSE_BY_RUBRIC[demo.id] ?? 'علوم'}</strong>
            <strong>بارم سؤال: ۱٫۵ از ۲۰</strong>
          </div>
        </header>
        <h2 className="paper-title">سؤال {toPersianDigits(idx + 1)} • {demo.title}</h2>
        <p className="question-line">{demo.prompt}</p>
        {demo.formula && <div className="exam-formula"><span className="lsn-formula-label">رابطهٔ کلیدی</span><div className="lsn-formula-well"><Formula value={demo.formula} /></div></div>}

        {set.steps.map((step, i) => {
          const sr = result.steps[i];
          return <section className="answer-step" key={step.id}>
            <div className="step-top">
              <strong><span className="step-num" aria-hidden="true">{partLabels[i]}</span><span>{step.prompt}<i aria-hidden="true"> · </i><small>{step.part}</small></span></strong>
              <div className="step-badges">
                <span className="step-mark">{faNum(sr.max, 2)} نمره</span>
                <span className={`step-status ${!submitted ? 'waiting' : sr.earned === sr.max ? 'complete' : 'incomplete'}`}>
                  {!submitted ? 'در انتظار تصحیح' : sr.earned === sr.max ? `کامل +${faNum(sr.earned, 2)}` : `+${faNum(sr.earned, 2)} از ${faNum(sr.max, 2)}`}
                </span>
              </div>
            </div>
            <textarea value={answers[i]} aria-label={`پاسخ بخش ${partLabels[i]}`} onChange={e => edit(i, e.target.value)} placeholder="پاسخ این بخش را بنویسید…" />
            {submitted && showRed && (
              <ul className="pen-list" aria-label={`تصحیح بخش ${partLabels[i]}`}>
                {sr.criteria.map(c => c.ok
                  ? <li key={c.id} className="pen ok"><span className="pen-mark">✓</span><span>{c.label}</span><b>+{faNum(c.points, 2)}</b></li>
                  : <li key={c.id} className="pen miss"><span className="pen-circle">{faNum(c.deduction, 2)}</span><span>نبود {c.label}</span>
                      <details className="pen-trap"><summary>تله مصحح</summary><p>{c.trap}</p></details></li>)}
              </ul>
            )}
            {submitted && showModel && <p className="model-answer"><b>پاسخ رسمی:</b> {modelText[i]}</p>}
          </section>;
        })}

        <div className="exam-actions no-print">
          <span className="exam-actions-label">نمونه‌پاسخ:</span>
          <button type="button" className="ep-btn-secondary tiny" onClick={() => { A(modelAnswers(set)); S(false); SK(null); }}>پاسخ نمونه کامل</button>
          <button type="button" className="ep-btn-secondary tiny" onClick={() => { A(answerWithOneFlaw(set)); S(false); SK(null); }}>پاسخ با یک نقص</button>
          <button type="button" className="ep-btn-secondary tiny scan-placeholder" disabled><ScanLine size={13} />اسکن برگه (در دست ساخت)</button>
          <button type="button" className="ep-btn-primary exam-submit" onClick={submit}><CheckCircle2 size={15} />تصحیح برگه با بارم رسمی</button>
        </div>

        <footer className="paper-toolbar no-print" aria-label="ابزار برگه">
          <button type="button" className="ep-btn-secondary tiny" aria-pressed={showRed} onClick={() => SR(!showRed)} disabled={!submitted}>{showRed ? 'پنهان کردن تصحیح مصحح' : 'نمایش تصحیح مصحح'}</button>
          <button type="button" className="ep-btn-secondary tiny" aria-pressed={showModel} onClick={() => SM(!showModel)} disabled={!submitted}>پاسخ‌نامهٔ نمونهٔ رسمی</button>
          <button type="button" className="ep-btn-secondary tiny" onClick={() => window.print()}><Printer size={13} />چاپ / ذخیره PDF</button>
        </footer>
      </article>

      <aside className="card rubric-card exam-side no-print" aria-live="polite">
        <span className="tb-side-tag"><GraduationCap size={13} />کارنامهٔ تصحیح</span>
        <div className="score-ring" role="img" aria-label={`نمره ${faNum(submitted ? result.scaled20 : 0, 2)} از ۲۰`}>
          <svg viewBox="0 0 118 118" aria-hidden="true">
            <circle className="ring-track" cx="59" cy="59" r={R} />
            <circle className="ring-fill" cx="59" cy="59" r={R} strokeDasharray={C.toFixed(1)} strokeDashoffset={(C * (1 - pct / 100)).toFixed(1)} />
          </svg>
          <strong dir="ltr">{faNum(submitted ? result.scaled20 : 0, 2)}</strong>
          <small>از ۲۰ نمرهٔ برگه</small>
        </div>
        <p className="score-caption">ریز نمره: <b dir="ltr">{faNum(submitted ? result.earned : 0, 2)}</b> از <span dir="ltr">{faNum(result.total, 2)}</span> بارم تحلیلی</p>
        <div className="rubric-checklist">
          {result.steps.map((sr, i) => (
            <div className={submitted ? (sr.earned === sr.max ? 'rubric-ok' : 'rubric-needed') : ''} key={sr.stepId}>
              <span>{submitted ? (sr.earned === sr.max ? '✓' : '!') : '·'}</span>
              <label>{set.steps[i].part}</label>
              <b>{submitted ? `${faNum(sr.earned, 2)} / ${faNum(sr.max, 2)}` : 'در انتظار'}</b>
            </div>
          ))}
        </div>
        {submitted && result.missed.length > 0 && (
          <>
            <h3>تله‌های پرتکرار مصححان</h3>
            <ol className="trap-list">
              {traps.map(t => <li key={t.id}><b dir="ltr" className="math-ltr">{faNum(t.deduction, 2)}</b> {t.trap}</li>)}
            </ol>
          </>
        )}
        {submitted && result.missed.length === 0 && <p className="rubric-ok-note"><CheckCircle2 size={14} /> همهٔ بندهای بارم رعایت شده است.</p>}
        <button type="button" className="ep-btn-primary tiny" onClick={resetAll}>تمرین مجدد و جبران کسر نمره</button>
        <div className="workspace-rule" />
        <h3>فعالیت کتاب درسی</h3>
        <p>{demo.activity}</p>
        <button type="button" className="ep-btn-secondary tiny" style={{alignSelf: 'flex-start', margin: 0}} onClick={nextDemo}>سؤال بعدی</button>
      </aside>
    </div>
  </div>;
}
