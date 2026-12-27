<script setup lang="ts">
import { onBeforeUnmount, ref } from 'vue';
import {
  defaultTradeButtons, readTradeButtonLayouts, tradeButtonDefinitions, tradeButtonsByDirection, tradeButtonLabel,
  type TradeButtonId, type TradeButtonLayouts, type TradeDirection,
} from '../core/features/offers/button-layout';

defineProps<{ t: (key: string, vars?: Record<string, string | number>) => string }>();
const layouts = defineModel<TradeButtonLayouts>({ required: true });
const directions = ['incoming', 'outgoing'] as const;
const dragging = ref<{ direction: TradeDirection; id: TradeButtonId }>();
const dropTarget = ref<{ direction: TradeDirection; row: number; before?: TradeButtonId }>();
const dragPoint = ref({ x: 0, y: 0 });
let pointerDrag: { pointerId: number; direction: TradeDirection; id: TradeButtonId; x: number; y: number; handle: HTMLElement } | undefined;

function hiddenButtons(direction: TradeDirection): readonly TradeButtonId[] {
  const visible = layouts.value[direction].rows.flat();
  return tradeButtonsByDirection[direction].filter(id => !visible.includes(id));
}

function setRows(direction: TradeDirection, event: Event): void {
  const count = Number((event.target as HTMLSelectElement).value);
  if (count !== 1 && count !== 2) return;
  const next = readTradeButtonLayouts(layouts.value);
  const buttons = next[direction].rows.flat();
  const middle = Math.ceil(buttons.length / 2);
  next[direction].rows = count === 1 ? [buttons] : [buttons.slice(0, middle), buttons.slice(middle)];
  layouts.value = next;
}

function toggle(direction: TradeDirection, id: TradeButtonId, show: boolean): void {
  const next = readTradeButtonLayouts(layouts.value);
  next[direction].rows = next[direction].rows.map(row => row.filter(button => button !== id));
  if (show) next[direction].rows.at(-1)!.push(id);
  layouts.value = next;
}

function startDrag(event: PointerEvent, direction: TradeDirection, id: TradeButtonId): void {
  if (event.button !== 0 || pointerDrag) return;
  if ((event.target as Element).closest('label, input')) return;
  event.preventDefault();
  const handle = event.currentTarget as HTMLElement;
  pointerDrag = { pointerId: event.pointerId, direction, id, x: event.clientX, y: event.clientY, handle };
  try { handle.setPointerCapture?.(event.pointerId); } catch { /* The pointer can already be released. */ }
  window.addEventListener('pointermove', moveDrag);
  window.addEventListener('pointerup', endDrag);
  window.addEventListener('pointercancel', endDrag);
  window.addEventListener('blur', endDrag);
}

function moveDrag(event: PointerEvent): void {
  const drag = pointerDrag;
  if (!drag || drag.pointerId !== event.pointerId) return;
  if (!dragging.value && Math.hypot(event.clientX - drag.x, event.clientY - drag.y) < 4) return;
  dragging.value = { direction: drag.direction, id: drag.id };
  dragPoint.value = { x: event.clientX + 12, y: event.clientY + 12 };
  const element = document.elementFromPoint(event.clientX, event.clientY);
  const editor = element?.closest<HTMLElement>('[data-trade-button-editor]');
  const row = element?.closest<HTMLElement>('[data-button-row]');
  dropTarget.value = undefined;
  if (editor?.dataset.tradeButtonEditor !== drag.direction || !row) return;
  const rowIndex = Number(row.dataset.buttonRow);
  const buttons = layouts.value[drag.direction].rows[rowIndex];
  if (!buttons) return;
  const chip = element?.closest<HTMLElement>('[data-layout-button]');
  let before = chip?.dataset.layoutButton as TradeButtonId | undefined;
  if (chip && before) {
    const bounds = chip.getBoundingClientRect();
    if (event.clientX > bounds.left + bounds.width / 2) before = buttons[buttons.indexOf(before) + 1];
  }
  dropTarget.value = { direction: drag.direction, row: rowIndex, before };
}

