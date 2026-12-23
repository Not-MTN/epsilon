'use client';
import {useState} from 'react';
import {ellipseFoci, ellipsePoint, focalSum, focalDifference, hyperbolaFoci, hyperbolaPoint, parabolaFocusDistance, parabolaPoint} from '@/lib/labModels';
import {LabFrame, Read, Slider} from './LabFrame';
import {faLtr} from './LabUI';

const W = 640, H = 400, S = 60, CX = 320, CY = 200;
const px = (x: number) => CX + x * S;
const py = (y: number) => CY - y * S;
type Kind = 'ellipse' | 'circle' | 'parabola' | 'hyperbola';

const KIND_LABEL: Record<Kind, string> = {ellipse: 'بیضی', circle: 'دایره', parabola: 'سهمی', hyperbola: 'هذلولی'};

function curve(fn: (t: number) => [number, number], t0: number, t1: number, steps = 220): string {
  let d = '', pen = false;
  for (let i = 0; i <= steps; i++) {
    const [x, y] = fn(t0 + ((t1 - t0) * i) / steps);
    if (!Number.isFinite(x) || !Number.isFinite(y) || Math.abs(x) > 6 || Math.abs(y) > 4) { pen = false; continue; }
    d += `${pen ? 'L' : 'M'}${px(x).toFixed(1)} ${py(y).toFixed(1)} `;
    pen = true;
  }
  return d;
}

