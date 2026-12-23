'use client';
import {Suspense, useEffect, useMemo, useState} from 'react';
import {useRouter, useSearchParams, usePathname} from 'next/navigation';
import dynamic from 'next/dynamic';
import {ArrowLeft, ArrowRight, Atom, FlaskConical, Sigma, Network, Shapes, Dna, Clock, History, Eye, EyeOff} from 'lucide-react';
import {
  LAB_SUBJECTS, ENGINE_META, allExperiments, experimentIn, readyCounts, subjectById, topicIn,
  type Experiment, type Subject, type Topic,
} from '@/data/labCatalog';
import {toPersianDigits} from '@/lib/persian';

const fa = (n: number | string) => toPersianDigits(n);
const RESUME_KEY = 'epsilon-lab-resume';
const GRADE_TXT: Record<number, string> = {10: 'دهم', 11: 'یازدهم', 12: 'دوازدهم'};

const CircuitSandboxLab = dynamic(() => import('./CircuitSandboxLab'), {ssr: false, loading: () => <LabLoading />});
const TitrationSandboxLab = dynamic(() => import('./TitrationSandboxLab'), {ssr: false, loading: () => <LabLoading />});
const PhysicsGraphLab = dynamic(() => import('./PhysicsGraphLab'), {ssr: false, loading: () => <LabLoading />});
const GraphTheoryLab = dynamic(() => import('./GraphTheoryLab'), {ssr: false, loading: () => <LabLoading />});
const CalculusFunctionLab = dynamic(() => import('./CalculusFunctionLab'), {ssr: false, loading: () => <LabLoading />});

function LabLoading() {
  return <div className="lab-panel lx-loading">در حال آماده‌سازی آزمایشگاه…</div>;
}

const SUBJECT_ICON: Record<string, typeof Atom> = {physics: Atom, chemistry: FlaskConical, math: Sigma, discrete: Network, geometry: Shapes, biology: Dna};
const SUBJECT_TINT: Record<string, string> = {physics: '#3B66F5', chemistry: '#0D9488', math: '#7C3AED', discrete: '#DB2777', geometry: '#D97706', biology: '#059669'};

