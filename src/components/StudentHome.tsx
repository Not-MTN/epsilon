'use client';
import {Suspense, useEffect, useMemo, useState} from 'react';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import {useRouter, useSearchParams, usePathname} from 'next/navigation';
import {
  ArrowLeft, ArrowRight, BookOpen, FlaskConical, GraduationCap, Activity, Flame, Brain, Map as MapIcon,
  Play, Layers, CheckCircle2, Target,
} from 'lucide-react';
import {chapters, connections, type Track} from '@/data/curriculum-graph';
import {resolveChapter} from '@/lib/core';
import {toPersianDigits} from '@/lib/persian';
import {db} from '@/lib/db';
import {useLabCompletions, useProgress} from '@/lib/progress';
import {
  FAMILY_META, FAMILY_ORDER, GRADE_NAME, combinedTagsFor, familyOf, iconFor, type Family,
} from '@/lib/curriculum-ui';
import {labQueryForChapter, labLinkForChapter} from '@/data/labCatalog';

const KnowledgeMap = dynamic(() => import('./KnowledgeMap'), {ssr: false});

const fa = (n: number | string) => toPersianDigits(n);
const pct = (v: number) => `${fa(Math.round(v))}٪`;

type Chapter = (typeof chapters)[number];
const GRADES: Array<10 | 11 | 12> = [10, 11, 12];

/** Book names shown on the subject grid, per track. */
const BOOK_TITLE: Record<Track, Partial<Record<Family, string>>> = {
  math: {physics: 'فیزیک', math: 'حسابان و ریاضی', discrete: 'ریاضیات گسسته', chemistry: 'شیمی', geometry: 'هندسه'},
  bio: {biology: 'زیست‌شناسی', chemistry: 'شیمی', physics: 'فیزیک', math: 'ریاضی', geology: 'زمین‌شناسی'},
};

const OVERVIEW: Record<Family, string> = {
  physics: 'در این فصل می‌فهمی این پدیده چرا رخ می‌دهد؛ ابتدا شهود فیزیکی را می‌سازی، سپس رابطه‌ها را با مثال‌های کوتاه می‌بینی.',
  chemistry: 'در این فصل ساختار و واکنش‌های ماده را با زبان روزمره می‌فهمی و بعد قانون‌های کمی آن را در حل مسئله به کار می‌بری.',
  math: 'در این فصل مفهوم را از نمودار و شهود شروع می‌کنی و به تعریف دقیق و قاعده‌های محاسباتی می‌رسی.',
  geometry: 'در این فصل شکل‌ها را رسم و استدلال می‌کنی تا رابطه‌های طولی و تشابه را خودت کشف کنی.',
  discrete: 'در این فصل ساختارهای شمارشی و گراف را مدل‌سازی می‌کنی و قاعده‌های اثبات‌پذیر را یاد می‌گیری.',
  biology: 'در این فصل مکانیسم‌های زیستی را از سطح یاخته تا اندام دنبال می‌کنی و ارتباط آن‌ها را می‌بینی.',
  geology: 'در این فصل فرایندهای زمین را در مقیاس زمانی و مکانی بررسی می‌کنی و کاربرد آن‌ها را می‌بینی.',
};

/**
 * Real chapter mastery from persisted records only:
 * 40٪ once a study session is recorded (telemetrySessions) + 60٪ once its linked lab mission is completed (labCompletions).
 * A fresh chapter is always 0.
 */
const masteryFor = (c: Chapter, studied: Set<string>, completed: Set<string>): number => {
  const exp = labLinkForChapter(c).exp;
  const labDone = !!exp && completed.has(exp);
  return (studied.has(c.id) ? 0.4 : 0) + (labDone ? 0.6 : 0);
};

/* ------------------------------------------------------------------ */
/*  Profile + URL state                                                */
/* ------------------------------------------------------------------ */
function useProfileState() {
  const [track, setTrack] = useState<Track>('math');
  const [grade, setGrade] = useState<10 | 11 | 12>(10);
  const [activeId, setActiveId] = useState('');
  const [ready, setReady] = useState(false);
  useEffect(() => {
    db.profiles.toCollection().first().then(p => {
      if (p) {
        if (p.track) setTrack(p.track);
        if (p.grade) setGrade(p.grade);
        const requested = p.active || p.lastVisitedChapterId || '';
        setActiveId(resolveChapter(requested, p.track || 'math', chapters));
      }
      setReady(true);
    }).catch(() => setReady(true));
  }, []);
  return {track, grade, activeId, ready};
}

