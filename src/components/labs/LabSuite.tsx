'use client';
import dynamic from 'next/dynamic';
import {useState} from 'react';
import {Atom,Network,ChartSpline} from 'lucide-react';

const loading=(topic:string)=><div className="lab-panel" style={{textAlign:'center',padding:'42px 18px',color:'var(--muted)',fontSize:12}}>در حال آماده‌سازی آزمایشگاه {topic}…</div>;
const Physics=dynamic(()=>import('./PhysicsGraphLab'),{ssr:false,loading:()=>loading('فیزیک')});
const Graph=dynamic(()=>import('./GraphTheoryLab'),{ssr:false,loading:()=>loading('گراف')});
const Calculus=dynamic(()=>import('./CalculusFunctionLab'),{ssr:false,loading:()=>loading('حسابان')});

export type LabKey='physics'|'graph'|'calculus';
const TABS:[LabKey,string,string,typeof Atom][]=[
  ['physics','فیزیک • سینماتیک و نمودار','سطح شیب‌دار، نیروها و نمودارهای زندهٔ v-t و x-t',Atom],
  ['graph','گسسته • کارگاه گراف','رأس‌ها، یال‌ها و کشف لم دست‌دادن (Handshaking Lemma)',Network],
  ['calculus','حسابان • تابع و مشتق','خط قاطع، خط مماس و حد مشتق با Δx → ۰',ChartSpline],
];

export default function LabSuite({embedded=false,initial='physics'}:{embedded?:boolean;initial?:LabKey}){
  const [tab,T]=useState<LabKey>(initial);
  const active=embedded?initial:tab;
  return <div className={embedded?'lab-embedded':''}>
    {!embedded&&<div className="lab-tabs" role="tablist" aria-label="آزمایشگاه‌ها">
      {TABS.map(([key,title,desc,Icon])=>
        <button key={key} role="tab" aria-selected={tab===key} className={`lab-tab${tab===key?' active':''}`} onClick={()=>T(key)}>
          <span className="tab-ic"><Icon size={17}/></span>
          <span style={{minWidth:0}}>
            <strong>{title}</strong>
            <small>{desc}</small>
          </span>
        </button>)}
    </div>}
    {active==='physics'?<Physics/>:active==='graph'?<Graph/>:<Calculus/>}
  </div>;
}
