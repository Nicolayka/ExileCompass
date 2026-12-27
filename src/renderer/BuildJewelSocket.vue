<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { parseBuildJewel } from '../core/features/build-jewels';
import { canPreviewItemQuality, itemCatalystOptions, itemQuality, itemQualityLimit, previewItemQuality } from '../core/features/build-item-quality';

const props = defineProps<{ item?: string; items?: readonly string[]; allocated: boolean; language: 'ru' | 'en'; t: (key: string) => string }>();
const emit = defineEmits<{ apply: [text: string]; capture: []; remove: [] }>();
const input = ref('');
const valid = computed(() => Boolean(parseBuildJewel(input.value)));
const current = computed(() => parseBuildJewel(props.item));
const chosen = ref('');
const jewels = computed(() => [...new Set(props.items ?? [])].flatMap(text => {
  const jewel = parseBuildJewel(text);
  return jewel && text !== props.item ? [{ text, name: jewel.name ?? jewel.baseType, base: jewel.baseType }] : [];
}));
const selected = computed(() => jewels.value.find(jewel => jewel.text === chosen.value));
const qualitySource = computed(() => input.value || selected.value?.text || props.item || '');
const quality = ref<number>();
const catalyst = ref('');
const catalysts = computed(() => itemCatalystOptions(qualitySource.value, props.language));
const adjusted = computed(() => previewItemQuality(qualitySource.value, quality.value ?? itemQuality(qualitySource.value), catalyst.value || undefined));
watch(qualitySource, () => { quality.value = undefined; catalyst.value = ''; }, { flush: 'sync' });
watch(() => props.item, () => { input.value = ''; chosen.value = ''; });
</script>

<template>
  <section class="build-jewel-socket" :aria-label="t('build.kind.jewel')">
    <strong>{{ current ? current.name ?? current.baseType : t('build.jewel.empty') }}</strong>
    <p v-if="!allocated" class="muted">{{ t('build.jewel.allocate') }}</p>
    <template v-else>
      <details class="settings-group">
        <summary>{{ t('build.jewel.saved') }}</summary>
        <p v-if="!jewels.length" class="muted">{{ t('build.jewel.savedEmpty') }}</p>
        <template v-else>
          <label>{{ t('build.jewel.choose') }}
            <select v-model="chosen" class="saved-jewel-choice">
              <option value="">{{ t('build.jewel.choose') }}</option>
              <option v-for="jewel in jewels" :key="jewel.text" :value="jewel.text">
                {{ jewel.name }}<template v-if="jewel.base !== jewel.name"> · {{ jewel.base }}</template>
              </option>
            </select>
          </label>
          <template v-if="selected">
            <pre>{{ selected.text }}</pre>
            <button type="button" class="insert-saved-jewel" @click="emit('apply', selected.text)">{{ t('build.jewel.insert') }}</button>
          </template>
        </template>
      </details>
      <label>{{ t('tools.paste') }}<textarea v-model="input" rows="3" maxlength="24000" /></label>
      <p v-if="input.trim() && !valid" class="warn">{{ t('build.jewel.invalid') }}</p>
      <button type="button" :disabled="!valid" @click="emit('apply', input)">{{ t('build.jewel.insert') }}</button>
      <label v-if="parseBuildJewel(qualitySource) && catalysts.length">{{ t('build.itemQuality.catalyst') }}
        <select v-model="catalyst">
          <option value="">{{ t('build.itemQuality.keepCatalyst') }}</option>
          <option v-for="option in catalysts" :key="option.id" :value="option.id">{{ option.label }}</option>
        </select>
      </label>
      <template v-if="parseBuildJewel(qualitySource) && canPreviewItemQuality(qualitySource, catalyst || undefined)">
        <label>{{ t('build.itemQuality.target') }}
          <input type="number" :value="quality ?? itemQuality(qualitySource)" min="0" :max="itemQualityLimit(qualitySource)"
            @change="quality = ($event.target as HTMLInputElement).valueAsNumber" />
        </label>
        <template v-if="adjusted !== qualitySource">
          <pre>{{ adjusted }}</pre>
          <button type="button" @click="emit('apply', adjusted)">{{ t('build.itemQuality.apply') }}</button>
        </template>
      </template>
      <button type="button" @click="emit('capture')">{{ t('tools.capture') }}</button>
    </template>
    <details v-if="current" class="settings-group">
      <summary>{{ t('build.itemText') }}</summary>
      <pre>{{ item }}</pre>
    </details>
    <button v-if="current" type="button" @click="emit('remove')">{{ t('build.jewel.remove') }}</button>
  </section>
</template>

<style scoped>
.build-jewel-socket { display: grid; gap: 6px; padding: 8px; border: 1px solid var(--control-border); border-radius: 4px; }
.build-jewel-socket button { margin: 0; }
.build-jewel-socket textarea { resize: vertical; }
.build-jewel-socket pre { max-height: 160px; overflow: auto; white-space: pre-wrap; overflow-wrap: anywhere; }
.saved-jewel-choice { width: 100%; }
</style>
