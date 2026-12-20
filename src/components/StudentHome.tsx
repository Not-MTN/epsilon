'use client';
import {useMemo, useState} from 'react';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import {
  ArrowLeft, ArrowRight, BookOpen, FlaskConical, Activity, GraduationCap, Flame,
  CalendarCheck, CheckCircle2, Sparkles, Map as MapIcon, Play, Brain, Layers,
} from 'lucide-react';
import {chapters, connections, type Track} from '@/data/curriculum-graph';
import {resolveChapter} from '@/lib/core';
import {toPersianDigits} from '@/lib/persian';
import {db} from '@/lib/db';
import {useProgress} from '@/lib/progress';
import {renderSafeMath} from '@/lib/math';
import {
  FAMILY_META, FILTERS, GRADE_NAME, bookNumber, chaptersFor, combinedTagsFor, familyOf, iconFor,
} from '@/lib/curriculum-ui';
import {useEffect} from 'react';

const KnowledgeMap = dynamic(() => import('./KnowledgeMap'), {ssr: false});

const fa = (n: number | string) => toPersianDigits(n);
const pctFmt = (v: number) => `${fa(Math.round(v))}٪`;

const MOTIF_FORMULA: Record<string, string> = {
  physics: 'v = v_0 + a t',
  chemistry: '\\Delta H = \\sum \\Delta H_f',
  math: 'f^{\\prime}(x) = \\lim_{h \\to 0} \\frac{f(x+h)-f(x)}{h}',
  geometry: 'a^2 + b^2 = c^2',
  discrete: '\\sum_{v} \\deg(v) = 2|E|',
  biology: 'ATP \\rightarrow ADP + P_i',
  geology: 'P = \\rho g h',
};

type Chapter = (typeof chapters)[number];

/* ------------------------------------------------------------------ */
/*  Small building blocks                                              */
/* ------------------------------------------------------------------ */

function ProgressRing({value, label, tone = 'var(--blue)', size = 86}: {value: number; label: string; tone?: string; size?: number}) {
  const r = 46;
  const circumference = 2 * Math.PI * r;
  const clamped = Math.max(0, Math.min(1, value));
  const pct = Math.round(clamped * 100);
  return (
    <div className="ep-ring" style={{'--ring-tone': tone, width: size, height: size} as React.CSSProperties}>
      <svg viewBox="0 0 120 120" role="img" aria-label={label}>
        <circle cx="60" cy="60" r={r} className="ep-ring-track" />
        <circle
          cx="60" cy="60" r={r}
          className="ep-ring-fill"
          strokeDasharray={`${circumference * clamped} ${circumference}`}
        />
      </svg>
      <div className="ep-ring-label">
        <b>{fa(pct)}٪</b>
        <span>{label}</span>
      </div>
    </div>
  );
}

type ModeDef = {
  key: string; title: string; benefit: string; href: (id: string) => string;
  Icon: typeof BookOpen; tint: string;
};

const MODES: ModeDef[] = [
  {key: 'lesson', title: 'درسنامه پویا', benefit: 'شهود گام‌به‌گام، از حدس تا رابطهٔ ریاضی', href: id => `/lesson?chapter=${encodeURIComponent(id)}`, Icon: BookOpen, tint: '#3B66F5'},
  {key: 'lab', title: 'آزمایشگاه مجازی', benefit: 'شبیه‌سازی زنده برای دیدنِ قانون در عمل', href: id => `/lab?chapter=${encodeURIComponent(id)}`, Icon: FlaskConical, tint: '#10B981'},
  {key: 'solver', title: 'تست و حل متحرک', benefit: 'حل چهارمرحله‌ای با کالبدشکافی گزینه‌ها', href: id => `/solver?chapter=${encodeURIComponent(id)}`, Icon: Activity, tint: '#F43F5E'},
  {key: 'nahaei', title: 'امتحان نهایی (۶۰٪)', benefit: 'بارم‌بندی رسمی مصحح و بازخورد گام‌به‌گام', href: id => `/nahaei?chapter=${encodeURIComponent(id)}`, Icon: GraduationCap, tint: '#F97316'},
];

