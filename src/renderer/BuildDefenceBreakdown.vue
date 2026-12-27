<script setup lang="ts">
import { computed, toRefs } from 'vue';
import { armourHitRatio, armourReductionCap, buildHitReduction, buildHitTypes, type BuildHitDefence, type BuildHitType } from '../core/features/build-defence';
import { buildNumberFormat } from './build-number-format';
import { evaluateBuildDefenceScenario, useBuildDefenceScenario } from './build-defence-scenario';

const props = defineProps<{
  defence: Record<BuildHitType, BuildHitDefence>;
  evasion: number;
  block: number;
  language: 'ru' | 'en';
  t: (key: string) => string;
}>();
const scenario = useBuildDefenceScenario();
const { sample, type, accuracy, evadable, blockable } = toRefs(scenario);
const numbers = computed(() => buildNumberFormat(props.language));
const outcome = computed(() => evaluateBuildDefenceScenario(scenario, props.defence, props.evasion, props.block));
const incoming = computed(() => outcome.value.incoming);
const evadeChance = computed(() => outcome.value.evadeChance);
const blockChance = computed(() => outcome.value.blockChance);
const repeated = computed(() => outcome.value.repeated);
</script>

<template>
  <section class="defence-breakdown">
    <header>
      <h3>{{ t('build.defence.maxHit') }}</h3>
      <label>{{ t('build.defence.incoming') }} <input v-model.number="sample" type="number" min="1" step="1" /></label>
    </header>
    <p class="muted">{{ t('build.defence.scope') }}</p>
    <table>
      <thead><tr><th scope="col">{{ t('build.calc.damageType') }}</th><th scope="col">{{ t('build.defence.threshold') }}</th><th scope="col">{{ t('build.defence.damageTaken') }}</th></tr></thead>
      <tbody>
        <tr v-for="type in buildHitTypes" :key="type" :data-hit-type="type">
          <th scope="row">{{ t('build.damageType.' + type) }}</th>
          <td :title="numbers.exact(defence[type].maximum)">{{ numbers.summary(defence[type].maximum) }}</td>
          <td>{{ incoming === null ? '—' : numbers.output(incoming * (1 - buildHitReduction(defence[type], incoming))) }}</td>
        </tr>
      </tbody>
    </table>
    <details v-for="type in buildHitTypes" :key="type">
      <summary>{{ t('build.damageType.' + type) }}</summary>
      <dl>
        <div><dt>{{ t('build.stat.life') }}</dt><dd>{{ numbers.integer(defence[type].life) }}</dd></div>
        <div><dt>{{ t('build.stat.es') }}</dt><dd>{{ numbers.integer(defence[type].energyShield) }}<template v-if="defence[type].shieldMultiplier !== 1"> ÷ {{ defence[type].shieldMultiplier }}</template></dd></div>
        <div><dt>{{ t('build.defence.pool') }}</dt><dd>{{ numbers.detail(defence[type].pool) }}</dd></div>
        <div v-if="type === 'physical'"><dt>{{ t('build.stat.armour') }}</dt><dd>{{ numbers.integer(defence[type].armour) }}</dd></div>
        <div v-else><dt>{{ t('build.stat.' + type) }}</dt><dd>{{ numbers.detail(defence[type].resistance) }}%</dd></div>
        <div v-if="incoming !== null"><dt>{{ t('build.defence.reduction') }}</dt><dd>{{ numbers.detail(buildHitReduction(defence[type], incoming) * 100) }}%</dd></div>
      </dl>
      <p v-if="type === 'chaos'" class="muted">{{ t('build.defence.chaosShield') }}</p>
      <template v-if="type === 'physical'">
        <p class="defence-formula">
          {{ t('build.defence.armourFormula') }} <code>min({{ numbers.detail(armourReductionCap) }}, A ÷ (A + {{ armourHitRatio }} × H))</code>
        </p>
        <p class="defence-formula">
          {{ t('build.defence.threshold') }} <code>{{ numbers.detail(defence[type].maximum) }} × (1 − {{ numbers.detail(buildHitReduction(defence[type], defence[type].maximum) * 100) }}%) ≈ {{ numbers.detail(defence[type].pool) }}</code>
        </p>
      </template>
      <p v-else class="defence-formula">
        {{ t('build.defence.threshold') }} <code>{{ numbers.detail(defence[type].pool) }} ÷ (1 − {{ numbers.detail(defence[type].resistance) }}%) ≈ {{ numbers.integer(defence[type].maximum) }}</code>
      </p>
    </details>
    <details class="repeated-hits" open>
      <summary>{{ t('build.ehp.title') }}</summary>
      <div class="scenario-fields">
        <label>{{ t('build.calc.damageType') }}
          <select v-model="type">
            <option v-for="damageType in buildHitTypes" :key="damageType" :value="damageType">{{ t('build.damageType.' + damageType) }}</option>
          </select>
        </label>
        <label>{{ t('build.ehp.accuracy') }} <input v-model.number="accuracy" type="number" min="0" step="1" :disabled="!evadable" /></label>
        <label class="check"><input v-model="evadable" type="checkbox" />{{ t('build.ehp.evadable') }}</label>
        <label class="check"><input v-model="blockable" type="checkbox" />{{ t('build.ehp.blockable') }}</label>
      </div>
      <dl v-if="repeated" class="scenario-results">
        <div><dt>{{ t('build.ehp.evade') }}</dt><dd>{{ numbers.detail(evadeChance ?? 0) }}%</dd></div>
        <div><dt>{{ t('build.stat.blockChance') }}</dt><dd>{{ numbers.detail(blockChance) }}%</dd></div>
        <div><dt>{{ t('build.ehp.passChance') }}</dt><dd>{{ numbers.detail(repeated.passChance * 100) }}%</dd></div>
        <div><dt>{{ t('build.ehp.damagingHits') }}</dt><dd>{{ numbers.integer(repeated.damagingHits) }}</dd></div>
        <div><dt>{{ t('build.ehp.attempts') }}</dt><dd>{{ numbers.rate(repeated.attempts) }}</dd></div>
        <div><dt>{{ t('build.ehp.pool') }}</dt><dd data-build-ehp :title="numbers.exact(repeated.effectivePool)">{{ numbers.summary(repeated.effectivePool) }}</dd></div>
      </dl>
      <p v-if="repeated && evadable && evasion > 0" class="defence-formula">
        {{ t('build.ehp.evade') }}
        <code>{{ numbers.detail(.95) }} × {{ numbers.detail(evasion) }} ÷ ({{ numbers.detail(evasion) }} + 4 × {{ numbers.detail(Number(accuracy)) }}) ≈ {{ numbers.detail(evadeChance ?? 0) }}%</code>
      </p>
      <p v-if="repeated" class="defence-formula">
        {{ t('build.ehp.poolFormula') }}
        <code>{{ numbers.detail(defence[type].pool) }} ÷ ({{ numbers.detail(repeated.taken) }} ÷ {{ numbers.detail(incoming ?? 0) }}) ÷ {{ numbers.detail(repeated.passChance) }} ≈ {{ numbers.integer(repeated.effectivePool) }}</code>
      </p>
      <p class="muted scenario-scope">{{ t('build.ehp.scope') }}</p>
    </details>
  </section>
