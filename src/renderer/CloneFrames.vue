<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import { cloneFrameLayout, type CloneFrame, type CloneFrameImage } from '../core/features/clone-frames';
import {separateStackedCloneFrames} from '../core/features/clone-frame-placement';
const props = withDefaults(defineProps<{ frames: CloneFrame[]; foreground: boolean; viewport: { width: number; height: number };opacity?:number;editing?:boolean;editImages?:Record<string,string>;activeId?:string }>(),{opacity:1,editing:false});
const api=window.marketRitual,images = ref<CloneFrameImage[]>([]);
let generation = 0, timer: ReturnType<typeof setTimeout> | undefined;
// Moving a copy must not restart native capture or clear its current pixels.
const signature = computed(() => JSON.stringify([props.frames.map(f=>[f.id,f.enabled,f.source,f.sourceContentOnly]), props.viewport, props.foreground]));
const displayFrames = computed(() => separateStackedCloneFrames(props.frames, props.viewport));
const visible = computed(() => displayFrames.value.filter(f => f.enabled).flatMap(f => {
  const image = images.value.find(image => image.id === f.id), layout = cloneFrameLayout(f, displayFrames.value, props.viewport);
  const pixels=layout.overlap?undefined:image?.image;
  return props.editing || pixels ? [{ frame:f, image:pixels??(props.editing?props.editImages?.[f.id]:undefined),layout,index:props.frames.findIndex(item=>item.id===f.id)+1 }] : [];
}));
watch(signature, () => {
  const current = ++generation; clearTimeout(timer); images.value = [];
  if (!props.foreground || !props.frames.some(f => f.enabled) || !api.readCloneFrames) return;
  const poll = async () => {
    try { const result = await api.readCloneFrames!(); if (current === generation) images.value = result; }
    catch { if (current === generation) images.value = []; }
    if (current === generation) timer = setTimeout(poll, 100);
  };
  void poll();
}, { immediate: true });
onBeforeUnmount(() => { generation++; clearTimeout(timer); });
</script>
<template>
  <div v-if="foreground" class="clone-frames" :class="{'clone-frames-editing':editing}" aria-hidden="true">
    <div v-for="item in visible" :key="item.frame.id" class="clone-live-frame" :class="{editing,dragging:activeId===item.frame.id}" :data-interactive-region="editing?'true':undefined" :style="{left:item.layout.x+'px',top:item.layout.y+'px',width:item.layout.width+'px',height:item.layout.height+'px'}" @mouseenter="editing&&api.setInteractive?.(true)" @mouseleave="editing&&api.setInteractive?.(false)" @pointerdown.prevent @contextmenu.prevent>
      <img v-if="item.image" :src="item.image" alt="" draggable="false" :style="{opacity:item.frame.opacity*opacity}" />
      <span v-if="editing" class="clone-live-index">{{item.index}}</span>
    </div>
  </div>
</template>
<style scoped>
.clone-frames { position:absolute; inset:0; pointer-events:none; z-index:5; }
.clone-frames-editing {z-index:1900;}
.clone-live-frame { position:absolute;pointer-events:none; }
.clone-live-frame img { display:block;width:100%;height:100%;pointer-events:none;object-fit:fill;border-radius:3px;box-shadow:0 0 0 1px #bda56a66,0 2px 8px #0006; }
.clone-live-frame.editing {pointer-events:auto;cursor:grab;outline:1px solid var(--control-gold,#b69a62);background:var(--control-surface,#202729);touch-action:none;user-select:none;}
.clone-live-frame.dragging {cursor:grabbing;}
.clone-live-index {position:absolute;left:2px;top:2px;min-width:16px;text-align:center;background:var(--control-surface,#202729);color:var(--control-text,#dbd3bc);font-size:12px;line-height:18px;border-radius:2px;pointer-events:none;}
</style>
