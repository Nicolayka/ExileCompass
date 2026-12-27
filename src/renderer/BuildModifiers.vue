<script setup lang="ts">
import { buildStats, type BuildModifier, type BuildStat } from '../core/features/build-profile';
const modifiers = defineModel<BuildModifier[]>({ required: true });
const props = defineProps<{ t: (key: string) => string; stats?: BuildStat[] }>();
function add() {
  modifiers.value = [...modifiers.value, { stat: props.stats?.[0] ?? 'life', kind: 'flat', value: 0, source: '' }];
}
</script>
<template>
  <div class="build-modifiers">
    <div v-for="(modifier, index) in modifiers" :key="index" class="build-modifier-row">
      <input v-model="modifier.source" :aria-label="t('build.modifierSource')" :placeholder="t('build.modifierSource')" maxlength="120" />
      <select v-model="modifier.stat" :aria-label="t('gear.stat')"><option v-for="stat in stats ?? buildStats" :key="stat" :value="stat">{{ t('build.stat.' + stat) }}</option></select>
      <select v-model="modifier.kind" :aria-label="t('build.modifierKind')"><option value="flat">{{ t('build.flat') }}</option><option value="increased">{{ t('build.increased') }}</option><option value="more">{{ t('build.more') }}</option></select>
      <input v-model.number="modifier.value" type="number" :min="modifier.kind === 'more' ? -100 : -1000000" :max="modifier.kind === 'more' ? 1000 : 1000000" :aria-label="t('build.value')" />
      <button type="button" :aria-label="t('history.remove')" @click="modifiers = modifiers.filter((_, position) => position !== index)">×</button>
    </div>
    <button type="button" :disabled="modifiers.length >= 60" @click="add">{{ t('build.addModifier') }}</button>
  </div>
</template>
<style scoped>
.build-modifiers { display: grid; gap: 6px; }
.build-modifier-row { display: grid; grid-template-columns: minmax(100px, 1fr) minmax(100px, 1fr) 100px 80px 26px; gap: 4px; }
.build-modifier-row input, .build-modifier-row select { width: 100%; min-width: 0; }
@media (max-width: 800px) { .build-modifier-row { grid-template-columns: 1fr 1fr; } }
</style>
