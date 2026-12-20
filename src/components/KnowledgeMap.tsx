'use client';
import {useCallback, useEffect, useMemo, useRef, useState, type CSSProperties} from 'react';
import {useRouter, useSearchParams} from 'next/navigation';
import {
  Atom, FlaskConical, Sigma, Shapes, Network, Dna, Mountain,
  Waves, Magnet, BatteryCharging, Rocket, ChartLine, TrendingUp,
  Triangle, Circle, GitBranch, Shuffle, Dices, PieChart, Beaker, TestTube,
  FunctionSquare, Spline, Ruler, Layers, Microscope, Leaf, Wind, Droplets,
  Compass, Orbit, Gauge, Scale, TreePine, ChartSpline, Binary, Activity,
  Plus, Minus, RotateCcw, Link2, X, BookOpen, ArrowLeft, ArrowDown, Play,
} from 'lucide-react';
import type {LucideIcon} from 'lucide-react';
import {chapters, connections, type Track} from '@/data/curriculum-graph';
import {db, saveProfileRecord} from './AppShell';
import {publishSync} from '@/lib/crossTab';
import {toPersianDigits} from '@/lib/persian';

/* ------------------------------------------------------------------ */
/*  Types & constants                                                  */
/* ------------------------------------------------------------------ */

type Chapter = (typeof chapters)[number];
type Family = 'physics' | 'chemistry' | 'math' | 'geometry' | 'discrete' | 'biology' | 'geology';

const FAMILY_META: Record<Family, {label: string; color: string; Icon: LucideIcon}> = {
  physics: {label: 'فیزیک', color: '#3B66F5', Icon: Atom},
  chemistry: {label: 'شیمی', color: '#0D9488', Icon: FlaskConical},
  math: {label: 'ریاضی', color: '#7C3AED', Icon: Sigma},
  geometry: {label: 'هندسه', color: '#D97706', Icon: Shapes},
  discrete: {label: 'گسسته', color: '#DB2777', Icon: Network},
  biology: {label: 'زیست', color: '#059669', Icon: Dna},
  geology: {label: 'زمین', color: '#B45309', Icon: Mountain},
};

const FAMILY_ORDER: Record<Track, Family[]> = {
  math: ['physics', 'chemistry', 'math', 'geometry', 'discrete'],
  bio: ['biology', 'chemistry', 'physics', 'math', 'geology'],
};

type FilterDef = {key: string; label: string; families: Family[] | null};
export const FILTERS: Record<Track, FilterDef[]> = {
  math: [
    {key: 'all', label: 'همه دروس', families: null},
    {key: 'physics', label: 'فیزیک', families: ['physics']},
    {key: 'chemistry', label: 'شیمی', families: ['chemistry']},
    {key: 'math', label: 'حسابان و ریاضی', families: ['math']},
    {key: 'geometry', label: 'هندسه', families: ['geometry']},
    {key: 'discrete', label: 'گسسته و آمار', families: ['discrete']},
  ],
  bio: [
    {key: 'all', label: 'همه دروس', families: null},
    {key: 'biology', label: 'زیست‌شناسی', families: ['biology']},
    {key: 'chemistry', label: 'شیمی', families: ['chemistry']},
    {key: 'physics', label: 'فیزیک', families: ['physics']},
    {key: 'math', label: 'ریاضی', families: ['math']},
    {key: 'geology', label: 'زمین‌شناسی', families: ['geology']},
  ],
};

const GRADE_NAME: Record<number, string> = {10: 'دهم', 11: 'یازدهم', 12: 'دوازدهم'};
const GRADE_ORDER: Array<12 | 11 | 10> = [12, 11, 10];

/* world geometry (world units, zoom = 1) */
const PITCH_X = 134;   // horizontal rhythm (node box 126 + 8 gutter)
const PITCH_Y = 142;   // vertical rhythm between wrap rows
const NODE_W = 126;    // label box width (title capped at 116px)
const PAD_X = 34;      // gutter on each map edge
const BAND_HEAD = 32;  // room above each band for its sticky-style label
const BAND_PAD = 14;
const WORLD_TOP = 10;
const WORLD_BOTTOM = 12;
const RING_R = 27;     // anchor radius around the emblem (icon edge, never over text)
const THREE_LINES = /[،,]/; // titles with a comma may wrap to 3 lines

const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));
const fa = (v: number | string) => toPersianDigits(v);

export function familyOf(c: {subject: string}): Family {
  const s = c.subject;
  if (s.startsWith('فیزیک')) return 'physics';
  if (s.startsWith('شیمی')) return 'chemistry';
  if (s.startsWith('زیست')) return 'biology';
  if (s.startsWith('زمین')) return 'geology';
  if (s.startsWith('هندسه')) return 'geometry';
  if (s.startsWith('گسسته')) return 'discrete';
  return 'math';
}

/* ------------------------------------------------------------------ */
/*  Per-chapter icon mapping (expressive, topic-specific)              */
/* ------------------------------------------------------------------ */

