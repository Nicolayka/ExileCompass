<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch, useId } from 'vue';
import { buildClass, buildNodeUnlocked, buildNodeVisible, buildVariantSource, ascendancyTreeId, buildNodePath, buildPointUsage, weaponSetPointBalance, buildRoots, buildTree, availableBuildNode, plainTreeText, type BuildAttribute, type BuildTreeNode } from '../core/features/build-tree';
import { localizedBuildNode, localizedBuildVariant } from '../core/features/build-tree-localization';
import { buildEdgePath, type BuildNodeState } from '../core/features/build-tree-display';
import { treeFrame, treeIcon, treePortrait, treeCircle, treeCircleBase, treeBackground, treeLineColors, treeConnector, treeMastery } from './build-tree-art';
import BuildTreeSprite from './BuildTreeSprite.vue';
import { buildPassiveBudget, buildWeaponPointBudget, campaignWeaponPointCap, rewardWeaponPointCap, type BuildProfile } from '../core/features/build-profile';
import type { BuildResult } from '../core/features/build-engine';
import BuildCharacterSummary from './BuildCharacterSummary.vue';
import { canAssignWeaponSet, importedWeaponSets, masterySetAvailable, weaponSetAllocationPath, weaponSetCount, type WeaponSetId } from './build-pob-weapon-sets';
import { isBuildJewelSocket } from '../core/features/build-jewels';
import BuildJewelSocket from './BuildJewelSocket.vue';
import treeFlavour from '../../data/build-tree-flavour.json';
const props = withDefaults(defineProps<{ profile: BuildProfile; calculation?: BuildResult | null; activeWeaponSet?: WeaponSetId; dps?: number; skillId?: string; jewelItems?: readonly string[]; language?: 'ru' | 'en'; t: (key: string, vars?: Record<string, string | number>) => string }>(), {language:'en'});
const displayNode = (id: string) => localizedBuildNode(id, props.profile.classId, props.profile.ascendancyId, props.language, props.profile.variants);
const ascendancyName = computed(() => props.profile.ascendancyId ? props.t('build.ascendancy.' + props.profile.ascendancyId) : '');
type BudgetField = 'level' | 'questPoints' | 'passivePoints' | 'ascendancyPoints';
const emit = defineEmits<{ toggle: [id: string, attributes?: Partial<Record<string, BuildAttribute>>, set?: WeaponSetId]; variant: [id: string, effect: number | null]; attribute: [id: string, value: BuildAttribute]; budget: [field: BudgetField, value: number]; deriveBudget: []; changeClass: [id: string]; changeAscendancy: [id: string]; openCalculations: []; skill: [id: string]; weaponSet: [id: string, set: 0 | 1 | 2 | 3]; jewel: [id: string, item: string | null]; captureJewel: [id: string]; reset: [] }>();
const weaponBudgetInput = defineModel<number | undefined>('weaponBudget');
const showNames = ref(false);
const resetOpen = ref(false);
const resetButton = ref<HTMLButtonElement>();
const weaponSets = computed(() => importedWeaponSets(props.profile));
/** Наборов столько, сколько даёт билд: два базовых и третий от Manifold Master. */
const availableSets = computed(() => ([1, 2, 3] as const).slice(0, weaponSetCount(props.profile)));
const routeSet = ref<0 | WeaponSetId>(0);
function weaponEdge(from: string, to: string) {
  const left = weaponSets.value.get(from), right = weaponSets.value.get(to);
  return left && right && left !== right ? undefined : left ?? right;
}
const overview = computed(() => center.value.width > 14000);
const hoverPosition = ref({ left: '', top: '', bottom: '' });
const backgroundId = 'build-tree-background-' + useId();
const search = ref(''), selected = ref(''), domain = ref(''), hovered = ref('');
const actionOpen = ref(false);
const actionAnchor = ref('');
const previewEffect = ref<number>();
const attributeChoices = ref<Partial<Record<string, BuildAttribute>>>({});
const attributeOptions = ['str', 'dex', 'int'] as const;
const canvas = ref<SVGSVGElement>();
const canvasSize = ref({ width: 1000, height: 700 });
let canvasInitialized = false;
const center = ref({ x: 0, y: 0, width: 3200 });
const character = computed(() => buildClass(props.profile.classId));
const roots = computed(() => buildRoots(props.profile.classId, props.profile.ascendancyId));
const usage = computed(() => buildPointUsage(props.profile.nodes, Object.fromEntries(weaponSets.value)));
const budget = computed(() => buildPassiveBudget(props.profile));
const specializationBudget = computed(() => buildWeaponPointBudget({ ...props.profile, weaponSets: Object.fromEntries(weaponSets.value) }));
const setBalances = computed(() => weaponSetPointBalance(usage.value, budget.value, specializationBudget.value));
const setRows = computed(() => availableSets.value.map(set => ({ set, ...setBalances.value[set - 1]! })));
function changeWeaponBudget(event: Event) {
  const input = event.target as HTMLInputElement;
  if (!input.value) weaponBudgetInput.value = undefined;
  else if (input.validity.valid) weaponBudgetInput.value = input.valueAsNumber;
}
const budgetConfirmed = ref(false);
const budgetFormula = computed(() => {
  const { level, questPoints, nodes } = props.profile;
  const total = buildPassiveBudget({ level, questPoints, nodes });
  const ascendancy = total - (level - 1 + questPoints);
  return ascendancy
    ? props.t('build.budgetFormulaAscendancy', { level, quests: questPoints, ascendancy, total })
    : props.t('build.budgetFormula', { level, quests: questPoints, total });
});
watch(() => [props.profile.id, props.profile.level, props.profile.questPoints], () => { budgetConfirmed.value = false; });
function recalculateBudget() {
  emit('deriveBudget');
  budgetConfirmed.value = true;
}
const overspent = computed(() => usage.value.passive > budget.value || usage.value.ascendancy > props.profile.ascendancyPoints ||
  setBalances.value.some(balance => balance.overspent));
const worldHeight = computed(() => center.value.width * canvasSize.value.height / canvasSize.value.width);
const selectedAscendancy = computed(() => character.value.ascendancies.find(entry => entry.id === props.profile.ascendancyId));
const ascendancyCenter = computed(() => {
  const entry = selectedAscendancy.value, root = entry ? buildTree.nodes[entry.root] : undefined;
  return root && entry ? { x: root.x + entry.offsetX, y: root.y + entry.offsetY } : { x: 0, y: 0 };
});
const nodes = computed(() => Object.entries(buildTree.nodes)
  .filter(([id, node]) => availableBuildNode(id, props.profile.classId, props.profile.ascendancyId) && buildNodeVisible(id, props.profile.nodes, props.profile.variants) && (domain.value ? node.ascendancyId === domain.value : !node.ascendancyId || node.ascendancyId === ascendancyTreeId(props.profile.classId, props.profile.ascendancyId)))
  .map(([id]) => {
    const node = displayNode(id)!;
    if (domain.value || !node.ascendancyId) return { id, ...node };
    const offset = ascendancyCenter.value;
    return { id, ...node, x: node.x - offset.x, y: node.y - offset.y, connections: node.connections?.map(link=>({...link,orbitX:link.orbitX-offset.x,orbitY:link.orbitY-offset.y})) };
  }));
