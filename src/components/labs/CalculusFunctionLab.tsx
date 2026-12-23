'use client';
import {useMemo, useRef, useState} from 'react';
import {Eye, EyeOff, ZoomIn, ZoomOut, RotateCcw, Crosshair} from 'lucide-react';
import {LabMission, LabModeToggle, MissionDone, fa, faSigned} from './LabUI';
import {compileMath, findIntersections, parseMath} from '@/lib/mathParser';

type FnSlot = {text: string; on: boolean; color: string; label: string};

const COLORS = {f: '#2554EB', g: '#059669', h: '#7C3AED'} as const;
const PRESETS: Array<{label: string; f: string; g: string; h: string}> = [
  {label: 'سهمی و خط', f: 'x^2-2x', g: '2x-1', h: ''},
  {label: 'درجه سوم', f: 'x^3-3x', g: 'x+1', h: ''},
  {label: 'مثلثاتی', f: 'sin(x)', g: 'x/2', h: 'cos(x)'},
];

const W = 640, H = 440, PAD = 36;
const DEFAULT_XR = 6;
const XR_MIN = 1.5, XR_MAX = 14;
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/** Persian label for a number inside an LTR math context, with an explicit minus on the left. */
const num = (v: number, d = 2) => (v < 0 ? faSigned(v, d) : fa(v, d));

