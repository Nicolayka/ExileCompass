<script setup lang="ts">
import { computed } from 'vue';
import { buildClass } from '../core/features/build-tree';
import type { BuildProfile, BuildStat } from '../core/features/build-profile';
import type { BuildResult } from '../core/features/build-engine';
import { buildGem, buildGemManaCost, effectiveBuildGemLevel } from '../core/features/build-gems';
import { buildSkillName } from '../core/features/build-skills';
import { treePortrait } from './build-tree-art';
import { buildNumberFormat } from './build-number-format';
import { buildHitTypes } from '../core/features/build-defence';
import { evaluateBuildDefenceScenario, useBuildDefenceScenario } from './build-defence-scenario';

const props = defineProps<{
  profile: BuildProfile;
  result?: BuildResult | null;
  dps?: number;
  skillId?: string;
  weaponSet?: 1 | 2 | 3;
  language: 'ru' | 'en';
  t: (key: string) => string;
}>();
defineEmits<{ calculations: []; skill: [id: string] }>();
const character = computed(() => buildClass(props.profile.classId));
const art = computed(() => treePortrait(character.value, props.profile.ascendancyId));
const format = computed(() => buildNumberFormat(props.language));
const scenario = useBuildDefenceScenario();
const effectivePool = computed(() => {
  const result = props.result;
  return result ? evaluateBuildDefenceScenario(scenario, result.hitDefence, result.stats.evasion?.value ?? 0, result.stats.blockChance?.value ?? 0).repeated?.effectivePool : undefined;
});
const selected = computed(() => props.profile.skills.find(skill => skill.id === props.skillId));
const offence = computed(() => props.dps === undefined ? undefined : props.result?.skills.find(skill => skill.id === props.skillId));
const manaCost = computed(() => {
  const skill = selected.value;
  const gem = buildGem(skill?.gemId);
  return gem && skill ? buildGemManaCost(gem, effectiveBuildGemLevel(gem, skill.level, props.profile, props.weaponSet ?? 1)) : undefined;
});
const attributeStats: BuildStat[] = ['str', 'dex', 'int'];
const defenceStats: BuildStat[][] = [
  ['life', 'lifeRegen', 'mana', 'manaRegen', 'es', 'esRecharge', 'spirit'],
  ['armour', 'evasion', 'blockChance'],
  ['fire', 'cold', 'lightning', 'chaos'],
];
const percentStats = new Set(['fire', 'cold', 'lightning', 'chaos', 'blockChance']);
const caps = { fire: 'maxFire', cold: 'maxCold', lightning: 'maxLightning', chaos: 'maxChaos' } as const;
const offenceMetrics = computed(() => {
  const hit = offence.value;
  if (!hit) return [];
  const attack = hit.attack;
  const cost = manaCost.value;
  const manaMultiplier = attack?.manaMultiplier ?? 1;
  return [
    { label: 'build.hit', value: hit.hit },
    { label: attack ? 'build.attack.aps' : 'build.casts', value: hit.casts },
    ...(hit.casts > 0 ? [{ label: attack ? 'build.calc.attackTime' : 'build.calc.castTime', value: 1 / hit.casts, unit: ' ' + props.t('build.calc.seconds') }] : []),
    { label: attack ? 'build.attack.confirmedCrit' : 'build.stat.critChance', value: hit.critChance, unit: '%' },
    { label: 'build.calc.critMultiplier', value: 100 + hit.critBonus, unit: '%' },
    ...(attack ? [{ label: 'build.attack.accuracy', value: attack.hitChance, unit: '%' }] : []),
    { label: 'build.dps', value: hit.dps },
    ...(cost === undefined ? [] : [
      { label: 'build.summary.baseMana', value: cost },
      { label: manaMultiplier !== 1 ? 'build.attack.manaEstimate' : 'build.calc.baseManaRate', value: cost * hit.casts * manaMultiplier },
    ]),
  ];
});
function overCap(stat: BuildStat) {
  if (!(stat in caps)) return 0;
  const current = props.result?.stats[stat]?.uncapped;
  const cap = props.result?.stats[caps[stat as keyof typeof caps]]?.value;
  return current !== undefined && cap !== undefined ? Math.max(0, current - cap) : 0;
}
type SummaryRow = { key: string; label: string; value: number; unit?: string; excess?: number; context?: string };
const summaryGroups = computed<SummaryRow[][]>(() => {
  const result = props.result;
  if (!result) return [];
  const statRows = (stats: BuildStat[]): SummaryRow[] => stats.flatMap(stat => {
    const calculation = result.stats[stat];
    return calculation ? [{
      key: stat, label: props.t('build.stat.' + stat), value: calculation.value,
      unit: percentStats.has(stat) ? '%' : undefined, excess: overCap(stat),
    }] : [];
  });
  const hitRows: SummaryRow[] = buildHitTypes.map(type => ({
    key: type + '-max-hit', label: props.t('build.summary.maxHit.' + type), value: result.hitDefence[type].maximum,
  }));
  if (effectivePool.value !== undefined) hitRows.unshift({
    key: 'ehp', label: props.t('build.ehp.pool'), value: effectivePool.value, context: props.t('build.summary.scenarioContext'),
  });
  return [
    offenceMetrics.value.map(row => ({ ...row, key: row.label, label: props.t(row.label) })),
    statRows(attributeStats), hitRows, ...defenceStats.map(statRows),
  ].filter(rows => rows.length);
});
</script>

