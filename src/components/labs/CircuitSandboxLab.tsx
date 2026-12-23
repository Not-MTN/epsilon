'use client';
import {useEffect, useMemo, useState} from 'react';
import {Pause, Play, RotateCcw, LineChart, ChevronDown, Target, CircleCheck, Battery, Lightbulb, Zap, Gauge, ToggleLeft, ToggleRight, Cable} from 'lucide-react';
import {fa, faLtr, LabMission, MissionDone} from './LabUI';
import {solveCircuit} from '@/lib/labPhysics';

const LAMP_OHM = 6;
const V_MIN = 1.5, V_MAX = 24;
const TARGET_I = 2.4;
const W = 640, H = 360;
const L = 96, R = 544, T = 92, B = 268; // loop rectangle

export default function CircuitSandboxLab() {
  const [voltage, setVoltage] = useState(12);
  const [resistorOn, setResistorOn] = useState(false);
  const [resistorOhm, setResistorOhm] = useState(10);
  const [closed, setClosed] = useState(false);
  const [showFlow, setShowFlow] = useState(true);
  const [schematic, setSchematic] = useState(false);
  const [playing, setPlaying] = useState(true);
  const [meterOn, setMeterOn] = useState(true);
  const [graphOpen, setGraphOpen] = useState(false);
  const [mission, setMission] = useState(true);
  const [offset, setOffset] = useState(0);

  const extraR = resistorOn ? resistorOhm : 0;
  const s = useMemo(() => solveCircuit({voltage, resistorOhm: extraR, lampOhm: LAMP_OHM, switchClosed: closed}), [voltage, extraR, closed]);
  const missionOk = mission && closed && Math.abs(s.current - TARGET_I) <= 0.05;

  // electron flow: speed ∝ current; paused or hidden when the circuit is open
  useEffect(() => {
    if (!playing || !showFlow || !closed) return;
    let id = 0, last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      setOffset(o => (o - dt * s.current * 38) % 1000);
      id = requestAnimationFrame(tick);
    };
    id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, [playing, showFlow, closed, s.current]);

  const glow = Math.min(1, s.powerLamp / 60); // P = I²R, normalised to ~60 W
  const filament = `hsl(${40 - glow * 25} ${40 + glow * 55}% ${35 + glow * 40}%)`;
  const reset = () => { setVoltage(12); setResistorOn(false); setResistorOhm(10); setClosed(false); setPlaying(true); setOffset(0); };

  const loopPath = `M ${L} ${B} L ${L} ${T} L ${R} ${T} L ${R} ${B} L ${L} ${B}`;
  const lampY = (T + B) / 2;
  const resX0 = 340, resX1 = 420;

  // V-I mini graph
  const vMaxG = 24, iMaxG = 4.5;
  const gx = (i: number) => 44 + (i / iMaxG) * 170;
  const gy = (v: number) => 118 - (v / vMaxG) * 96;
  const opI = s.current, opV = voltage;
  const rT = LAMP_OHM + extraR;
  const iEnd = Math.min(iMaxG, vMaxG / rT);
  const viPath = `M ${gx(0)} ${gy(0)} L ${gx(iEnd)} ${gy(rT * iEnd)}`;

  return (
    <section className="lab-module sbx">
      <div className="lab-topbar">
        <div className="seg-toggle compact" role="tablist" aria-label="حالت مدار">
          <button role="tab" aria-selected={mission} className={mission ? 'active' : ''} onClick={() => setMission(true)}>ماموریت</button>
          <button role="tab" aria-selected={!mission} className={!mission ? 'active' : ''} onClick={() => setMission(false)}>آزاد</button>
        </div>
      </div>
      {mission && <LabMission mission title="ماموریت">
        کلید را ببندید و ولتاژ یا مقاومت را طوری تنظیم کنید که جریان مدار دقیقاً <span dir="ltr">{fa(TARGET_I, 1)} A</span> شود.
      </LabMission>}

      <div className="lab-panel sbx-panel">
        <div className="lab-stage-head">
          <div className="lab-stage-title">
            <span className="ep-pill">فیزیک · الکتریسیته و مدارها</span>
            <h3>مدار الکتریکی و قانون اهم</h3>
          </div>
          <div className="lab-stage-tools">
            <button className="btn btn-mini" onClick={() => setPlaying(p => !p)}>{playing ? <Pause size={13} /> : <Play size={13} />}{playing ? 'توقف' : 'پخش'}</button>
            <button className="btn btn-mini" onClick={reset}><RotateCcw size={13} />تنظیم مجدد</button>
          </div>
        </div>

        <div className="sbx-grid">
          <div className="sbx-bench">
            <div className="sbx-stage">
              <svg viewBox={`0 0 ${W} ${H}`} className={`sbx-svg${schematic ? ' is-schematic' : ''}`} role="img" aria-label="مدار الکتریکی با باتری، کلید، مقاومت، لامپ و مولتی‌متر">
                <defs>
                  <radialGradient id="sbxGlow">
                    <stop offset="0" stopColor="#FDE68A" stopOpacity={0.95 * glow} />
                    <stop offset="1" stopColor="#FDE68A" stopOpacity="0" />
                  </radialGradient>
                </defs>

                {/* wires */}
                <path d={loopPath} className={`sbx-wire${closed ? ' live' : ''}`} />
                {closed && showFlow && <path d={loopPath} className="sbx-flow" strokeDashoffset={offset} />}

                {/* battery on left edge */}
                <g>
                  <rect x={L - 22} y={lampY - 34} width="44" height="68" rx="12" className="sbx-body" />
                  <line x1={L - 6} y1={lampY - 14} x2={L - 6} y2={lampY + 14} className="sbx-batt-long" />
                  <line x1={L + 6} y1={lampY - 6} x2={L + 6} y2={lampY + 6} className="sbx-batt-short" />
                  <text x={L} y={lampY + 52} textAnchor="middle" direction="ltr" className="sbx-label">{`${faLtr(voltage, 1)} V`}</text>
                  <text x={44} y={lampY + 4} textAnchor="middle" className="sbx-sub">باتری</text>
                </g>

                {/* knife switch on top edge (click to toggle) */}
                <g role="button" tabIndex={0} aria-pressed={closed} aria-label={closed ? 'باز کردن کلید' : 'بستن کلید'}
                  className="sbx-switch" onClick={() => setClosed(c => !c)}
                  onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setClosed(c => !c); } }}>
                  <rect x="186" y={T - 22} width="92" height="44" rx="12" className="sbx-hit" />
                  <circle cx="200" cy={T} r="6" className="sbx-pivot" />
                  <circle cx="264" cy={T} r="5" className="sbx-contact" />
                  <line x1="200" y1={T} x2={closed ? 262 : 232} y2={closed ? T : T - 34} className={`sbx-blade${closed ? ' on' : ''}`} />
                  <text x="232" y={T - 36} textAnchor="middle" className="sbx-sub">{closed ? 'کلید بسته' : 'کلید باز'}</text>
                </g>

                {/* extra resistor (only when installed) */}
                {resistorOn
                  ? <g>
                      <rect x={resX0} y={T - 13} width={resX1 - resX0} height="26" rx="10" className="sbx-body" />
                      {[0, 1, 2, 3].map(i => <rect key={i} x={resX0 + 14 + i * 14} y={T - 13} width="6" height="26" className="sbx-band" style={{fill: ['#B45309', '#7C3AED', '#DC2626', '#D4AF37'][i]}} />)}
                      <text x={(resX0 + resX1) / 2} y={T - 22} textAnchor="middle" direction="ltr" className="sbx-label">{`${faLtr(resistorOhm, 0)} Ω`}</text>
                    </g>
                  : <text x={(resX0 + resX1) / 2} y={T - 14} textAnchor="middle" className="sbx-sub">سیم بدون مقاومت</text>}

                {/* lamp with glow tied to P = I²R */}
                <g>
                  <circle cx={R} cy={lampY} r={26 + glow * 46} fill="url(#sbxGlow)" />
                  <circle cx={R} cy={lampY} r="24" className="sbx-bulb" style={{fill: closed && glow > 0.02 ? `color-mix(in srgb, #FDE68A ${Math.round(glow * 100)}%, var(--surface))` : 'var(--surface)'}} />
                  <path d={`M ${R - 10} ${lampY + 8} L ${R - 5} ${lampY - 6} L ${R} ${lampY + 6} L ${R + 5} ${lampY - 6} L ${R + 10} ${lampY + 8}`} fill="none" stroke={filament} strokeWidth="2.4" />
                  <text x={R + 60} y={lampY + 4} textAnchor="middle" className="sbx-sub">لامپ</text>
                  <text x={R + 60} y={lampY + 22} textAnchor="middle" direction="ltr" className="sbx-label">{`${faLtr(LAMP_OHM, 0)} Ω`}</text>
                </g>

                {/* multimeter probe */}
                {meterOn && <g transform="translate(468 300)">
                  <rect x="-2" y="-20" width="152" height="46" rx="12" className="sbx-meter" />
                  <text x="74" y="-2" textAnchor="middle" className="sbx-meter-tx" direction="ltr">{`I = ${faLtr(s.current, 2)} A`}</text>
                  <text x="74" y="18" textAnchor="middle" className="sbx-meter-tx" direction="ltr">{`V = ${faLtr(voltage, 1)} V · R = ${faLtr(s.rTotal, 0)} Ω`}</text>
                </g>}
              </svg>
              <span className={`sbx-state${closed ? ' on' : ''}`}>{closed ? 'مدار بسته است' : 'مدار باز است؛ جریان صفر است'}</span>
            </div>

            {/* digital readouts */}
            <div className="sbx-readouts" aria-live="polite">
              <div className="sbx-read"><span>جریان I</span><b dir="ltr">{`${faLtr(s.current, 2)} A`}</b></div>
              <div className="sbx-read"><span>ولتاژ V</span><b dir="ltr">{`${faLtr(voltage, 1)} V`}</b></div>
              <div className="sbx-read"><span>مقاومت کل R</span><b dir="ltr">{`${faLtr(s.rTotal, 0)} Ω`}</b></div>
              <div className="sbx-read accent"><span>توان لامپ P</span><b dir="ltr">{`${faLtr(s.powerLamp, 1)} W`}</b></div>
            </div>
          </div>

          <aside className="sbx-tray" aria-label="قطعات آزمایش">
            <h4><Cable size={14} />قطعات آزمایش</h4>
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
              <span>مقاومت اضافی</span><b>{resistorOn ? 'وصل' : 'قطع'}</b>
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
                <span><Zap size={13} />ولتاژ باتری</span><b dir="ltr">{`${faLtr(voltage, 1)} V`}</b>
                <input className="rng" type="range" min={V_MIN} max={V_MAX} step={0.5} value={voltage} style={{'--p': `${((voltage - V_MIN) / (V_MAX - V_MIN)) * 100}%`} as React.CSSProperties} onChange={e => setVoltage(Number(e.target.value))} />
              </label>
              <label className={`sbx-slider${resistorOn ? '' : ' is-off'}`}>
                <span>مقاومت اضافی</span><b dir="ltr">{`${faLtr(resistorOhm, 0)} Ω`}</b>
                <input className="rng" type="range" min={1} max={30} step={1} value={resistorOhm} disabled={!resistorOn} style={{'--p': `${((resistorOhm - 1) / 29) * 100}%`} as React.CSSProperties} onChange={e => setResistorOhm(Number(e.target.value))} />
              </label>
              <div className="sbx-toggles">
                <button type="button" className="sbx-toggle" aria-pressed={showFlow} onClick={() => setShowFlow(v => !v)}>نمایش حرکت الکترون‌ها</button>
                <button type="button" className="sbx-toggle" aria-pressed={schematic} onClick={() => setSchematic(v => !v)}>{schematic ? 'نمای شماتیک' : 'نمای واقعی'}</button>
              </div>
            </div>

            <div className={`sbx-vi${graphOpen ? ' open' : ''}`}>
              <button type="button" className="sbx-vi-head" aria-expanded={graphOpen} onClick={() => setGraphOpen(g => !g)}>
                <LineChart size={14} />نمودار ولتاژ - جریان V-I<ChevronDown size={14} />
              </button>
              {graphOpen && <svg viewBox="0 0 220 140" className="sbx-vi-svg" role="img" aria-label="نمودار V-I">
                <line x1="44" y1="118" x2="218" y2="118" className="sbx-axis" />
                <line x1="44" y1="22" x2="44" y2="118" className="sbx-axis" />
                <text x="216" y="134" textAnchor="end" className="sbx-sub">I (A)</text>
                <text x="40" y="18" textAnchor="end" className="sbx-sub">V</text>
                <path d={viPath} className="sbx-vi-line" />
                {closed && <circle cx={gx(opI)} cy={gy(opV)} r="4.5" className="sbx-vi-dot" />}
                <text x="48" y="32" direction="ltr" className="sbx-sub">{`R = ${faLtr(LAMP_OHM + extraR, 0)} Ω`}</text>
              </svg>}
            </div>
          </aside>
        </div>

        <MissionDone show={missionOk} title="ماموریت انجام شد!">
          جریان مدار <span dir="ltr">{`${faLtr(s.current, 2)} A`}</span> شد. طبق <span dir="ltr">I = V / R</span> با <span dir="ltr">{`V = ${faLtr(voltage, 1)} V`}</span> و <span dir="ltr">{`R = ${faLtr(s.rTotal, 0)} Ω`}</span> همین جریان به دست می‌آید.
        </MissionDone>
      </div>
    </section>
  );
}

