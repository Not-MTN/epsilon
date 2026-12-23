'use client';
import {useEffect, useMemo, useRef, useState} from 'react';
import {Flame, Snowflake, RotateCcw} from 'lucide-react';
import {changeTemp, changeVolume, gasPressureKPa, gasWork, type GasProcess, type GasState} from '@/lib/labModels';
import {LabFrame, Read, Slider, Toggle} from './LabFrame';
import {fa, faLtr} from './LabUI';

const W = 640, H = 380;
const BOX_X = 60, BOX_W = 250, BASE_Y = 330;
const V_MIN = 10, V_MAX = 40, T_MIN = 200, T_MAX = 600;
const PV_X0 = 400, PV_X1 = 610, PV_Y0 = 320, PV_Y1 = 170; // P–V plot rectangle
const P_MAX = 300;

const PROCESS_LABEL: Record<GasProcess, string> = {isothermal: 'هم‌دما (Isothermal)', isobaric: 'هم‌فشار (Isobaric)', isochoric: 'هم‌حجم (Isochoric)'};

const start = (): GasState => {
  const V = 24.9, T = 300;
  return {n: 1, T, V, P: gasPressureKPa(1, T, V)};
};

/** Deterministic molecule seeds so the animation is repeatable. */
const SEEDS = Array.from({length: 18}, (_, i) => ({
  x: ((i * 37) % 97) / 97, y: ((i * 61) % 89) / 89, a: ((i * 53) % 360) * Math.PI / 180,
}));

