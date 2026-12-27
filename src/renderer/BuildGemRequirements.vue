<script setup lang="ts">
import { computed } from 'vue';
import type { BuildGem, buildGemRequirements } from '../core/features/build-gems';

const props = defineProps<{
  gem: BuildGem;
  check: ReturnType<typeof buildGemRequirements>;
  compact?: boolean;
  t: (key: string) => string;
}>();
const requirements = computed(() => props.compact
  ? props.check.requirements.filter(item => item.actual !== undefined && item.actual < item.required)
  : props.check.requirements);
const showWeapon = computed(() => props.gem.weapons.length > 0 && (!props.compact || !props.check.weaponMet || props.gem.granted));
</script>

<template>
  <div class="gem-requirements" :class="{ compact }">
    <strong v-if="!compact || check.state !== 'unmet'" :class="{ warn: check.state === 'unmet' }">{{ t('build.gem.' + check.state) }}</strong>
    <ul v-if="requirements.length || showWeapon || !check.grantKnown">
      <li v-for="requirement in requirements" :key="requirement.key"
        :class="{ warn: requirement.actual !== undefined && requirement.actual < requirement.required }">
        {{ t(requirement.key === 'level' ? 'build.level' : 'build.stat.' + requirement.key) }}
        <strong>{{ requirement.actual ?? '—' }} / {{ requirement.required }}</strong>
      </li>
      <li v-if="showWeapon" :class="{ warn: !check.weaponMet }">
        {{ t('build.gem.weapon') }}
        <strong>{{ gem.weapons.map(weapon => t('build.gem.weapon.' + weapon)).join(' / ') }}</strong>
      </li>
      <li v-if="!check.grantKnown">{{ t('build.gem.grantUnverified') }}</li>
    </ul>
  </div>
</template>

<style scoped>
.gem-requirements { display: grid; gap: 6px; }
.gem-requirements ul { display: flex; flex-wrap: wrap; gap: 4px 8px; list-style: none; padding: 0; margin: 0; }
.gem-requirements li { border: 1px solid var(--control-border); padding: 4px 6px; border-radius: 3px; }
.gem-requirements.compact { min-width: 0; color: var(--muted); font-size: 12px; }
.compact > strong { font-weight: normal; }
.compact ul { gap: 2px 10px; }
.compact li { border: 0; padding: 0; overflow-wrap: anywhere; }
.compact li.warn { color: var(--control-gold); }
</style>
