'use client';
import {useRef,useState} from 'react';
import {Plus,Shuffle,Trash2,MousePointer2} from 'lucide-react';
import {LabMission,LabModeToggle,MissionDone,fa} from './LabUI';
import {isConnected,isCycleGraph,oddVertexCount,degreeSum} from '@/lib/labPhysics';

const CHALLENGES=[
  {id:0,title:'گراف ۵ رأسی با مجموع درجه ۱۰',goal:'پنج رأس بساز و یال‌ها را طوری وصل کن که مجموع درجه‌ها دقیقاً ۱۰ شود.'},
  {id:1,title:'چرخه: همه درجه‌ها ۲',goal:'گرافی متصل بساز که همهٔ رأس‌هایش درجهٔ ۲ داشته باشند (یک حلقه).'},
  {id:2,title:'پیش‌بینی: تعداد رأس‌های فرد',goal:'پیش از ساختن، پیش‌بینی کن: آیا می‌توان گرافی ساخت که دقیقاً ۳ رأس با درجهٔ فرد داشته باشد؟'},
] as const;

type Pt={x:number;y:number};
const LABELS='ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const W=600,H=380,R=22,MIN_D=64,EDGE_D=96;

const SAMPLE:Pt[]=[
  {x:110,y:96},{x:280,y:74},{x:450,y:108},
  {x:404,y:272},{x:240,y:300},{x:100,y:238},{x:280,y:188},
];
const SAMPLE_EDGES:[number,number][]=[[0,1],[1,2],[1,6],[2,6],[2,3],[3,4],[4,5],[5,0],[5,6],[3,6]];

const clamp=(x:number,min:number,max:number)=>Math.max(min,Math.min(max,x));

