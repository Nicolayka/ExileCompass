import { cloneFrameLayout, type CloneFrame } from './clone-frames';
export type CloneViewport={width:number;height:number};
export const cloneFrameGap=8;
const clamp=(n:number,max:number)=>Math.max(0,Math.min(n,Math.max(0,max)));
export function cloneRect(frame:CloneFrame,viewport:CloneViewport){return cloneFrameLayout(frame,[],viewport);}
export function snapCloneFrame(frame:CloneFrame,others:CloneFrame[],viewport:CloneViewport,point:{x:number;y:number},gap=cloneFrameGap,threshold=12){
 const size=cloneRect(frame,viewport),maxX=viewport.width-size.width,maxY=viewport.height-size.height;
 let x=clamp(point.x,maxX),y=clamp(point.y,maxY);
 const xs=[0,maxX],ys=[0,maxY];
 for(const other of others.filter(f=>f.enabled&&f.id!==frame.id)){
  const r=cloneRect(other,viewport);
  if(y+size.height>=r.y-threshold&&y<=r.y+r.height+threshold)xs.push(r.x-size.width-gap,r.x+r.width+gap,r.x,r.x+r.width-size.width);
  if(x+size.width>=r.x-threshold&&x<=r.x+r.width+threshold)ys.push(r.y-size.height-gap,r.y+r.height+gap,r.y,r.y+r.height-size.height);
 }
 const nearest=(n:number,values:number[],max:number)=>values.filter(v=>v>=0&&v<=max&&Math.abs(v-n)<=threshold).sort((a,b)=>Math.abs(a-n)-Math.abs(b-n))[0]??n;
 x=nearest(x,xs,maxX);y=nearest(y,ys,maxY);
 return {x:x/viewport.width,y:y/viewport.height};
}
export function arrangeCloneFrames(frames:CloneFrame[],viewport:CloneViewport,direction:'row'|'column',gap=cloneFrameGap):CloneFrame[]{
 const next=frames.map(f=>({...f,target:{...f.target}})),enabled=next.filter(f=>f.enabled);
 if(!enabled.length)return next;
 const column=direction==='column',main=column?viewport.height:viewport.width,cross=column?viewport.width:viewport.height;
 const sizes=enabled.map(f=>{const r=cloneRect(f,viewport);return {main:column?r.height:r.width,cross:column?r.width:r.height};});
 const lines:{indices:number[];main:number;cross:number}[]=[];
 for(let i=0;i<enabled.length;i++){
  let line=lines.at(-1),s=sizes[i]!;
  if(!line||line.main+gap+s.main>main){line={indices:[],main:0,cross:0};lines.push(line);}
  line.main+=(line.indices.length?gap:0)+s.main;line.cross=Math.max(line.cross,s.cross);line.indices.push(i);
 }
 const first=cloneRect(enabled[0]!,viewport),span=lines.reduce((n,l)=>n+l.cross,0)+gap*(lines.length-1);
 let crossPos=clamp(column?first.x:first.y,cross-span);
 for(const line of lines){
  let mainPos=clamp(column?first.y:first.x,main-line.main);
  for(const i of line.indices){const f=enabled[i]!,s=sizes[i]!;f.target={x:clamp(column?crossPos:mainPos,viewport.width-(column?s.cross:s.main))/viewport.width,y:clamp(column?mainPos:crossPos,viewport.height-(column?s.main:s.cross))/viewport.height};mainPos+=s.main+gap;}
  crossPos+=line.cross+gap;
 }
 return next;
}
export function separateStackedCloneFrames(frames:CloneFrame[],viewport:CloneViewport):CloneFrame[]{
 const enabled=frames.filter(f=>f.enabled);
 return enabled.some((f,i)=>enabled.slice(0,i).some(b=>Math.abs(f.target.x-b.target.x)*viewport.width<1&&Math.abs(f.target.y-b.target.y)*viewport.height<1))?arrangeCloneFrames(frames,viewport,'row'):frames;
}
export function nextCloneFrameTarget(frame:CloneFrame,others:CloneFrame[],viewport:CloneViewport){
 const r=cloneRect(frame,viewport),occupied=others.filter(f=>f.enabled).map(f=>cloneRect(f,viewport));
 const candidates=[{x:viewport.width*.4,y:viewport.height*.4},...occupied.flatMap(b=>[{x:b.x+b.width+cloneFrameGap,y:b.y},{x:b.x,y:b.y+b.height+cloneFrameGap}])];
 for(let y=cloneFrameGap;y+r.height<=viewport.height;y+=r.height+cloneFrameGap)for(let x=cloneFrameGap;x+r.width<=viewport.width;x+=r.width+cloneFrameGap)candidates.push({x,y});
 const point=candidates.find(p=>p.x>=0&&p.y>=0&&p.x+r.width<=viewport.width&&p.y+r.height<=viewport.height&&occupied.every(b=>p.x+r.width+cloneFrameGap<=b.x||p.x>=b.x+b.width+cloneFrameGap||p.y+r.height+cloneFrameGap<=b.y||p.y>=b.y+b.height+cloneFrameGap));
 return point?{x:point.x/viewport.width,y:point.y/viewport.height}:frame.target;
}
