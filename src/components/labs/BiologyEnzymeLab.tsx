'use client';
import {useState} from 'react';
import {ENZYMES, enzymeActivity} from '@/lib/labModels';
import {LabFrame, Read, Slider} from './LabFrame';
import {faLtr} from './LabUI';

/** Digestive enzymes: activity peaks at the optimum temperature and pH, and collapses above denaturation. */
export default function BiologyEnzymeLab() {
  const [key, setKey] = useState<keyof typeof ENZYMES>('amylase');
  const [temp, setTemp] = useState(25);
  const [pH, setPH] = useState(5);
  const [mission, setMission] = useState(true);
  const E = ENZYMES[key];
  const act = enzymeActivity(temp, pH, {tOpt: E.tOpt, pHOpt: E.pHOpt, tDenature: E.tDenature});
  const pct = Math.round(act * 100);
  const missionOk = mission && key === 'amylase' && act >= 0.9;

  return <LabFrame
    pill="زیست‌شناسی · گوارش"
    title="کارگاه فعالیت آنزیم‌های گوارشی"
    mission={mission}
    onMission={setMission}
    missionText={<>دمای و pH محیط آمیلاز بزاقی را تنظیم کنید تا فعالیت آن از <span dir="ltr">۹۰٪</span> بیشتر شود.</>}
    done={missionOk}
    doneBody={<>آمیلاز در دمای نزدیک <span dir="ltr">{faLtr(E.tOpt, 0)} °C</span> و pH نزدیک <span dir="ltr">{faLtr(E.pHOpt, 1)}</span> بیشترین فعالیت را دارد.</>}
    tabs={<div className="xl-tab-row" role="tablist" aria-label="آنزیم">
      {(Object.keys(ENZYMES) as Array<keyof typeof ENZYMES>).map(k => <button key={k} role="tab" type="button" aria-selected={key === k} className={key === k ? 'active' : ''} onClick={() => setKey(k)}>{ENZYMES[k].label}</button>)}
    </div>}
    stage={<div className="enz-stage" role="img" aria-label={`فعالیت ${pct} درصد`}>
      <div className="enz-bar" aria-hidden="true"><i style={{height: `${pct}%`}} /></div>
      <b dir="ltr" className="enz-val">{faLtr(pct, 0)}%</b>
      <span className="enz-note">فعالیت نسبی آنزیم</span>
    </div>}
    readouts={<>
      <Read label="فعالیت نسبی" value={`${faLtr(pct, 0)}%`} accent />
      <Read label="دمای بهینه" value={`${faLtr(E.tOpt, 0)} °C`} />
      <Read label="pH بهینه" value={faLtr(E.pHOpt, 1)} />
      <Read label="وضعیت" value={temp > E.tDenature ? 'واسرشت‌شده' : 'فعال'} />
    </>}
    tray={<>
      <h4>شرایط محیط</h4>
      <Slider label="دما" value={temp} min={5} max={70} step={1} shown={`${faLtr(temp, 0)} °C`} onChange={setTemp} />
      <Slider label="pH" value={pH} min={1} max={10} step={0.1} shown={faLtr(pH, 1)} onChange={setPH} />
    </>}
  />;
}
