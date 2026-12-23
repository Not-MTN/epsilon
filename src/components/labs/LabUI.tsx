'use client';
import {createContext,useContext,useEffect} from 'react';
import type {CSSProperties,ReactNode} from 'react';
import {recordLabCompletion} from '@/lib/progress';
import {Target,CircleCheck} from 'lucide-react';
import {toPersianDigits} from '@/lib/persian';

const MINUS='\u2212';
const minus=(s:string)=>s.replace('-',MINUS);

/** Format a number with Persian digits (and an explicit Unicode minus sign). */
export const fa=(value:number|string,digits=0):string=>{
  if(typeof value==='string'){
    const n=Number(value);
    if(value.trim()!==''&&Number.isFinite(n))return toPersianDigits(minus(n.toFixed(digits)));
    return toPersianDigits(value);
  }
  return Number.isFinite(value)?toPersianDigits(minus(value.toFixed(digits))):'—';
};

/** Persian digits for an LTR-isolated span (`dir="ltr"`), e.g. `t = ۱.۱۵ s`. */
export const faLtr=(value:number|string,digits=0):string=>fa(value,digits);

/** Persian digits with an LRM prefix so negative ticks read `−۳` (minus on the left) inside SVG. */
export const faSigned=(value:number,digits=0):string=>{
  if(!Number.isFinite(value))return '—';
  const txt=fa(value,digits);
  return value<0?`\u200E${txt}`:txt;
};

/** Format a number as Latin digits for `<span dir="ltr">` (axis math labels, equations). */
export const ltr=(value:number|string,digits=0):string=>{
  const n=typeof value==='number'?value:Number(value);
  return Number.isFinite(n)?minus(n.toFixed(digits)):String(value);
};

/** Persian-digit math text with a leading LRM, for `<text direction="ltr">` in SVG. */
export const svgMath=(text:string):string=>`\u200E${text}`;

export function LabModeToggle({mission,onChange,compact=false,labels=['ماموریت آموزشی','آزمایش آزاد']}:{mission:boolean;onChange:(mission:boolean)=>void;compact?:boolean;labels?:[string,string]}){
  return <div className={`seg-toggle${compact?' compact':''}`} role="tablist" aria-label="حالت آزمایشگاه">
    <button role="tab" aria-selected={mission} className={mission?'active':''} onClick={()=>onChange(true)}>{labels[0]}</button>
    <button role="tab" aria-selected={!mission} className={!mission?'active':''} onClick={()=>onChange(false)}>{labels[1]}</button>
  </div>;
}

export function LabMission({mission,title='ماموریت',children}:{mission:boolean;title?:string;children:ReactNode}){
  if(!mission)return null;
  return <p className="lab-mission"><Target size={14}/><span><b>{title}:</b>{children}</span></p>;
}

/** Lab workspace provides the experiment id so completions are stored per experiment. */
export const LabExpContext = createContext<string | null>(null);

export function MissionDone({show,title,children}:{show:boolean;title:string;children:ReactNode}){
  const expId = useContext(LabExpContext);
  useEffect(() => {
    if (show && expId) void recordLabCompletion(expId);
  }, [show, expId]);
  if(!show)return null;
  return <div className="mission-done" role="status" aria-live="polite"><CircleCheck size={17}/><div><strong>{title}</strong>{children}</div></div>;
}

export function Chip({label='',children,accent=false,value}:{label?:string;children?:ReactNode;accent?:boolean;value?:string}){
  return <span className={`lab-chip${accent?' accent':''}`}>
    {value
      ? <span dir="ltr" className="lab-chip-val">{value}</span>
      : <>{label}<b>{children}</b></>}
  </span>;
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
