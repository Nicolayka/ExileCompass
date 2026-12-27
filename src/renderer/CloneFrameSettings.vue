<script setup lang="ts">
import { computed, watch, onBeforeUnmount, onMounted, ref } from 'vue';
import { cloneSourceFromCrop, cloneFrameSource, skillIconContentRect, type CloneFrame } from '../core/features/clone-frames';
import CloneFramePlacement from './CloneFramePlacement.vue';
import {nextCloneFrameTarget,separateStackedCloneFrames,type CloneViewport} from '../core/features/clone-frame-placement';
import { type SkillIconRect } from '../core/features/skill-icon-scan';
const detected = ref<SkillIconRect[]>([]);
const selectedIcons = ref<number[]>([]);
const props = defineProps<{ viewport?:CloneViewport; t: (key: string, vars?: Record<string, string | number>) => string }>();
const opacity = defineModel<number>('opacity', {default:1});
const enabled = defineModel<boolean>('enabled', {default:true});
const capturedViewport = ref<CloneViewport>();
const viewport = computed(() => props.viewport ?? capturedViewport.value ?? {width:Math.round((frames.value[0]?.source.aspect ?? 16/9)*1080),height:1080});
const thumbnails = ref<Record<string,string>>({});
let bitmapImage:HTMLImageElement|undefined;
const frames = defineModel<CloneFrame[]>({ default: () => [] });
const api = window.marketRitual, image = ref(''), busy = ref(false), error = ref(''), seconds = ref(3);
const area = ref({ left: 0, top: 0, width: 1, height: 1, aspect: 1 });
const size = ref({ width: 1, height: 1 }), first = ref<{ x: number; y: number }>();
let live = true, stopProgress: (() => void) | undefined;
async function capture(recalibrate = false) {
  if (busy.value) return; busy.value = true; seconds.value = 3; error.value = ''; first.value = undefined;
  try {
    const result = await api.captureCloneFrameSource?.(recalibrate); if (!live || !result) return;
    const bitmap = new Image(); bitmap.src = result.image; await bitmap.decode();
    if (live) { bitmapImage=bitmap; capturedViewport.value=result.gameSize; size.value = { width: bitmap.naturalWidth, height: bitmap.naturalHeight }; image.value = result.image; area.value = result.area;
      detected.value=(result.icons ?? []).map(skillIconContentRect); selectedIcons.value=detected.value.map((_, index) => index);
      for(const frame of frames.value){const source=cloneFrameSource(frame);makeThumbnail(frame.id,{x:(source.x-area.value.left)/area.value.width,y:(source.y-area.value.top)/area.value.height,width:source.width/area.value.width,height:source.height/area.value.height});} }
  } catch { if (live) error.value = props.t('cloneFrames.captureFailed'); }
  finally { if (live) busy.value = false; }
}
function select(event: MouseEvent) {
  if (frames.value.length >= 8) return;
  const box = (event.currentTarget as SVGSVGElement).getBoundingClientRect();
  const point = { x: Math.max(0, Math.min(1, (event.clientX - box.left) / box.width)), y: Math.max(0, Math.min(1, (event.clientY - box.top) / box.height)) };
  if (!first.value) { first.value = point; return; }
  const a = first.value; first.value = undefined;
  const side = Math.min(Math.abs(a.x-point.x)*size.value.width, Math.abs(a.y-point.y)*size.value.height);
  const rect = { x: Math.min(a.x, point.x), y: Math.min(a.y, point.y), width: side/size.value.width, height: side/size.value.height, aspect: area.value.aspect };
  if (rect.width * size.value.width < 4 || rect.height * size.value.height < 4) return;
  addIcon(rect);
}
async function captureName(id: string) {
  if (busy.value) return;
  busy.value = true; seconds.value = 3; error.value = '';
  try {
    const name = await api.captureSkillName?.();
    if (!live) return;
    const frame = frames.value.find(value => value.id === id);
    if (name && frame) frame.name = name;
    else error.value = props.t('cloneFrames.nameFailed');
  } catch { if (live) error.value = props.t('cloneFrames.nameFailed'); }
  finally { if (live) busy.value = false; }
}
function transferIcons(indices: number[]) {
  frames.value = [];
  thumbnails.value = {};
  for (const index of indices) addIcon(detected.value[index]!);
}
function toggleIcon(index: number) {
  selectedIcons.value = selectedIcons.value.includes(index)
    ? selectedIcons.value.filter(value => value !== index)
    : [...selectedIcons.value, index].sort((a, b) => a - b);
}
function makeThumbnail(id:string,rect:SkillIconRect){
  if(!bitmapImage)return;
  try{const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(rect.width*size.value.width));canvas.height=Math.max(1,Math.round(rect.height*size.value.height));const context=canvas.getContext('2d');if(!context)return;context.drawImage(bitmapImage,rect.x*size.value.width,rect.y*size.value.height,rect.width*size.value.width,rect.height*size.value.height,0,0,canvas.width,canvas.height);thumbnails.value[id]=canvas.toDataURL('image/png');}catch{ /* Numbered placeholders remain available without a thumbnail. */ }
}
function addIcon(rect:SkillIconRect) {
  if(frames.value.length>=8)return;
  const source = cloneSourceFromCrop(area.value, rect);
  if(frames.value.some(f=>Math.abs(f.source.x-source.x)<source.width*.5&&Math.abs(f.source.y-source.y)<source.height*.5))return;
  const frame:CloneFrame = { id: crypto.randomUUID(), name: props.t('cloneFrames.frame', { n: frames.value.length + 1 }), enabled: true, sourceContentOnly: true, source, target: { x: .4, y: .4 }, scale: 2, opacity: 1 };
  frame.target=nextCloneFrameTarget(frame,frames.value,viewport.value);
  frames.value=[...frames.value,frame];makeThumbnail(frame.id,rect);
}
watch(() => frames.value.map(frame => `${frame.id}:${frame.source.x}:${frame.source.y}`).join(','), () => {
  const ordered = [...frames.value].sort((a, b) => {
    const first = cloneFrameSource(a), second = cloneFrameSource(b);
    const sameRow = Math.abs(first.y - second.y) < Math.min(first.height, second.height) / 2;
    return sameRow ? first.x - second.x : first.y - second.y;
  });
  if (ordered.some((frame, index) => frame !== frames.value[index])) {
    frames.value = ordered.map((frame, index) => {
      const defaultName = frames.value.some((_, i) => frame.name === props.t('cloneFrames.frame', { n: i + 1 }));
      return defaultName ? { ...frame, name: props.t('cloneFrames.frame', { n: index + 1 }) } : frame;
    });
  }
}, { immediate: true });
watch(()=>[viewport.value.width,viewport.value.height,frames.value.map(f=>f.id+':'+f.enabled).join(',')],()=>{const next=separateStackedCloneFrames(frames.value,viewport.value);if(next!==frames.value)frames.value=next;thumbnails.value=Object.fromEntries(Object.entries(thumbnails.value).filter(([id])=>frames.value.some(f=>f.id===id)));},{immediate:true});
onMounted(() => { const stop = api.onCaptureProgress?.(state => { if (busy.value && state.kind === 'clone-frames' && state.seconds) seconds.value = state.seconds; }); if (typeof stop === 'function') stopProgress = stop; });
onBeforeUnmount(() => { live = false; stopProgress?.(); if (busy.value) void api.cancelToolCapture?.(); });
</script>