function useHomeRoute() {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const go = (patch: Record<string, string | null>) => {
    const next = new URLSearchParams(params.toString());
    Object.entries(patch).forEach(([k, v]) => { if (v === null || v === '') next.delete(k); else next.set(k, v); });
    const qs = next.toString();
    router.push(qs ? `${pathname}?${qs}` : pathname, {scroll: false});
  };
  return {params, go};
}

/* ------------------------------------------------------------------ */
/*  Momentum strip                                                     */
/* ------------------------------------------------------------------ */
function ContinueCard({chapter, value, onOpenHub}: {chapter: Chapter; value: number; onOpenHub: () => void}) {
  const Icon = iconFor(chapter);
  const family = familyOf(chapter);
  const meta = FAMILY_META[family];
  return <article className="sh-continue" style={{'--c': meta.color} as React.CSSProperties} aria-label="ادامه آخرین مطالعه">
    <div className="sh-continue-top">
      <span className="sh-continue-kicker"><Play size={12} />ادامه آخرین مطالعه</span>
      <span className="sh-continue-book"><Icon size={14} />{chapter.subject} · پایه {GRADE_NAME[chapter.grade]}</span>
    </div>
    <h2 className="sh-continue-title">{chapter.title}</h2>
    <div className="sh-progress">
      <div className="sh-progress-head"><span>پیشرفت این فصل</span><b>{pct(Math.round(value * 100))}</b></div>
      <div className="sh-track" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(value * 100)} aria-label="پیشرفت فصل فعال"><i style={{width: `${Math.round(value * 100)}%`}} /></div>
    </div>
    <div className="sh-continue-actions">
      <Link className="sh-cta" href={`/lesson?chapter=${encodeURIComponent(chapter.id)}`}>ادامه یادگیری <ArrowLeft size={16} /></Link>
      <button type="button" className="sh-link" onClick={onOpenHub}>سرفصل‌های این درس<ArrowLeft size={14} /></button>
    </div>
  </article>;
}

function MetricCard({icon, tint, title, value, sub, href, children}: {icon: React.ReactNode; tint: string; title: string; value: string; sub: string; href?: string; children?: React.ReactNode}) {
  const body = <>
    <div className="sh-metric-head">
      <span className="ep-icon-badge" style={{'--tint': tint} as React.CSSProperties}>{icon}</span>
      <div><h3>{title}</h3><small>{sub}</small></div>
    </div>
    <b className="sh-metric-val">{value}</b>
    {children}
  </>;
  return href
    ? <Link href={href} className="sh-metric ep-card ep-card-interactive">{body}</Link>
    : <article className="sh-metric ep-card">{body}</article>;
}

function MomentumStrip({activeChapter, mastery, streak, todayDone, due, trackMastery, studied, onOpenHub}: {
  activeChapter: Chapter; mastery: (c: Chapter) => number; streak: number; todayDone: number; due: number; trackMastery: number; studied: Set<string>; onOpenHub: () => void;
}) {
  return <section className="sh-momentum" aria-label="ادامه مطالعه و شاخص‌ها">
    <ContinueCard chapter={activeChapter} value={mastery(activeChapter)} onOpenHub={onOpenHub} />
    <div className="sh-metrics">
      <MetricCard icon={<Flame size={16} />} tint="#F59E0B" title="تداوم مطالعه" sub={`${fa(todayDone)} اقدام امروز`} value={`${fa(streak)} روز پیاپی`} />
      <MetricCard icon={<Brain size={16} />} tint="#0D9488" title="مرور فعال حافظه" sub={due === 0 ? 'همه مرور شد' : 'کارت سررسید امروز'}
        value={due === 0 ? 'کامل ✓' : `${fa(due)} کارت`} href="/speed?tab=vault" />
      <MetricCard icon={<Target size={16} />} tint="#2554EB" title="تسلط کل مسیر" sub={`${fa(studied.size)} فصل مطالعه‌شده`} value={pct(trackMastery * 100)}>
        <div className="sh-track thin" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(trackMastery * 100)} aria-label="تسلط کل مسیر"><i style={{width: `${Math.round(trackMastery * 100)}%`}} /></div>
      </MetricCard>
    </div>
  </section>;
}

