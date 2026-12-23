'use client';
import {useMemo, useState} from 'react';
import {THRESHOLD_MV, PEAK_MV, REST_MV, actionPotentialTrace, apPeak, spikeTriggered} from '@/lib/labModels';
import {LabFrame, Read, Slider} from './LabFrame';
import {faLtr} from './LabUI';

const W = 640, H = 380, TMAX = 6;
const X0 = 60, X1 = W - 30, Y0 = 30, Y1 = H - 50; // plot box
const VMIN = -90, VMAX = 40;
const tx = (t: number) => X0 + (t / TMAX) * (X1 - X0);
const vy = (v: number) => Y0 + ((VMAX - v) / (VMAX - VMIN)) * (Y1 - Y0);
const mv = (v: number) => `${v < 0 ? '\u2212' : '+'}${faLtr(Math.abs(v), 0)}`;

export default function BiologyNeuronLab() {
  const [stim, setStim] = useState(-60);
  const [mission, setMission] = useState(true);
  const trace = useMemo(() => actionPotentialTrace(stim), [stim]);
  const spike = spikeTriggered(stim);
  const peak = apPeak(trace);
  const d = trace.map((p, i) => `${i ? 'L' : 'M'}${tx(p.t).toFixed(1)} ${vy(p.v).toFixed(1)}`).join(' ');
  const missionOk = mission && spike && stim >= -55 && stim <= -50;

  return <LabFrame
    pill="زیست‌شناسی · پیام عصبی"
    title="کارگاه پتانسیل عمل نورون"
    mission={mission}
    onMission={setMission}
    missionText={<>غشای نورون در حالت آرام <span dir="ltr">−۷۰ mV</span> است. محرک را آن‌قدر بالا ببرید که آستانهٔ <span dir="ltr">−۵۵ mV</span> رد شود، و قانون همه‌یا‌هیچ را مشاهده کنید.</>}
    done={missionOk}
    doneBody={<>با رسیدن به آستانه، پتانسیل تا حدود <span dir="ltr">{mv(PEAK_MV)} mV</span> بالا رفت. از این به بعد، شدت محرک بیشتر هم اندازهٔ پیک را تغییر نمی‌دهد.</>}
    stage={<svg viewBox={`0 0 ${W} ${H}`} className="sbx-svg" role="img" aria-label="نمودار پتانسیل غشا بر حسب زمان">
      {[-90, -70, -55, -30, 0, 30].map(v => <g key={v}>
        <line x1={X0} y1={vy(v)} x2={X1} y2={vy(v)} className={v === THRESHOLD_MV ? 'nrn-thresh' : 'xl-grid'} />
        <text x={X0 - 8} y={vy(v) + 4} textAnchor="end" direction="ltr" className="xl-tick">{v < 0 ? `\u200E${mv(v)}` : faLtr(v, 0)}</text>
      </g>)}
      {[0, 1, 2, 3, 4, 5, 6].map(t => <text key={t} x={tx(t)} y={Y1 + 18} textAnchor="middle" direction="ltr" className="xl-tick">{faLtr(t, 0)}</text>)}
      <line x1={X0} y1={Y1} x2={X1} y2={Y1} className="xl-axis" />
      <line x1={X0} y1={Y0} x2={X0} y2={Y1} className="xl-axis" />
      <text x={X1} y={Y1 + 36} textAnchor="end" className="xl-sub">زمان (میلی‌ثانیه)</text>
      <text x={X0} y={Y0 - 12} textAnchor="start" className="xl-sub">ولتاژ غشا (میلی‌ولت)</text>
      <text x={X1 - 4} y={vy(THRESHOLD_MV) - 6} textAnchor="end" className="nrn-thresh-lbl">آستانه −۵۵</text>
      <line x1={tx(1)} y1={vy(stim)} x2={tx(1)} y2={vy(REST_MV)} className="nrn-stim" />
      <path d={d} className={spike ? 'nrn-curve spike' : 'nrn-curve'} fill="none" />
      <text x={tx(1) + 6} y={vy(stim) - 6} textAnchor="start" direction="ltr" className="xl-sub">{`محرک ${mv(stim)}`}</text>
    </svg>}
    readouts={<>
      <Read label="پتانسیل آرام" value={`${mv(REST_MV)} mV`} />
      <Read label="آستانه" value={`${mv(THRESHOLD_MV)} mV`} />
      <Read label="پیک پتانسیل" value={spike ? `${mv(Math.round(peak))} mV` : 'بدون پیک'} accent />
      <Read label="وضعیت" value={spike ? 'پیام عصبی ارسال شد' : 'زیر آستانه: پیام نیست'} />
    </>}
    tray={<>
      <h4>شدت محرک</h4>
      <Slider label="پتانسیل محرک" value={stim} min={-70} max={-40} step={1} shown={`${mv(stim)} mV`} onChange={setStim} />
      <div className="nrn-rule" role="note">
        <b>قانون همه‌یا‌هیچ:</b>
        <span>اگر محرک به آستانه برسد، پیک همیشه یکسان است. اگر نرسد، پیامی ساخته نمی‌شود.</span>
      </div>
      <p className="xl-note">مراحل: دپلاریزاسیون، رپلاریزاسیون و هایپرپلاریزاسیون.</p>
    </>}
  />;
}
