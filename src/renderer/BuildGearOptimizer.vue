<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { buildGearGoalStats, optimizeBuildGear, type BuildGearGoals, type BuildGearGoalStat } from '../core/features/build-gear-optimizer';
import type { BuildGearSlot, BuildProfile } from '../core/features/build-profile';
import { parseItemString } from '../core/features/price-check/item-parser';
import { buildNumberFormat } from './build-number-format';

const props = defineProps<{
  profile: BuildProfile;
  items: readonly string[];
  weaponSet: 1 | 2 | 3;
  skillId?: string;
  language: 'ru' | 'en';
  slotLabel: (slot: BuildGearSlot) => string;
  t: (key: string) => string;
}>();
const emit = defineEmits<{ apply: [gear: BuildProfile['gear']] }>();
const goals = ref<BuildGearGoals>({});
const proposal = ref<ReturnType<typeof optimizeBuildGear>>();
const error = ref('');
const percent = (stat: BuildGearGoalStat) => stat !== 'life' && stat !== 'es';
const format = computed(() => buildNumberFormat(props.language));
watch(() => [props.profile, props.items, props.weaponSet, props.skillId], () => { proposal.value = undefined; error.value = ''; }, { deep: true });

function setGoal(stat: BuildGearGoalStat, value: number) {
  if (Number.isNaN(value)) delete goals.value[stat];
  else goals.value[stat] = value;
  proposal.value = undefined;
  error.value = '';
}
function search() {
  error.value = '';
  try {
    proposal.value = optimizeBuildGear(props.profile, props.items, goals.value, props.weaponSet, props.skillId);
  } catch (cause) {
    proposal.value = undefined;
    error.value = cause instanceof Error && cause.message.startsWith('build.') ? cause.message : 'build.gearGoal.failed';
  }
}
function itemName(text: string) {
  const { name, baseType } = parseItemString(text);
  return name ? `${name} · ${baseType}` : baseType;
}
const totals = computed(() => {
  if (!proposal.value) return [];
  const { baseline, result } = proposal.value;
  const otherStats = ['str', 'dex', 'int', 'mana', 'spirit', 'armour', 'evasion', 'blockChance'] as const;
  const rows = [...buildGearGoalStats.filter(stat => goals.value[stat] === undefined), ...otherStats].map(stat => ({
    key: stat, label: props.t('build.stat.' + stat), before: baseline.stats[stat]?.value, after: result.stats[stat]?.value,
    unit: ['fire', 'cold', 'lightning', 'chaos', 'blockChance'].includes(stat) ? '%' : '',
  })).filter(row => row.before !== row.after);
  const before = baseline.skills.find(skill => skill.id === props.skillId)?.dps;
  const after = result.skills.find(skill => skill.id === props.skillId)?.dps;
  return [...rows, ...(before !== after ? [{ key: 'dps', label: props.t('build.dps'), before, after, unit: '' }] : [])];
});
</script>

<template>
  <details class="settings-group build-gear-goals">
    <summary>{{ t('build.gearGoal.title') }}</summary>
    <div class="settings-group-body">
      <p class="muted">{{ t('build.gearGoal.scope') }}</p>
      <form class="goal-form" @submit.prevent="search">
        <label v-for="stat in buildGearGoalStats" :key="stat">
          {{ t('build.stat.' + stat) }}<template v-if="percent(stat)">, %</template>
          <input type="number" min="0" :max="percent(stat) ? 90 : 1000000" step="any"
            :value="goals[stat]" @input="setGoal(stat, ($event.target as HTMLInputElement).valueAsNumber)" />
        </label>
        <button type="submit" :disabled="!Object.keys(goals).length">{{ t('build.gearGoal.find') }}</button>
      </form>
      <p v-if="error" class="warn" role="alert">{{ t(error) }}</p>
      <template v-if="proposal">
        <table class="goal-table">
          <thead><tr><th scope="col">{{ t('build.calc.summary') }}</th><th scope="col">{{ t('build.gearGoal.before') }}</th><th scope="col">{{ t('build.gearGoal.after') }}</th><th scope="col">{{ t('build.gearGoal.target') }}</th></tr></thead>
          <tbody>
            <tr v-for="{ stat, target } in proposal.targets" :key="stat">
              <th scope="row">{{ t('build.stat.' + stat) }}</th>
              <td>{{ format.summary(proposal.baseline.stats[stat]?.value ?? 0) }}{{ percent(stat) ? '%' : '' }}</td>
              <td :class="{ warn: (proposal.result.stats[stat]?.value ?? 0) < target }">{{ format.summary(proposal.result.stats[stat]?.value ?? 0) }}{{ percent(stat) ? '%' : '' }}</td>
              <td>{{ format.summary(target) }}{{ percent(stat) ? '%' : '' }}</td>
            </tr>
            <tr v-for="row in totals" :key="row.key">
              <th scope="row">{{ row.label }}</th>
              <td>{{ row.before === undefined ? '—' : format.summary(row.before) + row.unit }}</td>
              <td>{{ row.after === undefined ? '—' : format.summary(row.after) + row.unit }}</td>
              <td>—</td>
            </tr>
          </tbody>
        </table>
        <p v-if="!proposal.exhaustive" class="muted">{{ t('build.gearGoal.bounded') }}</p>
        <p v-if="proposal.result.issues.length" class="muted">{{ t('build.gearCompare.partial') }}</p>
        <ol v-if="proposal.changes.length" class="goal-replacements">
          <li v-for="{ slot, text, impact } in proposal.changes" :key="slot">
            <strong>{{ slotLabel(slot) }}</strong>
            <span v-if="profile.gear[slot]" class="muted">{{ itemName(profile.gear[slot]!) }} → </span>
            <span>{{ itemName(text) }}</span>
            <ul v-if="impact.length" :aria-label="t('build.gearGoal.impact')">
              <li v-for="{ stat, delta } in impact" :key="stat">
                {{ t('build.stat.' + stat) }} {{ delta > 0 ? '+' : '' }}{{ format.summary(delta) }}{{ percent(stat) ? ' ' + t('build.gearGoal.points') : '' }}
              </li>
            </ul>
          </li>
        </ol>
        <button v-if="proposal.changes.length" type="button" class="apply-gear-goal" @click="emit('apply', proposal.gear)">{{ t('build.gearGoal.apply') }}</button>
        <p v-else class="muted">{{ t('build.gearGoal.keep') }}</p>
      </template>
    </div>
  </details>
</template>

<style scoped>
.goal-form { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(150px, 100%), 1fr)); gap: 7px; align-items: end; }
.goal-form input { width: 100%; }
.goal-form button { justify-self: start; }
.goal-table { width: 100%; border-collapse: collapse; font-variant-numeric: tabular-nums; }
.goal-table :is(td, th) { padding: 5px 6px; border-bottom: 1px solid var(--control-border); text-align: end; }
.goal-table th:first-child { text-align: start; }
.goal-replacements { display: grid; gap: 6px; margin: 0; padding-inline-start: 20px; }
.goal-replacements li { overflow-wrap: anywhere; }
.goal-replacements strong { margin-inline-end: 6px; }
.apply-gear-goal { justify-self: start; }
</style>