<template>
  <div class="clone-settings">
    <label class="check"><input v-model="enabled" data-clone-master type="checkbox" />{{ t('cloneFrames.showAll') }}</label>
    <label class="clone-opacity">{{ t('cloneFrames.globalOpacity') }} · {{ Math.round(opacity*100) }}%<input v-model.number="opacity" data-clone-opacity type="range" min="0.2" max="1" step="0.05" /></label>
    <p class="status">{{ t('cloneFrames.help') }}</p>
    <p v-if="frames.length && !image" class="status clone-saved-status">{{ t('cloneFrames.savedSelection', { n: frames.length }) }}</p>
    <button :disabled="busy" @click="capture()">{{ busy ? t('cloneFrames.countdown', { seconds }) : t(frames.length ? 'cloneFrames.changeSelection' : 'cloneFrames.capture') }}</button>
    <button v-if="image" :disabled="busy" @click="capture(true)">{{ t('cloneFrames.recalibrate') }}</button>
    <p v-if="error" class="status warn" role="alert">{{ error }}</p>
    <template v-if="image">
      <p class="status">{{ t('cloneFrames.detected', { n: detected.length }) }}</p>
      <button v-if="detected.length" :disabled="busy" @click="transferIcons(detected.map((_, index) => index))">{{ t('cloneFrames.addDetected') }}</button>
      <p v-if="detected.length" class="status">{{ t('cloneFrames.selectHint') }}</p>
      <button v-if="detected.length" :disabled="busy || !selectedIcons.length" @click="transferIcons(selectedIcons)">{{ t('cloneFrames.transferSelected') }}</button>
      <p class="status">{{ t(first ? 'cloneFrames.secondCorner' : 'cloneFrames.firstCorner') }}</p>
      <svg class="clone-source-preview" :width="size.width" :height="size.height" :viewBox="`0 0 ${size.width} ${size.height}`" @click="select">
        <image :href="image" :width="size.width" :height="size.height" />
        <rect v-for="frame in frames" :key="frame.id" :x="(cloneFrameSource(frame).x-area.left)/area.width*size.width" :y="(cloneFrameSource(frame).y-area.top)/area.height*size.height" :width="cloneFrameSource(frame).width/area.width*size.width" :height="cloneFrameSource(frame).height/area.height*size.height" fill="#d9bc4e18" stroke="#e6c45f" stroke-width="2" />
        <rect v-for="(icon,i) in detected" :key="`detected-${i}`" class="detected-icon" :x="icon.x*size.width" :y="icon.y*size.height" :width="icon.width*size.width" :height="icon.height*size.height"  :fill="selectedIcons.includes(i) ? '#55da7540' : '#00000020'" :stroke="selectedIcons.includes(i) ? '#55da75' : '#626765'" stroke-width="2" role="button" tabindex="0" :aria-pressed="selectedIcons.includes(i)" :aria-label="t('cloneFrames.frame', { n: i + 1 })" @click.stop="toggleIcon(i)" @keydown.enter.prevent="toggleIcon(i)" @keydown.space.prevent="toggleIcon(i)"><title>{{ t('cloneFrames.frame', { n: i + 1 }) }}</title></rect>
        <g v-for="(frame,index) in frames" :key="`number-${frame.id}`" class="clone-source-number" :transform="`translate(${(cloneFrameSource(frame).x-area.left)/area.width*size.width+2},${(cloneFrameSource(frame).y-area.top)/area.height*size.height+2})`">
          <rect width="15" height="16" rx="2" fill="#0c111ae6" stroke="#e6c45f" stroke-width=".6"/><text x="7.5" y="12" text-anchor="middle" fill="#e6c45f" font-size="12" font-weight="700">{{index+1}}</text>
        </g>
        <circle v-if="first" :cx="first.x*size.width" :cy="first.y*size.height" r="4" fill="#e6c45f" />
      </svg>
    </template>
    <CloneFramePlacement v-if="frames.length" v-model="frames" :viewport="viewport" :thumbnails="thumbnails" :opacity="opacity" live :t="t" />
    <fieldset v-for="(frame,index) in frames" :key="frame.id" class="clone-frame-fields">
      <legend>{{ index+1 }} · {{ frame.name }}</legend>
      <label class="check"><input v-model="frame.enabled" type="checkbox" />{{ t('cloneFrames.enabled') }}</label>
      <label>{{ t('cloneFrames.name') }}<input v-model="frame.name" maxlength="80" /></label>
      <button :disabled="busy" @click="captureName(frame.id)">{{ busy ? t('cloneFrames.countdown', { seconds }) : t('cloneFrames.readName') }}</button>
      <p class="status">{{ t('cloneFrames.readNameHint') }}</p>
      <div class="grid4">
        <label>{{ t('cloneFrames.x') }}<input :value="Math.round(frame.target.x*100)" type="number" min="0" max="100" @input="frame.target.x=Math.max(0,Math.min(100,Number(($event.target as HTMLInputElement).value)))/100" /></label>
        <label>{{ t('cloneFrames.y') }}<input :value="Math.round(frame.target.y*100)" type="number" min="0" max="100" @input="frame.target.y=Math.max(0,Math.min(100,Number(($event.target as HTMLInputElement).value)))/100" /></label>
        <label>{{ t('cloneFrames.scale') }}<input v-model.number="frame.scale" type="number" min="1" max="6" step=".25" /></label>
        <label>{{ t('cloneFrames.opacity') }}<input v-model.number="frame.opacity" type="range" min=".2" max="1" step=".05" /></label>
      </div>
      <button @click="frames=frames.filter((_,i)=>i!==index)">{{ t('cloneFrames.remove') }}</button>
    </fieldset>
    <p class="status">{{ t('cloneFrames.note') }}</p>
  </div>
</template>

<style scoped>
.clone-settings { display:grid; gap:8px; }
.clone-source-preview { display:block; width:100%; height:auto; cursor:crosshair; border:1px solid #77613a; }
.clone-source-number,.clone-source-preview image,.clone-source-preview rect,.clone-source-preview circle { pointer-events:none; }
.clone-source-preview .detected-icon { pointer-events:all; cursor:pointer; }
.clone-frame-fields { border:1px solid var(--panel-border,#77613a); border-radius:4px; display:grid; gap:6px; }
</style>
