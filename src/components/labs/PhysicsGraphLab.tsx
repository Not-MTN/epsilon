'use client';
import {useEffect,useMemo,useState} from 'react';
import {Pause,Play,RotateCcw,Eye,EyeOff,CircleCheck} from 'lucide-react';
import {Chip,LabMission,LabModeToggle,MissionDone,RangeCard,fa,faLtr,ltr} from './LabUI';
import {solvePills,type PillItem,type Box} from './vectorLayout';
import {simulateIncline,sampleAt} from '@/lib/labModels';
import {INCLINE_CHALLENGES,challengeSuccess,inclineStop} from '@/lib/labPhysics';
import {useRef} from 'react';

const G=9.8;
const rad=(deg:number)=>deg*Math.PI/180;
const niceMax=(x:number)=>{
  if(!(x>0)||!Number.isFinite(x))return 1;
  const p=Math.pow(10,Math.floor(Math.log10(x)));
  const m=[1,1.2,1.5,2,2.5,3,4,5,6,8,10].find(k=>k*p>=x-1e-9)??10;
  return m*p;
};

// ---- stage geometry constants (viewBox 640 x 380, tightened to fit the 7-col stage) ----
const VB_W=640,VB_H=380;
const GY=302;            // ground baseline
const RAM_MAX_H=236;     // max wedge height so every angle fits the canvas
const RUN_CAP=430;
const F0=0.34,F1=0.82;   // block travel along the hypotenuse (fraction from base)
const LX=36;             // physical metres represented by the full travel

type Kind='N'|'fk'|'mg'|'gx'|'gy';
type Vec={id:Kind;x:number;y:number;color:string;dash:boolean;label:string;ox:number;oy:number};