/* ------------------------------------------------------------------ */
/*  Hero + metrics                                                     */
/* ------------------------------------------------------------------ */

function HeroChapter({chapter, next}: {chapter: Chapter; next: Chapter}) {
  const Icon = iconFor(chapter);
  const meta = FAMILY_META[familyOf(chapter)];
  const bookNum = bookNumber(chapter.subject);
  const bookTitle = bookNum ? `${chapter.subject} · پایه ${GRADE_NAME[chapter.grade]}` : `پایه ${GRADE_NAME[chapter.grade]}`;
  const steps = ['شهود', 'کاوش', 'رابطه', 'تمرین', 'جمع‌بندی'];
  const currentStep = 1;

  return (
    <article className="ep-hero xl:col-span-7" aria-label="ادامه مسیر یادگیری">
      <span className="ep-hero-motif" aria-hidden="true">
        <span className="ep-hero-blob a" /><span className="ep-hero-blob b" /><span className="ep-hero-grid" />
      </span>


      <div className="ep-hero-inner">
        <div className="ep-hero-top">
          <span className="ep-hero-pill"><Play size={12} />ادامه مسیر یادگیری</span>
          <span className="ep-hero-book"><Icon size={14} />{bookTitle}</span>
        </div>

        <div className="ep-hero-body">
          <div className="ep-hero-copy">
            <h1 className="ep-hero-title">{chapter.title}</h1>
            <p className="ep-hero-sub">
              گام {fa(currentStep + 1)} از {fa(steps.length)} · {steps[currentStep]} در «{chapter.title}»
            </p>
            <span
              className="ep-hero-formula"
              dir="ltr"
              aria-hidden="true"
              dangerouslySetInnerHTML={{__html: renderSafeMath(MOTIF_FORMULA[familyOf(chapter)] || MOTIF_FORMULA.math)}}
            />
          </div>
          <span className="ep-hero-emblem" style={{'--c': meta.color} as React.CSSProperties}><Icon size={26} strokeWidth={2} /></span>
        </div>

        <div className="ep-hero-progress">
          <div className="ep-hero-progress-head">
            <span>پیشرفت این فصل</span>
            <b>{fa(20)}٪</b>
          </div>
          <div className="ep-hero-track" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={20} aria-label="پیشرفت فصل فعال">
            <i style={{width: '20%'}} />
          </div>
          <div className="ep-hero-steps" aria-hidden="true">
            {steps.map((s, i) => (
              <span key={s} className={i < currentStep ? 'done' : i === currentStep ? 'now' : ''}>{s}</span>
            ))}
          </div>
        </div>

        <div className="ep-hero-actions">
          <Link className="ep-hero-cta" href={`/lesson?chapter=${encodeURIComponent(chapter.id)}`}>
            ادامه یادگیری <ArrowLeft size={16} />
          </Link>
          <Link className="ep-hero-secondary" href={`/lab?chapter=${encodeURIComponent(chapter.id)}`}>
            <FlaskConical size={15} />کارگاه تعاملی
          </Link>
        </div>

        <div className="ep-hero-next">
          <Layers size={13} />
          <span>فصل بعدی: <b>{next.title}</b> · {next.subject}</span>
        </div>
      </div>
    </article>
  );
}

