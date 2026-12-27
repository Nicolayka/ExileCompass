<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { buildGems, buildGemRequirements, type BuildGem, buildGemWeapons } from '../core/features/build-gems';
import { rankBuildGems } from '../core/features/build-gem-search';
import type { BuildResult } from '../core/features/build-engine';
import BuildGemRequirements from './BuildGemRequirements.vue';
import { buildGemUnlockLabel } from './build-gem-unlock-label';

const props = defineProps<{
  level: number;
  stats?: BuildResult['stats'];
  weapons: ReturnType<typeof buildGemWeapons>;
  full: boolean;
  language: 'ru' | 'en';
  t: (key: string, vars?: Record<string, string | number>) => string;
}>();
defineEmits<{ add: [gem: BuildGem] }>();
const query = defineModel<string>({ default: '' });
const kind = ref<'all' | BuildGem['kind']>('all');
const source = ref<'all' | BuildGem['category']>('all');
const usable = ref(false);
const kinds = ['all', 'spell', 'attack', 'persistent', 'utility'] as const;
const page = ref(0);
const pageSize = 48;
const entries = computed(() => {
  const candidates = buildGems.filter(gem => (kind.value === 'all' || gem.kind === kind.value) &&
    (source.value === 'all' || gem.category === source.value));
  return rankBuildGems(candidates, query.value, props.language)
    .map(gem => ({ gem, check: buildGemRequirements(gem, gem.tier, props.level, props.stats, props.weapons) }))
    .filter(entry => !usable.value || entry.check.state === 'met');
});
watch([query, kind, usable, source], () => { page.value = 0; }, { flush: 'sync' });
const pageCount = computed(() => Math.max(1, Math.ceil(entries.value.length / pageSize)));
const currentPage = computed(() => Math.min(page.value, pageCount.value - 1));
const visibleEntries = computed(() => entries.value.slice(currentPage.value * pageSize, (currentPage.value + 1) * pageSize));
</script>

<template>
  <section class="skill-catalog" :aria-label="t('build.gem.catalog')">
    <div class="catalog-controls">
      <label>{{ t('build.gem.search') }}<input v-model="query" type="search" maxlength="240" :placeholder="t('build.gem.goalExample')" /></label>
      <label>{{ t('build.gem.kind') }}
        <select v-model="kind"><option v-for="entry in kinds" :key="entry" :value="entry">{{ t('build.gem.' + entry) }}</option></select>
      </label>
      <label>{{ t('build.gem.source') }}
        <select v-model="source">
          <option value="all">{{ t('build.gem.all') }}</option>
          <option value="skill">{{ t('build.gem.gemSource') }}</option>
          <option value="spirit">{{ t('build.gem.spiritSource') }}</option>
          <option value="granted">{{ t('build.gem.grantedSource') }}</option>
        </select>
      </label>
      <label class="check"><input v-model="usable" type="checkbox" />{{ t('build.gem.usableOnly') }}</label>
    </div>
    <p v-if="!entries.length" class="muted catalog-empty">{{ t('build.gem.noMatches') }}</p>
    <ul v-else class="catalog-entries">
      <li v-for="{ gem, check } in visibleEntries" :key="gem.id" class="catalog-entry">
        <div class="catalog-gem">
          <strong>{{ gem.names[language] }}</strong>
          <span>
            {{ t('build.gem.' + gem.kind) }}<template v-if="gem.granted"> · {{ t('build.gem.grantedSource') }}</template>
          </span>
          <small class="gem-unlock">{{ buildGemUnlockLabel(gem, t) }}</small>
          <small v-if="query.trim() && gem.descriptions[language]">{{ gem.descriptions[language] }}</small>
        </div>
        <BuildGemRequirements class="catalog-requirements" :gem="gem" :check="check" :t="t" compact />
        <button type="button" :disabled="full" :aria-label="t('build.addSkill') + ' · ' + gem.names[language]" @click="$emit('add', gem)">{{ t('build.gem.add') }}</button>
      </li>
    </ul>
    <div v-if="entries.length" class="skill-catalog-pages">
      <template v-if="pageCount > 1">
        <button type="button" :aria-label="t('build.itemCatalog.previous')" :disabled="currentPage === 0" @click="page = currentPage - 1">←</button>
        <span>{{ t('build.gem.catalogPage', { page: currentPage + 1, total: pageCount }) }}</span>
        <button type="button" :aria-label="t('build.itemCatalog.next')" :disabled="currentPage + 1 === pageCount" @click="page = currentPage + 1">→</button>
      </template>
      <span class="muted catalog-result-count">{{ t('build.gem.catalogCount', { count: entries.length }) }}</span>
    </div>
  </section>
</template>

<style scoped>
.skill-catalog { display: grid; gap: 8px; min-width: 0; }
.catalog-controls { display: grid; grid-template-columns: minmax(0, 1fr) minmax(100px, auto) minmax(120px, auto) auto; gap: 8px; align-items: end; }
.catalog-controls input[type="search"] { min-width: 0; width: 100%; }
.catalog-controls .check { padding-block: 4px; }
.catalog-entries { list-style: none; padding: 0; margin: 0; max-height: 238px; overflow: auto; border: 1px solid var(--control-border); border-radius: 4px; }
.catalog-entry { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 40%) auto; gap: 8px; align-items: center; padding: 6px 8px; }
.catalog-entry + .catalog-entry { border-top: 1px solid var(--control-border); }
.catalog-gem { display: grid; gap: 2px; overflow-wrap: anywhere; }
.catalog-gem span { color: var(--muted); }
.gem-unlock { color: var(--control-gold); }
.catalog-empty { margin: 0; padding: 8px; }
.skill-catalog-pages { display: flex; flex-wrap: wrap; align-items: center; gap: .5rem; }
@media (max-width: 620px) {
  .catalog-controls { grid-template-columns: 1fr 1fr; }
  .catalog-controls .check { grid-column: 1 / -1; }
  .catalog-entry { grid-template-columns: minmax(0, 1fr) auto; gap: 4px 8px; }
  .catalog-requirements { grid-column: 1 / -1; }
  .catalog-entry > button { grid-column: 2; grid-row: 1; }
}
</style>
