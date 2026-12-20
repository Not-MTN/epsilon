import katex from 'katex';import {safeKatexOptions} from './core';
export function renderSafeMath(input:string){const bounded=String(input).slice(0,2000);try{return katex.renderToString(bounded,{throwOnError:false,...safeKatexOptions,output:'htmlAndMathml'})}catch{return '<span>فرمول در دسترس نیست</span>'}}
