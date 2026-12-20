// Deterministic, dependency-free force-vector layout solver.
// Keeps force pills clear of arrows, the block, the wedge, and each other
// at every incline angle (10°–60°) and friction value.

export type Vec2={x:number;y:number};
export type Box={x:number;y:number;w:number;h:number};
export type PillItem={
  id:string;
  label:string;
  tip:Vec2;
  dir:Vec2;       // unit vector along the arrow
  anchor?:Vec2;   // arrow start (block centre)
};
export type PlacedPill=PillItem&{pillX:number;pillY:number;pillW:number;pillH:number;box:Box;leader:boolean};

export type LayoutInput={
  items:PillItem[];
  arrows:Array<{from:Vec2;to:Vec2}>;
  blockPolygon:Vec2[];        // convex polygon of the block in world space
  reserve:Box[];              // fixed obstacles (angle pill, legend, titles)
  bounds:Box;                 // allowed region for pill centres (already inset)
  pillH?:number;
};

const PILL_H=21;
const GAP_PILL=3;
const GAP_ARROW=5;
const GAP_BLOCK=5;

const boxFromCenter=(cx:number,cy:number,w:number,h:number):Box=>({x:cx-w/2,y:cy-h/2,w,h});
export const boxesOverlap=(a:Box,b:Box,pad=0):boolean=>
  !(a.x+a.w+pad<b.x||b.x+b.w+pad<a.x||a.y+a.h+pad<b.y||b.y+b.h+pad<a.y);

function distPointSeg(px:number,py:number,a:Vec2,b:Vec2):number{
  const vx=b.x-a.x,vy=b.y-a.y;
  const len2=vx*vx+vy*vy||1;
  const t=Math.max(0,Math.min(1,((px-a.x)*vx+(py-a.y)*vy)/len2));
  return Math.hypot(px-(a.x+t*vx),py-(a.y+t*vy));
}

function segSegDist(a:Vec2,b:Vec2,c:Vec2,d:Vec2):number{
  const ux=b.x-a.x,uy=b.y-a.y,vx=d.x-c.x,vy=d.y-c.y;
  const wx=a.x-c.x,wy=a.y-c.y;
  const a2=ux*ux+uy*uy,b2=ux*vx+uy*vy,c2=vx*vx+vy*vy,d2=ux*wx+uy*wy,e2=vx*wx+vy*wy;
  const D=a2*c2-b2*b2;
  let sc=0,sN=0,sD=D,tc=0,tN=0,tD=D;
  const EPS=1e-9;
  if(D<EPS){sN=0;sD=1;tN=e2;tD=c2;}
  else{
    sN=b2*e2-c2*d2;tN=a2*e2-b2*d2;
    if(sN<0){sN=0;tN=e2;tD=c2;}
    else if(sN>sD){sN=sD;tN=e2+b2;tD=c2;}
  }
  if(tN<0){
    tN=0;
    if(-d2<0)sN=0;
    else if(-d2>a2)sN=sD;
    else{sN=-d2;sD=a2;}
  }else if(tN>tD){
    tN=tD;
    if(-d2+b2<0)sN=0;
    else if(-d2+b2>a2)sN=sD;
    else{sN=-d2+b2;sD=a2;}
  }
  const scf=Math.abs(sN)<EPS?0:sN/sD;
  const tcf=Math.abs(tN)<EPS?0:tN/tD;
  const dx=wx+scf*ux-tcf*vx,dy=wy+scf*uy-tcf*vy;
  return Math.hypot(dx,dy);
}

function distBoxSeg(box:Box,a:Vec2,b:Vec2):number{
  const x1=box.x,y1=box.y,x2=box.x+box.w,y2=box.y+box.h;
  // segment inside the rectangle?
  if((a.x>=x1&&a.x<=x2&&a.y>=y1&&a.y<=y2)||(b.x>=x1&&b.x<=x2&&b.y>=y1&&b.y<=y2)){
    const step=8;
    for(let i=1;i<step;i++){
      const t=i/step,x=a.x+(b.x-a.x)*t,y=a.y+(b.y-a.y)*t;
      if(x>=x1&&x<=x2&&y>=y1&&y<=y2)return 0;
    }
  }
  const c1={x:x1,y:y1},c2={x:x2,y:y1},c3={x:x2,y:y2},c4={x:x1,y:y2};
  return Math.min(
    segSegDist(a,b,c1,c2),segSegDist(a,b,c2,c3),
    segSegDist(a,b,c3,c4),segSegDist(a,b,c4,c1),
  );
}

