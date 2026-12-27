<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue';

const props = defineProps<{ panel: HTMLElement | null; rowKey: number }>();
const setInteractive = (enabled: boolean) => window.marketRitual.setInteractive?.(enabled);
const editor = ref<HTMLElement | null>(null);
onMounted(() => {
  props.panel?.dispatchEvent(new Event('price-range-mounted'));
});
onBeforeUnmount(() => {
  const active = document.activeElement;
  if (active instanceof HTMLInputElement && editor.value?.contains(active)) active.blur();
});
</script>

<template>
  <Teleport v-if="panel" :to="panel.closest('.stage') ?? panel">
    <div ref="editor" data-overlay-panel="price" data-interactive-region="true"
      @mouseenter="setInteractive(true)" @mouseleave="setInteractive(false)" class="price-range-flyout" :data-range-row="rowKey">
      <span class="price-range-link" aria-hidden="true"></span>
      <div class="price-range-frame"><slot /></div>
    </div>
  </Teleport>
  <slot v-else />
</template>
