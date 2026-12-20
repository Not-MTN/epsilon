export const safeKatexOptions={trust:false,strict:'ignore',maxSize:10,maxExpand:100} as const;
export const toPersianDigits=(value:number|string):string=>String(value).replace(/[0-9]/g,d=>'۰۱۲۳۴۵۶۷۸۹'[Number(d)]);
export const normalizeNumerals=(value:string):string=>value.replace(/[۰-۹]/g,d=>String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d))).replace(/[٠-٩]/g,d=>String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));
export const normalizePersianText=(value:string):string=>normalizeNumerals(value).replace(/[يى]/g,'ی').replace(/ك/g,'ک').replace(/[\u200c\u200f\u200e]/g,' ').replace(/\s+/g,' ').trim().toLowerCase();
export const normalizeVerificationCode=(value:string):string=>normalizeNumerals(value).replace(/\D/g,'').slice(0,5);
export const validateEmail=(value:string):boolean=>/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value.trim());
export const validateUsername=(value:string):boolean=>/^[A-Za-z0-9_]{3,20}$/.test(value);
export const validatePassword=(value:string):boolean=>value.length>=8;
export const scoreNegativeMarking=(correct:number,wrong:number,_blank=0):number=>correct-wrong/3;
export function resolveChapter(chapterId:string|null|undefined,activeTrack:'math'|'bio',items:Array<{id:string;track:'math'|'bio'}>):string{const valid=items.find(c=>c.id===chapterId&&c.track===activeTrack);return valid?.id||items.find(c=>c.track===activeTrack)?.id||''}