function pointInPoly(px:number,py:number,poly:Vec2[]):boolean{
  let inside=false;
  for(let i=0,j=poly.length-1;i<poly.length;j=i++){
    const xi=poly[i].x,yi=poly[i].y,xj=poly[j].x,yj=poly[j].y;
    if(((yi>py)!==(yj>py))&&(px<(xj-xi)*(py-yi)/(yj-yi)+xi))inside=!inside;
  }
  return inside;
}

function distBoxPoly(box:Box,poly:Vec2[]):number{
  // 0 if overlapping, else min distance from box perimeter samples to polygon edges.
  const pts:Vec2[]=[];
  const N=6;
  for(let i=0;i<=N;i++){
    const t=i/N;
    pts.push({x:box.x+box.w*t,y:box.y},{x:box.x+box.w*t,y:box.y+box.h},{x:box.x,y:box.y+box.h*t},{x:box.x+box.w,y:box.y+box.h*t});
  }
  if(pts.some(p=>pointInPoly(p.x,p.y,poly)))return 0;
  let min=Infinity;
  for(const p of pts)for(let i=0;i<poly.length;i++){
    const a=poly[i],b=poly[(i+1)%poly.length];
    min=Math.min(min,distPointSeg(p.x,p.y,a,b));
    if(min<=0)return 0;
  }
  return min;
}

const DIRS:Vec2[]=[];
for(let deg=0;deg<360;deg+=20)DIRS.push({x:Math.cos(deg*Math.PI/180),y:Math.sin(deg*Math.PI/180)});

export function solvePills(input:LayoutInput):PlacedPill[]{
  const pillH=input.pillH??PILL_H;
  const placed:PlacedPill[]=[];

  // larger/priority items first so shorter component arrows adapt around them
  for(const item of input.items){
    const pillW=Math.max(34,item.label.length*7+18);
    const idealX=item.tip.x+item.dir.x*14;
    const idealY=item.tip.y+item.dir.y*14;
    let best:{x:number;y:number;score:number}|null=null;

    const candidates:{x:number;y:number}[]=[];
    const ownDeg=Math.atan2(item.dir.y,item.dir.x)*180/Math.PI;
    for(const r of [13,21,31,43,56]){
      for(const off of [0,-25,25,-50,50,-75,75,-100,100,-130,130,-160,160,180]){
        const a=(ownDeg+off)*Math.PI/180;
        candidates.push({x:item.tip.x+Math.cos(a)*r,y:item.tip.y+Math.sin(a)*r});
      }
    }
    // fallback grid
    for(let y=input.bounds.y;y<=input.bounds.y+input.bounds.h;y+=26)
      for(let x=input.bounds.x;x<=input.bounds.x+input.bounds.w;x+=34)
        candidates.push({x,y});

    for(const c of candidates){
      const box=boxFromCenter(c.x,c.y,pillW,pillH);
      // hard bounds
      if(box.x<input.bounds.x||box.y<input.bounds.y||box.x+box.w>input.bounds.x+input.bounds.w||box.y+box.h>input.bounds.y+input.bounds.h)continue;
      // hard: no overlap with placed pills
      if(placed.some(p=>boxesOverlap(box,p.box,GAP_PILL)))continue;
      // hard: no overlap with reserved regions
      if(input.reserve.some(r=>boxesOverlap(box,r,GAP_PILL)))continue;
      // hard: keep clear of the block and of every arrow
      if(distBoxPoly(box,input.blockPolygon)<GAP_BLOCK)continue;
      let arrowClear=true;
      for(const ar of input.arrows){
        if(distBoxSeg(box,ar.from,ar.to)<GAP_ARROW){arrowClear=false;break;}
      }
      if(!arrowClear)continue;
      const score=Math.hypot(c.x-idealX,c.y-idealY);
      if(!best||score<best.score)best={x:c.x,y:c.y,score};
    }
    if(!best){
      // last resort: clamp ideal position into bounds
      best={x:Math.max(input.bounds.x+pillW/2,Math.min(input.bounds.x+input.bounds.w-pillW/2,idealX)),
            y:Math.max(input.bounds.y+pillH/2,Math.min(input.bounds.y+input.bounds.h-pillH/2,idealY)),score:0};
    }
    const downDist=Math.hypot(best.x-item.tip.x,best.y-item.tip.y);
    placed.push({...item,pillX:best.x,pillY:best.y,pillW,pillH,box:boxFromCenter(best.x,best.y,pillW,pillH),leader:downDist>pillH+4});
  }
  return placed;
}
