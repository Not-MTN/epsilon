'use client';
import {useEffect, useMemo, useRef, useState} from 'react';
import {Pause, Play} from 'lucide-react';
import {toPersianDigits} from '@/lib/persian';
import {displacementArea, kinematicsAt, stageToTime} from '@/lib/solverModel';
import type {SolverProblem} from '@/data/solverProblems';

const fa = (v: number, d = 2) => toPersianDigits((Number.isFinite(v) ? v : 0).toFixed(d).replace(/\.?0+$/, '').replace('-', '−').replace('.', '٫'));
const ltr = (s: string) => <bdi dir="ltr" className="math-ltr">{s}</bdi>;

const FN: Record<'cubic3' | 'square2', {f: (x: number) => number; df: (x: number) => number; label: string}> = {
  cubic3: {f: x => x ** 3 - 3 * x, df: x => 3 * x * x - 3, label: 'f(x) = x³ − 3x'},
  square2: {f: x => (2 * x + 1) ** 2, df: x => 4 * (2 * x + 1), label: 'g(x) = (2x + 1)²'},
};

/** Kinematics: live track with velocity/acceleration vectors and a v–t graph whose shaded area is Δx. */
function KinematicsView({p, t, stage}: {p: Extract<SolverProblem['visual'], {kind: 'kinematics'}>; t: number; stage: number}) {
  const {k, duration} = p;
  const now = kinematicsAt(k, t);
  const end = kinematicsAt(k, duration);
  const xs = [k.x0, end.x, now.x];
  const xMin = Math.min(...xs) - 1, xMax = Math.max(...xs) + 1;
  const px = (x: number) => 40 + ((x - xMin) / (xMax - xMin)) * 440;
  const vs = [0, k.v0, end.v, now.v];
  const vMin = Math.min(...vs) - 1, vMax = Math.max(...vs) + 1;
  const gx = (tt: number) => 44 + (tt / duration) * 440;
  const gy = (v: number) => 150 - ((v - vMin) / (vMax - vMin)) * 120;
  const pts = Array.from({length: 41}, (_, i) => { const tt = (duration * i) / 40; return [gx(tt), gy(kinematicsAt(k, tt).v)] as const; });
  const line = pts.map((q, i) => `${i ? 'L' : 'M'}${q[0].toFixed(1)} ${q[1].toFixed(1)}`).join(' ');
  const area = `${pts.filter((_, i) => (duration * i) / 40 <= t + 1e-9).map((q, i) => `${i ? 'L' : 'M'}${q[0].toFixed(1)} ${q[1].toFixed(1)}`).join(' ')} L ${gx(t).toFixed(1)} ${gy(0).toFixed(1)} L ${gx(0).toFixed(1)} ${gy(0).toFixed(1)} Z`;
  const dx = displacementArea(k, t);
  const vScale = 0.5;
  return <div className="solver-visual kin">
    <svg viewBox="0 0 520 170" role="img" aria-label={`مسیر متحرک؛ زمان ${fa(t, 2)} ثانیه؛ سرعت ${fa(now.v, 2)} متر بر ثانیه`} className="kin-track">
      <line x1="40" y1="90" x2="480" y2="90" className="kin-rail" />
      {[xMin + 1, (xMin + xMax) / 2, xMax - 1].map((x, i) => <g key={i}><line x1={px(x)} y1="84" x2={px(x)} y2="96" className="kin-tick" /><text x={px(x)} y="112" textAnchor="middle" className="kin-tick-label">{fa(x, 0)}</text></g>)}
      <circle cx={px(now.x)} cy="90" r="13" className="kin-body" />
      <line x1={px(now.x)} y1="62" x2={px(now.x) + now.v * vScale * 4} y2="62" className="kin-vec v" markerEnd="url(#arrowV)" />
      <text x={px(now.x) + now.v * vScale * 4 + (now.v >= 0 ? 6 : -6)} y="56" textAnchor={now.v >= 0 ? 'start' : 'end'} className="kin-vec-label">v = {ltr(fa(now.v, 1))}</text>
      {Math.abs(now.acc) > 0 && <><line x1={px(now.x)} y1="124" x2={px(now.x) + now.acc * 8} y2="124" className="kin-vec a" /><text x={px(now.x)} y="142" textAnchor="middle" className="kin-vec-label">a = {ltr(fa(now.acc, 1))}</text></>}
      <defs><marker id="arrowV" viewBox="0 0 8 8" refX="6" refY="4" markerWidth="5" markerHeight="5" orient="auto"><path d="M0 0 L8 4 L0 8 z" fill="var(--blue)" /></marker></defs>
      <text x="480" y="26" textAnchor="end" className="kin-tick-label">x = {ltr(fa(now.x, 1))} m</text>
    </svg>
    <svg viewBox="0 0 520 170" role="img" aria-label={`نمودار سرعت–زمان؛ مساحت زیر منحنی تا ${fa(t, 2)} ثانیه برابر ${fa(dx, 2)} متر است`} className="vt-graph">
      <line x1="44" y1={gy(0)} x2="484" y2={gy(0)} className="kin-rail" />
      <line x1="44" y1="14" x2="44" y2="158" className="kin-rail" />
      <path d={area} className="vt-area" />
      <path d={line} className="vt-line" />
      <line x1={gx(t)} y1="14" x2={gx(t)} y2="158" className="vt-cursor" />
      <circle cx={gx(t)} cy={gy(now.v)} r="5" className="vt-dot" />
      <text x="484" y="12" textAnchor="end" className="kin-tick-label">v(t)، مساحت = Δx</text>
      <text x="36" y={gy(0) + 4} textAnchor="end" className="kin-tick-label">{ltr('0')}</text>
      <text x="484" y="170" textAnchor="end" className="kin-tick-label">زمان {ltr(fa(duration, 0))} s</text>
      {stage >= 2 && <text x={gx(t) + 6} y={gy(now.v) - 8} className="vt-value">Δx = {ltr(fa(dx, 2))} m</text>}
    </svg>
  </div>;
}

