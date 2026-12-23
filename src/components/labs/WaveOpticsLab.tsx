'use client';
import {useEffect, useMemo, useRef, useState} from 'react';
import {Pause, Play, RotateCcw} from 'lucide-react';
import {springPeriod, springState} from '@/lib/labModels';
import {LabFrame, Read, Slider, Toggle} from './LabFrame';
import {fa, faLtr} from './LabUI';

const W = 640, H = 400;
const WALL = 40, CENTER = 330, PX_PER_M = 900;
const TRACE_SPAN = 6; // seconds shown in the x–t trace

export default function WaveOpticsLab() {
  const [A, setA] = useState(0.12);       // amplitude, m
  const [m, setM] = useState(1.0);        // mass, kg
  const [k, setK] = useState(40);         // spring constant, N/m
  const [damped, setDamped] = useState(false);
  const [slow, setSlow] = useState(false);
  const [playing, setPlaying] = useState(true);
  const [t, setT] = useState(0);
  const [mission, setMission] = useState(true);

  const gamma = damped ? 0.35 : 0;
  const T = springPeriod(m, k);
  const st = springState(A, m, k, t, gamma);
  const missionOk = Math.abs(T - 2) <= 0.02;

  // advance time while playing; record the displacement for the trace
  useEffect(() => {
    if (!playing) return;
    let id = 0, last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000) * (slow ? 0.5 : 1);
      last = now;
      setT(prev => prev + dt);
      id = requestAnimationFrame(tick);
    };
    id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, [playing, slow]);

  // trace samples for the x–t plot (sampled analytically from t, so it stays exact)
  const trace = useMemo(() => {
    const pts: Array<{tt: number; x: number}> = [];
    const N = 120;
    for (let i = 0; i <= N; i++) {
      const tt = Math.max(0, t - TRACE_SPAN) + (i / N) * Math.min(t, TRACE_SPAN);
      pts.push({tt, x: springState(A, m, k, tt, gamma).x});
    }
    return pts;
  }, [t, A, m, k, gamma]);

  const reset = () => { setT(0); setPlaying(true); };

  // spring geometry
  const massX = CENTER + st.x * PX_PER_M;
  const coilPts: string[] = [];
  const nCoil = 14;
  for (let i = 0; i <= nCoil * 2; i++) {
    const xx = WALL + ((massX - 14 - WALL) * i) / (nCoil * 2);
    const yy = i === 0 || i === nCoil * 2 ? 92 : 92 + (i % 2 ? -12 : 12);
    coilPts.push(`${xx.toFixed(1)},${yy}`);
  }

  // energy bars (scaled to the total energy E = ½kA²)
  const E0 = 0.5 * k * A * A;
  const barH = (v: number) => (E0 > 0 ? Math.min(150, (v / E0) * 150) : 0);
  const trX = (tt: number) => 60 + ((tt - Math.max(0, t - TRACE_SPAN)) / Math.max(1e-6, Math.min(t, TRACE_SPAN))) * 470;
  const trY = (x: number) => 320 - (x / Math.max(A, 1e-6)) * 60;

  return <LabFrame
    pill="فیزیک · نوسان، موج و نور"
    title="آزمایشگاه نوسان هماهنگ ساده"
    mission={mission}
    onMission={setMission}
    missionText={<>دورهٔ تناوب نوسانگر را دقیقاً به <span dir="ltr">{fa(2, 2)} s</span> برسانید؛ با تغییر جرم و سختی فنر، T = 2π√(m/k) را بیازمایید.</>}
    done={missionOk}
    doneBody={<>با <span dir="ltr">{`m = ${faLtr(m, 2)} kg`}</span> و <span dir="ltr">{`k = ${faLtr(k, 0)} N/m`}</span> دورهٔ تناوب <span dir="ltr">{`T = ${faLtr(T, 3)} s`}</span> شد.</>}
    tools={<>
      <button className="btn btn-mini" onClick={() => setPlaying(p => !p)}>{playing ? <Pause size={13} /> : <Play size={13} />}{playing ? 'توقف' : 'پخش'}</button>
      <button className="btn btn-mini" onClick={reset}><RotateCcw size={13} />بازنشانی</button>
    </>}
    stage={<svg viewBox={`0 0 ${W} ${H}`} className="sbx-svg" role="img" aria-label="نوسانگر فنری، نمودار مکان زمان و نمودار انرژی">
      {/* wall and spring */}
      <rect x={WALL - 26} y={40} width="18" height="104" className="xl-wall" />
      <polyline points={coilPts.join(' ')} className="xl-spring" fill="none" />
      <rect x={massX - 26} y={62} width="52" height="52" rx="8" className="xl-mass" />
      <text x={massX} y={93} textAnchor="middle" className="xl-tx-strong">m</text>
      <line x1={CENTER} y1="34" x2={CENTER} y2="130" className="xl-eq" />
      <text x={CENTER} y="28" textAnchor="middle" className="xl-sub">x = ۰</text>
      <text x={CENTER + A * PX_PER_M} y="150" textAnchor="middle" direction="ltr" className="xl-sub">{`+A = ${faLtr(A, 2)} m`}</text>

      {/* energy bars */}
      <g>
        <rect x="500" y={320 - barH(st.K)} width="34" height={barH(st.K)} className="xl-bar-k" />
        <rect x="552" y={320 - barH(st.U)} width="34" height={barH(st.U)} className="xl-bar-u" />
        <line x1="492" y1={320 - barH(E0)} x2="598" y2={320 - barH(E0)} className="xl-eline" />
        <text x="517" y="338" textAnchor="middle" className="xl-sub">K</text>
        <text x="569" y="338" textAnchor="middle" className="xl-sub">U</text>
        <text x="545" y="180" textAnchor="middle" className="xl-sub">E = K + U</text>
      </g>

      {/* x–t trace */}
      <line x1="60" y1="320" x2="530" y2="320" className="xl-axis" />
      <line x1="60" y1="260" x2="60" y2="380" className="xl-axis" />
      <path d={trace.map((p, i) => `${i ? 'L' : 'M'}${trX(p.tt).toFixed(1)} ${trY(p.x).toFixed(1)}`).join(' ')} className="xl-curve" fill="none" />
      <text x="530" y="372" textAnchor="end" className="xl-sub">زمان (ثانیه)</text>
      <text x="66" y="262" textAnchor="start" className="xl-sub">x–t</text>
      <text x="300" y="392" textAnchor="middle" className="xl-sub" direction="ltr">{`T = ${faLtr(T, 2)} s`}</text>
    </svg>}
    readouts={<>
      <Read label="دورهٔ تناوب T" value={`${faLtr(T, 3)} s`} accent />
      <Read label="مکان x" value={`${faLtr(st.x, 3)} m`} />
      <Read label="انرژی جنبشی K" value={`${faLtr(st.K, 3)} J`} />
      <Read label="انرژی پتانسیل U" value={`${faLtr(st.U, 3)} J`} />
    </>}
    tray={<>
      <h4>نوسانگر</h4>
      <Slider label="دامنه A" value={A} min={0.02} max={0.3} step={0.01} shown={`${faLtr(A, 2)} m`} onChange={setA} />
      <Slider label="جرم m" value={m} min={0.2} max={3} step={0.05} shown={`${faLtr(m, 2)} kg`} onChange={setM} />
      <Slider label="سختی فنر k" value={k} min={5} max={100} step={1} shown={`${faLtr(k, 0)} N/m`} onChange={setK} />
      <div className="sbx-toggles">
        <Toggle label={damped ? 'میرایی: روشن' : 'میرایی: خاموش'} on={damped} onToggle={() => setDamped(d => !d)} />
        <Toggle label={slow ? 'حرکت آهسته ۰٫۵×' : 'سرعت عادی ۱×'} on={slow} onToggle={() => setSlow(s => !s)} />
      </div>
      <p className="xl-note">ω = <span dir="ltr">{`${faLtr(st.omega, 2)} rad/s`}</span> · f = <span dir="ltr">{`${faLtr(1 / T, 2)} Hz`}</span></p>
    </>}
  />;
}