function endDrag(event?: Event): void {
  const drag = pointerDrag;
  if (!drag) return;
  if (event && 'pointerId' in event && event.pointerId !== drag.pointerId) return;
  if (event?.type === 'pointerup' && dragging.value && dropTarget.value) {
    const target = dropTarget.value;
    drop(target.direction, target.row, target.before);
  }
  pointerDrag = undefined;
  dragging.value = undefined;
  dropTarget.value = undefined;
  try {
    if (drag.handle.hasPointerCapture?.(drag.pointerId)) drag.handle.releasePointerCapture(drag.pointerId);
  } catch { /* The dragged element can have moved to another row. */ }
  window.removeEventListener('pointermove', moveDrag);
  window.removeEventListener('pointerup', endDrag);
  window.removeEventListener('pointercancel', endDrag);
  window.removeEventListener('blur', endDrag);
}

function drop(direction: TradeDirection, rowIndex: number, before?: TradeButtonId): void {
  const moving = dragging.value;
  if (!moving || moving.direction !== direction || moving.id === before) return;
  const next = readTradeButtonLayouts(layouts.value);
  next[direction].rows = next[direction].rows.map(row => row.filter(id => id !== moving.id));
  const row = next[direction].rows[rowIndex];
  if (!row) return;
  const index = before === undefined ? row.length : row.indexOf(before);
  if (index < 0) return;
  row.splice(index, 0, moving.id);
  layouts.value = next;
  dragging.value = undefined;
}

function keyboardMove(direction: TradeDirection, id: TradeButtonId, offset: number): void {
  const next = readTradeButtonLayouts(layouts.value);
  const rows = next[direction].rows;
  const rowIndex = rows.findIndex(row => row.includes(id));
  const row = rows[rowIndex];
  if (!row) return;
  const index = row.indexOf(id);
  const target = index + offset;
  if (target >= 0 && target < row.length) {
    row.splice(index, 1);
    row.splice(target, 0, id);
  } else {
    const adjacent = rows[rowIndex + offset];
    if (!adjacent) return;
    row.splice(index, 1);
    if (offset < 0) adjacent.push(id);
    else adjacent.unshift(id);
  }
  layouts.value = next;
}

function reset(direction: TradeDirection): void {
  layouts.value = { ...readTradeButtonLayouts(layouts.value), [direction]: defaultTradeButtons()[direction] };
}

onBeforeUnmount(() => endDrag());
</script>

<template>
  <div class="trade-button-settings">
    <p class="status">{{ t('tradeButtons.help') }}</p>
    <section v-for="direction in directions" :key="direction" class="trade-button-editor" :data-trade-button-editor="direction">
      <h3>{{ t(direction === 'incoming' ? 'offers.incomingTab' : 'offers.outgoingTab') }}</h3>
      <label class="trade-button-row-count">{{ t('tradeButtons.rows') }}
        <select :value="layouts[direction].rows.length" @change="setRows(direction, $event)">
          <option value="1">{{ t('tradeButtons.oneRow') }}</option>
          <option value="2">{{ t('tradeButtons.twoRows') }}</option>
        </select>
      </label>
      <div v-for="(row, rowIndex) in layouts[direction].rows" :key="rowIndex" class="trade-button-drop-row"
        :class="{ 'drop-active': dropTarget?.direction === direction && dropTarget.row === rowIndex }" :data-button-row="rowIndex">
        <span class="trade-button-row-label">{{ t('tradeButtons.row', { n: rowIndex + 1 }) }}</span>
        <div v-for="id in row" :key="id" class="trade-button-chip" :data-layout-button="id" tabindex="0"
          :class="{ 'is-dragging': dragging?.direction === direction && dragging.id === id, 'drop-before': dropTarget?.direction === direction && dropTarget.row === rowIndex && dropTarget.before === id }"
          :title="t(tradeButtonLabel(id, direction)) + ' · ' + t('tradeButtons.dragHint')" @pointerdown="startDrag($event, direction, id)"
          @keydown.alt.left.prevent="keyboardMove(direction, id, -1)" @keydown.alt.right.prevent="keyboardMove(direction, id, 1)">
          <span class="trade-button-grip" aria-hidden="true">⠿</span>
          <label class="trade-button-choice"><input type="checkbox" checked @change="toggle(direction, id, false)" />
            <span class="trade-button-icon" aria-hidden="true">{{ tradeButtonDefinitions[id].icon }}</span><span class="trade-button-name">{{ t(tradeButtonLabel(id, direction)) }}</span>
          </label>
        </div>
        <span v-if="dropTarget?.direction === direction && dropTarget.row === rowIndex && !dropTarget.before" class="trade-button-drop-marker" aria-hidden="true"></span>
        <span v-if="!row.length" class="muted">{{ t('tradeButtons.dropHere') }}</span>
      </div>
      <div v-if="hiddenButtons(direction).length" class="trade-button-hidden">
        <p class="muted">{{ t('tradeButtons.hidden') }}</p>
        <div class="trade-button-hidden-list">
          <div v-for="id in hiddenButtons(direction)" :key="id" class="trade-button-chip hidden-button" :data-hidden-button="id"
            :title="t(tradeButtonLabel(id, direction))" @pointerdown="startDrag($event, direction, id)">
            <span class="trade-button-grip" aria-hidden="true">⠿</span>
            <label class="trade-button-choice"><input type="checkbox" @change="toggle(direction, id, true)" />
              <span class="trade-button-icon" aria-hidden="true">{{ tradeButtonDefinitions[id].icon }}</span><span class="trade-button-name">{{ t(tradeButtonLabel(id, direction)) }}</span>
            </label>
          </div>
        </div>
      </div>
      <button type="button" @click="reset(direction)">{{ t('tradeButtons.reset') }}</button>
    </section>
    <div v-if="dragging" class="trade-button-drag-preview" :style="{ left: dragPoint.x + 'px', top: dragPoint.y + 'px' }" aria-hidden="true">
      {{ tradeButtonDefinitions[dragging.id].icon }} {{ t(tradeButtonLabel(dragging.id, dragging.direction)) }}
    </div>
  </div>