/** Calculus: curve with the point of tangency; tangent drawn from calculation stage onward. */
function TangentView({p, stage}: {p: Extract<SolverProblem['visual'], {kind: 'tangent'}>; stage: number}) {
  const {f, df, label} = FN[p.fn];
  const [a, b] = p.domain;
  const samples = Array.from({length: 81}, (_, i) => a + ((b - a) * i) / 80);
  const ys = samples.map(f);
  const yMin = Math.min(...ys, 0) - 1, yMax = Math.max(...ys, 0) + 1;
  const X = (x: number) => 40 + ((x - a) / (b - a)) * 440;
  const Y = (y: number) => 220 - ((y - yMin) / (yMax - yMin)) * 200;
  const path = samples.map((x, i) => `${i ? 'L' : 'M'}${X(x).toFixed(1)} ${Y(f(x)).toFixed(1)}`).join(' ');
  const slope = df(p.x0), y0 = f(p.x0);
  const tanA = a, tanB = b;
  const tan = `M${X(tanA).toFixed(1)} ${Y(y0 + slope * (tanA - p.x0)).toFixed(1)} L${X(tanB).toFixed(1)} ${Y(y0 + slope * (tanB - p.x0)).toFixed(1)}`;
  return <div className="solver-visual tangent">
    <svg viewBox="0 0 520 240" role="img" aria-label={`نمودار ${label} با خط مماس در ${fa(p.x0, 0)}`}>
      <defs><clipPath id={`clip-${p.fn}`}><rect x="40" y="10" width="440" height="220" /></clipPath></defs>
      <line x1="40" y1={Y(0)} x2="480" y2={Y(0)} className="kin-rail" />
      <line x1={X(0)} y1="10" x2={X(0)} y2="230" className="kin-rail" />
      <path d={path} className="curve-line" />
      {stage >= 2 && <path d={tan} className="tangent-line" clipPath={`url(#clip-${p.fn})`} />}
      <circle cx={X(p.x0)} cy={Y(y0)} r="6" className="curve-dot" />
      <text x={X(p.x0) + 10} y={Y(y0) - 10} className="kin-tick-label">({ltr(fa(p.x0, 0))}، {ltr(fa(y0, 0))})</text>
      <text x="470" y="30" textAnchor="end" className="kin-tick-label">{ltr(label)}</text>
      {stage >= 2 && <text x="470" y="50" textAnchor="end" className="vt-value">شیب مماس = {ltr(fa(slope, 0))}</text>}
    </svg>
  </div>;
}