/* ------------------------------------------------------------------ */
/*  Subject book grid (zero charts)                                    */
/* ------------------------------------------------------------------ */
function SubjectGrid({track, mastery, onOpen}: {track: Track; mastery: (c: Chapter) => number; onOpen: (family: Family) => void}) {
  const books = FAMILY_ORDER[track].filter(f => BOOK_TITLE[track][f]);
  return <section className="sh-books" aria-label="درس‌ها">
    <h2 className="sh-section-title">درس‌های پایه‌های {track === 'math' ? 'ریاضی و فیزیک' : 'علوم تجربی'}</h2>
    <div className="sh-book-grid">
      {books.map(f => {
        const list = chapters.filter(c => c.track === track && familyOf(c) === f);
        const avg = list.length ? list.reduce((n, c) => n + mastery(c), 0) / list.length : 0;
        const meta = FAMILY_META[f];
        const Icon = meta.Icon;
        return <button key={f} type="button" className="sh-book ep-card ep-card-interactive" onClick={() => onOpen(f)} style={{'--c': meta.color} as React.CSSProperties}>
          <span className="sh-book-ic"><Icon size={22} strokeWidth={2} /></span>
          <strong className="sh-book-title">{BOOK_TITLE[track][f]}</strong>
          <small className="sh-book-count">{fa(list.length)} فصل در {fa(GRADES.filter(g => list.some(c => c.grade === g)).length)} پایه</small>
          <span className="sh-bar" aria-label={`تسلط ${pct(avg * 100)}`}><i style={{width: `${Math.round(avg * 100)}%`}} /></span>
          <span className="sh-book-foot"><b>{pct(avg * 100)}</b><span className="sh-cta-sm">ورود به درس <ArrowLeft size={14} /></span></span>
        </button>;
      })}
    </div>
  </section>;
}

