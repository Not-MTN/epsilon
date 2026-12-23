'use client';
import {useMemo, useState} from 'react';
import {PARENTS, inverseTransform, isOneToOne, transformedDomain, transformedRange, transformedValue, type ParentId, type Transform} from '@/lib/labModels';
import {LabFrame, Read, Slider, Toggle} from './LabFrame';
import {fa, faLtr} from './LabUI';

const W = 640, H = 420;
const SCALE = 28; // px per unit
const CX = 320, CY = 210;
const px = (x: number) => CX + x * SCALE;
const py = (y: number) => CY - y * SCALE;
const WIN = 6.5;

const FAMILY: ParentId[] = ['sq', 'abs', 'sqrt', 'cube', 'sin'];

/** Interval in LTR notation: [lo, hi) style with ∞ where unbounded. */
function interval(r: [number, number]): string {
  const lo = r[0], hi = r[1];
  const l = Number.isFinite(lo) ? `[${faLtr(lo, 2)}` : '(−∞';
  const h = Number.isFinite(hi) ? `${faLtr(hi, 2)}]` : '∞)';
  if (!Number.isFinite(lo) && !Number.isFinite(hi)) return 'ℝ';
  return `${l}, ${h}`;
}

/** Number of x-solutions of g(x) = y in the window (horizontal line test). */
function countSolutions(p: ParentId, t: Transform, y: number): number {
  let count = 0;
  const [dLo, dHi] = transformedDomain(p, t);
  const lo = Math.max(dLo, -WIN * 1.2), hi = Math.min(dHi, WIN * 1.2);
  if (!(hi > lo) || t.b === 0) return 0;
  const N = 1200;
  let prev = transformedValue(p, t, lo) - y;
  for (let i = 1; i <= N; i++) {
    const x = lo + ((hi - lo) * i) / N;
    const cur = transformedValue(p, t, x) - y;
    if (Number.isFinite(prev) && Number.isFinite(cur) && prev !== 0 && Math.sign(prev) !== Math.sign(cur)) count++;
    prev = cur;
  }
  return count;
}

function curvePath(fn: (x: number) => number, lo: number, hi: number, steps = 480): string {
  let d = '', pen = false;
  let prevY = NaN;
  for (let i = 0; i <= steps; i++) {
    const x = lo + ((hi - lo) * i) / steps;
    const y = fn(x);
    if (!Number.isFinite(y) || Math.abs(y) > 8) { pen = false; prevY = NaN; continue; }
    if (Number.isFinite(prevY) && Math.abs(y - prevY) > 1.2) pen = false;
    d += `${pen ? 'L' : 'M'}${px(x).toFixed(1)} ${py(y).toFixed(1)} `;
    pen = true;
    prevY = y;
  }
  return d;
}

