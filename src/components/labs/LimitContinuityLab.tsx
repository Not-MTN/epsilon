'use client';
import {useState} from 'react';
import {LIMIT_CASES, continuityChecklist, type LimitCase} from '@/lib/labModels';
import {LabFrame, Read, Slider} from './LabFrame';
import {fa, faLtr} from './LabUI';

const W = 640, H = 400;
const CASES: LimitCase[] = ['hole', 'jump', 'asymptote', 'smooth'];
const WIN_Y: Record<LimitCase, [number, number]> = {hole: [-1, 8], jump: [0, 6], asymptote: [-6, 6], smooth: [0, 8]};
const XSPAN = 2.5;

const fmt = (v: number) => {
  if (v === Infinity) return '∞';
  if (v === -Infinity) return '−∞';
  if (!Number.isFinite(v)) return 'تعریف‌نشده';
  return faLtr(Number(v.toFixed(4)), 4);
};

export default function LimitContinuityLab() {
  const [kind, setKind] = useState<LimitCase>('hole');
  const [e, setE] = useState(1);            // distance exponent: d = 10^(−e)
  const [mission, setMission] = useState(true);
  const L = LIMIT_CASES[kind];
  const c = L.c;
  const d = Math.pow(10, -e);
  const [yLo, yHi] = WIN_Y[kind];
  const sx = (x: number) => 60 + ((x - (c - XSPAN)) / (2 * XSPAN)) * (W - 100);
  const sy = (y: number) => 340 - ((y - yLo) / (yHi - yLo)) * 300;
  const check = continuityChecklist(kind);
  const left = L.f(c - d), right = L.f(c + d);
  const missionOk = mission && kind === 'hole' && e >= 3;

  const curve = (() => {
    let dstr = '', pen = false, prev = NaN;
    for (let i = 0; i <= 400; i++) {
      const x = c - XSPAN + (2 * XSPAN * i) / 400;
      const y = L.f(x);
      if (!Number.isFinite(y) || y < yLo - 1 || y > yHi + 1) { pen = false; prev = NaN; continue; }
      if (Number.isFinite(prev) && Math.abs(y - prev) > 2.5) pen = false;
      dstr += `${pen ? 'L' : 'M'}${sx(x).toFixed(1)} ${sy(y).toFixed(1)} `;
      pen = true; prev = y;
    }
    return dstr;
  })();

  const rows = [0, 1, 2, 3].map(i => {
    const dd = Math.pow(10, -i);
    return {dd, xl: c - dd, fl: L.f(c - dd), xr: c + dd, fr: L.f(c + dd)};
  });

  const Tick = ({ok}: {ok: boolean}) => <span className={`lim-tick ${ok ? 'ok' : 'no'}`} aria-hidden="true">{ok ? '✓' : '✕'}</span>;

  return <LabFrame
    pill="حسابان · حد و پیوستگی"
    title="کارگاه حد چپ و راست و پیوستگی"
    mission={mission}
    onMission={setMission}
    missionText={<>نمونهٔ «حفره قابل رفع» را انتخاب کنید و <span dir="ltr">x</span> را به <span dir="ltr">{fa(2, 0)}</span> نزدیک کنید؛ ببینید حد وجود دارد اما مقدار تابع در آن نقطه تعریف نشده است.</>}
    done={missionOk}
    doneBody={<>حد <span dir="ltr">{`lim x→۲ f(x) = ${fmt(left)}`}</span> وجود دارد، اما <span dir="ltr">f(۲)</span> تعریف نشده است؛ پس تابع در ۲ ناپیوسته است.</>}
    tabs={<div className="xl-tab-row" role="tablist" aria-label="نمونه‌های حد">
      {CASES.map(k => <button key={k} role="tab" type="button" aria-selected={kind === k} className={kind === k ? 'active' : ''} onClick={() => setKind(k)}>{LIMIT_CASES[k].label}</button>)}
    </div>}
    stage={<svg viewBox={`0 0 ${W} ${H}`} className="sbx-svg" role="img" aria-label="نمودار تابع با نقطه‌های حد چپ و راست">
      {[-2, -1, 0, 1, 2].map(i => <line key={`g${i}`} x1={sx(c + i)} y1="20" x2={sx(c + i)} y2="340" className="xl-grid" />)}
      <line x1="40" y1={sy(0)} x2={W - 20} y2={sy(0)} className="xl-axis" />
      <line x1={sx(c)} y1="20" x2={sx(c)} y2="340" className="xl-eq" />
      <text x={sx(c)} y="362" textAnchor="middle" direction="ltr" className="xl-tick">{`c = ${faLtr(c, 0)}`}</text>
      {kind === 'asymptote' && <text x={sx(c) + 8} y="30" textAnchor="start" className="xl-sub">مجانب قائم x = ۱</text>}
      <path d={curve} className="xl-curve" fill="none" />

      {/* two-sided probes */}
      <circle cx={sx(c - d)} cy={sy(left)} r="6" className="lim-probe-l" />
      <circle cx={sx(c + d)} cy={sy(right)} r="6" className="lim-probe-r" />
      <line x1={sx(c - d)} y1={sy(0)} x2={sx(c - d)} y2={sy(left)} className="xl-drop" />
      <line x1={sx(c + d)} y1={sy(0)} x2={sx(c + d)} y2={sy(right)} className="xl-drop" />

      {/* the key point at x = c: open circle = excluded, filled = defined value */}
      {kind === 'hole' && <circle cx={sx(c)} cy={sy(4)} r="7" className="lim-open" />}
      {kind === 'jump' && <>
        <circle cx={sx(c)} cy={sy(2)} r="7" className="lim-open" />
        <circle cx={sx(c)} cy={sy(4)} r="6" className="lim-filled" />
      </>}
      {kind === 'smooth' && <circle cx={sx(c)} cy={sy(2)} r="6" className="lim-filled" />}
      <text x={sx(c) + 12} y={sy(kind === 'hole' ? 4 : kind === 'jump' ? 4 : 2) - 12} textAnchor="start" direction="ltr" className="xl-sub">{kind === 'hole' ? 'x = ۲' : ''}</text>
    </svg>}
    readouts={<>
      <Read label="حد چپ (تقریب)" value={fmt(left)} />
      <Read label="حد راست (تقریب)" value={fmt(right)} />
      <Read label="f(c)" value={check.defined ? fmt(L.valueAtC as number) : 'تعریف‌نشده'} accent />
      <Read label="نوع ناپیوستگی" value={kind === 'smooth' ? 'ندارد (پیوسته)' : kind === 'hole' ? 'رفع‌شدنی' : kind === 'jump' ? 'پرشی' : 'بی‌نهایت'} />
    </>}
    tray={<>
      <h4>نزدیک شدن به c</h4>
      <Slider label="فاصلهٔ d از c (ده‌به‌توان)" value={e} min={0} max={3} step={1} shown={`d = ${faLtr(d, 3)}`} onChange={setE} />
      <table className="lim-table" aria-label="جدول حد چپ و راست">
        <thead><tr><th>x = c − d</th><th>f(x)</th><th>x = c + d</th><th>f(x)</th></tr></thead>
        <tbody>
          {rows.map((r, i) => <tr key={i} className={Math.abs(r.dd - d) < 1e-9 ? 'is-cur' : ''}>
            <td dir="ltr">{fmt(r.xl)}</td><td dir="ltr">{fmt(r.fl)}</td><td dir="ltr">{fmt(r.xr)}</td><td dir="ltr">{fmt(r.fr)}</td>
          </tr>)}
        </tbody>
      </table>
      <div className="lim-check" role="list" aria-label="چک‌لیست پیوستگی">
        <div role="listitem"><Tick ok={check.defined} /><span>۱. تعریف f(c)</span></div>
        <div role="listitem"><Tick ok={check.limitExists} /><span>۲. وجود حد (حد چپ = حد راست)</span></div>
        <div role="listitem"><Tick ok={check.limitEqualsValue} /><span>۳. برابری حد با مقدار تابع</span></div>
        <div className={`lim-verdict ${check.continuous ? 'ok' : 'no'}`}>{check.continuous ? 'پیوسته در c' : 'ناپیوسته در c'}</div>
      </div>
    </>}
  />;
}
