<script setup lang="ts">
import { computed, ref, shallowRef, watch } from 'vue';
import catalogue from '../../data/build-item-catalog.json';
import type { RememberedItem } from '../core/features/companion';
import { compatibleBuildEquipmentSlots } from '../core/features/build-profile';
import { parseItemString } from '../core/features/price-check/item-parser';
import { filterClass } from '../core/features/filter-explain';
import { lootGroups } from '../core/features/loot-filter-groups';
import { parseItemVariants, selectItemVariant, type ItemVariantSelection } from '../core/features/build-item-variants';
import { canPreviewItemQuality } from '../core/features/build-item-quality';

const props = defineProps<{
  items: string[];
  library: RememberedItem[];
  busy: boolean;
  language: 'ru' | 'en';
  t: (key: string, vars?: Record<string, string | number>) => string;
}>();
defineEmits<{ preview: [text: string]; save: [text: string]; remove: [id: string] }>();
const query = ref('');
const selected = ref('');
const kind = ref<'all' | 'items' | 'bases' | 'uniques' | 'affixes'>('all');
const opened = ref(false);
type ReferenceEntry = { name: string; ru?: string; text: string; textRu: string };
type ReferenceQuality = { limit: number; stats: { en: string; ru: string; value: number }[] };
type ReferenceAffix = ReferenceEntry & { id: string; category: string; level: number };
type ItemReference = {
  version: string;
  bases: (ReferenceEntry & { id: string; family: string; category: string; quality?: number; qualityStats?: ReferenceQuality['stats'] })[];
  uniques: (ReferenceEntry & { base: string; baseRu?: string; family: string })[];
  affixes: ReferenceAffix[];
  jewelAffixes: Record<string, string[]>;
};
const reference = shallowRef<ItemReference>();
const referenceError = ref(false);
watch([kind, opened], async ([value, open]) => {
  if (value === 'items' || (value === 'all' && !open) || reference.value) return;
  referenceError.value = false;
  try {
    const { default: raw } = await import('../../data/build-item-reference.json?raw');
    reference.value = JSON.parse(raw) as ItemReference;
  } catch {
    referenceError.value = true;
  }
});
const category = ref('all');
const categories = ['weapons', 'armour', 'jewellery', 'jewels', 'flasks', 'charms', 'other'] as const;
const referenceFamilies: Record<typeof categories[number], string[]> = {
  weapons: ['axe', 'bow', 'claw', 'crossbow', 'dagger', 'fishing', 'flail', 'mace', 'quiver', 'sceptre', 'spear', 'staff', 'sword', 'talisman', 'traptool', 'wand'],
  armour: ['body', 'boots', 'focus', 'gloves', 'helmet', 'shield'],
  jewellery: ['amulet', 'belt', 'ring'],
  jewels: ['jewel'],
  flasks: ['flask'],
  charms: ['charm'],
  other: [],
};
const itemClasses: Record<typeof categories[number], string[]> = {
  weapons: [...lootGroups.weapons, ...lootGroups.quivers, 'Claws'],
  armour: [...lootGroups.armour, 'Shields'],
  jewellery: lootGroups.jewellery,
  jewels: lootGroups.jewels,
  flasks: [...lootGroups.lifeFlasks, ...lootGroups.manaFlasks],
  charms: lootGroups.charms,
  other: [],
};
const page = ref(0);
const pageSize = 60;
const searchKey = (value: string) => value.toLocaleLowerCase().replaceAll('ё', 'е');
const libraryByText = computed(() => new Map(props.library.map(item => [item.text, item.id])));
const referenceEntries = computed(() => {
  if (kind.value === 'items' || !reference.value) return [];
  const sections = kind.value === 'all' ? ['uniques', 'bases'] as const : [kind.value];
  return sections.flatMap(section => reference.value![section].map((item, index) => {
      const family = 'family' in item ? categories.find(key => referenceFamilies[key].includes(item.family)) ?? 'other' : 'affixes';
      const ru = props.language === 'ru';
      const name = (ru && item.ru) || item.name;
      const sourceBase = 'base' in item ? item.base : '';
      const classLabel = 'level' in item ? props.t('build.itemCatalog.' + item.category.toLowerCase())
        : props.t('build.itemCatalog.category.' + family);
      const base = 'base' in item ? (ru && item.baseRu) || sourceBase : classLabel;
      const text = ['level' in item && item.level ? props.t('build.itemCatalog.affixLevel', { level: item.level }) : '',
        ru ? item.textRu : item.text].filter(Boolean).join('\n');
      return { id: section + '-' + index, name, base, family, section, template: false, text, canPreview: false, libraryId: undefined,
        variantSource: section === 'uniques' ? item.text : undefined,
        jewelBaseId: section === 'bases' && 'id' in item && family === 'jewels' ? item.id : undefined,
        quality: 'quality' in item && item.quality && item.qualityStats ? { limit: item.quality, stats: item.qualityStats } : undefined,
        searchText: searchKey([item.name, item.ru, sourceBase, base, classLabel, 'category' in item && item.category,
          item.text, item.textRu].filter(Boolean).join(' ')) };
  }));
});
const localEntries = computed(() => {
  const builtIn = catalogue.items.map(item => ({
    id: 'template-' + item.id, template: true, text: item[props.language],
    searchName: [item.en, item.ru].map(text => parseItemString(text).name).join(' '),
  }));
  const saved = [...new Set([...props.library.map(item => item.text), ...props.items])]
    .map((text, index) => ({ id: 'saved-' + index, template: false, text, searchName: '' }));
  return [...builtIn, ...saved].map(entry => {
    const item = parseItemString(entry.text);
    const itemClass = filterClass(item.itemClass) ?? item.itemClass;
    const family = categories.find(key => itemClasses[key].includes(itemClass)) ?? 'other';
    return { ...entry, name: item.name ?? item.baseType, base: item.baseType,
      family, section: 'items' as const,
      variantSource: undefined,
      jewelBaseId: undefined,
      quality: undefined,
      canPreview: compatibleBuildEquipmentSlots(entry.text).length > 0 || canPreviewItemQuality(entry.text),
      libraryId: libraryByText.value.get(entry.text),
      searchText: searchKey([entry.searchName, entry.text].join(' ')) };
  });
});
const entries = computed(() => kind.value === 'items' || kind.value === 'all'
  ? [...localEntries.value, ...referenceEntries.value] : referenceEntries.value);
