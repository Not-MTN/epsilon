'use client';
import {useEffect, useMemo, useState} from 'react';
import {Pause, Play, RotateCcw, ChevronDown, Cable, Battery, Lightbulb, Zap, Gauge, ToggleLeft, ToggleRight, Flame} from 'lucide-react';
import {FUSE_A, circuitSolve, type CircuitTopology} from '@/lib/labModels';
import {fa, faLtr, LabMission, MissionDone} from './LabUI';
import {TrialLog} from './LabFrame';

const LAMP_OHM = 6;
const V_MIN = 1.5, V_MAX = 24;
const TARGET_I = 2.4;
const TRIAL_SECONDS = 60;
const W = 640, H = 360;
const L = 96, R = 544, T = 92, B = 268; // outer loop
const NX = 340; // junction column used by the parallel topology
const SUB = 'sbx-sub';

const loopSeries = `M ${L} ${B} L ${L} ${T} L ${R} ${T} L ${R} ${B} L ${L} ${B}`;
const parallelPaths = [
  `M ${L} ${B} L ${L} ${T} L ${NX} ${T}`,         // battery → top junction
  `M ${NX} ${T} L ${R} ${T} L ${R} ${B} L ${NX} ${B}`, // lamp branch
  `M ${NX} ${B} L ${L} ${B}`,                     // bottom junction → battery
];

