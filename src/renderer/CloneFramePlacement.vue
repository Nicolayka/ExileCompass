<script setup lang="ts">
import {computed,onBeforeUnmount,ref} from 'vue';
import type {CloneFrame} from '../core/features/clone-frames';
import {arrangeCloneFrames,cloneRect,snapCloneFrame,type CloneViewport} from '../core/features/clone-frame-placement';
const props=defineProps<{viewport:CloneViewport;live?:boolean;opacity?:number;thumbnails?:Record<string,string>;t:(key:string,vars?:Record<string,string|number>)=>string}>();
const frames=defineModel<CloneFrame[]>({required:true});
const board=ref<HTMLElement>(),active=ref(''),liveBusy=ref(false),error=ref('');
let mounted=true;
const visible=computed(()=>frames.value.filter(f=>f.enabled));
const boardStyle = computed(() => ({
  aspectRatio: props.viewport.width + '/' + props.viewport.height,
  '--hud-x': props.viewport.height / props.viewport.width / 10 + '%',
}));
let drag:{id:string;pointer:number;x:number;y:number;origin:{x:number;y:number};ratio:number;handle:HTMLElement;before:CloneFrame[]}|undefined;
function arrange(direction:'row'|'column'){frames.value=arrangeCloneFrames(frames.value,props.viewport,direction);}
function start(e:PointerEvent,f:CloneFrame){
 if(e.button!==0||!board.value||drag)return;e.preventDefault();
 const box=board.value.getBoundingClientRect();if(!box.width)return;
 if(props.live&&window.marketRitual.dragCloneFrames){
  if(liveBusy.value)return;
  const iconBox=(e.currentTarget as HTMLElement).getBoundingClientRect();
  liveBusy.value=true;active.value=f.id;error.value='';
  const request={frames:JSON.parse(JSON.stringify(frames.value)),id:f.id,grab:{x:Math.max(0,Math.min(1,(e.clientX-iconBox.left)/Math.max(1,iconBox.width))),y:Math.max(0,Math.min(1,(e.clientY-iconBox.top)/Math.max(1,iconBox.height)))},thumbnails:Object.fromEntries(Object.entries(props.thumbnails??{}).filter(([,image])=>image.length<400000)),opacity:props.opacity??1};
  void window.marketRitual.dragCloneFrames(request).then(result=>{if(mounted&&result)frames.value=result;}).catch(()=>{if(mounted)error.value=props.t('cloneFrames.dragFailed');}).finally(()=>{if(mounted){liveBusy.value=false;active.value='';}});
  return;
 }
 const r=cloneRect(f,props.viewport),handle=e.currentTarget as HTMLElement;
 drag={id:f.id,pointer:e.pointerId,x:e.clientX,y:e.clientY,origin:{x:r.x,y:r.y},ratio:props.viewport.width/(board.value.clientWidth||box.width),handle,before:frames.value};active.value=f.id;
 try{handle.setPointerCapture?.(e.pointerId);}catch{}
 window.addEventListener('pointermove',move);window.addEventListener('pointerup',end);window.addEventListener('pointercancel',cancel);window.addEventListener('blur',cancel);window.addEventListener('keydown',escape);
}
function move(e:PointerEvent){if(!drag||drag.pointer!==e.pointerId)return;const f=frames.value.find(f=>f.id===drag!.id);if(!f)return;
 const target=snapCloneFrame(f,frames.value,props.viewport,{x:drag.origin.x+(e.clientX-drag.x)*drag.ratio,y:drag.origin.y+(e.clientY-drag.y)*drag.ratio});
 frames.value=frames.value.map(item=>item.id===f.id?{...item,target}:item);
}
function end(e?:PointerEvent){if(!drag||(e&&e.pointerId!==drag.pointer))return;const old=drag;drag=undefined;active.value='';try{if(old.handle.hasPointerCapture?.(old.pointer))old.handle.releasePointerCapture(old.pointer);}catch{}
 window.removeEventListener('pointermove',move);window.removeEventListener('pointerup',end);window.removeEventListener('pointercancel',cancel);window.removeEventListener('blur',cancel);window.removeEventListener('keydown',escape);
}
function cancel(){if(drag)frames.value=drag.before;end();}function escape(e:KeyboardEvent){if(e.key==='Escape'){e.preventDefault();cancel();}}
function nudge(e:KeyboardEvent,f:CloneFrame){const delta:Record<string,[number,number]>={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]};const d=delta[e.key];if(!d)return;e.preventDefault();const r=cloneRect(f,props.viewport),step=e.shiftKey?10:1;const target=snapCloneFrame(f,frames.value,props.viewport,{x:r.x+d[0]*step,y:r.y+d[1]*step},8,0);frames.value=frames.value.map(item=>item.id===f.id?{...item,target}:item);}
function style(f:CloneFrame){const r=cloneRect(f,props.viewport);return {left:r.x/props.viewport.width*100+'%',top:r.y/props.viewport.height*100+'%',width:r.width/props.viewport.width*100+'%',height:r.height/props.viewport.height*100+'%'};}
onBeforeUnmount(()=>{mounted=false;end();if(liveBusy.value)void window.marketRitual.cancelCloneFrameDrag?.();});
</script>
<template><section class="clone-placement"><div class="clone-placement-toolbar"><strong>{{t('cloneFrames.placement')}}</strong><button type="button" @click="arrange('row')">{{t('cloneFrames.row')}}</button><button type="button" @click="arrange('column')">{{t('cloneFrames.column')}}</button></div><p class="status">{{t(live?'cloneFrames.livePlacementHelp':'cloneFrames.placementHelp')}}</p><p v-if="error" class="status warn" role="alert">{{error}}</p>
<div ref="board" class="clone-placement-board" :style="boardStyle" role="group" :aria-label="t('cloneFrames.placementDiagram')">
 <div class="placement-hud" aria-hidden="true">
  <div class="hud-resource hud-resource-life"><i></i><i></i></div>
  <div class="hud-resource hud-resource-mana"><i></i><i></i></div>
  <div class="hud-orb hud-life"></div>
  <div class="hud-orb hud-mana"></div>
  <div class="hud-left-tray"></div>
  <div class="hud-right-tray"></div>
  <div class="hud-flasks"><i v-for="slot in 2" :key="slot"></i></div>
  <div class="hud-charms"><i v-for="slot in 3" :key="slot"></i></div>
  <div class="hud-menu"><i v-for="slot in 2" :key="slot"></i></div>
  <div class="hud-skills">
   <div class="hud-skill-row hud-skill-top"><i v-for="slot in 3" :key="slot"></i></div>
   <div class="hud-skill-row hud-skill-bottom"><i v-for="slot in 5" :key="slot"></i></div>
  </div>
  <div class="hud-swap"></div>
  <div class="hud-experience"></div>
  <div class="hud-minimap"><i></i><b></b></div>
  <div class="hud-quests">
   <div v-for="quest in 5" :key="quest"><b></b><i></i></div>
  </div>
 </div>
 <div v-for="(f,index) in visible" :key="f.id" class="clone-placement-icon" :class="{dragging:active===f.id}" :data-clone-id="f.id" :style="style(f)" tabindex="0" role="button" :aria-label="f.name" :title="f.name" @pointerdown="start($event,f)" @keydown="nudge($event,f)"><img v-if="thumbnails?.[f.id]" :src="thumbnails[f.id]" :style="{opacity:f.opacity*(opacity??1)}" alt="" draggable="false"/><span>{{frames.findIndex(item=>item.id===f.id)+1}}</span></div>
 <span v-if="!visible.length" class="clone-placement-empty">{{t('cloneFrames.noneShown')}}</span>
