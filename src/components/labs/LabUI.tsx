'use client';
import type {CSSProperties,ReactNode} from 'react';
import {Target,CircleCheck} from 'lucide-react';
import {toPersianDigits} from '@/lib/persian';

const minus=(s:string)=>s.replace('-','−');

/** Format a number with Persian digits (and an optional minus sign). */
export const fa=(value:number|string,digits=0):string=>{
  if(typeof value==='string'){
    const n=Number(value);
    if(value.trim()!==''&&Number.isFinite(n))return toPersianDigits(minus(n.toFixed(digits)));
    return toPersianDigits(value);
  }
  return Number.isFinite(value)?toPersianDigits(minus(value.toFixed(digits))):'—';
};

/** Format a number as a Latin/physics value for <span dir="ltr">. */
export const ltr=(value:number|string,digits=0):string=>{
  const n=typeof value==='number'?value:Number(value);
  return Number.isFinite(n)?minus(n.toFixed(digits)):String(value);
};

export function LabModeToggle({mission,onChange}:{mission:boolean;onChange:(mission:boolean)=>void}){
  return <div className="seg-toggle" role="tablist" aria-label="حالت آزمایشگاه">
    <button role="tab" aria-selected={!mission} className={!mission?'active':''} onClick={()=>onChange(false)}>ماموریت آموزشی (کتاب درسی)</button>
    <button role="tab" aria-selected={mission} className={mission?'active':''} onClick={()=>onChange(true)}>آزمایش آزاد</button>
  </div>;
}

export function LabMission({mission,children}:{mission:boolean;children:ReactNode}){
  if(!mission)return null;
  return <p className="lab-mission"><Target size={14}/><span>{children}</span></p>;
}

export function MissionDone({show,title,children}:{show:boolean;title:string;children:ReactNode}){
  if(!show)return null;
  return <div className="mission-done" role="status" aria-live="polite"><CircleCheck size={17}/><div><strong>{title}</strong>{children}</div></div>;
}

export function Chip({label,children,accent=false}:{label:string;children:ReactNode;accent?:boolean}){
  return <span className={`lab-chip${accent?' accent':''}`}>{label}<b>{children}</b></span>;
}

export function RangeCard({label,valueText,min,max,step,value,onChange}:{label:ReactNode;valueText:ReactNode;min:number;max:number;step:number;value:number;onChange:(v:number)=>void}){
  const pct=max>min?Math.max(0,Math.min(100,((value-min)/(max-min))*100)):0;
  return <label className="rng-card">
    <span className="rng-head"><span>{label}</span><span className="rng-val">{typeof valueText==='string'?<span dir="ltr">{valueText}</span>:valueText}</span></span>
    <input className="rng" type="range" min={min} max={max} step={step} value={value}
      style={{'--p':`${pct}%`} as CSSProperties}
      onChange={e=>onChange(Number(e.target.value))}/>
  </label>;
}