<template>
  <section class="build-summary" :aria-label="t('build.characterHeading')">
    <h2>{{ profile.name }}</h2>
    <div class="build-summary-identity">
      <svg v-if="art" :viewBox="`${art.rect.x} ${art.rect.y} ${art.rect.w} ${art.rect.h}`" preserveAspectRatio="xMidYMin slice" aria-hidden="true">
        <image :href="art.url" :width="art.atlasWidth" :height="art.atlasHeight" />
      </svg>
      <div>
        <strong>{{ t('build.class.' + character.name) }}</strong>
        <span v-if="profile.ascendancyId">{{ t('build.ascendancy.' + profile.ascendancyId) }}</span>
        <span>{{ t('build.level') }} {{ profile.level }}</span>
      </div>
    </div>
    <slot />
    <div v-if="result !== undefined" class="build-summary-stats">
      <div class="build-summary-stat-header">
        <h3>{{ t('build.calc.summary') }}</h3>
      </div>
      <template v-if="result">
        <label v-if="profile.skills.length" class="summary-skill">
          {{ t('build.calc.activeSkill') }}
          <select :value="skillId" @change="$emit('skill', ($event.target as HTMLSelectElement).value)">
            <option v-for="skill in profile.skills" :key="skill.id" :value="skill.id">{{ buildSkillName(skill, language) }}</option>
          </select>
        </label>
        <dl v-for="rows in summaryGroups" :key="rows[0]!.key" class="summary-metrics"
          :class="{ 'build-summary-dps': rows[0]!.key === 'build.hit' }">
          <div v-for="{ key, label, value, unit, excess, context } in rows" :key="key" :data-stat="key">
            <dt :title="context">{{ label }}</dt>
            <dd :class="{ 'summary-zero': value === 0 }">
              <span :title="format.exact(value) + (unit ?? '')">{{ format.summary(value) }}{{ unit }}</span>
              <small v-if="excess" :title="'+' + format.exact(excess) + '%'"> (+{{ format.summary(excess) }}%)</small>
            </dd>
          </div>
        </dl>
      </template>
      <button class="summary-open" type="button" @click="$emit('calculations')">{{ t('build.calc.open') }}</button>
    </div>
  </section>
</template>

<style scoped>
.build-summary { min-width: 0; color: var(--control-text); }
.build-summary h2 { margin: 0 0 10px; padding: 8px; border-block: 1px solid var(--control-border); color: var(--control-gold); font-size: 15px; overflow-wrap: anywhere; }
.build-summary-identity { display: grid; grid-template-columns: auto 1fr; align-items: center; gap: 10px; margin-bottom: 12px; }
.build-summary-identity svg { width: 52px; height: 58px; border: 1px solid var(--control-border); }
.build-summary-identity div { min-width: 0; display: grid; gap: 3px; overflow-wrap: anywhere; }
.build-summary-identity span, .build-summary-stat-header span { font-size: 11px; color: var(--muted); }
.build-summary-stats { display: grid; gap: 9px; margin-top: 12px; }
.build-summary-stat-header { display: flex; justify-content: space-between; align-items: baseline; gap: 5px; border-bottom: 1px solid var(--control-border); margin-bottom: 7px; }
.build-summary-stat-header h3 { margin: 0 0 5px; font-size: 13px; color: var(--control-gold); }
.summary-skill { display: grid; grid-template-columns: minmax(0, 1fr); gap: 5px; color: var(--muted); font-size: 11px; }
.summary-skill select { width: 100%; }
.build-summary .summary-metrics {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 2px;
  margin: 0;
  padding: 3px 0;
}
.summary-metrics + .summary-metrics {
  border-top: 1px solid color-mix(in srgb, var(--control-border) 52%, transparent);
  padding-top: 7px;
}
.summary-metrics > div {
  display: grid;
  grid-template-columns: minmax(0, 1fr) fit-content(62%);
  align-items: baseline;
  column-gap: 6px;
}
.summary-metrics dt {
  min-width: 0;
  font-size: 11px;
  line-height: 1.3;
  overflow-wrap: anywhere;
}
.summary-metrics dt::after { content: ':'; }
.summary-metrics dd {
  min-width: 0;
  margin: 0;
  text-align: right;
  font-size: 12px;
  line-height: 1.25;
  color: var(--text);
  font-weight: 550;
  overflow-wrap: anywhere;
  font-variant-numeric: tabular-nums;
}
.summary-metrics dd span { white-space: nowrap; }
.summary-metrics dd small { color: var(--muted); font-weight: normal; }
.summary-metrics .summary-zero { color: var(--muted); font-weight: 400; }
.summary-metrics :is([data-stat="build.dps"], [data-stat="ehp"]) :is(dt, dd) { color: var(--control-gold); font-weight: 650; }
.summary-open { justify-self: stretch; }
.build-summary :is([data-stat="str"], [data-stat^="fire"]) dt { color: #ffa382; }
.build-summary [data-stat="dex"] dt { color: #9dcf9d; }
.build-summary :is([data-stat="int"], [data-stat^="cold"], [data-stat="mana"], [data-stat="manaRegen"]) dt { color: #99cfff; }
.build-summary :is([data-stat="life"], [data-stat="lifeRegen"]) dt { color: #ffa382; }
.build-summary :is([data-stat="es"], [data-stat="esRecharge"]) dt { color: #9ad4d7; }
.build-summary [data-stat^="lightning"] dt { color: #f3db84; }
.build-summary [data-stat^="chaos"] dt { color: #d7a4ec; }
</style>