</div></section></template>
<style scoped>
.clone-placement{display:grid;gap:6px}.clone-placement-toolbar{display:flex;align-items:center;gap:6px;flex-wrap:wrap}.clone-placement-toolbar strong{margin-right:auto}.clone-placement-board{position:relative;width:100%;overflow:hidden;border:1px solid var(--panel-border,#625a46);border-radius:4px;background:var(--input-surface,#0d1418);box-sizing:content-box;background-image:linear-gradient(var(--panel-border,#625a46) 1px,transparent 1px),linear-gradient(90deg,var(--panel-border,#625a46) 1px,transparent 1px);background-size:10% 10%}.clone-placement-icon{position:absolute;box-sizing:border-box;border:1px solid var(--control-gold,#b69a62);background:var(--control-surface,#202729);cursor:grab;touch-action:none;user-select:none;display:grid;place-items:center;overflow:hidden}.clone-placement-icon img{width:100%;height:100%;object-fit:fill;pointer-events:none}.clone-placement-icon span{position:absolute;left:2px;bottom:1px;font-size:10px;color:var(--control-text,#dbd3bc);text-shadow:0 1px 2px #000}.clone-placement-icon.dragging{cursor:grabbing;z-index:1;outline:1px solid var(--control-gold,#b69a62)}.clone-placement-empty{position:absolute;inset:0;display:grid;place-items:center;font-size:12px;color:var(--muted,#a1b0bd)}
</style>
<style scoped>
.placement-hud {
  position: absolute;
  inset: 0;
  pointer-events: none;
  --hud-outline: color-mix(in srgb, var(--control-gold, #b69a62) 52%, transparent);
  --hud-fill: color-mix(in srgb, var(--control-surface, #202729) 72%, transparent);
  --hud-detail: color-mix(in srgb, var(--muted, #a1b0bd) 46%, transparent);
}
.placement-hud > div {
  position: absolute;
  box-sizing: border-box;
}
.hud-orb {
  bottom: 0;
  width: calc(204 * var(--hud-x));
  height: 20.4%;
  border: 1px solid var(--hud-outline);
  border-radius: 50%;
}
.hud-life {
  left: calc(4 * var(--hud-x));
  background: radial-gradient(circle at 38% 30%, #6b3b40, #2c2229 72%);
}
.hud-mana {
  right: calc(4 * var(--hud-x));
  background: radial-gradient(circle at 38% 30%, #35556c, #1d2b37 72%);
}
.hud-resource {
  bottom: 20.8%;
  width: calc(167 * var(--hud-x));
  height: 4.2%;
  display: grid;
  align-content: space-around;
}
.hud-resource-life { left: calc(36 * var(--hud-x)); }
.hud-resource-mana { right: calc(52 * var(--hud-x)); }
.hud-resource i {
  height: 1px;
  background: linear-gradient(90deg, var(--hud-detail) 39%, transparent 39% 57%, var(--hud-detail) 57%);
}
.hud-left-tray, .hud-right-tray {
  bottom: .8%;
  width: calc(258 * var(--hud-x));
  height: 13.2%;
  border: 1px solid var(--hud-outline);
  border-radius: 4px 4px 0 0;
  background: var(--hud-fill);
}
.hud-left-tray { left: calc(204 * var(--hud-x)); }
.hud-right-tray { right: calc(204 * var(--hud-x)); }
.hud-flasks, .hud-charms, .hud-menu, .hud-skill-row {
  display: flex;
  justify-content: flex-end;
  gap: calc(4 * var(--hud-x));
}
.hud-flasks {
  bottom: 1.5%;
  left: calc(218 * var(--hud-x));
  height: 9.5%;
}
.hud-charms { bottom: 1.5%; left: calc(315 * var(--hud-x)); height: 4.2%; }
.hud-menu { bottom: 7.4%; left: calc(330 * var(--hud-x)); height: 3.2%; }
.hud-flasks i, .hud-charms i, .hud-menu i, .hud-skill-row i, .hud-swap {
  box-sizing: border-box;
  border: 1px solid var(--hud-outline);
  border-radius: 2px;
  background: var(--hud-fill);
}
.hud-flasks i { width: calc(41 * var(--hud-x)); border-radius: 40% 40% 14% 14%; }
.hud-charms i { width: calc(42 * var(--hud-x)); }
.hud-menu i { width: calc(47 * var(--hud-x)); }
.hud-skills { inset: auto calc(216 * var(--hud-x)) 1.4% 0; height: 10.6%; }
.hud-swap { bottom: 7.8%; right: calc(377 * var(--hud-x)); width: calc(50 * var(--hud-x)); height: 2.8%; }
.hud-skill-row { position: absolute; right: 0; height: 43.4%; }
.hud-skill-row i { width: calc(46 * var(--hud-x)); }
.hud-skill-top { top: 0; }
.hud-skill-bottom { bottom: 0; }
.hud-experience {
  bottom: .4%;
  inset-inline: calc(520 * var(--hud-x));
  height: 1%;
  border: 1px solid var(--hud-outline);
  background: repeating-linear-gradient(90deg, var(--hud-outline) 0 1px, var(--hud-fill) 1px 5%);
}
.hud-minimap {
  top: .6%;
  right: calc(5 * var(--hud-x));
  width: calc(250 * var(--hud-x));
  height: 25%;
  border: 1px solid var(--hud-detail);
  background: var(--hud-fill);
}
.hud-minimap i {
  position: absolute;
  inset: 12%;
  background: var(--hud-detail);
  clip-path: polygon(3% 70%, 22% 64%, 23% 43%, 52% 39%, 48% 19%, 71% 25%, 86% 9%, 90% 13%, 73% 31%, 55% 26%, 59% 44%, 28% 49%, 28% 69%, 4% 76%, 3% 70%, 34% 78%, 50% 68%, 72% 77%, 94% 63%, 96% 69%, 73% 84%, 51% 74%, 35% 84%);
}
.hud-minimap b {
  position: absolute;
  top: 52%;
  left: 52%;
  width: 4%;
  height: 4%;
  border-radius: 50%;
  background: var(--control-gold, #b69a62);
}
.hud-quests {
  top: 27.5%;
  right: calc(15 * var(--hud-x));
  width: calc(275 * var(--hud-x));
  height: 33%;
  display: grid;
}
.hud-quests div {
  display: grid;
  justify-items: end;
  align-content: start;
  gap: 7%;
}
.hud-quests b, .hud-quests i {
  height: 3px;
  max-height: 10%;
  min-height: 1px;
  border-radius: 1px;
}
.hud-quests b { width: 56%; background: var(--hud-outline); }
.hud-quests i { width: 91%; background: var(--hud-detail); }
.hud-quests div:nth-child(even) b { width: 42%; }
.hud-quests div:nth-child(even) i { width: 76%; }
</style>
