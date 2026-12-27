<script setup lang="ts">
import { computed } from 'vue';
import { calculateBuild, type BuildResult } from '../core/features/build-engine';
import { buildGearForSet, withBuildGearForSet, type BuildGearSlot, type BuildProfile, type BuildStat } from '../core/features/build-profile';
import { parseItemString } from '../core/features/price-check/item-parser';
import { buildHitTypes } from '../core/features/build-defence';
import type { WeaponSetId } from './build-pob-weapon-sets';

const props = defineProps<{
  item: string;
  slots: BuildGearSlot[];
  profile: BuildProfile;
  baseline: BuildResult | null;
  selected: BuildGearSlot;
  slotLabel: (slot: BuildGearSlot) => string;
  weaponSet: WeaponSetId;
  skillId?: string;
  language: 'ru' | 'en';
  t: (key: string) => string;
}>();
defineEmits<{ equip: [slot: BuildGearSlot] }>();

const stats = ['life', 'es', 'mana', 'spirit', 'armour', 'evasion', 'blockChance', 'maxBlock', 'str', 'dex', 'int', 'lifeRegen', 'manaRegen', 'esRecharge',
  'fire', 'cold', 'lightning', 'chaos', 'maxFire', 'maxCold', 'maxLightning', 'maxChaos'] satisfies BuildStat[];
const resistance = new Set<BuildStat>(['fire', 'cold', 'lightning', 'chaos']);
const percentStats = new Set<BuildStat>([...resistance, 'maxFire', 'maxCold', 'maxLightning', 'maxChaos', 'blockChance', 'maxBlock']);
type Change = { label: string; before?: number; after?: number; percent?: boolean };
type SlotComparison = { slot: BuildGearSlot; equipped: string; result: { changes: Change[]; partial: boolean } | null };
const formatter = computed(() => new Intl.NumberFormat(props.language, { maximumFractionDigits: 2 }));
const signed = computed(() => new Intl.NumberFormat(props.language, { maximumFractionDigits: 2, signDisplay: 'exceptZero' }));
function itemName(text: string) {
  const { name, baseType } = parseItemString(text);
  return name || baseType;
}
const candidateName = computed(() => itemName(props.item));
const selectedGear = computed(() => buildGearForSet(props.profile, props.weaponSet));
function compare(slot: BuildGearSlot): SlotComparison['result'] {
  if (!props.baseline) return null;
  let replacement: BuildResult;
  try {
    replacement = calculateBuild(withBuildGearForSet(props.profile, { ...selectedGear.value, [slot]: props.item }, props.weaponSet), props.weaponSet);
  } catch {
    return null;
  }
  const changes: Change[] = [];
  const add = (label: string, before?: number, after?: number, percent = false) => {
    if (before === after || (before !== undefined && after !== undefined && formatter.value.format(before) === formatter.value.format(after))) return;
    changes.push({ label, before, after, percent });
  };
  const previousSkill = props.baseline.skills.find(skill => skill.id === props.skillId);
  const nextSkill = replacement.skills.find(skill => skill.id === props.skillId);
  add(props.t('build.dps'), previousSkill?.dps, nextSkill?.dps);
  add(props.t('build.hit'), previousSkill?.hit, nextSkill?.hit);
  add(props.t(previousSkill?.attack || nextSkill?.attack ? 'build.attack.aps' : 'build.casts'), previousSkill?.casts, nextSkill?.casts);
  add(props.t('build.stat.critChance'), previousSkill?.critChance, nextSkill?.critChance, true);
  for (const stat of stats) {
    const before = props.baseline.stats[stat];
    const after = replacement.stats[stat];
    const label = props.t('build.stat.' + stat);
    add(label, before?.value, after?.value, percentStats.has(stat));
    if (resistance.has(stat) && (before?.uncapped !== before?.value || after?.uncapped !== after?.value)) {
      add(label + ' · ' + props.t('build.calc.uncapped'), before?.uncapped, after?.uncapped, true);
    }
  }
  for (const type of buildHitTypes) {
    add(props.t('build.defence.maxHit') + ' · ' + props.t('build.damageType.' + type),
      Math.round(props.baseline.hitDefence[type].maximum), Math.round(replacement.hitDefence[type].maximum));
  }
  return { changes, partial: Boolean(props.baseline.issues.length || replacement.issues.length) };
}
const comparisons = computed(() => props.slots.map(slot => ({
  slot, equipped: selectedGear.value[slot] ? itemName(selectedGear.value[slot]!) : '',
  result: compare(slot),
})));
</script>

