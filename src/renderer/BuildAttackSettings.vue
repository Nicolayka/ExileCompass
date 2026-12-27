<script setup lang="ts">
import { attackSupports } from '../core/features/build-gems';
import type { BuildSkill } from '../core/features/build-profile';

const props = defineProps<{
  catalog: boolean;
  hasBlessing: boolean;
  t: (key: string) => string;
}>();
const attack = defineModel<BuildSkill['attack']>('attack');
const resistance = defineModel<number>('resistance', { required: true });

function update(changes: Partial<NonNullable<BuildSkill['attack']>>) {
  attack.value = { hitChance: 100, ...attack.value, ...changes };
}
function toggleSupport(id: string, enabled: boolean) {
  const selected = attack.value?.supports ?? [];
  update({ supports: enabled ? [...selected, id] : selected.filter(entry => entry !== id) });
}
</script>

<template>
  <div class="build-number-grid">
    <label>{{ props.t('build.attack.accuracy') }}
      <input :value="attack?.hitChance ?? 100" type="number" min="0" max="100" step="0.1"
        @change="update({ hitChance: Number(($event.target as HTMLInputElement).value) })" />
    </label>
    <label>{{ props.t('build.attack.resistance') }}<input v-model.number="resistance" type="number" min="-200" max="90" /></label>
  </div>
  <fieldset v-if="props.catalog" class="attack-options">
    <legend>{{ props.t('build.attack.supports') }}</legend>
    <label v-for="support in attackSupports" :key="support.id" class="check">
      <input type="checkbox" :checked="attack?.supports?.includes(support.id)"
        @change="toggleSupport(support.id, ($event.target as HTMLInputElement).checked)" />
      <span>{{ props.t('build.support.' + support.id) }} · {{ props.t('build.supportEffect.' + support.id) }}</span>
    </label>
  </fieldset>
  <fieldset v-if="props.hasBlessing" class="attack-options">
    <legend>{{ props.t('build.tsoatha.title') }}</legend>
    <label class="check">
      <input type="checkbox" :checked="attack?.weaponThrown" @change="update({ weaponThrown: ($event.target as HTMLInputElement).checked })" />
      {{ props.t('build.tsoatha.active') }}
    </label>
    <p class="muted">{{ props.t('build.tsoatha.condition') }}</p>
    <label v-if="attack?.weaponThrown">
      {{ props.t('build.tsoatha.weapon') }}
      <textarea :value="attack.thrownWeapon ?? ''" maxlength="24000" rows="4"
        @input="update({ thrownWeapon: ($event.target as HTMLTextAreaElement).value })" />
    </label>
  </fieldset>
</template>

<style scoped>
.attack-options { min-width: 0; display: grid; gap: 6px; border: 1px solid var(--control-border); padding: 8px; }
.attack-options legend { color: var(--control-gold); }
.attack-options p { margin: 0; }
.build-number-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(150px, 100%), 1fr)); gap: 8px; }
</style>
