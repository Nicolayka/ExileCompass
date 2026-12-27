<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { highlightRequirements, type CharacterStats } from '../core/features/price-check/requirements';
import GemSockets from './GemSockets.vue';
import ItemFrameOrnament from './ItemFrameOrnament.vue';
import { nameColorClass, type ItemTooltip as TooltipModel } from '../core/features/price-check/tooltip';
import type { StatCandidate } from '../core/features/market-api/stat-catalog';
import { fitTooltip } from '../core/features/price-check/tooltip-layout';
import { tooltipLineMatches, tooltipSourceComparison } from '../core/features/price-check/tooltip-matches';

const props = defineProps<{ tooltip: TooltipModel; inline?: boolean; t?: (key: string) => string; x?: number; y?: number; viewport?: { width: number; height: number }; language?: string; characterStats?: CharacterStats; highlightedStats?: StatCandidate[]; sourceStats?: StatCandidate[] }>();
const root = ref<HTMLElement | null>(null);
const measuredHeight = ref(0);
const title = computed(() => props.tooltip.lines.filter(line => line.kind === 'name' || line.kind === 'type'));
const sections = computed(() => {
  const sections: Array<{ kind: string; affix?: 'prefix' | 'suffix' | 'implicit'; group?: TooltipModel['lines'][number]['group']; lines: TooltipModel['lines'] }> = [];
  for (const original of props.tooltip.lines) {
    const line = original.kind === 'requirement' ? { ...original, segments: highlightRequirements(original.segments ?? [{ text: original.text, tone: 'value' as const }], props.characterStats) } : original;
    if (line.kind === 'name' || line.kind === 'type') continue;
    const previous = sections[sections.length - 1];
    if (previous?.kind === line.kind && previous.affix === line.affix && previous.group === line.group) previous.lines.push(line);
    else sections.push({ kind: line.kind, affix: line.affix, group: line.group, lines: [line] });
  }
  return sections;
});
const headings = { prefix: 'price.affix.prefix', suffix: 'price.affix.suffix', implicit: 'price.filters.kind.implicit',
  rune: 'price.affix.rune', unique: 'price.affix.unique' } as const;
const style = computed(() => {
  if (props.inline || !props.viewport) return;
  const width = Math.min(500, Math.max(1, props.viewport.width - 16));
  const estimate = title.value.length * 22 + (props.tooltip.lines.length - title.value.length) * 21 + sections.value.length * 10 + 20;
  const layout = fitTooltip(props.viewport, { x: props.x ?? 0, y: props.y ?? 0 }, width, measuredHeight.value || estimate);
  return {
    left: `${layout.x}px`, top: `${layout.y}px`, width: `${width}px`,
    transform: `scale(${layout.scale})`, transformOrigin: 'top left',
    visibility: measuredHeight.value > 0 ? 'visible' as const : 'hidden' as const,
  };
});
let observer: ResizeObserver | null = null;
onMounted(() => {
  if (props.inline || !root.value) return;
  const measure = () => { if (root.value) measuredHeight.value = root.value.offsetHeight; };
  measure();
  observer = new ResizeObserver(measure);
  observer.observe(root.value);
});
onBeforeUnmount(() => observer?.disconnect());
</script>

