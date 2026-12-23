'use client';
import type {CSSProperties, ReactNode} from 'react';
import {LabMission, MissionDone, fa, faLtr} from './LabUI';

/** Shared chrome for every virtual lab: mission toggle, stage head, bench, tray and readouts. */
export function LabFrame(p: {
  pill: string;
  title: string;
  mission: boolean;
  onMission: (v: boolean) => void;
  missionText?: ReactNode;
  done?: boolean;
  doneTitle?: string;
  doneBody?: ReactNode;
  tools?: ReactNode;
  stage: ReactNode;
  readouts?: ReactNode;
  tray?: ReactNode;
  tabs?: ReactNode;
}) {
  return <section className="lab-module sbx xl">
    <div className="lab-topbar">
      <div className="seg-toggle compact" role="tablist" aria-label="حالت آزمایشگاه">
        <button role="tab" aria-selected={p.mission} className={p.mission ? 'active' : ''} onClick={() => p.onMission(true)}>ماموریت</button>
        <button role="tab" aria-selected={!p.mission} className={!p.mission ? 'active' : ''} onClick={() => p.onMission(false)}>آزاد</button>
      </div>
    </div>
    {p.mission && p.missionText && <LabMission mission title="ماموریت">{p.missionText}</LabMission>}
    <div className="lab-panel sbx-panel">
      <div className="lab-stage-head">
        <div className="lab-stage-title">
          <span className="ep-pill">{p.pill}</span>
          <h3>{p.title}</h3>
        </div>
        <div className="lab-stage-tools">{p.tools}</div>
      </div>
      {p.tabs && <div className="xl-tabs">{p.tabs}</div>}
      <div className={p.tray ? 'sbx-grid' : undefined}>
        <div className="sbx-bench">
          <div className="sbx-stage">{p.stage}</div>
          {p.readouts && <div className="sbx-readouts" aria-live="polite">{p.readouts}</div>}
        </div>
        {p.tray && <aside className="sbx-tray">{p.tray}</aside>}
      </div>
      <MissionDone show={!!p.done && p.mission} title={p.doneTitle || 'ماموریت انجام شد!'}>{p.doneBody}</MissionDone>
    </div>
  </section>;
}

/** One digital readout tile. `value` is rendered LTR-isolated so units and minus signs stay in order. */
export function Read({label, value, accent = false}: {label: string; value: string; accent?: boolean}) {
  return <div className={`sbx-read${accent ? ' accent' : ''}`}>
    <span>{label}</span>
    <b dir="ltr">{value}</b>
  </div>;
}

/** Labelled range slider with a Persian, LTR-isolated value readout. */
export function Slider({label, value, min, max, step, shown, onChange, disabled = false}: {
  label: string; value: number; min: number; max: number; step: number; shown: string; onChange: (v: number) => void; disabled?: boolean;
}) {
  const pct = max > min ? ((value - min) / (max - min)) * 100 : 0;
  return <label className={`sbx-slider${disabled ? ' is-off' : ''}`}>
    <span>{label}</span>
    <b dir="ltr">{shown}</b>
    <input className="rng" type="range" min={min} max={max} step={step} value={value} disabled={disabled}
      style={{'--p': `${Math.max(0, Math.min(100, pct))}%`} as CSSProperties}
      onChange={e => onChange(Number(e.target.value))} />
  </label>;
}

export function Toggle({label, on, onToggle}: {label: string; on: boolean; onToggle: () => void}) {
  return <button type="button" className="sbx-toggle" aria-pressed={on} onClick={onToggle}>{label}</button>;
}

/** Persian digits with an explicit Unicode minus; always wrapped LTR by the caller. */
export const n2 = (v: number, d = 2) => fa(v, d);
export const ltrNum = (v: number, d = 2) => faLtr(v, d);
export {fa, faLtr};