const matches = computed(() => {
  const search = searchKey(query.value.trim());
  const words = search.split(/\s+/u).filter(Boolean);
  const results = entries.value.filter(entry => (kind.value === 'affixes' || category.value === 'all' || entry.family === category.value) &&
    words.every(word => entry.searchText.includes(word)));
  if (search) results.sort((left, right) => Number(searchKey(right.name) === search) - Number(searchKey(left.name) === search));
  return results;
});
watch([query, kind, category], () => { page.value = 0; selected.value = ''; }, { flush: 'sync' });
const lastPage = computed(() => Math.max(0, Math.ceil(matches.value.length / pageSize) - 1));
const currentPage = computed(() => Math.min(page.value, lastPage.value));
const pageEntries = computed(() => matches.value.slice(currentPage.value * pageSize, (currentPage.value + 1) * pageSize));
const current = computed(() => pageEntries.value.find(entry => entry.id === selected.value) ?? pageEntries.value[0]);
const jewelAffixSearch = ref('');
const jewelAffixes = computed(() => {
  const entry = current.value;
  if (!reference.value || !entry?.jewelBaseId) return [];
  const ids = new Set(reference.value.jewelAffixes[entry.jewelBaseId]);
  return reference.value.affixes.filter(affix => ids.has(affix.id));
});
const visibleJewelAffixes = computed(() => {
  const words = searchKey(jewelAffixSearch.value).trim().split(/\s+/u).filter(Boolean);
  return jewelAffixes.value.filter(affix => {
    const text = searchKey([affix.name, affix.ru, affix.text, affix.textRu].join(' '));
    return words.every(word => text.includes(word));
  });
});
const variantSelection = ref<ItemVariantSelection>({});
const referenceQuality = ref(0);
watch(() => current.value?.id, () => {
  variantSelection.value = {};
  referenceQuality.value = 0;
  jewelAffixSearch.value = '';
}, { flush: 'sync' });
const variantModel = computed(() => {
  const entry = current.value;
  return entry?.variantSource ? parseItemVariants(entry.variantSource, entry.text, props.language) : undefined;
});
const variantCard = computed(() => variantModel.value && selectItemVariant(variantModel.value, variantSelection.value));
const variantControls = computed(() => {
  let index = 0;
  return variantCard.value?.controls.map(control => ({
    ...control,
    label: control.key === 'version' || control.key === 'base' ? props.t('build.itemCatalog.' + control.key)
      : props.t('build.itemCatalog.variantChoice', { index: ++index }),
  })) ?? [];
});
</script>

