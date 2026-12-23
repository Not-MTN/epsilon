'use client';
import {useEffect, useRef, useState, useSyncExternalStore, type CSSProperties} from 'react';
import Link from 'next/link';
import {usePathname, useRouter, useSearchParams} from 'next/navigation';
import {
  BookOpen, Compass, FlaskConical, Activity, GraduationCap, RotateCcw,
  Search, NotebookPen, Focus, ChevronLeft, Check, Menu, X,
  PanelRightClose, PanelRightOpen, Palette, Sun, Moon, Flame,
} from 'lucide-react';
import BrandLogo from './BrandLogo';
import {tracks, chapters, type Track} from '@/data/curriculum-graph';
import AuthModal from './AuthModal';
import LocalBackupControls from './LocalBackupControls';
import ToastHost, {notify} from './ToastHost';
import {getCurrentAuthUser, type AuthUser, auth} from '@/lib/auth';
import {LABELS as SYNC_LABELS, getSyncStore, subscribeSync as subscribeCloudSync, type SyncState} from '@/lib/syncEngine';

function syncLabel(store: {state: SyncState}): string {
  return SYNC_LABELS[store.state];
}
import {db, saveProfileRecord} from '@/lib/db';
import {publishSync, subscribeSync} from '@/lib/crossTab';
import {applySkin, isSkin, nextSkin, skinLabel, SKIN_KEY, SKINS, type Skin} from '@/lib/skin';
import type {ProfileRow} from '@/lib/db';
import {toPersianDigits} from '@/lib/persian';
import {mergeProgress} from '@/lib/progress';

export {db, saveProfileRecord, type ProfileRow} from '@/lib/db';

const routes = [
  ['/', 'پیشخوان و نقشه دانش', Compass, '#3B66F5'],
  ['/lesson', 'درسنامه پویا', BookOpen, '#F59E0B'],
  ['/lab', 'آزمایشگاه مجازی', FlaskConical, '#10B981'],
  ['/textbook', 'کتاب درسی', BookOpen, '#8B5CF6'],
  ['/solver', 'تست و حل متحرک', Activity, '#F43F5E'],
  ['/nahaei', 'امتحان نهایی (۶۰٪)', GraduationCap, '#F97316'],
  ['/speed', 'سرعت و مرور', RotateCcw, '#0D9488'],
] as const;

const gradeName = (g: number) => ({10: 'دهم', 11: 'یازدهم', 12: 'دوازدهم'} as Record<number, string>)[g] || '';