/* ------------------------------------------------------------------ */
/*  Chapter study hub                                                  */
/* ------------------------------------------------------------------ */
function ChapterHub({track, family, grade: gradeParam, chapterParam, activeId, mastery, studied, profileGrade, go}: {
  track: Track; family: Family; grade: number | null; chapterParam: string | null; activeId: string; mastery: (c: Chapter) => number; studied: Set<string>; profileGrade: 10 | 11 | 12;
  go: (patch: Record<string, string | null>) => void;
}) {
  const bookTitle = BOOK_TITLE[track][family] || FAMILY_META[family].label;
  const available = GRADES.filter(g => chapters.some(c => c.track === track && c.grade === g && familyOf(c) === family));
  const grade = (gradeParam && available.includes(gradeParam as 10 | 11 | 12) ? gradeParam : available.includes(profileGrade) ? profileGrade : available[0]) as 10 | 11 | 12;
  const list = chapters.filter(c => c.track === track && c.grade === grade && familyOf(c) === family);
  const selected = list.find(c => c.id === chapterParam) || list.find(c => c.id === activeId) || list[0];
  const meta = FAMILY_META[family];

  if (!selected) {
    return <p className="sh-empty">برای این درس فصلی ثبت نشده است.</p>;
  }
  const value = mastery(selected);
  const isStudied = studied.has(selected.id);
  const overview = OVERVIEW[family];
  const tags = combinedTagsFor(selected.title, connections);
  const SelIcon = iconFor(selected);
  const labQ = labQueryForChapter(selected);

  return <section className="sh-hub" aria-label={`سرفصل‌های ${bookTitle}`}>
    <nav className="sh-crumbs" aria-label="مسیر">
      <button type="button" onClick={() => go({book: null, grade: null, chapter: null})}>پیشخوان و درس‌ها</button>
      <span aria-hidden="true">›</span>
      <span aria-current="page">{bookTitle} {GRADE_NAME[grade]}</span>
    </nav>

    <div className="sh-hub-top">
      <div className="sh-grade-tabs" role="tablist" aria-label="پایه">
        {available.map(g => <button key={g} type="button" role="tab" aria-selected={g === grade} className={g === grade ? 'active' : ''} onClick={() => go({grade: String(g), chapter: null})}>پایه {GRADE_NAME[g]}</button>)}
      </div>
      <button type="button" className="ep-btn-secondary sh-back" onClick={() => go({book: null, grade: null, chapter: null})}><ArrowRight size={14} />بازگشت به درس‌ها</button>
    </div>

    <div className="sh-hub-grid">
      {/* right column: chapter list */}
      <aside className="sh-chapters lg-col" aria-label="فصل‌ها">
        {list.map(c => {
          const ChIcon = iconFor(c);
          const active = c.id === selected.id;
          const m = mastery(c);
          const sub = combinedTagsFor(c.title, connections)[0];
          return <button key={c.id} type="button" className={`sh-ch${active ? ' is-active' : ''}`} aria-current={active ? 'true' : undefined}
            onClick={() => go({chapter: c.id})} style={{'--c': meta.color} as React.CSSProperties}>
            <span className="sh-ch-ic"><ChIcon size={17} /></span>
            <span className="sh-ch-copy">
              <span className="sh-ch-grade">پایه {GRADE_NAME[c.grade]}</span>
              <strong>{c.title}</strong>
              <small>{sub ? `ترکیبی با ${sub}` : bookTitle}</small>
            </span>
            <b className="sh-ch-pct">{pct(m * 100)}</b>
          </button>;
        })}
      </aside>

      {/* left column: roadmap */}
      <article className="sh-roadmap lg-col-main" aria-label="نقشهٔ مطالعهٔ فصل">
        <div className="sh-road-head">
          <span className="sh-road-ic"><SelIcon size={22} /></span>
          <div>
            <span className="sh-road-kicker">فصل انتخاب‌شده</span>
            <h2>{selected.title}</h2>
          </div>
        </div>
        <p className="sh-overview">{overview}</p>

        <div className="sh-meta-strip">
          <span><small>زمان پیشنهادی</small><b>{fa(40)} دقیقه</b></span>
          <span><small>گام‌های مطالعه</small><b>{fa(4)} گام</b></span>
          <span><small>امتحان نهایی</small><b>{selected.nahaei}</b></span>
          <span><small>تسلط فعلی</small><b>{pct(value * 100)}</b></span>
          {tags.length > 0 && <span><small>ترکیبی با</small><b>{tags[0]}</b></span>}
        </div>

        <ol className="sh-steps">
          <li className={isStudied ? 'done' : 'now'}>
            <Link href={`/lesson?chapter=${encodeURIComponent(selected.id)}`}>
              <span className="sh-step-n">{isStudied ? <CheckCircle2 size={15} /> : fa(1)}</span>
              <span className="sh-step-copy"><strong>درسنامهٔ مفهومی</strong><small>شهود، فرمول کلیدی و حدس مفهومی</small></span>
              <ArrowLeft size={15} />
            </Link>
          </li>
          <li>
            <Link href={`/textbook?chapter=${encodeURIComponent(selected.id)}`}>
              <span className="sh-step-n"><BookOpen size={15} /></span>
              <span className="sh-step-copy"><strong>کتاب درسی و تله‌های خط‌به‌خط</strong><small>متن کتاب با هشدار دام‌های رایج</small></span>
              <ArrowLeft size={15} />
            </Link>
          </li>
          <li>
            <Link href={labQ ? `/lab?${labQ}` : '/lab'}>
              <span className="sh-step-n"><FlaskConical size={15} /></span>
              <span className="sh-step-copy"><strong>آزمایشگاه تعاملی فصل</strong><small>{labQ ? 'آزمایش مرتبط با این مبحث' : 'آزمایشگاه این درس'}</small></span>
              <ArrowLeft size={15} />
            </Link>
          </li>
          <li>
            <Link href={`/solver?chapter=${encodeURIComponent(selected.id)}`}>
              <span className="sh-step-n"><Activity size={15} /></span>
              <span className="sh-step-copy"><strong>تست کنکور و امتحان نهایی</strong><small>حل متحرک تست و بارم‌بندی رسمی</small></span>
              <ArrowLeft size={15} />
            </Link>
            <Link className="sh-quick" href={`/nahaei?chapter=${encodeURIComponent(selected.id)}`}><GraduationCap size={13} />امتحان نهایی این فصل</Link>
          </li>
        </ol>

        <Link className="sh-cta sh-cta-wide" href={`/lesson?chapter=${encodeURIComponent(selected.id)}`}>
          {isStudied ? 'ادامه از گام فعلی' : 'شروع گام ۱: درسنامهٔ مفهومی'} <ArrowLeft size={16} />
        </Link>
      </article>
    </div>
  </section>;
}