const ICON_RULES: Array<[RegExp, LucideIcon]> = [
  // physics
  [/اندازه‌گیری/, Gauge],
  [/انرژی/, Rocket],
  [/ویژگی‌های فیزیکی/, Scale],
  [/الکتریسیته/, BatteryCharging],
  [/جریان الکتریکی/, Activity],
  [/مغناطیس/, Magnet],
  [/حرکت بر خط/, ChartLine],
  [/دینامیک/, Layers],
  [/نوسان/, Waves],
  // chemistry
  [/کیهان/, Orbit],
  [/گازها/, Wind],
  [/آب، آهنگ/, Droplets],
  [/هدایای زمینی/, Beaker],
  [/غذای سالم/, Leaf],
  [/پوشاک/, Layers],
  [/مولکول‌ها/, Microscope],
  [/آسایش و رفاه/, FlaskConical],
  [/جلوه‌ای از هنر/, Compass],
  // mathematics
  [/مجموعه/, Shuffle],
  [/مثلثات/, Waves],
  [/توان‌های گویا|عبارت‌های جبری/, FunctionSquare],
  [/معادله و نامعادله/, Scale],
  [/^تابع$|^تابع\s/, ChartSpline],
  [/شمارش/, Dices],
  [/آمار/, PieChart],
  [/جبر و معادله/, FunctionSquare],
  [/حد و پیوستگی|^حد$|حدهای نامتناهی/, TrendingUp],
  [/مشتق/, Spline],
  [/نمایی و لگاریتمی/, TrendingUp],
  [/هندسه تحلیلی/, Ruler],
  [/احتمال/, Dices],
  // geometry
  [/ترسیم/, Compass],
  [/تالس/, Triangle],
  [/تشابه/, Shapes],
  [/تبدیل/, Layers],
  [/دایره/, Circle],
  [/روابط طولی/, Ruler],
  // discrete
  [/نظریه اعداد/, Binary],
  [/گراف/, GitBranch],
  [/ترکیبیات/, Dices],
  // biology
  [/دنیای زنده/, Leaf],
  [/گوارش/, Beaker],
  [/تبادلات گازی/, Wind],
  [/گردش مواد/, Activity],
  [/تنظیم اسمزی/, Droplets],
  [/از یاخته تا گیاه|جذب و انتقال/, TreePine],
  [/تنظیم عصبی/, Network],
  [/حواس/, Orbit],
  [/دستگاه حرکتی/, Ruler],
  [/تنظیم شیمیایی/, TestTube],
  [/ایمنی/, Scale],
  [/تقسیم یاخته/, Dna],
  [/تولیدمثل/, Leaf],
  [/پاسخ گیاهان/, TreePine],
  [/مولکول‌های اطلاعاتی/, Dna],
  [/جریان اطلاعات/, GitBranch],
  [/انتقال اطلاعات/, GitBranch],
  [/تغییر در اطلاعات/, Shuffle],
  [/از ماده به انرژی|از انرژی به ماده/, Activity],
  [/فناوری‌های نوین/, Microscope],
  [/رفتارهای جانوران/, Compass],
  // geology
  [/آفرینش کیهان/, Orbit],
  [/منابع معدنی/, Mountain],
  [/سرچشمه زندگی/, Droplets],
  [/سازه‌های مهندسی/, Ruler],
  [/زیست‌محیطی/, Leaf],
];

export function iconFor(c: {title: string; subject: string}): LucideIcon {
  for (const [re, Icon] of ICON_RULES) if (re.test(c.title)) return Icon;
  return FAMILY_META[familyOf(c)].Icon;
}

/* ------------------------------------------------------------------ */
/*  Layout engine (filters + 3 open elevation bands + topic clusters)  */
/* ------------------------------------------------------------------ */

type LaidNode = Chapter & {family: Family; x: number; y: number; band: number; order: number};
type LaidBand = {grade: 12 | 11 | 10; cols: number; rows: number; bandTop: number; bandH: number; placed: LaidNode[]};
type Layout = {rows: number; W: number; H: number; bands: LaidBand[]; nodes: LaidNode[]};

/**
 * Lay chapters out into the three grade bands. Each band picks the smallest number of rows
 * that keeps its clustered columns inside `maxCols`, so wide screens get compact, balanced
 * bands and the default camera can stay near 1:1 (crisp chapter text).
 */
export function buildLayout(list: Chapter[], maxCols: number): Layout {
  const track: Track = list[0]?.track || 'math';
  const bandsData = GRADE_ORDER.map(grade => {
    const items = list.filter(c => c.grade === grade);
    const fams = FAMILY_ORDER[track].filter(f => items.some(c => familyOf(c) === f));
    let rows = 1, cols = 99;
    let placed: Array<{c: Chapter; family: Family; col: number; row: number; order: number}> = [];
    for (; rows <= 8; rows++) {
      let colBase = 0;
      placed = [];
      let order = 0;
      fams.forEach(family => {
        const group = items.filter(c => familyOf(c) === family);
        const c = Math.max(1, Math.ceil(group.length / rows));
        group.forEach((ch, j) => {
          placed.push({c: ch, family, col: colBase + Math.min(c - 1, Math.floor(j / rows)), row: j % rows, order: order++});
        });
        colBase += c;
      });
      cols = colBase;
      if (cols <= maxCols) break;
    }
    return {grade, cols, rows, placed};
  });
  const totalCols = Math.max(1, ...bandsData.map(b => b.cols));
  const W = PAD_X * 2 + totalCols * PITCH_X;
  let yCursor = WORLD_TOP;
  const nodes: LaidNode[] = [];
  const bands: LaidBand[] = bandsData.map((b, bi) => {
    const bandTop = yCursor;
    const bandH = BAND_HEAD + b.rows * PITCH_Y + BAND_PAD;
    yCursor += bandH;
    const placed: LaidNode[] = b.placed.map(p => {
      const x = W - PAD_X - (p.col + 0.5) * PITCH_X;
      const y = bandTop + BAND_HEAD + PITCH_Y / 2 + p.row * PITCH_Y;
      const node: LaidNode = {...p.c, family: p.family, x, y, band: bi, order: p.order};
      nodes.push(node);
      return node;
    });
    return {grade: b.grade, cols: b.cols, rows: b.rows, bandTop, bandH, placed};
  });
  const H = yCursor + WORLD_BOTTOM;
  return {rows: Math.max(...bands.map(b => b.rows), 1), W, H, bands, nodes};
}

