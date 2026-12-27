<script setup lang="ts">
import { computed } from 'vue';
import { tradeButtonDefinitions, tradeButtonLabel, type TradeButtonId, type TradeButtonLayout, type TradeDirection } from '../core/features/offers/button-layout';
import type { ReplyLanguageMode } from '../core/features/offers/reply-language';
import type { TradeLanguage } from '../core/platform/client-log/trade-languages';
import ReplyLanguagePicker from './ReplyLanguagePicker.vue';

const props = defineProps<{
  layout: TradeButtonLayout;
  direction: TradeDirection;
  available?: readonly TradeButtonId[];
  disabled?: boolean;
  replyLanguage?: ReplyLanguageMode;
  detectedLanguage?: TradeLanguage;
  knownLanguage?: TradeLanguage;
  t: (key: string, vars?: Record<string, string | number>) => string;
}>();
const emit = defineEmits<{ action: [TradeButtonId]; language: [ReplyLanguageMode] }>();
const rows = computed(() => props.layout.rows.map(row => row.filter(id => !props.available || props.available.includes(id))));

function languageMode(id: TradeButtonId): 'auto' | 'ru' | 'en' | undefined {
  const definition = tradeButtonDefinitions[id];
  return 'language' in definition ? definition.language : undefined;
}
</script>

<template>
  <div class="trade-configurable-actions">
    <template v-for="(row, index) in rows" :key="index">
      <div v-if="row.length" class="trade-button-row" :data-trade-button-row="index">
        <template v-for="id in row" :key="id">
          <ReplyLanguagePicker v-if="languageMode(id)" :data-trade-action="id" :modes="[languageMode(id)!]"
            :value="replyLanguage" :detected="detectedLanguage" :known="knownLanguage" :disabled="disabled" :t="t"
            @change="emit('language', $event)" />
          <button v-else class="trade-icon" type="button" :data-trade-action="id" :disabled="disabled"
            :title="t(tradeButtonLabel(id, direction))" :aria-label="t(tradeButtonLabel(id, direction))"
            @click="emit('action', id)"><span aria-hidden="true">{{ tradeButtonDefinitions[id].icon }}</span></button>
        </template>
      </div>
    </template>
  </div>
</template>

<style scoped>
.trade-configurable-actions { display: grid; gap: 3px; min-width: 0; width: 100%; }
.trade-button-row { display: flex; justify-content: flex-end; gap: 3px; min-width: 0; overflow-x: auto; }
.trade-button-row > * { flex-shrink: 0; }
</style>
