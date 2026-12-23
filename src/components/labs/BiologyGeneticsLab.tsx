'use client';
import {useMemo, useState} from 'react';
import {aboOffspring, dihybridPhenotypeCounts, monohybridRatio, punnettSquare, type ABOPhenotype} from '@/lib/labModels';
import {LabFrame, Read} from './LabFrame';
import {fa, faLtr} from './LabUI';

type Tab = 'mono' | 'di' | 'abo';
const MONO_OPTS = ['AA', 'Aa', 'aa'];
const ABO_OPTS = ['AA', 'AO', 'BB', 'BO', 'AB', 'OO'];
const ABO_LABEL: Record<ABOPhenotype, string> = {A: 'گروه A', B: 'گروه B', AB: 'گروه AB', O: 'گروه O'};
const DI_LABEL = {A_B_: 'گرد و زرد', A_bb: 'گرد و سبز', aaB_: 'چروکیده و زرد', aabb: 'چروکیده و سبز'} as const;

const pct = (v: number) => `${faLtr(Math.round(v * 100), 0)}٪`;

export default function BiologyGeneticsLab() {
  const [tab, setTab] = useState<Tab>('mono');
  const [m1, setM1] = useState('Aa');
  const [m2, setM2] = useState('Aa');
  const [a1, setA1] = useState('AO');
  const [a2, setA2] = useState('BO');
  const [visited, setVisited] = useState<Set<Tab>>(new Set(['mono']));
  const [mission, setMission] = useState(true);

  const pick = (t: Tab) => { setTab(t); setVisited(v => new Set(v).add(t)); };

  const mono = useMemo(() => monohybridRatio(m1, m2), [m1, m2]);
  const square = useMemo(() => punnettSquare(m1, m2), [m1, m2]);
  const di = useMemo(() => dihybridPhenotypeCounts(['Aa', 'Bb'], ['Aa', 'Bb']), []);
  const abo = useMemo(() => aboOffspring(a1, a2), [a1, a2]);

  // challenge 3 needs the AO × BO cross to be set on the ABO workspace
  const aboSet = a1 === 'AO' && a2 === 'BO';
  const done = mission && visited.has('mono') && visited.has('di') && visited.has('abo') && aboSet;

  return <LabFrame
    pill="زیست‌شناسی · ژنتیک و وراثت"
    title="کارگاه مربع پانت و نسبت‌های مندلی"
    mission={mission}
    onMission={setMission}
    missionText={<>سه چالش را کامل کنید: نسبت <span dir="ltr">۳:۱</span> در تک‌صفتی را ببینید، نسبت <span dir="ltr">۹:۳:۳:۱</span> را در دوصفتی بیابید، و گروه خونی فرزندان <span dir="ltr">AO × BO</span> را محاسبه کنید.</>}
    done={done}
    doneBody={<>نسبت دوصفتی <span dir="ltr">۹:۳:۳:۱</span> و احتمال گروه‌های خونی <span dir="ltr">AO × BO</span> هر کدام <span dir="ltr">{pct(0.25)}</span> برای A، B، AB و O است.</>}
    tabs={<div className="xl-tab-row" role="tablist" aria-label="نوع آمیزش">
      {([['mono', 'تک‌صفتی'], ['di', 'دوصفتی'], ['abo', 'گروه خونی ABO']] as Array<[Tab, string]>).map(([k, label]) =>
        <button key={k} role="tab" type="button" aria-selected={tab === k} className={tab === k ? 'active' : ''} onClick={() => pick(k)}>
          {label}{visited.has(k) ? ' ✓' : ''}
        </button>)}
    </div>}
    stage={tab === 'mono' ? <div className="gen-stage">
      <table className="gen-square" aria-label="مربع پانت تک‌صفتی"><tbody>
        <tr><th aria-hidden="true" /><th dir="ltr">{m2[0]}</th><th dir="ltr">{m2[1]}</th></tr>
        {square.map((row, i) => <tr key={i}><th dir="ltr">{m1[i]}</th>{row.map((g, j) => <td key={j} dir="ltr">{g}</td>)}</tr>)}
      </tbody></table>
      <Bars rows={Object.entries(mono.counts).map(([g, c]) => ({label: g, value: c / 4}))} />
    </div>
    : tab === 'di' ? <div className="gen-stage">
      <Bars rows={(Object.keys(DI_LABEL) as Array<keyof typeof DI_LABEL>).map(k => ({label: DI_LABEL[k], value: di[k] / 16, count: di[k]}))} />
      <p className="xl-note">والدین: <span dir="ltr">AaBb × AaBb</span> — از ۱۶ ترکیب ممکن، ۹ دوتا غالب، ۳ و ۳ تک‌غالب و ۱ مغلوب هستند.</p>
    </div>
    : <div className="gen-stage">
      <Bars rows={(['A', 'B', 'AB', 'O'] as ABOPhenotype[]).map(k => ({label: ABO_LABEL[k], value: abo[k]}))} />
      <p className="xl-note">هر آلل از هر والد با احتمال برابر منتقل می‌شود.</p>
    </div>}
    readouts={tab === 'mono' ? <>
      <Read label="نسبت ژنوتیپی" value={`${faLtr(mono.counts.AA ?? 0, 0)} : ${faLtr(mono.counts.Aa ?? 0, 0)} : ${faLtr(mono.counts.aa ?? 0, 0)}`} accent />
      <Read label="سهم فنوتیپ غالب" value={pct(mono.dominantShare)} />
    </> : tab === 'di' ? <>
      <Read label="نسبت فنوتیپی" value="۹ : ۳ : ۳ : ۱" accent />
      <Read label="ترکیب ممکن" value={fa(16)} />
    </> : <>
      <Read label="والد ۱" value={a1} />
      <Read label="والد ۲" value={a2} accent />
      <Read label="مجموع احتمال" value={pct(abo.A + abo.B + abo.AB + abo.O)} />
    </>}
    tray={<>
      <h4>انتخاب والدین</h4>
      {tab === 'mono' && <>
        <Select label="والد ۱" value={m1} options={MONO_OPTS} onChange={setM1} />
        <Select label="والد ۲" value={m2} options={MONO_OPTS} onChange={setM2} />
      </>}
      {tab === 'abo' && <>
        <Select label="والد ۱" value={a1} options={ABO_OPTS} onChange={setA1} />
        <Select label="والد ۲" value={a2} options={ABO_OPTS} onChange={setA2} />
      </>}
      {tab === 'di' && <p className="xl-note">والدین ثابت: هر دو هتروزیگوس برای دو صفت.</p>}
      <div className="gen-challenges" role="list" aria-label="چالش‌های کشف">
        <div role="listitem" className={visited.has('mono') ? 'ok' : ''}>۱. نسبت ۳:۱ در تک‌صفتی</div>
        <div role="listitem" className={visited.has('di') ? 'ok' : ''}>۲. نسبت ۹:۳:۳:۱ در دوصفتی</div>
        <div role="listitem" className={visited.has('abo') && aboSet ? 'ok' : ''}>۳. گروه خونی AO × BO</div>
      </div>
    </>}
  />;
}

function Select({label, value, options, onChange}: {label: string; value: string; options: string[]; onChange: (v: string) => void}) {
  return <label className="sbx-slider">
    <span>{label}</span>
    <select className="gen-select" dir="ltr" value={value} onChange={e => onChange(e.target.value)}>
      {options.map(o => <option key={o} value={o}>{o}</option>)}
    </select>
  </label>;
}

function Bars({rows}: {rows: Array<{label: string; value: number; count?: number}>}) {
  return <div className="gen-bars" role="list">
    {rows.map(r => <div key={r.label} role="listitem" className="gen-bar-row">
      <span className="gen-bar-lbl" dir="auto">{r.label}</span>
      <span className="gen-bar-track"><i style={{width: `${Math.round(r.value * 100)}%`}} /></span>
      <b dir="ltr">{pct(r.value)}</b>
    </div>)}
  </div>;
}
