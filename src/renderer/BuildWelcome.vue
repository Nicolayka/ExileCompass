<script setup lang="ts">
import { computed, ref } from 'vue';
import { buildClass, buildTree } from '../core/features/build-tree';
import { treePortrait } from './build-tree-art';
const props = defineProps<{ t: (key: string, vars?: Record<string, string | number>) => string }>();
defineEmits<{ create: [classId: string]; import: [] }>();
const chosen = ref('7');
const character = computed(() => buildClass(chosen.value));
const art = computed(() => treePortrait(character.value, ''));
const classes = buildTree.classes.map(entry => ({ ...entry, art: treePortrait(entry, '') }));
</script>
<template>
  <div class="build-welcome">
    <div class="build-welcome-hero">
      <div class="build-welcome-copy">
        <h2>{{ t('build.welcomeTitle') }}</h2>
        <p>{{ t('build.welcomeText') }}</p>
        <div class="build-welcome-actions"><button class="build-welcome-create" type="button" @click="$emit('create', chosen)">{{ t('build.create') }} <span aria-hidden="true">→</span></button><button type="button" @click="$emit('import')">{{ t('build.import') }}</button></div>
      </div>
      <div class="build-welcome-art">
        <svg v-if="art" :viewBox="`${art.rect.x} ${art.rect.y} ${art.rect.w} ${art.rect.h}`" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><image :href="art.url" :width="art.atlasWidth" :height="art.atlasHeight" /></svg>
        <div class="build-welcome-caption"><span>{{ t('build.selectedClass') }}</span><strong>{{ t('build.class.' + character.name) }}</strong><small>{{ t('build.welcomeAttributes', character.attributes) }}</small></div>
      </div>
    </div>
    <div class="build-class-heading"><h3>{{ t('build.chooseClass') }}</h3><span>{{ t('build.welcomeClassHint') }}</span></div>
    <div class="build-class-grid" role="group" :aria-label="t('build.chooseClass')">
      <button v-for="entry in classes" :key="entry.id" type="button" class="build-class-card" :class="{ selected: chosen === entry.id }" :aria-pressed="chosen === entry.id" :data-build-class="entry.id" @click="chosen = entry.id">
        <svg v-if="entry.art" :viewBox="`${entry.art.rect.x} ${entry.art.rect.y} ${entry.art.rect.w} ${entry.art.rect.h}`" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><image :href="entry.art.url" :width="entry.art.atlasWidth" :height="entry.art.atlasHeight" /></svg>
        <span>{{ t('build.class.' + entry.name) }}</span><span v-if="chosen === entry.id" class="build-class-check" aria-hidden="true">✓</span>
      </button>
    </div>
    <small class="muted">{{ t('build.welcomeSource') }}</small>
  </div>
</template>
<style scoped>
.build-welcome { display: grid; gap: 16px; max-width: 1280px; margin: 0 auto; width: 100%; }
.build-welcome-hero { display: grid; grid-template-columns: 1.2fr 1fr; min-height: 240px; border: 1px solid var(--control-border); border-radius: 5px; overflow: hidden; background: var(--control-surface); }
.build-welcome-copy { padding: clamp(18px, 3vw, 38px); align-self: center; }
.build-welcome-copy h2 { font-size: clamp(26px, 3vw, 40px); line-height: 1.15; margin: 14px 0; max-width: 520px; }
.build-welcome-copy > p { color: var(--muted); line-height: 1.7; max-width: 460px; font-size: 13px; }
.build-welcome-actions { display: flex; flex-wrap: wrap; gap: 10px; margin: 24px 0; }
.build-welcome .build-welcome-create { padding: 11px 22px; border-color: var(--control-gold) !important; background: var(--control-selected) !important; font-weight: 600; }
.build-welcome-create span { margin-left: 18px; }
.build-welcome-art { position: relative; min-height: 240px; overflow: hidden; background: var(--panel); }
.build-welcome-art > svg { position: absolute; width: 100%; height: 100%; }
.build-welcome-caption { position: absolute; inset: auto 0 0; padding: 40px 24px 22px; background: linear-gradient(transparent, var(--panel) 70%); display: grid; gap: 5px; }
.build-welcome-caption span, .build-welcome-caption small { color: var(--muted); font-size: 11px; }
.build-welcome-caption strong { font-size: 25px; color: var(--control-text); }
.build-class-heading { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: baseline; gap: 8px; }
.build-class-heading h3 { margin: 4px 0 0; font-size: 15px; }
.build-class-heading span { font-size: 11px; color: var(--muted); }
.build-class-grid { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)); gap: 10px; }
.build-welcome .build-class-card { position: relative; height: 98px; overflow: hidden; text-align: left; padding: 0; isolation: isolate; }
.build-class-card svg { position: absolute; inset: 0; width: 100%; height: 100%; opacity: .65; z-index: -1; }
.build-class-card > span:first-of-type { position: absolute; inset: auto 0 0; padding: 24px 10px 10px; background: linear-gradient(transparent, var(--panel)); font-weight: 600; }
.build-welcome .build-class-card.selected { border-color: var(--control-gold) !important; outline: 1px solid var(--control-gold); }
.build-class-card.selected svg, .build-class-card:hover svg { opacity: 1; }
.build-class-check { position: absolute; top: 6px; right: 8px; color: var(--control-gold); }
@media (max-width: 1050px) { .build-welcome-copy { padding: 28px; } .build-class-grid { gap: 8px; } }
@media (max-width: 700px) { .build-welcome-hero { grid-template-columns: 1fr; } .build-welcome-art { min-height: 260px; } .build-class-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); } }
</style>
