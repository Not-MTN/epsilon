'use client';
import {useRef,useState} from 'react';
import {LabMission,LabModeToggle,MissionDone,fa,faLtr} from './LabUI';

type FnKind='sq'|'cubic'|'sin';
const FNS:Record<FnKind,{label:string;f:(x:number)=>number;d:(x:number)=>number;yMin:number;yMax:number}> = {
  sq:{label:'x²',f:x=>x*x,d:x=>2*x,yMin:-1.1,yMax:7.4},
  cubic:{label:'x³ − 3x',f:x=>x**3-3*x,d:x=>3*x*x-3,yMin:-3.6,yMax:3.6},
  sin:{label:'sin(x)',f:x=>Math.sin(x),d:x=>Math.cos(x),yMin:-1.3,yMax:1.3},
};

const W=700,H=420;
const PAD={l:56,r:26,t:46,b:48};
const clamp=(v:number,min:number,max:number)=>Math.max(min,Math.min(max,v));

export default function CalculusFunctionLab(controlled:{mission?:boolean;onMission?:(v:boolean)=>void}={}){
  const [missionLocal,Mlocal]=useState(true);
  const mission=controlled.mission??missionLocal;
  const M=(v:boolean)=>{ if(controlled.onMission) controlled.onMission(v); else Mlocal(v); };
  const controlledMode=controlled.mission!==undefined;
  const [kind,K]=useState<FnKind>('sq');
  const [x0,setX0]=useState(1.2);
  const [dx,setDx]=useState(0.8);
  const [done,DONE]=useState(false);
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
    const pts:Array<[number,number]>=[];const steps=90;
    for(let i=0;i<=steps;i++){
      const x=xMin+(i/steps)*(xMax-xMin);
      const y=yAt(x);
      if(y>=yMin-0.001&&y<=yMax+0.001)pts.push([px(x),py(y)]);
    }
    if(pts.length<2)return '';
    return pts.map((p,i)=>`${i?'L':'M'} ${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(' ');
  };

  const curve=()=>{
    const pts:string[]=[];const steps=180;
    for(let i=0;i<=steps;i++){
      const x=xMin+(i/steps)*(xMax-xMin);
      pts.push(`${i?'L':'M'} ${px(x).toFixed(1)} ${py(f(x)).toFixed(1)}`);
    }
    return pts.join(' ');
  };

  // highlight dot under the active secant zone
  const zoneR=(dx/2)/(xMax-xMin)*(W-PAD.l-PAD.r);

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
    return {x:(ev.clientX-r.left)*(W/r.width),y:(ev.clientY-r.top)*(H/r.height)};
  };

  const dragHandle=(ev:React.PointerEvent<SVGSVGElement>)=>{
    if(!ev.buttons)return;
    const p=svgPoint(ev);
    const hx=px(xA),hy=py(clamp(f(xA),yMin,yMax));
    if(Math.hypot(p.x-hx,p.y-hy)>34)return;
    const sx=clamp(p.x,PAD.l+4,W-PAD.r-4);
    const newX=clamp(unpx(sx),-2.7,2.7);
    setX0(newX);
    DONE(false);
  };

  const missionReady=mission&&done&&Math.abs(dx-0.1)<0.04;

  // --- x₀ + Δx label: pill offset perpendicular to the secant, away from the dashed line
  const bxPx=px(xB),byPx=py(clamp(f(xB),yMin,yMax));
  const axPx=px(xA),ayPx=py(clamp(f(xA),yMin,yMax));
  const sdx=bxPx-axPx,sdy=byPx-ayPx;
  const sl=Math.hypot(sdx,sdy)||1;
  // perpendicular pointing to the upper-right of the secant (screen space Y is down)
  let nx=-sdy/sl,ny=sdx/sl;
  if(ny>0){nx=-nx;ny=-ny;}
  const labelPillW=70,labelPillH=22;
  const labelCx=clamp(bxPx+nx*30, PAD.l+labelPillW/2+2, W-PAD.r-labelPillW/2-2);
  const labelCy=clamp(byPx+ny*30, PAD.t+labelPillH/2+2, H-PAD.b-labelPillH/2-2);
  const labelNx=labelCx+nx*(labelPillW/2+3), labelNy=labelCy+ny*(labelPillH/2+3);
  const aimDot=!Number.isNaN(labelNx)&&!Number.isNaN(labelNy);

  return <section className="lab-module">
    {!controlledMode&&<div className="lab-topbar">
      <LabModeToggle mission={mission} onChange={v=>{M(v);DONE(false)}}/>
    </div>}
    <LabMission mission={mission} title="کشف کنید">
      <span dir="ltr">Δx</span> را کم کنید و ببینید خط قاطع چگونه به خط مماس نزدیک می‌شود.
    </LabMission>

    <div className="lab-panel">
      <div className="lab-stage-head">
        <div className="lab-stage-title">
          <span className="demo-tag">حسابان · مشتق</span>
          <h3>شیب مماس در نقطه</h3>
        </div>
        <div className="lab-stage-tools">
          <button className="btn btn-mini" onClick={()=>{setX0(1.2);setDx(0.8);DONE(false);}}>بازنشانی نما</button>
        </div>
      </div>

      <div className="calc-grid-wrap">
        {/* main: cartesian canvas */}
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
            <text x={W-PAD.r+2} y={py(0)-9} textAnchor="end" direction="ltr" className="calc-axis-lbl">x</text>
            <text x={px(0)-12} y={PAD.t-7} textAnchor="end" direction="ltr" className="calc-axis-lbl">y</text>

            {/* ticks — negatives carry an LRM so the minus always sits on the left */}
            {stepX.filter(x=>x!==0).map(x=>{
              const txt=fa(x);
              return <g key={`tx-${x}`}>
                <line x1={px(x)} y1={py(0)-4} x2={px(x)} y2={py(0)+4} stroke="var(--lab-axis)" strokeWidth="1.2"/>
                <text x={px(x)} y={py(0)+18} textAnchor="middle" direction="ltr" unicodeBidi="isolate" className="calc-tick">{x<0?`\u200E${txt}`:txt}</text>
              </g>;
            })}
            {yTicks.map(y=>{
              const txt=fa(Math.abs(y)<1e-6?0:Number(y.toFixed(1)));
              return <g key={`ty-${y}`}>
                <line x1={px(0)-4} y1={py(y)} x2={px(0)+4} y2={py(y)} stroke="var(--lab-axis)" strokeWidth="1.2"/>
                <text x={px(0)-9} y={py(y)+3.5} textAnchor="end" direction="ltr" unicodeBidi="isolate" className="calc-tick">{y<0?`\u200E${txt}`:txt}</text>
              </g>;
            })}
            <text x={px(0)-9} y={py(0)+18} textAnchor="end" direction="ltr" className="calc-tick">{fa(0)}</text>

            <g clipPath="url(#calcClip)">
              <rect x={px(Math.min(xA,xB))} y={PAD.t} width={Math.abs(px(xB)-px(xA))} height={H-PAD.t-PAD.b} fill="var(--amber)" opacity=".07"/>
              <path d={curve()} className="calc-curve"/>
              <path d={clipLine(x=>f(xA)+df(xA)*(x-xA))} className="calc-tangent"/>
              <path d={clipLine(x=>f(xA)+slope*(x-xA))} className="calc-secant"/>
              <line x1={px(xA)} y1={py(f(xA))} x2={px(xA)} y2={py(0)} stroke="var(--blue)" strokeOpacity=".35" strokeDasharray="3 3"/>
              <line x1={px(xB)} y1={py(f(xB))} x2={px(xB)} y2={py(0)} stroke="var(--amber)" strokeOpacity=".5" strokeDasharray="3 3"/>
            </g>

            {/* x₀ + Δx point + pill label, offset clear of the secant */}
            {aimDot&&<line x1={bxPx} y1={byPx} x2={labelNx} y2={labelNy} stroke="var(--amber)" strokeWidth="1.2" strokeDasharray="2 3" opacity=".8"/>}
            <circle cx={px(xB)} cy={py(clamp(f(xB),yMin,yMax))} r="5.5" fill="var(--amber)" stroke="var(--surface)" strokeWidth="2.2"/>
            <g transform={`translate(${labelCx.toFixed(1)} ${labelCy.toFixed(1)})`}>
              <rect x={-labelPillW/2} y={-labelPillH/2} width={labelPillW} height={labelPillH} rx="11" className="calc-point-pill"/>
              <text x="0" y="4" textAnchor="middle" direction="ltr" unicodeBidi="isolate" className="calc-point-pill-tx">{'x₀ + Δx'}</text>
            </g>

            <circle cx={px(xA)} cy={py(f(xA))} r="16" fill="url(#calcHandleGlow)"/>
            <circle cx={px(xA)} cy={py(f(xA))} r="8.5" fill="var(--blue)" stroke="var(--surface)" strokeWidth="2.6" style={{cursor:'grab'}}
              onPointerDown={ev=>{(ev.currentTarget as SVGCircleElement).setPointerCapture?.(ev.pointerId);}}/>
            <text x={px(xA)} y={Math.max(py(f(xA))-19,PAD.t+10)} textAnchor="middle" direction="ltr" className="calc-x0-lbl">x₀</text>
          </svg>
        </div>

        {/* side panel: controls + readout + equations */}
        <div className="calc-side">
          <div className="calc-controls">
            <div className="calc-pills" role="tablist" aria-label="تابع">
              {(Object.keys(FNS) as FnKind[]).map(k=>
                <button key={k} role="tab" aria-selected={kind===k} className={kind===k?'active':''} onClick={()=>{K(k);DONE(false);}}>{FNS[k].label}</button>)}
            </div>
            <label className="calc-dx">
              <span>فاصلهٔ <span dir="ltr">Δx</span></span>
              <input className="rng" type="range" min={0.02} max={2} step={0.01} value={dx}
                style={{'--p':`${((dx-0.02)/1.98)*100}%`} as React.CSSProperties}
                onChange={e=>{const v=Number(e.target.value);setDx(v);if(v<=0.1)DONE(true);}}/>
              <span className="rng-val" dir="ltr">{faLtr(dx,2)}</span>
            </label>
            <div className="calc-x0">
              <span>نقطهٔ تماس</span>
              <b>{'x₀ = '}{faLtr(xA,2)}</b>
            </div>
          </div>

          <div className="calc-chip" dir="rtl">
            <span><span dir="ltr">x₀</span><b dir="ltr">{faLtr(xA,2)}</b></span>
            <span className="chip-em"><span dir="ltr">Δx</span><b dir="ltr">{faLtr(xB-xA,2)}</b></span>
            <span>شیب قاطع<b dir="ltr">{faLtr(slope,3)}</b></span>
            <span className="chip-pr"><span dir="ltr">f′(x₀)</span><b dir="ltr">{faLtr(df(xA),3)}</b></span>
          </div>

          <div className="calc-eq">
            <span><small>خط قاطع:</small><b dir="ltr">y − {faLtr(f(xA),2)} = {faLtr(slope,3)}(x − {faLtr(xA,2)})</b></span>
            <span><small>خط مماس:</small><b dir="ltr">y − {faLtr(f(xA),2)} = {faLtr(df(xA),3)}(x − {faLtr(xA,2)})</b></span>
            <span><small>اختلاف شیب‌ها:</small><b dir="ltr">{faLtr(Math.abs(slope-df(xA)),3)}</b></span>
          </div>
        </div>
      </div>

      <MissionDone show={missionReady} title="کشف شد!">
        وقتی <span dir="ltr">Δx → ۰</span> می‌شود، شیب خط قاطع (<span dir="ltr">{faLtr(slope,3)}</span>) به مشتق دقیق <span dir="ltr">{'f′('}{faLtr(xA,2)}{') = '}{faLtr(df(xA),3)}</span> میل می‌کند و خط قاطع بر خط مماس منطبق می‌شود.
      </MissionDone>
    </div>
  </section>;
}
