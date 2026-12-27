<script setup lang="ts">
import { computed } from 'vue';
import type { TreeSprite } from './build-tree-art';
const props = withDefaults(defineProps<{ sprite: TreeSprite; x?: number; y?: number; width?: number; height?: number }>(), { x: 0, y: 0 });
const width = computed(() => props.width ?? props.sprite.rect.w / props.sprite.scale);
const height = computed(() => props.height ?? props.sprite.rect.h / props.sprite.scale);
</script>
<template>
  <svg :x="x - width / 2" :y="y - height / 2" :width="width" :height="height" :viewBox="`${sprite.rect.x} ${sprite.rect.y} ${sprite.rect.w} ${sprite.rect.h}`" preserveAspectRatio="none" overflow="hidden" aria-hidden="true" pointer-events="none">
    <image :href="sprite.url" :width="sprite.atlasWidth" :height="sprite.atlasHeight" />
  </svg>
</template>