const positionedNodes = computed(() => new Map(nodes.value.map(node=>[node.id,node])));
const nodeIds = computed(() => new Set(nodes.value.map(node => node.id)));
const visible = computed(() => nodes.value.filter(node => Math.abs(node.x - center.value.x) < center.value.width * .55 && Math.abs(node.y - center.value.y) < worldHeight.value * .55));
const visibleIds = computed(() => new Set(visible.value.map(node => node.id)));
const edges = computed(() => visible.value.flatMap(node => node.links
  .filter(next => nodeIds.value.has(next) && !node.hideConnection && !buildTree.nodes[next]!.hideConnection && buildTree.nodes[node.id]!.ascendancyId === buildTree.nodes[next]!.ascendancyId && (node.id < next || !visibleIds.value.has(next)))
  .map(next => ({ key: node.id + '-' + next, from: node, to: positionedNodes.value.get(next)!,
    active: (props.profile.nodes.includes(node.id) || roots.value.includes(node.id)) && (props.profile.nodes.includes(next) || roots.value.includes(next))
      && (!weaponSets.value.has(node.id) || !weaponSets.value.has(next) || weaponSets.value.get(node.id) === weaponSets.value.get(next)),
    length: Math.hypot(positionedNodes.value.get(next)!.x - node.x, positionedNodes.value.get(next)!.y - node.y),
    angle: Math.atan2(positionedNodes.value.get(next)!.y - node.y, positionedNodes.value.get(next)!.x - node.x) * 180 / Math.PI,
    geometry: buildEdgePath(node, positionedNodes.value.get(next)!) }))));
const matches = computed(() => search.value.trim() ? nodes.value.filter(node => plainTreeText(node.name + ' ' + (node.stats ?? []).join(' ')).toLocaleLowerCase().includes(search.value.trim().toLocaleLowerCase())).slice(0, 40) : []);
const detail = computed(() => displayNode(selected.value));
const assignable = computed(() => props.profile.nodes.includes(selected.value) && canAssignWeaponSet(selected.value, props.profile));
const activeAssignment = computed(() => assignable.value ? (weaponSets.value.get(selected.value) ?? 0) : undefined);
const variantOptions = computed(() => detail.value?.variantEffects?.map(entry => ({ effect: entry.effect, text: localizedBuildVariant(entry.effect,props.language) })).filter(entry=>entry.text) ?? []);
const branchOptions = computed(() => variantOptions.value.map(option => ({
  ...option,
  members: (buildTree.nodes[selected.value]?.links ?? [])
    .filter(id => buildTree.nodes[id]?.unlockConstraint?.nodes.includes(option.effect))
    .sort((a, b) => buildTree.nodes[a]!.x - buildTree.nodes[b]!.x),
})).filter(option => option.members.length > 0));
const previewBranch = computed(() => branchOptions.value.find(option => option.effect === (previewEffect.value ?? props.profile.variants?.[selected.value])));
const nodeFlavour = (id: string) => (treeFlavour as Record<string, string[]>)[id];
const hoverNode = computed(() => hovered.value ? displayNode(hovered.value) : undefined);
const setNodes = computed(() => new Set(weaponSets.value.keys()));
const sharedNodes = computed(() => props.profile.nodes.filter(id => !setNodes.value.has(id)));
const canAllocateToSet = computed(() => !props.profile.nodes.includes(selected.value) &&
  canAssignWeaponSet(selected.value, props.profile) && !detail.value?.ascendancyId);
const targetSet = computed(() => canAllocateToSet.value && routeSet.value && availableSets.value.includes(routeSet.value) ? routeSet.value : undefined);
function sharedPath(includeStart: boolean) {
  if (!selected.value || props.profile.nodes.includes(selected.value)) return null;
  if (targetSet.value) return weaponSetAllocationPath(props.profile, selected.value, targetSet.value, weaponSets.value, includeStart);
  return buildNodePath(sharedNodes.value, selected.value, props.profile.classId, props.profile.ascendancyId, includeStart, props.profile.variants, setNodes.value);
}
const path = computed(() => sharedPath(false));
const route = computed(() => sharedPath(true) ?? []);
const routeNodes = computed(() => new Set(path.value ?? []));
function edgeKey(a: string, b: string) { return [a, b].sort().join('-'); }
const routeEdges = computed(() => new Set(route.value.slice(1).map((id, index) => edgeKey(route.value[index]!, id))));
const routeUsage = computed(() => buildPointUsage(path.value ?? []));
const routeRemaining = computed(() => targetSet.value ? setBalances.value[targetSet.value - 1]!.spendable
  : detail.value?.ascendancyId ? props.profile.ascendancyPoints - usage.value.ascendancy : budget.value - usage.value.passive);