<template>
  <div ref="root" class="item-tooltip" :tabindex="inline ? undefined : 0"
    :class="[nameColorClass(tooltip.frameType), { 'item-tooltip-inline': inline }]" :style="style" :role="inline ? undefined : 'tooltip'">
    <header v-if="title.length" class="item-tooltip-header item-name-frame">
      <ItemFrameOrnament :variant="tooltip.frameType?.toLowerCase()" />
      <div class="item-tooltip-title"><p v-for="(line, index) in title" :key="index" class="line" :class="'line-' + line.kind">{{ line.text }}</p></div>
      <ItemFrameOrnament :variant="tooltip.frameType?.toLowerCase()" class="item-frame-ornament-right" />
      <GemSockets v-if="tooltip.frameType === 'Gem' && tooltip.sockets !== undefined" :count="tooltip.sockets" :label="language === 'en' ? 'Support sockets' : 'Гнёзда поддержки'" />
    </header>
    <div class="item-tooltip-body">
      <div class="item-tooltip-content" :class="{ 'with-source-column': !!sourceStats?.length }">
      <div v-if="sourceStats?.length" class="tooltip-source-heading">{{ language === 'en' ? 'Your item' : 'Ваш предмет' }}</div>
      <section v-for="(section, index) in sections" :key="index" class="item-tooltip-section"
        :class="['section-' + section.kind, section.affix ? 'affix-' + section.affix : '', section.group ? 'group-' + section.group : '']">
        <div v-if="inline && t && section.group && section.group in headings && sections[index - 1]?.group !== section.group" class="inline-group-label">
          {{ t(headings[section.group as keyof typeof headings]) }}
        </div>
        <p v-for="(line, lineIndex) in section.lines" :key="lineIndex" class="line" :class="['line-' + line.kind, line.affix ? 'affix-' + line.affix : '', { 'selected-stat-match': tooltipLineMatches(line, highlightedStats ?? []), 'has-source-value': !!sourceStats?.length }]">
          <span v-if="inline && line.annotation" class="inline-affix-detail">{{ line.annotation }}</span>
          <span class="tooltip-line-text"><template v-if="line.segments?.length"><span v-for="(segment, segmentIndex) in line.segments" :key="segmentIndex" :class="'item-text-' + segment.tone">{{ segment.text }}</span></template>
          <template v-else>{{ line.text }}</template></span>
          <span v-if="sourceStats?.length" class="tooltip-source-value" :title="language === 'en' ? 'Value on your item' : 'Значение на вашем предмете'"><template v-for="(part,partIndex) in tooltipSourceComparison(line, sourceStats ?? [])" :key="partIndex"><span v-if="partIndex"> – </span><span class="tooltip-source-number">{{ part.value }}<span v-if="part.direction" class="tooltip-source-arrow" :class="'source-'+part.direction" :title="(language === 'en' ? 'Your item − found item: ' : 'Ваш предмет − найденный: ') + (part.delta! > 0 ? '+' : '') + part.delta" :aria-label="(language === 'en' ? 'Difference: ' : 'Разница: ') + part.delta">{{ part.direction === 'up' ? '↑' : '↓' }}</span></span></template></span>
        </p>
      </section>
      </div>
    </div>
  </div>
</template>

<style scoped>
.item-tooltip.item-tooltip-inline { position: static; z-index: auto; width: 100%; }
.item-tooltip-inline .item-tooltip-header { justify-content: center; }
.item-tooltip-inline .item-tooltip-body { padding: 2px 6px 3px; }
.item-tooltip-inline .item-tooltip-section { display: block; border: 0; border-radius: 0; background: none; padding: 1px 5px; }
.item-tooltip-inline .item-tooltip-section + .item-tooltip-section { margin-top: 0; }
.item-tooltip-inline .item-tooltip-section + .item-tooltip-section::before { margin-bottom: 1px; }
.inline-group-label, .inline-affix-detail { font: 11px/1.2 system-ui, sans-serif; }
.inline-group-label { color: var(--tooltip-separator, var(--control-gold)); }
.inline-affix-detail { display: block; opacity: .8; }
.item-tooltip-inline :is(.line-mod, .group-flavour, .group-corrupted) .item-text-value { color: inherit; }
.item-tooltip-inline :is(.group-rune, .group-corruption) .line { color: #a4d5ec; }
.item-tooltip-inline .group-unique .line { color: #a5a9ff; }
.item-tooltip-inline .group-flavour .line { color: var(--item-accent); font-style: italic; }
.item-tooltip-inline .group-corrupted .line { color: #f65c5c; font-size: inherit; }
</style>
