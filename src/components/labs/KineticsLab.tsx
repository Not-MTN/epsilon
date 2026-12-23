'use client';
import {useEffect, useMemo, useState} from 'react';
import {Pause, Play, RotateCcw} from 'lucide-react';
import {EA_BASE, EA_CATALYST, arrheniusRate, halfLife, reactantFraction, timeToProductFraction} from '@/lib/labModels';
import {LabFrame, Read, Slider, Toggle} from './LabFrame';
import {fa, faLtr} from './LabUI';

const W = 640, H = 400;
const N_PARTICLES = 14;
const TMAX = 10; // s, for the concentration–time plot

export default function KineticsLab() {
  const [T, setT] = useState(300);
  const [conc, setConc] = useState(1.0); // mol/L of A (B in excess)
  const [catalyst, setCatalyst] = useState(false);
  const [playing, setPlaying] = useState(true);
  const [time, setTime] = useState(0);
  const [mission, setMission] = useState(true);

  const Ea = catalyst ? EA_CATALYST : EA_BASE;
  const k = arrheniusRate(T, Ea) * conc;           // pseudo-first-order rate constant, s⁻¹
  const t50 = timeToProductFraction(k, 0.5);
  const missionOk = mission && t50 < 4;

  useEffect(() => {
    if (!playing) return;
    let id = 0, last = performance.now();
    const f = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      setTime(prev => (prev >= TMAX ? 0 : prev + dt));
      id = requestAnimationFrame(f);
    };
    id = requestAnimationFrame(f);
    return () => cancelAnimationFrame(id);
  }, [playing]);

  const frac = reactantFraction(k, time);
  const product = 1 - frac;

  // curves
  const cx = (tt: number) => 58 + (tt / TMAX) * 220;
  const cy = (c: number) => 232 - (c / 1.0) * 150;
  const reactantPath = useMemo(() => {
    const pts: string[] = [];
    for (let i = 0; i <= 60; i++) {
      const tt = (i / 60) * TMAX;
      pts.push(`${i ? 'L' : 'M'}${cx(tt).toFixed(1)} ${cy(reactantFraction(k, tt)).toFixed(1)}`);
    }
    return pts.join(' ');
  }, [k]);
  const productPath = useMemo(() => {
    const pts: string[] = [];
    for (let i = 0; i <= 60; i++) {
      const tt = (i / 60) * TMAX;
      pts.push(`${i ? 'L' : 'M'}${cx(tt).toFixed(1)} ${cy(1 - reactantFraction(k, tt)).toFixed(1)}`);
    }
    return pts.join(' ');
  }, [k]);

  // energy profile: reactants → barrier → products (exothermic)
  const barrierPx = (e: number) => (e - 40) * 2.2 + 60;
  const profile = (barrier: number) => {
    const pts: string[] = [];
    for (let i = 0; i <= 60; i++) {
      const s = i / 60;
      const y = 120 + 40 * s - barrier * 4 * s * (1 - s);
      pts.push(`${i ? 'L' : 'M'}${(380 + s * 200).toFixed(1)} ${y.toFixed(1)}`);
    }
    return pts.join(' ');
  };

  // particles: count reacted by 1 − e^{−kt}; positions drift deterministically
  const reactedCount = Math.round(N_PARTICLES * product);
  const particles = Array.from({length: N_PARTICLES}, (_, i) => {
    const seed = (i * 73) % 101 / 101;
    const phase = time * (0.6 + k * 1.4) + seed * 9;
    return {
      x: 40 + ((Math.sin(phase * 1.3 + i) + 1) / 2) * 260,
      y: 60 + ((Math.cos(phase * 0.9 + i * 2) + 1) / 2) * 150,
      done: i < reactedCount,
    };
  });

  return <LabFrame
    pill="شیمی · گازها و سینتیک شیمیایی"
    title="آزمایشگاه سینتیک شیمیایی و نظریهٔ برخورد"
    mission={mission}
    onMission={setMission}
    missionText={<>با افزودن کاتالیزگر و تنظیم دما، زمان رسیدن به ۵۰٪ محصول را به زیر <span dir="ltr">{fa(4, 0)} s</span> برسانید.</>}
    done={missionOk}
    doneBody={<>با کاتالیزگر و دمای <span dir="ltr">{`${faLtr(T, 0)} K`}</span> نیمی از واکنش‌دهنده‌ها در <span dir="ltr">{`${faLtr(t50, 2)} s`}</span> به محصول تبدیل شد.</>}
    tools={<>
      <button className="btn btn-mini" onClick={() => setPlaying(p => !p)}>{playing ? <Pause size={13} /> : <Play size={13} />}{playing ? 'توقف' : 'پخش'}</button>
      <button className="btn btn-mini" onClick={() => setTime(0)}><RotateCcw size={13} />بازنشانی</button>
    </>}
    stage={<svg viewBox={`0 0 ${W} ${H}`} className="sbx-svg" role="img" aria-label="ظرف واکنش، نمودار انرژی و نمودار غلظت بر حسب زمان">
      {/* reaction vessel */}
      <rect x="30" y="40" width="290" height="200" rx="16" className="xl-vessel" />
      {particles.map((p, i) => (
        <circle key={i} cx={p.x} cy={p.y} r="8" className={p.done ? 'xl-prod' : i % 2 ? 'xl-amber' : 'xl-blue'} />
      ))}
      <text x="175" y="262" textAnchor="middle" className="xl-sub">A + B → AB</text>

      {/* energy profile */}
      <text x="480" y="40" textAnchor="middle" className="xl-sub">نمودار انرژی واکنش</text>
      <line x1="370" y1="232" x2="600" y2="232" className="xl-axis" />
      <line x1="370" y1="232" x2="370" y2="90" className="xl-axis" />
      <text x="596" y="250" textAnchor="end" className="xl-sub">مسیر واکنش</text>
      <path d={profile(barrierPx(EA_BASE))} className="xl-curve-muted" fill="none" strokeDasharray="5 4" />
      <path d={profile(barrierPx(Ea))} className={catalyst ? 'xl-curve-cat' : 'xl-curve-energy'} fill="none" />
      <text x="480" y="78" textAnchor="middle" direction="ltr" className="xl-sub">{`Eₐ = ${faLtr(Ea, 0)} kJ/mol`}</text>
      {catalyst && <text x="480" y="96" textAnchor="middle" className="xl-tx-good">کاتالیزگر: سد انرژی پایین‌تر</text>}

      {/* concentration–time */}
      <line x1="58" y1="232" x2="290" y2="232" className="xl-axis" />
      <line x1="58" y1="232" x2="58" y2="82" className="xl-axis" />
      <path d={reactantPath} className="xl-curve-blue" fill="none" />
      <path d={productPath} className="xl-curve-good" fill="none" />
      <line x1={cx(time)} y1="82" x2={cx(time)} y2="232" className="xl-cursor" />
      <text x="174" y="256" textAnchor="middle" className="xl-sub">زمان (ثانیه)</text>
      <text x="62" y="78" textAnchor="start" className="xl-sub">غلظت</text>
      <text x="200" y="98" textAnchor="middle" className="xl-tx-good">محصول AB</text>
      <text x="200" y="120" textAnchor="middle" className="xl-tx-blue">واکنش‌دهنده A</text>
      <text x="300" y="316" textAnchor="middle" direction="ltr" className="xl-sub">{`k = ${faLtr(k, 3)} s⁻¹ · t½ = ${faLtr(halfLife(k), 2)} s`}</text>
    </svg>}
    readouts={<>
      <Read label="ثابت سرعت k" value={`${faLtr(k, 3)} s⁻¹`} accent />
      <Read label="زمان ۵۰٪ محصول" value={`${faLtr(t50, 2)} s`} />
      <Read label="محصول" value={`${faLtr(product * 100, 0)} %`} />
      <Read label="زمان t" value={`${faLtr(time, 2)} s`} />
    </>}
    tray={<>
      <h4>شرایط واکنش</h4>
      <Slider label="دما T" value={T} min={260} max={400} step={5} shown={`${faLtr(T, 0)} K`} onChange={setT} />
      <Slider label="غلظت A" value={conc} min={0.2} max={2} step={0.1} shown={`${faLtr(conc, 1)} mol/L`} onChange={setConc} />
      <div className="sbx-toggles">
        <Toggle label={catalyst ? 'کاتالیزگر: افزوده شد' : 'افزودن کاتالیزگر'} on={catalyst} onToggle={() => setCatalyst(c => !c)} />
      </div>
      <p className="xl-note">معادلهٔ آرنیوس: <span dir="ltr">k = A·e^(−Eₐ/RT)</span>؛ افزایش دما یا کاهش Eₐ، سرعت را بالا می‌برد.</p>
    </>}
  />;
}