/* ------------------------------------------------------------------ */
/*  Home                                                               */
/* ------------------------------------------------------------------ */
function Home() {
  const {params, go} = useHomeRoute();
  const {track, grade, activeId: profileActive, ready} = useProfileState();
  const {progress} = useProgress();

  const requestedChapter = params.get('chapter');
  const activeId = requestedChapter && chapters.some(c => c.id === requestedChapter && c.track === track)
    ? requestedChapter
    : (profileActive || chapters.find(c => c.track === track && c.grade === grade)?.id || '');
  const activeChapter = chapters.find(c => c.id === activeId) || chapters[0];
  const studied = useMemo(() => new Set(progress.studiedChapters), [progress.studiedChapters]);
  const {completed} = useLabCompletions();
  const mastery = (c: Chapter) => masteryFor(c, studied, completed);
  const trackChapters = chapters.filter(c => c.track === track);
  const trackMastery = trackChapters.length ? trackChapters.reduce((n, c) => n + mastery(c), 0) / trackChapters.length : 0;

  const view = params.get('view');
  const book = params.get('book') as Family | null;

  const gradeLabel = track === 'math' ? 'ریاضی و فیزیک' : 'علوم تجربی';
  const headerPill = `پایه ${GRADE_NAME[grade]} • ${gradeLabel}`;

  if (!ready) return <div className="sh-skeleton ep-card" aria-hidden="true" />;

  return <div className="sh-home">
    <header className="sh-head">
      <div>
        <h1 className="sh-title">امروز کدام درس را می‌خوانیم؟</h1>
        <span className="sh-pill"><Layers size={13} />{headerPill}</span>
      </div>
      <button type="button" className="ep-btn-secondary sh-map-toggle" onClick={() => go({view: view === 'map' ? null : 'map', book: null, grade: null, chapter: null})}>
        <MapIcon size={15} />{view === 'map' ? 'بازگشت به درس‌ها' : 'نقشه کامل سه‌ساله'} <span aria-hidden="true">↗</span>
      </button>
    </header>

    {view === 'map'
      ? <section className="sh-map-panel" aria-label="نقشه کامل سه‌ساله">
          <KnowledgeMap defaults={undefined} />
        </section>
      : book && (FAMILY_ORDER[track] as Family[]).includes(book)
        ? <ChapterHub track={track} family={book} grade={Number(params.get('grade')) || null} chapterParam={requestedChapter} activeId={activeId}
            studied={studied} mastery={mastery} profileGrade={grade} go={go} />
        : <>
            <MomentumStrip activeChapter={activeChapter} mastery={mastery} studied={studied} streak={progress.streak}
              todayDone={progress.todaySessions + progress.todayReviews} due={progress.dueReviews} trackMastery={trackMastery}
              onOpenHub={() => go({book: familyOf(activeChapter), grade: String(activeChapter.grade), chapter: activeChapter.id})} />
            <SubjectGrid track={track} mastery={mastery} onOpen={f => go({book: f, grade: null, chapter: null})} />
          </>}
  </div>;
}

export default function StudentHome() {
  return <Suspense fallback={<div className="sh-skeleton ep-card" aria-hidden="true" />}>
    <Home />
  </Suspense>;
}
