'use client';
import {useState} from 'react';
import {ellipseFoci, ellipsePoint, focalSum, parabolaFocusDistance, parabolaPoint} from '@/lib/labModels';
import {LabFrame, Read, Slider} from './LabFrame';
import {fa, faLtr} from './LabUI';

const W = 640, H = 400, S = 60, CX = 320, CY = 200;
const px = (x: number) => CX + x * S;
const py = (y: number) => CY - y * S;
type Kind = 'ellipse' | 'circle' | 'parabola';

export default function ConicGeometryLab() {
  const [kind, setKind] = useState<Kind>('ellipse');
  const [a, setA] = useState(3);
  const [b, setB] = useState(2);
  const [p, setP] = useState(1);
  const [tt, setT] = useState(0.8);
  const [mission, setMission] = useState(true);

  const isCircle = kind === 'circle';
  const par = {a: kind === 'circle' ? a : a, b: isCircle ? a : Math.min(b, a)};
  const {c, f1, f2, e} = ellipseFoci(par);
  const pt = kind === 'parabola' ? parabolaPoint(p, tt * 2) : ellipsePoint(par, tt * 2 * Math.PI);
  const sum = kind === 'parabola' ? NaN : focalSum(par, pt);
  const pd = kind === 'parabola' ? parabolaFocusDistance(p, pt) : null;
  const missionOk = mission && kind === 'ellipse' && a === 3 && b === 2;

  const path = (fn: (t: number) => [number, number], t0: number, t1: number) => {
    let d = '';
    for (let i = 0; i <= 200; i++) {
      const [x, y] = fn(t0 + ((t1 - t0) * i) / 200);
      d += `${i ? 'L' : 'M'}${px(x).toFixed(1)} ${py(y).toFixed(1)} `;
    }
    return d;
  };

  return <LabFrame
    pill="هندسه تحلیلی · مقطع‌ها"
    title="کارگاه بیضی، دایره و سهمی"
    mission={mission}
    onMission={setMission}
    missionText={<>یک بیضی با <span dir="ltr">a = {fa(3)}</span> و <span dir="ltr">b = {fa(2)}</span> بسازید. کانون‌ها را پیدا کنید و نشان دهید مجموع فاصله‌های هر نقطه تا دو کانون ثابت است.</>}
    done={missionOk}
    doneBody={<>برای بیضی <span dir="ltr">a = ۳، b = ۲</span> داریم <span dir="ltr">c = √۵</span> و خروج از مرکز <span dir="ltr">e = c/a ≈ {faLtr(0.745, 3)}</span>. مجموع فاصله‌ها برابر <span dir="ltr">2a = {fa(6)}</span> است.</>}
    tabs={<div className="xl-tab-row" role="tablist" aria-label="نوع مقطع">
      {(['ellipse', 'circle', 'parabola'] as Kind[]).map(k => <button key={k} role="tab" type="button" aria-selected={kind === k} className={kind === k ? 'active' : ''} onClick={() => setKind(k)}>{k === 'ellipse' ? 'بیضی' : k === 'circle' ? 'دایره' : 'سهمی'}</button>)}
    </div>}
    stage={<svg viewBox={`0 0 ${W} ${H}`} className="sbx-svg" role="img" aria-label="مقطع مخروطی روی صفحهٔ مختصات">
      {[-5, -4, -3, -2, -1, 1, 2, 3, 4, 5].map(v => <line key={`x${v}`} x1={px(v)} y1="0" x2={px(v)} y2={H} className="xl-grid" />)}
      {[-3, -2, -1, 1, 2, 3].map(v => <line key={`y${v}`} x1="0" y1={py(v)} x2={W} y2={py(v)} className="xl-grid" />)}
      <line x1="0" y1={CY} x2={W} y2={CY} className="xl-axis" />
      <line x1={CX} y1="0" x2={CX} y2={H} className="xl-axis" />
      {kind === 'parabola' ? <>
        <path d={path(t => parabolaPoint(p, t), -3, 3)} className="xl-curve" fill="none" />
        <line x1={px(-p)} y1="0" x2={px(-p)} y2={H} className="xl-directrix" />
        <circle cx={px(p)} cy={CY} r="5" className="xl-focus" />
        <line x1={px(pt[0])} y1={py(pt[1])} x2={px(p)} y2={CY} className="xl-drop" />
        <circle cx={px(pt[0])} cy={py(pt[1])} r="6" className="xl-point" />
        <text x={px(p) + 8} y={CY - 8} textAnchor="start" direction="ltr" className="xl-sub">F</text>
      </> : <>
        <path d={path(t => ellipsePoint(par, t), 0, 2 * Math.PI)} className="xl-curve" fill="none" />
        {!isCircle && <>
          <circle cx={px(f1[0])} cy={CY} r="5" className="xl-focus" />
          <circle cx={px(f2[0])} cy={CY} r="5" className="xl-focus" />
          <line x1={px(pt[0])} y1={py(pt[1])} x2={px(f1[0])} y2={CY} className="xl-drop" />
          <line x1={px(pt[0])} y1={py(pt[1])} x2={px(f2[0])} y2={CY} className="xl-drop" />
        </>}
        {isCircle && <circle cx={CX} cy={CY} r="3" className="xl-focus" />}
        <circle cx={px(pt[0])} cy={py(pt[1])} r="6" className="xl-point" />
      </>}
    </svg>}
    readouts={kind === 'parabola' && pd ? <>
      <Read label="فاصله تا کانون" value={faLtr(pd.toFocus, 2)} accent />
      <Read label="فاصله تا خط هادی" value={faLtr(pd.toDirectrix, 2)} />
      <Read label="برابری" value={Math.abs(pd.toFocus - pd.toDirectrix) < 1e-6 ? 'برابر' : 'نابرابر'} />
      <Read label="خروج از مرکز" value="e = ۱" />
    </> : <>
      <Read label="مجموع فاصله‌ها" value={faLtr(sum, 2)} accent />
      <Read label="خروج از مرکز e" value={faLtr(isCircle ? 0 : e, 3)} />
      <Read label="کانون" value={isCircle ? 'یک نقطه (مرکز)' : `±${faLtr(c, 3)}`} />
      <Read label="2a" value={faLtr(2 * par.a, 2)} />
    </>}
    tray={kind === 'parabola' ? <>
      <h4>سهمی y² = 4px</h4>
      <Slider label="پارامتر p" value={p} min={0.5} max={2} step={0.5} shown={faLtr(p, 1)} onChange={setP} />
      <Slider label="موقعیت نقطه روی سهمی" value={tt} min={-1.5} max={1.5} step={0.05} shown={faLtr(tt, 2)} onChange={setT} />
    </> : <>
      <h4>{isCircle ? 'دایره x² + y² = r²' : 'بیضی x²/a² + y²/b² = ۱'}</h4>
      <Slider label="a (شعاع بزرگ)" value={a} min={1} max={4} step={0.5} shown={faLtr(a, 1)} onChange={v => {setA(v); if (b > v) setB(v);}} />
      {!isCircle && <Slider label="b (شعاع کوچک)" value={b} min={0.5} max={a} step={0.5} shown={faLtr(b, 1)} onChange={setB} />}
      <Slider label="موقعیت نقطه" value={tt} min={0} max={1} step={0.02} shown={faLtr(tt, 2)} onChange={setT} />
    </>}
  />;
}
