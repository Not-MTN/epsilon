'use client';
import {useEffect,useMemo,useState} from 'react';
import {Pause,Play,RotateCcw,Eye,EyeOff} from 'lucide-react';
import {Chip,LabMission,LabModeToggle,MissionDone,RangeCard,fa,ltr} from './LabUI';
import {solvePills,type PillItem,type Box} from './vectorLayout';

const G=9.8;
const rad=(deg:number)=>deg*Math.PI/180;
const niceMax=(x:number)=>{
  if(!(x>0)||!Number.isFinite(x))return 1;
  const p=Math.pow(10,Math.floor(Math.log10(x)));
  const m=[1,1.2,1.5,2,2.5,3,4,5,6,8,10].find(k=>k*p>=x-1e-9)??10;
  return m*p;
};

// ---- stage geometry constants (viewBox 760 x 420) ----
const VB_W=760,VB_H=420;
const GY=310;            // ground baseline
const RAM_MAX_H=250;     // max wedge height so every angle fits the canvas
const RUN_CAP=470;
const F0=0.34,F1=0.82;   // block travel along the hypotenuse (fraction from base)
const LX=36;             // physical metres represented by the full travel

type Kind='N'|'fk'|'mg'|'gx'|'gy';
type Vec={id:Kind;x:number;y:number;color:string;dash:boolean;label:string;ox:number;oy:number};