export default function GraphTheoryLab(controlled:{mission?:boolean;onMission?:(v:boolean)=>void}={}){
  const [missionLocal,Mlocal]=useState(true);
  const mission=controlled.mission??missionLocal;
  const M=(v:boolean)=>{ if(controlled.onMission) controlled.onMission(v); else Mlocal(v); };
  const controlledMode=controlled.mission!==undefined;
  const [vertices,V]=useState<Pt[]>(SAMPLE);
  const [edges,E]=useState<[number,number][]>(SAMPLE_EDGES);
  const [picked,P]=useState<number|null>(null);
  const [drag,G]=useState<number|null>(null);
  const movedRef=useRef(false);
  const [done,DONE]=useState(false);
  const [ch,CH]=useState(0);
  const [pred,PRED]=useState<null|'yes'|'no'>(null);
  const svgRef=useRef<SVGSVGElement>(null);

  const degree=vertices.map((_,i)=>edges.filter(e=>e[0]===i||e[1]===i).length);
  const sumDeg=degree.reduce((a,b)=>a+b,0);
  const oddIndices=degree.map((d,i)=>d%2?i:-1).filter(i=>i>=0);
  const oddCount=oddIndices.length;
  const connectedNow=isConnected(vertices.length,edges);
  const challengeOk=ch===0?(vertices.length===5&&degreeSum(degree)===10):ch===1?isCycleGraph(vertices.length,degree,connectedNow):(pred==='no'&&oddVertexCount(degree)%2===0);

  const toSvg=(ev:{clientX:number;clientY:number})=>{
    const svg=svgRef.current;
    if(!svg)return {x:W/2,y:H/2};
    const r=svg.getBoundingClientRect();
    const scale=Math.min(r.width/W,r.height/H)||1;
    const offX=(r.width-W*scale)/2,offY=(r.height-H*scale)/2;
    return {x:clamp((ev.clientX-r.left-offX)/scale,34,W-34),y:clamp((ev.clientY-r.top-offY)/scale,34,H-34)};
  };

  const hasEdge=(i:number,j:number)=>edges.some(e=>(e[0]===i&&e[1]===j)||(e[0]===j&&e[1]===i));
  const toggleEdge=(i:number,j:number)=>{
    if(i===j)return;
    E(es=>hasEdge(i,j)?es.filter(e=>!(e.includes(i)&&e.includes(j))):[...es,[i,j]]);
  };

  const addVertex=()=>{
    if(vertices.length>=LABELS.length)return;
    // pick the emptiest spot in the canvas
    let best={x:W/2,y:H/2},bestScore=-1;
    const segDist=(px:number,py:number,a:Pt,b:Pt)=>{
      const vx=b.x-a.x,vy=b.y-a.y;
      const t=clamp(((px-a.x)*vx+(py-a.y)*vy)/((vx*vx+vy*vy)||1),0,1);
      return Math.hypot(px-(a.x+t*vx),py-(a.y+t*vy));
    };
    for(let gx=64;gx<=W-64;gx+=38){
      for(let gy=64;gy<=H-64;gy+=38){
        let score=Infinity,ok=true;
        for(const v of vertices){
          const dd=Math.hypot(v.x-gx,v.y-gy);
          if(dd<MIN_D){ok=false;break;}
          score=Math.min(score,dd);
        }
        if(!ok)continue;
        for(const e of edges){
          const a=vertices[e[0]],b=vertices[e[1]];
          if(!a||!b)continue;
          const ed=segDist(gx,gy,a,b);
          if(ed<EDGE_D){ok=false;break;}
          score=Math.min(score,ed);
        }
        if(ok&&score>bestScore){bestScore=score;best={x:gx,y:gy};}
      }
    }
    V(vs=>[...vs,best]);
    SH(`رأس ${LABELS[vertices.length]} اضافه شد؛ حالا دو رأس را انتخاب کنید تا یال بسازید.`);
  };

  const addAt=(p:Pt)=>{
    if(vertices.length>=LABELS.length)return;
    if(vertices.some(v=>Math.hypot(v.x-p.x,v.y-p.y)<MIN_D))return;
    V(vs=>[...vs,p]);
    SH('رأسی جدید با کلیک روی فضای خالی اضافه شد.');
  };

  const loadSample=()=>{
    V(SAMPLE);E(SAMPLE_EDGES.map(e=>[...e] as [number,number]));P(null);DONE(false);
    SH('گراف نمونه با ۷ رأس و ۱۰ یال بارگذاری شد.');
  };
  const clearAll=()=>{
    V([]);E([]);P(null);DONE(false);
    SH('فضای کار پاک شد؛ روی فضای خالی کلیک کنید تا رأس اضافه شود.');
  };
  const shuffle=()=>{
    V(vs=>vs.map(()=>({x:60+Math.random()*(W-120),y:60+Math.random()*(H-120)})));
  };

  const checkOdd=()=>{
    if(vertices.length<2||edges.length<1)return;
    DONE(true);
  };

  const handleVertexClick=(i:number)=>{
    if(picked===null){
      P(i);
      SH(`رأس ${LABELS[i]} انتخاب شد؛ رأس دوم را برای ساخت یا حذف یال انتخاب کنید.`);
    }else if(picked===i){
      P(null);
      SH('انتخاب لغو شد.');
    }else{
      toggleEdge(picked,i);
      SH(`یال بین ${LABELS[picked]} و ${LABELS[i]} تغییر کرد.`);
      P(null);
    }
  };

  const pointerDown=(i:number,ev:React.PointerEvent<SVGGElement>)=>{
    ev.stopPropagation();
    (ev.currentTarget as SVGGElement).setPointerCapture?.(ev.pointerId);
    movedRef.current=false;
    G(i);
  };
  const pointerMove=(ev:React.PointerEvent<SVGSVGElement>)=>{
    if(drag===null)return;
    const p=toSvg(ev);
    const cur=vertices[drag];
    if(cur&&Math.hypot(p.x-cur.x,p.y-cur.y)>4)movedRef.current=true;
    if(!movedRef.current)return;
    V(vs=>vs.map((q,idx)=>idx===drag?p:q));
  };
  const pointerUp=()=>{
    if(drag===null)return;
    const wasMoved=movedRef.current;
    G(null);
    if(wasMoved){SH('رأس جابه‌جا شد.');setTimeout(()=>{movedRef.current=false},0);}
  };

  const SH=(_msg:string)=>{};
  return <section className="lab-module">
    {!controlledMode&&<div className="lab-topbar">
      <LabModeToggle mission={mission} labels={['چالش کشف','کارگاه آزاد']} onChange={v=>{M(v);DONE(false)}}/>
    </div>}
    <LabMission mission={mission} title="چالش کشف">
      با کلیک روی فضای خالی رأس بسازید و با انتخاب دو رأس پشت‌سرهم، یال بکشید یا حذف کنید. هر چالش را با ساختن گراف حل کنید.
    </LabMission>
    {mission&&<div className="gt-challenges" role="tablist" aria-label="چالش‌ها">
      {CHALLENGES.map(c=><button key={c.id} type="button" role="tab" aria-selected={ch===c.id} className={`gt-ch${ch===c.id?' active':''}`} onClick={()=>{CH(c.id);PRED(null);DONE(false);}}>
        <span className="gt-ch-n">{fa(c.id+1)}</span><span>{c.title}</span>
      </button>)}
    </div>}
    {mission&&<p className="gt-goal"><b>هدف:</b> {CHALLENGES[ch].goal}</p>}
    {mission&&ch===2&&pred===null&&<div className="gt-pred" role="group" aria-label="پیش‌بینی">
      <button type="button" onClick={()=>PRED('yes')}>بله، می‌شود</button>
      <button type="button" onClick={()=>PRED('no')}>خیر، نمی‌شود</button>
    </div>}
    {mission&&ch===2&&pred!==null&&<p className={`gt-feedback ${pred==='no'?'ok':'bad'}`}>{pred==='no'
      ?'درست! مجموع درجه‌ها همیشه زوج است، پس تعداد رأس‌های فرد نیز باید زوج باشد. گراف فعلی را بررسی کن.'
      :'نه؛ به یال‌ها فکر کن: هر یال به دو رأس یک واحد درجه می‌دهد. گراف را بساز و ببین.'}</p>}

    <div className="lab-panel">
      <div className="gt-toolbar">
        <button className="btn btn-mini btn-primary" onClick={addVertex}><Plus size={13}/>افزودن رأس</button>
        <button className="btn btn-mini" onClick={loadSample}><Shuffle size={13}/>گراف نمونه</button>
        <button className="btn btn-mini" onClick={shuffle}><Shuffle size={13}/>چیدمان تصادفی</button>
        <button className="btn btn-mini" onClick={clearAll}><Trash2 size={13}/>پاک‌سازی</button>
        {mission&&<button className="btn btn-mini" onClick={()=>{if(challengeOk)DONE(true);else checkOdd();}}><MousePointer2 size={13}/>بررسی چالش</button>}
        <div className="gt-legend" style={{marginInlineStart:'auto'}}>
          <span><i style={{background:'var(--blue)'}}/>درجهٔ زوج</span>
          <span><i style={{background:'var(--amber)'}}/>درجهٔ فرد</span>
        </div>
      </div>

      <div className="gt-stage">
        <svg ref={svgRef} viewBox={`0 0 ${W} ${H}`} role="application" aria-label="فضای تعاملی گراف"
          onPointerMove={pointerMove} onPointerUp={pointerUp} onPointerCancel={pointerUp}
          onClick={ev=>{if(ev.target===ev.currentTarget){const p=toSvg(ev);addAt(p);}}}>
          {/* edges */}
          {edges.map(([a,b],i)=>{
            const pa=vertices[a],pb=vertices[b];
            if(!pa||!pb)return null;
            const isHot=picked===a||picked===b||drag===a||drag===b;
            return <line key={`${a}-${b}-${i}`} x1={pa.x} y1={pa.y} x2={pb.x} y2={pb.y} className={`gt-edge${isHot?' hot':''}`}/>;
          })}

          {/* vertices */}
          {(()=>{const badgeBoxes:{x:number;y:number;w:number;h:number}[]=[];return vertices.map((p,i)=>{
            const deg=degree[i];
            const isOdd=deg%2===1;
            const label=LABELS[i];
            // pick the badge slot (8 directions) with the most clearance from edges & other vertices
            const bw=58,bh=19;
            const segDist=(px2:number,py2:number,a:Pt,b:Pt)=>{
              const vx=b.x-a.x,vy=b.y-a.y;
              const t=clamp(((px2-a.x)*vx+(py2-a.y)*vy)/((vx*vx+vy*vy)||1),0,1);
              return Math.hypot(px2-(a.x+t*vx),py2-(a.y+t*vy));
            };
            let bestPos={x:p.x,y:p.y+34},bestScore=-1;
            for(let k=0;k<12;k++){
              const ang=(k*30+15)*Math.PI/180;
              const cx=clamp(p.x+Math.cos(ang)*(R+bw/2+10),bw/2+8,W-bw/2-8);
              const cy=clamp(p.y+Math.sin(ang)*(R+bh/2+14),bh/2+8,H-bh/2-8);
              // must stay outside every vertex circle
              let ok=true,score=Infinity;
              for(let j=0;j<vertices.length;j++){
                if(j===i)continue;
                const dd=Math.hypot(vertices[j].x-cx,vertices[j].y-cy);
                if(dd<R+bw/2+8){ok=false;break;}
                score=Math.min(score,dd);
              }
              if(!ok)continue;
              for(const [a,b] of edges){
                const pa=vertices[a],pb=vertices[b];
                if(!pa||!pb)continue;
                if(a===i||b===i)continue;
                const ed=segDist(cx,cy,pa,pb);
                if(ed<bw/2+6){ok=false;break;}
                score=Math.min(score,ed);
              }
              for(const other of badgeBoxes){
                if(!(cx+bw/2+4<other.x-other.w/2||other.x+other.w/2+4<cx-bw/2||cy+bh/2+4<other.y-other.h/2||other.y+other.h/2+4<cy-bh/2)){ok=false;break;}
              }
              if(!ok)continue;
              if(score>bestScore){bestScore=score;bestPos={x:cx,y:cy};}
            }
            badgeBoxes.push({x:bestPos.x,y:bestPos.y,w:bw,h:bh});
            return <g key={i} className={`gt-vertex${isOdd?' odd':''}${picked===i?' picked':''}`}
              transform={`translate(${p.x} ${p.y})`}
              onPointerDown={ev=>pointerDown(i,ev)}
              onClick={ev=>{ev.stopPropagation();if(movedRef.current){movedRef.current=false;return;}handleVertexClick(i);}}
              role="button" tabIndex={0} aria-label={`رأس ${label}، درجه ${fa(deg)}`}
              onKeyDown={ev=>{if(ev.key==='Enter'||ev.key===' '){ev.preventDefault();handleVertexClick(i);}}}>
              <circle r={R+13} className="halo"/>
              <circle r={R+1.5} cy="3" fill="var(--ink)" fillOpacity=".12"/>
              <circle r={R} className="body"/>
              <text x="0" y="5" textAnchor="middle" className="lbl">{label}</text>
              <g transform={`translate(${(bestPos.x-p.x).toFixed(1)} ${(bestPos.y-p.y).toFixed(1)})`}>
                <rect x={-bw/2} y={-bh/2} width={bw} height={bh} rx="9.5" className="deg-bg"/>
                <text x="0" y="3.4" textAnchor="middle" className="deg-tx">درجه = {fa(deg)}</text>
              </g>
            </g>;
          })})()}

          {vertices.length===0&&<g pointerEvents="none">
            <text x={W/2} y={H/2-8} textAnchor="middle" style={{fontSize:13,fill:'var(--muted)'}}>فضای کار خالی است</text>
            <text x={W/2} y={H/2+14} textAnchor="middle" style={{fontSize:11,fill:'var(--muted)'}}>روی فضای خالی کلیک کنید تا رأس اضافه شود</text>
          </g>}
        </svg>
      </div>

      <div className="handshake">
        <div className="hs-eq">
          مجموع درجه‌ها = <b>{fa(sumDeg)}</b>
          <span>=</span>
          <span dir="ltr">۲ × {fa(edges.length)}</span>
          <span>=</span>
          <b>{fa(2*edges.length)}</b>
          <span>{sumDeg===2*edges.length?'✓ برقرار است':'—'}</span>
        </div>
        <span className={`hs-odd${oddCount%2===1?' warn':''}`}>رأس‌های با درجهٔ فرد: {fa(oddCount)} {oddCount%2===0?'· زوج ✓':'· باید زوج باشد!'}</span>
      </div>

      <MissionDone show={mission&&done&&challengeOk} title="چالش حل شد!">
        در این گراف <span dir="ltr">{fa(vertices.length)}</span> رأس و <span dir="ltr">{fa(edges.length)}</span> یال داریم؛ مجموع درجه‌ها <span dir="ltr">{fa(sumDeg)}</span> برابر <span dir="ltr">۲ × {fa(edges.length)}</span> است و تعداد رأس‌های فرد (<span dir="ltr">{fa(oddCount)}</span>) همیشه زوج است — چون هر یال دو سر دارد و سهم آن در مجموع درجه‌ها ۲ است.
      </MissionDone>
    </div>
  </section>;
}