function TodayCard({done, goal, streak}: {done: number; goal: number; streak: number}) {
  const ratio = goal > 0 ? done / goal : 0;
  const remaining = Math.max(0, goal - done);
  const status = done >= goal
    ? 'هدف امروز کامل شد! همین روند را نگه دار.'
    : done > 0
      ? `${fa(remaining)} اقدام دیگر تا بستن هدف امروز`
      : 'با یک درس کوتاه یا مرور، امروز را شروع کن';
  return (
    <article className="ep-card ep-card-interactive ep-metric">
      <div className="ep-metric-head">
        <span className="ep-icon-badge" style={{'--tint': '#F59E0B'} as React.CSSProperties}><Flame size={16} /></span>
        <div>
          <h3>هدف امروز</h3>
          <small>تداوم مطالعه</small>
        </div>
      </div>
      <div className="ep-metric-body">
        <ProgressRing value={ratio} label="از هدف روز" tone="#F59E0B" />
        <div className="ep-metric-stats">
          <div className="ep-stat"><b>{fa(streak)}</b><span>روز پیاپی</span></div>
          <div className="ep-stat"><b>{fa(done)}</b><span>اقدام امروز</span></div>
        </div>
      </div>
      <p className="ep-metric-status"><CalendarCheck size={13} />{status}</p>
    </article>
  );
}

function ReviewCard({due, reviewedShare}: {due: number; reviewedShare: number}) {
  const allDone = due === 0;
  return (
    <article className="ep-card ep-card-interactive ep-metric">
      <div className="ep-metric-head">
        <span className="ep-icon-badge" style={{'--tint': '#0D9488'} as React.CSSProperties}><Brain size={16} /></span>
        <div>
          <h3>مرور فعال حافظه</h3>
          <small>کارت‌های سررسید امروز</small>
        </div>
      </div>
      <div className="ep-metric-body">
        <ProgressRing value={allDone ? 1 : Math.max(0.04, reviewedShare * 0.35)} label="نرخ مرور" tone="#0D9488" />
        <div className="ep-metric-stats">
          <div className="ep-stat"><b>{fa(due)}</b><span>{allDone ? 'همه مرور شد' : 'کارت امروز'}</span></div>
        </div>
      </div>
      {allDone
        ? <p className="ep-metric-status ok"><CheckCircle2 size={13} />همه کارت‌ها مرور شدند ✓</p>
        : <Link className="ep-btn-secondary ep-metric-cta" href="/speed?tab=vault">
            شروع مرور <ArrowLeft size={14} />
          </Link>}
    </article>
  );
}

/* ------------------------------------------------------------------ */
/*  Chapter progression cards                                          */
/* ------------------------------------------------------------------ */

function ChapterCard({chapter, active, studied, connections}: {chapter: Chapter; active: boolean; studied: boolean; connections: ReadonlyArray<{from: string; to: string}>}) {
  const Icon = iconFor(chapter);
  const meta = FAMILY_META[familyOf(chapter)];
  const tags = combinedTagsFor(chapter.title, connections);
  const value = active ? 0.2 : studied ? 0.45 : 0;
  const r = 17;
  const circumference = 2 * Math.PI * r;
  return (
    <article className={`ep-chapter ep-card${active ? ' is-active' : ''}`} style={{'--c': meta.color} as React.CSSProperties}>
      <div className="ep-chapter-top">
        <span className="ep-chapter-emblem"><Icon size={22} strokeWidth={2} /></span>
        <span className="ep-chapter-ring" title={`تسلط ${pctFmt(value * 100)}`}>
          <svg viewBox="0 0 44 44" aria-hidden="true">
            <circle cx="22" cy="22" r={r} className="ep-chapter-ring-track" />
            <circle cx="22" cy="22" r={r} className="ep-chapter-ring-fill" strokeDasharray={`${circumference * value} ${circumference}`} />
          </svg>
          <b>{fa(Math.round(value * 100))}٪</b>
        </span>
      </div>
      <div className="ep-chapter-body">
        <span className="ep-chapter-book">{chapter.subject} · پایه {GRADE_NAME[chapter.grade]}</span>
        <h3>{chapter.title}</h3>
        <div className="ep-chapter-tags">
          {active && <span className="ep-tag ep-tag-active">فصل فعال</span>}
          {studied && !active && <span className="ep-tag ep-tag-done">مرور شده</span>}
          {tags.slice(0, 1).map(t => <span key={t} className="ep-tag ep-tag-combo">ترکیبی: {t}</span>)}
        </div>
      </div>
      <div className="ep-chapter-actions">
        <Link className="ep-btn-primary ep-chapter-btn" href={`/lesson?chapter=${encodeURIComponent(chapter.id)}`}>
          <BookOpen size={14} />درسنامه
        </Link>
        <Link className="ep-btn-secondary ep-chapter-btn" href={`/lab?chapter=${encodeURIComponent(chapter.id)}`}>
          <FlaskConical size={14} />آزمایشگاه
        </Link>
      </div>
    </article>
  );
}

