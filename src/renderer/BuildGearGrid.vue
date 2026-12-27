<script setup lang="ts">
import { computed } from 'vue';
import { buildGearSlots, type BuildGearSlot, type BuildProfile } from '../core/features/build-profile';
import { parseItemString } from '../core/features/price-check/item-parser';

const props = defineProps<{
  gear: BuildProfile['gear'];
  selected: BuildGearSlot;
  weaponSets: readonly (1 | 2 | 3)[];
  slotLabel: (slot: BuildGearSlot) => string;
  t: (key: string) => string;
}>();
const weaponSet = defineModel<1 | 2 | 3>('weaponSet', { required: true });
defineEmits<{ select: [slot: BuildGearSlot] }>();

const symbols: Record<BuildGearSlot, string> = {
  helmet: 'M6 17v-6a6 6 0 0 1 12 0v6l-4 3v-6h-4v6z M6 13h12',
  body: 'M8 4 3 8l3 5 2-1v8h8v-8l2 1 3-5-5-4-4 3z M9 15h6',
  gloves: 'M7 20 4 12l2-1 3 3V6a1 1 0 0 1 2 0v5-7a1 1 0 0 1 2 0v7-5a1 1 0 0 1 2 0v6-3a1 1 0 0 1 2 0v8l-2 3z',
  boots: 'M5 3h10v9c0 2 2 3 4 3h1c2 0 3 2 3 4v1H13l-2-2H8v2H3v-4l2-4z M5 6h10 M5 9h6 M5 12h6 M3 17h5l4 1h10',
  belt: 'M3 9h18v6H3z M9 8h6v8H9z M12 11v2',
  amulet: 'M4 5c0 5 3 8 8 10 5-2 8-5 8-10 M12 13l4 4-4 4-4-4z',
  ring1: 'M9 5h6l1 3-4 3-4-3z M9 10a5.5 5.5 0 1 0 6 0',
  ring2: 'M9 5h6l1 3-4 3-4-3z M9 10a5.5 5.5 0 1 0 6 0',
  weapon1: 'm6 18 2 2-2 2-2-2z M8 14l4 4 M9 15 18 4l3-1-1 3-9 11',
  weapon2: 'M12 3 4 6v6c0 4 3 7 8 9 5-2 8-5 8-9V6z M12 7v9 M8 11h8',
};

const slots = computed(() => buildGearSlots.map(id => {
  const text = props.gear[id];
  const item = text ? parseItemString(text) : undefined;
  const label = props.slotLabel(id);
  return { id, label, name: item?.name || item?.baseType, rarity: item?.rarity };
}));
</script>

<template>
  <div class="build-gear-board">
    <div class="build-gear-sets" role="group" :aria-label="t('build.weaponSet.name')">
      <span>{{ t('build.weaponSet.name') }}</span>
      <button v-for="set in weaponSets" :key="set" type="button" :data-weapon-loadout="set"
        :aria-label="t('build.weaponSet.' + set)" :aria-pressed="weaponSet === set" @click="weaponSet = set">
        {{ ['I', 'II', 'III'][set - 1] }}
      </button>
    </div>
    <div class="build-gear-cells" role="group" :aria-label="t('gear.slot')">
      <button
        v-for="slot in slots" :key="slot.id" type="button" class="build-gear-cell"
        :class="slot.rarity && 'rarity-' + slot.rarity" :data-slot="slot.id"
        :data-filled="slot.name ? true : undefined" :aria-pressed="selected === slot.id"
        :aria-label="slot.label + ' · ' + (slot.name || t('build.emptySlot'))"
        :title="slot.label + ' · ' + (slot.name || t('build.emptySlot'))" @click="$emit('select', slot.id)"
      >
        <svg viewBox="0 0 24 24" aria-hidden="true"><path :d="symbols[slot.id]" /></svg>
        <span v-if="slot.name" class="build-gear-item">{{ slot.name }}</span>
      </button>
    </div>
  </div>
</template>

<style scoped>
.build-gear-board {
  width: min(100%, 440px);
  box-sizing: border-box;
  padding: clamp(7px, 1.2vw, 14px);
  margin-inline: auto;
  border: 1px solid var(--control-border);
  border-radius: 6px;
  background: radial-gradient(ellipse at 50% 25%, var(--control-selected), var(--panel) 78%);
}
.build-gear-cells {
  display: grid;
  grid-template: repeat(8, minmax(0, 1fr)) / repeat(10, minmax(0, 1fr));
  aspect-ratio: 10 / 8;
  background: radial-gradient(ellipse, transparent 25%, color-mix(in srgb, var(--panel) 72%, transparent));
  border-radius: 4px;
}
.build-gear-sets { display: flex; align-items: center; flex-wrap: wrap; gap: .35rem; margin-bottom: .6rem; }
.build-gear-sets span { margin-inline-end: .25rem; }
.build-gear-sets button { min-width: 2rem; }
.build-gear-sets button[aria-pressed="true"] { border-color: var(--control-gold); background: var(--control-selected); color: var(--control-gold); }
.build-gear-cells .build-gear-cell {
  display: grid;
  justify-items: center;
  align-content: center;
  gap: 3px;
  min-width: 0;
  min-height: 0;
  margin: 3px;
  padding: 3px;
  overflow: hidden;
  border: 1px solid var(--control-border);
  border-radius: 3px;
  color: var(--control-gold);
  background: linear-gradient(var(--item-title-top, var(--control-surface)), var(--item-title-bottom, var(--panel)));
  box-shadow: inset 0 0 0 2px var(--panel);
}
.build-gear-cells .build-gear-cell:hover { border-color: var(--control-gold); }
.build-gear-cells .build-gear-cell[aria-pressed="true"] { border-color: var(--control-gold); box-shadow: inset 0 0 0 1px var(--control-gold); }
.build-gear-cell svg { width: clamp(17px, 55%, 38px); max-height: 90%; fill: none; stroke: currentColor; stroke-width: 1.15; stroke-linecap: round; stroke-linejoin: round; opacity: .73; }
.build-gear-cell[data-filled] svg, .build-gear-cell[aria-pressed="true"] svg { opacity: 1; }
.build-gear-item { max-width: 100%; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; font-size: 10px; color: var(--control-text); }
.build-gear-cell[data-slot="helmet"] { grid-area: 1 / 5 / span 2 / span 2; }
.build-gear-cell[data-slot="amulet"] { grid-area: 2 / 7 / span 1 / span 2; }
.build-gear-cell[data-slot="body"] { grid-area: 3 / 5 / span 3 / span 2; }
.build-gear-cell[data-slot="weapon1"] { grid-area: 2 / 1 / span 4 / span 2; }
.build-gear-cell[data-slot="weapon2"] { grid-area: 2 / 9 / span 4 / span 2; }
.build-gear-cell[data-slot="ring1"] { grid-area: 4 / 3 / span 1 / span 2; }
.build-gear-cell[data-slot="ring2"] { grid-area: 4 / 7 / span 1 / span 2; }
.build-gear-cell[data-slot="gloves"] { grid-area: 6 / 2 / span 2 / span 2; }
.build-gear-cell[data-slot="belt"] { grid-area: 6 / 5 / span 1 / span 2; }
.build-gear-cell[data-slot="boots"] { grid-area: 6 / 8 / span 2 / span 2; }
.build-gear-cell[data-slot="amulet"][data-filled] svg,
.build-gear-cell[data-slot^="ring"][data-filled] svg,
.build-gear-cell[data-slot="belt"][data-filled] svg { width: clamp(11px, 24%, 18px); }
</style>
