import type {CloneFrame} from './clone-frames';
import {cloneRect,snapCloneFrame,type CloneViewport} from './clone-frame-placement';
export type CloneFrameDragRequest={frames:CloneFrame[];id:string;grab:{x:number;y:number};opacity?:number;thumbnails?:Record<string,string>};
export type CloneFrameDragView={frames:CloneFrame[];activeId?:string;opacity?:number;thumbnails?:Record<string,string>};
export type CloneDragPointer={x:number;y:number;down:boolean;escape?:boolean};
/** State only. The native adapter reads the physical pointer; it never synthesises game input. */
export class CloneFrameDragSession{
 frames:CloneFrame[];private activeId:string|undefined;private grab:{x:number;y:number};private returnAt:number|undefined;private previousDown=true;private finished=false;private signature='';private started:number;
 constructor(request:CloneFrameDragRequest,private viewport:CloneViewport,now:number,private publish:(state:CloneFrameDragView)=>void,private finish:(frames:CloneFrame[]|null)=>void){
  this.frames=structuredClone(request.frames);this.activeId=request.id;this.grab={...request.grab};this.started=now;
 }
 tick(pointer:CloneDragPointer,now:number){
  if(this.finished)return;
  if(pointer.escape||now-this.started>120000){this.cancel();return;}
  if(pointer.down&&!this.previousDown&&!this.activeId){
   const hit=[...this.frames].reverse().find(f=>{if(!f.enabled)return false;const r=cloneRect(f,this.viewport);return pointer.x>=r.x&&pointer.x<=r.x+r.width&&pointer.y>=r.y&&pointer.y<=r.y+r.height;});
   if(hit){const r=cloneRect(hit,this.viewport);this.activeId=hit.id;this.grab={x:(pointer.x-r.x)/r.width,y:(pointer.y-r.y)/r.height};this.returnAt=undefined;}
  }
  if(this.activeId){
   const frame=this.frames.find(f=>f.id===this.activeId);
   if(!frame){this.cancel();return;}
   const size=cloneRect(frame,this.viewport),target=snapCloneFrame(frame,this.frames,this.viewport,{x:pointer.x-this.grab.x*size.width,y:pointer.y-this.grab.y*size.height});
   this.frames=this.frames.map(f=>f.id===frame.id?{...f,target}:f);
   if(!pointer.down){this.activeId=undefined;this.returnAt=now+2000;}
  }
  this.previousDown=pointer.down;
  const signature=JSON.stringify([this.frames.map(f=>f.target),this.activeId]);
  if(signature!==this.signature){this.signature=signature;this.publish({frames:this.frames,activeId:this.activeId});}
  if(this.returnAt!==undefined&&now>=this.returnAt){this.finished=true;this.finish(this.frames);}
 }
 cancel(){if(this.finished)return;this.finished=true;this.finish(null);}
}