/* ------------------------------------------------------------------ */
/*  Dashboard (Mode 1)                                                 */
/* ------------------------------------------------------------------ */

function Dashboard({onOpenMap}: {onOpenMap: () => void}) {
  const [track, setTrack] = useState<Track>('math');
  const [grade, setGrade] = useState<10 | 11 | 12>(10);
  const [activeId, setActiveId] = useState('');
  const [profileReady, setProfileReady] = useState(false);
  const [filter, setFilter] = useState('all');
  const {progress} = useProgress();

  useEffect(() => {
    db.profiles.toCollection().first().then(p => {
      if (p) {
        if (p.track) setTrack(p.track);
        if (p.grade) setGrade(p.grade);
        const urlCh = new URLSearchParams(window.location.search).get('chapter');
        const requested = urlCh || p.active || p.lastVisitedChapterId || '';
        const id = resolveChapter(requested, p.track || 'math', chapters);
        setActiveId(id);
      }
      setProfileReady(true);
    }).catch(() => setProfileReady(true));
  }, []);

  const active = useMemo(
    () => chapters.find(c => c.id === activeId) || chapters.find(c => c.track === track && c.grade === grade) || chapters[0],
    [activeId, track, grade],
  );

  const gradeList = useMemo(() => chaptersFor(track, grade), [track, grade]);
  const ordered = useMemo(() => {
    const idx = gradeList.findIndex(c => c.id === active?.id);
    return idx > 0 ? [...gradeList.slice(idx), ...gradeList.slice(0, idx)] : gradeList;
  }, [gradeList, active]);
  const filtered = useMemo(() => {
    const def = FILTERS[track].find(f => f.key === filter);
    const fams = def?.families ?? null;
    return ordered.filter(c => !fams || fams.includes(familyOf(c)));
  }, [ordered, filter, track]);
  const nextChapter = ordered[1] || active;
  const studiedSet = useMemo(() => new Set(progress.studiedChapters), [progress.studiedChapters]);
  const activeChapter = active;

  if (!profileReady || !activeChapter) {
    return (
      <div className="ep-home">
        <div className="ep-hero-skeleton ep-card" aria-hidden="true" />
      </div>
    );
  }

  const todayActions = progress.todaySessions + progress.todayReviews;
  const dailyGoal = 3;

  return (
    <div className="ep-home">
      <div className="ep-home-head">
        <div>
          <h2 className="ep-home-title">پیشخوان یادگیری</h2>
          <p className="ep-home-sub">مسیر امروزت را از همین‌جا ادامه بده؛ پیشرفت روی همین دستگاه ذخیره می‌شود.</p>
        </div>
        <span className="ep-home-badge"><Sparkles size={13} />پایه {GRADE_NAME[grade]} · مسیر {track === 'math' ? 'ریاضی و فیزیک' : 'علوم تجربی'}</span>
      </div>

      {/* Row 1: hero + metrics */}
      <section className="ep-row ep-row-top" aria-label="مسیر یادگیری و شاخص‌های زنده">
        <HeroChapter chapter={activeChapter} next={nextChapter} />
        <div className="ep-metrics xl:col-span-5">
          <TodayCard done={todayActions} goal={dailyGoal} streak={progress.streak} />
          <ReviewCard due={progress.dueReviews} reviewedShare={progress.reviewedShare} />
        </div>
      </section>

      {/* Row 2: quick launch modes */}
      <section className="ep-modes" aria-label="حالت‌های مطالعه">
        {MODES.map(m => (
          <Link key={m.key} className="ep-mode ep-card ep-card-interactive" href={m.href(activeChapter.id)}>
            <span className="ep-icon-badge" style={{'--tint': m.tint} as React.CSSProperties}><m.Icon size={18} /></span>
            <span className="ep-mode-copy">
              <strong>{m.title}</strong>
              <small>{m.benefit}</small>
            </span>
            <ArrowLeft size={16} className="ep-mode-arrow" />
          </Link>
        ))}
      </section>

      {/* Row 3: guided grade roadmap */}
      <section className="ep-roadmap" aria-label="نقشه راه پایه">
        <div className="ep-roadmap-head">
          <div>
            <h2>نقشه راه پایه {GRADE_NAME[grade]}</h2>
            <p>{fa(gradeList.length)} فصل در {track === 'math' ? 'رشتهٔ ریاضی و فیزیک' : 'رشتهٔ علوم تجربی'} · فصل فعال: {activeChapter.title}</p>
          </div>
          <button type="button" className="ep-btn-secondary ep-map-cta" onClick={onOpenMap}>
            <MapIcon size={15} />نمای کامل نقشه سه‌ساله <span aria-hidden="true">↗</span>
          </button>
        </div>

        <div className="ep-filters" role="tablist" aria-label="فیلتر درس‌ها">
          {FILTERS[track].map(f => (
            <button
              key={f.key}
              role="tab"
              type="button"
              aria-selected={filter === f.key}
              className={`ep-filter-btn${filter === f.key ? ' is-active' : ''}`}
              onClick={() => setFilter(f.key)}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div className="ep-chapter-grid">
          {filtered.map(c => (
            <ChapterCard
              key={c.id}
              chapter={c}
              active={c.id === activeChapter.id}
              studied={studiedSet.has(c.id)}
              connections={connections}
            />
          ))}
        </div>
        {filtered.length === 0 && (
          <p className="ep-empty">در این درس برای پایه {GRADE_NAME[grade]} فصلی ثبت نشده است.</p>
        )}
      </section>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Home (mode switcher + 3-year map)                                  */
/* ------------------------------------------------------------------ */

export default function StudentHome() {
  const [mode, setMode] = useState<'home' | 'map'>('home');
  const mapDefaults = useMemo(() => undefined, []);
  const tabSwitch = (
    <div className="ep-mode-switch" role="tablist" aria-label="نمای صفحه اصلی">
      <button
        type="button"
        role="tab"
        aria-selected={mode === 'home'}
        className={mode === 'home' ? 'is-active' : ''}
        onClick={() => setMode('home')}
      >
        پیشخوان یادگیری
      </button>
      <button
        type="button"
        role="tab"
        aria-selected={mode === 'map'}
        className={mode === 'map' ? 'is-active' : ''}
        onClick={() => setMode('map')}
      >
        نقشه کامل سه‌ساله
      </button>
    </div>
  );

  if (mode === 'map') {
    return (
      <div className="ep-home-wrap is-map-mode">
        <div className="ep-map-panel" aria-label="نقشه کامل سه‌ساله">
          <KnowledgeMap defaults={mapDefaults} />
          <div className="ep-map-floating">
            <button type="button" className="ep-btn-secondary ep-back-btn" onClick={() => setMode('home')}>
              <ArrowRight size={14} />بازگشت به پیشخوان
            </button>
            <div className="ep-mode-switch" role="tablist" aria-label="نمای صفحه اصلی">
              <button type="button" role="tab" aria-selected={false} onClick={() => setMode('home')}>
                پیشخوان یادگیری
              </button>
              <button type="button" role="tab" aria-selected onClick={() => setMode('map')} className="is-active">
                نقشه کامل سه‌ساله
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="ep-home-wrap">
      {tabSwitch}
      <Dashboard onOpenMap={() => setMode('map')} />
    </div>
  );
}