<template>
  <details class="settings-group build-item-catalog" @toggle="opened = ($event.target as HTMLDetailsElement).open">
    <summary>{{ t('build.itemCatalog.title') }}</summary>
    <div class="settings-group-body">
      <label>{{ t('build.itemCatalog.source') }}
        <select v-model="kind">
          <option value="all">{{ t('build.itemCatalog.all') }}</option>
          <option value="items">{{ t('build.itemCatalog.items') }}</option>
          <option value="bases">{{ t('build.itemCatalog.bases') }}</option>
          <option value="uniques">{{ t('build.itemCatalog.uniques') }}</option>
          <option value="affixes">{{ t('build.itemCatalog.affixes') }}</option>
        </select>
      </label>
      <label v-if="kind !== 'affixes'">{{ t('build.itemCatalog.categoryLabel') }}
        <select v-model="category">
          <option value="all">{{ t('build.itemCatalog.category.all') }}</option>
          <option v-for="group in categories" :key="group" :value="group">{{ t('build.itemCatalog.category.' + group) }}</option>
        </select>
      </label>
      <label>{{ t('build.itemCatalog.search') }}<input v-model="query" type="search" /></label>
      <p v-if="kind !== 'items' && reference" class="muted">{{ t('build.itemCatalog.reference', { version: reference.version }) }}</p>
      <p v-if="kind !== 'items' && !reference && (opened || kind !== 'all')" class="muted" role="status">{{ t(referenceError ? 'build.itemCatalog.loadFailed' : 'settings.loading') }}</p>
      <p v-if="!current && (reference || kind === 'items' || !opened)" class="muted">{{ t('build.itemCatalog.empty') }}</p>
      <template v-if="current">
        <label>{{ t('build.itemCatalog.item') }}
          <select class="build-catalog-results" :value="current.id" @change="selected = ($event.target as HTMLSelectElement).value">
            <option v-for="entry in pageEntries" :key="entry.id" :value="entry.id">
              {{ entry.name }}<template v-if="entry.name !== entry.base"> · {{ entry.base }}</template>
            </option>
          </select>
        </label>
        <div class="build-catalog-pages">
          <button v-if="lastPage" type="button" :disabled="currentPage === 0" :aria-label="t('build.itemCatalog.previous')" @click="page = currentPage - 1">←</button>
          <span><template v-if="lastPage">{{ currentPage + 1 }} / {{ lastPage + 1 }} · </template>{{ t('build.itemCatalog.matches', { count: matches.length }) }}</span>
          <button v-if="lastPage" type="button" :disabled="currentPage === lastPage" :aria-label="t('build.itemCatalog.next')" @click="page = currentPage + 1">→</button>
        </div>
        <p v-if="current.template" class="muted">{{ t('build.itemCatalog.fixed') }}</p>
        <div v-if="variantControls.length" class="build-catalog-variants">
          <label v-for="control in variantControls" :key="control.key">
            {{ control.label }}
            <select :data-item-variant="control.key" :value="control.value" :disabled="control.options.length === 1"
              @change="variantSelection[control.key] = Number(($event.target as HTMLSelectElement).value)">
              <option v-for="option in control.options" :key="option.id" :value="option.id">{{ option[language] }}</option>
            </select>
          </label>
        </div>
        <pre v-if="current.text || variantCard?.text" :class="{ 'build-reference-properties': variantCard }">{{ variantCard?.text ?? current.text }}</pre>
        <section v-if="current.jewelBaseId" class="build-jewel-affixes">
          <p v-if="!current.text" class="muted">{{ t(jewelAffixes.length ? 'build.itemCatalog.jewelNoImplicit' : 'build.itemCatalog.jewelUniqueBase') }}</p>
          <template v-if="jewelAffixes.length">
            <h4>{{ t('build.itemCatalog.jewelAffixes') }} · {{ jewelAffixes.length }}</h4>
            <input v-model="jewelAffixSearch" type="search" :aria-label="t('build.itemCatalog.affixSearch')"
              :placeholder="t('build.itemCatalog.affixSearch')" />
            <p v-if="!visibleJewelAffixes.length" class="muted">{{ t('build.itemCatalog.empty') }}</p>
            <ul v-else>
              <li v-for="affix in visibleJewelAffixes" :key="affix.id">
                <span class="muted">{{ t('build.itemCatalog.' + affix.category.toLowerCase()) }} · {{ t('build.itemCatalog.affixLevel', { level: affix.level }) }}</span>
                <span>{{ language === 'ru' ? affix.textRu : affix.text }}</span>
              </li>
            </ul>
          </template>
        </section>
        <template v-if="current.quality">
          <label>{{ t('build.itemQuality.target') }}
            <input v-model.number="referenceQuality" type="number" min="0" :max="current.quality.limit" />
          </label>
          <ul v-if="referenceQuality > 0 && referenceQuality <= current.quality.limit" class="build-quality-stats">
            <li v-for="stat in current.quality.stats" :key="stat.en">
              {{ stat[language] }} · {{ stat.value }} → {{ Math.round(stat.value * (1 + referenceQuality / 100)) }}
            </li>
          </ul>
        </template>
        <button v-if="current.canPreview" type="button" class="build-catalog-preview" @click="$emit('preview', current.text)">{{ t('build.itemCatalog.preview') }}</button>
        <button v-if="current.libraryId" type="button" :disabled="busy" @click="$emit('remove', current.libraryId)">{{ t('build.itemCatalog.remove') }}</button>
        <button v-else-if="current.section === 'items' && !current.template" type="button" :disabled="busy"
          @click="$emit('save', current.text)">{{ t('build.itemCatalog.save') }}</button>
      </template>
    </div>
  </details>
</template>

<style scoped>
.build-item-catalog select { max-width: 100%; }
.build-item-catalog pre { margin: 0; max-height: 215px; overflow: auto; white-space: pre-wrap; overflow-wrap: anywhere; }
.build-item-catalog .build-reference-properties { font: inherit; line-height: 1.5; padding: .5rem; border: 1px solid var(--control-border); border-radius: 4px; }
.build-item-catalog button { justify-self: start; }
.build-catalog-pages { display: flex; gap: .5rem; align-items: center; }
.build-catalog-variants { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 12rem), 1fr)); gap: .5rem; }
.build-catalog-variants label { display: grid; gap: .25rem; min-width: 0; }
.build-jewel-affixes { display: grid; gap: .4rem; }
.build-jewel-affixes :is(h4, p, ul) { margin: 0; }
.build-jewel-affixes ul { max-height: 16rem; padding: 0; overflow: auto; list-style: none; }
.build-jewel-affixes li { display: grid; gap: .15rem; padding: .35rem 0; border-top: 1px solid var(--control-border); white-space: pre-line; }
</style>