const routeShortage = computed(() => Math.max(0, pathCost.value - routeRemaining.value));
const pathCost = computed(() => { const cost = buildPointUsage(path.value ?? []); return cost.passive + cost.ascendancy; });
const allocated = computed(() => props.profile.nodes.includes(selected.value));
const nextAttribute = computed(() => {
  if (allocated.value) return detail.value?.isGenericAttribute ? selected.value : undefined;
  const pending = (path.value ?? []).filter(id => buildTree.nodes[id]?.isGenericAttribute && !attributeChoices.value[id]);
  return pending.includes(selected.value) ? selected.value : pending[0];
});
const actionPosition = computed(() => {
  const node = positionedNodes.value.get(actionAnchor.value) ?? positionedNodes.value.get(selected.value);
  if (!node) return null;
  const { width, height } = canvasSize.value;
  const x = width * (.5 + (node.x - center.value.x) / center.value.width);
  const y = height * (.5 + (node.y - center.value.y) / worldHeight.value);
  if (x < 0 || x > width || y < 0 || y > height) return null;
  const popupWidth = Math.min(290, width - 16);
  const left = x + popupWidth + 18 <= width ? x + 14 : x - popupWidth - 14;
  return { left: Math.max(8, Math.min(left, width - popupWidth - 8)) + 'px',
    top: Math.max(8, Math.min(y - 12, height - 220)) + 'px', width: popupWidth + 'px' };
});
function selectNode(id: string) {
  selected.value = buildVariantSource(id) ?? id;
  actionAnchor.value = id;
  previewEffect.value = undefined;
  attributeChoices.value = {};
  actionOpen.value = !roots.value.includes(id);
}
function confirmAction() {
  const offerVariants = !allocated.value && variantOptions.value.length > 0;
  if (targetSet.value) emit('toggle', selected.value, attributeChoices.value, targetSet.value);
  else emit('toggle', selected.value, attributeChoices.value);
  actionOpen.value = offerVariants;
}
function selectVariant(event: Event) {
  const control = event.target as HTMLSelectElement;
  const effect = control.value ? Number(control.value) : null;
  control.value = String(props.profile.variants?.[selected.value] ?? '');
  emit('variant', selected.value, effect);
}
async function chooseBranch(effect: number) {
  const id = selected.value;
  emit('variant', id, effect);
  await nextTick();
  if (selected.value === id && props.profile.variants?.[id] === effect) actionOpen.value = false;
}
function chooseAttribute(attribute: BuildAttribute) {
  const id = nextAttribute.value;
  if (!id) return;
  if (allocated.value) {
    emit('attribute', id, attribute);
    actionOpen.value = false;
    return;
  }
  attributeChoices.value = { ...attributeChoices.value, [id]: attribute };
  if (!nextAttribute.value && detail.value?.isGenericAttribute) confirmAction();
}
const viewBox = computed(() => `${center.value.x - center.value.width / 2} ${center.value.y - worldHeight.value / 2} ${center.value.width} ${worldHeight.value}`);
const labelFont = computed(() => center.value.width / canvasSize.value.width * 11);
function nodeName(id: string, node: BuildTreeNode): string {
  if (id === character.value.root) return props.t('build.class.' + character.value.name);
  if (node.isAscendancyStart) return ascendancyName.value || plainTreeText(node.name);
  if (node.isGenericAttribute) {
    const attribute = props.profile.attributes[id];
    return attribute ? props.t('build.stat.' + attribute) + ' +5' : props.t('build.chooseNodeAttribute');
  }
  return plainTreeText(node.name);
}
const attributeGroups = computed(() => (['str', 'dex', 'int'] as const).map(stat => ({
  stat,
  nodes: props.profile.nodes.filter(id => buildTree.nodes[id]?.isGenericAttribute && props.profile.attributes[id] === stat),
})).filter(group => group.nodes.length));
const otherAllocations = computed(() => props.profile.nodes
  .filter(id => !buildTree.nodes[id]?.isGenericAttribute || !props.profile.attributes[id])
  .map(id => {
    const node = displayNode(id);
    return { id, name: node ? nodeName(id, node) : id };
  }));