function CircuitView({p, stage}: {p: Extract<SolverProblem['visual'], {kind: 'circuit'}>; stage: number}) {
  const I = p.emf / (p.R + p.r);
  const show = stage >= 2;
  return <div className="solver-visual circuit">
    <svg viewBox="0 0 520 200" role="img" aria-label={`مدار ساده با ε برابر ${fa(p.emf, 0)} ولت`}>
      <rect x="110" y="30" width="300" height="140" rx="10" className="circ-wire" fill="none" />
      <g className={show ? 'circ-flow' : ''}><rect x="110" y="30" width="300" height="140" rx="10" fill="none" className="circ-current" /></g>
      <rect x="112" y="78" width="40" height="44" className="circ-battery" />
      <text x="132" y="68" textAnchor="middle" className="kin-tick-label">ε = {ltr(fa(p.emf, 0))} V</text>
      <rect x="250" y="20" width="60" height="22" className="circ-res" />
      <text x="280" y="16" textAnchor="middle" className="kin-tick-label">R = {ltr(fa(p.R, 0))} Ω</text>
      <rect x="390" y="78" width="16" height="44" className="circ-res" />
      <text x="430" y="104" textAnchor="start" className="kin-tick-label">r = {ltr(fa(p.r, 0))} Ω</text>
      {show && <text x="260" y="186" textAnchor="middle" className="vt-value">I = {ltr(fa(I, 0))} A</text>}
      {!show && <text x="260" y="186" textAnchor="middle" className="kin-tick-label">جریان I را پیدا کنید</text>}
    </svg>
  </div>;
}

function GraphView({p, stage}: {p: Extract<SolverProblem['visual'], {kind: 'graph'}>; stage: number}) {
  const n = p.degrees.length;
  const pos = (i: number) => {
    const ang = -Math.PI / 2 + (2 * Math.PI * i) / n;
    return [260 + Math.cos(ang) * 110, 110 + Math.sin(ang) * 84] as const;
  };
  return <div className="solver-visual graph">
    <svg viewBox="0 0 520 220" role="img" aria-label={`گراف با ${toPersianDigits(n)} رأس`}>
      {p.edges.map(([a, b], i) => { const [x1, y1] = pos(a), [x2, y2] = pos(b); return <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} className={`graph-edge${stage >= 2 ? ' lit' : ''}`} />; })}
      {p.degrees.map((d, i) => {
        const [x, y] = pos(i);
        const hidden = p.unknownIndex === i && stage < 2;
        const active = stage >= 1 && stage <= 2 ? i === Math.min(n - 1, stage) : false;
        return <g key={i} className={active ? 'graph-node is-active' : 'graph-node'}>
          <circle cx={x} cy={y} r="22" />
          <text x={x} y={y + 5} textAnchor="middle" className="graph-letter">{['A', 'B', 'C', 'D', 'E'][i]}</text>
          <text x={x} y={y + 40} textAnchor="middle" className="kin-tick-label">درجه {hidden ? '؟' : ltr(fa(d, 0))}</text>
        </g>;
      })}
    </svg>
  </div>;
}

function FlowView({p, stage}: {p: Extract<SolverProblem['visual'], {kind: 'flow'}>; stage: number}) {
  const n = p.nodes.length;
  const w = 480 / n;
  return <div className="solver-visual flow">
    <svg viewBox="0 0 520 120" role="img" aria-label="زنجیرهٔ تبدیل جرم، مول و جرم فرآورده">
      {p.nodes.map((label, i) => {
        const x = 20 + i * w;
        const on = i <= stage;
        return <g key={i}>
          <rect x={x + 6} y="36" width={w - 22} height="48" rx="12" className={on ? 'flow-node on' : 'flow-node'} />
          <text x={x + (w - 16) / 2} y="66" textAnchor="middle" className="flow-label">{ltr(label)}</text>
          {i < n - 1 && <line x1={x + w - 14} y1="60" x2={x + w + 4} y2="60" className="flow-arrow" />}
        </g>;
      })}
    </svg>
  </div>;
}

