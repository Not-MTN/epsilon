'use client';
import {Suspense, useEffect, useMemo, useState} from 'react';
import type {CSSProperties} from 'react';
import {useRouter, useSearchParams, usePathname} from 'next/navigation';
import {ArrowLeft, ArrowRight, Atom, FlaskConical, Sigma, Network, Shapes, Dna, Clock, History} from 'lucide-react';
import {
  LAB_SUBJECTS, ENGINE_FILTERS, ENGINE_META, allExperiments, experimentIn, readyCounts, subjectById, topicIn,
  type EngineType, type Experiment, type Subject, type Topic,
} from '@/data/labCatalog';
import {LAB_COMPONENTS, LabThumb, labProps} from './LabRegistry';
import {LabExpContext} from './LabUI';
import {toPersianDigits} from '@/lib/persian';

const fa = (n: number | string) => toPersianDigits(n);
const RESUME_KEY = 'epsilon-lab-resume';
const GRADE_TXT: Record<number, string> = {10: 'دهم', 11: 'یازدهم', 12: 'دوازدهم'};

function LabLoading() {
  return <div className="lab-panel lx-loading">در حال آماده‌سازی آزمایشگاه…</div>;
}

const SUBJECT_ICON: Record<string, typeof Atom> = {physics: Atom, chemistry: FlaskConical, math: Sigma, discrete: Network, geometry: Shapes, biology: Dna};
const SUBJECT_TINT: Record<string, string> = {physics: '#3B66F5', chemistry: '#0D9488', math: '#7C3AED', discrete: '#DB2777', geometry: '#D97706', biology: '#059669'};

/* ------------------------------------------------------------------ */
/*  URL helpers                                                        */
/* ------------------------------------------------------------------ */
function useLabRoute() {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const subjectId = params.get('subject') || '';
  const topicId = params.get('topic') || '';
  const expId = params.get('exp') || '';
  const subject = subjectById(subjectId);
  const topic = topicIn(subject, topicId);
  const exp = experimentIn(topic, expId);
  const go = (patch: {subject?: string | null; topic?: string | null; exp?: string | null}) => {
    const next = new URLSearchParams(params.toString());
    const setOrDel = (k: string, v: string | null | undefined) => { if (v === null || v === '') next.delete(k); else if (v !== undefined) next.set(k, v); };
    setOrDel('subject', patch.subject);
    setOrDel('topic', patch.topic);
    setOrDel('exp', patch.exp);
    // a deeper level must not keep stale children
    if (patch.subject !== undefined && patch.topic === undefined) next.delete('topic');
    if ((patch.subject !== undefined || patch.topic !== undefined) && patch.exp === undefined) next.delete('exp');
    const qs = next.toString();
    router.push(qs ? `${pathname}?${qs}` : pathname, {scroll: false});
  };
  return {subject, topic, exp, go};
}

/* ------------------------------------------------------------------ */
/*  Breadcrumb (always visible, every segment is clickable)            */
/* ------------------------------------------------------------------ */
function Crumbs({subject, topic, exp, go}: {subject?: Subject; topic?: Topic; exp?: Experiment; go: ReturnType<typeof useLabRoute>['go']}) {
  const parts: Array<{label: string; onClick?: () => void; current: boolean}> = [
    {label: 'آزمایشگاه مجازی', onClick: () => go({subject: null, topic: null, exp: null}), current: !subject},
  ];
  if (subject) parts.push({label: subject.title, onClick: () => go({subject: subject.id, topic: null, exp: null}), current: !topic});
  if (topic) parts.push({label: topic.title, onClick: () => go({topic: topic.id, exp: null}), current: !exp});
  if (exp) parts.push({label: exp.title, current: true});
  return <nav className="lx-crumbs" aria-label="مسیر آزمایشگاه">
    <ol>
      {parts.map((p, i) => <li key={`${p.label}-${i}`}>
        {p.onClick && !p.current
          ? <button type="button" onClick={p.onClick}>{p.label}</button>
          : <span aria-current={p.current ? 'page' : undefined}>{p.label}</span>}
        {i < parts.length - 1 && <span className="lx-crumb-sep" aria-hidden="true">›</span>}
      </li>)}
    </ol>
  </nav>;
}