export default function CalculusFunctionLab(controlled: {mission?: boolean; onMission?: (v: boolean) => void} = {}) {
  const [missionLocal, Mlocal] = useState(true);
  const mission = controlled.mission ?? missionLocal;
  const M = (v: boolean) => { if (controlled.onMission) controlled.onMission(v); else Mlocal(v); };
  const controlledMode = controlled.mission !== undefined;

  const [slots, setSlots] = useState<FnSlot[]>([
    {text: 'x^2-2x', on: true, color: COLORS.f, label: 'f(x)'},
    {text: '2x-1', on: true, color: COLORS.g, label: 'g(x)'},
    {text: '', on: false, color: COLORS.h, label: 'h(x)'},
  ]);
  const [x0, setX0] = useState(1.2);
  const [xr, setXr] = useState(DEFAULT_XR);
  const [tangent, setTangent] = useState(true);
  const [activeHit, setActiveHit] = useState<number | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);

  const setSlot = (i: number, patch: Partial<FnSlot>) =>
    setSlots(s => s.map((x, k) => (k === i ? {...x, ...patch} : x)));

  const compiled = useMemo(() => slots.map(s => {
    const r = parseMath(s.text);
    return {ok: r.ok, fn: r.ok ? compileMath(s.text) : null, error: r.ok ? '' : r.error, hint: r.ok ? '' : r.hint, empty: s.text.trim() === ''};
  }), [slots]);

  const visible = slots.map((s, i) => ({...s, i, c: compiled[i]})).filter(s => s.on && s.c.fn);
  const fF = compiled[0].fn, fG = compiled[1].fn;
  const yr = xr * (H / 2 - PAD) / (W / 2 - PAD); // keep a 1:1 aspect ratio
  const sx = (W / 2 - PAD) / xr;
  const px = (x: number) => W / 2 + x * sx;
  const py = (y: number) => H / 2 - y * sx;
  const unpx = (p: number) => (p - W / 2) / sx;

  const pathFor = (fn: (x: number) => number) => {
    let d = '', pen = false, prev = NaN;
    const steps = 320;
    for (let i = 0; i <= steps; i++) {
      const x = -xr + (2 * xr * i) / steps;
      const y = fn(x);
      if (!Number.isFinite(y) || Math.abs(y) > yr * 6) { pen = false; prev = NaN; continue; }
      if (Number.isFinite(prev) && Math.abs(y - prev) > yr * 1.5) pen = false; // asymptote/jump
      d += `${pen ? 'L' : 'M'}${px(x).toFixed(1)} ${py(y).toFixed(1)} `;
      pen = true;
      prev = y;
    }
    return d;
  };

  // intersections of f and g (only when both are visible and valid)
  const bothOn = slots[0].on && slots[1].on && !!fF && !!fG;
  const hits = useMemo(() => {
    if (!bothOn || !fF || !fG) return [] as number[];
    return findIntersections(fF, fG, -xr, xr, 800);
  }, [bothOn, fF, fG, xr]);
  const hitRows = hits.map(x => ({x, fx: fF!(x), gx: fG!(x)}));

  // tangent (numeric derivative of f at x0)
  const fx0 = fF ? fF(x0) : NaN;
  const h = 1e-5;
  const slope = fF ? (fF(x0 + h) - fF(x0 - h)) / (2 * h) : NaN;
  const tangentReady = Number.isFinite(fx0) && Number.isFinite(slope);

  const missionDone = mission && hits.length > 0;

  const svgPoint = (ev: React.PointerEvent<SVGSVGElement>) => {
    const svg = svgRef.current;
    if (!svg) return {x: 0, y: 0};
    const r = svg.getBoundingClientRect();
    return {x: (ev.clientX - r.left) * (W / r.width), y: (ev.clientY - r.top) * (H / r.height)};
  };
  const onPointerMove = (ev: React.PointerEvent<SVGSVGElement>) => {
    if (!ev.buttons || !tangentReady) return;
    const p = svgPoint(ev);
    if (Math.hypot(p.x - px(x0), p.y - py(fx0)) > 40) return;
    setX0(clamp(unpx(p.x), -xr + 0.05, xr - 0.05));
  };

  const zoom = (k: number) => setXr(v => clamp(v * k, XR_MIN, XR_MAX));
  const reset = () => { setXr(DEFAULT_XR); setX0(1.2); setActiveHit(null); };

  // ticks
  const ticks: number[] = [];
  const step = xr <= 2.5 ? 0.5 : xr <= 5 ? 1 : xr <= 9 ? 2 : 4;
  for (let v = Math.ceil(-xr / step) * step; v <= xr + 1e-9; v += step) if (Math.abs(v) > 1e-9) ticks.push(Number(v.toFixed(3)));

  const active = activeHit !== null && hitRows[activeHit] ? hitRows[activeHit] : null;

  return (
    <section className="lab-module cg">
      {!controlledMode && <div className="lab-topbar">
        <LabModeToggle mission={mission} onChange={v => M(v)} />
      </div>}
      <LabMission mission={mission} title="ماموریت">
        دو تابع را رسم کنید و نقطه‌های تقاطع آن‌ها را پیدا کنید. سپس نقطهٔ <span dir="ltr">x₀</span> را روی نمودار f بکشید و ببینید خط مماس چگونه شیب لحظه‌ای را نشان می‌دهد.
      </LabMission>

      <div className="lab-panel cg-panel">
        <div className="lab-stage-head">
          <div className="lab-stage-title">
            <span className="ep-pill">حسابان · مشتق و کاربردها</span>
            <h3>کارگاه تابع، خط مماس و تقاطع نمودارها</h3>
          </div>
          <div className="lab-stage-tools">
            <button className="btn btn-mini" onClick={() => zoom(0.8)} aria-label="بزرگ‌نمایی"><ZoomIn size={13} />+</button>
            <button className="btn btn-mini" onClick={() => zoom(1.25)} aria-label="کوچک‌نمایی"><ZoomOut size={13} />−</button>
            <button className="btn btn-mini" onClick={reset}><RotateCcw size={13} />بازنشانی نما</button>
          </div>
        </div>

        <div className="cg-grid">
          {/* left: large canvas */}
          <div className="cg-stage">
            <svg ref={svgRef} viewBox={`0 0 ${W} ${H}`} className="cg-plane" role="img" aria-label="صفحهٔ مختصات با نمودار توابع، نقاط تقاطع و خط مماس"
              onPointerMove={onPointerMove} onPointerDown={ev => (ev.currentTarget as SVGSVGElement).setPointerCapture?.(ev.pointerId)}>
              <rect x="0" y="0" width={W} height={H} className="cg-bg" />
              {ticks.map(v => <line key={`gx${v}`} x1={px(v)} y1={PAD} x2={px(v)} y2={H - PAD} className="cg-grid-line" />)}
              {ticks.map(v => <line key={`gy${v}`} x1={PAD} y1={py(v)} x2={W - PAD} y2={py(v)} className="cg-grid-line" />)}
              <line x1={PAD} y1={py(0)} x2={W - PAD} y2={py(0)} className="cg-axis" />
              <line x1={px(0)} y1={PAD} x2={px(0)} y2={H - PAD} className="cg-axis" />
              <text x={W - PAD} y={py(0) - 8} textAnchor="end" direction="ltr" className="cg-axis-lbl">x</text>
              <text x={px(0) + 8} y={PAD + 4} direction="ltr" className="cg-axis-lbl">y</text>
              {ticks.map(v => <text key={`tx${v}`} x={px(v)} y={py(0) + 16} textAnchor="middle" direction="ltr" unicodeBidi="isolate" className="cg-tick">{num(v, Number.isInteger(v) ? 0 : 1)}</text>)}
              {ticks.filter(v => Number.isInteger(v)).map(v => <text key={`ty${v}`} x={px(0) - 8} y={py(v) + 4} textAnchor="end" direction="ltr" unicodeBidi="isolate" className="cg-tick">{num(v, 0)}</text>)}
              <text x={px(0) - 8} y={py(0) + 16} textAnchor="end" className="cg-tick">{fa(0)}</text>

              <g clipPath="url(#cgClip)">
                <defs><clipPath id="cgClip"><rect x={PAD} y={PAD} width={W - 2 * PAD} height={H - 2 * PAD} /></clipPath></defs>
                {visible.map(s => <path key={s.label} d={pathFor(s.c.fn!)} className="cg-curve" style={{stroke: s.color}} />)}
                {tangent && tangentReady && fF && slots[0].on && (() => {
                  const y1 = fx0 + slope * (-xr - x0), y2 = fx0 + slope * (xr - x0);
                  return <line x1={px(-xr)} y1={py(y1)} x2={px(xr)} y2={py(y2)} className="cg-tangent" />;
                })()}
                {hitRows.map((r, k) => Number.isFinite(r.fx) && <circle key={`hit${k}`} cx={px(r.x)} cy={py(r.fx)} r={activeHit === k ? 8 : 6} className={`cg-hit${activeHit === k ? ' is-active' : ''}`}
                  onClick={() => setActiveHit(activeHit === k ? null : k)} role="button" aria-label={`نقطهٔ تقاطع ${num(r.x)}`} />)}
              </g>

              {tangentReady && slots[0].on && <g>
                <line x1={px(x0)} y1={py(fx0)} x2={px(x0)} y2={py(0)} className="cg-drop" />
                <circle cx={px(x0)} cy={py(fx0)} r="16" className="cg-handle-glow" />
                <circle cx={px(x0)} cy={py(fx0)} r="8" className="cg-handle" style={{cursor: 'grab'}}
                  onPointerDown={ev => { ev.stopPropagation(); (ev.currentTarget as SVGCircleElement).setPointerCapture?.(ev.pointerId); }} />
                <text x={px(x0)} y={py(fx0) - 18} textAnchor="middle" direction="ltr" className="cg-x0-lbl">{`x₀ = ${num(x0)}`}</text>
              </g>}

              {/* curve name tags */}
              {visible.map((s, k) => {
                const xTag = xr * 0.72 * (k % 2 ? -1 : 1);
                const yTag = s.c.fn!(xTag);
                if (!Number.isFinite(yTag) || Math.abs(yTag) > yr) return null;
                return <g key={`tag${s.label}`} transform={`translate(${(px(xTag) + 6).toFixed(1)} ${(py(yTag) - 10).toFixed(1)})`}>
                  <rect x="-2" y="-14" width="58" height="20" rx="10" className="cg-tag" style={{stroke: s.color}} />
                  <text x="27" y="0" textAnchor="middle" direction="ltr" className="cg-tag-tx" style={{fill: s.color}}>{s.label}</text>
                </g>;
              })}

              {active && <g transform={`translate(${px(active.x).toFixed(1)} ${py(active.fx).toFixed(1)})`}>
                <rect x="-62" y="-40" width="124" height="24" rx="12" className="cg-tip" />
                <text x="0" y="-24" textAnchor="middle" direction="ltr" className="cg-tip-tx">{`(${num(active.x)}, ${num(active.fx)})`}</text>
              </g>}
            </svg>
            <div className="cg-canvas-foot">
              <span>نقاط تقاطع: <b>{fa(hits.length)}</b></span>
              <span>روی نقطهٔ x₀ بکشید تا خط مماس حرکت کند</span>
            </div>
          </div>

          {/* right: equations, controls, table */}
          <aside className="cg-side">
            <div className="cg-fn-list">
              <h4>معادلات و آزمایش‌ها</h4>
              {slots.map((s, i) => {
                const c = compiled[i];
                return <div key={s.label} className={`cg-fn${s.on ? '' : ' is-off'}${!c.empty && !c.ok ? ' is-bad' : ''}`} style={{'--c': s.color} as React.CSSProperties}>
                  <span className="cg-fn-sw" style={{background: s.color}} />
                  <label className="cg-fn-label" dir="ltr">
                    <span>{s.label} =</span>
                    <input value={s.text} dir="ltr" spellCheck={false} inputMode="text" aria-label={`ضابطهٔ ${s.label}`}
                      placeholder={i === 2 ? 'مثلاً cos(x)' : ''}
                      onChange={e => setSlot(i, {text: e.target.value.slice(0, 120), on: e.target.value.trim() ? true : s.on})} />
                  </label>
                  <button type="button" className="cg-eye" aria-pressed={s.on} aria-label={s.on ? `پنهان کردن ${s.label}` : `نمایش ${s.label}`}
                    onClick={() => setSlot(i, {on: !s.on})}>{s.on ? <Eye size={14} /> : <EyeOff size={14} />}</button>
                  {!c.empty && !c.ok && <small className="cg-err" role="alert">{c.error}؛ {c.hint}</small>}
                </div>;
              })}
            </div>

            <div className="cg-presets" role="group" aria-label="نمونه‌ها">
              {PRESETS.map(p => <button key={p.label} type="button" onClick={() => {
                setSlots(s => [
                  {...s[0], text: p.f, on: true},
                  {...s[1], text: p.g, on: true},
                  {...s[2], text: p.h, on: !!p.h},
                ]);
                setActiveHit(null);
              }}>{p.label}</button>)}
            </div>

            <label className="cg-tangent-toggle">
              <input type="checkbox" checked={tangent} onChange={e => setTangent(e.target.checked)} />
              خط مماس بر f در x₀
            </label>

            <div className="cg-table-wrap">
              <h4><Crosshair size={13} />جدول مقایسه نقاط</h4>
              <table className="cg-table">
                <thead><tr><th>x</th><th>f(x)</th><th>g(x)</th><th>Δy = f − g</th></tr></thead>
                <tbody>
                  {tangentReady && <tr><td dir="ltr">{num(x0)}</td><td dir="ltr">{num(fx0)}</td><td dir="ltr">{fG ? num(fG(x0)) : '—'}</td><td dir="ltr">{fG ? num(fx0 - fG(x0)) : '—'}</td></tr>}
                  {hitRows.slice(0, 4).map((r, k) => <tr key={`row${k}`} className="is-hit" onClick={() => setActiveHit(k)}>
                    <td dir="ltr">{num(r.x)}</td><td dir="ltr">{num(r.fx)}</td><td dir="ltr">{num(r.gx)}</td><td dir="ltr">{num(r.fx - r.gx, 2)} <span className="cg-badge">تقاطع</span></td>
                  </tr>)}
                </tbody>
              </table>
              {!tangentReady && <p className="cg-empty">ضابطهٔ f را وارد کنید تا جدول پر شود.</p>}
            </div>

            <div className="cg-eqs">
              <span><small>نقطهٔ فعال</small><b dir="ltr">{`(${num(x0)}, ${num(fx0)})`}</b></span>
              {tangentReady && <span><small>خط مماس</small><b dir="ltr">{`y − ${num(fx0)} = ${num(slope, 3)}(x − ${num(x0)})`}</b></span>}
              {tangentReady && <span><small>شیب مماس f′(x₀)</small><b dir="ltr">{num(slope, 3)}</b></span>}
            </div>
          </aside>
        </div>

        <MissionDone show={missionDone} title="تقاطع پیدا شد!">
          <span dir="ltr">f(x) = g(x)</span> در <span dir="ltr">x = {hits.map(x => num(x)).join(' و ')}</span> رخ داد. در این نقطه‌ها مقدار هر دو تابع برابر است و Δy صفر می‌شود.
        </MissionDone>
      </div>
    </section>
  );
}

