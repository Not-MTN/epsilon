'use client';
import {useMemo, useState} from 'react';
import {combinationCount, listCombinations, listPermutations, permutationCount, pigeonholeGuarantee} from '@/lib/labModels';
import {LabFrame, Read, Slider} from './LabFrame';
import {fa, faLtr} from './LabUI';

const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F', 'G'];
const BOXES = ['صندوق ۱', 'صندوق ۲', 'صندوق ۳'];

export default function CombinatoricsLab() {
  const [tab, setTab] = useState<'pigeon' | 'pc'>('pigeon');
  const [objects, setObjects] = useState(7);
  const [boxes, setBoxes] = useState(3);
  const [n, setN] = useState(5);
  const [r, setR] = useState(2);
  const [mission, setMission] = useState(true);

  // distribute objects round-robin so the fullest box is exactly ⌈n/k⌉
  const counts = useMemo(() => {
    const c = new Array(boxes).fill(0);
    for (let i = 0; i < objects; i++) c[i % boxes]++;
    return c;
  }, [objects, boxes]);
  const guarantee = pigeonholeGuarantee(objects, boxes);
  const fullest = Math.max(...counts);

  const items = LETTERS.slice(0, Math.min(n, LETTERS.length));
  const rr = Math.min(r, items.length);
  const P = permutationCount(n, rr), C = combinationCount(n, rr);
  const perms = useMemo(() => listPermutations(items, rr, 12), [items.join(''), rr]);
  const combs = useMemo(() => listCombinations(items, rr, 12), [items.join(''), rr]);
  const missionOk = mission && tab === 'pigeon' && objects === 7 && boxes === 3 && fullest === 3;

  return <LabFrame
    pill="ریاضی گسسته · شمارش"
    title="کارگاه اصل لانه کبوتری و جایگشت در برابر ترکیب"
    mission={mission}
    onMission={setMission}
    missionText={<>هفت شیء را در سه صندوق بچینید؛ ببینید دست‌کم یک صندوق چه تعداد شیء دارد. سپس برای <span dir="ltr">P(n, r)</span> و <span dir="ltr">C(n, r)</span> تفاوت ترتیب را بررسی کنید.</>}
    done={missionOk}
    doneBody={<>با ۷ شیء و ۳ صندوق، دست‌کم یک صندوق <span dir="ltr">{fa(guarantee)}</span> شیء دارد: <span dir="ltr">⌈۷ ÷ ۳⌉ = {fa(guarantee)}</span>.</>}
    tabs={<div className="xl-tab-row" role="tablist" aria-label="بخش شمارش">
      <button role="tab" type="button" aria-selected={tab === 'pigeon'} className={tab === 'pigeon' ? 'active' : ''} onClick={() => setTab('pigeon')}>لانه کبوتری</button>
      <button role="tab" type="button" aria-selected={tab === 'pc'} className={tab === 'pc' ? 'active' : ''} onClick={() => setTab('pc')}>جایگشت در برابر ترکیب</button>
    </div>}
    stage={tab === 'pigeon' ? <div className="cmb-boxes" role="img" aria-label="اشیا در صندوق‌ها">
      {counts.map((c, bi) => <div key={bi} className={`cmb-box${c === fullest ? ' is-full' : ''}`}>
        <span className="cmb-box-lbl">{BOXES[bi]}</span>
        <div className="cmb-dots">{Array.from({length: c}).map((_, i) => <i key={i} className="cmb-dot" />)}</div>
        <b dir="ltr">{fa(c)}</b>
      </div>)}
    </div> : <div className="cmb-lists">
      <div><h5>جایگشت P({faLtr(n)}, {faLtr(rr)}) · ترتیب مهم است</h5>
        <ul dir="ltr">{perms.map((p, i) => <li key={i}>{p.join(' ')}</li>)}</ul></div>
      <div><h5>ترکیب C({faLtr(n)}, {faLtr(rr)}) · ترتیب مهم نیست</h5>
        <ul dir="ltr">{combs.map((p, i) => <li key={i}>{`{${p.join(',')}}`}</li>)}</ul></div>
    </div>}
    readouts={tab === 'pigeon' ? <>
      <Read label="تعداد اشیا n" value={fa(objects)} />
      <Read label="تعداد صندوق k" value={fa(boxes)} />
      <Read label="بیشترین در یک صندوق" value={fa(fullest)} accent />
      <Read label="تضمین ⌈n ÷ k⌉" value={fa(guarantee)} />
    </> : <>
      <Read label="P(n, r) = n!/(n−r)!" value={fa(P)} accent />
      <Read label="C(n, r) = n!/(r!(n−r)!)" value={fa(C)} />
      <Read label="نسبت P ÷ C" value={fa(C ? P / C : 0)} />
      <Read label="همیشه P = C × r!" value={P === C * (rr <= 1 ? 1 : rr === 2 ? 2 : rr === 3 ? 6 : 24) ? 'بله' : 'بررسی'} />
    </>}
    tray={tab === 'pigeon' ? <>
      <h4>توزیع اشیا</h4>
      <Slider label="تعداد اشیا n" value={objects} min={1} max={12} step={1} shown={fa(objects)} onChange={setObjects} />
      <Slider label="تعداد صندوق k" value={boxes} min={1} max={6} step={1} shown={fa(boxes)} onChange={setBoxes} />
      <p className="xl-note">هر شیء به ترتیب در یک صندوق قرار می‌گیرد؛ بیشترین شمارش همیشه بزرگ‌تر یا برابر ⌈n ÷ k⌉ است.</p>
    </> : <>
      <h4>انتخاب n و r</h4>
      <Slider label="تعداد کل n" value={n} min={1} max={7} step={1} shown={fa(n)} onChange={v => {setN(v); if (r > v) setR(v);}} />
      <Slider label="تعداد انتخابی r" value={rr} min={0} max={Math.min(n, 4)} step={1} shown={fa(rr)} onChange={setR} />
      <p className="xl-note">ترتیب مهم باشد: جایگشت. ترتیب مهم نباشد: ترکیب.</p>
    </>}
  />;
}