export default function FunctionTransformLab() {
  const [parent, setParent] = useState<ParentId>('sq');
  const [a, setA] = useState(1);
  const [b, setB] = useState(1);
  const [h, setH] = useState(0);
  const [k, setK] = useState(0);
  const [showInverse, setShowInverse] = useState(false);
  const [testY, setTestY] = useState(2);
  const [mission, setMission] = useState(true);

  const t: Transform = useMemo(() => ({a, b, h, k}), [a, b, h, k]);
  const P = PARENTS[parent];
  const g = (x: number) => transformedValue(parent, t, x);
  const dom = transformedDomain(parent, t);
  const ran = transformedRange(parent, t);
  const oneToOne = isOneToOne(parent, t);
  const hits = countSolutions(parent, t, testY);
  const degenerate = a === 0 || b === 0;

  const missionOk = mission && parent === 'sqrt' && h === 2 && k === 1 && oneToOne === true;

  const inverseD = useMemo(() => {
    if (!oneToOne || !showInverse) return '';
    const r = transformedRange(parent, t);
    const lo = Math.max(r[0], -WIN), hi = Math.min(r[1], WIN);
    if (!(hi > lo)) return '';
    return curvePath(y => inverseTransform(parent, t, y), lo, hi, 400);
  }, [oneToOne, showInverse, parent, t]);

  const pickParent = (p: ParentId) => setParent(p);

  return <LabFrame
    pill="حسابان · تابع و نمودار"
    title="کارگاه انتقال، کشیدگی و وارون تابع"
    mission={mission}
    onMission={setMission}
    missionText={<>با <span dir="ltr">f(x) = √x</span> شروع کنید و آن را طوری انتقال دهید که رأس شروع آن به <span dir="ltr">(۲، ۱)</span> برسد؛ سپس ببینید آیا وارون‌پذیر است.</>}
    done={missionOk}
    doneBody={<>با <span dir="ltr">{`g(x) = √(x − ${faLtr(h, 0)}) + ${faLtr(k, 0)}`}</span> دامنه <span dir="ltr">{interval(dom)}</span> و برد <span dir="ltr">{interval(ran)}</span> شد؛ هر خط افقی یک نقطه از آن را قطع می‌کند.</>}
    tabs={<div className="xl-tab-row" role="tablist" aria-label="تابع پایه">
      {FAMILY.map(p => <button key={p} role="tab" type="button" aria-selected={parent === p} className={parent === p ? 'active' : ''} onClick={() => pickParent(p)}>{PARENTS[p].label}</button>)}
    </div>}
    stage={<svg viewBox={`0 0 ${W} ${H}`} className="sbx-svg" role="img" aria-label="صفحهٔ مختصات، تابع پایه خط‌چین و تابع منتقل‌شده">
      <defs>
        <clipPath id="ftClip"><rect x="0" y="0" width={W} height={H} /></clipPath>
      </defs>
      {[-6, -4, -2, 2, 4, 6].map(v => <line key={`gx${v}`} x1={px(v)} y1="0" x2={px(v)} y2={H} className="xl-grid" />)}
      {[-6, -4, -2, 2, 4, 6].map(v => <line key={`gy${v}`} x1="0" y1={py(v)} x2={W} y2={py(v)} className="xl-grid" />)}
      <line x1="0" y1={CY} x2={W} y2={CY} className="xl-axis" />
      <line x1={CX} y1="0" x2={CX} y2={H} className="xl-axis" />
      {[-6, -4, -2, 2, 4, 6].map(v => <text key={`tx${v}`} x={px(v)} y={CY + 16} textAnchor="middle" direction="ltr" className="xl-tick">{v < 0 ? `\u200E${fa(v, 0)}` : fa(v, 0)}</text>)}
      {[-6, -4, -2, 2, 4, 6].map(v => <text key={`ty${v}`} x={CX - 8} y={py(v) + 4} textAnchor="end" direction="ltr" className="xl-tick">{v < 0 ? `\u200E${fa(v, 0)}` : fa(v, 0)}</text>)}
      <text x={W - 10} y={CY - 8} textAnchor="end" direction="ltr" className="xl-axis-lbl">x</text>
      <text x={CX + 8} y="14" textAnchor="start" direction="ltr" className="xl-axis-lbl">y</text>

      <g clipPath="url(#ftClip)">
        {/* horizontal line test */}
        <line x1="0" y1={py(testY)} x2={W} y2={py(testY)} className="xl-testline" />
        <path d={curvePath(P.f, -WIN, WIN)} className="xl-ref" fill="none" />
        {!degenerate && <path d={curvePath(g, -WIN, WIN)} className="xl-curve" fill="none" />}
        {showInverse && inverseD && <path d={inverseD} className="xl-inverse" fill="none" />}
        {showInverse && <path d={`M ${px(-WIN)} ${py(-WIN)} L ${px(WIN)} ${py(WIN)}`} className="xl-diag" />}
      </g>
      {showInverse && !oneToOne && <text x={CX} y="26" textAnchor="middle" className="xl-tx-bad">وارون تابع وجود ندارد (یک‌به‌یک نیست)</text>}
      <text x={W - 12} y={py(testY) - 6} textAnchor="end" direction="ltr" className="xl-sub">{`y = ${faLtr(testY, 1)}`}</text>
    </svg>}
    readouts={<>
      <Read label="دامنه" value={interval(dom)} accent />
      <Read label="برد" value={interval(ran)} />
      <Read label="تعداد جواب خط افقی" value={fa(hits)} />
      <Read label="وضعیت" value={oneToOne ? 'یک‌به‌یک / وارون‌پذیر' : 'یک‌به‌یک نیست'} />
    </>}
    tray={<>
      <h4>g(x) = a·f(b(x − h)) + k</h4>
      <Slider label="ضریب کشیدگی a" value={a} min={-3} max={3} step={0.1} shown={faLtr(a, 1)} onChange={setA} />
      <Slider label="ضریب فشردگی b" value={b} min={-3} max={3} step={0.1} shown={faLtr(b, 1)} onChange={setB} />
      <Slider label="انتقال افقی h" value={h} min={-4} max={4} step={0.5} shown={faLtr(h, 1)} onChange={setH} />
      <Slider label="انتقال عمودی k" value={k} min={-4} max={4} step={0.5} shown={faLtr(k, 1)} onChange={setK} />
      <Slider label="خط افقی آزمون y" value={testY} min={-4} max={6} step={0.5} shown={faLtr(testY, 1)} onChange={setTestY} />
      <div className="sbx-toggles">
        <Toggle label={showInverse ? 'وارون و خط y = x: نمایش' : 'نمایش وارون و خط y = x'} on={showInverse} onToggle={() => setShowInverse(s => !s)} />
      </div>
      {degenerate && <p className="xl-note">a یا b برابر صفر است؛ تابع ثابت می‌شود.</p>}
    </>}
  />;
}
