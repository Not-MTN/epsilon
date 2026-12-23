'use client';
import {useState} from 'react';
import {thalesRatios} from '@/lib/labModels';
import {LabFrame, Read, Slider} from './LabFrame';
import {faLtr} from './LabUI';

const W = 640, H = 380;
const A = [320, 56], B = [150, 320], C = [490, 320];
const AB = 6, AC = 5; // side lengths used for the ratios (arbitrary units)
const lerp = (p: number[], q: number[], k: number) => [p[0] + k * (q[0] - p[0]), p[1] + k * (q[1] - p[1])];
const pts = (xs: number[][]) => xs.map(p => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ');

export default function GeometryRatioLab({mode = 'thales'}: {mode?: 'thales' | 'similarity'}) {
  const [k, setK] = useState(0.5);
  const [mission, setMission] = useState(true);
  const isThales = mode === 'thales';

  // Thales
  const D = lerp(A, B, k), E = lerp(A, C, k);
  const th = thalesRatios(AB, AC, AB * k, AC * k);
  // similarity: base triangle anchored at its bottom-left corner
  const base = [[100, 320], [260, 320], [180, 160]];
  const scaled = base.map(([x, y]) => [360 + (x - 100) * k, 320 + (y - 320) * k]);
    const areaRatio = k * k;
  const perimRatio = k;

  const missionOk = mission && Math.abs(k - 0.5) < 0.01;

  return <LabFrame
    pill={isThales ? 'هندسه · قضیهٔ تالس' : 'هندسه · تشابه'}
    title={isThales ? 'کارگاه خط موازی و نسبت‌های برابر' : 'کارگاه مثلث‌های متشابه و ضریب تشابه'}
    mission={mission}
    onMission={setMission}
    missionText={isThales
      ? <>خط <span dir="ltr">DE</span> را موازی <span dir="ltr">BC</span> بکشید و آن را دقیقاً وسط ضلع‌های <span dir="ltr">AB</span> و <span dir="ltr">AC</span> قرار دهید؛ نسبت‌ها را مقایسه کنید.</>
      : <>مثلث دوم را با ضریب <span dir="ltr">{faLtr(0.5, 1)}</span> بسازید و ببینید نسبت مساحت‌ها چقدر می‌شود.</>}
    done={missionOk}
    doneBody={isThales
      ? <>با <span dir="ltr">AD/AB = AE/AC = {faLtr(0.5, 1)}</span>، خط موازی ضلع سوم، ضلع‌های دو مثلث را به نسبت برابر تقسیم می‌کند.</>
      : <>با ضریب <span dir="ltr">{faLtr(0.5, 1)}</span> نسبت محیط‌ها <span dir="ltr">{faLtr(0.5, 1)}</span> و نسبت مساحت‌ها <span dir="ltr">{faLtr(0.25, 2)}</span> است.</>}
    stage={<svg viewBox={`0 0 ${W} ${H}`} className="sbx-svg" role="img" aria-label={isThales ? 'مثلث با خط موازی قاعده' : 'دو مثلث متشابه'} style={{touchAction: 'none'}}>
      {isThales ? <>
        <polygon points={pts([A, B, C])} className="geo-tri" />
        <line x1={D[0]} y1={D[1]} x2={E[0]} y2={E[1]} className="geo-par" />
        <circle cx={D[0]} cy={D[1]} r="5" className="geo-pt" />
        <circle cx={E[0]} cy={E[1]} r="5" className="geo-pt" />
        <text x={D[0] - 10} y={D[1] - 8} textAnchor="end" className="xl-sub">D</text>
        <text x={E[0] + 10} y={E[1] - 8} textAnchor="start" className="xl-sub">E</text>
        <text x={A[0]} y={A[1] - 10} textAnchor="middle" className="xl-sub">A</text>
        <text x={B[0] - 10} y={B[1] + 18} textAnchor="middle" className="xl-sub">B</text>
        <text x={C[0] + 10} y={C[1] + 18} textAnchor="middle" className="xl-sub">C</text>
      </> : <>
        <polygon points={pts(base)} className="geo-tri" />
        <polygon points={pts(scaled)} className="geo-tri2" />
        <text x="180" y="350" textAnchor="middle" className="xl-sub">مثلث اصلی</text>
        <text x={360 + (180 - 100) * k} y="350" textAnchor="middle" className="xl-sub">مثلث تبدیل‌شده</text>
      </>}
    </svg>}
    readouts={isThales ? <>
      <Read label="AD ÷ AB" value={faLtr(th.ratioSide, 2)} accent />
      <Read label="AE ÷ AC" value={faLtr(th.ratioOther, 2)} />
      <Read label="برابری نسبت‌ها" value={th.equal ? 'برابر' : 'نابرابر'} />
    </> : <>
      <Read label="ضریب تشابه k" value={faLtr(k, 2)} accent />
      <Read label="نسبت محیط‌ها" value={faLtr(perimRatio, 2)} />
      <Read label="نسبت مساحت‌ها k²" value={faLtr(areaRatio, 3)} />
    </>}
    tray={<>
      <h4>{isThales ? 'موقعیت خط موازی' : 'ضریب تشابه'}</h4>
      <Slider label={isThales ? 'نسبت AD ÷ AB' : 'ضریب k'} value={k} min={isThales ? 0.1 : 0.5} max={isThales ? 0.9 : 1.5} step={0.05} shown={faLtr(k, 2)} onChange={setK} />
      <p className="xl-note">{isThales ? 'اگر خط موازی یک ضلع را نصف کند، ضلع دوم را هم نصف می‌کند.' : 'ضلع‌ها در k ضرب می‌شوند، مساحت در k² و محیط در k.'}</p>
    </>}
  />;
}