/* ------------------------------------------------------------------ */
/*  Inline SVG schematic thumbnails (light & night safe via tokens)     */
/* ------------------------------------------------------------------ */
function Thumb({kind}: {kind: Experiment['schematic']}) {
  const common = {viewBox: '0 0 160 92', className: 'lx-thumb', 'aria-hidden': true as const};
  if (kind === 'circuit') return <svg {...common}>
    <rect x="28" y="20" width="104" height="52" rx="6" className="lx-th-wire" fill="none" />
    <rect x="18" y="36" width="20" height="20" rx="4" className="lx-th-fill" />
    <line x1="70" y1="20" x2="84" y2="20" className="lx-th-wire" />
    <rect x="84" y="13" width="24" height="14" rx="4" className="lx-th-fill" />
    <circle cx="124" cy="46" r="11" className="lx-th-glow" />
  </svg>;
  if (kind === 'titration') return <svg {...common}>
    <rect x="72" y="6" width="8" height="34" rx="2" className="lx-th-glass" />
    <rect x="70" y="32" width="12" height="8" className="lx-th-titrant" />
    <path d="M 52 60 L 62 44 L 98 44 L 108 60 Q 110 80 96 80 L 64 80 Q 50 80 52 60 Z" className="lx-th-glass" />
    <path d="M 58 62 L 64 52 L 96 52 L 102 62 L 102 74 L 58 74 Z" className="lx-th-liquid" />
  </svg>;
  if (kind === 'incline') return <svg {...common}>
    <path d="M 18 76 L 142 76 L 142 22 Z" className="lx-th-fill" />
    <path d="M 18 76 L 142 22" className="lx-th-wire" />
    <rect x="86" y="30" width="18" height="12" rx="3" transform="rotate(-23 95 36)" className="lx-th-block" />
  </svg>;
  if (kind === 'graph') return <svg {...common}>
    <line x1="34" y1="22" x2="80" y2="14" className="lx-th-wire" />
    <line x1="80" y1="14" x2="126" y2="30" className="lx-th-wire" />
    <line x1="34" y1="22" x2="62" y2="70" className="lx-th-wire" />
    <line x1="126" y1="30" x2="106" y2="72" className="lx-th-wire" />
    <line x1="62" y1="70" x2="106" y2="72" className="lx-th-wire" />
    {[[34, 22], [80, 14], [126, 30], [62, 70], [106, 72]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="7" className={i % 2 ? 'lx-th-node odd' : 'lx-th-node'} />)}
  </svg>;
  return <svg {...common}>
    <line x1="14" y1="78" x2="14" y2="10" className="lx-th-axis" />
    <line x1="14" y1="78" x2="150" y2="78" className="lx-th-axis" />
    <path d="M 18 72 Q 60 72 84 40 T 146 14" className="lx-th-curve" />
    <path d="M 40 62 L 118 30" className="lx-th-tangent" />
    <circle cx="72" cy="50" r="4.5" className="lx-th-node" />
  </svg>;
}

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
  const target = useMemo(() => allExperiments().find(x => x.exp.id === last?.exp), [last]);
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
        return <button key={s.id} type="button" className="lx-subject ep-card ep-card-interactive" onClick={() => go({subject: s.id, topic: null, exp: null})} style={{'--c': SUBJECT_TINT[s.id]} as React.CSSProperties}>
          <span className="lx-subject-ic"><Icon size={22} strokeWidth={2} /></span>
          <span className="lx-subject-copy">
            <strong>{s.title}</strong>
            <small>{s.short}</small>
          </span>
          <span className="lx-counts">{fa(c.topics)} مبحث فعال • {fa(c.experiments)} آزمایش آماده</span>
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
  const [readyOnly, setReadyOnly] = useState(false);
  const topics = subject.topics.filter(t => !readyOnly || t.status === 'ready');
  return <section className="lx-level" aria-label="انتخاب مبحث">
    <header className="lx-head">
      <h1>{subject.title}</h1>
      <p>مبحث را انتخاب کن تا آزمایش‌های آمادهٔ آن نمایش داده شود.</p>
    </header>
    <div className="lx-toolbar">
      <button type="button" className="lx-filter" aria-pressed={readyOnly} onClick={() => setReadyOnly(v => !v)}>
        {readyOnly ? <Eye size={14} /> : <EyeOff size={14} />}فقط آزمایش‌های آماده
      </button>
    </div>
    <div className="lx-topic-grid">
      {topics.map(t => {
        const ready = t.status === 'ready';
        return <button key={t.id} type="button" disabled={!ready} className={`lx-topic ep-card${ready ? ' ep-card-interactive' : ' is-soon'}`}
          onClick={() => ready && go({topic: t.id, exp: null})}>
          <span className="lx-topic-title">{t.title}</span>
          <span className={`lx-badge ${ready ? 'ready' : 'soon'}`}>{ready ? `${fa(t.experiments.length)} آزمایش آماده` : 'به‌زودی'}</span>
          {ready && <span className="lx-cta">ورود به مبحث <ArrowLeft size={14} /></span>}
        </button>;
      })}
      {topics.length === 0 && <p className="lx-empty">برای این درس هنوز آزمایش آمادهٔ قابل‌نمایش وجود ندارد.</p>}
    </div>
  </section>;
}

/* ------------------------------------------------------------------ */
/*  Level 3 — experiments                                              */
/* ------------------------------------------------------------------ */
function ExperimentLevel({subject, topic, go}: {subject: Subject; topic: Topic; go: ReturnType<typeof useLabRoute>['go']}) {
  return <section className="lx-level" aria-label="آزمایش‌های این مبحث">
    <header className="lx-head">
      <h1>{topic.title}</h1>
      <p>آزمایش‌های این مبحث · {subject.title}</p>
    </header>
    {topic.experiments.length === 0
      ? <p className="lx-empty">این مبحث به‌زودی اضافه می‌شود.</p>
      : <div className="lx-exp-grid">
        {topic.experiments.map(e => {
          const meta = ENGINE_META[e.engine];
          return <article key={e.id} className={`lx-exp ep-card ep-card-interactive tone-${meta.tone}`}>
            <Thumb kind={e.schematic} />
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
      </div>}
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
  const Lab = exp.lab === 'circuit' ? CircuitSandboxLab
    : exp.lab === 'titration' ? TitrationSandboxLab
      : exp.lab === 'incline' ? PhysicsGraphLab
        : exp.lab === 'graph' ? GraphTheoryLab
          : CalculusFunctionLab;
  return <section className="lx-workspace" aria-label="کارگاه تعاملی">
    <div className="lx-ws-bar">
      <button type="button" className="ep-btn-secondary lx-back" onClick={() => go({exp: null})}><ArrowRight size={14} />بازگشت به مبحث</button>
      <span className={`lx-engine tone-${meta.tone}`}><b>{meta.label}</b><small>{meta.sub}</small></span>
      <span className="lx-grade">پایه {GRADE_TXT[exp.grade]} · {exp.title}</span>
    </div>
    <Lab />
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