/* ------------------------------------------------------------------ */
/*  Level 1 — subjects                                                 */
/* ------------------------------------------------------------------ */
function ResumeBar({go}: {go: ReturnType<typeof useLabRoute>['go']}) {
  const [last, setLast] = useState<{subject: string; topic: string; exp: string} | null>(null);
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(RESUME_KEY);
      if (raw) setLast(JSON.parse(raw));
    } catch { setLast(null); }
  }, []);
  const target = useMemo(() => allExperiments().find(x => x.exp.id === last?.exp && x.subject.id === last?.subject && x.topic.id === last?.topic), [last]);
  if (!target) return null;
  return <button type="button" className="lx-resume" onClick={() => go({subject: target.subject.id, topic: target.topic.id, exp: target.exp.id})}>
    <History size={15} />
    <span>ادامه آخرین آزمایش</span>
    <b>{target.exp.title}</b>
    <ArrowLeft size={15} />
  </button>;
}

function SubjectLevel({go}: {go: ReturnType<typeof useLabRoute>['go']}) {
  return <section className="lx-level" aria-label="انتخاب درس">
    <header className="lx-head">
      <h1>آزمایشگاه مجازی</h1>
      <p>ابتدا درس مورد نظر را انتخاب کن تا مبحث‌ها و آزمایش‌های تعاملی آن را ببینی.</p>
    </header>
    <ResumeBar go={go} />
    <div className="lx-subject-grid">
      {LAB_SUBJECTS.map(s => {
        const Icon = SUBJECT_ICON[s.id] ?? Atom;
        const c = readyCounts(s);
        return <button key={s.id} type="button" className="lx-subject ep-card ep-card-interactive" onClick={() => go({subject: s.id, topic: null, exp: null})} style={{'--c': SUBJECT_TINT[s.id]} as CSSProperties}>
          <span className="lx-subject-ic"><Icon size={22} strokeWidth={2} /></span>
          <span className="lx-subject-copy">
            <strong>{s.title}</strong>
            <small>{s.short}</small>
          </span>
          <span className="lx-counts">{fa(c.topics)} مبحث • {fa(c.experiments)} آزمایش</span>
          <span className="lx-cta">ورود به درس <ArrowLeft size={14} /></span>
        </button>;
      })}
    </div>
  </section>;
}

/* ------------------------------------------------------------------ */
/*  Level 2 — topics                                                   */
/* ------------------------------------------------------------------ */
function TopicLevel({subject, go}: {subject: Subject; go: ReturnType<typeof useLabRoute>['go']}) {
  return <section className="lx-level" aria-label="انتخاب مبحث">
    <header className="lx-head">
      <h1>{subject.title}</h1>
      <p>مبحث را انتخاب کن تا آزمایش‌های تعاملی آن را ببینی.</p>
    </header>
    <div className="lx-topic-grid">
      {subject.topics.map(t => <button key={t.id} type="button" className="lx-topic ep-card ep-card-interactive" onClick={() => go({topic: t.id, exp: null})}>
        <span className="lx-topic-title">{t.title}</span>
        <span className="lx-badge ready">{fa(t.experiments.length)} آزمایش</span>
        <span className="lx-cta">ورود به مبحث <ArrowLeft size={14} /></span>
      </button>)}
    </div>
  </section>;
}