export default function ThermodynamicsLab() {
  const [gas, setGas] = useState<GasState>(start);
  const [process, setProcess] = useState<GasProcess>('isothermal');
  const [origin, setOrigin] = useState<GasState>(start);
  const [path, setPath] = useState<Array<{V: number; P: number}>>([]);
  const [mission, setMission] = useState(true);
  const [graphOpen, setGraphOpen] = useState(true);
  const [tick, setTick] = useState(0);
  const dragRef = useRef(false);
  const svgRef = useRef<SVGSVGElement>(null);

  // molecule animation: speed ∝ √T (equipartition), bounce inside the current box
  useEffect(() => {
    let id = 0, last = performance.now();
    const f = (now: number) => {
      last = now;
      setTick(v => (v + 1) % 100000);
      id = requestAnimationFrame(f);
    };
    id = requestAnimationFrame(f);
    return () => cancelAnimationFrame(id);
  }, []);

  const boxH = 40 + ((gas.V - V_MIN) / (V_MAX - V_MIN)) * 180;
  const pistonY = BASE_Y - boxH;
  const speed = Math.sqrt(gas.T / 300) * 2.2;
  const molecules = useMemo(() => SEEDS.map((s, i) => {
    const phase = tick * speed * 0.02 + s.a * 10 + i;
    const px = BOX_X + 10 + (Math.abs(Math.sin(phase * 0.9 + s.x * 6)) * (BOX_W - 20));
    const py = BASE_Y - 10 - (Math.abs(Math.sin(phase * 1.1 + s.y * 6)) * (boxH - 20));
    return {x: px, y: py};
  }), [tick, speed, boxH]);

  const setVolume = (V: number) => {
    const next = changeVolume(gas, V, process);
    setGas(next);
  };
  const setTemp = (T: number) => setGas(g => changeTemp(g, T, process));

  const chooseProcess = (p: GasProcess) => {
    setProcess(p);
    setOrigin(gas);
    setPath([{V: gas.V, P: gas.P}]);
  };
  const reset = () => {
    const s = start();
    setGas(s); setOrigin(s); setPath([{V: s.V, P: s.P}]);
  };

  // record the path as the student changes the state
  useEffect(() => {
    setPath(p => {
      const last = p[p.length - 1];
      if (last && Math.abs(last.V - gas.V) < 1e-6 && Math.abs(last.P - gas.P) < 1e-6) return p;
      return [...p.slice(-120), {V: gas.V, P: gas.P}];
    });
  }, [gas.V, gas.P]);

  const work = gasWork(process, origin, gas.V); // J, from the origin state to the current volume
  const halved = process === 'isothermal' && gas.V <= origin.V / 2 * 1.02 && origin.V > 0;
  const pvX = (V: number) => PV_X0 + ((V - V_MIN) / (V_MAX - V_MIN)) * (PV_X1 - PV_X0);
  const pvY = (P: number) => PV_Y0 - (Math.min(P, P_MAX) / P_MAX) * (PV_Y0 - PV_Y1);

  const onPointerMove = (ev: React.PointerEvent<SVGSVGElement>) => {
    if (!dragRef.current || process === 'isochoric') return;
    const svg = svgRef.current;
    if (!svg) return;
    const r = svg.getBoundingClientRect();
    const y = (ev.clientY - r.top) * (H / r.height);
    const V = V_MIN + ((BASE_Y - y - 40) / 180) * (V_MAX - V_MIN);
    setVolume(Math.max(V_MIN, Math.min(V_MAX, V)));
  };

  const pathD = path.map((p, i) => `${i ? 'L' : 'M'}${pvX(p.V).toFixed(1)} ${pvY(p.P).toFixed(1)}`).join(' ');
  const areaD = path.length > 1
    ? `${pathD} L ${pvX(path[path.length - 1].V).toFixed(1)} ${PV_Y0} L ${pvX(path[0].V).toFixed(1)} ${PV_Y0} Z`
    : '';

  const gaugeKpa = gas.P;
  const gaugeAtm = gas.P / 101.325;

  return <LabFrame
    pill="فیزیک · فشار و ترمودینامیک"
    title="آزمایشگاه گاز ایده‌آل و نمودار P-V"
    mission={mission}
    onMission={setMission}
    missionText={<>در فرآیند هم‌دما حجم را نصف کنید و تغییرات فشار را بررسی کنید؛ طبق <span dir="ltr">PV = nRT</span> فشار باید دو برابر شود.</>}
    done={halved}
    doneBody={<>حجم از <span dir="ltr">{`${faLtr(origin.V, 1)} L`}</span> به <span dir="ltr">{`${faLtr(gas.V, 1)} L`}</span> رسید و فشار به <span dir="ltr">{`${faLtr(gas.P, 0)} kPa`}</span> افزایش یافت؛ حاصل‌ضرب PV ثابت ماند.</>}
    tools={<button className="btn btn-mini" onClick={reset}><RotateCcw size={13} />بازنشانی</button>}
    tabs={<div className="xl-tab-row" role="tablist" aria-label="فرایند ترمودینامیکی">
      {(Object.keys(PROCESS_LABEL) as GasProcess[]).map(p => <button key={p} role="tab" type="button" aria-selected={process === p} className={process === p ? 'active' : ''} onClick={() => chooseProcess(p)}>{PROCESS_LABEL[p]}</button>)}
    </div>}
    stage={<svg ref={svgRef} viewBox={`0 0 ${W} ${H}`} className="sbx-svg" role="img" aria-label="سیلندر گاز با پیستون متحرک و نمودار P-V"
      onPointerMove={onPointerMove} onPointerUp={() => { dragRef.current = false; }} onPointerCancel={() => { dragRef.current = false; }}>
      {/* cylinder walls */}
      <rect x={BOX_X - 6} y={pistonY - 12} width={BOX_W + 12} height={boxH + 12} className="xl-cyl" fill="none" />
      <rect x={BOX_X} y={pistonY} width={BOX_W} height={boxH} className="xl-gas" style={{opacity: 0.25 + 0.35 * Math.min(1, gas.T / T_MAX)}} />
      {molecules.map((mo, i) => <circle key={i} cx={mo.x} cy={mo.y} r="4.2" className={`xl-mol${i % 3 === 0 ? ' hot' : ''}`} />)}

      {/* piston (drag to change V unless isochoric) */}
      <g style={{cursor: process === 'isochoric' ? 'not-allowed' : 'ns-resize', touchAction: 'none'}}
        onPointerDown={ev => { if (process === 'isochoric') return; dragRef.current = true; (ev.currentTarget as SVGGElement).setPointerCapture?.(ev.pointerId); }}>
        <rect x={BOX_X - 6} y={pistonY - 18} width={BOX_W + 12} height="16" rx="6" className="xl-piston" />
        <rect x={BOX_X + BOX_W / 2 - 40} y={pistonY - 44} width="80" height="24" rx="8" className="xl-weight" />
        <text x={BOX_X + BOX_W / 2} y={pistonY - 27} textAnchor="middle" direction="ltr" className="xl-tx-strong">{`${faLtr(gas.V, 1)} L`}</text>
      </g>

      {/* burner */}
      <rect x={BOX_X + 40} y={BASE_Y + 10} width={BOX_W - 80} height="16" rx="6" className={process === 'isothermal' ? 'xl-burner-off' : 'xl-burner-on'} />
      <text x={BOX_X + BOX_W / 2} y={BASE_Y + 46} textAnchor="middle" direction="ltr" className="xl-sub">{`T = ${faLtr(gas.T, 0)} K`}</text>

      {/* gauge */}
      <g transform="translate(330 60)">
        <circle cx="0" cy="0" r="46" className="xl-gauge" />
        <text x="0" y="-6" textAnchor="middle" direction="ltr" className="xl-tx-strong">{`${faLtr(gaugeKpa, 0)}`}</text>
        <text x="0" y="12" textAnchor="middle" direction="ltr" className="xl-sub">{`kPa ≈ ${faLtr(gaugeAtm, 2)} atm`}</text>
        <text x="0" y="-30" textAnchor="middle" className="xl-sub">فشار P</text>
      </g>

      {/* P–V diagram */}
      {graphOpen && <g>
        <rect x={PV_X0 - 4} y={PV_Y1 - 26} width={PV_X1 - PV_X0 + 36} height={PV_Y0 - PV_Y1 + 58} rx="10" className="xl-pv-bg" />
        <line x1={PV_X0} y1={PV_Y0} x2={PV_X1} y2={PV_Y0} className="xl-axis" />
        <line x1={PV_X0} y1={PV_Y0} x2={PV_X0} y2={PV_Y1} className="xl-axis" />
        <text x={PV_X1} y={PV_Y0 + 16} textAnchor="end" className="xl-sub">V (L)</text>
        <text x={PV_X0 + 4} y={PV_Y1 - 10} textAnchor="start" className="xl-sub">P (kPa)</text>
        {areaD && <path d={areaD} className="xl-work" />}
        <path d={pathD} className="xl-curve" fill="none" />
        <circle cx={pvX(gas.V)} cy={pvY(gas.P)} r="5" className="xl-dot" />
        <text x={(PV_X0 + PV_X1) / 2} y={PV_Y1 - 10} textAnchor="middle" className="xl-sub">{`W = ${faLtr(work, 0)} J`}</text>
      </g>}
    </svg>}
    readouts={<>
      <Read label="فشار P" value={`${faLtr(gas.P, 1)} kPa`} accent />
      <Read label="حجم V" value={`${faLtr(gas.V, 2)} L`} />
      <Read label="دما T" value={`${faLtr(gas.T, 0)} K`} />
      <Read label="PV/nRT" value={faLtr((gas.P * gas.V) / (gas.n * 8.314 * gas.T), 3)} />
    </>}
    tray={<>
      <h4>کنترل‌ها</h4>
      <Slider label="حجم V (پیستون)" value={gas.V} min={V_MIN} max={V_MAX} step={0.1} shown={`${faLtr(gas.V, 1)} L`} disabled={process === 'isochoric'} onChange={setVolume} />
      <Slider label="دما T" value={gas.T} min={T_MIN} max={T_MAX} step={5} shown={`${faLtr(gas.T, 0)} K`} disabled={process === 'isothermal'} onChange={setTemp} />
      <div className="sbx-toggles">
        <button type="button" className="sbx-toggle" disabled={process === 'isothermal'} onClick={() => setTemp(Math.min(T_MAX, gas.T + 30))}><Flame size={13} /> گرما دادن +۳۰ K</button>
        <button type="button" className="sbx-toggle" disabled={process === 'isothermal'} onClick={() => setTemp(Math.max(T_MIN, gas.T - 30))}><Snowflake size={13} /> سرد کردن −۳۰ K</button>
        <Toggle label={graphOpen ? 'نمودار P-V: نمایش' : 'نمودار P-V: پنهان'} on={graphOpen} onToggle={() => setGraphOpen(g => !g)} />
      </div>
      <p className="xl-note">{PROCESS_LABEL[process]}: {process === 'isothermal' ? 'دما ثابت است؛ حجم را تغییر دهید.' : process === 'isobaric' ? 'فشار ثابت است؛ گرما حجم را تغییر می‌دهد.' : 'حجم ثابت است؛ گرما فشار را تغییر می‌دهد.'}</p>
    </>}
  />;
}