export default function PhysicsGraphLab(){
  const [mission,M]=useState(false);
  const [theta,dTheta]=useState(35);
  const [mu,dMu]=useState(0.27);
  const [v0,dV0]=useState(11);
  const [running,setRunning]=useState(true);
  const [t,setT]=useState(0);
  const [showDecomp,setShowDecomp]=useState(true);
  const [hasRun,setHasRun]=useState(false);

  const tr=rad(theta);
  const sinT=Math.sin(tr),cosT=Math.cos(tr);
  const a=G*(sinT-mu*cosT);

  // time when the body stops sliding up-slope (if decelerating)
  const tStop=a<0&&v0>0?v0/(-a):Infinity;
  // time when the block reaches the top of the ramp
  const tReach=useMemo(()=>{
    if(v0<=0&&a<=0)return Infinity;
    if(Math.abs(a)<1e-6)return v0>0?LX/v0:Infinity;
    const disc=v0*v0+2*a*LX;
    if(disc<0)return Infinity;
    const r1=(-v0+Math.sqrt(disc))/a,r2=(-v0-Math.sqrt(disc))/a;
    const roots=[r1,r2].filter(r=>Number.isFinite(r)&&r>0);
    return roots.length?Math.min(...roots):Infinity;
  },[v0,a]);
  const tEnd=Math.max(0.05,Math.min(3,tStop,tReach));
  const vAt=(tm:number)=>Math.max(0,v0+a*tm);
  const xAt=(tm:number)=>Math.max(0,v0*tm+0.5*a*tm*tm);
  const v=vAt(t),x=Math.min(LX,xAt(t));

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
  const gx0=(VB_W-run)/2-18;
  const apexX=gx0+run,apexY=GY-hr;
  const hyp=Math.hypot(run,hr);
  const tHat={x:run/hyp,y:-hr/hyp};            // up-slope
  const nHat={x:-hr/hyp,y:-run/hyp};           // outward normal (up-left)
  const fNow=F0+(Math.min(x,LX)/LX)*(F1-F0);
  const baseX=gx0+run*fNow,baseY=GY-hr*fNow;
  const bw=68,bh=48;
  const bx=baseX+nHat.x*bh/2,by=baseY+nHat.y*bh/2;

  // ---------- force vectors (layout solved so pills never collide) ----------
  const mgLen=62+sinT*18;
  const fkLen=Math.max(0,mu*mgLen*cosT*2.1);
  const nBase={x:bx,y:by};
  const gBase={x:bx,y:by};
  const compA={x:bx+nHat.x*11,y:by+nHat.y*11};     // mg sin θ origin (normal-offset)
  const compB={x:bx-tHat.x*11,y:by-tHat.y*11};     // mg cos θ origin (tangent-offset)
  const items:PillItem[]=[];
  items.push({id:'N',label:'N',tip:{x:nBase.x+nHat.x*92,y:nBase.y+nHat.y*92},dir:nHat,anchor:nBase});
  if(fkLen>3)items.push({id:'fk',label:'fₖ',tip:{x:gBase.x-tHat.x*fkLen,y:gBase.y-tHat.y*fkLen},dir:{x:-tHat.x,y:-tHat.y},anchor:gBase});
  items.push({id:'mg',label:'mg',tip:{x:gBase.x,y:gBase.y+mgLen},dir:{x:0,y:1},anchor:gBase});
  if(showDecomp){
    items.push({id:'gx',label:'mg sin θ',tip:{x:compA.x-tHat.x*mgLen*sinT,y:compA.y-tHat.y*mgLen*sinT},dir:{x:-tHat.x,y:-tHat.y},anchor:compA});
    items.push({id:'gy',label:'mg cos θ',tip:{x:compB.x-nHat.x*mgLen*cosT,y:compB.y-nHat.y*mgLen*cosT},dir:{x:-nHat.x,y:-nHat.y},anchor:compB});
  }
  const colors:Record<string,string>={N:'#10B981',fk:'#F43F5E',mg:'#F59E0B',gx:'#3B66F5',gy:'#3B66F5'};
  const blockPoly=[[-bw/2,-bh/2],[bw/2,-bh/2],[bw/2,bh/2],[-bw/2,bh/2]].map(([lx,ly])=>({
    x:bx+lx*tHat.x-ly*nHat.x, y:by+lx*tHat.y-ly*nHat.y,
  }));
  const obstacles=items.map(it=>({from:it.anchor!,to:it.tip}));
  obstacles.push({from:{x:gx0,y:GY},to:{x:apexX,y:apexY}});
  obstacles.push({from:{x:apexX,y:apexY},to:{x:apexX,y:GY}});
  const reserve:Box[]=[
    {x:gx0+50,y:GY-34,w:86,h:26},
    {x:40,y:VB_H-32,w:VB_W-80,h:24},
    {x:40,y:GY-2,w:VB_W-80,h:22},
  ];
  const vecs=useMemo(()=>solvePills({
    items,arrows:obstacles,blockPolygon:blockPoly,reserve,
    bounds:{x:8,y:26,w:VB_W-16,h:GY-26-14},
  }),[theta,mu,showDecomp,v0,x]);

  // ---------- graph scales ----------
  const samples=[0,0.25,0.5,0.75,1].map(f=>f*tEnd);
  const vmax=niceMax(Math.max(...samples.map(vAt)));
  const xmax=niceMax(Math.max(...samples.map(xAt)));

  const W=340,H=160,x0=46,y0=126,px1=326,py0=30;
  const toX=(tm:number)=>x0+(Math.min(tm,tEnd)/tEnd)*(px1-x0);
  const toVY=(val:number)=>y0-(Math.min(Math.max(0,val),vmax)/vmax)*(y0-py0);
  const toXY=(val:number)=>y0-(Math.min(Math.max(0,val),xmax)/xmax)*(y0-py0);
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
  const vTicks=[0.5,1].map(f=>({pos:y0-f*(y0-py0),label:tickFmt(Number((vmax*f).toFixed(2)))}));
  const xTicksY=[0.5,1].map(f=>({pos:y0-f*(y0-py0),label:tickFmt(Number((xmax*f).toFixed(2)))}));

  const missionDone=mission&&hasRun&&a<0&&t>=tEnd-1e-3;
  const areaAnnotationX=px1-98;
  const areaAnnotationY=y0-30;

  return <section className="lab-module">
    <div className="lab-topbar">
      <LabModeToggle mission={mission} onChange={v=>{M(v);setT(0);setHasRun(false);setRunning(true)}}/>
      <p className="lab-hint">جسم روی سطح شیب‌دار به سمت بالا می‌لغزد؛ نیروها و نمودارها هم‌زمان به‌روزرسانی می‌شوند.</p>
    </div>
    <LabMission mission={mission}>پیش‌بینی کنید: با افزایش اصطکاک، مساحت زیر نمودار سرعت ـ زمان چه تغییری می‌کند؟ سپس با کشیدن لغزندهٔ μ و مقایسهٔ نمودارها آن را بیازمایید.</LabMission>

    <div className="lab-panel">
      <div className="lab-stage-head">
        <div className="lab-stage-title">
          <span className="demo-tag">فیزیک · سینماتیک</span>
          <h3>حرکت روی سطح شیب‌دار</h3>
        </div>
        <div className="lab-stage-tools">
          <button className="btn btn-mini" onClick={playPause}>{running?<Pause size={13}/>:<Play size={13}/>}{running?'توقف':'پخش'}</button>
          <button className="btn btn-mini" onClick={reset}><RotateCcw size={13}/>بازنشانی</button>
          <Chip label="t" accent><span dir="ltr">{ltr(t,2)} s</span></Chip>
          <Chip label="v"><span dir="ltr">{ltr(v,2)} m/s</span></Chip>
          <Chip label="x"><span dir="ltr">{ltr(x,2)} m</span></Chip>
        </div>
      </div>

      <div className="phy-stage">
        <svg className="phy-scene" viewBox={`0 0 ${VB_W} ${VB_H}`} role="img" aria-label="نمودار سطح شیب‌دار و نیروهای وارد بر جسم">
          <defs>
            <pattern id="phyHatch" width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
              <line x1="0" y1="0" x2="0" y2="9" stroke="var(--lab-axis)" strokeWidth="1.4" opacity=".6"/>
            </pattern>
            <linearGradient id="phyWedge" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="var(--blue)" stopOpacity=".1"/>
              <stop offset="1" stopColor="var(--blue)" stopOpacity=".03"/>
            </linearGradient>
            {Object.entries(colors).map(([id,col])=><marker key={id} id={`phyArrow-${id}`} markerWidth="9" markerHeight="9" refX="7.4" refY="4.5" orient="auto">
              <path d="M0 0.8 L8.4 4.5 L0 8.2 Z" fill={col}/>
            </marker>)}
          </defs>

          {/* grounded hatched baseline */}
          <rect x="46" y={GY} width={VB_W-92} height="14" rx="7" fill="url(#phyHatch)"/>
          <line x1="46" y1={GY} x2={VB_W-46} y2={GY} stroke="var(--lab-axis)" strokeWidth="2"/>

          {/* right-triangle wedge */}
          <path d={`M ${gx0.toFixed(1)} ${GY} L ${apexX.toFixed(1)} ${apexY.toFixed(1)} L ${apexX.toFixed(1)} ${GY} Z`} fill="url(#phyWedge)"/>
          <path d={`M ${gx0.toFixed(1)} ${GY} L ${apexX.toFixed(1)} ${apexY.toFixed(1)}`} stroke="var(--lab-axis)" strokeWidth="3.2" strokeLinecap="round"/>
          <path d={`M ${apexX.toFixed(1)} ${apexY.toFixed(1)} L ${apexX.toFixed(1)} ${GY}`} stroke="var(--lab-axis)" strokeWidth="2.4"/>

          {/* angle arc + θ pill inside the wedge corner */}
          <path d={`M ${(gx0+46).toFixed(1)} ${GY} A 46 46 0 0 0 ${(gx0+46*cosT).toFixed(1)} ${(GY-46*sinT).toFixed(1)}`} fill="none" stroke="var(--amber)" strokeWidth="2.2"/>
          <g transform={`translate(${(gx0+64).toFixed(1)} ${GY-18})`}>
            <rect x="-4" y="-12" width="78" height="22" rx="11" fill="var(--surface)" fillOpacity=".9" stroke="var(--amber)" strokeOpacity=".35"/>
            <text x="35" y="3.6" textAnchor="middle" style={{fontSize:12.5,fontWeight:700,fill:'var(--amber-ink)'}}>θ = {fa(theta,0)}°</text>
          </g>

          {/* block resting on the incline */}
          <g transform={`translate(${bx.toFixed(1)} ${by.toFixed(1)}) rotate(${-theta})`}>
            <rect x={-bw/2+2} y={-bh/2+5} width={bw} height={bh} rx="11" fill="#0f172a" fillOpacity=".14"/>
            <rect x={-bw/2} y={-bh/2} width={bw} height={bh} rx="11" fill="var(--surface)" stroke="var(--blue)" strokeWidth="2.6"/>
            <rect x={-bw/2+7} y={-bh/2+7} width={bw-14} height={bh-14} rx="6" fill={colors.N} fillOpacity=".12"/>
            <circle cx="0" cy="0" r="4.2" fill="var(--blue)"/>
          </g>

          {/* force vectors + pills whose positions are solved to never collide */}
          {vecs.map(vv=>{
            const isComp=vv.id==='gx'||vv.id==='gy';
            const col=colors[vv.id]||'#3B66F5';
            const from=vv.anchor!;
            const arrowEnd=vv.leader
              ? {x:vv.tip.x+(vv.pillX-vv.tip.x)*0.32,y:vv.tip.y+(vv.pillY-vv.tip.y)*0.32}
              : vv.tip;
            return <g key={vv.id}>
              <line x1={from.x.toFixed(1)} y1={from.y.toFixed(1)} x2={arrowEnd.x.toFixed(1)} y2={arrowEnd.y.toFixed(1)}
                stroke={col} strokeWidth={isComp?2.3:3.3} strokeLinecap="round"
                strokeDasharray={isComp?'5 4':undefined}
                markerEnd={vv.leader?undefined:`url(#phyArrow-${vv.id})`}/>
              {vv.leader&&<line x1={vv.tip.x.toFixed(1)} y1={vv.tip.y.toFixed(1)} x2={vv.pillX.toFixed(1)} y2={vv.pillY.toFixed(1)}
                stroke={col} strokeOpacity=".55" strokeWidth="1.2" strokeDasharray="2 3"/>}
              <g transform={`translate(${vv.pillX.toFixed(1)} ${vv.pillY.toFixed(1)})`}>
                <rect x={-vv.pillW/2} y={-vv.pillH/2} width={vv.pillW} height={vv.pillH} rx="10.5" fill="var(--surface)" fillOpacity=".94" stroke={col} strokeOpacity=".5" strokeWidth="1"/>
                <text x="0" y="3.7" textAnchor="middle" style={{fontSize:11.5,fontWeight:700,fill:col}}>{vv.label}</text>
              </g>
            </g>;
          })}

          {/* legend — laid out from the right edge so RTL labels never collide with their swatch */}
          <g transform={`translate(${VB_W - 40} ${VB_H-14})`}>
            {([['#10B981','نیروی عمودی N',false],['#F43F5E','اصطکاک fₖ',false],['#F59E0B','وزن mg',false],['#3B66F5','تجزیهٔ mg',true]] as Array<[string,string,boolean]>).map(([c,lb,d],i)=>
              <g key={lb} transform={`translate(${-i*182} 0)`}>
                <circle cx="0" cy="0" r="4" fill={c}/>
                <text x="-11" y="4" textAnchor="start" direction="rtl" dominantBaseline="middle" style={{fontSize:10.5,fill:'var(--muted)'}}>{lb}</text>
              </g>)}
          </g>
        </svg>
      </div>

      <div className="rng-grid">
        <RangeCard label="زاویه سطح شیب‌دار (θ)" valueText={`${fa(theta,0)}°`} min={10} max={60} step={1} value={theta} onChange={dTheta}/>
        <RangeCard label="ضریب اصطکاک جنبشی (μ)" valueText={fa(mu,2)} min={0} max={0.8} step={0.01} value={mu} onChange={dMu}/>
        <RangeCard label="سرعت اولیه (v₀)" valueText={<span dir="ltr">{ltr(v0,0)} m/s</span>} min={0} max={20} step={1} value={v0} onChange={dV0}/>
      </div>

      <div className="lab-stage-head" style={{marginBottom:8}}>
        <div className="lab-stage-tools">
          <button className="btn btn-mini" onClick={()=>setShowDecomp(s=>!s)} aria-pressed={showDecomp}>
            {showDecomp?<Eye size={13}/>:<EyeOff size={13}/>}نمایش تجزیه نیروها
          </button>
          <Chip label="μg cos θ"><span dir="ltr">{ltr(mu*G*cosT,2)} m/s²</span></Chip>
        </div>
        <Chip label="شتاب a" accent><span dir="ltr">{ltr(a,2)} m/s²</span></Chip>
      </div>

      <div className="graph-pair">
        <div className="graph-card"><strong>سرعت ـ زمان (v-t)</strong>
          <svg viewBox={`0 0 ${W} ${H}`} className="pgx" role="img" aria-label="نمودار سرعت بر حسب زمان">
            <g className="pgx-grid">
              {xTicks.map(tk=><line key={tk.pos} x1={tk.pos} y1={py0} x2={tk.pos} y2={y0}/>)}
              {vTicks.map(tk=><line key={tk.pos} x1={x0} y1={tk.pos} x2={px1} y2={tk.pos}/>)}
            </g>
            <path d={`M ${x0} ${y0} L ${px1} ${y0} M ${x0} ${y0} L ${x0} ${py0-4}`} className="pgx-axis" fill="none"/>
            <text x={(x0 + px1) / 2} y={y0+29} textAnchor="middle" direction="rtl" className="pgx-lab">زمان (ثانیه)</text>
            <text x={px1} y={12} textAnchor="end" className="pgx-lab">v (m/s)</text>
            {xTicks.map(tk=><text key={tk.pos} x={tk.pos} y={y0+14} textAnchor="middle" className="pgx-tick">{tk.label}</text>)}
            {vTicks.map(tk=><text key={tk.pos} x={x0-7} y={tk.pos+3.5} textAnchor="end" className="pgx-tick">{tk.label}</text>)}
            <text x={x0-6} y={y0+3} textAnchor="end" className="pgx-tick">{fa(0)}</text>
            <path d={`${vPath} L ${curX.toFixed(1)} ${y0} L ${x0} ${y0} Z`} className="pgx-area"/>
            <path d={vPath} className="pgx-curve"/>
            <line x1={curX} y1={py0} x2={curX} y2={y0} className="pgx-cursor"/>
            <circle cx={curX} cy={curVY} r="3.6" className="pgx-dot"/>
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
            <text x={(x0 + px1) / 2} y={y0+29} textAnchor="middle" direction="rtl" className="pgx-lab">زمان (ثانیه)</text>
            <text x={px1} y={12} textAnchor="end" className="pgx-lab">x (m)</text>
            {xTicks.map(tk=><text key={tk.pos} x={tk.pos} y={y0+14} textAnchor="middle" className="pgx-tick">{tk.label}</text>)}
            {xTicksY.map(tk=><text key={tk.pos} x={x0-7} y={tk.pos+3.5} textAnchor="end" className="pgx-tick">{tk.label}</text>)}
            <text x={x0-6} y={y0+3} textAnchor="end" className="pgx-tick">{fa(0)}</text>
            <path d={xPath} className="pgx-curve"/>
            <line x1={curX} y1={py0} x2={curX} y2={y0} className="pgx-cursor"/>
            <circle cx={curX} cy={curXY} r="3.6" className="pgx-dot"/>
          </svg>
        </div>
      </div>

      <div className="phy-readout">
        <span>در زمان <strong dir="ltr">{ltr(t,1)} s</strong>:</span>
        <span>سرعت <strong dir="ltr">{ltr(v,2)} m/s</strong></span>
        <span>· جابه‌جایی <strong dir="ltr">{ltr(x,2)} m</strong></span>
        <span style={{marginInlineStart:'auto'}}>مساحت زیر نمودار v-t = جابه‌جایی Δx</span>
      </div>

      <MissionDone show={missionDone} title="ماموریت انجام شد!">
        با μ = <span dir="ltr">{ltr(mu,2)}</span> شتاب منفی شد (μ &gt; tan θ)؛ جسم پس از <span dir="ltr">{ltr(tEnd,2)} s</span> می‌ایستد. مساحت زیر نمودار v-t کوچک‌تر شد و جابه‌جایی به <span dir="ltr">{ltr(x,2)} m</span> رسید.
      </MissionDone>
    </div>
  </section>;
}
