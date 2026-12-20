'use client';
import {useRef,useState} from 'react';
import {LabMission,LabModeToggle,MissionDone,fa,ltr} from './LabUI';

type FnKind='sq'|'cubic'|'sin';
const FNS:Record<FnKind,{label:string;f:(x:number)=>number;d:(x:number)=>number;yMin:number;yMax:number}> = {
  sq:{label:'x²',f:x=>x*x,d:x=>2*x,yMin:-1.1,yMax:7.4},
  cubic:{label:'x³ − 3x',f:x=>x**3-3*x,d:x=>3*x*x-3,yMin:-3.6,yMax:3.6},
  sin:{label:'sin(x)',f:x=>Math.sin(x),d:x=>Math.cos(x),yMin:-1.3,yMax:1.3},
};

const W=540,H=372;
const PAD={l:52,r:22,t:82,b:38};
const clamp=(v:number,min:number,max:number)=>Math.max(min,Math.min(max,v));

export default function CalculusFunctionLab(){
  const [mission,M]=useState(false);
  const [kind,K]=useState<FnKind>('sq');
  const [x0,setX0]=useState(1.2);
  const [dx,setDx]=useState(0.8);
  const [done,DONE]=useState(false);
  const [hint,SH]=useState('دستگیرهٔ آبی را افقی بکشید یا فاصلهٔ Δx را با لغزنده کم کنید.');
  const svgRef=useRef<SVGSVGElement>(null);

  const fn=FNS[kind];
  const xA=clamp(x0,-2.7,2.7);
  const xB=clamp(xA+dx,-2.7,2.7);
  const f=fn.f;
  const df=fn.d;
  const xMin=-3,xMax=3;
  const yMin=fn.yMin,yMax=fn.yMax;
  const px=(x:number)=>PAD.l+((x-xMin)/(xMax-xMin))*(W-PAD.l-PAD.r);
  const py=(y:number)=>PAD.t+(1-(y-yMin)/(yMax-yMin))*(H-PAD.t-PAD.b);
  const unpx=(sx:number)=>xMin+((sx-PAD.l)/(W-PAD.l-PAD.r))*(xMax-xMin);

  const slope=(f(xB)-f(xA))/(xB-xA||1e-9);

  // clip a line y=m(x-xA)+yA to the visible y range
  const clipLine=(yAt:(x:number)=>number)=>{
    const pts:Array<[number,number]>=[];
    const steps=90;
    for(let i=0;i<=steps;i++){
      const x=xMin+(i/steps)*(xMax-xMin);
      const y=yAt(x);
      if(y>=yMin-0.001&&y<=yMax+0.001)pts.push([px(x),py(y)]);
    }
    if(pts.length<2){
      // line is entirely outside the window; show nothing
      return '';
    }
    return pts.map((p,i)=>`${i?'L':'M'} ${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(' ');
  };

  const curve=()=>{
    const pts:string[]=[];
    const steps=160;
    for(let i=0;i<=steps;i++){
      const x=xMin+(i/steps)*(xMax-xMin);
      pts.push(`${i?'L':'M'} ${px(x).toFixed(1)} ${py(f(x)).toFixed(1)}`);
    }
    return pts.join(' ');
  };

  const stepX=[-3,-2,-1,0,1,2,3];
  const yTicks=(()=>{
    const out:number[]=[];
    for(let v=Math.ceil(yMin);v<=Math.floor(yMax);v++)if(v!==0)out.push(v);
    return out;
  })();
  const gridX=Array.from({length:12},(_,i)=>xMin+((xMax-xMin)*i)/12);
  const gridY=Array.from({length:8},(_,i)=>yMin+((yMax-yMin)*i)/8);

  const svgPoint=(ev:React.PointerEvent<SVGSVGElement>)=>{
    const svg=svgRef.current;if(!svg)return {x:0,y:0};
    const r=svg.getBoundingClientRect();
    const sx=(ev.clientX-r.left)*(W/r.width);
    const sy=(ev.clientY-r.top)*(H/r.height);
    return {x:sx,y:sy};
  };

  const dragHandle=(ev:React.PointerEvent<SVGSVGElement>)=>{
    if(!ev.buttons)return;
    const p=svgPoint(ev);
    // only drag when the pointer grabs the handle (or anywhere within 22px of it)
    const hx=px(xA),hy=py(clamp(f(xA),yMin,yMax));
    if(Math.hypot(p.x-hx,p.y-hy)>30)return;
    const sx=clamp(p.x,PAD.l+4,W-PAD.r-4);
    const newX=clamp(unpx(sx),-2.7,2.7);
    setX0(newX);
    DONE(false);
  };

  const missionReady=mission&&done&&Math.abs(dx-0.1)<0.04;

  return <section className="lab-module">
    <div className="lab-topbar">
      <LabModeToggle mission={mission} onChange={v=>{M(v);DONE(false)}}/>
      <p className="lab-hint">دستگیرهٔ آبی را بکشید یا <span dir="ltr">Δx</span> را کم کنید تا خط قاطع به مماس نزدیک شود.</p>
    </div>
    <LabMission mission={mission}>ماموریت: کوچک‌کردن <span dir="ltr">Δx</span> را ببینید و کشف کنید خط قاطع چگونه به مماس نزدیک می‌شود.</LabMission>

    <div className="lab-panel">
      <div className="lab-stage-head">
        <div className="lab-stage-title">
          <span className="demo-tag">حسابان · مشتق</span>
          <h3>شیب مماس در نقطه</h3>
        </div>
        <div className="lab-stage-tools">
          <button className="btn btn-mini" onClick={()=>{setX0(1.2);setDx(0.8);DONE(false);SH('نمای اولیه بازنشانی شد.');}}>بازنشانی نما</button>
        </div>
      </div>

      <div className="calc-stage">
        <svg ref={svgRef} className="calc-plane" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="نمودار تابع، خط قاطع و خط مماس"
          onPointerMove={dragHandle}>
          <defs>
            <clipPath id="calcClip"><rect x={PAD.l} y={PAD.t} width={W-PAD.l-PAD.r} height={H-PAD.t-PAD.b} rx="6"/></clipPath>
            <marker id="calcAxisArrow" markerWidth="8" markerHeight="8" refX="6.5" refY="4" orient="auto">
              <path d="M0 0.7 L7.5 4 L0 7.3 Z" fill="var(--lab-axis)"/>
            </marker>
            <radialGradient id="calcHandleGlow">
              <stop offset="0" stopColor="var(--blue)" stopOpacity=".42"/>
              <stop offset="1" stopColor="var(--blue)" stopOpacity="0"/>
            </radialGradient>
          </defs>

          <rect x={PAD.l} y={PAD.t} width={W-PAD.l-PAD.r} height={H-PAD.t-PAD.b} fill="var(--surface)" opacity=".55"/>

          {/* gridlines */}
          <g className="calc-grid">
            {gridX.map(gx=><line key={`gx-${gx}`} x1={px(gx)} y1={PAD.t} x2={px(gx)} y2={H-PAD.b}/>)}
            {gridY.map(gy=><line key={`gy-${gy}`} x1={PAD.l} y1={py(gy)} x2={W-PAD.r} y2={py(gy)}/>)}
          </g>

          {/* axes with arrows */}
          <line x1={PAD.l} y1={py(0)} x2={W-PAD.r+6} y2={py(0)} className="calc-axis" markerEnd="url(#calcAxisArrow)"/>
          <line x1={px(0)} y1={H-PAD.b+6} x2={px(0)} y2={PAD.t-6} className="calc-axis" markerEnd="url(#calcAxisArrow)"/>
          <text x={W-PAD.r+2} y={py(0)-9} textAnchor="end" style={{fontSize:11,fill:'var(--muted)',fontWeight:700}}>x</text>
          <text x={px(0)-12} y={PAD.t-7} textAnchor="end" style={{fontSize:11,fill:'var(--muted)',fontWeight:700}}>y</text>

          {/* ticks */}
          {stepX.filter(x=>x!==0).map(x=><g key={`tx-${x}`}>
            <line x1={px(x)} y1={py(0)-4} x2={px(x)} y2={py(0)+4} stroke="var(--lab-axis)" strokeWidth="1.2"/>
            <text x={px(x)} y={py(0)+17} textAnchor="middle" className="calc-tick">{fa(x)}</text>
          </g>)}
          {yTicks.map(y=><g key={`ty-${y}`}>
            <line x1={px(0)-4} y1={py(y)} x2={px(0)+4} y2={py(y)} stroke="var(--lab-axis)" strokeWidth="1.2"/>
            <text x={px(0)-8} y={py(y)+3} textAnchor="end" className="calc-tick">{fa(Math.abs(y)<1e-6?0:Number(y.toFixed(1)))}</text>
          </g>)}
          <text x={px(0)-8} y={py(0)+16} textAnchor="end" className="calc-tick">{fa(0)}</text>

          <g clipPath="url(#calcClip)">
            {/* function curve */}
            <path d={curve()} className="calc-curve"/>
            {/* tangent (solid royal blue) */}
            <path d={clipLine(x=>f(xA)+df(xA)*(x-xA))} className="calc-tangent"/>
            {/* secant (dashed amber) */}
            <path d={clipLine(x=>f(xA)+slope*(x-xA))} className="calc-secant"/>
            {/* vertical drop lines from the curve to the axis */}
            <line x1={px(xA)} y1={py(f(xA))} x2={px(xA)} y2={py(0)} stroke="var(--blue)" strokeOpacity=".35" strokeDasharray="3 3"/>
            <line x1={px(xB)} y1={py(f(xB))} x2={px(xB)} y2={py(0)} stroke="var(--amber)" strokeOpacity=".45" strokeDasharray="3 3"/>
          </g>

          {/* points */}
          <circle cx={px(xB)} cy={py(f(xB))} r="5" fill="var(--amber)" stroke="var(--surface)" strokeWidth="2"/>
          <text x={px(xB)+9} y={py(f(xB))-8} style={{fontSize:9.5,fill:'var(--amber-ink)',fontWeight:700}}>x₀ + Δx</text>

          <circle cx={px(xA)} cy={py(f(xA))} r="15" fill="url(#calcHandleGlow)"/>
          <circle cx={px(xA)} cy={py(f(xA))} r="8" fill="var(--blue)" stroke="var(--surface)" strokeWidth="2.6" style={{cursor:'grab'}}
            onPointerDown={ev=>{(ev.currentTarget as SVGCircleElement).setPointerCapture?.(ev.pointerId);}}/>
          <text x={px(xA)} y={Math.max(py(f(xA))-17,PAD.t+2)} textAnchor="middle" style={{fontSize:10,fill:'var(--blue)',fontWeight:800}}>x₀</text>
        </svg>

        {/* floating readout chip (top-left, clear of the curve origin) */}
        <div className="calc-chip" dir="rtl">
          <span>x₀ <b>{ltr(xA,2)}</b></span>
          <span className="chip-em">Δx <b>{ltr(xB-xA,2)}</b></span>
          <span>شیب قاطع <b>{ltr(slope,3)}</b></span>
          <span className="chip-pr">f′(x₀) <b>{ltr(df(xA),3)}</b></span>
        </div>
      </div>

      <div className="calc-controls">
        <div className="calc-pills" role="tablist" aria-label="تابع">
          {(Object.keys(FNS) as FnKind[]).map(k=>
            <button key={k} role="tab" aria-selected={kind===k} className={kind===k?'active':''} onClick={()=>{K(k);DONE(false);SH(`تابع ${FNS[k].label} انتخاب شد.`);}}>{FNS[k].label}</button>)}
        </div>
        <label className="calc-dx">
          <span>فاصلهٔ <span dir="ltr">Δx</span></span>
          <input className="rng" type="range" min={0.02} max={2} step={0.01} value={dx}
            style={{'--p':`${((dx-0.02)/1.98)*100}%`} as React.CSSProperties}
            onChange={e=>{const v=Number(e.target.value);setDx(v);if(v<=0.1)DONE(true);}}/>
          <span className="rng-val" dir="ltr">{ltr(dx,2)}</span>
        </label>
        <span className="rng-val" style={{minWidth:92}} title="x₀ دستگیره">
          x₀ = {ltr(xA,2)}
        </span>
      </div>

      <div className="calc-eq">
        <span>خط قاطع: <b dir="ltr">y − {ltr(f(xA),2)} = {ltr(slope,3)}(x − {ltr(xA,2)})</b></span>
        <span>خط مماس: <b dir="ltr">y − {ltr(f(xA),2)} = {ltr(df(xA),3)}(x − {ltr(xA,2)})</b></span>
        <span style={{color:'var(--muted)'}}>اختلاف شیب‌ها: <b dir="ltr">{ltr(Math.abs(slope-df(xA)),3)}</b></span>
      </div>

      <MissionDone show={missionReady} title="کشف شد!">
        وقتی <span dir="ltr">Δx → ۰</span> می‌شود، شیب خط قاطع (<span dir="ltr">{ltr(slope,3)}</span>) به مشتق دقیق <span dir="ltr">f′({ltr(xA,2)}) = {ltr(df(xA),3)}</span> میل می‌کند و خط قاطع بر خط مماس منطبق می‌شود.
      </MissionDone>
    </div>
  </section>;
}
