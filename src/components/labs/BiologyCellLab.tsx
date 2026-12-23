'use client';
import {useState} from 'react';
import {MITOSIS_PHASES, daughterChromosomeCount} from '@/lib/labModels';
import {LabFrame, Read, Slider} from './LabFrame';
import {fa, faLtr} from './LabUI';

/** Mitosis stepper: DNA is copied once, then the cell divides into two daughters with the same 2n chromosomes. */
export default function BiologyCellLab() {
  const [phase, setPhase] = useState(0);
  const [diploid, setDiploid] = useState(4);
  const [mission, setMission] = useState(true);
  const P = MITOSIS_PHASES[phase];
  const daughters = daughterChromosomeCount(diploid);
  const cells = phase >= 5 ? 2 : 1;
  const missionOk = mission && phase === MITOSIS_PHASES.length - 1;

  return <LabFrame
    pill="زیست‌شناسی · تقسیم یاخته"
    title="کارگاه مراحل میتوز"
    mission={mission}
    onMission={setMission}
    missionText={<>مراحل میتوز را به ترتیب طی کنید تا به سیتوکینز برسید. ببینید هر یاختهٔ دختری چند کروموزوم دارد.</>}
    done={missionOk}
    doneBody={<>در پایان میتوز دو یاختهٔ دختری با <span dir="ltr">{faLtr(daughters, 0)}</span> کروموزوم (مانند یاختهٔ مادر) ساخته شد.</>}
    stage={<div className="cel-stage" role="img" aria-label={`مرحلهٔ ${P.fa}`}>
      <div className="cel-cells">
        {cells === 1 && <div className="cel-cell is-main">
          {Array.from({length: diploid * 2}).map((_, i) => <i key={i} className="cel-chr" />)}
        </div>}
        {cells === 2 && <div className="cel-cell is-daughter">
          {Array.from({length: diploid}).map((_, i) => <i key={i} className="cel-chr" />)}
        </div>}
      </div>
      <ol className="cel-steps" aria-label="مراحل">
        {MITOSIS_PHASES.map((m, i) => <li key={m.id}>
          <button type="button" className={i === phase ? 'active' : i < phase ? 'done' : ''} aria-current={i === phase ? 'step' : undefined} onClick={() => setPhase(i)}>{m.fa}</button>
        </li>)}
      </ol>
    </div>}
    readouts={<>
      <Read label="مرحله" value={P.fa} accent />
      <Read label="رویداد" value={P.copies} />
      <Read label="کروموزوم هر یاخته" value={faLtr(daughters, 0)} />
      <Read label="تعداد یاخته" value={fa(cells)} />
    </>}
    tray={<>
      <h4>گام‌ها</h4>
      <div className="cel-nav">
        <button type="button" className="ep-btn-secondary" disabled={phase === 0} onClick={() => setPhase(p => Math.max(0, p - 1))}>مرحلهٔ قبل</button>
        <button type="button" className="ep-btn-primary" disabled={phase === MITOSIS_PHASES.length - 1} onClick={() => setPhase(p => Math.min(MITOSIS_PHASES.length - 1, p + 1))}>مرحلهٔ بعد</button>
      </div>
      <Slider label="کروموزوم‌های یاخته (2n)" value={diploid} min={2} max={8} step={2} shown={faLtr(diploid, 0)} onChange={setDiploid} />
    </>}
  />;
}
