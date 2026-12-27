<script setup lang="ts">
import { computed, ref } from 'vue';
import type { BuildCalculation, BuildIssue, BuildResult } from '../core/features/build-engine';
import { activeBuildGear, buildGearForSet, type BuildProfile, type BuildStat } from '../core/features/build-profile';
import { plainTreeText } from '../core/features/build-tree';
import { localizedBuildNode } from '../core/features/build-tree-localization';
import { buildSkillName } from '../core/features/build-skills';
import { buildGem, buildGemManaCost, buildGemRequirements, buildGemWeapons, effectiveBuildGemLevel } from '../core/features/build-gems';
import BuildCalculationRow from './BuildCalculationRow.vue';
import BuildDefenceBreakdown from './BuildDefenceBreakdown.vue';
import { buildNumberFormat } from './build-number-format';
import { weaponSetCount, type WeaponSetId } from './build-pob-weapon-sets';

const props = defineProps<{
  profile: BuildProfile;
  result: BuildResult | null;
  error: string;
  hasWeaponSets: boolean;
  language: 'ru' | 'en';
  t: (key: string, vars?: Record<string, string | number>) => string;
}>();
const skillId = defineModel<string>('skillId', { required: true });
const weaponSet = defineModel<WeaponSetId>('weaponSet', { required: true });
defineEmits<{ skills: [] }>();
const selected = computed(() => props.profile.skills.find(skill => skill.id === skillId.value) ?? props.profile.skills[0]);
const offence = computed(() => props.result?.skills.find(skill => skill.id === selected.value?.id));
const speedLabel = computed(() => props.t(offence.value?.attack ? 'build.attack.aps' : 'build.casts'));
const selectedGem = computed(() => buildGem(selected.value?.gemId));
const damageType = computed(() => selectedGem.value?.damage?.type ?? selected.value?.damageType ?? 'fire');
const damageParts = computed(() => {
  const skill = offence.value;
  return skill?.attack?.parts ?? (skill ? [{ type: damageType.value, damage: skill.damage, multiplier: skill.resistanceMultiplier, resistance: skill.resistance }] : []);
});
const gemCheck = computed(() => selectedGem.value && selected.value ?
  buildGemRequirements(selectedGem.value, selected.value.level, props.profile.level, props.result?.stats,
    buildGemWeapons(activeBuildGear(buildGearForSet(props.profile, weaponSet.value)))) : null);
const tabs = ['overview', 'damage', 'defence', 'resources', 'sources'] as const;
const tab = ref<(typeof tabs)[number]>('overview');
const groups = [
  { tab: 'resources', title: 'attributes', stats: ['str', 'dex', 'int'] },
  { tab: 'resources', title: 'section.resources', stats: ['mana', 'spirit'] },
  { tab: 'resources', title: 'regeneration', stats: ['lifeRegen', 'manaRegen'] },
  { tab: 'defence', title: 'survival', stats: ['life', 'es', 'armour', 'evasion', 'blockChance'] },
  { tab: 'defence', title: 'resistance', stats: ['fire', 'cold', 'lightning', 'chaos'] },
] satisfies { tab: string; title: string; stats: BuildStat[] }[];
const visibleGroups = computed(() => groups.filter(group => tab.value === 'overview' || group.tab === tab.value));
const showDamage = computed(() => tab.value === 'overview' || tab.value === 'damage');
const manaCost = computed(() => {
  const gem = selectedGem.value, skill = selected.value;
  return gem && skill ? buildGemManaCost(gem, effectiveBuildGemLevel(gem, skill.level, props.profile, weaponSet.value)) : undefined;
});
const manaSpend = computed(() => {
  const cost = manaCost.value;
  const skill = offence.value;
  return typeof cost === 'number' && skill ? cost * (skill.attack?.manaMultiplier ?? 1) * skill.casts : undefined;
});
const regenerationStats = new Set<BuildStat>(['lifeRegen', 'manaRegen']);
const caps: Partial<Record<BuildStat, BuildStat>> = { fire: 'maxFire', cold: 'maxCold', lightning: 'maxLightning', chaos: 'maxChaos', blockChance: 'maxBlock' };
const numbers = computed(() => buildNumberFormat(props.language));
const format = (value: number) => numbers.value.detail(value);
const localNode = (id: string) => localizedBuildNode(id, props.profile.classId, props.profile.ascendancyId, props.language, props.profile.variants);
function sourceName(source: BuildCalculation['modifiers'][number] | BuildIssue): string {
  if (source.jewel) return props.t('build.jewel.item') + ' · ' + source.source;
  if (source.nodeId) {
    const node = localNode(source.nodeId);
    const line = source.lineIndex === undefined ? undefined : node?.stats?.[source.lineIndex];
    return plainTreeText(node?.name ?? source.source) + (line ? ' · ' + plainTreeText(line) : '');
  }
  if (source.slot) return props.t('gear.slot.' + source.slot) + ('stat' in source && source.source ? ' · ' + source.source : '');
  if (source.source.startsWith('build.')) return props.t(source.source);
  return source.source || props.t('build.manualBonuses');
}
function issueText(issue: BuildIssue): string {
  if (issue.reason === 'itemRules') return props.t('build.calc.itemRules');
  if (issue.reason === 'bowPairing') return props.t('build.calc.bowPairing');
  if (!issue.nodeId || issue.jewel) return issue.text;
  const lines = localNode(issue.nodeId)?.stats;
  if (issue.lineIndex !== undefined) return plainTreeText(lines?.[issue.lineIndex] ?? issue.text);
  return lines?.length ? lines.map(plainTreeText).join(' · ') : sourceName(issue);
}
function statCap(stat: BuildStat) {
  const cap = caps[stat];
  return cap ? props.result?.stats[cap]?.value : undefined;
}
</script>