function PhView({p, stage}: {p: Extract<SolverProblem['visual'], {kind: 'ph'}>; stage: number}) {
  const x = 40 + (p.pH / 14) * 440;
  return <div className="solver-visual ph">
    <svg viewBox="0 0 520 120" role="img" aria-label={`مقیاس pH؛ نقطهٔ ${fa(p.pH, 0)}`}>
      <defs><linearGradient id="phGrad" x1="0" x2="1"><stop offset="0" stopColor="#E0533F" /><stop offset="0.5" stopColor="#3EB489" /><stop offset="1" stopColor="#3D6FE0" /></linearGradient></defs>
      <rect x="40" y="48" width="440" height="22" rx="11" fill="url(#phGrad)" />
      {[0, 7, 14].map(v => <text key={v} x={40 + (v / 14) * 440} y="90" textAnchor="middle" className="kin-tick-label">{ltr(fa(v, 0))}</text>)}
      {stage >= 2 && <><line x1={x} y1="34" x2={x} y2="78" className="ph-marker" /><text x={x} y="28" textAnchor="middle" className="vt-value">pH = {ltr(fa(p.pH, 0))}</text></>}
    </svg>
  </div>;
}

export default function SolverStage({problem, stage}: {problem: SolverProblem; stage: number}) {
  const v = problem.visual;
  const duration = v.kind === 'kinematics' ? v.duration : 1;
  const [t, setT] = useState(() => stageToTime(stage, duration));
  const [playing, setPlaying] = useState(false);
  const raf = useRef<number | null>(null);
  const last = useRef(0);

  // Scrubber stage drives the time position; playback runs independently and stops at the end.
  useEffect(() => { setT(stageToTime(stage, duration)); }, [stage, duration, problem.id]);

  useEffect(() => {
    if (!playing || v.kind !== 'kinematics') return;
    const step = (ts: number) => {
      const dt = last.current ? (ts - last.current) / 1000 : 0;
      last.current = ts;
      setT(prev => {
        const nt = Math.min(duration, prev + dt * 0.6 * duration);
        if (nt >= duration) setPlaying(false);
        return nt;
      });
      raf.current = requestAnimationFrame(step);
    };
    last.current = 0;
    raf.current = requestAnimationFrame(step);
    return () => { if (raf.current) cancelAnimationFrame(raf.current); };
  }, [playing, duration, v.kind]);

  const body = useMemo(() => {
    switch (v.kind) {
      case 'kinematics': return <KinematicsView p={v} t={t} stage={stage} />;
      case 'tangent': return <TangentView p={v} stage={stage} />;
      case 'circuit': return <CircuitView p={v} stage={stage} />;
      case 'graph': return <GraphView p={v} stage={stage} />;
      case 'flow': return <FlowView p={v} stage={stage} />;
      case 'ph': return <PhView p={v} stage={stage} />;
    }
  }, [v, t, stage]);

  return <div className="solver-stage-canvas">
    {body}
    {v.kind === 'kinematics' && <div className="kin-controls">
      <button type="button" className="ep-btn-secondary tiny" onClick={() => { if (t >= duration) setT(0); setPlaying(!playing); }} aria-pressed={playing}>
        {playing ? <><Pause size={13} />توقف ⏸</> : <><Play size={13} />پخش متحرک ▶</>}
      </button>
      <label className="kin-scrub"><span>زمان</span>
        <input type="range" min={0} max={duration} step={duration / 200} value={t} onChange={e => { setPlaying(false); setT(Number(e.target.value)); }} aria-label="زمان متحرک" />
        <bdi dir="ltr">{fa(t, 2)} s</bdi>
      </label>
    </div>}
  </div>;
}