/** Pick the band-column budget whose width fills ~90–100% of the viewport at ~1:1 zoom. */
export function pickLayout(list: Chapter[], vw: number, vh: number): Layout {
  const availW = Math.max(240, vw - 20);
  const availH = Math.max(240, vh - 96);
  let best: Layout | null = null;
  let bestScore = -Infinity;
  for (const maxCols of [4, 5, 6, 7, 8, 9, 10, 11, 12]) {
    const lay = buildLayout(list, maxCols);
    if (best && lay.W === best.W && lay.H === best.H) continue;
    const box = contentBox(lay.nodes, lay.bands);
    const z = Math.min(availW / box.bw, 1.06);
    const ratioH = (box.bh * z) / availH; // >1 means the canvas scrolls vertically
    // Prefer the biggest zoom that still fits most of the canvas; mild preference for no scroll.
    const score = Math.min(z, 1.0) - Math.max(0, z - 1.0) * 0.6 - Math.max(0, ratioH - 1.25) * 0.35;
    if (score > bestScore + 1e-4) { bestScore = score; best = lay; }
  }
  return best!;
}

/* ------------------------------------------------------------------ */
/*  Edge geometry                                                      */
/* ------------------------------------------------------------------ */

function roundedRoute(points: Array<[number, number]>, r = 16): string {
  const pts = points.filter((p, i) => i === 0 || Math.hypot(p[0] - points[i - 1][0], p[1] - points[i - 1][1]) > 0.5);
  let d = `M ${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`;
  for (let i = 1; i < pts.length - 1; i++) {
    const [px, py] = pts[i - 1], [cx, cy] = pts[i], [nx, ny] = pts[i + 1];
    const l1 = Math.hypot(cx - px, cy - py), l2 = Math.hypot(nx - cx, ny - cy);
    const rr = Math.min(r, l1 / 2, l2 / 2);
    const inX = cx - ((cx - px) / (l1 || 1)) * rr, inY = cy - ((cy - py) / (l1 || 1)) * rr;
    const outX = cx + ((nx - cx) / (l2 || 1)) * rr, outY = cy + ((ny - cy) / (l2 || 1)) * rr;
    d += ` L ${inX.toFixed(1)} ${inY.toFixed(1)} Q ${cx.toFixed(1)} ${cy.toFixed(1)} ${outX.toFixed(1)} ${outY.toFixed(1)}`;
  }
  const last = pts[pts.length - 1];
  d += ` L ${last[0].toFixed(1)} ${last[1].toFixed(1)}`;
  return d;
}

/** Prerequisite edge: leaves and enters the emblem ring on its facing side and travels in the
 *  free gutter between chapter columns, so it never crosses a chapter title. */