export default function PhysicsGraphLab(controlled:{mission?:boolean;onMission?:(v:boolean)=>void}={}){
  const [missionLocal,Mlocal]=useState(true);
  const mission=controlled.mission??missionLocal;
  const M=(v:boolean)=>{ if(controlled.onMission) controlled.onMission(v); else Mlocal(v); };
  const controlledMode=controlled.mission!==undefined;
  const [theta,dTheta]=useState(35);
  const [mu,dMu]=useState(0.6);
  const [v0,dV0]=useState(11);
  const [running,setRunning]=useState(true);
  const [t,setT]=useState(0);
  const [showDecomp,setShowDecomp]=useState(true);
  const [hasRun,setHasRun]=useState(false);

  const tr=rad(theta);
  const sinT=Math.sin(tr),cosT=Math.cos(tr);
  // Corrected free-mode kinematics: up-slope deceleration g(sinθ+μcosθ), down-slope g(sinθ−μcosθ), static hold if μ ≥ tanθ.
  const sim=useMemo(()=>simulateIncline(theta,mu,v0,{tMax:6}),[theta,mu,v0]);
  const tEnd=Math.max(0.05,sim.tEnd);
  const vAt=(tm:number)=>sampleAt(sim.samples,tm,'v');
  const xAt=(tm:number)=>sampleAt(sim.samples,tm,'x');
  const v=vAt(t),x=xAt(t);
  const aNow=Math.abs(v)>1e-6?(v>0?sim.aUp:sim.aDown):(sim.holdable?0:sim.aDown);
  const a=aNow;

  const reset=()=>{setRunning(false);setT(0);setHasRun(false)};
  const playPause=()=>{
    if(!running&&t>=tEnd-1e-4)setT(0);
    setRunning(r=>!r);
  };

  useEffect(()=>{
    if(!running)return;
    let id=0,last=performance.now(),hold=0;
    const frame=(now:number)=>{
      const dt=Math.min(0.05,(now-last)/1000);last=now;
      if(hold>0){
        hold-=dt;
        if(hold<=0)setT(0);
      }else{
        setT(prev=>{
          const next=prev+dt;
          if(next>=tEnd){
            setHasRun(true);
            if(mission){setRunning(false);return tEnd;}
            hold=0.8;
            return tEnd;
          }
          return next;
        });
      }
      id=requestAnimationFrame(frame);
    };
    id=requestAnimationFrame(frame);
    return ()=>cancelAnimationFrame(id);
  },[running,tEnd,mission]);

  useEffect(()=>{if(t>0.01)setHasRun(true)},[t]);
  useEffect(()=>{setT(prev=>Math.min(prev,tEnd))},[tEnd]);

  // ---------- inclined-plane geometry ----------
  const run=Math.min(RUN_CAP,RAM_MAX_H/Math.max(Math.tan(tr),0.05));
  const hr=run*Math.tan(tr);
  const gx0=(VB_W-run)/2-14;
  const apexX=gx0+run,apexY=GY-hr;
  const hyp=Math.hypot(run,hr);
  const tHat={x:run/hyp,y:-hr/hyp};            // up-slope
  const nHat={x:-hr/hyp,y:-run/hyp};           // outward normal (up-left)
  const fNow=0.5+(Math.max(-LX,Math.min(LX,x))/LX)*0.5;
  const baseX=gx0+run*fNow,baseY=GY-hr*fNow;
  const bw=62,bh=44;
  const bx=baseX+nHat.x*bh/2,by=baseY+nHat.y*bh/2;

  // ---------- force vectors (layout solved so pills never collide) ----------
  const mgLen=58+sinT*16;
  const fkLen=Math.max(0,mu*mgLen*cosT*2.1);
  const nBase={x:bx,y:by};
  const gBase={x:bx,y:by};
  const compA={x:bx+nHat.x*11,y:by+nHat.y*11};     // mg sin θ origin (normal-offset)
  const compB={x:bx-tHat.x*11,y:by-tHat.y*11};     // mg cos θ origin (tangent-offset)
  const items:PillItem[]=[];
  items.push({id:'N' as Kind,label:'N',tip:{x:nBase.x+nHat.x*88,y:nBase.y+nHat.y*88},dir:nHat,anchor:nBase});
  if(fkLen>3)items.push({id:'fk' as Kind,label:'fₖ',tip:{x:gBase.x-tHat.x*fkLen,y:gBase.y-tHat.y*fkLen},dir:{x:-tHat.x,y:-tHat.y},anchor:gBase});
  items.push({id:'mg' as Kind,label:'mg',tip:{x:gBase.x,y:gBase.y+mgLen},dir:{x:0,y:1},anchor:gBase});
  if(showDecomp){
    items.push({id:'gx' as Kind,label:'mg sin θ',tip:{x:compA.x-tHat.x*mgLen*sinT,y:compA.y-tHat.y*mgLen*sinT},dir:{x:-tHat.x,y:-tHat.y},anchor:compA});
    items.push({id:'gy' as Kind,label:'mg cos θ',tip:{x:compB.x-nHat.x*mgLen*cosT,y:compB.y-nHat.y*mgLen*cosT},dir:{x:-nHat.x,y:-nHat.y},anchor:compB});
  }
  const colors:Record<string,string>={N:'var(--mint)',fk:'var(--rose)',mg:'var(--amber)',gx:'var(--blue)',gy:'var(--blue)'};
  const blockPoly=[[-bw/2,-bh/2],[bw/2,-bh/2],[bw/2,bh/2],[-bw/2,bh/2]].map(([lx,ly])=>({
    x:bx+lx*tHat.x-ly*nHat.x, y:by+lx*tHat.y-ly*nHat.y,
  }));
  const obstacles=items.map(it=>({from:it.anchor!,to:it.tip}));
  obstacles.push({from:{x:gx0,y:GY},to:{x:apexX,y:apexY}});
  obstacles.push({from:{x:apexX,y:apexY},to:{x:apexX,y:GY}});
  const reserve:Box[]=[
    {x:gx0+46,y:GY-32,w:80,h:26},
    {x:30,y:GY-2,w:VB_W-60,h:22},
    {x:30,y:VB_H-26,w:VB_W-60,h:24},
  ];
  const vecs=useMemo(()=>solvePills({
    items,arrows:obstacles,blockPolygon:blockPoly,reserve,
    bounds:{x:8,y:18,w:VB_W-16,h:GY-18-14},
  }),[theta,mu,showDecomp,v0,x]);

  // ---------- graph scales (viewBox 420 x 178) ----------
  const samples=[0,0.25,0.5,0.75,1].map(f=>f*tEnd);
  const vmax=niceMax(Math.max(0.5,...samples.map(tm=>Math.abs(vAt(tm)))));
  const xmax=niceMax(Math.max(0.5,...samples.map(tm=>Math.abs(xAt(tm)))));

  const W=420,H=178,x0=52,y0=132,px1=404,py0=34;
  const toX=(tm:number)=>x0+(Math.min(tm,tEnd)/tEnd)*(px1-x0);
  const yMid=(y0+py0)/2,half=(y0-py0)/2;
  const toVY=(val:number)=>yMid-(Math.max(-vmax,Math.min(vmax,val))/vmax)*half;
  const toXY=(val:number)=>yMid-(Math.max(-xmax,Math.min(xmax,val))/xmax)*half;
  const curve=(val:(tm:number)=>number,mapY:(n:number)=>number)=>{
    const pts:Array<[number,number]>=[];
    for(let i=0;i<=40;i++){const tm=(i/40)*tEnd;pts.push([toX(tm),mapY(val(tm))]);}
    return pts.map((p,i)=>`${i?'L':'M'} ${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(' ');
  };
  const vPath=curve(vAt,toVY);
  const xPath=curve(xAt,toXY);
  const curX=toX(t),curVY=toVY(v),curXY=toXY(x);

  const tickFmt=(v:number)=>{
    if(v===0)return '۰';
    const abs=Math.abs(v);
    if(abs<0.01)return fa(v,3);
    if(abs<1)return fa(v,2);
    if(abs<10)return fa(v,abs%1===0?0:1);
    if(abs<100)return fa(v,abs%1===0?0:1);
    return fa(v,0);
  };
  const xTicks=[0.25,0.5,0.75,1].map(f=>({pos:x0+f*(px1-x0),label:tickFmt(Number((tEnd*f).toFixed(2)))}));
  const vTicks=[-1,-0.5,0.5,1].map(f=>({pos:yMid-f*half,label:tickFmt(Number((vmax*f).toFixed(2)))}));
  const xTicksY=[-1,-0.5,0.5,1].map(f=>({pos:yMid-f*half,label:tickFmt(Number((xmax*f).toFixed(2)))}));
  const axisMid=(x0+px1)/2;

  const missionDone=mission&&hasRun&&sim.stop==='held'&&t>=tEnd-1e-3;
  const areaAnnotationX=px1-98;
  const areaAnnotationY=y0-28;

  if(mission)return <InclineChallenge toggle={controlledMode?null:<LabModeToggle mission onChange={v=>M(v)} labels={['چالش کشف','آزمایش آزاد + نمودارها']}/>}/>;
  return <section className={`lab-module${mission?'':' free'}`}>
    {!controlledMode&&<div className="lab-topbar">
      <LabModeToggle mission={mission} labels={['چالش کشف','آزمایش آزاد + نمودارها']} onChange={v=>{M(v);setT(0);setHasRun(false);setRunning(true)}}/>
    </div>}
    <LabMission mission={mission} title="پیش‌بینی کنید">
      با افزایش اصطکاک، مساحت زیر نمودار سرعت ـ زمان چه تغییری می‌کند؟ سپس با کشیدن لغزندهٔ μ و مقایسهٔ نمودارها آن را بیازمایید.
    </LabMission>

    <div className="lab-panel">
      <div className="lab-stage-head">
        <div className="lab-stage-title">
          <span className="ep-pill">فیزیک · سینماتیک</span>
          <h3>حرکت روی سطح شیب‌دار</h3>
        </div>
        <div className="lab-stage-tools">
          <button className="btn btn-mini" onClick={playPause}>{running?<Pause size={13}/>:<Play size={13}/>}{running?'توقف':'پخش'}</button>
          <button className="btn btn-mini" onClick={reset}><RotateCcw size={13}/>بازنشانی</button>
          <button className="btn btn-mini" onClick={()=>setShowDecomp(s=>!s)} aria-pressed={showDecomp}>
            {showDecomp?<Eye size={13}/>:<EyeOff size={13}/>}تجزیهٔ نیروها
          </button>
        </div>
      </div>

      <div className="phy-chips">
        <Chip accent value={`t = ${faLtr(t,2)} s`} label="" />
        <Chip value={`v = ${faLtr(v,2)} m/s`} label="" />
        <Chip value={`x = ${faLtr(x,2)} m`} label="" />
        <Chip accent value={`a = ${faLtr(a,2)} m/s²`} label="" />
        <Chip value={`μg cos θ = ${faLtr(mu*G*cosT,2)} m/s²`} label="" />
      </div>

      <div className="phy-grid">
        {/* main column: ramp stage + legend */}
        <div className="phy-col-main">
          <div className="phy-stage">
            <svg className="phy-scene" viewBox={`0 0 ${VB_W} ${VB_H}`} role="img" aria-label="نمودار سطح شیب‌دار و نیروهای وارد بر جسم">
              <defs>
                <pattern id="phyHatch" width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
                  <line x1="0" y1="0" x2="0" y2="9" stroke="var(--lab-axis)" strokeWidth="1.4" opacity=".6"/>
                </pattern>
                <linearGradient id="phyWedge" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0" stopColor="var(--blue)" stopOpacity=".14"/>
                  <stop offset="1" stopColor="var(--blue)" stopOpacity=".03"/>
                </linearGradient>
              </defs>

              {/* ground */}
              <rect x="30" y={GY} width={VB_W-60} height="14" rx="7" fill="url(#phyHatch)"/>
              <line x1="30" y1={GY} x2={VB_W-30} y2={GY} stroke="var(--lab-axis)" strokeWidth="2"/>

              {/* wedge */}
              <path d={`M ${gx0.toFixed(1)} ${GY} L ${apexX.toFixed(1)} ${apexY.toFixed(1)} L ${apexX.toFixed(1)} ${GY} Z`} fill="url(#phyWedge)"/>
              <path d={`M ${gx0.toFixed(1)} ${GY} L ${apexX.toFixed(1)} ${apexY.toFixed(1)}`} stroke="var(--lab-axis)" strokeWidth="3.2" strokeLinecap="round"/>
              <path d={`M ${apexX.toFixed(1)} ${apexY.toFixed(1)} L ${apexX.toFixed(1)} ${GY}`} stroke="var(--lab-axis)" strokeWidth="2.4"/>

              {/* angle marker */}
              <path d={`M ${(gx0+44).toFixed(1)} ${GY} A 44 44 0 0 0 ${(gx0+44*cosT).toFixed(1)} ${(GY-44*sinT).toFixed(1)}`} fill="none" stroke="var(--amber)" strokeWidth="2.2"/>
              <g transform={`translate(${(gx0+58).toFixed(1)} ${GY-14})`}>
                <rect className="sm-pill-bg" x="0" y="-13" width="72" height="22" rx="11"/>
                <text x="36" y="1.5" textAnchor="middle" direction="ltr" className="sm-pill-tx">θ = {fa(theta,0)}°</text>
              </g>

              {/* travel rail on the ramp */}
              <line x1={gx0+run*F0} y1={GY-hr*F0+ (nHat.y*18)} x2={gx0+run*F1} y2={GY-hr*F1+(nHat.y*18)} stroke="var(--lab-axis)" strokeWidth="1.4" strokeDasharray="3 4" opacity=".7"/>

              {/* block */}
              <g transform={`translate(${bx.toFixed(1)} ${by.toFixed(1)}) rotate(${-theta})`}>
                <rect x={-bw/2} y={-bh/2} width={bw} height={bh} rx="9" fill="color-mix(in srgb,var(--blue) 16%,var(--surface))" stroke="var(--blue)" strokeWidth="2.6"/>
                <circle cx="0" cy="0" r="4.2" fill="var(--blue)"/>
              </g>

              {/* force vectors */}
              {vecs.map(vv=>{
                const col=colors[vv.id]??'var(--blue)';
                const ax=vv.anchor?.x??bx, ay=vv.anchor?.y??by;
                const marker=`phyArrow-${vv.id}`;
                return <g key={vv.id}>
                  <defs>
                    <marker id={marker} viewBox="0 0 10 10" markerWidth="7" markerHeight="7" refX="7.6" refY="5" orient="auto" markerUnits="userSpaceOnUse">
                      <path d="M0 1.2 L9.2 5 L0 8.8 Z" fill={col}/>
                    </marker>
                  </defs>
                  <line x1={ax.toFixed(1)} y1={ay.toFixed(1)} x2={vv.tip.x.toFixed(1)} y2={vv.tip.y.toFixed(1)} stroke={col} strokeWidth="3" strokeLinecap="round" strokeDasharray={vv.id==='gx'||vv.id==='gy'?'5 4':undefined} markerEnd={`url(#${marker})`}/>
                </g>;
              })}
              {vecs.map(vv=>{
                const col=colors[vv.id]??'var(--blue)';
                return <g key={`${vv.id}-lbl`} transform={`translate(${vv.pillX.toFixed(1)} ${vv.pillY.toFixed(1)})`}>
                  <rect x={-vv.pillW/2} y={-vv.pillH/2} width={vv.pillW} height={vv.pillH} rx="10.5" fill="var(--surface)" fillOpacity=".94" stroke={col} strokeOpacity=".5" strokeWidth="1"/>
                  <text x="0" y="3.7" textAnchor="middle" direction="ltr" className="sm-pill-tx" style={{fill:col}}>{vv.label}</text>
                </g>;
              })}
            </svg>
          </div>

          <div className="phy-legend" aria-hidden="true">
            <span><i style={{background:'var(--mint)'}}/>نیروی عمودی N</span>
            <span><i style={{background:'var(--rose)'}}/>اصطکاک fₖ</span>
            <span><i style={{background:'var(--amber)'}}/>وزن mg</span>
            <span><i className="dash" style={{borderColor:'var(--blue)'}}/>تجزیهٔ mg</span>
          </div>
        </div>

        {/* side column: live graphs + sliders */}
        <div className="phy-col-side">
          <div className="graph-pair is-stack">
            <div className="graph-card"><strong>سرعت ـ زمان (v-t)</strong>
              <svg viewBox={`0 0 ${W} ${H}`} className="pgx" role="img" aria-label="نمودار سرعت بر حسب زمان">
                <g className="pgx-grid">
                  {xTicks.map(tk=><line key={tk.pos} x1={tk.pos} y1={py0} x2={tk.pos} y2={y0}/>)}
                  {vTicks.map(tk=><line key={tk.pos} x1={x0} y1={tk.pos} x2={px1} y2={tk.pos}/>)}
                </g>
                <path d={`M ${x0} ${y0} L ${px1} ${y0} M ${x0} ${y0} L ${x0} ${py0-4}`} className="pgx-axis" fill="none"/>
                <text x={x0 - 6} y={20} textAnchor="start" direction="ltr" className="pgx-axis-label">v (m/s)</text>
                <text x={axisMid} y={H-8} textAnchor="middle" className="pgx-axis-label">زمان (ثانیه)</text>
                {xTicks.map(tk=><text key={tk.pos} x={tk.pos} y={y0+15} textAnchor="middle" className="pgx-tick">{tk.label}</text>)}
                {vTicks.map(tk=><text key={tk.pos} x={x0-7} y={tk.pos+3.5} textAnchor="end" className="pgx-tick">{tk.label}</text>)}
                <text x={x0-7} y={yMid+3.5} textAnchor="end" className="pgx-tick">{fa(0)}</text>
                <line x1={x0} y1={yMid} x2={px1} y2={yMid} className="pgx-axis" strokeDasharray="3 3"/>
                <path d={`${vPath} L ${curX.toFixed(1)} ${yMid} L ${x0} ${yMid} Z`} className="pgx-area"/>
                <path d={vPath} className="pgx-curve"/>
                <line x1={curX} y1={py0} x2={curX} y2={y0} className="pgx-cursor"/>
                <circle cx={curX} cy={curVY} r="3.8" className="pgx-dot"/>
                <g transform={`translate(${areaAnnotationX.toFixed(1)} ${areaAnnotationY.toFixed(1)})`}>
                  <rect className="pgx-anno-bg" width="92" height="21" rx="10.5"/>
                  <text x="46" y="14" textAnchor="middle" className="pgx-anno">مساحت = Δx</text>
                </g>
              </svg>
            </div>
            <div className="graph-card"><strong>مکان ـ زمان (x-t)</strong>
              <svg viewBox={`0 0 ${W} ${H}`} className="pgx" role="img" aria-label="نمودار مکان بر حسب زمان">
                <g className="pgx-grid">
                  {xTicks.map(tk=><line key={tk.pos} x1={tk.pos} y1={py0} x2={tk.pos} y2={y0}/>)}
                  {xTicksY.map(tk=><line key={tk.pos} x1={x0} y1={tk.pos} x2={px1} y2={tk.pos}/>)}
                </g>
                <path d={`M ${x0} ${y0} L ${px1} ${y0} M ${x0} ${y0} L ${x0} ${py0-4}`} className="pgx-axis" fill="none"/>
                <text x={x0 - 6} y={20} textAnchor="start" direction="ltr" className="pgx-axis-label">x (m)</text>
                <text x={axisMid} y={H-8} textAnchor="middle" className="pgx-axis-label">زمان (ثانیه)</text>
                {xTicks.map(tk=><text key={tk.pos} x={tk.pos} y={y0+15} textAnchor="middle" className="pgx-tick">{tk.label}</text>)}
                {xTicksY.map(tk=><text key={tk.pos} x={x0-7} y={tk.pos+3.5} textAnchor="end" className="pgx-tick">{tk.label}</text>)}
                <text x={x0-7} y={yMid+3.5} textAnchor="end" className="pgx-tick">{fa(0)}</text>
                <path d={xPath} className="pgx-curve"/>
                <line x1={curX} y1={py0} x2={curX} y2={y0} className="pgx-cursor"/>
                <circle cx={curX} cy={curXY} r="3.8" className="pgx-dot"/>
              </svg>
            </div>
          </div>

          <div className="rng-grid">
            <RangeCard label="زاویه سطح شیب‌دار (θ)" valueText={`${fa(theta,0)}°`} min={10} max={60} step={1} value={theta} onChange={dTheta}/>
            <RangeCard label="ضریب اصطکاک جنبشی (μ)" valueText={fa(mu,2)} min={0} max={0.8} step={0.01} value={mu} onChange={dMu}/>
            <RangeCard label="سرعت اولیه (v₀)" valueText={`${fa(v0,0)} m/s`} min={0} max={20} step={1} value={v0} onChange={dV0}/>
          </div>
        </div>
      </div>

      <div className="phy-readout">
        <span>در زمان <strong dir="ltr">{faLtr(t,2)} s</strong></span>
        <span>سرعت <strong dir="ltr">{faLtr(v,2)} m/s</strong></span>
        <span>جابه‌جایی <strong dir="ltr">{faLtr(x,2)} m</strong></span>
        <span style={{marginInlineStart:'auto'}}>مساحت زیر نمودار v-t = جابه‌جایی Δx</span>
      </div>

      <MissionDone show={missionDone} title="ماموریت انجام شد!">
        با μ = <span dir="ltr">{faLtr(mu,2)}</span> شتاب منفی شد (μ &gt; tan θ)؛ جسم پس از <span dir="ltr">{faLtr(tEnd,2)} s</span> می‌ایستد. مساحت زیر نمودار v-t کوچک‌تر شد و جابه‌جایی به <span dir="ltr">{faLtr(x,2)} m</span> رسید.
      </MissionDone>
    </div>
  </section>;
}