export default function AppShell({children}: {children: React.ReactNode}) {
  const path = usePathname() || '/';
  const router = useRouter();
  const params = useSearchParams();
  const [p, setP] = useState<ProfileRow | null>(null);
  const [ready, R] = useState(false);
  const [name, N] = useState('');
  const [track, T] = useState<Track>('math');
  const [grade, G] = useState<10 | 11 | 12>(10);
  const [night, D] = useState(false);
  const [links, L] = useState(true);
  const [palette, Q] = useState(false);
  const [query, Y] = useState('');
  const [focus, F] = useState(false);
  const [scratch, S] = useState(false);
  const [profilePop, PP] = useState(false);
  const [collapsed, COL] = useState(false);
  const [drawer, DRAW] = useState(false);
  const [activeIndex, AI] = useState(0);
  const [authOpen, AUTH] = useState(false);
  const [authUser, AUTHUSER] = useState<AuthUser | null>(null);
  const syncStore = useSyncExternalStore(subscribeCloudSync, getSyncStore, getSyncStore);
  const [online, ONLINE] = useState(true);
  const [skin, SKIN] = useState<Skin>('hybrid');
  const [streak, STREAK] = useState(0);

  const paletteRefs = useRef<(HTMLElement | null)[]>([]);
  const profileRef = useRef<HTMLDivElement>(null);

  const chapterResults = chapters
    .filter(c => c.track === track && (!query || c.title.includes(query) || c.subject.includes(query)))
    .slice(0, 8);
  const routeResults = routes.filter(r => r[1].includes(query));
  const actionResults = [
    ['تغییر حالت شب/روز', 'theme'],
    ['باز کردن چرک‌نویس', 'scratch'],
    ['حالت تمرکز', 'focus'],
    ['تغییر رشته در پروفایل', 'profile'],
  ].filter(x => x[0].includes(query));
  const paletteCount = chapterResults.length + routeResults.length + actionResults.length;

  /* ---- boot: profile, theme, auth, network ---- */
  useEffect(() => {
    db.profiles.toCollection().first().then(v => {
      if (v) {
        setP(v); T(v.track); G(v.grade); D(v.night); L(v.links);
        const savedSkin = v.skin ?? localStorage.getItem(SKIN_KEY);
        if (isSkin(savedSkin)) SKIN(savedSkin);
      } else {
        const savedSkin = localStorage.getItem(SKIN_KEY);
        if (isSkin(savedSkin)) SKIN(savedSkin);
      }
      const savedTheme = localStorage.getItem('epsilon-theme');
      if (savedTheme) D(savedTheme === 'dark');
      R(true);
    }).catch(() => {
      notify('پایگاه دادهٔ محلی در دسترس نیست؛ مرورگر را بررسی کنید.');
      const savedSkin = typeof localStorage !== 'undefined' ? localStorage.getItem(SKIN_KEY) : null;
      if (isSkin(savedSkin)) SKIN(savedSkin);
      R(true);
    });
    Promise.all([
      db.table('telemetrySessions').toArray().catch(() => [] as any[]),
      db.table('reviews').toArray().catch(() => [] as any[]),
    ]).then(([sessions, reviews]) => STREAK(mergeProgress({sessions, reviews}).streak)).catch(() => {});
    AUTHUSER(getCurrentAuthUser());
    ONLINE(navigator.onLine);
    const onlineHandler = () => ONLINE(true);
    const offlineHandler = () => ONLINE(false);
    window.addEventListener('online', onlineHandler);
    window.addEventListener('offline', offlineHandler);
    return () => {
      window.removeEventListener('online', onlineHandler);
      window.removeEventListener('offline', offlineHandler);
    };
  }, []);

  useEffect(() => { AI(0); }, [query]);

  /* ---- cross-tab sync ---- */
  useEffect(() => subscribeSync(message => {
    if (message.type === 'auth-change') AUTHUSER(getCurrentAuthUser());
    if (message.type === 'profile') {
      const v = message.payload as Partial<ProfileRow> | undefined;
      if (v?.track) T(v.track);
      if (v?.grade) G(v.grade);
      if (typeof v?.night === 'boolean') D(v.night);
      if (typeof v?.links === 'boolean') L(v.links);
    }
    if (message.type === 'theme') D(message.payload === 'dark');
    if (message.type === 'skin' && isSkin(message.payload)) SKIN(message.payload);
    if (message.type === 'profile') {
      const v = message.payload as Partial<ProfileRow> | undefined;
      if (isSkin(v?.skin)) SKIN(v.skin);
    }
  }), []);

  /* ---- theme + persist ---- */
  useEffect(() => {
    if (!ready) return;
    document.documentElement.dataset.theme = night ? 'dark' : 'light';
    localStorage.setItem('epsilon-theme', night ? 'dark' : 'light');
    publishSync('theme', night ? 'dark' : 'light');
  }, [night, ready]);

  /* ---- skin + persist (Dexie profile + localStorage + cross-tab) ---- */
  useEffect(() => {
    if (!ready) return;
    applySkin(skin);
    localStorage.setItem(SKIN_KEY, skin);
    publishSync('skin', skin);
  }, [skin, ready]);

  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === SKIN_KEY && isSkin(e.newValue)) SKIN(e.newValue);
      if (e.key === 'epsilon-theme' && e.newValue) D(e.newValue === 'dark');
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  useEffect(() => {
    if (!ready || !p) return;
    const v = {...p, track, grade, night, links, skin, active: params.get('chapter') || p.active};
    setP(v);
    saveProfileRecord(v);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [track, grade, night, links, skin, ready]);

  useEffect(() => {
    if (!ready) return;
    window.dispatchEvent(new CustomEvent('epsilon-map-prefs', {detail: {links, track}}));
  }, [links, track, ready]);

  useEffect(() => {
    const id = params.get('chapter');
    if (ready && p && id && id !== p.active) {
      const v = {...p, active: id, lastVisitedChapterId: id, lastVisitedRoute: path};
      setP(v);
      saveProfileRecord(v);
    }
  }, [params, p, path, ready]);

  useEffect(() => {
    if (ready && p) {
      const id = params.get('chapter') || p.active;
      const v = {...p, lastVisitedChapterId: id || p.lastVisitedChapterId, lastVisitedRoute: path};
      saveProfileRecord(v);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path, ready]);

  /* ---- close transient UI on navigation ---- */
  useEffect(() => {
    DRAW(false);
    PP(false);
    Q(false);
  }, [path]);

  /* ---- keyboard shortcuts ---- */
  useEffect(() => {
    const fn = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); Q(x => !x); return; }
      const target = e.target as HTMLElement | null;
      const editing = !!target && (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName));
      if (!editing && !e.metaKey && !e.ctrlKey && !e.altKey && e.key.toLowerCase() === 'f') F(x => !x);
      if (!editing && !e.metaKey && !e.ctrlKey && !e.altKey && e.key.toLowerCase() === 'd') S(x => !x);
      if (e.key === 'Escape') { F(false); Q(false); S(false); PP(false); DRAW(false); }
    };
    window.addEventListener('keydown', fn);
    return () => window.removeEventListener('keydown', fn);
  }, []);

  /* ---- palette arrow navigation ---- */
  useEffect(() => {
    if (!palette) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        AI(i => {
          const next = e.key === 'ArrowDown'
            ? (i + 1) % Math.max(1, paletteCount)
            : (i - 1 + Math.max(1, paletteCount)) % Math.max(1, paletteCount);
          requestAnimationFrame(() => paletteRefs.current[next]?.scrollIntoView({block: 'nearest'}));
          return next;
        });
      }
      if (e.key === 'Enter') { e.preventDefault(); paletteRefs.current[activeIndex]?.click(); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [palette, activeIndex, paletteCount]);

  /* ---- outside click closes profile popover ---- */
  useEffect(() => {
    if (!profilePop) return;
    const onDown = (e: PointerEvent) => {
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) PP(false);
    };
    window.addEventListener('pointerdown', onDown);
    return () => window.removeEventListener('pointerdown', onDown);
  }, [profilePop]);

  /* ---- measure rail to keep sheet width in sync (and reset drawer on resize to desktop) ---- */
  useEffect(() => {
    const onResize = () => { if (window.innerWidth > 850) DRAW(false); };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const save = () => {
    const v: ProfileRow = {name: name.trim() || 'دانش‌آموز', track, grade, night, links, active: ''};
    saveProfileRecord(v);
    setP(v);
    publishSync('profile', v);
  };

  if (!ready) {
    return <div className="loading"><BrandLogo /></div>;
  }

  if (!p) {
    return (
      <main className="onboarding">
        <section className="welcome">
          <div className="welcome-brand"><BrandLogo /><p>فهم عمیق، تسلط واقعی</p></div>
          <div className="welcome-copy">
            <h1>مسیر سه‌ساله خود را<br />انتخاب کنید</h1>
            <p>با نقشه‌ای روشن، یادگیری را فصل‌به‌فصل پیش ببرید.</p>
          </div>
          <div className="name-field">
            <label htmlFor="onb-name">نام کوچک <span>دلخواه</span></label>
            <input id="onb-name" value={name} onChange={e => N(e.target.value)} placeholder="برای نمونه، آوا" />
          </div>
          <div className="track-grid">
            {(['math', 'bio'] as Track[]).map(t => (
              <button key={t} onClick={() => T(t)} className={`track-card ${track === t ? 'chosen' : ''}`} aria-pressed={track === t}>
                <span className="track-icon">{t === 'math' ? '∑' : '◉'}</span>
                {track === t && <span className="check"><Check size={14} /></span>}
                <strong>{tracks[t]}</strong>
                <small>{t === 'math' ? 'حسابان، هندسه، گسسته، آمار و احتمال، فیزیک، شیمی' : 'زیست‌شناسی، شیمی، فیزیک، ریاضی، زمین‌شناسی'}</small>
              </button>
            ))}
          </div>
          <div className="grade-row">
            <strong>پایه تحصیلی</strong>
            <div className="grade-pills">
              {([10, 11, 12] as const).map(g => (
                <button key={g} className={grade === g ? 'on' : ''} onClick={() => G(g)} aria-pressed={grade === g}>{gradeName(g)}</button>
              ))}
            </div>
          </div>
          <button className="primary enter" onClick={save}>ورود به نقشه دانش ←</button>
          <p className="caption">هر زمان می‌توانید رشته یا پایه را از بخش پروفایل تغییر دهید</p>
        </section>
      </main>
    );
  }

  const chapter = params.get('chapter') || p.active;
  const isMap = path === '/';
  const routeTitle = routes.find(r => r[0] === path)?.[1] || 'پیشخوان و نقشه دانش';
  const chapterTitle = chapters.find(c => c.id === chapter)?.title;
  const cycleSkin = () => { const next = nextSkin(skin); SKIN(next); notify(`پوسته «${skinLabel(next)}» فعال شد.`); };

  const navLink = ([url, label, Icon, tint]: typeof routes[number]) => {
    const href = `${url}${chapter && url !== '/' ? `?chapter=${encodeURIComponent(chapter)}` : ''}`;
    return (
      <Link
        key={url}
        href={href}
        onClick={() => DRAW(false)}
        title={collapsed ? label : undefined}
        aria-current={path === url ? 'page' : undefined}
        className={`nav-item ${path === url ? 'active' : ''}`}
      >
        <span className="nav-ic" style={{'--tint': tint} as CSSProperties}><Icon size={17} /></span><span className="nav-label">{label}</span>
      </Link>
    );
  };

  const skinSwatch = (key: Skin) => (
    <span className={`skin-swatch sw-${key}`} aria-hidden="true" data-sw={key}>
      {key === 'editorial' && <i className="sw-rule" />}
      <i className="sw-bar" /><i className="sw-card" /><i className="sw-dot" />
    </span>
  );

  return (
    <main className={`app ${night ? 'dark' : ''} ${focus ? 'is-focus' : ''}`}>
      {drawer && <button type="button" className="rail-backdrop" onClick={() => DRAW(false)} aria-label="بستن فهرست" />}

      {!focus && (
        <>
          <aside className={`rail ${collapsed ? 'slim' : ''} ${drawer ? 'drawer-open' : ''}`} aria-label="ناوبری اصلی">
            <div className="rail-brand">
              <BrandLogo small />
              <span className="rail-tagline">فهم عمیق، تسلط واقعی</span>
              <button
                type="button"
                className="rail-collapse"
                onClick={() => COL(c => !c)}
                title={collapsed ? 'گسترش نوار کناری' : 'جمع کردن نوار کناری'}
                aria-label={collapsed ? 'گسترش نوار کناری' : 'جمع کردن نوار کناری'}
                aria-pressed={collapsed}
              >
                {collapsed ? <PanelRightOpen size={17} /> : <PanelRightClose size={17} />}
              </button>
              <button type="button" className="drawer-close" onClick={() => DRAW(false)} aria-label="بستن فهرست">
                <X size={17} />
              </button>
            </div>

            <nav className="rail-nav" aria-label="بخش‌های اپلیکیشن">
              <div className="nav-group">
                <div className="group-title">آموزش</div>
                {routes.slice(0, 4).map(navLink)}
              </div>
              <div className="nav-group">
                <div className="group-title">تسلط و آزمون</div>
                {routes.slice(4).map(navLink)}
              </div>
            </nav>

            <div className="rail-foot">
              <div className="rail-quick">
                <button
                  type="button"
                  className="rail-quick-btn"
                  onClick={() => D(!night)}
                  title={night ? 'روشن کردن حالت روز' : 'روشن کردن حالت مطالعه شب'}
                  aria-label={night ? 'حالت روز' : 'حالت مطالعه شب'}
                >
                  {night ? <Sun size={16} /> : <Moon size={16} />}
                  <span>{night ? 'حالت روز' : 'حالت شب'}</span>
                </button>
                <button
                  type="button"
                  className="rail-quick-btn"
                  onClick={cycleSkin}
                  title={`پوسته ظاهری: ${skinLabel(skin)} — برای تغییر کلیک کنید`}
                  aria-label="تغییر پوسته ظاهری"
                >
                  <Palette size={16} />
                  <span>{skinLabel(skin)}</span>
                </button>
              </div>
              <button type="button" className="rail-account" onClick={() => PP(!profilePop)} aria-expanded={profilePop} aria-haspopup="true" title="پروفایل و تنظیمات حساب">
                <span className="avatar">{p.name.trim()[0] || 'E'}</span>
                <span className="rail-account-text">
                  <strong>{p.name}</strong>
                  <small>{gradeName(grade)} · {tracks[track]}</small>
                </span>
              </button>
              <div className={`offline sync-pill is-${syncStore.state} ${syncStore.state === 'synced' || syncStore.state === 'signed-in' ? 'online' : ''}`} role="status" aria-live="polite">
                <i /><span>{!online && syncStore.state !== 'unconfigured' ? 'آفلاین • ذخیره در دستگاه' : syncLabel(syncStore)}</span>
              </div>
            </div>
          </aside>
        </>
      )}

      <section className="main-shell">
        {!focus && (
          <header className="topbar">
            <button type="button" className="mobile-menu" onClick={() => DRAW(true)} aria-label="باز کردن فهرست">
              <Menu size={18} />
            </button>
            <button type="button" className="breadcrumb" onClick={() => router.push('/')} title="بازگشت به پیشخوان">
              <span>اپسیلون</span>
              <ChevronLeft size={15} />
              {isMap
                ? <span>پیشخوان و نقشه دانش</span>
                : <>
                    <span>{routeTitle}</span>
                    {chapterTitle && <><ChevronLeft size={14} /><span>{chapterTitle}</span></>}
                  </>}
            </button>

            <button type="button" className="topbar-search" onClick={() => Q(true)} title="جستجو (⌘ K)" aria-label="جستجو در مفاهیم، درس‌ها و تله‌ها">
              <Search size={16} />
              <span>جستجو در مفاهیم، درس‌ها و تله‌ها…</span>
              <kbd>⌘K</kbd>
            </button>

            <div className="toolbar">
              <button type="button" className="tb-pill" onClick={() => F(true)} title="حالت تمرکز (F)" aria-label="حالت تمرکز">
                <Focus size={16} /><span>حالت تمرکز</span>
              </button>
              <button type="button" className="tb-pill" onClick={() => S(true)} title="چرک‌نویس (D)" aria-label="چرک‌نویس">
                <NotebookPen size={16} /><span>چرک‌نویس</span>
              </button>
              <button type="button" className="tb-pill streak-pill" title="روزهای پیوسته مطالعه" aria-label={`${streak} روز پیاپی مطالعه`}>
                <Flame size={16} /><b>{toPersianDigits(streak)}</b><span>روز پیاپی</span>
              </button>
              <div className="profile-wrap" ref={profileRef}>
                <button type="button" className="profile-pill" onClick={() => PP(!profilePop)} aria-expanded={profilePop} aria-haspopup="true" aria-label="پروفایل و تنظیمات">
                  <span className="avatar">{p.name.trim()[0] || 'E'}</span>
                  <span className="profile-name">{p.name}</span>
                </button>
                {profilePop && (
                  <div className="profile-pop" role="dialog" aria-label="تنظیمات پروفایل">
                    <div className="pop-title">تنظیمات پروفایل</div>

                    <label className="setting-label">پوسته ظاهری</label>
                    <div className="skin-picker" role="radiogroup" aria-label="پوسته ظاهری">
                      {SKINS.map(opt => (
                        <button
                          type="button"
                          key={opt.key}
                          role="radio"
                          aria-checked={skin === opt.key}
                          className={`skin-option${skin === opt.key ? ' selected' : ''}`}
                          onClick={() => SKIN(opt.key)}
                          title={opt.hint}
                        >
                          {skinSwatch(opt.key)}
                          <span>{opt.label}</span>
                          {skin === opt.key && <i className="skin-check"><Check size={11} /></i>}
                        </button>
                      ))}
                    </div>

                    <label className="setting-label">تغییر رشته تحصیلی</label>
                    <div className="segmented">
                      {(['math', 'bio'] as Track[]).map(t => (
                        <button type="button" key={t} className={track === t ? 'selected' : ''} onClick={() => { T(t); publishSync('profile', {track: t}); }}>
                          {tracks[t]}
                        </button>
                      ))}
                    </div>
                    <label className="setting-label">پایه فعلی</label>
                    <div className="segmented grades">
                      {([10, 11, 12] as const).map(g => (
                        <button type="button" key={g} className={grade === g ? 'selected' : ''} onClick={() => { G(g); publishSync('profile', {grade: g}); }}>
                          {gradeName(g)}
                        </button>
                      ))}
                    </div>
                    <button type="button" className="toggle-row" onClick={() => { D(!night); publishSync('profile', {night: !night}); }} aria-pressed={night}>
                      <span>حالت مطالعه شب</span><i className={`switch ${night ? 'yes' : ''}`} />
                    </button>
                    <button type="button" className="toggle-row" onClick={() => { L(!links); publishSync('profile', {links: !links}); }} aria-pressed={links}>
                      <span>نمایش پیوندهای ترکیبی در نقشه</span><i className={`switch ${links ? 'yes' : ''}`} />
                    </button>
                    <div className="guest-state">
                      {authUser ? <>حساب محلی · <span dir="ltr">{authUser.email}</span></> : <>حالت مهمان • ذخیره محلی</>}
                    </div>
                    <button type="button" className="auth-open-button" onClick={() => { AUTH(true); PP(false); }}>
                      {authUser ? 'مدیریت امنیت حساب' : 'ورود و همگام‌سازی پیشرفت'}
                    </button>
                    <LocalBackupControls />
                    {authUser && (
                      <button type="button" className="auth-logout" onClick={async () => { await auth.logout(); AUTHUSER(null); notify('از حساب خارج شدید.'); }}>
                        خروج از حساب
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>
          </header>
        )}

        <div className="content">{children}</div>
      </section>

      {focus && (
        <div className="focus-exit">
          <span>حالت تمرکز روشن است</span>
          <button type="button" onClick={() => F(false)}>خروج <kbd>Esc</kbd></button>
        </div>
      )}
      {scratch && <Scratch onClose={() => S(false)} />}
      {palette && (
        <div className="palette-back" onClick={() => Q(false)}>
          <div className="palette" role="dialog" aria-label="جست‌وجوی سریع" onClick={e => e.stopPropagation()}>
            <div className="palette-search">
              <Search size={18} />
              <input autoFocus value={query} onChange={e => { Y(e.target.value); AI(0); }} placeholder="جست‌وجو در فصل‌ها و فرمان‌ها..." aria-label="جست‌وجو" />
              <kbd>Esc</kbd>
            </div>
            <div className="palette-list">
              <div className="group-title">فصل‌های مسیر شما</div>
              {chapterResults.map((c, i) => (
                <button
                  type="button"
                  key={c.id}
                  ref={el => { paletteRefs.current[i] = el; }}
                  className={activeIndex === i ? 'palette-active' : ''}
                  onMouseEnter={() => AI(i)}
                  onClick={() => { router.push(`/lesson?chapter=${encodeURIComponent(c.id)}`); Q(false); Y(''); }}
                >
                  <BookOpen size={16} /><span>{c.title}</span>
                  <small>{c.subject} · {gradeName(c.grade)}</small>
                </button>
              ))}
              <div className="group-title">بخش‌ها</div>
              {routeResults.map(([url, label, Icon], j) => {
                const i = chapterResults.length + j;
                return (
                  <Link
                    key={url}
                    ref={el => { paletteRefs.current[i] = el; }}
                    className={activeIndex === i ? 'palette-active' : ''}
                    onMouseEnter={() => AI(i)}
                    href={`${url}${chapter && url !== '/' ? `?chapter=${encodeURIComponent(chapter)}` : ''}`}
                    onClick={() => { Q(false); Y(''); }}
                  >
                    <Icon size={16} /><span>{label}</span>
                  </Link>
                );
              })}
              <div className="group-title">فرمان‌های سریع</div>
              {actionResults.map(([label, action], j) => {
                const i = chapterResults.length + routeResults.length + j;
                return (
                  <button
                    type="button"
                    key={action}
                    ref={el => { paletteRefs.current[i] = el; }}
                    className={activeIndex === i ? 'palette-active' : ''}
                    onMouseEnter={() => AI(i)}
                    onClick={() => {
                      if (action === 'theme') D(!night);
                      if (action === 'scratch') S(true);
                      if (action === 'focus') F(true);
                      if (action === 'profile') PP(true);
                      Q(false); Y('');
                    }}
                  >
                    <span>{label}</span>
                  </button>
                );
              })}
              {paletteCount === 0 && <div className="palette-empty">موردی با این عبارت پیدا نشد.</div>}
            </div>
            <div className="palette-foot">پیمایش با کلیدهای جهت‌نما <kbd>↵</kbd> اجرا <kbd>Esc</kbd> بستن</div>
          </div>
        </div>
      )}
      {authOpen && <AuthModal onClose={() => AUTH(false)} onSignedIn={u => { AUTHUSER(u); if (u) AUTH(false); }} />}
      <ToastHost />
    </main>
  );
}

/* ------------------------------------------------------------------ */
/*  Scratch pad (چرک‌نویس) — DPR-aware pointer drawing                  */
/* ------------------------------------------------------------------ */
function Scratch({onClose}: {onClose: () => void}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawing = useRef(false);
  const ctxRef = useRef<CanvasRenderingContext2D | null>(null);
  const colorRef = useRef('#2554EB');
  const W = 740, H = 440;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.scale(dpr, dpr);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 3;
    ctx.strokeStyle = colorRef.current;
    ctxRef.current = ctx;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const point = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    return {x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H};
  };
  const down = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const ctx = ctxRef.current;
    if (!ctx) return;
    const p = point(e);
    drawing.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(p.x + 0.01, p.y + 0.01);
    ctx.strokeStyle = colorRef.current;
    ctx.stroke();
  };
  const move = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawing.current || !ctxRef.current) return;
    const p = point(e);
    ctxRef.current.lineTo(p.x, p.y);
    ctxRef.current.stroke();
  };
  const up = () => { drawing.current = false; };
  const clear = () => {
    const canvas = canvasRef.current, ctx = ctxRef.current;
    if (canvas && ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
  };

  return (
    <div className="scratch-backdrop" onClick={onClose}>
      <div className="scratch" role="dialog" aria-label="چرک‌نویس" onClick={e => e.stopPropagation()}>
        <div className="scratch-head">
          <div>چرک‌نویس</div>
          <button type="button" onClick={onClose}>بستن</button>
        </div>
        <div className="scratch-controls">
          <button type="button" onClick={clear}>پاک کردن همه</button>
          <label>رنگ قلم
            <input type="color" defaultValue="#2554EB" onChange={e => { colorRef.current = e.target.value; }} />
          </label>
          <span style={{marginInlineStart: 'auto', fontSize: 10}}>با ماوس یا انگشت بنویسید · <kbd>Esc</kbd> بستن</span>
        </div>
        <canvas
          ref={canvasRef}
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={up}
          onPointerCancel={up}
          aria-label="بوم رسم آزاد"
        />
      </div>
    </div>
  );
}
