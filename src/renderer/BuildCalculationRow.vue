<script setup lang="ts">
import { computed } from 'vue';
import type { BuildCalculation } from '../core/features/build-engine';

const props = defineProps<{
  label: string;
  calculation: BuildCalculation;
  format: (value: number) => string;
  summaryFormat?: (value: number) => string;
  sourceName: (modifier: BuildCalculation['modifiers'][number]) => string;
  t: (key: string) => string;
  unit?: string;
  value?: number;
  cap?: number;
  showOrigins?: boolean;
}>();
const gearBase = computed(() => props.calculation.modifiers
  .filter(modifier => modifier.slot && modifier.kind === 'flat')
  .reduce((sum, modifier) => sum + modifier.value, 0));
const treeIncrease = computed(() => props.calculation.modifiers
  .filter(modifier => modifier.nodeId && !modifier.jewel && modifier.kind === 'increased')
  .reduce((sum, modifier) => sum + modifier.value, 0));
const otherFlat = computed(() => props.calculation.flat - (props.showOrigins ? gearBase.value : 0));
const finalValue = computed(() => props.value ?? props.calculation.value);
const beforeCap = computed(() => props.calculation.uncapped ?? props.calculation.value);
const adjusted = computed(() => Boolean(props.calculation.rounding || props.calculation.minimum !== undefined || beforeCap.value !== finalValue.value));
const expression = computed(() => {
  const { base, flat, increased, more } = props.calculation;
  const format = props.format;
  const start = base === 0 ? format(flat) : flat === 0 ? format(base)
    : `${format(base)} ${flat < 0 ? '−' : '+'} ${format(Math.abs(flat))}`;
  const scale = Math.max(0, 1 + increased / 100);
  const factors = [scale, more].filter(factor => factor !== 1);
  return [base !== 0 && flat !== 0 && factors.length ? `(${start})` : start, ...factors.map(format)].join(' × ');
});
</script>

<template>
  <details class="calculation-row">
    <summary><span>{{ label }}</span><strong>{{ (summaryFormat ?? format)(finalValue) }}{{ unit }}</strong></summary>
    <div class="calculation-row-detail">
      <dl>
        <div v-if="calculation.base || !calculation.flat"><dt>{{ t('build.calc.base') }}</dt><dd>{{ format(calculation.base) }}{{ unit }}</dd></div>
        <div v-if="calculation.basis">
          <dt>{{ t('build.stat.' + calculation.basis.stat) }}</dt>
          <dd>{{ format(calculation.basis.maximum) }} × {{ format(calculation.basis.percent) }}%</dd>
        </div>
        <div v-if="showOrigins && gearBase"><dt>{{ t('build.calc.gearBase') }}</dt><dd>{{ format(gearBase) }}{{ unit }}</dd></div>
        <div v-if="otherFlat"><dt>{{ t(showOrigins && gearBase ? 'build.calc.otherFlat' : 'build.flat') }}</dt><dd>{{ format(otherFlat) }}{{ unit }}</dd></div>
        <div v-if="showOrigins && treeIncrease"><dt>{{ t('build.calc.treeIncrease') }}</dt><dd>{{ format(treeIncrease) }}%</dd></div>
        <div v-if="calculation.increased && (!showOrigins || treeIncrease !== calculation.increased)"><dt>{{ t('build.increased') }}</dt><dd>{{ format(calculation.increased) }}%</dd></div>
        <div v-if="calculation.more !== 1"><dt>{{ t('build.calc.moreFactor') }}</dt><dd>×{{ format(calculation.more) }}</dd></div>
        <div v-if="calculation.rounding">
          <dt>{{ t('build.calc.' + (calculation.rounding.mode === 'nearest' ? 'roundNearest' : 'truncate')) }}</dt>
          <dd>{{ format(calculation.rounding.from) }} → {{ format(calculation.rounding.to) }}{{ unit }}</dd>
        </div>
        <div v-if="calculation.minimum !== undefined"><dt>{{ t('build.calc.minimum') }}</dt><dd>{{ format(calculation.minimum) }}{{ unit }}</dd></div>
        <template v-if="cap !== undefined">
          <div v-if="beforeCap !== finalValue && !calculation.rounding"><dt>{{ t('build.calc.uncapped') }}</dt><dd>{{ format(beforeCap) }}{{ unit }}</dd></div>
          <div><dt>{{ t('build.calc.cap') }}</dt><dd>{{ format(cap) }}{{ unit }}</dd></div>
          <div v-if="unit === '%' && calculation.uncapped !== undefined && calculation.uncapped > cap"><dt>{{ t('build.calc.overcap') }}</dt><dd>+{{ format(calculation.uncapped - cap) }}%</dd></div>
        </template>
      </dl>
      <code v-if="calculation.flat || calculation.increased || calculation.more !== 1 || adjusted" class="calculation-expression">
        {{ expression }}<template v-if="adjusted"> → {{ format(finalValue) }}{{ unit }}</template>
      </code>
      <ul v-if="calculation.modifiers.length">
        <li v-for="(modifier, index) in calculation.modifiers" :key="index">
          <span>{{ sourceName(modifier) }} · {{ t('build.stat.' + modifier.stat) }}</span>
          <span>{{ modifier.value > 0 ? '+' : '' }}{{ format(modifier.value) }}{{ modifier.kind === 'flat' ? unit : '%' }} · {{ t('build.' + modifier.kind) }}</span>
        </li>
      </ul>
    </div>
  </details>
</template>

<style scoped>
.calculation-row > summary { cursor: pointer; display: flex; align-items: baseline; gap: 8px; padding: 8px 10px; list-style: none; }
.calculation-row > summary::before { content: '▸'; color: var(--muted); }
.calculation-row[open] > summary::before { content: '▾'; }
.calculation-row > summary:hover, .calculation-row[open] > summary { background: var(--control-hover); }
.calculation-row strong { margin-left: auto; color: var(--control-gold); font-variant-numeric: tabular-nums; white-space: nowrap; }
.calculation-row-detail { padding: 8px 10px 10px 23px; }
.calculation-row-detail dl, .calculation-row-detail ul { display: block; margin: 0; padding: 0; }
.calculation-expression { display: block; margin-top: 6px; white-space: normal; overflow-wrap: anywhere; }
.calculation-row-detail ul { margin-top: 8px; border-top: 1px solid var(--control-border); list-style: none; }
.calculation-row-detail dl div, .calculation-row-detail li { display: flex; justify-content: space-between; gap: 4px 12px; flex-wrap: wrap; padding: 3px 0; overflow-wrap: anywhere; }
.calculation-row-detail dd { margin: 0; }
.calculation-row-detail dt, .calculation-row-detail li span:first-child { color: var(--muted); }
</style>