/* ---------------- Discovery challenge (default mode) ---------------- */

const RAMP_M = 5;       // the ramp is drawn to represent 5 m of travel
const F_START = 0.06;   // launch point (fraction of the ramp from its base)
const CH_W = 640, CH_H = 380;

function InclineChallenge({toggle}:{toggle:React.ReactNode}){
  const [idx,setIdx]=useState(0);
  const [theta,setTheta]=useState(30);
  const [mu,setMu]=useState(0.5);
  const [ct,setCt]=useState(0);
  const [running,setRunning]=useState(false);
  const [result,setResult]=useState<null|{ok:boolean;d:number;stays:boolean}>(null);
  const [insight,setInsight]=useState<number|null>(null);
  const dragRef=useRef(false);
  const svgRef=useRef<SVGSVGElement>(null);
  const c=INCLINE_CHALLENGES[idx];
  const inc=inclineStop(theta,mu,c.v0);
  const tStop=c.v0/inc.aUp;

  useEffect(()=>{
    if(!running)return;
    let id=0,last=performance.now(),tt=0;
    const frame=(now:number)=>{
      const dt=Math.min(0.05,(now-last)/1000);last=now;tt+=dt;
      if(tt>=tStop){
        setCt(tStop);setRunning(false);
        setResult({ok:challengeSuccess(c,theta,mu),d:inc.distance,stays:inc.staysPut});
        return;
      }
      setCt(tt);id=requestAnimationFrame(frame);
    };
    id=requestAnimationFrame(frame);
    return ()=>cancelAnimationFrame(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  },[running]);

  const change=(fn:()=>void)=>{setRunning(false);setCt(0);setResult(null);setInsight(null);fn();};
  const launch=()=>{setResult(null);setInsight(null);setCt(0);setRunning(true);};

  const tr=rad(theta);
  const run=Math.min(RUN_CAP,RAM_MAX_H/Math.max(Math.tan(tr),0.05));
  const hr=run*Math.tan(tr);
  const gx0=(CH_W-run)/2-14, GYc=GY;
  const apexX=gx0+run, apexY=GYc-hr;
  const hyp=Math.hypot(run,hr);
  const nHat={x:-hr/hyp,y:-run/hyp};
  const pt=(f:number)=>({x:gx0+run*f,y:GYc-hr*f});
  const dist=Math.max(0,c.v0*ct-0.5*inc.aUp*ct*ct);
  const fBlock=F_START+Math.min(dist,RAMP_M)/RAMP_M;
  const bp=pt(fBlock);
  const bw=62,bh=44;
  const bcx=bp.x+nHat.x*bh/2,bcy=bp.y+nHat.y*bh/2;
  const off=(p:{x:number;y:number},k:number)=>({x:p.x+nHat.x*k,y:p.y+nHat.y*k});
  const z0=off(pt(F_START+c.target[0]/RAMP_M),7), z1=off(pt(F_START+c.target[1]/RAMP_M),7);
  const launchP=pt(F_START);

  const toSvg=(ev:{clientX:number;clientY:number})=>{
    const svg=svgRef.current;if(!svg)return {x:0,y:0};
    const r=svg.getBoundingClientRect();
    return {x:(ev.clientX-r.left)*(CH_W/r.width),y:(ev.clientY-r.top)*(CH_H/r.height)};
  };
  const onMove=(ev:React.PointerEvent<SVGSVGElement>)=>{
    if(!dragRef.current||running)return;
    const p=toSvg(ev);
    const deg=Math.atan2(GYc-p.y,p.x-gx0)*180/Math.PI;
    const clamped=Math.round(Math.max(10,Math.min(55,deg)));
    if(clamped!==theta)change(()=>setTheta(clamped));
  };

  const d=ct>0?dist:inc.distance;
  return <section className="lab-module ic">
    {toggle&&<div className="lab-topbar">{toggle}</div>}
    <div className="lab-panel ic-panel">
      <div className="ic-head">
        <div className="lab-stage-title">
          <span className="ep-pill">فیزیک · حرکت و دینامیک</span>
          <h3>حرکت روی سطح شیب‌دار و اصطکاک</h3>
        </div>
        <div className="ic-chal" role="tablist" aria-label="چالش‌ها">
          {INCLINE_CHALLENGES.map((ch,i)=><button key={ch.id} role="tab" type="button" aria-selected={idx===i} className={idx===i?'active':''} onClick={()=>change(()=>setIdx(i))}>
            <span>{fa(ch.id)}</span>{ch.title}
          </button>)}
        </div>
      </div>

      <p className="ic-goal"><b>چالش {fa(c.id)}:</b> {c.goal}</p>

      <div className="ic-stage">
        <svg ref={svgRef} viewBox={`0 0 ${CH_W} ${CH_H}`} className="ic-svg" role="img" aria-label="سطح شیب‌دار با ناحیهٔ هدف سبز و دستهٔ تغییر زاویه"
          onPointerMove={onMove} onPointerUp={()=>{dragRef.current=false;}} onPointerCancel={()=>{dragRef.current=false;}}>
          <defs><pattern id="icHatch" width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="9" stroke="var(--lab-axis)" strokeWidth="1.4" opacity=".6"/></pattern></defs>
          <rect x="30" y={GYc} width={CH_W-60} height="14" rx="7" fill="url(#icHatch)" />
          <line x1="30" y1={GYc} x2={CH_W-30} y2={GYc} className="ic-ground" />
          <path d={`M ${gx0} ${GYc} L ${apexX} ${apexY} L ${apexX} ${GYc} Z`} className="ic-wedge" />
          <path d={`M ${gx0} ${GYc} L ${apexX} ${apexY}`} className="ic-ramp" />

          {/* target zone on the ramp */}
          <path d={`M ${z0.x} ${z0.y} L ${z1.x} ${z1.y}`} className="ic-zone" />
          <text x={(z0.x+z1.x)/2+nHat.x*16} y={(z0.y+z1.y)/2+nHat.y*16} textAnchor="middle" className="ic-zone-tx">منطقهٔ سبز</text>

          {/* launch marker */}
          <circle cx={launchP.x+nHat.x*5} cy={launchP.y+nHat.y*5} r="4" className="ic-launch" />

          {/* angle */}
          <path d={`M ${gx0+46} ${GYc} A 46 46 0 0 0 ${(gx0+46*Math.cos(tr)).toFixed(1)} ${(GYc-46*Math.sin(tr)).toFixed(1)}`} fill="none" className="ic-arc" />
          <text x={gx0+70} y={GYc-14} direction="ltr" className="ic-angle">{`θ = ${fa(theta,0)}°`}</text>

          {/* block */}
          <g transform={`translate(${bcx.toFixed(1)} ${bcy.toFixed(1)}) rotate(${-theta})`}>
            <rect x={-bw/2} y={-bh/2} width={bw} height={bh} rx="9" className="ic-block" />
            <circle r="4" className="ic-block-dot" />
          </g>

          {/* draggable apex handle */}
          <circle cx={apexX} cy={apexY} r="16" className="ic-handle-glow" />
          <circle cx={apexX} cy={apexY} r="10" className="ic-handle" style={{cursor:running?'default':'grab'}}
            onPointerDown={ev=>{if(running)return;dragRef.current=true;(ev.currentTarget as SVGCircleElement).setPointerCapture?.(ev.pointerId);}} />
        </svg>
        <div className="ic-readouts">
          <span>شیب <b dir="ltr">{`${fa(theta,0)}°`}</b></span>
          <span>μ <b dir="ltr">{fa(mu,2)}</b></span>
          <span>{ct>0?'مسافت طی‌شده':'فاصلهٔ توقف پیش‌بینی'} <b dir="ltr">{`${fa(d,2)} m`}</b></span>
        </div>
      </div>

      <div className="ic-controls">
        <RangeCard label="زاویهٔ شیب (θ)" valueText={`${fa(theta,0)}°`} min={10} max={55} step={1} value={theta} onChange={v=>change(()=>setTheta(v))}/>
        <RangeCard label="ضریب اصطکاک (μ)" valueText={fa(mu,2)} min={0} max={0.9} step={0.01} value={mu} onChange={v=>change(()=>setMu(v))}/>
        <button type="button" className="ic-launch-btn" onClick={launch} disabled={running}>
          {running?'در حال حرکت…':'رها کردن جعبه ▶'}
        </button>
      </div>

      {result&&<div className={`ic-result ${result.ok?'ok':'bad'}`} role="status">
        {result.ok
          ? <><CircleCheck size={16}/><span>هدف رسید! جعبه در منطقهٔ سبز ایستاد.</span></>
          : !result.stays
            ? <span>جعبه پس از توقف به عقب می‌لغزد (μ کمتر از tan θ است). منطقهٔ سبز را دوباره هدف بگیر.</span>
            : <span>جعبه در فاصلهٔ <b dir="ltr">{`${fa(result.d,2)} m`}</b> ایستاد؛ بیرون از منطقهٔ سبز. زاویه یا μ را کمی تغییر بده.</span>}
        {result.ok&&idx<INCLINE_CHALLENGES.length-1&&<button type="button" className="ic-next" onClick={()=>change(()=>setIdx(idx+1))}>چالش بعدی ←</button>}
      </div>}

      <div className="ic-insight">
        <h4>چرا این نتیجه را گرفتی؟</h4>
        {[
          'چون گرانش جسم را به پایین شتاب می‌دهد و اصطکاک همیشه آن را تقویت می‌کند.',
          'چون مؤلفهٔ mg sin θ و اصطکاک با هم شتاب کندشونده را می‌سازند؛ فاصلهٔ توقف به θ و μ وابسته است.',
          'چون جرم سنگین‌تر، دیرتر می‌ایستد؛ بنابراین جرم جسم عامل تعیین‌کنندهٔ فاصلهٔ توقف است.',
        ].map((txt,i)=><button key={i} type="button" className={`ic-choice${insight===i?(i===1?' right':' wrong'):''}`} disabled={!result} onClick={()=>setInsight(i)}>{txt}</button>)}
        {insight!==null&&<p className={`ic-feedback ${insight===1?'ok':'bad'}`}>
          {insight===1?'درست است. شتاب حرکت روی شیب از g(sin θ + μ cos θ) به‌دست می‌آید و فاصلهٔ توقف v₀² ÷ (۲a) است.'
            :'نه کاملاً. فاصلهٔ توقف از رابطهٔ شتاب و سرعت اولیه به‌دست می‌آید؛ گزینهٔ درست را دوباره بررسی کن.'}
        </p>}
      </div>
    </div>
  </section>;
}
