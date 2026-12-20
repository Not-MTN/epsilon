'use client';
import dynamic from 'next/dynamic';
import {useState} from 'react';
import {Atom,Network,ChartSpline} from 'lucide-react';
import {LabModeToggle} from './LabUI';

const loading=(topic:string)=><div className="lab-panel" style={{textAlign:'center',padding:'42px 18px',color:'var(--muted)',fontSize:12}}>در حال آماده‌سازی آزمایشگاه {topic}…</div>;
const Physics=dynamic(()=>import('./PhysicsGraphLab'),{ssr:false,loading:()=>loading('فیزیک')});
const Graph=dynamic(()=>import('./GraphTheoryLab'),{ssr:false,loading:()=>loading('گراف')});
const Calculus=dynamic(()=>import('./CalculusFunctionLab'),{ssr:false,loading:()=>loading('حسابان')});

export type LabKey='physics'|'graph'|'calculus';
const TABS:[LabKey,string,typeof Atom][]=[
  ['physics','فیزیک • سینماتیک',Atom],
  ['graph','گسسته • کارگاه گراف',Network],
  ['calculus','حسابان • مشتق',ChartSpline],
];
const subjectOf=(k:LabKey)=>k==='physics'?'فیزیک':k==='calculus'?'ریاضی':'گسسته';

/** Compact /lab header: title + inline segmented 3-lab switcher + subject badge, then the lab itself. */
export default function LabSuite({embedded=false,initial='physics'}:{embedded?:boolean;initial?:LabKey}){
  const [tab,T]=useState<LabKey>(initial);
  const [mission,M]=useState(true);
  const active=embedded?initial:tab;
  const modeProps=embedded?{}:{mission,onMission:M};
  return <div className={embedded?'lab-embedded':''}>
    {!embedded&&<div className="lab-head">
      <div className="lab-head-title">
        <h1>آزمایشگاه مجازی</h1>
        <span className="chapter-pill" title={`موضوع فعال: ${subjectOf(active)}`}><i /><span>موضوع فعال · {subjectOf(active)}</span></span>
      </div>
      <div className="lab-head-actions">
        <div className="lab-tabs" role="tablist" aria-label="آزمایشگاه‌ها">
          {TABS.map(([key,title,Icon])=>
            <button key={key} type="button" role="tab" aria-selected={tab===key} className={`lab-tab${tab===key?' active':''}`} onClick={()=>T(key)}>
              <span className="tab-ic"><Icon size={14}/></span>
              <span>{title}</span>
            </button>)}
        </div>
        <LabModeToggle compact mission={mission} onChange={v=>{M(v);}}/>
      </div>
    </div>}
    {active==='physics'?<Physics {...modeProps}/>:active==='graph'?<Graph {...modeProps}/>:<Calculus {...modeProps}/>}
  </div>;
}