</template>

<style scoped>
.trade-button-settings { display: grid; gap: 8px; }
.trade-button-editor { display: grid; gap: 5px; padding: 7px; }
.trade-button-editor h3 { margin: 0; font-size: 13px; }
.trade-button-editor label.trade-button-row-count { display: flex; flex-direction: row; align-items: center; gap: 7px; font-size: 11px; }
.trade-button-row-count select { width: auto; min-width: 110px; }
.trade-button-drop-row { display: flex; align-items: center; flex-wrap: wrap; gap: 4px; min-height: 30px; padding: 5px; border: 1px dashed var(--panel-border, #77613a); border-radius: 4px; }
.trade-button-row-label { flex-basis: 100%; color: var(--muted, #a1b0bd); font-size: 10px; line-height: 1.1; }
.trade-button-chip { display: inline-flex; align-items: center; gap: 4px; min-width: 0; max-width: 220px; min-height: 24px; padding: 2px 5px; box-sizing: border-box; border: 1px solid var(--control-border, #77613a); border-radius: 4px; background: var(--control-surface, #202729); font-size: 11px; line-height: 1.2; cursor: grab; }
.trade-button-editor label.trade-button-choice { display: inline-flex; flex-direction: row; align-items: center; gap: 4px; min-width: 0; font-size: 11px; line-height: 1.2; color: inherit; cursor: pointer; }
.trade-button-chip:focus-visible { outline: 1px solid var(--control-gold, #c5a65d); }
.trade-button-choice input { flex: 0 0 13px; width: 13px; height: 13px; padding: 0; margin: 0; }
.trade-button-icon, .trade-button-grip { flex-shrink: 0; }
.trade-button-name { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.trade-button-grip { color: var(--muted, #a1b0bd); touch-action: none; user-select: none; }
.trade-button-hidden-list { display: flex; flex-wrap: wrap; gap: 4px; }
.hidden-button { opacity: .7; }
.trade-button-editor > button { justify-self: start; min-height: 24px; padding: 3px 7px; font-size: 11px; }
.drop-active { border-color: var(--control-gold, #c5a65d); }
.is-dragging { opacity: .4; }
.drop-before { box-shadow: -3px 0 var(--control-gold, #c5a65d); }
.trade-button-drop-marker { width: 2px; height: 24px; background: var(--control-gold, #c5a65d); }
.trade-button-drag-preview { position: fixed; z-index: 1000; pointer-events: none; padding: 5px 8px; border: 1px solid var(--control-gold, #c5a65d); border-radius: 4px; background: var(--control-surface, #202729); font-size: 11px; }
</style>