/* ------------------------------------------------------------------ */
/*  Level 3 — experiments                                              */
/* ------------------------------------------------------------------ */
function ExperimentLevel({subject, topic, go}: {subject: Subject; topic: Topic; go: ReturnType<typeof useLabRoute>['go']}) {
  const [filter, setFilter] = useState<'all' | EngineType>('all');
  const list = topic.experiments.filter(e => filter === 'all' || e.engine === filter);
  return <section className="lx-level" aria-label="آزمایش‌های این مبحث">
    <header className="lx-head">
      <h1>{topic.title}</h1>
      <p>آزمایش‌های این مبحث · {subject.title}</p>
    </header>
    <div className="lx-toolbar" role="group" aria-label="فیلتر نوع موتور">
      {ENGINE_FILTERS.map(f => <button key={f.id} type="button" className="lx-filter" aria-pressed={filter === f.id} onClick={() => setFilter(f.id)}>{f.label}</button>)}
    </div>
    <div className="lx-exp-grid">
      {list.map(e => {
        const meta = ENGINE_META[e.engine];
        return <article key={e.id} className={`lx-exp ep-card ep-card-interactive tone-${meta.tone}`}>
          <LabThumb kind={e.lab} />
          <div className="lx-exp-body">
            <div className="lx-exp-top">
              <span className={`lx-engine tone-${meta.tone}`}><b>{meta.label}</b><small>{meta.sub}</small></span>
              <span className="lx-grade">پایه {GRADE_TXT[e.grade]}</span>
            </div>
            <h2>{e.title}</h2>
            <p>{e.discover}</p>
            <div className="lx-exp-foot">
              <span className="lx-time"><Clock size={13} />حدود {fa(e.minutes)} دقیقه</span>
              <button type="button" className="ep-btn-primary lx-enter" onClick={() => go({exp: e.id})}>ورود به آزمایش <ArrowLeft size={14} /></button>
            </div>
          </div>
        </article>;
      })}
    </div>
    {list.length === 0 && <p className="lx-empty">برای این فیلتر آزمایشی در این مبحث نیست.</p>}
  </section>;
}

/* ------------------------------------------------------------------ */
/*  Level 4 — focused workspace                                        */
/* ------------------------------------------------------------------ */
function LabWorkspace({subject, topic, exp, go}: {subject: Subject; topic: Topic; exp: Experiment; go: ReturnType<typeof useLabRoute>['go']}) {
  useEffect(() => {
    try {
      window.localStorage.setItem(RESUME_KEY, JSON.stringify({subject: subject.id, topic: topic.id, exp: exp.id}));
    } catch { /* storage may be unavailable; resume is optional */ }
  }, [subject.id, topic.id, exp.id]);
  const meta = ENGINE_META[exp.engine];
  const Lab = LAB_COMPONENTS[exp.lab];
  return <section className="lx-workspace" aria-label="کارگاه تعاملی">
    <div className="lx-ws-bar">
      <button type="button" className="ep-btn-secondary lx-back" onClick={() => go({exp: null})}><ArrowRight size={14} />بازگشت به مبحث</button>
      <span className={`lx-engine tone-${meta.tone}`}><b>{meta.label}</b><small>{meta.sub}</small></span>
      <span className="lx-grade">پایه {GRADE_TXT[exp.grade]} · {exp.title}</span>
    </div>
    <LabExpContext.Provider value={exp.id}><Lab {...labProps(exp.lab)} /></LabExpContext.Provider>
  </section>;
}

/* ------------------------------------------------------------------ */
/*  Explorer                                                           */
/* ------------------------------------------------------------------ */
function Explorer() {
  const route = useLabRoute();
  const {subject, topic, exp, go} = route;
  const crumbs = <Crumbs subject={subject} topic={topic} exp={exp} go={go} />;

  let body;
  if (subject && topic && exp) body = <LabWorkspace subject={subject} topic={topic} exp={exp} go={go} />;
  else if (subject && topic) body = <ExperimentLevel subject={subject} topic={topic} go={go} />;
  else if (subject) body = <TopicLevel subject={subject} go={go} />;
  else body = <SubjectLevel go={go} />;

  return <>
    {crumbs}
    {body}
  </>;
}

export default function LabExplorer() {
  return <div className="lx">
    <Suspense fallback={<LabLoading />}>
      <Explorer />
    </Suspense>
  </div>;
}