<template>
  <section class="calculations">
    <header class="calculation-heading">
      <h2>{{ t('build.tab.calculations') }}</h2>
      <div class="calculation-choices">
        <label v-if="profile.skills.length">
          {{ t('build.calc.activeSkill') }}
          <select :value="selected?.id" @change="skillId = ($event.target as HTMLSelectElement).value">
            <option v-for="skill in profile.skills" :key="skill.id" :value="skill.id">{{ buildSkillName(skill, language) }}</option>
          </select>
        </label>
        <label v-if="hasWeaponSets">
          {{ t('build.calc.passiveSet') }}
          <select v-model.number="weaponSet">
            <option :value="1">{{ t('build.weaponSet.1') }}</option>
            <option :value="2">{{ t('build.weaponSet.2') }}</option>
            <option v-if="weaponSetCount(profile) === 3" :value="3">{{ t('build.weaponSet.3') }}</option>
          </select>
        </label>
      </div>
    </header>
    <p v-if="error" class="warn calculation-message" role="alert">{{ t(error) }}</p>
    <template v-if="result">
      <nav class="calculation-tabs" :aria-label="t('build.tab.calculations')">
        <button v-for="section in tabs" :key="section" type="button" :aria-pressed="tab === section" @click="tab = section">
          {{ t('build.calc.section.' + section) }}
        </button>
      </nav>
      <div v-if="showDamage && offence" class="calculation-highlights">
        <div><span>{{ t('build.dps') }}</span><strong data-build-dps>{{ numbers.output(offence.dps) }}</strong></div>
        <div><span>{{ t('build.hit') }}</span><strong>{{ numbers.output(offence.hit) }}</strong></div>
        <div><span>{{ speedLabel }}</span><strong>{{ numbers.rate(offence.casts) }}</strong></div>
      </div>
      <p v-else-if="showDamage" class="calculation-message">
        {{ t(selectedGem?.attack ? 'build.attack.gemWeapon' : selected?.attack ? 'build.attack.noWeapon' : selected ? 'build.gem.noDamage' : 'build.calc.noSkill') }}
        <button type="button" @click="$emit('skills')">{{ t('build.tab.skills') }}</button>
      </p>
      <p v-if="offence && gemCheck && gemCheck.state !== 'met'" class="warn calculation-message">{{ t('build.gem.preview') }}</p>
      <div v-if="tab !== 'sources'" class="calculation-panels" :class="{ 'is-overview': tab === 'overview' }">
          <BuildDefenceBreakdown v-if="tab === 'defence'" :defence="result.hitDefence"
            :evasion="result.stats.evasion?.value ?? 0" :block="result.stats.blockChance?.value ?? 0" :language="language" :t="t" />
          <article v-if="tab === 'defence' && result.rechargeDelay && result.stats.esRecharge" class="calculation-panel">
            <h3>{{ t('build.calc.recharge') }}</h3>
            <BuildCalculationRow :label="t('build.stat.esRecharge')" :calculation="result.stats.esRecharge" :t="t"
              :format="format" :summary-format="numbers.rate" :source-name="sourceName" />
            <BuildCalculationRow :label="t('build.stat.esRechargeFaster')" :calculation="result.rechargeDelay.startRate" unit="%" :t="t"
              :format="format" :source-name="sourceName" />
            <div class="calculation-line">
              <span>{{ t('build.calc.rechargeDelay') }}</span>
              <strong v-if="result.rechargeDelay.seconds !== null">{{ numbers.rate(result.rechargeDelay.seconds) }} {{ t('build.calc.seconds') }}</strong>
              <strong v-else>—</strong>
            </div>
            <p v-if="result.rechargeDelay.seconds !== null" class="calculation-line">
              <code>{{ format(result.rechargeDelay.baseSeconds) }} ÷ ({{ format(result.rechargeDelay.startRate.value) }} ÷ 100) ≈ {{ numbers.rate(result.rechargeDelay.seconds) }}</code>
            </p>
          </article>
          <article v-if="showDamage && offence && selected" class="calculation-panel offence">
            <h3>{{ t(offence.attack ? 'build.attack.damageHeading' : 'build.calc.offence') }}</h3>
            <div class="damage-table-scroll" tabindex="0" :aria-label="t('build.calc.offence')" role="region">
              <table class="damage-table">
                <thead><tr><th scope="col">{{ t('build.calc.damageType') }}</th><th scope="col">{{ t('build.calc.base') }}</th><th scope="col">{{ t('build.calc.increasedShort') }}</th><th scope="col">{{ t('build.calc.moreShort') }}</th><th scope="col">{{ t('build.attack.after') }}</th></tr></thead>
                <tbody>
                  <tr v-for="part in damageParts" :key="part.type">
                    <th scope="row" :data-damage="part.type">{{ t('build.damageType.' + part.type) }}</th>
                    <td>{{ format(part.damage.base) }}</td><td>{{ format(part.damage.increased) }}%</td><td>×{{ format(part.damage.more) }}</td>
                    <td>{{ format(part.damage.value * part.multiplier) }}</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <template v-for="part in damageParts" :key="part.type">
              <template v-if="part.resistance && part.resistance.penetration.value > 0">
                <BuildCalculationRow :label="t('build.calc.penetrationType', { type: t('build.damageType.' + part.type) })" :calculation="part.resistance.penetration" unit="%" :t="t" :format="format" :source-name="sourceName" />
                <div class="calculation-line">
                  <span>{{ t('build.calc.effectiveResistance') }}</span>
                  <strong>{{ format(part.resistance.target) }}% → {{ format(part.resistance.effective) }}%</strong>
                </div>
              </template>
            </template>
            <template v-if="offence.attack">
              <div v-if="selectedGem?.attack" class="calculation-line"><span>{{ t('build.attack.weaponMultiplier') }}</span><strong>×{{ format(offence.attack.weaponMultiplier) }}</strong></div>
              <div v-if="offence.attack.conversion" class="calculation-line"><span>{{ t('build.attack.conversion', { type: t('build.damageType.' + offence.attack.conversion) }) }}</span><strong>{{ format(offence.attack.convertedPercent ?? 0) }}%</strong></div>
              <BuildCalculationRow v-for="part in offence.attack.parts" :key="part.type"
                :label="t('build.damageType.' + part.type)" :calculation="part.damage" :t="t" :format="format" :source-name="sourceName" />
              <div class="calculation-line"><span>{{ t('build.attack.accuracy') }}</span><strong>{{ format(offence.attack.hitChance) }}%</strong></div>
              <details v-if="offence.attack.tsoatha" class="damage-formula" open>
                <summary>{{ t('build.tsoatha.title') }}</summary>
                <p>{{ t('build.tsoatha.condition') }}</p>
                <p v-if="offence.attack.tsoatha.state === 'active'">
                  {{ t('build.tsoatha.added') }}
                  <code>{{ format(offence.attack.tsoatha.weaponLightning) }} × 30% = {{ format(offence.attack.tsoatha.added) }}</code>
                  {{ t('build.tsoatha.contribution', { hit: numbers.output(offence.attack.tsoatha.hit), dps: numbers.output(offence.attack.tsoatha.dps) }) }}
                </p>
                <p v-else>{{ t('build.tsoatha.' + offence.attack.tsoatha.state) }}</p>
              </details>
            </template>
            <template v-else>
              <BuildCalculationRow :label="t('build.calc.damageBefore')" :calculation="offence.damage" :t="t" :format="format" :source-name="sourceName" />
            </template>
            <BuildCalculationRow :label="speedLabel" :calculation="offence.speed" :t="t" :format="format" :summary-format="numbers.rate" :source-name="sourceName" />
            <div v-if="offence.casts > 0" class="calculation-line"><span>{{ t(offence.attack ? 'build.calc.attackTime' : 'build.calc.castTime') }}</span><strong>{{ numbers.rate(1 / offence.casts) }} {{ t('build.calc.seconds') }}</strong></div>
            <BuildCalculationRow :label="t('build.stat.critChance')" :calculation="offence.critical" :value="Math.max(0, Math.min(100, offence.critical.value))" :cap="100" unit="%" :t="t" :format="format" :summary-format="numbers.rate" :source-name="sourceName" />
            <BuildCalculationRow :label="t('build.stat.critBonus')" :calculation="offence.bonus" unit="%" :t="t" :format="format" :source-name="sourceName" />
            <div class="calculation-line"><span>{{ t('build.calc.critMultiplier') }}</span><strong>×{{ numbers.rate(1 + offence.critBonus / 100) }}</strong></div>
            <div v-if="typeof manaCost === 'number'" class="calculation-line"><span>{{ t('build.summary.baseMana') }}</span><strong>{{ numbers.integer(manaCost) }}</strong></div>
            <div v-if="typeof manaCost === 'number'" class="calculation-line">
              <span>{{ t(offence.attack?.manaMultiplier !== undefined && offence.attack.manaMultiplier !== 1 ? 'build.attack.manaEstimate' : 'build.calc.baseManaRate') }}</span>
              <strong>{{ numbers.rate(manaCost * offence.casts * (offence.attack?.manaMultiplier ?? 1)) }}</strong>
            </div>
            <div v-if="offence.resistance && !offence.resistance.penetration.value" class="calculation-line"><span>{{ t('build.enemyResistance') }}</span><strong>{{ format(offence.resistance.target) }}%</strong></div>
            <div v-if="profile.config?.enemyArmour && damageParts.some(part => part.type === 'physical')" class="calculation-line"><span>{{ t('build.enemyArmour') }}</span><strong>{{ format(profile.config.enemyArmour) }}</strong></div>
            <details class="damage-formula" :open="Boolean(offence.attack)">
              <summary>{{ t('build.formula') }}</summary>
              <p v-if="offence.attack">{{ t('build.attack.confirmedCrit') }} <code>{{ format(Math.max(0, Math.min(100, offence.critical.value))) }}% × {{ format(offence.attack.hitChance) }}% ≈ {{ format(offence.critChance) }}%</code></p>
              <p>
                {{ t(offence.attack ? 'build.calc.attackHitFormula' : 'build.calc.hitFormula') }}
                <code>{{ format(offence.normalHit) }} + ({{ format(offence.criticalHit) }} − {{ format(offence.normalHit) }}) × {{ format(offence.critChance) }}% ≈ {{ format(offence.hit) }}</code>
              </p>
              <p>{{ t(offence.attack ? 'build.calc.attackDpsFormula' : 'build.calc.dpsFormula') }} <code>{{ format(offence.hit) }} × {{ format(offence.casts) }}<template v-if="offence.attack"> × {{ format(offence.attack.hitChance) }}%</template> ≈ {{ format(offence.dps) }}</code></p>
            </details>
          </article>
          <article v-for="group in visibleGroups" :key="group.title" class="calculation-panel">
            <h3>{{ t('build.calc.' + group.title) }}</h3>
            <template v-for="stat in group.stats" :key="stat">
              <BuildCalculationRow
                v-if="result.stats[stat]" :label="t('build.stat.' + stat)" :calculation="result.stats[stat]!"
                :cap="statCap(stat)" :unit="caps[stat] ? '%' : undefined" :t="t" :format="format" :summary-format="caps[stat] ? undefined : regenerationStats.has(stat) ? numbers.rate : numbers.integer" :show-origins="!caps[stat]" :source-name="sourceName"
              />
              <BuildCalculationRow
                v-if="caps[stat] && result.stats[caps[stat]!]" :label="t('build.stat.' + caps[stat])"
                :calculation="result.stats[caps[stat]!]!" :cap="90" unit="%" :t="t" :format="format" :source-name="sourceName"
              />
            </template>
            <details v-if="group.title === 'regeneration' && manaSpend !== undefined && result.stats.manaRegen" class="damage-formula">
              <summary>{{ t('build.calc.manaBalance') }} · {{ numbers.rate(result.stats.manaRegen.value - manaSpend) }}</summary>
              <p>{{ t('build.calc.manaBalanceFormula') }}
                <code>{{ numbers.rate(result.stats.manaRegen.value) }} − {{ numbers.rate(manaSpend) }} ≈ {{ numbers.rate(result.stats.manaRegen.value - manaSpend) }}</code>
              </p>
            </details>
          </article>
      </div>
      <details v-if="result.issues.length && (tab === 'sources' || tab === 'overview')" class="calc-issues" :open="tab === 'sources'">
        <summary class="warn">{{ t('build.partial', { count: result.issues.length }) }}</summary>
        <ul><li v-for="(issue, index) in result.issues" :key="index"><strong>{{ sourceName(issue) }}</strong><span>{{ issueText(issue) }}</span></li></ul>
      </details>
      <p v-else-if="tab === 'sources'" class="calculation-message">{{ t('build.calc.noIssues') }}</p>
      <footer class="calculation-notes">
        <p v-if="tab === 'resources' || tab === 'defence'">{{ t('build.calc.recoveryScope') }}</p>
        <p v-if="selectedGem?.attack || selected?.attack">{{ t(selectedGem?.attack ? 'build.attack.gemScope' : 'build.attack.scope') }}</p>
        <p>{{ t('build.calculationScope') }}</p>
        <p v-if="hasWeaponSets">{{ t('build.calc.sharedGear') }}</p>
        <p v-if="profile.importSource">{{ t('build.importPobScope') }}</p>
      </footer>
    </template>
  </section>