export default function ConicGeometryLab() {
  const [kind, setKind] = useState<Kind>('ellipse');
  const [a, setA] = useState(3);
  const [b, setB] = useState(2);
  const [p, setP] = useState(1);
  const [tt, setT] = useState(0.8);
  const [mission, setMission] = useState(true);

  const isCircle = kind === 'circle';
  const par = {a, b: isCircle ? a : Math.min(b, a)};
  const {c, f1, f2, e} = ellipseFoci(par);
  const hyp = {a, b};
  const hf = hyperbolaFoci(hyp);
  const pt = kind === 'parabola'
    ? parabolaPoint(p, tt * 2)
    : kind === 'hyperbola' ? hyperbolaPoint(hyp, tt * 1.2) : ellipsePoint(par, tt * 2 * Math.PI);
  const sum = focalSum(par, pt);
  const pd = kind === 'parabola' ? parabolaFocusDistance(p, pt) : null;
  const diff = kind === 'hyperbola' ? focalDifference(hyp, pt) : 0;
  const missionOk = mission && kind === 'ellipse' && a === 3 && b === 2;
  const missionHyp = mission && kind === 'hyperbola' && a === 3 && b === 4;

  const eqCard = kind === 'parabola' ? `y² = ${faLtr(4 * p, 1)} x`
    : kind === 'hyperbola' ? `x²/${faLtr(a * a, 1)} − y²/${faLtr(b * b, 1)} = ۱`
      : isCircle ? `x² + y² = ${faLtr(a * a, 1)}`
        : `x²/${faLtr(a * a, 1)} + y²/${faLtr(par.b * par.b, 1)} = ۱`;

  return <LabFrame
    pill="هندسه تحلیلی · مقطع‌ها"
    title="کارگاه بیضی، دایره، سهمی و هذلولی"
    mission={mission}
    onMission={setMission}
    missionText={<>یک بیضی با <span dir="ltr">a = {faLtr(3, 0)}</span> و <span dir="ltr">b = {faLtr(2, 0)}</span> بسازید و نشان دهید مجموع فاصله‌های هر نقطه تا دو کانون ثابت است. سپس یک هذلولی با <span dir="ltr">a = ۳، b = ۴</span> بسازید.</>}
    done={missionOk || missionHyp}
    doneBody={missionHyp
      ? <>در هذلولی <span dir="ltr">a = ۳، b = ۴</span>، داریم <span dir="ltr">c = ۵</span> و قدرمطلق اختلاف فاصله‌ها برابر <span dir="ltr">2a = {faLtr(6, 0)}</span> است؛ مجانب‌ها <span dir="ltr">y = ±(۴/۳)x</span> هستند.</>
      : <>برای بیضی <span dir="ltr">a = ۳، b = ۲</span> داریم <span dir="ltr">c = √۵</span> و خروج از مرکز <span dir="ltr">e = c/a ≈ {faLtr(0.745, 3)}</span>. مجموع فاصله‌ها برابر <span dir="ltr">2a = {faLtr(6, 0)}</span> است.</>}
    tabs={<div className="xl-tab-row" role="tablist" aria-label="نوع مقطع">
      {(['ellipse', 'circle', 'parabola', 'hyperbola'] as Kind[]).map(k => <button key={k} role="tab" type="button" aria-selected={kind === k} className={kind === k ? 'active' : ''} onClick={() => setKind(k)}>{KIND_LABEL[k]}</button>)}
    </div>}
    stage={<svg viewBox={`0 0 ${W} ${H}`} className="sbx-svg" role="img" aria-label={`${KIND_LABEL[kind]} روی صفحهٔ مختصات`} style={{touchAction: 'none'}}>
      {[-5, -4, -3, -2, -1, 1, 2, 3, 4, 5].map(v => <line key={`x${v}`} x1={px(v)} y1="0" x2={px(v)} y2={H} className="xl-grid" />)}
      {[-3, -2, -1, 1, 2, 3].map(v => <line key={`y${v}`} x1="0" y1={py(v)} x2={W} y2={py(v)} className="xl-grid" />)}
      <line x1="0" y1={CY} x2={W} y2={CY} className="xl-axis" />
      <line x1={CX} y1="0" x2={CX} y2={H} className="xl-axis" />
      {kind === 'parabola' && <>
        <path d={curve(t => parabolaPoint(p, t), -3, 3)} className="xl-curve" fill="none" />
        <line x1={px(-p)} y1="0" x2={px(-p)} y2={H} className="xl-directrix" />
        <circle cx={px(p)} cy={CY} r="5" className="xl-focus" />
        <line x1={px(pt[0])} y1={py(pt[1])} x2={px(p)} y2={CY} className="xl-drop" />
        <circle cx={px(pt[0])} cy={py(pt[1])} r="6" className="xl-point" />
        <text x={px(p) + 8} y={CY - 8} textAnchor="start" direction="ltr" className="xl-sub">F</text>
      </>}
      {(kind === 'ellipse' || kind === 'circle') && <>
        <path d={curve(t => ellipsePoint(par, t), 0, 2 * Math.PI)} className="xl-curve" fill="none" />
        {!isCircle && <>
          <circle cx={px(f1[0])} cy={CY} r="5" className="xl-focus" />
          <circle cx={px(f2[0])} cy={CY} r="5" className="xl-focus" />
          <line x1={px(pt[0])} y1={py(pt[1])} x2={px(f1[0])} y2={CY} className="xl-drop" />
          <line x1={px(pt[0])} y1={py(pt[1])} x2={px(f2[0])} y2={CY} className="xl-drop" />
        </>}
        {isCircle && <circle cx={CX} cy={CY} r="3" className="xl-focus" />}
        <circle cx={px(pt[0])} cy={py(pt[1])} r="6" className="xl-point" />
      </>}
      {kind === 'hyperbola' && <>
        <path d={curve(t => hyperbolaPoint(hyp, t), -1.6, 1.6)} className="xl-curve" fill="none" />
        <path d={curve(t => [-hyperbolaPoint(hyp, t)[0], hyperbolaPoint(hyp, t)[1]], -1.6, 1.6)} className="xl-curve" fill="none" />
        <line x1="0" y1={py(hf.slope * -5)} x2={W} y2={py(hf.slope * 5)} className="xl-ref" />
        <line x1="0" y1={py(hf.slope * 5)} x2={W} y2={py(hf.slope * -5)} className="xl-ref" />
        <circle cx={px(hf.f1[0])} cy={CY} r="5" className="xl-focus" />
        <circle cx={px(hf.f2[0])} cy={CY} r="5" className="xl-focus" />
        <line x1={px(pt[0])} y1={py(pt[1])} x2={px(hf.f1[0])} y2={CY} className="xl-drop" />
        <line x1={px(pt[0])} y1={py(pt[1])} x2={px(hf.f2[0])} y2={CY} className="xl-drop" />
        <circle cx={px(pt[0])} cy={py(pt[1])} r="6" className="xl-point" />
        <text x={W - 8} y={py(hf.slope * 4.6) - 6} textAnchor="end" direction="ltr" className="xl-sub">{`y = ±${faLtr(hf.slope, 2)}x`}</text>
      </>}
    </svg>}
    readouts={kind === 'parabola' && pd ? <>
      <Read label="فاصله تا کانون" value={faLtr(pd.toFocus, 2)} accent />
      <Read label="فاصله تا خط هادی" value={faLtr(pd.toDirectrix, 2)} />
      <Read label="معادله" value={eqCard} />
      <Read label="خروج از مرکز" value="e = ۱" />
    </> : kind === 'hyperbola' ? <>
      <Read label="|d₁ − d₂|" value={faLtr(diff, 2)} accent />
      <Read label="2a" value={faLtr(2 * a, 2)} />
      <Read label="خروج از مرکز e = c/a" value={faLtr(hf.e, 3)} />
      <Read label="معادله" value={eqCard} />
    </> : <>
      <Read label="مجموع فاصله‌ها" value={faLtr(sum, 2)} accent />
      <Read label="خروج از مرکز e" value={faLtr(isCircle ? 0 : e, 3)} />
      <Read label="کانون" value={isCircle ? 'مرکز' : `±${faLtr(c, 3)}`} />
      <Read label="معادله" value={eqCard} />
    </>}
    tray={kind === 'parabola' ? <>
      <h4>سهمی y² = 4px</h4>
      <Slider label="پارامتر p" value={p} min={0.5} max={2} step={0.5} shown={faLtr(p, 1)} onChange={setP} />
      <Slider label="موقعیت نقطه روی سهمی" value={tt} min={-1.5} max={1.5} step={0.05} shown={faLtr(tt, 2)} onChange={setT} />
    </> : kind === 'hyperbola' ? <>
      <h4>هذلولی x²/a² − y²/b² = ۱</h4>
      <Slider label="a" value={a} min={1} max={4} step={0.5} shown={faLtr(a, 1)} onChange={setA} />
      <Slider label="b" value={b} min={1} max={4} step={0.5} shown={faLtr(b, 1)} onChange={setB} />
      <Slider label="موقعیت نقطه روی شاخه" value={tt} min={-1} max={1} step={0.02} shown={faLtr(tt, 2)} onChange={setT} />
      <p className="xl-note">خطوط خط‌چین مجانب‌ها هستند؛ شاخه‌ها به آن‌ها نزدیک می‌شوند.</p>
    </> : <>
      <h4>{isCircle ? 'دایره x² + y² = r²' : 'بیضی x²/a² + y²/b² = ۱'}</h4>
      <Slider label="a (شعاع بزرگ)" value={a} min={1} max={4} step={0.5} shown={faLtr(a, 1)} onChange={v => {setA(v); if (b > v) setB(v);}} />
      {!isCircle && <Slider label="b (شعاع کوچک)" value={b} min={0.5} max={a} step={0.5} shown={faLtr(b, 1)} onChange={setB} />}
      <Slider label="موقعیت نقطه" value={tt} min={0} max={1} step={0.02} shown={faLtr(tt, 2)} onChange={setT} />
    </>}
  />;
}