export function prePath(a: {x: number; y: number}, b: {x: number; y: number}) {
  const dx = b.x - a.x, dy = b.y - a.y;
  const sameCol = Math.abs(dx) < 8;
  if (sameCol) {
    const s = dy >= 0 ? 1 : -1;
    const p1: [number, number] = [a.x, a.y + RING_R * s];
    const p2: [number, number] = [b.x, b.y - RING_R * s];
    // belly out into the gutter beside the column so the label stays clear
    const bulge = 26 * s;
    return `M ${p1[0].toFixed(1)} ${p1[1].toFixed(1)} C ${(a.x + bulge).toFixed(1)} ${p1[1].toFixed(1)}, ${(b.x + bulge).toFixed(1)} ${p2[1].toFixed(1)}, ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`;
  }
  const s = dx >= 0 ? 1 : -1;
  const adjacent = Math.abs(Math.abs(dx) - PITCH_X) < 40;
  const sameRow = Math.abs(dy) < 24;
  if (adjacent && sameRow) {
    const p1 = {x: a.x + RING_R * s, y: a.y};
    const p2 = {x: b.x - RING_R * s, y: b.y};
    const h = 44 * s;
    return `M ${p1.x.toFixed(1)} ${p1.y.toFixed(1)} C ${(a.x + h).toFixed(1)} ${p1.y.toFixed(1)}, ${(b.x - h).toFixed(1)} ${p2.y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
  }
  if (adjacent) {
    // Row wrap: arc out of the source emblem, travel in the gutter, then curve into the target emblem.
    const p1: [number, number] = [a.x + RING_R * s, a.y];
    const lane = a.x + 60 * s;
    const up = dy < 0;
    const approachY = b.y + (up ? -(RING_R + 18) : (RING_R + 18));
    const ringY = b.y + (up ? -RING_R : RING_R);
    return roundedRoute([p1, [lane, a.y], [lane, approachY], [b.x, approachY], [b.x, ringY]]);
  }
  // Grade transition: gentle S-curve from the source emblem to the target emblem.
  const p1 = {x: a.x + RING_R * s, y: a.y};
  const p2 = {x: b.x - RING_R * s, y: b.y};
  const laneA = a.x + 62 * s;
  const laneB = b.x - 62 * s;
  return `M ${p1.x.toFixed(1)} ${p1.y.toFixed(1)} C ${laneA.toFixed(1)} ${p1.y.toFixed(1)}, ${laneB.toFixed(1)} ${p2.y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
}

function anchorRing(from: {x: number; y: number}, to: {x: number; y: number}) {
  const dx = to.x - from.x, dy = to.y - from.y;
  const len = Math.hypot(dx, dy) || 1;
  return {x: from.x + (dx / len) * RING_R, y: from.y + (dy / len) * RING_R};
}

export function comboPath(a: {x: number; y: number}, b: {x: number; y: number}, centerX: number, obstacles: Array<{x: number; y: number}> = []) {
  const p1 = anchorRing(a, b), p2 = anchorRing(b, a);
  const dx = p2.x - p1.x, dy = p2.y - p1.y;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len, ny = dx / len;
  // Bow toward the canvas centre so the arc stays inside the layout.
  const sign = nx * (centerX - (p1.x + p2.x) / 2) >= 0 ? 1 : -1;
  const bulge = Math.min(150, Math.max(56, len * 0.26)) * sign;
  const cx = (p1.x + p2.x) / 2 + nx * bulge;
  const cy = (p1.y + p2.y) / 2 + ny * bulge;
  // Label anchor: sample the curve and keep the point with the most clearance from chapter
  // emblems + title boxes (half-width 74, height centre-40..+96).
  let best = {x: (p1.x + 2 * cx + p2.x) / 4, y: (p1.y + 2 * cy + p2.y) / 4};
  let bestClear = -Infinity;
  for (let k = 0; k <= 12; k++) {
    const t = 0.16 + (k / 12) * 0.68;
    const u = 1 - t;
    const x = u * u * p1.x + 2 * u * t * cx + t * t * p2.x;
    const y = u * u * p1.y + 2 * u * t * cy + t * t * p2.y;
    let clear = Infinity;
    for (const o of obstacles) {
      const ddx = Math.max(0, Math.abs(x - o.x) - 76), ddy = Math.max(0, Math.abs(y - (o.y + 28)) - 86);
      clear = Math.min(clear, Math.hypot(ddx, ddy));
    }
    const score = Math.min(clear, 70) - Math.abs(t - 0.5) * 26;
    if (score > bestClear) { bestClear = score; best = {x, y}; }
  }
  return {
    d: `M ${p1.x.toFixed(1)} ${p1.y.toFixed(1)} Q ${cx.toFixed(1)} ${cy.toFixed(1)} ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`,
    lx: best.x,
    ly: best.y,
    clearance: bestClear,
  };
}

type Camera = {z: number; x: number; y: number; anim: boolean};

/** Tight bounding box around the chapter emblems + labels, including the top band label. */
function contentBox(list: LaidNode[], bands?: LaidBand[]) {
  const minX = Math.min(...list.map(n => n.x)) - NODE_W / 2 - 8;
  const maxX = Math.max(...list.map(n => n.x)) + NODE_W / 2 + 8;
  let minY = Math.min(...list.map(n => n.y)) - RING_R - 30;
  const maxY = Math.max(...list.map(n => n.y)) + 96;
  if (bands) minY = Math.min(minY, bands[Math.min(...list.map(n => n.band))].bandTop + 2);
  return {minX, maxX, minY, maxY, bw: Math.max(120, maxX - minX), bh: Math.max(120, maxY - minY)};
}

/** Compute the camera that frames `list` at ~1:1. It fills the viewport width (crisp text);
 *  when the canvas is taller than the viewport it anchors to the top and pans vertically. */
export function fitCamera(list: LaidNode[], W: number, H: number, w: number, h: number, bandTops?: number[], animate = false, bands?: LaidBand[]): Camera {
  const box = contentBox(list, bands ?? (bandTops ? bandTops.map(bandTop => ({bandTop, bandH: 0, grade: 10, cols: 0, rows: 1, placed: []})) : undefined));
  const safeTop = h < 560 ? 52 : 62, safeBottom = h < 560 ? 64 : 56, safeSide = 10;
  const availW = Math.max(140, w - safeSide * 2), availH = Math.max(140, h - safeTop - safeBottom);
  const z = clamp(availW / box.bw, 0.2, 1.06);
  const cx = (box.minX + box.maxX) / 2;
  const contentH = box.bh * z;
  const cy = contentH <= availH ? (box.minY + box.maxY) / 2 : box.minY + availH / (2 * z);
  const targetCy = safeTop + availH / 2;
  return {z, x: -((cx - W / 2) * z), y: targetCy - h / 2 - (cy - H / 2) * z, anim: animate};
}

/* ------------------------------------------------------------------ */
/*  Knowledge Map page                                                 */
/* ------------------------------------------------------------------ */

export type MapDefaults = {track?: Track; filter?: string; selected?: string; vp?: {w: number; h: number}};

export default function KnowledgeMap({defaults}: {defaults?: MapDefaults} = {}) {
  const router = useRouter();
  const params = useSearchParams();
  const viewport = useRef<HTMLDivElement>(null);

  const [track, setTrack] = useState<Track>(defaults?.track ?? 'math');
  const [showCombined, setShowCombined] = useState(true);
  const [filter, setFilter] = useState(defaults?.filter ?? 'all');
  const [focusBand, setFocusBand] = useState<number | null>(null);
  const [selected, setSelected] = useState(defaults?.selected ?? '');
  const [hover, setHover] = useState('');
  const [last, setLast] = useState('');
  const [vp, setVp] = useState(defaults?.vp ?? {w: 0, h: 0});
  const [dragging, setDragging] = useState(false);

  /* ---- profile + prefs ---- */
  useEffect(() => {
    db.profiles.toCollection().first().then((p: any) => {
      if (p) {
        if (p.track) setTrack(p.track);
        if (typeof p.links === 'boolean') setShowCombined(p.links);
        if (p.lastVisitedChapterId) setLast(p.lastVisitedChapterId);
      }
      const q = new URLSearchParams(window.location.search).get('chapter');
      if (q) setSelected(q);
    }).catch(() => {});
  }, []);

  useEffect(() => {
    const fn = (e: Event) => {
      const prefs = (e as CustomEvent<{links: boolean; track: Track}>).detail;
      if (!prefs) return;
      setShowCombined(prefs.links);
      setTrack(prefs.track);
    };
    window.addEventListener('epsilon-map-prefs', fn);
    return () => window.removeEventListener('epsilon-map-prefs', fn);
  }, []);

  useEffect(() => {
    const fn = (e: KeyboardEvent) => { if (e.key === 'Escape') setSelected(''); };
    window.addEventListener('keydown', fn);
    return () => window.removeEventListener('keydown', fn);
  }, []);

  /* ---- layout ---- */
  const visible = useMemo(() => {
    const def = FILTERS[track].find(f => f.key === filter);
    const families = def?.families ?? null;
    return chapters.filter(c => c.track === track && (!families || families.includes(familyOf(c))));
  }, [track, filter]);

  const layout = useMemo(() => pickLayout(visible, vp.w || 1280, vp.h || 800), [visible, vp.w, vp.h]);
  const [camera, setCamera] = useState<Camera>(() => {
    const v = defaults?.vp;
    if (!v) return {z: 0.62, x: 0, y: 0, anim: false};
    const init = pickLayout(visible, v.w, v.h);
    return fitCamera(init.nodes, init.W, init.H, v.w, v.h, init.bands.map(b => b.bandTop), false, init.bands);
  });

  const byId = useMemo(() => new Map(layout.nodes.map(n => [n.id, n])), [layout]);

  /* ---- edges ---- */
  const edges = useMemo(() => {
    const pre: Array<{from: string; to: string}> = [];
    FAMILY_ORDER[track].forEach(family => {
      const ofGrade = (g: number) => layout.nodes.filter(n => n.family === family && n.grade === g).sort((a, b) => a.order - b.order);
      ([10, 11, 12] as const).forEach(g => {
        const seq = ofGrade(g);
        for (let i = 1; i < seq.length; i++) pre.push({from: seq[i - 1].id, to: seq[i].id});
      });
      ([10, 11] as const).forEach(g => {
        const lower = ofGrade(g), upper = ofGrade(g + 1);
        if (lower.length && upper.length) pre.push({from: lower[lower.length - 1].id, to: upper[0].id});
      });
    });
    const combo: Array<{from: string; to: string}> = [];
    connections.forEach(link => {
      const from = layout.nodes.find(n => n.title === link.from);
      const to = layout.nodes.find(n => n.title === link.to);
      if (from && to) combo.push({from: from.id, to: to.id});
    });
    return {pre, combo};
  }, [layout, track]);

  /* ---- focus / lit chain ---- */
  const focusId = hover || selected;
  const lit = useMemo(() => {
    if (!focusId) return null;
    const succ = new Map<string, string[]>();
    const pred = new Map<string, string[]>();
    edges.pre.forEach(e => {
      succ.set(e.from, [...(succ.get(e.from) || []), e.to]);
      pred.set(e.to, [...(pred.get(e.to) || []), e.from]);
    });
    const nodesLit = new Set<string>([focusId]);
    const walk = (map: Map<string, string[]>) => {
      const stack = [focusId];
      while (stack.length) {
        const cur = stack.pop()!;
        for (const next of map.get(cur) || []) {
          if (!nodesLit.has(next)) { nodesLit.add(next); stack.push(next); }
        }
      }
    };
    walk(succ);
    walk(pred);
    const comboLit = new Set<number>();
    edges.combo.forEach((e, i) => {
      if (nodesLit.has(e.from) || nodesLit.has(e.to)) {
        comboLit.add(i);
        nodesLit.add(e.from);
        nodesLit.add(e.to);
        walk(succ);
        walk(pred);
      }
    });
    const preLit = new Set<string>();
    edges.pre.forEach(e => {
      if (nodesLit.has(e.from) && nodesLit.has(e.to)) preLit.add(`${e.from}>${e.to}`);
    });
    return {nodesLit, preLit, comboLit};
  }, [focusId, edges]);

  /* ---- viewport measurement ---- */
  useEffect(() => {
    const el = viewport.current;
    if (!el) return;
    const measure = () => {
      const r = el.getBoundingClientRect();
      setVp(prev => (Math.abs(prev.w - r.width) > 0.5 || Math.abs(prev.h - r.height) > 0.5 ? {w: r.width, h: r.height} : prev));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  /* ---- camera helpers ---- */
  const fitToNodes = useCallback((list: LaidNode[], animate: boolean) => {
    if (!list.length || !vp.w) return;
    setCamera(fitCamera(list, layout.W, layout.H, vp.w, vp.h, layout.bands.map(b => b.bandTop), animate, layout.bands));
  }, [vp.w, vp.h, layout]);

  const viewKey = `${track}|${filter}|${vp.w}x${vp.h}`;
  const viewKeyRef = useRef('');
  useEffect(() => {
    if (!vp.w) return;
    if (viewKeyRef.current === viewKey) return;
    viewKeyRef.current = viewKey;
    setFocusBand(null);
    fitToNodes(layout.nodes, false);
  }, [viewKey, layout, fitToNodes, vp.w]);

  /* clear selection when it is filtered out */
  useEffect(() => {
    if (selected && !visible.some(c => c.id === selected)) setSelected('');
    if (hover && !visible.some(c => c.id === hover)) setHover('');
  }, [visible, selected, hover]);

  const zoomAt = useCallback((factor: number, cx: number, cy: number, animate: boolean) => {
    setCamera(cam => {
      const z2 = clamp(cam.z * factor, 0.18, 2.1);
      const wx = (cx - vp.w / 2 - cam.x) / cam.z + layout.W / 2;
      const wy = (cy - vp.h / 2 - cam.y) / cam.z + layout.H / 2;
      return {z: z2, x: cx - vp.w / 2 - z2 * (wx - layout.W / 2), y: cy - vp.h / 2 - z2 * (wy - layout.H / 2), anim: animate};
    });
  }, [vp.w, vp.h, layout.W, layout.H]);

  /* ---- wheel zoom (non-passive so preventDefault works) ---- */
  useEffect(() => {
    const el = viewport.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      if (e.ctrlKey || e.metaKey) {
        const r = el.getBoundingClientRect();
        zoomAt(e.deltaY < 0 ? 1.12 : 1 / 1.12, e.clientX - r.left, e.clientY - r.top, false);
        return;
      }
      // plain wheel / two-finger scroll pans the canvas (shift = horizontal)
      const dx = e.shiftKey ? e.deltaY : e.deltaX;
      const dy = e.shiftKey ? 0 : e.deltaY;
      setCamera(cam => ({...cam, x: cam.x - dx, y: cam.y - dy, anim: false}));
    };
    el.addEventListener('wheel', onWheel, {passive: false});
    return () => el.removeEventListener('wheel', onWheel);
  }, [zoomAt]);

  /* ---- pan & pinch ---- */
  const pointers = useRef(new Map<number, {x: number; y: number}>());
  const pinchRef = useRef<{dist: number; mid: {x: number; y: number}} | null>(null);
  const movedRef = useRef(false);

  const localPoint = (clientX: number, clientY: number) => {
    const r = viewport.current!.getBoundingClientRect();
    return {x: clientX - r.left, y: clientY - r.top};
  };

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const target = e.target as HTMLElement;
    if (target.closest('.km-node, .km-band-label, [data-km-ui]')) return;
    viewport.current?.setPointerCapture?.(e.pointerId);
    pointers.current.set(e.pointerId, {x: e.clientX, y: e.clientY});
    movedRef.current = false;
    if (pointers.current.size === 1) {
      setDragging(true);
      setCamera(c => ({...c, anim: false}));
    }
    if (pointers.current.size === 2) {
      const pts = [...pointers.current.values()];
      pinchRef.current = {
        dist: Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y),
        mid: localPoint((pts[0].x + pts[1].x) / 2, (pts[0].y + pts[1].y) / 2),
      };
    }
  };

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const prev = pointers.current.get(e.pointerId);
    if (!prev) return;
    const dx = e.clientX - prev.x, dy = e.clientY - prev.y;
    if (Math.abs(dx) + Math.abs(dy) > 0.5) movedRef.current = true;
    pointers.current.set(e.pointerId, {x: e.clientX, y: e.clientY});
    if (pointers.current.size >= 2 && pinchRef.current) {
      const pts = [...pointers.current.values()].slice(0, 2);
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      const mid = localPoint((pts[0].x + pts[1].x) / 2, (pts[0].y + pts[1].y) / 2);
      const pin = pinchRef.current;
      const factor = pin.dist > 0 ? dist / pin.dist : 1;
      setCamera(cam => {
        const z2 = clamp(cam.z * factor, 0.18, 2.1);
        const wx = (pin.mid.x - vp.w / 2 - cam.x) / cam.z + layout.W / 2;
        const wy = (pin.mid.y - vp.h / 2 - cam.y) / cam.z + layout.H / 2;
        return {z: z2, x: mid.x - vp.w / 2 - z2 * (wx - layout.W / 2), y: mid.y - vp.h / 2 - z2 * (wy - layout.H / 2), anim: false};
      });
      pinchRef.current = {dist, mid};
    } else if (pointers.current.size === 1) {
      setCamera(cam => ({...cam, x: cam.x + dx, y: cam.y + dy, anim: false}));
    }
  };

  const onPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!pointers.current.has(e.pointerId)) return;
    pointers.current.delete(e.pointerId);
    if (pointers.current.size < 2) pinchRef.current = null;
    if (pointers.current.size === 0) setDragging(false);
  };

  const onClickViewport = (e: React.MouseEvent) => {
    if (movedRef.current) return;
    const target = e.target as HTMLElement;
    if (target.closest('.km-node, [data-km-ui]')) return;
    setSelected('');
  };

  /* ---- actions ---- */
  const revealNode = (node: LaidNode) => {
    setCamera(cam => {
      const sx = vp.w / 2 + cam.x + (node.x - layout.W / 2) * cam.z;
      const sy = vp.h / 2 + cam.y + (node.y - layout.H / 2) * cam.z;
      const docked = vp.w < 900;
      const minX = docked ? 56 : 356, maxX = vp.w - 64, minY = 110, maxY = docked ? vp.h * 0.5 : vp.h - 112;
      let dx = 0, dy = 0;
      if (sx < minX) dx = minX - sx; else if (sx > maxX) dx = maxX - sx;
      if (sy < minY) dy = minY - sy; else if (sy > maxY) dy = maxY - sy;
      if (!dx && !dy) return cam;
      return {...cam, x: cam.x + dx, y: cam.y + dy, anim: true};
    });
  };

  const selectNode = (id: string) => {
    setSelected(id);
    setLast(id);
    const node = byId.get(id);
    if (node) revealNode(node);
    saveProfileRecord({active: id, lastVisitedChapterId: id, lastVisitedRoute: '/'});
    publishSync('profile', {active: id, lastVisitedChapterId: id, lastVisitedRoute: '/'});
    router.replace(`/?chapter=${encodeURIComponent(id)}`, {scroll: false});
  };

  const enterRoute = (route: string) => {
    if (!selected) return;
    saveProfileRecord({active: selected, lastVisitedChapterId: selected, lastVisitedRoute: route});
    publishSync('profile', {active: selected, lastVisitedChapterId: selected, lastVisitedRoute: route});
    router.push(`${route}?chapter=${encodeURIComponent(selected)}`);
  };

  const toggleCombined = () => {
    const next = !showCombined;
    setShowCombined(next);
    saveProfileRecord({links: next});
    publishSync('profile', {links: next});
  };

  const resetView = () => {
    setFocusBand(null);
    fitToNodes(layout.nodes, true);
  };

  const toggleBand = (bi: number) => {
    if (focusBand === bi) {
      setFocusBand(null);
      fitToNodes(layout.nodes, true);
    } else {
      setFocusBand(bi);
      fitToNodes(layout.bands[bi].placed, true);
    }
  };

  /* ---- derived view data ---- */
  const selectedNode = selected ? byId.get(selected) : undefined;
  const resumeNode = last ? byId.get(last) : undefined;
  const filters = FILTERS[track];

  const compact = vp.w > 0 && vp.w < 900;
  const needsPan = vp.h > 0 && contentBox(layout.nodes, layout.bands).bh * camera.z > vp.h - 70;

  const camTransform = `translate(${(vp.w / 2 + camera.x).toFixed(2)}px, ${(vp.h / 2 + camera.y).toFixed(2)}px) scale(${camera.z.toFixed(4)}) translate(${(-layout.W / 2).toFixed(1)}px, ${(-layout.H / 2).toFixed(1)}px)`;

  return (
    <section
      ref={viewport}
      className={`km-viewport${dragging ? ' is-dragging' : ''}${needsPan ? ' needs-pan' : ''}`}
      aria-label="نقشه دانش"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onClick={onClickViewport}
    >
      {/* -------- filter bar -------- */}
      <div className="km-filter glass" role="tablist" aria-label="فیلتر درس‌ها" data-km-ui>
        {filters.map(f => (
          <button
            key={f.key}
            role="tab"
            type="button"
            aria-selected={filter === f.key}
            className={`km-filter-btn${filter === f.key ? ' is-active' : ''}`}
            onClick={() => { setFilter(f.key); setFocusBand(null); }}
          >
            {f.label}
          </button>
        ))}
      </div>

      {/* -------- pan / zoom camera -------- */}
      <div
        className={`km-camera${camera.anim ? ' is-anim' : ''}`}
        style={{width: layout.W, height: layout.H, transform: camTransform}}
      >
        {/* dot grid moves and scales with the camera */}
        <div className="km-dots" aria-hidden="true" />

        {/* elevation bands */}
        {layout.bands.map((band, bi) => (
          <div
            key={band.grade}
            className={`km-band${focusBand === bi ? ' is-focus' : ''}${focusBand !== null && focusBand !== bi ? ' is-muted' : ''}`}
            style={{top: band.bandTop, height: band.bandH}}
          >
            <button
              type="button"
              className="km-band-label"
              onClick={e => { e.stopPropagation(); toggleBand(bi); }}
              title={focusBand === bi ? 'نمایش کل نقشه' : `تمرکز روی پایه ${GRADE_NAME[band.grade]}`}
            >
              <span className="km-band-title">پایه {GRADE_NAME[band.grade]}</span>
              <span className="km-band-count">{fa(band.placed.length)} فصل</span>
            </button>
          </div>
        ))}

        {/* edges (prerequisites + combined notes) */}
        <svg className="km-edges" width={layout.W} height={layout.H} viewBox={`0 0 ${layout.W} ${layout.H}`} aria-hidden="true">
          <defs>
            <marker id="kmArrow" viewBox="0 0 10 10" markerWidth="8" markerHeight="8" refX="8.2" refY="5" orient="auto" markerUnits="userSpaceOnUse">
              <path d="M0 1.4 L9 5 L0 8.6 Z" fill="var(--km-arrow)" />
            </marker>
            <marker id="kmArrowLit" viewBox="0 0 10 10" markerWidth="9.5" markerHeight="9.5" refX="8.2" refY="5" orient="auto" markerUnits="userSpaceOnUse">
              <path d="M0 1.2 L9.4 5 L0 8.8 Z" fill="var(--map-lit)" />
            </marker>
            <marker id="kmArrowAmber" viewBox="0 0 10 10" markerWidth="9.5" markerHeight="9.5" refX="8.2" refY="5" orient="auto" markerUnits="userSpaceOnUse">
              <path d="M0 1.2 L9.4 5 L0 8.8 Z" fill="var(--map-amber)" />
            </marker>
          </defs>

          {edges.pre.map(e => {
            const a = byId.get(e.from), b = byId.get(e.to);
            if (!a || !b) return null;
            const key = `${e.from}>${e.to}`;
            const isLit = !!lit && lit.preLit.has(key) && (focusBand === null || (a.band === focusBand && b.band === focusBand));
            const isDim = (!!lit && !isLit) || (focusBand !== null && (a.band !== focusBand || b.band !== focusBand));
            return (
              <path
                key={key}
                d={prePath(a, b)}
                className={`km-edge km-pre${isLit ? ' is-lit' : ''}${isDim ? ' is-dim' : ''}`}
                markerEnd={isLit ? 'url(#kmArrowLit)' : 'url(#kmArrow)'}
              />
            );
          })}

          {showCombined && edges.combo.map((e, i) => {
            const a = byId.get(e.from), b = byId.get(e.to);
            if (!a || !b) return null;
            const geo = comboPath(a, b, layout.W / 2, layout.nodes);
            const isLit = !!lit && lit.comboLit.has(i);
            const isDim = (!!lit && !isLit) || (focusBand !== null && (a.band !== focusBand || b.band !== focusBand));
            return (
              <g key={`c-${e.from}-${e.to}`} className={`km-combo${isLit ? ' is-lit' : ''}${isDim ? ' is-dim' : ''}`}>
                <path d={geo.d} className="km-edge km-combo-path" markerEnd="url(#kmArrowAmber)" />
                {isLit && (
                  <g className="km-combo-tag" transform={`translate(${geo.lx.toFixed(1)} ${geo.ly.toFixed(1)})`}>
                    <rect x="-52" y="-14" width="104" height="28" rx="14" />
                    <text x="0" y="4.6" textAnchor="middle">نکته ترکیبی</text>
                  </g>
                )}
              </g>
            );
          })}
        </svg>

        {/* chapter emblems */}
        {layout.nodes.map(n => {
          const meta = FAMILY_META[n.family];
          const Icon = iconFor(n);
          const isDim = (!!lit && !lit.nodesLit.has(n.id)) || (focusBand !== null && n.band !== focusBand);
          const wideTitle = THREE_LINES.test(n.title);
          return (
            <button
              key={n.id}
              type="button"
              className={`km-node${selected === n.id ? ' is-selected' : ''}${hover === n.id ? ' is-hover' : ''}${isDim ? ' is-dim' : ''}${wideTitle ? ' is-wide-title' : ''}`}
              style={{left: n.x - NODE_W / 2, top: n.y - RING_R, width: NODE_W, '--c': meta.color} as CSSProperties}
              aria-pressed={selected === n.id}
              title={`${n.title} · ${n.subject}`}
              onClick={e => { e.stopPropagation(); selectNode(n.id); }}
              onMouseEnter={() => setHover(n.id)}
              onMouseLeave={() => setHover(h => (h === n.id ? '' : h))}
              onFocus={() => setHover(n.id)}
              onBlur={() => setHover(h => (h === n.id ? '' : h))}
            >
              <span className="km-emblem-wrap">
                <svg className="km-ring" viewBox="0 0 54 54" aria-hidden="true">
                  <rect className="km-ring-track" x="2" y="2" width="50" height="50" rx="17" pathLength={100} />
                  <rect className="km-ring-fill" x="2" y="2" width="50" height="50" rx="17" pathLength={100} strokeDasharray="0 100" />
                </svg>
                <span className="km-emblem"><Icon size={20} strokeWidth={2} /></span>
              </span>
              <strong className="km-title">{n.title}</strong>
              <small className="km-book">{n.subject}</small>
            </button>
          );
        })}
      </div>

      {/* -------- preview card (fixed slot in the viewport) -------- */}
      {selectedNode && (
        <aside
          className={`km-card glass${compact ? ' is-docked' : ''}`}
          data-km-ui
          aria-live="polite"
          aria-label={`پیش‌نمایش ${selectedNode.title}`}
        >
          <button type="button" className="km-card-close" onClick={() => setSelected('')} aria-label="بستن پیش‌نمایش">
            <X size={15} />
          </button>
          <div className="km-card-top">
            <span className="km-card-subj" style={{'--c': FAMILY_META[selectedNode.family].color} as CSSProperties}>
              {(() => { const Icon = FAMILY_META[selectedNode.family].Icon; return <Icon size={13} />; })()}
              {selectedNode.subject}
            </span>
            <span className="km-card-grade">پایه {GRADE_NAME[selectedNode.grade]}</span>
          </div>
          <h3>{selectedNode.title}</h3>
          <div className="km-card-meta">
            <span className="km-mastery" style={{'--c': FAMILY_META[selectedNode.family].color} as CSSProperties} title="حلقهٔ تسلط">
              <svg viewBox="0 0 40 40" aria-hidden="true">
                <circle cx="20" cy="20" r="16" pathLength={100} className="km-mastery-track" />
                <circle cx="20" cy="20" r="16" pathLength={100} className="km-mastery-fill" strokeDasharray="0 100" />
              </svg>
              <b>{fa(0)}٪</b>
            </span>
            <span className="km-pill">نهایی · {selectedNode.nahaei}</span>
            <span className="km-pill">کنکور · {selectedNode.konkur}</span>
          </div>
          <div className="km-card-actions">
            <button type="button" onClick={() => enterRoute('/lesson')}><BookOpen size={15} />درسنامه پویا</button>
            <button type="button" onClick={() => enterRoute('/lab')}><FlaskConical size={15} />آزمایشگاه مجازی</button>
            <button type="button" onClick={() => enterRoute('/solver')}><Activity size={15} />تست و حل متحرک</button>
          </div>
        </aside>
      )}

      {/* -------- bottom pills -------- */}
      <div className="km-legend glass" data-km-ui aria-hidden="true">
        <span><i className="km-lg-pre" />پیوند پیش‌نیاز</span>
        {showCombined && <span><i className="km-lg-combo" />نکته ترکیبی</span>}
        <span><i className="km-lg-ring" />حلقهٔ تسلط</span>
      </div>

      {resumeNode && (
        <button
          type="button"
          className="km-resume glass"
          data-km-ui
          onClick={() => router.push(`/lesson?chapter=${encodeURIComponent(resumeNode.id)}`)}
        >
          <Play size={13} />
          <span>ادامه از آخرین نقطه: <b>{resumeNode.title}</b></span>
          <ArrowLeft size={14} />
        </button>
      )}

      <div className="km-scroll-hint glass" data-km-ui aria-hidden="true">
        <ArrowDown size={13} />برای دیدن پایه‌های بعدی، نقشه را بکشید یا اسکرول کنید
      </div>

      <div className="km-zoom glass" data-km-ui>
        <button type="button" className="km-zoom-icon" onClick={() => zoomAt(1.2, vp.w / 2, vp.h / 2, true)} aria-label="بزرگ‌نمایی" title="بزرگ‌نمایی">
          <Plus size={16} />
        </button>
        <button type="button" className="km-zoom-icon" onClick={() => zoomAt(1 / 1.2, vp.w / 2, vp.h / 2, true)} aria-label="کوچک‌نمایی" title="کوچک‌نمایی">
          <Minus size={16} />
        </button>
        <span className="km-zoom-pct" aria-hidden="true">{fa(Math.round(camera.z * 100))}٪</span>
        <span className="km-zoom-sep" aria-hidden="true" />
        <button type="button" className="km-zoom-btn" onClick={resetView}>
          <RotateCcw size={14} />بازنشانی نما
        </button>
        <button
          type="button"
          className={`km-zoom-btn km-toggle${showCombined ? ' is-on' : ''}`}
          aria-pressed={showCombined}
          onClick={toggleCombined}
        >
          <Link2 size={14} />پیوندهای ترکیبی
        </button>
      </div>
    </section>
  );
}