export default function CircuitSandboxLab() {
  const [voltage, setVoltage] = useState(12);
  const [internalR, setInternalR] = useState(0);
  const [topology, setTopology] = useState<CircuitTopology>('series');
  const [resistorOn, setResistorOn] = useState(false);
  const [resistorOhm, setResistorOhm] = useState(10);
  const [closed, setClosed] = useState(false);
  const [showFlow, setShowFlow] = useState(true);
  const [playing, setPlaying] = useState(true);
  const [meterOn, setMeterOn] = useState(true);
  const [graphOpen, setGraphOpen] = useState(false);
  const [mission, setMission] = useState(true);
  const [offset, setOffset] = useState(0);

  const extra = resistorOn ? resistorOhm : null;
  const s = useMemo(() => circuitSolve({emf: voltage, r: internalR, lampOhm: LAMP_OHM, extraOhm: extra, topology, closed}),
    [voltage, internalR, extra, topology, closed]);
  const I = s.I;
  const shown = (v: number, d = 2) => (Number.isFinite(v) ? faLtr(v, d) : '∞');
  const missionOk = mission && closed && topology === 'series' && Number.isFinite(I) && Math.abs(I - TARGET_I) <= 0.05 && internalR === 0;

  // electron flow speed ∝ current; hidden when open or paused
  useEffect(() => {
    if (!playing || !showFlow || !closed || !Number.isFinite(I)) return;
    let id = 0, last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      setOffset(o => (o - dt * Math.min(I, 8) * 38) % 1000);
      id = requestAnimationFrame(tick);
    };
    id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, [playing, showFlow, closed, I]);

  const glow = Math.min(1, (s.Ilamp * s.Ilamp * LAMP_OHM) / 60);
  const filament = `hsl(${40 - glow * 25} ${40 + glow * 55}% ${35 + glow * 40}%)`;
  const reset = () => { setVoltage(12); setInternalR(0); setTopology('series'); setResistorOn(false); setResistorOhm(10); setClosed(false); setPlaying(true); setOffset(0); };

  const lampY = (T + B) / 2;
  const resX0 = 340, resX1 = 420;
  const flowPaths = topology === 'series' ? [loopSeries] : parallelPaths;
  const energyJ = s.Pext * TRIAL_SECONDS;

  // V-I mini graph for the current external resistance
  const vMaxG = 24, iMaxG = 4.5;
  const gx = (i: number) => 44 + (i / iMaxG) * 170;
  const gy = (v: number) => 118 - (v / vMaxG) * 96;
  const rT = s.Req + internalR;
  const iEnd = Math.min(iMaxG, vMaxG / Math.max(rT, 0.01));
  const viPath = `M ${gx(0)} ${gy(voltage)} L ${gx(iEnd)} ${gy(Math.max(0, voltage - iEnd * internalR))}`;

  const formula = !closed
    ? `I = 0 (کلید باز)`
    : `I = ε ÷ (R + r) = ${faLtr(voltage, 1)} ÷ (${faLtr(s.Req, 1)} + ${faLtr(internalR, 1)}) = ${shown(I, 2)} A`;

  return (
    <section className="lab-module sbx">
      <div className="lab-topbar">
        <div className="seg-toggle compact" role="tablist" aria-label="حالت مدار">
          <button role="tab" aria-selected={mission} className={mission ? 'active' : ''} onClick={() => setMission(true)}>ماموریت</button>
          <button role="tab" aria-selected={!mission} className={!mission ? 'active' : ''} onClick={() => setMission(false)}>آزاد</button>
        </div>
      </div>
      {mission && <LabMission mission title="ماموریت">
        کلید را ببندید، مدار را متوالی نگه دارید و ولتاژ یا مقاومت را طوری تنظیم کنید که جریان مدار دقیقاً <span dir="ltr">{fa(TARGET_I, 1)} A</span> شود.
      </LabMission>}

      <div className="lab-panel sbx-panel">
        <div className="lab-stage-head">
          <div className="lab-stage-title">
            <span className="ep-pill">فیزیک · الکتریسیته و مدارها</span>
            <h3>مدار الکتریکی و قانون اهم</h3>
          </div>
          <div className="lab-stage-tools">
            <button className="btn btn-mini" onClick={() => setPlaying(p => !p)}>{playing ? <Pause size={13} /> : <Play size={13} />}{playing ? 'توقف' : 'پخش'}</button>
            <button className="btn btn-mini" onClick={reset}><RotateCcw size={13} />بازنشانی</button>
          </div>
        </div>

        <div className="sbx-grid">
          <div className="sbx-bench">
            <div className="sbx-stage">
              <svg viewBox={`0 0 ${W} ${H}`} className="sbx-svg" role="img" aria-label={`مدار ${topology === 'series' ? 'متوالی' : 'موازی'} با باتری، کلید، لامپ و مقاومت`} style={{touchAction: 'none'}}>
                <defs>
                  <radialGradient id="sbxGlow">
                    <stop offset="0" stopColor="#FDE68A" stopOpacity={0.95 * glow} />
                    <stop offset="1" stopColor="#FDE68A" stopOpacity="0" />
                  </radialGradient>
                </defs>

                {topology === 'series'
                  ? <path d={loopSeries} className={`sbx-wire${closed ? ' live' : ''}`} />
                  : <>
                      {parallelPaths.map((d, i) => <path key={i} d={d} className={`sbx-wire${closed ? ' live' : ''}`} />)}
                      <line x1={NX} y1={T} x2={NX} y2={B} className={`sbx-wire${closed && resistorOn ? ' live' : ''}`} strokeDasharray={resistorOn ? undefined : '4 6'} />
                    </>}
                {closed && showFlow && Number.isFinite(I) && flowPaths.map((d, i) => <path key={i} d={d} className="sbx-flow" strokeDashoffset={offset} />)}

                <g>
                  <rect x={L - 22} y={lampY - 34} width="44" height="68" rx="12" className="sbx-body" />
                  <line x1={L - 6} y1={lampY - 14} x2={L - 6} y2={lampY + 14} className="sbx-batt-long" />
                  <line x1={L + 6} y1={lampY - 6} x2={L + 6} y2={lampY + 6} className="sbx-batt-short" />
                  <text x={L} y={lampY + 52} textAnchor="middle" direction="ltr" className="sbx-label cir-tiny">{`${faLtr(voltage, 1)} V`}</text>
                  <text x={44} y={lampY + 4} textAnchor="middle" className={`${SUB} cir-tiny`}>باتری</text>
                </g>

                <g role="button" tabIndex={0} aria-pressed={closed} aria-label={closed ? 'باز کردن کلید' : 'بستن کلید'}
                  className="sbx-switch" onClick={() => setClosed(c => !c)}
                  onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setClosed(c => !c); } }}>
                  <rect x="186" y={T - 22} width="92" height="44" rx="12" className="sbx-hit" />
                  <circle cx="200" cy={T} r="6" className="sbx-pivot" />
                  <circle cx="264" cy={T} r="5" className="sbx-contact" />
                  <line x1="200" y1={T} x2={closed ? 262 : 232} y2={closed ? T : T - 34} className={`sbx-blade${closed ? ' on' : ''}`} />
                  <text x="232" y={T - 36} textAnchor="middle" className={`${SUB} cir-tiny`}>{closed ? 'کلید بسته' : 'کلید باز'}</text>
                </g>

                {topology === 'series' && (resistorOn
                  ? <g>
                      <rect x={resX0} y={T - 13} width={resX1 - resX0} height="26" rx="10" className="sbx-body" />
                      <text x={(resX0 + resX1) / 2} y={T - 22} textAnchor="middle" direction="ltr" className="sbx-label cir-tiny">{`${faLtr(resistorOhm, 0)} Ω`}</text>
                    </g>
                  : <text x={(resX0 + resX1) / 2} y={T - 14} textAnchor="middle" className={`${SUB} cir-tiny`}>سیم بدون مقاومت</text>)}

                {topology === 'parallel' && resistorOn && <g>
                  <rect x={NX - 13} y={lampY - 36} width="26" height="72" rx="10" className="sbx-body" />
                  <text x={NX + 34} y={lampY + 4} textAnchor="start" direction="ltr" className="sbx-label cir-tiny">{`${faLtr(resistorOhm, 0)} Ω`}</text>
                </g>}

                <g>
                  <circle cx={R} cy={lampY} r={26 + glow * 46} fill="url(#sbxGlow)" />
                  <circle cx={R} cy={lampY} r="24" className="sbx-bulb" style={{fill: closed && glow > 0.02 ? `color-mix(in srgb, #FDE68A ${Math.round(glow * 100)}%, var(--surface))` : 'var(--surface)'}} />
                  <path d={`M ${R - 10} ${lampY + 8} L ${R - 5} ${lampY - 6} L ${R} ${lampY + 6} L ${R + 5} ${lampY - 6} L ${R + 10} ${lampY + 8}`} fill="none" stroke={filament} strokeWidth="2.4" />
                  <text x={R + 60} y={lampY + 4} textAnchor="middle" className={`${SUB} cir-tiny`}>لامپ</text>
                  <text x={R + 60} y={lampY + 22} textAnchor="middle" direction="ltr" className="sbx-label cir-tiny">{`${faLtr(LAMP_OHM, 0)} Ω`}</text>
                </g>

                {!Number.isFinite(I) && closed && <text x={W / 2} y={34} textAnchor="middle" className="sbx-warn cir-tiny">اتصال کوتاه: فیوز قطع شد</text>}
                {Number.isFinite(I) && s.overload && closed && <text x={W / 2} y={34} textAnchor="middle" className="sbx-warn cir-tiny">اضافه‌بار: جریان از {faLtr(FUSE_A, 0)} A بیشتر است</text>}

                {meterOn && <g className="sbx-meter-group" transform="translate(468 300)">
                  <rect x="-2" y="-20" width="152" height="46" rx="12" className="sbx-meter" />
                  <text x="74" y="-2" textAnchor="middle" className="sbx-meter-tx cir-tiny" direction="ltr">{`I = ${shown(I, 2)} A`}</text>
                  <text x="74" y="18" textAnchor="middle" className="sbx-meter-tx cir-tiny" direction="ltr">{`V_T = ${shown(s.VT, 1)} V · R = ${shown(s.Req + internalR, 1)} Ω`}</text>
                </g>}
              </svg>
              <span className={`sbx-state${closed ? ' on' : ''}`}>{closed ? (s.overload || !Number.isFinite(I) ? 'فیوز: مدار خطرناک است' : 'مدار بسته است') : 'مدار باز است؛ جریان صفر است'}</span>
            </div>

            <div className="sbx-formula" dir="ltr" aria-live="polite">{formula}</div>

            <div className="sbx-readouts" aria-live="polite">
              <div className="sbx-read"><span>جریان کل I</span><b dir="ltr">{`${shown(I, 2)} A`}</b></div>
              <div className="sbx-read"><span>ولتاژ پایانه V_T</span><b dir="ltr">{`${shown(s.VT, 2)} V`}</b></div>
              <div className="sbx-read"><span>{topology === 'series' ? 'مقاومت کل' : 'مقاومت معادل'}</span><b dir="ltr">{`${shown(s.Req + internalR, 2)} Ω`}</b></div>
              <div className="sbx-read accent"><span>توان بیرونی P = VI</span><b dir="ltr">{`${shown(s.Pext, 2)} W`}</b></div>
              <div className="sbx-read"><span>توان داخلی I²r</span><b dir="ltr">{`${shown(s.Pint, 2)} W`}</b></div>
              <div className="sbx-read"><span>انرژی در {faLtr(TRIAL_SECONDS, 0)} s</span><b dir="ltr">{`${shown(energyJ, 0)} J`}</b></div>
              {topology === 'parallel' && <>
                <div className="sbx-read"><span>شاخهٔ لامپ</span><b dir="ltr">{`${shown(s.Ilamp, 2)} A`}</b></div>
                <div className="sbx-read"><span>شاخهٔ مقاومت</span><b dir="ltr">{`${shown(s.Iextra, 2)} A`}</b></div>
              </>}
            </div>
          </div>

          <aside className="sbx-tray" aria-label="قطعات آزمایش">
            <h4><Cable size={14} />قطعات آزمایش</h4>
            <div className="sbx-toggles" role="group" aria-label="نوع اتصال">
              <button type="button" className="sbx-toggle" aria-pressed={topology === 'series'} onClick={() => setTopology('series')}>مدار متوالی</button>
              <button type="button" className="sbx-toggle" aria-pressed={topology === 'parallel'} onClick={() => setTopology('parallel')}>مدار موازی</button>
            </div>
            <button type="button" className="sbx-part" onClick={() => setClosed(c => !c)} aria-pressed={closed}>
              <span className="sbx-part-ic"><ToggleRight size={16} /></span>
              <span>کلید چاقویی</span><b>{closed ? 'بسته' : 'باز'}</b>
            </button>
            <button type="button" className="sbx-part" aria-pressed={true}>
              <span className="sbx-part-ic"><Lightbulb size={16} /></span>
              <span>لامپ</span><b dir="ltr">{`${faLtr(LAMP_OHM, 0)} Ω`}</b>
            </button>
            <button type="button" className="sbx-part" onClick={() => setResistorOn(r => !r)} aria-pressed={resistorOn}>
              <span className="sbx-part-ic"><ToggleLeft size={16} /></span>
              <span>مقاومت دوم</span><b>{resistorOn ? 'وصل' : 'قطع'}</b>
            </button>
            <button type="button" className="sbx-part" onClick={() => setMeterOn(m => !m)} aria-pressed={meterOn}>
              <span className="sbx-part-ic"><Gauge size={16} /></span>
              <span>مولتی‌متر</span><b>{meterOn ? 'روشن' : 'خاموش'}</b>
            </button>
            <button type="button" className="sbx-part" aria-pressed={true}>
              <span className="sbx-part-ic"><Battery size={16} /></span>
              <span>باتری</span><b dir="ltr">{`${faLtr(voltage, 1)} V`}</b>
            </button>

            <div className="sbx-controls">
              <label className="sbx-slider">
                <span><Zap size={13} />ولتاژ باتری ε</span><b dir="ltr">{`${faLtr(voltage, 1)} V`}</b>
                <input className="rng" type="range" min={V_MIN} max={V_MAX} step={0.5} value={voltage} style={{'--p': `${((voltage - V_MIN) / (V_MAX - V_MIN)) * 100}%`} as React.CSSProperties} onChange={e => setVoltage(Number(e.target.value))} />
              </label>
              <label className="sbx-slider">
                <span><Battery size={13} />مقاومت داخلی r</span><b dir="ltr">{`${faLtr(internalR, 1)} Ω`}</b>
                <input className="rng" type="range" min={0} max={3} step={0.1} value={internalR} style={{'--p': `${(internalR / 3) * 100}%`} as React.CSSProperties} onChange={e => setInternalR(Number(e.target.value))} />
              </label>
              <label className={`sbx-slider${resistorOn ? '' : ' is-off'}`}>
                <span>مقاومت دوم R</span><b dir="ltr">{`${faLtr(resistorOhm, 0)} Ω`}</b>
                <input className="rng" type="range" min={1} max={30} step={1} value={resistorOhm} disabled={!resistorOn} style={{'--p': `${((resistorOhm - 1) / 29) * 100}%`} as React.CSSProperties} onChange={e => setResistorOhm(Number(e.target.value))} />
              </label>
              <div className="sbx-toggles">
                <button type="button" className="sbx-toggle" aria-pressed={showFlow} onClick={() => setShowFlow(v => !v)}>نمایش حرکت الکترون‌ها</button>
                <button type="button" className="sbx-toggle" aria-pressed={playing} onClick={() => setPlaying(p => !p)}><Flame size={12} /> {playing ? 'جریان زنده' : 'جریان ایستا'}</button>
              </div>
            </div>

            <TrialLog current={{'ε (V)': voltage, 'r (Ω)': internalR, 'R_eq (Ω)': Number(s.Req.toFixed(2)), 'I (A)': Number.isFinite(I) ? Number(I.toFixed(3)) : 'short', 'V_T (V)': Number(s.VT.toFixed(2)), 'P_ext (W)': Number(s.Pext.toFixed(2))}} />

            <div className={`sbx-vi${graphOpen ? ' open' : ''}`}>
              <button type="button" className="sbx-vi-head" aria-expanded={graphOpen} onClick={() => setGraphOpen(g => !g)}>
                نمودار ولتاژ - جریان V-I<ChevronDown size={14} />
              </button>
              {graphOpen && <svg viewBox="0 0 220 140" className="sbx-vi-svg" role="img" aria-label="نمودار V-I">
                <line x1="44" y1="118" x2="218" y2="118" className="sbx-axis" />
                <line x1="44" y1="22" x2="44" y2="118" className="sbx-axis" />
                <text x="216" y="134" textAnchor="end" className={SUB}>I (A)</text>
                <text x="40" y="18" textAnchor="end" className={SUB}>V</text>
                <path d={viPath} className="sbx-vi-line" />
                {closed && Number.isFinite(I) && <circle cx={gx(I)} cy={gy(s.VT)} r="4.5" className="sbx-vi-dot" />}
              </svg>}
            </div>
          </aside>
        </div>

        <MissionDone show={missionOk} title="ماموریت انجام شد!">
          جریان مدار <span dir="ltr">{`${faLtr(I, 2)} A`}</span> شد. طبق <span dir="ltr">I = V / R</span> با <span dir="ltr">{`V = ${faLtr(voltage, 1)} V`}</span> و <span dir="ltr">{`R = ${faLtr(s.Req, 0)} Ω`}</span> همین جریان به دست می‌آید.
        </MissionDone>
      </div>
    </section>
  );
}
