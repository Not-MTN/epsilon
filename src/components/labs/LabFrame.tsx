'use client';
import {useState} from 'react';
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

export type TrialValues = Record<string, number | string>;

/**
 * Collapsible "ثبت آزمایش" log: snapshot the live parameters and outputs, compare up to six trials side by side,
 * clear them, or export CSV (generated in the browser; raw Latin numbers so spreadsheets read them).
 */
export function TrialLog({current, max = 6}: {current: TrialValues; max?: number}) {
  const [open, setOpen] = useState(false);
  const [rows, setRows] = useState<TrialValues[]>([]);
  const columns = Object.keys(current);
  const shown = (v: number | string) => (typeof v === 'number' ? (Number.isFinite(v) ? faLtr(v, 2) : '∞') : v);

  const record = () => setRows(r => [...r, {...current}].slice(-max));
  const clear = () => setRows([]);
  const exportCsv = () => {
    const head = columns.join(',');
    const body = rows.map(r => columns.map(c => String(r[c])).join(','));
    const blob = new Blob([[head, ...body].join('\n')], {type: 'text/csv;charset=utf-8'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'epsilon-trials.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  return <div className={`trial-log${open ? ' open' : ''}`}>
    <button type="button" className="trial-head" aria-expanded={open} onClick={() => setOpen(o => !o)}>
      جدول ثبت آزمایش‌ها <span dir="ltr">({faLtr(rows.length, 0)}/{faLtr(max, 0)})</span>
    </button>
    {open && <div className="trial-body">
      <div className="trial-actions">
        <button type="button" className="sbx-toggle" onClick={record} disabled={rows.length >= max}>ثبت آزمایش</button>
        <button type="button" className="sbx-toggle" onClick={clear} disabled={!rows.length}>پاک‌سازی</button>
        <button type="button" className="sbx-toggle" onClick={exportCsv} disabled={!rows.length}>خروجی CSV</button>
      </div>
      {rows.length === 0
        ? <p className="xl-note">پارامترها را تنظیم کنید و «ثبت آزمایش» را بزنید تا نتیجه‌ها کنار هم قرار بگیرند.</p>
        : <div className="trial-scroll"><table className="trial-table">
            <thead><tr><th>#</th>{columns.map(c => <th key={c}>{c}</th>)}</tr></thead>
            <tbody>{rows.map((r, i) => <tr key={i}><td>{faLtr(i + 1, 0)}</td>{columns.map(c => <td key={c} dir="ltr">{shown(r[c])}</td>)}</tr>)}</tbody>
          </table></div>}
    </div>}
  </div>;
}