function revealAllocatedNode(id: string) {
  domain.value = buildTree.nodes[id]?.ascendancyId ?? '';
  focusNode(id);
  canvas.value?.scrollIntoView?.({ block: 'center' });
}
function cancelReset() {
  resetOpen.value = false;
  resetButton.value?.focus();
}
function confirmReset() {
  cancelReset();
  emit('reset');
  resetView();
}
const labels = computed(() => {
  if (!showNames.value) return [];
  const candidates = visible.value.filter(node => node.id === selected.value || roots.value.includes(node.id) || node.isNotable || node.isKeystone || center.value.width <= 2400);
  const priority = (id: string) => id === selected.value ? 0 : roots.value.includes(id) ? 1 : 2;
  candidates.sort((a, b) => priority(a.id) - priority(b.id));
  const placed: { id: string; text: string; x: number; y: number; width: number; height: number }[] = [];
  for (const node of candidates) {
    const name = nodeName(node.id, node);
    const text = name.length > 32 ? name.slice(0, 31) + '…' : name;
    const width = text.length * labelFont.value * .58, height = labelFont.value * 1.5;
    const box = { id: node.id, text, x: node.x - width / 2, y: node.y + (node.isKeystone ? 130 : node.isNotable ? 100 : 75), width, height };
    if (placed.some(other => box.x < other.x + other.width && box.x + box.width > other.x && box.y < other.y + other.height && box.y + box.height > other.y)) continue;
    placed.push(box);
  }
  return placed;
});
const portrait = computed(() => treePortrait(character.value, props.profile.ascendancyId));
const portraitCenter = computed(() => domain.value ? ascendancyCenter.value : {x:0,y:0});
const portraitRotation = computed(() => {
  const root = buildTree.nodes[domain.value ? character.value.ascendancies.find(entry=>entry.id===props.profile.ascendancyId)?.root ?? character.value.root : character.value.root];
  return root ? Math.atan2(root.y - portraitCenter.value.y, root.x - portraitCenter.value.x) * 180 / Math.PI + 90 : 0;
});
function nodeState(id: string): BuildNodeState {
  if (props.profile.nodes.includes(id) || roots.value.includes(id)) return 'allocated';
  const node = buildTree.nodes[id]!;
  if (!buildNodeUnlocked(id,props.profile.nodes,props.profile.variants)) return 'unallocated';
  const hasPoints = node.ascendancyId ? usage.value.ascendancy < props.profile.ascendancyPoints : usage.value.passive < budget.value;
  return hasPoints && node.links.some(next => props.profile.nodes.includes(next) || roots.value.includes(next)) ? 'available' : 'unallocated';
}
const nodeArt = computed(() => visible.value.map(node => {
  const state = nodeState(node.id);
  const mastery = overview.value ? null : treeMastery(node.id, state === 'allocated');
  return { ...node, state, mastery, frameSprite: overview.value || mastery || !node.name && !node.isAscendancyStart && !node.classStartIndex
    ? null : treeFrame(node, state), iconSprite: overview.value ? null : treeIcon(node, state, props.profile.attributes[node.id]) };
}));
function nodeType(node: BuildTreeNode): string {
  return node.isKeystone ? 'build.kind.keystone' : node.isJewelSocket ? 'build.kind.jewel' : node.ascendancyId ? 'build.kind.ascendancy' : node.isNotable ? 'build.nodeType.notable' : node.isGenericAttribute ? 'build.attribute' : 'build.nodeType.passive';
}
function focusNode(id: string) {
  const node = positionedNodes.value.get(id);
  if (!node) return;
  selectNode(id); hovered.value = '';
  center.value = { x: node.x, y: node.y, width: Math.min(center.value.width, 6000) };
}
function resetView() {
  actionOpen.value = false;
  const root = domain.value ? character.value.ascendancies.find(entry => ascendancyTreeId(props.profile.classId, entry.id) === domain.value)?.root : character.value.root;
  if (root) selected.value = root;
  center.value = { ...portraitCenter.value, width: Math.max(6000, 4400 * canvasSize.value.width / canvasSize.value.height) };
  hovered.value = '';
}
function fitTree() {
  actionOpen.value = false;
  if (!nodes.value.length) return;
  const bounds = { left: Infinity, right: -Infinity, top: Infinity, bottom: -Infinity };
  for (const { x, y } of nodes.value) {
    bounds.left = Math.min(bounds.left, x);
    bounds.right = Math.max(bounds.right, x);
    bounds.top = Math.min(bounds.top, y);
    bounds.bottom = Math.max(bounds.bottom, y);
  }
  center.value = {
    x: (bounds.left + bounds.right) / 2,
    y: (bounds.top + bounds.bottom) / 2,
    width: Math.max(bounds.right - bounds.left + 400, (bounds.bottom - bounds.top + 400) * canvasSize.value.width / canvasSize.value.height),
  };
  hovered.value = '';
}
function showHover(id: string, event: PointerEvent) {
  hovered.value = id;
  const bounds = canvas.value?.getBoundingClientRect();
  if (!bounds?.width || !bounds.height) return;
  const x = event.clientX - bounds.left;
  const y = event.clientY - bounds.top;
  hoverPosition.value = {
    left: Math.max(12, Math.min(x + 14, bounds.width - 332)) + 'px',
    top: y < bounds.height / 2 ? Math.max(12, y + 14) + 'px' : 'auto',
    bottom: y < bounds.height / 2 ? 'auto' : Math.max(12, bounds.height - y + 12) + 'px',
  };
}
watch([() => props.profile.id, () => props.profile.classId, () => props.profile.ascendancyId], () => {
  resetOpen.value = false;
  domain.value = '';
  resetView();
  if (canvasInitialized) { selected.value = ''; fitTree(); }
}, { immediate: true });
watch(domain, resetView, { flush: 'sync' });
function zoom(factor: number) { center.value.width = Math.max(900, Math.min(50000, center.value.width * factor)); hovered.value = ''; }
let pan: { pointerId: number; x: number; y: number; originX: number; originY: number; scale: number; nodeId?: string; dragging: boolean } | undefined;
const dragThreshold = 5;
function startPan(event: PointerEvent) {
  if (event.button !== 0 || pan) return;
  const svg = event.currentTarget as SVGSVGElement;
  const width = svg.clientWidth || canvasSize.value.width;
  const nodeId = (event.target as Element).closest('[data-node]')?.getAttribute('data-node') ?? undefined;
  pan = { pointerId: event.pointerId, x: event.clientX, y: event.clientY, originX: center.value.x, originY: center.value.y,
    scale: center.value.width / width, nodeId, dragging: false };
  svg.setPointerCapture?.(event.pointerId);
}
function movePan(event: PointerEvent) {
  if (!pan || pan.pointerId !== event.pointerId) return;
  const dx = event.clientX - pan.x, dy = event.clientY - pan.y;
  if (!pan.dragging && Math.hypot(dx, dy) < dragThreshold) return;
  pan.dragging = true;
  actionOpen.value = false;
  hovered.value = '';
  center.value.x = pan.originX - dx * pan.scale;
  center.value.y = pan.originY - dy * pan.scale;
}
function finishPan(event: PointerEvent) {
  if (!pan || pan.pointerId !== event.pointerId) return;
  if (!pan.dragging && pan.nodeId && Math.hypot(event.clientX - pan.x, event.clientY - pan.y) < dragThreshold) {
    selectNode(pan.nodeId);
  } else if (!pan.dragging) {
    actionOpen.value = false;
  }
  stopPan();
}
function cancelPan(event: PointerEvent) {
  if (pan?.pointerId === event.pointerId) stopPan();
}
function stopPan() { pan = undefined; hovered.value = ''; }
let observer: ResizeObserver | undefined;
onMounted(() => {
  const update = () => {
    const rect = canvas.value?.getBoundingClientRect();
    if (!rect?.width || !rect.height) return;
    const width = canvas.value?.clientWidth || rect.width;
    const height = canvas.value?.clientHeight || rect.height;
    if (canvasSize.value.width !== width || canvasSize.value.height !== height) canvasSize.value = { width, height };
    if (!canvasInitialized) { canvasInitialized = true; selected.value = ''; fitTree(); }
  };
  update(); window.addEventListener('blur', stopPan);
  if (typeof ResizeObserver !== 'undefined') { observer = new ResizeObserver(update); if (canvas.value) observer.observe(canvas.value); }
});
onBeforeUnmount(() => { observer?.disconnect(); window.removeEventListener('blur', stopPan); stopPan(); });
</script>
<template>
  <div class="build-tree">
    <p v-if="overspent" class="warn" role="alert">{{ t('build.overspent') }}</p>
    <div class="build-tree-workspace">
      <div class="build-tree-area">
        <div class="build-tree-toolbar">
          <div class="build-tree-sections" role="group" :aria-label="t('build.treeSection')">
            <button type="button" :aria-pressed="!domain" @click="domain = ''; fitTree()">
              <span>{{ t('build.passives') }}</span><strong>{{ usage.passive }} / {{ budget }}</strong>
            </button>
            <button type="button" :disabled="!profile.ascendancyId" :aria-pressed="Boolean(domain)" @click="domain = ascendancyTreeId(profile.classId, profile.ascendancyId); fitTree()">
              <span>{{ t('build.ascendancy') }}</span><strong>{{ usage.ascendancy }} / {{ profile.ascendancyPoints }}</strong>
            </button>
          </div>
          <div class="build-map-navigation">
            <button type="button" :aria-label="t('build.zoomIn')" @click="zoom(.75)">+</button>
            <button type="button" :aria-label="t('build.zoomOut')" @click="zoom(1.33)">−</button>
            <button type="button" @click="resetView">{{ t('build.treeStart') }}</button>
            <button type="button" @click="fitTree">{{ t('build.fitTree') }}</button>
          </div>
          <button v-if="profile.nodes.length" ref="resetButton" type="button" class="build-tree-reset" :aria-expanded="resetOpen" @click="resetOpen = !resetOpen">{{ t('build.resetTree') }}</button>
          <div v-if="resetOpen && profile.nodes.length" class="build-tree-reset-confirm" @keydown.esc.stop="cancelReset">
            <span>{{ t('build.resetQuestion') }}</span>
            <button type="button" data-confirm-tree-reset @click="confirmReset">{{ t('build.confirmResetTree') }}</button>
            <button type="button" @click="cancelReset">{{ t('capture.cancel') }}</button>
          </div>
          <div class="build-tree-finder">
            <input class="build-tree-search" v-model="search" type="search" :placeholder="t('build.findNode')" :aria-label="t('build.findNode')" />
            <label class="check"><input v-model="showNames" data-build-names type="checkbox" />{{ t('build.showNames') }}</label>
          </div>
          <div v-if="matches.length" class="build-node-matches"><button v-for="node in matches" :key="node.id" type="button" @click="focusNode(node.id)">{{ nodeName(node.id, node) }}</button></div>
        </div>
        <div class="build-tree-map">
        <svg ref="canvas" :viewBox="viewBox" class="build-tree-canvas" role="img" :aria-label="t('build.tree')" @wheel.prevent="zoom($event.deltaY > 0 ? 1.15 : .87)" @pointerdown="startPan" @pointermove="movePan" @pointerup="finishPan" @pointercancel="cancelPan" @lostpointercapture="cancelPan" @pointerleave="hovered = ''">
          <defs><pattern :id="backgroundId" patternUnits="userSpaceOnUse" width="256" height="256"><image :href="treeBackground" width="256" height="256" /></pattern></defs>
          <rect :x="center.x - center.width / 2" :y="center.y - worldHeight / 2" :width="center.width" :height="worldHeight" :fill="`url(#${backgroundId})`" />
          <g v-if="portrait" :data-portrait-x="portraitCenter.x" :data-portrait-y="portraitCenter.y" :data-build-portrait="character.name + ':' + (profile.ascendancyId || 'base')"><BuildTreeSprite :sprite="portrait" :x="portraitCenter.x" :y="portraitCenter.y" /><BuildTreeSprite data-tree-circle-base v-if="treeCircleBase" :sprite="treeCircleBase" :x="portraitCenter.x" :y="portraitCenter.y" /><g data-tree-circle-active :transform="`rotate(${portraitRotation} ${portraitCenter.x} ${portraitCenter.y})`"><BuildTreeSprite v-if="treeCircle" :sprite="treeCircle" :x="portraitCenter.x" :y="portraitCenter.y" /></g></g>
          <BuildTreeSprite v-for="node in nodeArt.filter(entry => entry.mastery)" :key="'mastery-' + node.id" :sprite="node.mastery!" :x="node.x" :y="node.y" />
          <g v-for="edge in edges" :key="edge.key" pointer-events="none">
            <path v-if="overview || edge.geometry.includes(' A ') || (edge.active && weaponEdge(edge.from.id, edge.to.id))" :d="edge.geometry" :data-weapon-set="edge.active ? weaponEdge(edge.from.id, edge.to.id) : undefined" :stroke="edge.active ? treeLineColors.allocated : treeLineColors.unallocated" :stroke-width="overview ? (edge.active ? 28 : 12) : (edge.active ? 10 : 5)" fill="none" />
            <g v-else :transform="`translate(${edge.from.x},${edge.from.y}) rotate(${edge.angle})`"><BuildTreeSprite :sprite="treeConnector(edge.active ? 'allocated' : 'unallocated')" :x="edge.length / 2" :width="edge.length" /></g>
          </g>
          <path v-for="edge in edges.filter(edge => routeEdges.has(edgeKey(edge.from.id, edge.to.id)))" :key="'route-' + edge.key" :data-route-edge="edgeKey(edge.from.id, edge.to.id)" :d="edge.geometry" class="build-route-edge" fill="none" pointer-events="none" />
          <g v-for="node in nodeArt" :key="node.id" :data-node="node.id" :data-node-state="node.state" :data-route-node="routeNodes.has(node.id) || undefined" :transform="`translate(${node.x},${node.y})`" class="build-tree-node" @pointerenter="showHover(node.id, $event)" @pointerleave="hovered === node.id && (hovered = '')" @click="$event.detail === 0 && selectNode(node.id)">
            <circle class="build-node-hit" :r="node.frameSprite ? Math.max(node.frameSprite.rect.w, node.frameSprite.rect.h) / node.frameSprite.scale / 2 + 5 : 56" :class="{ inspected: selected === node.id }" />
            <circle v-if="overview" :r="node.isKeystone || node.isNotable ? 64 : 42" :fill="node.state === 'allocated' ? treeLineColors.allocated : treeLineColors.unallocated" pointer-events="none" />
            <BuildTreeSprite v-if="node.iconSprite" :sprite="node.iconSprite" />
            <BuildTreeSprite v-if="node.frameSprite" :sprite="node.frameSprite" />
            <circle v-if="!overview && !node.frameSprite && !node.iconSprite && !node.mastery" r="17"
              :fill="node.state === 'allocated' ? treeLineColors.allocated : treeLineColors.unallocated" pointer-events="none" />
            <circle v-if="weaponSets.has(node.id)" :data-weapon-set="weaponSets.get(node.id)" class="build-weapon-node" :r="node.isNotable || node.isKeystone ? 85 : 55" />
            <circle v-if="routeNodes.has(node.id)" class="build-route-node" :r="node.frameSprite ? Math.max(node.frameSprite.rect.w, node.frameSprite.rect.h) / node.frameSprite.scale / 2 + 9 : 60" />
            <circle v-if="actionOpen && node.id === nextAttribute && node.id !== selected" class="build-route-node build-attribute-target"
              :r="node.frameSprite ? Math.max(node.frameSprite.rect.w, node.frameSprite.rect.h) / node.frameSprite.scale / 2 + 18 : 69" />
          </g>
          <text v-for="label in labels" :key="label.id" class="build-node-label" :x="label.x + label.width / 2" :y="label.y + label.height / 2" :font-size="labelFont" text-anchor="middle">{{ label.text }}</text>
        </svg>
        <div v-if="hoverNode && !actionOpen" class="build-node-hover" :style="hoverPosition">
          <strong>{{ nodeName(hovered, hoverNode) }}</strong>
          <p v-for="line in hoverNode.stats ?? []" :key="line">{{ plainTreeText(line) }}</p>
          <p v-if="nodeFlavour(hovered)" class="build-node-flavour">{{ nodeFlavour(hovered)?.join('\n') }}</p>
        </div>
        <div v-if="actionOpen && detail && actionPosition" class="build-node-hover build-node-actions" :style="actionPosition"
          role="group" :aria-label="nodeName(selected, detail)" @keydown.esc.stop="actionOpen = false">
          <strong>{{ nodeName(selected, detail) }}</strong>
          <p v-for="line in detail.stats ?? []" :key="line">{{ plainTreeText(line) }}</p>
          <p v-if="nodeFlavour(selected)" class="build-node-flavour">{{ nodeFlavour(selected)?.join('\n') }}</p>
          <div v-if="allocated && branchOptions.length" class="build-popup-branch">
            <p>{{ t('build.chooseWarband') }}</p>
            <div class="build-node-action-buttons" @pointerleave="previewEffect = undefined">
              <button v-for="option in branchOptions" :key="option.effect" type="button" :data-branch-effect="option.effect"
                :aria-pressed="profile.variants?.[selected] === option.effect" @pointerenter="previewEffect = option.effect"
                @focus="previewEffect = option.effect" @blur="previewEffect = undefined" @click="chooseBranch(option.effect)">
                {{ plainTreeText(option.text!.name) }}
              </button>
            </div>
            <ul v-if="previewBranch" class="build-branch-preview" :aria-label="t('build.warbandPassives')">
              <li v-for="id in previewBranch.members" :key="id">{{ nodeName(id, displayNode(id)!) }}</li>
            </ul>
          </div>
          <label v-else-if="allocated && variantOptions.length" class="build-popup-variant">
            {{ t('build.nodeVariant') }}
            <select :value="profile.variants?.[selected] ?? ''" @change="selectVariant">
              <option value="">{{ t('build.chooseVariant') }}</option>
              <option v-for="entry in variantOptions" :key="entry.effect" :value="entry.effect">{{ plainTreeText(entry.text!.name) }}</option>
            </select>
          </label>
          <div v-if="canAllocateToSet" class="build-node-action-buttons" role="group" :aria-label="t('build.weaponSet.route')">
            <button type="button" :aria-pressed="!targetSet" @click="routeSet = 0">{{ t('build.weaponSet.0') }}</button>
            <button v-for="set in availableSets" :key="set" type="button" :data-route-set="set" :aria-pressed="targetSet === set"
              @click="routeSet = set">{{ t('build.weaponSet.' + set) }}</button>
          </div>
          <p v-if="!allocated && path">{{ t('build.routeCost', { passive: routeUsage.passive, ascendancy: routeUsage.ascendancy }) }}</p>
          <p v-if="!allocated && !path">{{ t('build.routeUnavailable') }}</p>
          <p v-else-if="!allocated && routeShortage" class="warn">{{ t('build.routeShortage', { count: routeShortage }) }}</p>
          <template v-if="nextAttribute">
            <p>{{ t('build.chooseNodeAttribute') }}</p>
            <div class="build-node-action-buttons">
              <button v-for="attribute in attributeOptions" :key="attribute" type="button" :data-node-attribute="attribute"
                :aria-pressed="allocated ? profile.attributes[selected] === attribute : undefined"
                :disabled="!allocated && routeShortage > 0" @click="chooseAttribute(attribute)">{{ t('build.stat.' + attribute) }}</button>
            </div>
          </template>
          <div v-if="allocated || (path && !routeShortage && !nextAttribute)" class="build-node-action-buttons">
            <button type="button" data-confirm-node @click="confirmAction">{{ allocated ? t('build.refund') : t('build.allocate', { count: pathCost }) }}</button>
          </div>
        </div>
      </div>
      </div>
      <aside class="build-tree-inspector">
        <section class="tree-point-panel" :aria-label="t('build.pointBudget')">
          <div class="tree-point-total">
            <span>{{ t('build.pointsLeft') }}</span>
            <strong :class="{ warn: usage.passive > budget }">{{ budget - usage.passive }}</strong>
          </div>
          <div class="tree-set-rows" role="group" :aria-label="t('build.weaponSet.label')">
            <button v-for="row in setRows" :key="row.set" type="button" class="tree-set-row" :data-weapon-set="row.set"
              :aria-label="t('build.weaponSet.' + row.set) + ' · ' + t('build.weaponSet.pointUsage', { used: row.used, quota: row.quota, spendable: row.spendable })"
              :title="t('build.weaponSet.pointUsage', { used: row.used, quota: row.quota, spendable: row.spendable })" :aria-pressed="activeAssignment === row.set"
              :disabled="!assignable || !masterySetAvailable(profile, selected, row.set)" @click="emit('weaponSet', selected, row.set)">
              <span class="tree-set-mark" aria-hidden="true">{{ ['Ⅰ', 'Ⅱ', 'Ⅲ'][row.set - 1] }}</span>
              <span>{{ t('build.weaponSet.name') }}</span>
              <strong :class="{ warn: row.overspent }">
                {{ row.remaining }} <span>({{ row.quota }})</span>
              </strong>
            </button>
            <button type="button" class="tree-set-common" data-weapon-set="0" :aria-pressed="activeAssignment === 0"
              :disabled="!assignable" @click="emit('weaponSet', selected, 0)">{{ t('build.weaponSet.0') }}</button>
          </div>
          <small class="tree-set-hint muted">{{ assignable && detail ? nodeName(selected, detail) : t('build.weaponSet.pickAllocated') }}</small>
          <div class="tree-point-total">
            <span>{{ t('build.ascendancyPointsLeft') }}</span>
            <strong :class="{ warn: usage.ascendancy > profile.ascendancyPoints }">{{ profile.ascendancyPoints - usage.ascendancy }}</strong>
          </div>
        </section>
    <details class="build-budget-panel"><summary>{{ t('build.pointBudget') }}</summary><div class="build-tree-budget" role="group" :aria-label="t('build.pointBudget')">
      <label>{{ t('build.level') }}<input :value="profile.level" data-build-budget="level" type="number" min="1" max="100" @input="emit('budget', 'level', Number(($event.target as HTMLInputElement).value))" /></label>
      <label>{{ t('build.questPoints') }}<input :value="profile.questPoints" data-build-budget="questPoints" type="number" min="0" max="40" @input="emit('budget', 'questPoints', Number(($event.target as HTMLInputElement).value))" /></label>
      <label>{{ t('build.weaponSet.questBudget') }}
        <input :value="profile.weaponSetQuestPoints" :placeholder="String(Math.min(campaignWeaponPointCap, profile.questPoints))"
          data-build-budget="weaponSetQuestPoints" type="number" min="0" :max="rewardWeaponPointCap" @change="changeWeaponBudget" />
      </label>
      <label>{{ t('build.passiveBudget') }}<input :value="budget" data-build-budget="passivePoints" type="number" min="0" max="200" @input="emit('budget', 'passivePoints', Number(($event.target as HTMLInputElement).value))" /></label>
      <label>{{ t('build.ascendancyBudget') }}<input :value="profile.ascendancyPoints" data-build-budget="ascendancyPoints" type="number" min="0" max="8" @input="emit('budget', 'ascendancyPoints', Number(($event.target as HTMLInputElement).value))" /></label>
      <button type="button" data-derive-budget @click="recalculateBudget">{{ t('build.deriveBudget') }}</button>
      <output class="build-budget-result" aria-live="polite">
        <strong>{{ t(profile.passivePoints !== undefined ? 'build.pointsManual' : budgetConfirmed ? 'build.budgetCalculated' : 'build.pointsDerived') }}</strong>
        <span>{{ budgetFormula }}</span>
        <span>{{ t('build.budgetSpent', { used: usage.passive, total: budget }) }}</span>
      </output>
      <span class="muted">{{ t('build.budgetQuestHint') }}</span>
      <span class="muted">{{ t('build.weaponSet.budgetHint') }}</span>
    </div></details>
        <BuildCharacterSummary class="build-tree-summary" :profile="{ ...profile, weaponSets: Object.fromEntries(weaponSets) }" :weapon-set="activeWeaponSet" :result="calculation" :dps="dps" :skill-id="skillId" :language="language" :t="t" @skill="emit('skill', $event)" @calculations="emit('openCalculations')">
    <div class="build-tree-identity">
      <label>{{ t('build.class') }}<select :value="profile.classId" :title="t('build.classChangeHint')" @change="emit('changeClass', ($event.target as HTMLSelectElement).value)"><option v-for="entry in buildTree.classes" :key="entry.id" :value="entry.id">{{ t('build.class.' + entry.name) }}</option></select></label>
      <label>{{ t('build.ascendancy') }}<select :value="profile.ascendancyId" :title="t('build.classChangeHint')" @change="emit('changeAscendancy', ($event.target as HTMLSelectElement).value)"><option value="">{{ t('build.none') }}</option><option v-for="entry in character.ascendancies" :key="entry.id" :value="entry.id">{{ t('build.ascendancy.' + entry.id) }}</option></select></label>
    </div>
        </BuildCharacterSummary>
        <section v-if="detail" class="build-node-detail">
        <span class="build-node-kind">{{ t(nodeType(detail)) }}</span>
        <h3>{{ nodeName(selected, detail) }}</h3>
        <p v-if="weaponSets.has(selected)" class="build-weapon-label" :data-weapon-set="weaponSets.get(selected)">{{ t('build.weaponSet.' + weaponSets.get(selected)) }}</p>
        <p v-for="line in detail.stats ?? []" :key="line">{{ plainTreeText(line) }}</p>
        <p v-if="!(detail.stats ?? []).length && roots.includes(selected)" class="muted">{{ t('build.startNode') }}</p>
        <BuildJewelSocket v-if="isBuildJewelSocket(selected)" :key="selected" :item="profile.jewels?.[selected]"
          :allocated="profile.nodes.includes(selected)" :items="jewelItems" :language="language" :t="t"
          @apply="emit('jewel', selected, $event)" @remove="emit('jewel', selected, null)" @capture="emit('captureJewel', selected)" />
        <label v-if="detail.isGenericAttribute && profile.nodes.includes(selected)">{{ t('build.attribute') }}<select :value="profile.attributes[selected]" @change="emit('attribute', selected, ($event.target as HTMLSelectElement).value as 'str' | 'dex' | 'int')"><option v-for="attribute in ['str', 'dex', 'int']" :key="attribute" :value="attribute">{{ t('build.stat.' + attribute) }}</option></select></label>
        <div v-if="!profile.nodes.includes(selected) && !roots.includes(selected)" data-route-summary role="status">
          <template v-if="path">
            <p>{{ t('build.routeCost', { passive: routeUsage.passive, ascendancy: routeUsage.ascendancy }) }}</p>
            <p :class="{ warn: routeShortage > 0 }">{{ t(routeShortage > 0 ? 'build.routeShortage' : 'build.routeEnough', { count: routeShortage }) }}</p>
          </template>
          <p v-else>{{ t('build.routeUnavailable') }}</p>
        </div>
          <label v-if="variantOptions.length" class="build-variant-control">{{ t('build.nodeVariant') }}
          <select :value="profile.variants?.[selected] ?? ''" :disabled="!profile.nodes.includes(selected)" @change="selectVariant">
            <option value="">{{ t('build.chooseVariant') }}</option><option v-for="entry in variantOptions" :key="entry.effect" :value="entry.effect">{{ plainTreeText(entry.text!.name) }}</option>
          </select>
          <small class="muted">{{ t(profile.nodes.includes(selected) ? 'build.variantHint' : 'build.allocateVariantFirst') }}</small>
        </label>
        <button v-if="!roots.includes(selected)" type="button" @click="focusNode(selected)">{{ t('build.showNodeOnMap') }}</button>
        </section>
      </aside>
    </div>
    <details v-if="profile.nodes.length" class="settings-group build-allocated-list">
      <summary>{{ t('build.allocatedNodes') }} · {{ profile.nodes.length }}</summary>
      <div class="build-allocated-body">
        <div v-if="attributeGroups.length" class="build-attribute-groups">
          <div v-for="{ stat, nodes: ids } in attributeGroups" :key="stat" class="build-attribute-group" :data-attribute="stat">
            <strong>{{ t('build.stat.' + stat) }} <span>+{{ ids.length * 5 }}</span></strong>
            <div class="build-attribute-nodes">
              <button v-for="(id, index) in ids" :key="id" type="button" :data-allocated-node="id"
                :aria-label="t('build.allocatedAttributeNode', { stat: t('build.stat.' + stat), index: index + 1 })"
                :aria-pressed="selected === id" @click="revealAllocatedNode(id)">{{ index + 1 }}</button>
            </div>
          </div>
        </div>
        <ul v-if="otherAllocations.length" class="build-allocated-nodes">
          <li v-for="{ id, name } in otherAllocations" :key="id">
            <button type="button" :data-allocated-node="id" :aria-pressed="selected === id" @click="revealAllocatedNode(id)">{{ name }}</button>
          </li>
        </ul>
      </div>
    </details>
  </div>