</template>

<style scoped>
.calculations { min-width: 0; display: grid; gap: 12px; }
.calculation-heading { display: flex; justify-content: space-between; align-items: flex-end; gap: 10px 18px; flex-wrap: wrap; }
.calculation-heading h2 { margin: 0; font-size: 19px; color: var(--control-gold); }
.calculation-choices { min-width: 0; display: flex; flex-wrap: wrap; gap: 8px; }
.calculation-choices label { min-width: 0; display: grid; gap: 4px; color: var(--muted); }
.calculation-choices select { max-width: min(250px, 100%); }
.calculation-highlights { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(150px, 100%), 1fr)); gap: 1px; border: 1px solid var(--control-border); background: var(--control-border); border-radius: 6px; overflow: hidden; }
.calculation-highlights div { display: flex; align-items: baseline; justify-content: space-between; flex-wrap: wrap; gap: 4px 12px; padding: 7px 10px; background: var(--control-surface); }
.calculation-highlights span, .calculation-notes { color: var(--muted); }
.calculation-highlights strong { font-size: 19px; color: var(--control-gold); font-variant-numeric: tabular-nums; overflow-wrap: anywhere; }
.calculation-panels { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(360px, 100%), 1fr)); gap: 10px; align-items: start; }
.calculation-tabs { display: flex; flex-wrap: wrap; gap: 5px; padding-bottom: 6px; border-bottom: 1px solid var(--control-border); }
.calculation-tabs button[aria-pressed="true"] { border-color: var(--control-gold); background: var(--control-selected); color: var(--control-gold); }
.calculation-panels:not(.is-overview) .offence { grid-column: 1 / -1; }
@media (min-width: 1150px) {
  .calculation-panels.is-overview { grid-template-columns: minmax(0, 1.65fr) repeat(2, minmax(0, 1fr)); }
  .is-overview .offence { grid-row: span 2; }
}
.calculation-panel, .calc-issues { min-width: 0; border: 1px solid var(--control-border); border-radius: 5px; background: var(--control-surface); }
.calculation-panel h3 { margin: 0; padding: 9px 10px; font-size: 13px; color: var(--control-gold); background: var(--control-selected); }
.calculation-panel > :not(:last-child) { border-bottom: 1px solid var(--control-border); }
.calculation-line, .damage-formula, .calc-issues, .calculation-message { margin: 0; padding: 8px 10px; }
.calculation-line { display: flex; justify-content: space-between; gap: 8px; }
.damage-table-scroll { overflow-x: auto; }
.damage-table { width: 100%; border-collapse: collapse; font-variant-numeric: tabular-nums; }
.damage-table :is(th, td) { padding: 5px 8px; text-align: right; border-bottom: 1px solid var(--control-border); }
.damage-table th:first-child { min-width: 9ch; text-align: left; overflow-wrap: normal; }
.damage-table thead { color: var(--muted); font-size: 11px; }
.damage-table tbody th { font-weight: 500; }
.damage-table [data-damage="fire"] { color: #ffa382; }
.damage-table [data-damage="cold"] { color: #99cfff; }
.damage-table [data-damage="lightning"] { color: #f3db84; }
.damage-table [data-damage="chaos"] { color: #d7a4ec; }
.damage-formula p { display: grid; margin: 8px 0 0; gap: 4px; }
.damage-formula code { white-space: normal; overflow-wrap: anywhere; }
.damage-formula summary, .calc-issues summary { cursor: pointer; }
.calc-issues ul { margin: 8px 0 0; padding-left: 18px; max-height: 220px; overflow: auto; }
.calc-issues li { margin-bottom: 6px; }
.calc-issues li span { display: block; overflow-wrap: anywhere; }
.calculation-notes p { margin: 0 0 5px; }
</style>
