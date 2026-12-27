<script setup lang="ts">
import { computed, ref, useId } from 'vue';
import { priceContext } from '../core/features/price-context';
import CurrencyIcon from './CurrencyIcon.vue';

const props = defineProps<{
  listings: Array<{ amount?: number | null; currency?: string | null }>;
  ranAt: number;
  total?: number | null;
  refreshing?: boolean;
  emptyMessage?: string;
  language: 'ru' | 'en';
  t: (key: string, vars?: Record<string, string | number>) => string;
}>();
const trim = ref(false);
const expanded = ref(false);
const detailsId = useId();
const samples = computed(() => {
  const currencies = new Map<string, number[]>();
  for (const { currency, amount } of props.listings) {
    if (!currency || amount == null || !Number.isFinite(amount) || amount < 0) continue;
    const amounts = currencies.get(currency) ?? [];
    amounts.push(amount);
    currencies.set(currency, amounts);
  }
  return [...currencies].sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0]));
});
const groups = computed(() => samples.value.map(([currency, values]) => ({ currency, ...priceContext(values, trim.value) })));
const primary = computed(() => groups.value[0]);
const formatter = computed(() => new Intl.NumberFormat(props.language, { maximumFractionDigits: 2 }));
const fmt = (n: number | null) => n === null ? '—' : formatter.value.format(n);
</script>

<template>
  <section v-if="primary" class="price-context price-estimate" :aria-label="t(refreshing ? 'priceContext.refreshing' : 'priceContext.estimate')" :aria-busy="refreshing || undefined">
    <button class="price-estimate-summary" type="button" :aria-expanded="expanded" :aria-controls="detailsId" @click="expanded = !expanded">
      <span class="price-estimate-heading">{{ t('priceContext.estimate') }}</span>
      <strong class="price-estimate-amount">≈ {{ fmt(primary.median) }} <CurrencyIcon :currency="primary.currency" :language="language" /></strong>
      <span class="price-estimate-meta">
        <span class="price-estimate-range">{{ t('priceContext.range', { min: fmt(primary.min), max: fmt(primary.max) }) }} <CurrencyIcon :currency="primary.currency" :language="language" /></span>
        <span :class="{ 'price-small-sample': primary.count < 8 }">{{ t('priceContext.sample', { count: primary.count }) }}</span>
      </span>
    </button>
    <div v-show="expanded" :id="detailsId" class="price-estimate-details">
      <p class="tool-description">{{ t('priceContext.help') }}</p>
      <small>{{ t('priceContext.checked') }} · {{ new Date(ranAt).toLocaleString(language) }} · {{ t('priceContext.loaded') }} {{ listings.length }}<template v-if="total != null"> / {{ total }}</template></small>
      <label class="check"><input v-model="trim" type="checkbox" />{{ t('priceContext.trim') }}</label>
      <div v-for="group in groups" :key="group.currency">
        <strong class="price-estimate-group">{{ t('priceContext.sample', { count: group.count }) }} · {{ fmt(group.min) }} – {{ fmt(group.max) }} <CurrencyIcon :currency="group.currency" :language="language" /></strong>
        <p>{{ t('priceContext.middle') }} · {{ fmt(group.q1) }} – {{ fmt(group.q3) }} · {{ t('priceContext.median') }} · {{ fmt(group.median) }}</p>
        <div class="histogram" :aria-label="t('priceContext.title')">
          <div v-for="(bin, index) in group.bins" :key="index" :title="fmt(bin.from) + ' – ' + fmt(bin.to) + ' · ' + bin.count">
            <span :style="{ height: (bin.count / Math.max(1, ...group.bins.map(row => row.count)) * 32) + 'px' }" /><small>{{ bin.count }}</small>
          </div>
        </div>
        <small v-if="group.excluded">{{ t('priceContext.excluded') }} · {{ group.excluded }}</small>
        <p v-if="group.count < 8" class="warn">{{ t('priceContext.small') }}</p>
      </div>
    </div>
  </section>
  <section v-else-if="emptyMessage" class="price-context price-estimate price-estimate-empty" role="status">
    <span class="price-estimate-heading">{{ t('priceContext.estimate') }}</span>
    <span class="warn">{{ emptyMessage }}</span>
  </section>
</template>