</template>
<style scoped>
.build-tree { display: grid; gap: 10px; min-width: 0; }
.build-tree-toolbar { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; padding: 8px; background: var(--control-surface); border: 1px solid var(--control-border); border-radius: 6px 6px 0 0; }
.build-tree-sections, .build-map-navigation, .build-tree-finder { display: flex; flex-wrap: wrap; align-items: center; gap: 5px; }
.build-tree-sections button { min-width: 90px; padding: 5px 9px; display: grid; gap: 3px; text-align: left; }
.build-tree-sections button[aria-pressed="true"] { border-color: var(--control-gold); background: var(--control-selected); }
.build-tree-sections span { font-size: 11px; }
.build-tree-sections strong { font-size: 15px; color: var(--control-gold); }
.build-tree-finder { flex: 1 1 100%; gap: 10px; }
.build-tree [data-weapon-set="1"] { --weapon-color: #fa8d9f; }
.build-tree [data-weapon-set="2"] { --weapon-color: #77dcac; }
.build-weapon-label { color: var(--weapon-color); font-size: 11px; }
path[data-weapon-set], .build-weapon-node { stroke: var(--weapon-color); }
.build-weapon-node { fill: none; vector-effect: non-scaling-stroke; stroke-width: 1.5; pointer-events: none; }
.build-tree-search { width: min(320px, 100%); min-height: 28px; }
.build-map-navigation button { min-height: 28px; }
.build-tree-toolbar > .build-node-matches { width: 100%; }
.build-tree-inspector { display: flex; flex-direction: column; gap: 10px; min-width: 0; max-height: max(440px, calc(100dvh - 230px)); overflow: auto; }
.tree-point-panel { display: grid; min-width: 0; align-self: start; width: 100%; gap: 4px; padding: 5px; background: var(--control-surface); border: 1px solid var(--control-border); border-radius: 5px; }
.tree-point-total { display: flex; align-items: baseline; justify-content: space-between; gap: 6px; padding: 5px 7px; color: var(--control-gold); background: var(--control-selected); font-variant-numeric: tabular-nums; }
.tree-set-rows { display: grid; grid-template-columns: minmax(0, 1fr); gap: 3px; }
.tree-set-row { display: grid; grid-template-columns: 19px minmax(0, 1fr) max-content; align-items: center; gap: 5px; min-width: 0; padding: 3px 6px; text-align: left; }
.tree-set-mark { color: var(--weapon-color); text-align: center; border-right: 1px solid var(--control-border); }
.tree-set-row strong { text-align: right; font-variant-numeric: tabular-nums; }
.tree-set-row strong span { color: var(--muted); font-weight: 400; }
.tree-set-row:disabled, .tree-set-common:disabled { opacity: 1; cursor: default; color: var(--muted); }
.tree-set-rows button[aria-pressed="true"] { border-color: var(--weapon-color, var(--control-gold)); }
.tree-set-common { padding: 3px 6px; }
.tree-set-hint { overflow-wrap: anywhere; padding: 1px 5px; }
@media (min-width: 801px) {
  .build-tree-inspector { align-self: stretch; contain: size; max-height: none; scrollbar-gutter: stable; }
}
.build-budget-panel { border: 1px solid var(--control-border); border-radius: 4px; background: var(--control-surface); padding: 6px 8px; }
.build-budget-panel summary { cursor: pointer; font-size: 12px; color: var(--control-text); }
.build-tree-reset { margin-inline-start: auto; }
.build-tree-reset-confirm { flex-basis: 100%; display: flex; flex-wrap: wrap; align-items: center; gap: 6px; color: var(--control-gold); font-size: 12px; }
.build-allocated-list { min-width: 0; }
.build-allocated-body { display: grid; gap: 8px; padding: 8px; }
.build-attribute-groups, .build-allocated-nodes { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 170px), 1fr)); gap: 6px; }
.build-attribute-group { min-width: 0; padding: 6px 8px; border: 1px solid var(--control-border); border-radius: 4px; background: var(--control-surface); }
.build-attribute-group strong { display: flex; justify-content: space-between; gap: 6px; font-size: 12px; }
.build-attribute-group strong span { color: var(--control-gold); font-variant-numeric: tabular-nums; }
.build-attribute-nodes { display: flex; flex-wrap: wrap; gap: 4px; margin-top: 5px; }
.build-attribute-nodes button { min-width: 25px; padding: 3px 5px; font-variant-numeric: tabular-nums; }
.build-allocated-nodes { margin: 0; padding: 0; list-style: none; }
.build-allocated-nodes li { display: flex; min-width: 0; }
.build-allocated-nodes button { flex: 1; text-align: start; white-space: normal; overflow-wrap: anywhere; }
.build-allocated-list button[aria-pressed="true"] { border-color: var(--control-gold); background: var(--control-selected); }
.build-tree-identity { display: grid; grid-template-columns: minmax(0, 1fr); gap: 10px; }
.build-tree-identity select { width: 100%; }
.build-tree-budget { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); align-items: end; gap: 10px; padding-top: 12px; }
.build-tree-budget label { flex: 1 1 130px; min-width: 0; }
.build-tree-budget input { width: 100%; }
.build-tree-budget > :is(span, button, output) { grid-column: 1 / -1; font-size: 11px; }
.build-budget-result { display: grid; gap: 3px; padding: 6px 8px; border-left: 2px solid var(--control-gold); background: var(--control-surface); font-variant-numeric: tabular-nums; }
.build-budget-result strong { color: var(--control-gold); }
.build-tree-workspace { display: grid; grid-template-columns: 252px minmax(0, 1fr); grid-template-areas: "inspector map"; gap: 12px; align-items: start; }
.build-tree-inspector { grid-area: inspector; }
.build-tree-area { grid-area: map; min-width: 0; }
.build-tree-map { position: relative; min-width: 0; overflow: hidden; }
.build-tree-canvas { display: block; width: 100%; height: max(440px, calc(100dvh - 300px)); background: var(--control-surface); border: 1px solid var(--control-border); border-radius: 0 0 6px 6px; touch-action: none; cursor: grab; }
.build-tree-node { cursor: pointer; }
.build-node-hit { fill: transparent; stroke: transparent; stroke-width: 2; vector-effect: non-scaling-stroke; pointer-events: fill; }
.build-node-hit.inspected { stroke: var(--control-gold); }
.build-route-edge { stroke: var(--control-gold); stroke-width: 4; vector-effect: non-scaling-stroke; }
.build-route-node { fill: none; stroke: var(--control-gold); stroke-width: 3; vector-effect: non-scaling-stroke; pointer-events: none; }
.build-attribute-target { stroke-width: 2; stroke-dasharray: 3 2; }
.build-node-label { fill: var(--text); stroke: var(--panel); stroke-width: 3; paint-order: stroke; pointer-events: none; }
.build-node-matches { display: flex; flex-wrap: wrap; gap: 4px; max-height: 160px; overflow: auto; }
.build-node-detail { flex-shrink: 0; padding: 16px; border: 1px solid var(--control-border); border-top: 2px solid var(--control-gold); border-radius: 6px; background: var(--control-surface); overflow-wrap: anywhere; }
.build-node-detail h3 { margin: 6px 0 12px; font-size: 16px; }
.build-node-detail p { color: var(--text); margin: 6px 0; white-space: pre-line; font-size: 12px; line-height: 1.5; }
.build-node-detail button { margin-top: 12px; width: 100%; }
.build-variant-control { margin-top:12px; }
.build-variant-control small { font-size:11px; line-height:1.5; }
.build-node-kind { font-size: 11px; }
.build-node-hover { position: absolute; top: 12px; left: 12px; max-width: min(320px, calc(100% - 24px)); max-height: calc(100% - 24px); overflow: hidden; padding: 10px; background: var(--panel); border: 1px solid var(--control-border); font-size: 12px; pointer-events: none; }
.build-node-hover p { margin: 5px 0 0; line-height: 1.4; white-space: pre-line; }
.build-node-hover.build-node-actions { pointer-events: auto; overflow: auto; z-index: 1; }
.build-node-action-buttons { display: flex; flex-wrap: wrap; gap: 4px; margin-top: 8px; }
.build-node-action-buttons button { flex: 1 1 auto; padding: 3px 6px; font-size: 11px; }
.build-popup-variant { display: grid; gap: 4px; margin-top: 8px; }
.build-popup-variant select { width: 100%; }
.build-branch-preview { margin: 6px 0 0; padding-inline-start: 16px; }
.build-branch-preview li { padding-block: 1px; }
.build-node-hover .build-node-flavour { margin-top: 9px; color: var(--control-gold); font-style: italic; }
@media (max-width: 800px) { .build-tree-workspace { grid-template-columns: minmax(0, 1fr); grid-template-areas: "map" "inspector"; } .build-tree-inspector { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); max-height: none; } .build-tree-canvas { height: clamp(320px, 55dvh, 550px); } }
@media (max-width: 540px) { .build-tree-inspector { grid-template-columns: minmax(0, 1fr); } }
</style>