</template>

<style scoped>
.defence-breakdown { grid-column: 1 / -1; min-width: 0; border: 1px solid var(--control-border); border-radius: 5px; background: var(--control-surface); }
header { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 6px 12px; padding: 8px 10px; background: var(--control-selected); }
h3, p { margin: 0; }
h3 { font-size: 13px; color: var(--control-gold); }
label { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; }
input { width: 100px; }
.defence-breakdown > p { padding: 8px 10px; }
table { width: 100%; border-collapse: collapse; }
th, td { padding: 5px 8px; text-align: right; border-top: 1px solid var(--control-border); }
th:first-child { text-align: left; }
td, dd { font-variant-numeric: tabular-nums; }
td:nth-child(2) { color: var(--control-gold); }
details { border-top: 1px solid var(--control-border); padding: 6px 10px; }
summary { cursor: pointer; }
dl { display: grid; grid-template-columns: minmax(0, 1fr); gap: 4px; margin: 6px 0; }
dl div { display: flex; justify-content: space-between; gap: 6px; }
dd { margin: 0; }
.defence-formula { padding-top: 6px; overflow-wrap: anywhere; }
.scenario-fields { display: flex; flex-wrap: wrap; gap: 7px 12px; margin-block: 9px; }
.scenario-fields .check input { width: auto; }
.scenario-results { font-variant-numeric: tabular-nums; }
.scenario-results dd[data-build-ehp] { color: var(--control-gold); font-weight: 700; }
.scenario-scope { margin-top: 9px; }
</style>
