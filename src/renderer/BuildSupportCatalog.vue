<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import type { BuildGem } from '../core/features/build-gems';
import { rankBuildGems } from '../core/features/build-gem-search';
import { buildGemUnlockLabel } from './build-gem-unlock-label';
import {
  buildSupportGem, buildSupportGems, maxBuildSupportGems, upgradedBuildSupports, validBuildSupportGems,
} from '../core/features/build-support-gems';

const props = defineProps<{
  gem: BuildGem;
  goal: string;
  blocked: ReadonlySet<string>;
  language: 'ru' | 'en';
  t: (key: string, vars?: Record<string, string | number>) => string;
}>();
const ids = defineModel<string[]>({ required: true });
const query = ref('');
const search = computed(() => query.value.trim() || props.goal);
const page = ref(0);
const pageSize = 12;
const allowed = (next: string[]) => !next.some(id => props.blocked.has(id)) && validBuildSupportGems(props.gem, next);

const attached = computed(() => ids.value.flatMap((id, index) => {
  const support = buildSupportGem(id);
  return support ? [{ support, upgrades: upgradedBuildSupports(support).filter(candidate =>
    allowed(ids.value.map((entry, pos) => pos === index ? candidate.id : entry))) }] : [];
}));
const available = computed(() => rankBuildGems(buildSupportGems.filter(support =>
  !ids.value.includes(support.id) &&
  allowed([...ids.value, support.id])), search.value, props.language));
watch([search, () => props.gem.id, ids], () => { page.value = 0; });
const shown = computed(() => available.value.slice(page.value * pageSize, (page.value + 1) * pageSize));

function change(next: string[]) {
  if (allowed(next)) ids.value = next;
}

function remove(id: string) {
  // A dependent support stays editable; disable removals that would leave an invalid group.
  change(ids.value.filter(entry => entry !== id));
}
</script>

<template>
  <div class="build-support-catalog">
    <p class="muted">{{ t('build.gem.supportScope') }}</p>
    <ul v-if="attached.length" class="build-support-list">
      <li v-for="({ support, upgrades }, index) in attached" :key="support.id">
        <strong>{{ support.names[language] }}</strong>
        <small class="support-unlock">{{ buildGemUnlockLabel(support, t) }}</small>
        <p>{{ support.descriptions[language] }}</p>
        <div class="buttons">
          <label v-if="upgrades.length">{{ t('build.gem.supportUpgrade') }}
            <select :value="support.id" @change="change(ids.map((entry, position) => position === index ? ($event.target as HTMLSelectElement).value : entry))">
              <option :value="support.id" disabled>{{ support.names[language] }}</option>
              <option v-for="upgrade in upgrades" :key="upgrade.id" :value="upgrade.id">{{ upgrade.names[language] }} · {{ buildGemUnlockLabel(upgrade, t) }}</option>
            </select>
          </label>
          <button type="button" :disabled="!validBuildSupportGems(gem, ids.filter(id => id !== support.id))" @click="remove(support.id)">{{ t('history.remove') }}</button>
        </div>
      </li>
    </ul>
    <div v-if="ids.length < maxBuildSupportGems">
      <label>{{ t('build.gem.supportSearch') }}<input v-model="query" type="search" :placeholder="goal || t('build.gem.supportExample')" maxlength="240" /></label>
      <p v-if="!shown.length" class="muted">{{ t('build.gem.supportNoMatches') }}</p>
      <ul v-else class="build-support-list">
        <li v-for="support in shown" :key="support.id">
          <strong>{{ support.names[language] }}</strong>
          <small class="support-unlock">{{ buildGemUnlockLabel(support, t) }}</small>
          <p>{{ support.descriptions[language] }}</p>
          <button type="button" @click="change([...ids, support.id])">{{ t('build.gem.socketSupport') }}</button>
        </li>
      </ul>
      <div v-if="available.length" class="buttons">
        <template v-if="available.length > pageSize">
          <button type="button" :disabled="page === 0" :aria-label="t('build.itemCatalog.previous')" @click="page--">←</button>
          <span>{{ t('build.gem.catalogPage', { page: page + 1, total: Math.ceil(available.length / pageSize) }) }}</span>
          <button type="button" :disabled="(page + 1) * pageSize >= available.length" :aria-label="t('build.itemCatalog.next')" @click="page++">→</button>
        </template>
        <span class="muted">{{ t('build.gem.catalogCount', { count: available.length }) }}</span>
      </div>
    </div>
  </div>
</template>

<style scoped>
.build-support-catalog { display:grid; gap:8px; }
.build-support-list { list-style:none; margin:4px 0; padding:0; max-height:320px; overflow:auto; }
.build-support-list li { padding:6px 0; border-top:1px solid var(--panel-border); }
.support-unlock { display:block; margin-top:3px; color:var(--control-gold); }
.build-support-list p { margin:3px 0; color:var(--muted); overflow-wrap:anywhere; }
</style>
