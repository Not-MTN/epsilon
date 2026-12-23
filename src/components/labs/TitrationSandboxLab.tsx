'use client';
import {useMemo, useState} from 'react';
import {Droplets, RotateCcw, LineChart, ChevronDown, FlaskConical} from 'lucide-react';
import {fa, faLtr, LabMission, MissionDone} from './LabUI';
import {INDICATORS, indicatorColor, titrationPH, type IndicatorId} from '@/lib/labPhysics';

const ACID_M = 0.1, ACID_ML = 25, BASE_M = 0.1, BURETTE_ML = 50;
const EQ_ML = (ACID_M * ACID_ML) / BASE_M; // 25 mL
const W = 640, H = 380;

const r2 = (n: number) => Math.round(n * 100) / 100;

export default function TitrationSandboxLab() {
  const [added, setAdded] = useState(0);
  const [indicator, setIndicator] = useState<IndicatorId>('phenolphthalein');
  const [curveOpen, setCurveOpen] = useState(false);
  const [mission, setMission] = useState(true);
  const [dropKey, setDropKey] = useState(0);

  const st = useMemo(() => titrationPH({acidM: ACID_M, acidMl: ACID_ML, baseM: BASE_M, baseMl: added}), [added]);
  const color = indicatorColor(indicator, st.pH);
  const missionOk = mission && Math.abs(added - EQ_ML) <= 0.05;
  const zoneLabel = st.zone === 'acidic' ? 'محیط اسیدی' : st.zone === 'basic' ? 'محیط بازی' : 'نقطه هم‌ارزی';

  const add = (ml: number) => {
    setAdded(a => Math.min(BURETTE_ML, r2(a + ml)));
    setDropKey(k => k + 1);
  };
  const reset = () => { setAdded(0); setDropKey(k => k + 1); };

  // geometry
  const flaskTop = 176, flaskBottom = 330, flaskMaxMl = ACID_ML + BURETTE_ML;
  const liquidFrac = Math.min(1, st.totalMl / flaskMaxMl);
  const liquidY = flaskBottom - (flaskBottom - (flaskTop + 26)) * liquidFrac;
  const buretteLevel = Math.max(0, BURETTE_ML - added);
  const buretteFillH = (buretteLevel / BURETTE_ML) * 132; // burette tube is 132 px tall

  // S-curve
  const curve = useMemo(() => {
    const pts: Array<[number, number]> = [];
    for (let v = 0; v <= BURETTE_ML; v += 0.5) pts.push([v, titrationPH({acidM: ACID_M, acidMl: ACID_ML, baseM: BASE_M, baseMl: v}).pH]);
    return pts;
  }, []);
  const cx = (v: number) => 46 + (v / BURETTE_ML) * 170;
  const cy = (p: number) => 118 - (p / 14) * 96;
  const curvePath = curve.map(([v, p], i) => `${i ? 'L' : 'M'} ${cx(v).toFixed(1)} ${cy(p).toFixed(1)}`).join(' ');

  return (
    <section className="lab-module sbx tit">
      <div className="lab-topbar">
        <div className="seg-toggle compact" role="tablist" aria-label="حالت تیتراسیون">
          <button role="tab" aria-selected={mission} className={mission ? 'active' : ''} onClick={() => setMission(true)}>ماموریت</button>
          <button role="tab" aria-selected={!mission} className={!mission ? 'active' : ''} onClick={() => setMission(false)}>آزاد</button>
        </div>
      </div>
      {mission && <LabMission mission title="ماموریت">
        با افزودن قطره‌ای باز، به نقطهٔ هم‌ارزی (<span dir="ltr">pH ≈ {fa(7)}</span>) برسید بدون اینکه محلول بیش از حد بازی شود.
      </LabMission>}

      <div className="lab-panel sbx-panel">
        <div className="lab-stage-head">
          <div className="lab-stage-title">
            <span className="ep-pill">شیمی · اسید، باز و محلول‌ها</span>
            <h3>تیتراسیون اسید و باز و نمودار pH</h3>
          </div>
          <div className="lab-stage-tools">
            <button className="btn btn-mini" onClick={reset}><RotateCcw size={13} />تنظیم مجدد</button>
          </div>
        </div>

        <div className="sbx-grid">
          <div className="sbx-bench">
            <div className="sbx-stage">
              <svg viewBox={`0 0 ${W} ${H}`} className="sbx-svg" role="img" aria-label="بورت حاوی سود و ارلن حاوی اسید کلریدریک با پی‌اچ‌سنج">
                <defs>
                  <clipPath id="titFlaskClip"><path d="M 286 176 L 286 214 L 226 326 Q 222 336 236 336 L 364 336 Q 378 336 374 326 L 314 214 L 314 176 Z" /></clipPath>
                </defs>

                {/* burette */}
                <g>
                  <rect x="296" y="36" width="8" height="132" rx="3" className="sbx-glass" />
                  <rect x="292" y={168 - buretteFillH} width="16" height={buretteFillH} className="tit-titrant" />
                  <rect x="288" y="20" width="24" height="18" rx="4" className="sbx-body" />
                  <path d="M 304 152 L 304 166 M 304 166 L 316 170" className="sbx-stopcock" fill="none" />
                  <circle cx="304" cy="152" r="5" className="sbx-pivot" />
                  <text x="392" y="54" textAnchor="middle" className="sbx-sub">بورت ۵۰ mL</text>
                  <text x="392" y="72" textAnchor="middle" className="sbx-label" direction="ltr">{`NaOH ${faLtr(BASE_M, 2)} M`}</text>
                  <text x="392" y="90" textAnchor="middle" className="sbx-sub" direction="ltr">{`${faLtr(buretteLevel, 1)} mL`}</text>
                </g>

                {/* falling droplet animation */}
                {added > 0 && <circle key={dropKey} cx="304" cy="184" r="3.6" className="tit-drop" />}

                {/* flask */}
                <g>
                  <rect x="206" y="330" width="176" height="12" rx="6" className="tit-pad" />
                  <path d="M 286 176 L 286 214 L 226 326 Q 222 336 236 336 L 364 336 Q 378 336 374 326 L 314 214 L 314 176 Z" className="sbx-glass-flask" />
                  <g clipPath="url(#titFlaskClip)">
                    <rect x="200" y={liquidY} width="200" height={H} className="tit-liquid" style={{fill: color}} />
                    <rect x="200" y={liquidY} width="200" height="3" className="tit-surface" />
                  </g>
                  <text x="300" y="282" textAnchor="middle" className="sbx-sub">ارلن</text>
                  <text x="300" y="300" textAnchor="middle" className="sbx-label">HCl</text>
                  <text x="300" y="318" textAnchor="middle" className="sbx-sub" direction="ltr">{`${faLtr(ACID_M, 2)} M · ${faLtr(ACID_ML, 0)} mL`}</text>
                </g>

                {/* digital pH meter */}
                <g transform="translate(440 178)">
                  <rect x="0" y="0" width="172" height="112" rx="14" className="tit-meter" />
                  <text x="86" y="26" textAnchor="middle" className="sbx-sub">pH</text>
                  <text x="158" y="54" textAnchor="end" className="tit-ph" direction="ltr">{faLtr(st.pH, 2)}</text>
                  <text x="86" y="78" textAnchor="middle" className="sbx-sub" direction="ltr">{`V = ${faLtr(added, 1)} mL`}</text>
                  <text x="86" y="100" textAnchor="middle" className={`tit-zone zone-${st.zone}`}>{zoneLabel}</text>
                </g>

              </svg>
            </div>

            <div className="sbx-readouts" aria-live="polite">
              <div className="sbx-read"><span>pH</span><b dir="ltr">{faLtr(st.pH, 2)}</b></div>
              <div className="sbx-read"><span>حجم افزوده</span><b dir="ltr">{`${faLtr(added, 1)} mL`}</b></div>
              <div className="sbx-read"><span>مول اضافی</span><b dir="ltr">{`${faLtr(Math.abs(st.excessMmol), 2)} mmol`}</b></div>
              <div className="sbx-read accent"><span>وضعیت</span><b>{zoneLabel}</b></div>
            </div>
          </div>

          <aside className="sbx-tray" aria-label="کنترل‌های تیتراسیون">
            <h4><Droplets size={14} />شیر بورت</h4>
            <button type="button" className="sbx-part" onClick={() => add(0.1)}><span className="sbx-part-ic"><Droplets size={15} /></span><span>یک قطره</span><b dir="ltr">+۰٫۱ mL</b></button>
            <button type="button" className="sbx-part" onClick={() => add(1)}><span className="sbx-part-ic"><Droplets size={15} /></span><span>افزودن</span><b dir="ltr">+۱ mL</b></button>
            <button type="button" className="sbx-part" onClick={() => add(5)}><span className="sbx-part-ic"><Droplets size={15} /></span><span>افزودن</span><b dir="ltr">+۵ mL</b></button>
            <button type="button" className="sbx-part" onClick={reset}><span className="sbx-part-ic"><RotateCcw size={15} /></span><span>تنظیم مجدد</span><b /></button>

            <div className="sbx-controls">
              <span className="tit-sub-h"><FlaskConical size={13} />شناساگر</span>
              <div className="tit-ind" role="radiogroup" aria-label="شناساگر">
                {(Object.keys(INDICATORS) as IndicatorId[]).map(id => (
                  <button key={id} type="button" role="radio" aria-checked={indicator === id} className={indicator === id ? 'active' : ''} onClick={() => setIndicator(id)}>
                    <i style={{background: indicatorColor(id, INDICATORS[id].range[0] + 0.5)}} />{INDICATORS[id].label}
                  </button>
                ))}
              </div>
            </div>

            <div className={`sbx-vi${curveOpen ? ' open' : ''}`}>
              <button type="button" className="sbx-vi-head" aria-expanded={curveOpen} onClick={() => setCurveOpen(o => !o)}>
                <LineChart size={14} />نمودار pH بر حسب حجم باز<ChevronDown size={14} />
              </button>
              {curveOpen && <svg viewBox="0 0 230 150" className="sbx-vi-svg" role="img" aria-label="منحنی تیتراسیون">
                <line x1="46" y1="118" x2="220" y2="118" className="sbx-axis" />
                <line x1="46" y1="22" x2="46" y2="118" className="sbx-axis" />
                <line x1={cx(EQ_ML)} y1="22" x2={cx(EQ_ML)} y2="118" className="tit-eq" />
                <text x={cx(EQ_ML)} y="134" textAnchor="middle" className="sbx-sub" direction="ltr">{faLtr(EQ_ML, 0)}</text>
                <text x="220" y="136" textAnchor="end" className="sbx-sub">mL</text>
                <text x="42" y="26" textAnchor="end" className="sbx-sub" direction="ltr">14</text>
                <text x="42" y={cy(7) + 3} textAnchor="end" className="sbx-sub" direction="ltr">7</text>
                <text x="42" y="121" textAnchor="end" className="sbx-sub" direction="ltr">0</text>
                <path d={curvePath} className="tit-curve" />
                <circle cx={cx(added)} cy={cy(st.pH)} r="4.5" className="tit-dot" style={{fill: color}} />
              </svg>}
            </div>
          </aside>
        </div>

        <MissionDone show={missionOk} title="ماموریت انجام شد!">
          نقطهٔ هم‌ارزی با <span dir="ltr">{`${faLtr(EQ_ML, 1)} mL`}</span> باز رسیده شد و <span dir="ltr">pH = {faLtr(st.pH, 2)}</span> شد؛ شمار مول‌های اسید و باز برابر است.
        </MissionDone>
      </div>
    </section>
  );
}