<template>
  <section class="build-gear-comparison" :aria-label="t('build.gearCompare.title')">
    <header>
      <h3>{{ t('build.gearCompare.title') }}</h3>
      <strong>{{ candidateName }}</strong>
    </header>
    <p class="muted">{{ t('build.gearCompare.scope') }}</p>
    <div class="comparison-slots">
      <article v-for="{ slot, equipped, result } in comparisons" :key="slot" class="comparison-slot"
        :class="{ 'is-selected': slot === selected }" :data-slot="slot">
        <header>
          <div>
            <h4>{{ slotLabel(slot) }}</h4>
            <span class="muted">{{ equipped ? t('build.gearCompare.replaces') + ' · ' + equipped : t('build.emptySlot') }}</span>
          </div>
          <button type="button" class="comparison-equip" :aria-label="t('build.gearCompare.equip') + ' · ' + slotLabel(slot)" @click="$emit('equip', slot)">{{ t('build.gearCompare.equip') }}</button>
        </header>
        <table v-if="result?.changes.length">
          <thead><tr>
            <th scope="col">{{ t('build.gearCompare.stat') }}</th>
            <th scope="col">{{ t('build.gearCompare.before') }}</th>
            <th scope="col">{{ t('build.gearCompare.after') }}</th>
            <th scope="col">{{ t('build.gearCompare.change') }}</th>
          </tr></thead>
          <tbody><tr v-for="change in result.changes" :key="change.label">
            <th scope="row">{{ change.label }}</th>
            <td>{{ change.before === undefined ? '—' : formatter.format(change.before) + (change.percent ? '%' : '') }}</td>
            <td>{{ change.after === undefined ? '—' : formatter.format(change.after) + (change.percent ? '%' : '') }}</td>
            <td v-if="change.before !== undefined && change.after !== undefined" :class="change.after > change.before ? 'increase' : 'decrease'">
              {{ signed.format(change.after - change.before) + (change.percent ? '\u00a0' + t('build.gearCompare.points') : '') }}
            </td>
            <td v-else>—</td>
          </tr></tbody>
        </table>
        <p v-else class="muted">{{ t(result ? 'build.gearCompare.unchanged' : 'build.gearCompare.unavailable') }}</p>
        <p v-if="result?.partial" class="warn">{{ t('build.gearCompare.partial') }}</p>
      </article>
    </div>
  </section>
</template>

<style scoped>
.build-gear-comparison, .comparison-slot { min-width: 0; display: grid; gap: 8px; }
.build-gear-comparison { padding-top: 12px; border-top: 1px solid var(--control-border); }
.build-gear-comparison header { display: flex; align-items: baseline; flex-wrap: wrap; gap: 5px 12px; }
.build-gear-comparison h3, .build-gear-comparison h4, .build-gear-comparison p { margin: 0; }
.build-gear-comparison h3, .build-gear-comparison h4 { color: var(--control-gold); }
.comparison-slots { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(345px, 100%), 1fr)); gap: 8px; align-items: start; }
.comparison-slot { padding: 9px; border: 1px solid var(--control-border); border-radius: 5px; background: var(--control-surface); }
.comparison-slot.is-selected { border-color: var(--control-gold); }
.comparison-slot header { justify-content: space-between; }
.comparison-slot header span { overflow-wrap: anywhere; }
.comparison-slot table { border-collapse: collapse; width: 100%; }
.comparison-slot th, .comparison-slot td { padding: 4px; border-bottom: 1px solid var(--control-border); text-align: right; }
.comparison-slot th:first-child { text-align: left; }
.comparison-slot tbody th { font-weight: normal; }
.comparison-slot td { font-variant-numeric: tabular-nums; white-space: nowrap; }
.comparison-slot .increase { color: var(--good, #9ec98a); }
.comparison-slot .decrease { color: var(--warn); }
</style>
