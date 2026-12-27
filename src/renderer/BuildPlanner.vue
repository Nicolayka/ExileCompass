<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue';
import BuildModifiers from './BuildModifiers.vue';
import BuildTreeView from './BuildTreeView.vue';
import BuildCharacterSummary from './BuildCharacterSummary.vue';
import BuildGearGrid from './BuildGearGrid.vue';
import BuildGearComparison from './BuildGearComparison.vue';
import BuildItemCatalog from './BuildItemCatalog.vue';
import BuildGearOptimizer from './BuildGearOptimizer.vue';
import BuildWelcome from './BuildWelcome.vue';
import BuildTransfer from './BuildTransfer.vue';
import BuildCalculations from './BuildCalculations.vue';
import BuildGemRequirements from './BuildGemRequirements.vue';
import BuildSkillCatalog from './BuildSkillCatalog.vue';
import BuildSupportCatalog from './BuildSupportCatalog.vue';
import BuildAttackSettings from './BuildAttackSettings.vue';
import { useCompanion } from './use-companion';
import { useItemCapture } from './use-item-capture';
import { activeBuildGear, buildGearForSet, withBuildGearForSet, newBuildProfile, buildPassiveBudget, buildWeaponPointBudget, buildProfileDisconnectedWeaponSetNodes, validBuildProfile, validBuildEquipment, compatibleBuildEquipmentSlots, buildGearSlots, buildDamageTypes, buildStats, penetrationStats, type BuildProfile, type BuildGearSlot, type BuildStat } from '../core/features/build-profile';
import { buildNodePath, buildNodeConstraintsMet, buildNodeVisible, buildPointUsage, buildRoots, buildTree, connectedBuildNodes, disconnectedWeaponSetNodes, type BuildAttribute } from '../core/features/build-tree';
import { ascendancySkillGrants } from '../core/features/build-tree-localization';
import { calculateBuild } from '../core/features/build-engine';
import { buildSkillName, fireballLevels, fireballSkill } from '../core/features/build-skills';
import { buildGem, buildGemLevel, buildGemManaCost, buildGemRequirements, buildGemWeapons, catalogBuildSkill, effectiveBuildGemLevel, tsoathaNodeId, type BuildGem } from '../core/features/build-gems';
import { validItemText } from '../core/features/companion';
import { parseItemString } from '../core/features/price-check/item-parser';
import { sourceItemView } from '../core/features/price-check/source-item-view';
import { copiedItemTooltip } from '../core/features/offers/item-preview';
import { matchItemStats } from '../core/features/market-api/stat-catalog';
import ItemTooltip from './ItemTooltip.vue';
import { canAssignWeaponSet, connectedWeaponSets, importedWeaponSets, masterySetAvailable, weaponSetAllocationPath, weaponSetCount, type WeaponSetId } from './build-pob-weapon-sets';
import { isBuildJewelSocket, parseBuildJewel } from '../core/features/build-jewels';
import { provideBuildDefenceScenario } from './build-defence-scenario';
import { canPreviewItemQuality, itemCatalystOptions, itemQuality, itemQualityLimit, previewItemQuality } from '../core/features/build-item-quality';
import { buildGemQualityLabels } from './build-gem-quality-labels';
import { buildSupportGem, uniqueBuildSupport } from '../core/features/build-support-gems';
import { planBuildTreeMigration, retiredBuildTreeNodes, type RetiredBuildTreeNode } from '../core/features/build-tree-migration';
import { localizedBuildNode } from '../core/features/build-tree-localization';
import { buildGemUnlockLabel } from './build-gem-unlock-label';
const props = defineProps<{ t: (key: string, vars?: Record<string, string | number>) => string; language: 'ru' | 'en' }>();
const { state, loaded, error, busy, save } = useCompanion();
const { busy: reading, remaining, notice, read, cancel } = useItemCapture();
const showImport = ref(false);
const renameName = ref<string | null>(null);
const renameInput = ref<HTMLInputElement>();
const selectedSkill = ref('');
const migrationReceipt = ref<{ restored: number; refunded: number }>();
const skillGoal = ref('');
const weaponSet = ref<WeaponSetId>(1);
const draft = ref<BuildProfile | null>(null), baseline = ref(''), selectedId = ref('');
const treeMigration = computed(() => draft.value
  ? planBuildTreeMigration(draft.value, Object.fromEntries(importedWeaponSets(draft.value))) : undefined);
function migrateTree() {
  const migration = treeMigration.value;
  if (!migration) return;
  draft.value = migration.profile;
  migrationReceipt.value = { restored: migration.profile.nodes.length, refunded: migration.refunded.length };
}
function refundedNodeName(id: string) {
  const retired = retiredBuildTreeNodes[id as RetiredBuildTreeNode];
  if (retired) return props.t('build.treeMigration.' + retired);
  const profile = draft.value!;
  return localizedBuildNode(id, profile.classId, profile.ascendancyId, props.language)?.name || id;
}
const tab = ref('profile'), slot = ref<BuildGearSlot>('helmet'), rawItem = ref(''), localError = ref(''), saved = ref(false), deleting = ref(false);
const capturedSlot = ref<BuildGearSlot | null>(null);
const targetQuality = ref<number>();
const qualityCatalyst = ref('');
const qualityCatalysts = computed(() => itemCatalystOptions(rawItem.value, props.language));
const itemWithQuality = computed(() => previewItemQuality(rawItem.value, targetQuality.value ?? itemQuality(rawItem.value), qualityCatalyst.value || undefined));
const resetDefenceScenario = provideBuildDefenceScenario();
watch(() => draft.value?.id, () => { weaponSet.value = 1; clearItemPreview(); renameName.value = null; resetDefenceScenario(); });
watch(() => draft.value && weaponSetCount(draft.value), count => {
  if (count && weaponSet.value > count) weaponSet.value = 1;
});
watch(weaponSet, clearItemPreview, { flush: 'sync' });
watch(rawItem, text => {
  targetQuality.value = undefined;
  qualityCatalyst.value = '';
  if (!text.trim()) capturedSlot.value = null;
}, { flush: 'sync' });
let active = true;
onBeforeUnmount(() => { active = false; });
const profiles = computed(() => state.value.builds ?? []);
const catalogueItems = computed(() => [
  ...Object.values(draft.value?.gear ?? {}), ...Object.values(state.value.gear),
  ...Object.values(draft.value?.weaponLoadouts ?? {}).flatMap(pair => Object.values(pair)),
  ...(state.value.buildItems ?? []).map(item => item.text),
  ...state.value.history.map(item => item.text),
]);
const rawItemSaved = computed(() => state.value.buildItems?.some(item => item.text === rawItem.value));
const jewelItems = computed(() => [
  ...catalogueItems.value, ...Object.values(draft.value?.jewels ?? {}),
  ...profiles.value.flatMap(profile => Object.values(profile.jewels ?? {})),
]);
const dirty = computed(() => Boolean(draft.value && (draft.value.revision === 0 || JSON.stringify(draft.value) !== baseline.value)));
const visibleSkill = computed(() => draft.value?.skills.find(skill => skill.id === selectedSkill.value) ?? draft.value?.skills[0]);
const stale = computed(() => draft.value && profiles.value.some(profile => profile.id === draft.value!.id && profile.revision !== draft.value!.revision));
const passiveSets = computed(() => draft.value ? importedWeaponSets(draft.value) : new Map<string, WeaponSetId>());
const calculationProfile = computed(() => draft.value ? { ...draft.value, weaponSets: Object.fromEntries(passiveSets.value) } : null);
const invalid = computed(() => calculationProfile.value !== null && !validBuildProfile(calculationProfile.value));
const disconnected = computed(() => calculationProfile.value ? buildProfileDisconnectedWeaponSetNodes(calculationProfile.value) : []);
const calculation = computed(() => {
  if (!calculationProfile.value) return { result: null, error: '' };
  try { return { result: calculateBuild(calculationProfile.value, weaponSet.value), error: '' }; }
  catch (cause) { return { result: null, error: cause instanceof Error ? cause.message : 'build.invalidProfile' }; }
});
const compatibleSlots = computed(() => {
  const giantsBlood = '32349';
  const set = passiveSets.value.get(giantsBlood);
  const canOneHand = draft.value?.treeVersion === buildTree.version && draft.value.nodes.includes(giantsBlood) &&
    (set === undefined || set === weaponSet.value);
  const slots = compatibleBuildEquipmentSlots(rawItem.value, canOneHand);
  return capturedSlot.value ? slots.filter(target => target === capturedSlot.value) : slots;
});
const skillResults = computed(() => new Map(calculation.value.result?.skills.map(skill => [skill.id, skill])));
const activeSkillCalculation = computed(() => visibleSkill.value ? skillResults.value.get(visibleSkill.value.id) : undefined);
const selectedGem = computed(() => buildGem(visibleSkill.value?.gemId));
const selectedEffectiveLevel = computed(() => selectedGem.value && visibleSkill.value && calculationProfile.value
  ? effectiveBuildGemLevel(selectedGem.value, visibleSkill.value.level, calculationProfile.value, weaponSet.value) : undefined);
const selectedMana = computed(() => selectedGem.value && selectedEffectiveLevel.value
  ? buildGemManaCost(selectedGem.value, selectedEffectiveLevel.value) : undefined);
const selectedHit = computed(() => selectedGem.value?.damage?.levels[(selectedEffectiveLevel.value ?? 0) - selectedGem.value.tier]);
const blockedSupportGems = computed(() => new Set((draft.value?.skills ?? [])
  .filter(skill => skill.id !== visibleSkill.value?.id).flatMap(skill => skill.supportGemIds ?? []).filter(id => {
    const support = buildSupportGem(id);
    return support && uniqueBuildSupport(support);
  })));
/** Камни поддержки редактируются тем же редактором эффектов: имя камня — это источник модификатора. */
const skillSupports = computed({
  get: () => (visibleSkill.value?.supports ?? []).map(support => ({ stat: support.stat, kind: support.kind, value: support.value, source: support.name })),
  set: (modifiers: { stat: string; kind: string; value: number; source: string }[]) => {
    const skill = visibleSkill.value;
    if (!skill) return;
    skill.supports = modifiers.map((modifier, index) => ({
      id: `support-${index + 1}`, name: modifier.source, stat: modifier.stat as BuildStat,
      kind: modifier.kind as 'flat' | 'increased' | 'more', value: modifier.value,
    }));
  },
});
const enemyResistances = computed(() => draft.value?.config?.enemyResistances ?? {});
const conditions = computed(() => draft.value?.config?.conditions ?? []);
function addCondition(): void {
  if (!draft.value) return;
  const config = draft.value.config ?? {};
  const list = config.conditions ?? [];
  if (list.length >= 24) return;
  draft.value.config = {
    ...config,
    conditions: [...list, {
      id: `condition-${Date.now().toString(36)}-${list.length + 1}`,
      name: props.t('build.conditionName'), enabled: true, stat: 'castSpeed', kind: 'increased', value: 0,
    }],
  };
}
function removeCondition(index: number): void {
  if (!draft.value?.config?.conditions) return;
  draft.value.config = { ...draft.value.config, conditions: draft.value.config.conditions.filter((_, position) => position !== index) };
}
function setEnemyResistance(type: string, value: number): void {
  if (!draft.value) return;
  const config = draft.value.config ?? {};
  const resistances = { ...(config.enemyResistances ?? {}) } as Record<string, number>;
  if (Number.isFinite(value)) resistances[type] = value;
  else delete resistances[type];
  draft.value.config = { ...config, enemyResistances: resistances as typeof config.enemyResistances };
}
function setEnemyArmour(value: number): void {
  if (!draft.value) return;
  draft.value.config = { ...draft.value.config, enemyArmour: Number.isFinite(value) ? value : undefined };
}
const resistanceTypes = buildDamageTypes.filter(type => type !== 'physical');
const ascendancySkills = computed(() => draft.value ? ascendancySkillGrants(draft.value, props.language) : []);
const selectedGear = computed(() => draft.value ? buildGearForSet(draft.value, weaponSet.value) : {});
const skillWeapons = computed(() => buildGemWeapons(activeBuildGear(selectedGear.value)));
const availableWeaponSets = computed(() => ([1, 2, 3] as const).slice(0, draft.value ? weaponSetCount(draft.value) : 2));
const gemChecks = computed(() => {
  const profile = draft.value;
  return new Map(profile?.skills.flatMap(skill => {
    const gem = buildGem(skill.gemId);
    return gem ? [[skill.id, buildGemRequirements(gem, skill.level, profile.level, calculation.value.result?.stats, skillWeapons.value, skill.supportGemIds)] as const] : [];
  }));
});
const selectedGemCheck = computed(() => visibleSkill.value ? gemChecks.value.get(visibleSkill.value.id) : undefined);
const summaryDps = computed(() => selectedGemCheck.value && selectedGemCheck.value.state !== 'met' ? undefined : activeSkillCalculation.value?.dps);
const formatSkillNumber = computed(() => new Intl.NumberFormat(props.language, { maximumFractionDigits: 2 }));
const damageStats: BuildStat[] = ['damage', ...buildDamageTypes.map(type => `${type}Damage` as const), 'elementalDamage', 'projectileDamage', 'critChance', 'critBonus', ...penetrationStats];
const spellStats: BuildStat[] = [...damageStats, 'spellDamage', 'castSpeed', 'spellCritChance'];
const attackStats: BuildStat[] = [...damageStats, 'attackDamage', 'attackSpeed', 'attackElementalPenetration'];
function openProfile(id: string) {
  migrationReceipt.value = undefined;
  renameName.value = null;
  const profile = profiles.value.find(entry => entry.id === id);
  selectedId.value = profile?.id ?? '';
  draft.value = profile ? JSON.parse(JSON.stringify(profile)) as BuildProfile : null;
  baseline.value = JSON.stringify(draft.value);
  clearItemPreview(); localError.value = ''; saved.value = false; deleting.value = false;
}
watch(loaded, ready => { if (ready && !draft.value) openProfile(profiles.value[0]?.id ?? ''); });
watch(dirty, changed => { if (changed) saved.value = false; });
function createProfile(duplicate = false, classId?: string) {
  const id = crypto.randomUUID();
  draft.value = duplicate && draft.value ? { ...JSON.parse(JSON.stringify(draft.value)) as BuildProfile, id, revision: 0, name: draft.value.name + ' · ' + props.t('build.copy') } : newBuildProfile(id, props.t('build.newName'));
  if (classId) draft.value.classId = classId;
  selectedId.value = ''; baseline.value = ''; tab.value = classId ? 'tree' : 'profile'; localError.value = ''; saved.value = false;
}
function acceptImported(profile: BuildProfile) {
  if (dirty.value || busy.value || reading.value || profiles.value.length >= 8) return;
  draft.value = profile; selectedId.value = ''; baseline.value = ''; tab.value = 'tree'; localError.value = ''; saved.value = false; deleting.value = false;
}
async function saveProfile() {
  if (!draft.value || invalid.value) return;
  const id = draft.value.id;
  const profile = passiveSets.value.size ? calculationProfile.value! : draft.value;
  if (await save({ type: 'build-save', profile, expectedRevision: draft.value.revision }) && active) {
    openProfile(id); saved.value = true;
  }
}
async function renameProfile() {
  const build = draft.value;
  const name = renameName.value?.trim();
  if (!build?.revision || !name || invalid.value || dirty.value || busy.value || reading.value) return;
  if (name === build.name) { renameName.value = null; return; }
  if (await save({ type: 'build-save', profile: { ...build, name }, expectedRevision: build.revision }) && active) {
    openProfile(build.id);
    saved.value = true;
  }
}
async function beginRename() {
  if (!draft.value?.revision) return;
  renameName.value = draft.value.name;
  await nextTick();
  renameInput.value?.focus();
  renameInput.value?.select();
}
async function removeProfile() {
  if (!draft.value) return;
  const ok = await save({ type: 'build-remove', id: draft.value.id, expectedRevision: draft.value.revision });
  if (ok && active) openProfile(profiles.value[0]?.id ?? '');
}
function changeClass(id: string) {
  if (!draft.value) return;
  draft.value.classId = id; draft.value.ascendancyId = ''; draft.value.nodes = []; draft.value.attributes = {}; draft.value.variants = {};
  draft.value.weaponSets = {};
}
function changeAscendancy(id: string) {
  if (!draft.value || id === draft.value.ascendancyId) return;
  if ([...importedWeaponSets(draft.value)].some(([node, set]) => set === 3 && !buildTree.nodes[node]?.ascendancyId)) {
    localError.value = 'build.weaponSet.unavailable';
    return;
  }
  const remaining = draft.value.nodes.filter(node => !buildTree.nodes[node]?.ascendancyId);
  const reassigned = new Map([...importedWeaponSets(draft.value)].filter(([node]) => remaining.includes(node)));
  if (!connectedWeaponSets({ ...draft.value, ascendancyId: id }, remaining, reassigned) ||
    buildPointUsage(remaining, Object.fromEntries(reassigned)).passive > buildPassiveBudget({ ...draft.value, nodes: remaining })) {
    localError.value = 'build.disconnect';
    return;
  }
  localError.value = '';
  draft.value.ascendancyId = id;
  draft.value.nodes = remaining;
  if (draft.value.weaponSets) {
    const nodes = new Set(draft.value.nodes);
    draft.value.weaponSets = Object.fromEntries(Object.entries(draft.value.weaponSets).filter(([node]) => nodes.has(node)));
  }
  if (draft.value.variants) draft.value.variants = Object.fromEntries(Object.entries(draft.value.variants).filter(([id])=>draft.value!.nodes.includes(id)));
  draft.value.attributes = Object.fromEntries(Object.entries(draft.value.attributes).filter(([node]) => draft.value!.nodes.includes(node)));
}
function keepsWeaponPaths(build: BuildProfile, nodes: string[], sets: ReadonlyMap<string, WeaponSetId>) {
  const existing = new Set(disconnected.value);
  return disconnectedWeaponSetNodes(nodes, build.classId, build.ascendancyId, sets).every(id => existing.has(id));
}
function toggleNode(id: string, attributes?: Partial<Record<string, BuildAttribute>>, targetSet?: WeaponSetId) {
  if (!draft.value || buildRoots(draft.value.classId, draft.value.ascendancyId).includes(id)) return;
  localError.value = '';
  const build = draft.value;
  const sets = importedWeaponSets(build);
  const originalAssignments = Object.fromEntries(sets);
  let nodes: string[];
  if (build.nodes.includes(id)) {
    nodes = build.nodes.filter(node => node !== id);
    if (nodes.some(node => (sets.get(node) ?? 0) > weaponSetCount({ nodes }))) { localError.value = 'build.weaponSet.unavailable'; return; }
    if (!connectedBuildNodes(nodes, build.classId, build.ascendancyId)) { localError.value = 'build.disconnect'; return; }
  } else {
    const path = targetSet ? weaponSetAllocationPath(build, id, targetSet, sets)
      : buildNodePath(build.nodes.filter(node => !sets.has(node)), id, build.classId, build.ascendancyId, false, build.variants, new Set(sets.keys()));
    if (!path) { localError.value = 'build.noPath'; return; }
    if (targetSet) for (const node of path) sets.set(node, targetSet);
    nodes = [...build.nodes, ...path];
  }
  if (!keepsWeaponPaths(build, nodes, sets)) { localError.value = 'build.weaponSet.disconnect'; return; }
  const usage = buildPointUsage(nodes, Object.fromEntries(sets));
  if (usage.passive > buildPassiveBudget({ ...build, nodes }) || usage.ascendancy > build.ascendancyPoints) { localError.value = 'build.noPoints'; return; }
  if (usage.weaponSets.some(used => used > buildWeaponPointBudget({ ...build, nodes, weaponSets: originalAssignments }))) {
    localError.value = 'build.weaponSet.noPoints'; return;
  }
  build.nodes = nodes;
  if (build.weaponSets || sets.size) build.weaponSets = Object.fromEntries([...sets].filter(([node]) => nodes.includes(node)));
  if (build.variants) build.variants = Object.fromEntries(Object.entries(build.variants).filter(([id])=>nodes.includes(id)));
  build.attributes = Object.fromEntries(nodes.filter(node => buildTree.nodes[node]?.isGenericAttribute)
    .map(node => [node, build.attributes[node] ?? attributes?.[node] ?? 'str']));
}
function chooseWeaponSet(id: string, set: 0 | 1 | 2 | 3) {
  const build = draft.value;
  if (!build || !build.nodes.includes(id) || !canAssignWeaponSet(id, build)) return;
  if (set > weaponSetCount(build)) { localError.value = 'build.weaponSet.unavailable'; return; }
  if (set && !masterySetAvailable(build, id, set)) {
    localError.value = 'build.weaponSet.masteryTaken';
    return;
  }
  const sets = importedWeaponSets(build);
  if (set) sets.set(id, set);
  else sets.delete(id);
  if (!keepsWeaponPaths(build, build.nodes, sets)) {
    localError.value = 'build.weaponSet.disconnect';
    return;
  }
  const assignments = Object.fromEntries(sets);
  const usage = buildPointUsage(build.nodes, assignments);
  if (usage.passive > buildPassiveBudget(build)) {
    localError.value = 'build.noPoints';
    return;
  }
  if (usage.weaponSets.some(used => used > buildWeaponPointBudget({ ...build, weaponSets: build.weaponSets ?? Object.fromEntries(importedWeaponSets(build)) }))) {
    localError.value = 'build.weaponSet.noPoints';
    return;
  }
  build.weaponSets = assignments;
  localError.value = '';
}
function chooseNodeVariant(id: string, effect: number | null) {
  const profile = draft.value;
  if (!profile || !profile.nodes.includes(id) || (effect !== null && !buildTree.nodes[id]?.variantEffects?.some(entry=>entry.effect===effect))) return;
  const previous = profile.variants ?? {}, next = {...previous};
  if (effect === null) delete next[id]; else next[id] = effect;
  if (profile.nodes.some(node => (buildNodeConstraintsMet(node,profile.nodes,previous) && !buildNodeConstraintsMet(node,profile.nodes,next))
    || (buildNodeVisible(node,profile.nodes,previous) && !buildNodeVisible(node,profile.nodes,next)))) {
    localError.value = 'build.variantDependencies'; return;
  }
  localError.value = ''; profile.variants = next;
}
function resetTree() {
  if (!draft.value) return;
  if (draft.value.treeVersion !== buildTree.version) delete draft.value.jewels;
  draft.value.nodes = []; draft.value.attributes = {}; draft.value.variants = {}; draft.value.treeVersion = buildTree.version;
  draft.value.weaponSets = {};
  localError.value = '';
}
function setJewel(id: string, text: string | null) {
  const profile = draft.value;
  if (!profile || profile.treeVersion !== buildTree.version || !isBuildJewelSocket(id)) return;
  if (text === null) {
    if (profile.jewels) delete profile.jewels[id];
  } else {
    if (!profile.nodes.includes(id) || !parseBuildJewel(text)) { localError.value = 'build.jewel.invalid'; return; }
    (profile.jewels ??= {})[id] = text;
  }
  localError.value = '';
}
async function captureJewel(id: string) {
  const profile = draft.value;
  if (!profile?.nodes.includes(id) || reading.value) return;
  const result = await read();
  if (active && draft.value === profile && result) setJewel(id, result.text);
}
function clearItemPreview() {
  rawItem.value = '';
  capturedSlot.value = null;
}
function applyItem(target: BuildGearSlot) {
  if (!draft.value || !compatibleSlots.value.includes(target)) { localError.value = 'build.invalidEquipment'; return; }
  updateSelectedGear({ ...selectedGear.value, [target]: itemWithQuality.value });
  slot.value = target;
  clearItemPreview();
  localError.value = '';
}
function updateSelectedGear(gear: BuildProfile['gear']) {
  if (!draft.value) return;
  Object.assign(draft.value, withBuildGearForSet(draft.value, gear, weaponSet.value));
}
function removeSelectedItem(target: BuildGearSlot) {
  const gear = { ...selectedGear.value };
  delete gear[target];
  updateSelectedGear(gear);
}
function copyPlannedGear() {
  const gear = Object.fromEntries(buildGearSlots.flatMap(id => {
    const item = state.value.gear[id];
    return item && validBuildEquipment(id, item) ? [[id, item]] : [];
  }));
  updateSelectedGear(gear);
}
async function captureItem() {
  if (!draft.value || reading.value) return;
  const profile = draft.value, target = slot.value, set = weaponSet.value;
  const result = await read();
  if (active && draft.value === profile && weaponSet.value === set && result) {
    capturedSlot.value = target;
    rawItem.value = result.text;
    localError.value = '';
  }
}
function pasteItem(event: ClipboardEvent) {
  const text = event.clipboardData?.getData('text/plain');
  if (!text || !validItemText(text)) return;
  event.preventDefault();
  previewItem(text);
}
function previewItem(text: string) {
  capturedSlot.value = null;
  rawItem.value = text;
  localError.value = '';
}
function addSkill(gem?: BuildGem) {
  if (!draft.value || draft.value.skills.length >= 12) return;
  const id = crypto.randomUUID();
  const skill = gem ? catalogBuildSkill(gem, id, gem.tier) : fireballSkill(id, props.t('build.fireball'));
  draft.value.skills.push(skill);
  selectedSkill.value = skill.id;
}
function addWeaponHit() {
  if (!draft.value || draft.value.skills.length >= 12) return;
  const id = crypto.randomUUID();
  draft.value.skills.push({ id, name: props.t('build.attack.name'), level: 1, minimum: 0, maximum: 0, castTime: 1,
    critChance: 0, enemyResistance: 0, modifiers: [], attack: { hitChance: 100 } });
  selectedSkill.value = id;
}
function changeGemLevel(gem: BuildGem, level: number) {
  const skill = visibleSkill.value;
  if (!draft.value || !skill || !buildGemLevel(gem, level)) return;
  const index = draft.value.skills.findIndex(entry => entry.id === skill.id);
  draft.value.skills[index] = catalogBuildSkill(gem, skill.id, level, skill);
}
function applyFireball(id: string, level: number) {
  if (!draft.value) return;
  const index = draft.value.skills.findIndex(skill => skill.id === id);
  if (index < 0) return;
  const previous = draft.value.skills[index]!;
  draft.value.skills[index] = { ...fireballSkill(id, props.t('build.fireball'), level), modifiers: previous.modifiers,
    enemyResistance: previous.enemyResistance, quality: previous.quality };
}
const equippedItem = computed(() => {
  const text = selectedGear.value[slot.value];
  if (!text) return null;
  const item = parseItemString(text);
  return copiedItemTooltip(sourceItemView(item), matchItemStats(item), true);
});
function slotLabel(target: BuildGearSlot) {
  const isSideSlot = target === 'weapon1' || target === 'weapon2' || target === 'ring1' || target === 'ring2';
  return props.t((isSideSlot ? 'build.gearSlot.' : 'gear.slot.') + target);
}
</script>
<template>
  <div class="build-planner tool-form">
    <p v-if="!loaded" role="status">{{ t(error || 'settings.loading') }}</p>
    <template v-else>
      <div v-if="draft || profiles.length || showImport" class="build-command-bar" :class="{ importing: showImport }"><div v-if="draft || profiles.length" class="companion-actions build-profile-bar">
        <label><span class="build-profile-label">{{ t('build.profile') }}</span><select :aria-label="t('build.profile')" :value="selectedId" :disabled="dirty || busy || reading" @change="openProfile(($event.target as HTMLSelectElement).value)"><option value="">{{ t('build.chooseProfile') }}</option><option v-for="profile in profiles" :key="profile.id" :value="profile.id">{{ profile.name }}</option></select></label>
        <button type="button" :disabled="dirty || busy || reading || profiles.length >= 8" @click="createProfile()">{{ t('build.create') }}</button>
        <button v-if="draft" type="button" :disabled="dirty || busy || reading || profiles.length >= 8" @click="createProfile(true)">{{ t('build.duplicate') }}</button>
        <button v-if="draft?.revision && renameName === null" type="button" :disabled="dirty || busy || reading" @click="beginRename">{{ t('build.rename') }}</button>
      </div>
        <form v-if="renameName !== null" class="companion-actions build-rename" @submit.prevent="renameProfile" @keydown.esc.stop="renameName = null">
          <label>{{ t('build.name') }}<input ref="renameInput" v-model="renameName" maxlength="80" :disabled="busy" /></label>
          <button type="submit" :disabled="!renameName.trim() || busy || dirty || reading">{{ t('build.save') }}</button>
          <button type="button" :disabled="busy" @click="renameName = null">{{ t('capture.cancel') }}</button>
        </form>
        <div v-if="draft" class="companion-actions build-save-actions">
          <button class="build-primary-action" type="button" :disabled="!dirty || invalid || busy || reading" @click="saveProfile">{{ t('build.save') }}</button>
          <button v-if="dirty" type="button" :disabled="busy || reading" @click="openProfile(selectedId)">{{ t('build.discard') }}</button>
          <span v-if="saved" class="build-saved" role="status">{{ t('build.saved') }}</span><span v-else-if="dirty" class="muted">{{ t('build.unsaved') }}</span>
          <button v-if="draft.revision && !dirty" type="button" :disabled="busy || reading" @click="deleting = !deleting">{{ t('build.confirmDelete') }}</button>
        </div>
        <BuildTransfer v-if="draft || showImport" v-model:open="showImport" :profile="draft" :blocked="dirty || busy || reading || profiles.length >= 8" :t="t" @imported="acceptImported" />
      </div>
      <template v-if="draft">
        <div v-if="deleting" class="companion-actions"><span>{{ t('build.deleteQuestion', { name: draft.name }) }}</span><button type="button" :disabled="busy" @click="removeProfile">{{ t('build.confirmDelete') }}</button><button type="button" @click="deleting = false">{{ t('capture.cancel') }}</button></div>
        <p v-if="stale" class="warn" role="alert">{{ t('build.conflict') }}</p>
        <p v-if="localError || error" class="warn" role="alert">{{ t(localError || error) }}</p>
        <div v-if="disconnected.length" class="tool-description warn" role="status">
          <p>{{ t('build.weaponSet.disconnectedProfile') }}</p>
          <details>
            <summary>{{ t('build.weaponSet.disconnectedNodes', { count: disconnected.length }) }}</summary>
            <ul>
              <li v-for="node in disconnected" :key="node">
                {{ refundedNodeName(node) }} · {{ passiveSets.has(node) ? t('build.weaponSet.' + passiveSets.get(node)) : t('build.weaponSet.0') }}
              </li>
            </ul>
          </details>
          <button v-if="tab !== 'tree'" type="button" @click="tab = 'tree'">{{ t('build.tab.tree') }}</button>
        </div>
        <p v-if="reading" role="status">{{ t('tools.captureCountdown', { seconds: remaining }) }} <button type="button" @click="cancel">{{ t('capture.cancel') }}</button></p>
        <p v-else-if="notice" role="status">{{ t(notice) }}</p>
        <fieldset :disabled="busy || reading" class="build-editor" :data-build-section="tab">
          <nav class="build-tabs" :aria-label="t('build.title')"><button v-for="section in ['profile', 'tree', 'gear', 'skills', 'calculations']" :key="section" type="button" :class="{ active: tab === section }" :aria-pressed="tab === section" @click="tab = section">{{ t('build.tab.' + section) }}</button></nav>
          <div class="build-workspace" :class="{ 'has-summary': tab !== 'tree' || draft.treeVersion !== buildTree.version }">
          <aside v-if="tab !== 'tree' || draft.treeVersion !== buildTree.version" class="build-workspace-summary">
            <BuildCharacterSummary :profile="calculationProfile ?? draft" :weapon-set="weaponSet" :result="calculation.result" :dps="summaryDps" :skill-id="visibleSkill?.id" :language="language" :t="t" @skill="selectedSkill = $event" @calculations="tab = 'calculations'" />
          </aside>
          <div class="build-workspace-content">
          <div v-if="tab === 'profile'" class="build-fields">
            <label>{{ t('build.name') }}<input v-model="draft.name" maxlength="80" /></label>
            <p class="muted">{{ t('build.classChangeHint') }}</p>
            <p v-if="draft.importSource" class="warn">{{ t('build.importPobScope') }}</p>
            <label>{{ t('build.penalty') }}<input v-model.number="draft.elementalPenalty" type="number" min="-100" max="0" /></label>
            <label>{{ t('build.notes') }}<textarea v-model="draft.notes" maxlength="8000" rows="4" /></label>
            <details class="settings-group"><summary>{{ t('build.manualBonuses') }}</summary><div class="settings-group-body"><p class="muted">{{ t('build.manualHelp') }}</p><BuildModifiers v-model="draft.modifiers" :t="t" /></div></details>
          </div>
          <template v-else-if="tab === 'tree'">
            <p v-if="migrationReceipt" class="muted" role="status">{{ t('build.treeMigration.preview', migrationReceipt) }}</p>
            <BuildTreeView v-if="draft.treeVersion === buildTree.version" :profile="draft" :active-weapon-set="weaponSet" v-model:weapon-budget="draft.weaponSetQuestPoints" :language="language" :t="t" :calculation="calculation.result" :dps="summaryDps" :skill-id="visibleSkill?.id" :jewel-items="jewelItems" @skill="selectedSkill = $event" @open-calculations="tab = 'calculations'" @toggle="toggleNode" @variant="chooseNodeVariant" @weapon-set="chooseWeaponSet" @change-class="changeClass" @change-ascendancy="changeAscendancy" @budget="(field, value) => { if (draft) draft[field] = value; }" @derive-budget="delete draft.passivePoints" @attribute="(id, value) => { if (draft) draft.attributes[id] = value; }" @jewel="setJewel" @capture-jewel="captureJewel" @reset="resetTree" />
            <div v-else class="build-fields">
              <p class="warn">{{ t('build.treeMismatch') }}</p>
              <template v-if="treeMigration">
                <p>{{ t('build.treeMigration.preview', { restored: treeMigration.profile.nodes.length, refunded: treeMigration.refunded.length }) }}</p>
                <details v-if="treeMigration.refunded.length" class="description-spoiler">
                  <summary>{{ t('build.treeMigration.refunded') }}</summary>
                  <ul><li v-for="node in treeMigration.refunded" :key="node">{{ refundedNodeName(node) }}</li></ul>
                </details>
                <p v-if="treeMigration.detachedJewels.length" class="warn">{{ t('build.treeMigration.jewels', { count: treeMigration.detachedJewels.length }) }}</p>
                <button type="button" @click="migrateTree">{{ t('build.treeMigration.apply') }}</button>
              </template>
              <details class="description-spoiler"><summary>{{ t('build.resetTree') }}</summary><button type="button" @click="resetTree">{{ t('build.confirmResetTree') }}</button></details>
            </div>
          </template>
          <div v-else-if="tab === 'gear'" class="build-fields">
            <p class="muted">{{ t('build.gearHelp') }}</p>
            <button type="button" :disabled="!Object.keys(state.gear).length" @click="copyPlannedGear">{{ t('build.copyGear') }}</button>
            <BuildItemCatalog :items="catalogueItems" :library="state.buildItems ?? []" :busy="busy" :language="language" :t="t"
              @preview="previewItem" @save="text => save({ type: 'build-item-save', text })"
              @remove="id => save({ type: 'build-item-remove', id })" />
            <BuildGearOptimizer v-if="calculationProfile" :profile="calculationProfile" :items="catalogueItems"
              :weapon-set="weaponSet" :skill-id="visibleSkill?.id" :language="language" :slot-label="slotLabel" :t="t"
              @apply="gear => { draft!.gear = gear; clearItemPreview(); }" />
            <div class="build-gear-layout">
              <BuildGearGrid :gear="selectedGear" :selected="slot" :slot-label="slotLabel" :t="t" :weapon-sets="availableWeaponSets"
                v-model:weapon-set="weaponSet" @select="slot = $event" />
              <div class="build-gear-editor">
                <h3>{{ slotLabel(slot) }}</h3>
            <article v-if="equippedItem" class="build-equipped-item">
              <ItemTooltip :tooltip="equippedItem" :language="language" :t="t" inline />
              <button type="button" class="build-remove-item" :aria-label="t('history.remove')" @click="removeSelectedItem(slot)">×</button>
            </article>
            <button v-if="selectedGear[slot] && (canPreviewItemQuality(selectedGear[slot]!) || itemCatalystOptions(selectedGear[slot]!, language).length)" type="button"
              @click="previewItem(selectedGear[slot]!)">{{ t('build.itemQuality.preview') }}</button>
            <button type="button" @click="captureItem">{{ t('tools.capture') }}</button>
            <label>{{ t('tools.paste') }}<textarea v-model="rawItem" maxlength="24000" rows="5" @paste="pasteItem" /></label>
            <button type="button" :disabled="busy || rawItemSaved" v-if="validItemText(rawItem)"
              @click="save({ type: 'build-item-save', text: rawItem })">{{ t(rawItemSaved ? 'build.itemCatalog.saved' : 'build.itemCatalog.save') }}</button>
            <label v-if="qualityCatalysts.length">{{ t('build.itemQuality.catalyst') }}
              <select v-model="qualityCatalyst">
                <option value="">{{ t('build.itemQuality.keepCatalyst') }}</option>
                <option v-for="catalyst in qualityCatalysts" :key="catalyst.id" :value="catalyst.id">{{ catalyst.label }}</option>
              </select>
            </label>
            <template v-if="canPreviewItemQuality(rawItem, qualityCatalyst || undefined)">
              <label>{{ t('build.itemQuality.target') }}
                <input type="number" :value="targetQuality ?? itemQuality(rawItem)" min="0" :max="itemQualityLimit(rawItem)"
                  @change="targetQuality = ($event.target as HTMLInputElement).valueAsNumber" />
              </label>
              <p v-if="itemWithQuality !== rawItem" class="muted">{{ t('build.itemQuality.estimate') }}</p>
              <pre v-if="itemWithQuality !== rawItem && !compatibleSlots.length" class="build-quality-preview">{{ itemWithQuality }}</pre>
            </template>
            <p v-if="capturedSlot && compatibleSlots.length" class="muted" role="status">
              {{ t('build.gearCompare.capturedSlot', { slot: slotLabel(capturedSlot) }) }}
            </p>
            <p v-else-if="rawItem.trim() && !compatibleSlots.length && !canPreviewItemQuality(rawItem)" class="warn">
              {{ capturedSlot ? t('build.gearCompare.captureMismatch', { slot: slotLabel(capturedSlot) }) : t('build.gearCompare.invalid') }}
            </p>
              </div>
            </div>
            <BuildGearComparison v-if="calculationProfile && compatibleSlots.length"
              :item="itemWithQuality" :slots="compatibleSlots" :profile="calculationProfile" :baseline="calculation.result"
              :selected="capturedSlot ?? slot" :slot-label="slotLabel" :weapon-set="weaponSet" :skill-id="visibleSkill?.id" :language="language" :t="t"
              @equip="applyItem"
            />
          </div>
          <div v-else-if="tab === 'skills'" class="build-fields">
            <header class="build-skill-heading">
              <h2>{{ t('build.gem.catalog') }}</h2>
              <button type="button" :disabled="draft.skills.length >= 12" @click="addSkill()">{{ t('build.gem.manual') }}</button>
              <button type="button" :disabled="draft.skills.length >= 12" @click="addWeaponHit">{{ t('build.attack.name') }}</button>
            </header>
            <BuildSkillCatalog v-model="skillGoal" :level="draft.level" :stats="calculation.result?.stats" :weapons="skillWeapons"
              :full="draft.skills.length >= 12" :language="language" :t="t" @add="addSkill" />
            <details v-if="ascendancySkills.length" class="settings-group">
              <summary>{{ t('build.gem.granted') }} · {{ ascendancySkills.length }}</summary>
              <ul class="settings-group-body build-granted-skills">
                <li v-for="grant in ascendancySkills" :key="grant.id + grant.skill">
                  <strong>{{ grant.skill }}</strong>
                  <span>{{ t('build.ascendancy.' + grant.ascendancy) }} · {{ grant.node }}</span>
                  <span v-if="grant.allocated">{{ t('build.gem.grantAllocated') }}</span>
                </li>
              </ul>
            </details>
            <p v-if="!visibleSkill" class="muted">{{ t('build.gem.empty') }}</p>
            <div class="build-skills-layout" v-if="visibleSkill">
              <div class="build-skill-list" role="group" :aria-label="t('build.tab.skills')">
                <button v-for="entry in draft.skills" :key="entry.id" type="button" :aria-pressed="entry.id === visibleSkill.id" @click="selectedSkill = entry.id">
                  <strong>{{ buildSkillName(entry, language) }}</strong>
                  <span>{{ t('build.gem.level') }} {{ entry.level }}<template v-if="skillResults.has(entry.id) && (!entry.gemId || gemChecks.get(entry.id)?.state === 'met')"> · {{ t('build.dps') }} {{ formatSkillNumber.format(skillResults.get(entry.id)!.dps) }}</template></span>
                </button>
              </div>
              <article v-for="skill in [visibleSkill]" :key="skill.id" class="companion-entry build-fields">
              <header><strong>{{ buildSkillName(skill, language) }}</strong><button type="button" :aria-label="t('history.remove')" @click="draft.skills = draft.skills.filter(entry => entry.id !== skill.id)">×</button></header>
              <template v-if="selectedGem || !skill.attack">
                <label>{{ t('build.gem.quality') }}
                  <input type="number" :value="skill.quality ?? 0" min="0" :max="Math.max(20, skill.quality ?? 0)"
                    @change="event => { const value = (event.target as HTMLInputElement).valueAsNumber;
                      if (Number.isInteger(value) && value >= 0 && value <= Math.max(20, skill.quality ?? 0)) skill.quality = value; }" />
                </label>
                <p v-if="skill.gemId && buildGemQualityLabels[skill.gemId]" class="muted">{{ buildGemQualityLabels[skill.gemId]![language] }}</p>
                <p v-if="skill.quality && skill.gemId !== 'IceStrike'" class="muted">{{ t('build.gem.qualityPartial') }}</p>
              </template>
              <template v-if="selectedGem">
                <p class="muted">{{ buildGemUnlockLabel(selectedGem, t) }}</p>
                <label>{{ t('build.gem.level') }}
                  <select :value="skill.level" @change="changeGemLevel(selectedGem!, Number(($event.target as HTMLSelectElement).value))">
                    <option v-for="(_, offset) in selectedGem.levels" :key="offset" :value="selectedGem.tier + offset">{{ selectedGem.tier + offset }}<template v-if="selectedGem.tier + offset > selectedGem.naturalMaxLevel"> · {{ t('build.gem.corruptedLevel') }}</template></option>
                  </select>
                </label>
                <button type="button" :disabled="!buildGemLevel(selectedGem, skill.level + 1)"
                  @click="changeGemLevel(selectedGem!, skill.level + 1)">{{ t('build.gem.levelUp') }}</button>
                <BuildGemRequirements v-if="selectedGemCheck" :gem="selectedGem" :check="selectedGemCheck" :t="t" />
                <p v-if="selectedEffectiveLevel && selectedEffectiveLevel > skill.level" class="muted">{{ t('build.gem.effectiveLevel', { value: selectedEffectiveLevel }) }}</p>
                <p v-if="selectedGem.descriptions[language]" class="muted">{{ selectedGem.descriptions[language] }}</p>
                <p v-if="selectedGem.creatureDependent" class="muted">{{ t('build.gem.creatureDependent') }}</p>
                <p v-if="selectedGem.id === 'SwordEviscerate'" class="muted">{{ t('build.gem.eviscerateCondition') }}</p>
                <p v-if="selectedMana" class="muted">
                  {{ t(selectedGem.firingMana ? 'build.gem.firingMana' : 'build.gem.mana', { value: selectedMana }) }}
                </p>
                <template v-if="selectedGem.attack">
                  <BuildAttackSettings v-model:attack="skill.attack" v-model:resistance="skill.enemyResistance"
                    :catalog="true" :has-blessing="draft.nodes.includes(tsoathaNodeId)" :t="t" />
                  <p v-if="!activeSkillCalculation" class="warn">{{ t('build.attack.gemWeapon') }}</p>
                  <p v-else>{{ t('build.dps') }} · {{ formatSkillNumber.format(activeSkillCalculation.dps) }}</p>
                </template>
                <p v-else-if="!selectedGem.damage" class="muted">{{ t('build.gem.noDamage') }}</p>
                <template v-else>
                  <div class="gem-hit-summary">
                    <span>{{ t('build.damageType.' + selectedGem.damage.type) }} · {{ selectedHit?.[0] ?? skill.minimum }}–{{ selectedHit?.[1] ?? skill.maximum }}</span>
                    <span v-if="activeSkillCalculation">{{ t('build.dps') }} <strong>{{ formatSkillNumber.format(activeSkillCalculation.dps) }}</strong></span>
                  </div>
                  <dl v-if="activeSkillCalculation" class="gem-hit-stats">
                    <div><dt>{{ t('build.hit') }}</dt><dd>{{ formatSkillNumber.format(activeSkillCalculation.hit) }}</dd></div>
                    <div><dt>{{ t('build.casts') }}</dt><dd>{{ formatSkillNumber.format(activeSkillCalculation.casts) }}</dd></div>
                    <div><dt>{{ t('build.stat.critChance') }}</dt><dd>{{ formatSkillNumber.format(activeSkillCalculation.critChance) }}%</dd></div>
                  </dl>
                  <p v-if="selectedGemCheck?.state !== 'met'" class="warn">{{ t('build.gem.preview') }}</p>
                  <label v-if="selectedGem.damage.type !== 'physical'">{{ t('build.enemyResistance') }}<input v-model.number="skill.enemyResistance" type="number" min="-200" max="90" /></label>
                </template>
              </template>
              <template v-else-if="skill.attack">
                <BuildAttackSettings v-model:attack="skill.attack" v-model:resistance="skill.enemyResistance"
                  :catalog="false" :has-blessing="draft.nodes.includes(tsoathaNodeId)" :t="t" />
                <p v-if="!activeSkillCalculation" class="warn">{{ t('build.attack.noWeapon') }}</p>
                <p v-else class="muted">{{ t('build.attack.scope') }}</p>
              </template>
              <template v-else>
              <label>{{ t('build.skillName') }}<input v-model="skill.name" maxlength="80" /></label>
              <label>{{ t('build.fireballPreset') }}<select :value="skill.level" @change="applyFireball(skill.id, Number(($event.target as HTMLSelectElement).value))"><option v-for="entry in fireballLevels" :key="entry[0]" :value="entry[0]">{{ t('build.fireball') }} · {{ entry[0] }}</option></select></label>
              <div class="build-number-grid">
                <label>{{ t('build.calc.damageType') }}<select :value="skill.damageType ?? 'fire'" @change="skill.damageType = ($event.target as HTMLSelectElement).value as typeof skill.damageType"><option v-for="type in buildDamageTypes" :key="type" :value="type">{{ t('build.damageType.' + type) }}</option></select></label>
                <label>{{ t('build.minimum') }}<input v-model.number="skill.minimum" type="number" min="0" max="100000000" /></label>
                <label>{{ t('build.maximum') }}<input v-model.number="skill.maximum" type="number" :min="skill.minimum" max="100000000" /></label>
                <label>{{ t('build.castTime') }}<input v-model.number="skill.castTime" type="number" min="0.05" max="100" step="0.01" /></label>
                <label>{{ t('build.baseCrit') }}<input v-model.number="skill.critChance" type="number" min="0" max="100" step="0.1" /></label>
                <label v-if="skill.damageType !== 'physical'">{{ t('build.enemyResistance') }}<input v-model.number="skill.enemyResistance" type="number" min="-200" max="90" /></label>
              </div>
              <label class="check"><input type="checkbox" :checked="skill.projectile !== false" @change="skill.projectile = ($event.target as HTMLInputElement).checked" />{{ t('build.calc.projectile') }}</label>
              </template>
              <details v-if="!selectedGem || selectedGem.damage || selectedGem.attack" class="settings-group"><summary>{{ t('build.skillModifiers') }}</summary><div class="settings-group-body"><p class="muted">{{ t('build.supportHelp') }}</p><BuildModifiers v-model="skill.modifiers" :stats="skill.attack || selectedGem?.attack ? attackStats : spellStats" :t="t" /></div></details>
              <details v-if="selectedGem" class="settings-group" open><summary>{{ t('build.supportGems') }} · {{ skill.supportGemIds?.length ?? 0 }}</summary>
                <div class="settings-group-body"><BuildSupportCatalog :model-value="skill.supportGemIds ?? []"
                  :gem="selectedGem" :goal="skillGoal" :blocked="blockedSupportGems" :language="language" :t="t" @update:model-value="skill.supportGemIds = $event" /></div>
              </details>
              <details class="settings-group"><summary>{{ t('build.gem.manualSupports') }}</summary><div class="settings-group-body"><p class="muted">{{ t('build.supportGemsHelp') }}</p><BuildModifiers v-model="skillSupports" :stats="skill.attack || selectedGem?.attack ? attackStats : spellStats" :t="t" /></div></details>
              <details class="settings-group"><summary>{{ t('build.calcConfig') }}</summary><div class="settings-group-body"><p class="muted">{{ t('build.calcConfigHelp') }}</p><div class="build-number-grid">
                <label>{{ t('build.enemyArmour') }}<input type="number" min="0" max="1000000000" :value="draft.config?.enemyArmour" placeholder="0" @input="setEnemyArmour(($event.target as HTMLInputElement).valueAsNumber)" /></label>
                <label v-for="type in resistanceTypes" :key="type">{{ t('build.damageType.' + type) }}<input type="number" min="-200" max="90" :value="enemyResistances[type]" :placeholder="String(skill.enemyResistance)" @input="setEnemyResistance(type, ($event.target as HTMLInputElement).valueAsNumber)" /></label>
              </div>
              <p class="muted">{{ t('build.conditionsHelp') }}</p>
              <div class="build-conditions">
                <div v-for="(condition, index) in conditions" :key="condition.id" class="build-condition">
                  <label class="check"><input v-model="condition.enabled" type="checkbox" /><input v-model="condition.name" maxlength="80" :aria-label="t('build.conditionName')" /></label>
                  <select v-model="condition.stat" :aria-label="t('gear.stat')"><option v-for="stat in buildStats" :key="stat" :value="stat">{{ t('build.stat.' + stat) }}</option></select>
                  <select v-model="condition.kind" :aria-label="t('build.modifierKind')"><option value="flat">{{ t('build.flat') }}</option><option value="increased">{{ t('build.increased') }}</option><option value="more">{{ t('build.more') }}</option></select>
                  <input v-model.number="condition.value" type="number" :aria-label="t('build.value')" />
                  <button type="button" @click="removeCondition(index)">×</button>
                </div>
              </div>
              <button type="button" @click="addCondition">{{ t('build.addCondition') }}</button>
              </div></details>
            </article>
            </div>
          </div>
          <BuildCalculations v-else-if="tab === 'calculations'" class="build-fields"
            v-model:skill-id="selectedSkill" v-model:weapon-set="weaponSet" :profile="draft"
            :result="calculation.result" :error="calculation.error" :has-weapon-sets="true"
            :t="t" :language="language" @skills="tab = 'skills'"
          />
          </div>
          </div>
        </fieldset>
        <p v-if="invalid" class="warn" role="alert">{{ t('build.invalidProfile') }}</p>
      </template>
      <BuildWelcome v-else :t="t" @create="id => createProfile(false, id)" @import="showImport = true" />
    </template>
  </div>
</template>
<style scoped>
.build-planner, .build-fields { display: grid; gap: 12px; }
.build-command-bar { display: flex; align-items: center; flex-wrap: wrap; gap: 7px; padding: 8px; background: var(--control-surface); border-bottom: 1px solid var(--control-border); }
.build-command-bar > :deep(.build-transfer) { margin-left: auto; }
.build-command-bar.importing > :deep(.build-transfer) { flex: 1 1 100%; }
.build-save-actions { justify-content: flex-start; }
.build-save-actions .build-primary-action { border-color: var(--control-gold); font-weight: 600; }
.build-profile-bar { align-items: center; }
.build-rename { flex: 1 1 100%; align-items: end; padding: 6px 0; }
.build-rename label { min-width: 0; width: min(320px, 100%); }
.build-profile-label { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
.build-fields { min-width: 0; padding: 14px; border: 1px solid var(--control-border); border-radius: 5px; background: var(--control-surface); }
.build-fields .build-fields { padding: 12px; }
.build-editor { border: 0; padding: 0; margin: 0; min-width: 0; }
.build-tabs { display: flex; flex-wrap: wrap; gap: 0; margin-bottom: 10px; border-bottom: 1px solid var(--control-border); }
.build-planner .build-tabs button { padding: 10px 18px; border: 0 !important; border-bottom: 2px solid transparent !important; border-radius: 0 !important; background: transparent !important; color: var(--muted) !important; }
.build-planner .build-tabs .active { border-bottom-color: var(--control-gold) !important; background: var(--control-selected) !important; color: var(--control-text) !important; }
.build-planner .build-tabs button:hover { color: var(--text) !important; background: var(--control-hover) !important; }
@media (max-width: 1000px) { .build-profile-bar label { min-width: 180px; } .build-tabs button { padding: 9px 12px; } }
.build-number-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(130px, 1fr)); gap: 8px; }
.build-number-grid input { width: 100%; }
.build-profile-bar select { width: clamp(150px, 22vw, 260px); }
.build-workspace-content { min-width: 0; }
.build-workspace.has-summary { display: grid; grid-template-columns: 252px minmax(0, 1fr); gap: 12px; align-items: start; }
.build-workspace-summary { min-width: 0; }
.build-workspace-summary :deep(.build-summary) { padding: 10px; }
.build-gear-layout, .build-skills-layout { display: grid; grid-template-columns: minmax(0, 1.2fr) minmax(0, 1fr); gap: 12px; align-items: start; }
.build-skill-list button { display: grid; align-content: center; gap: 4px; min-width: 0; text-align: left; overflow-wrap: anywhere; }
.build-skill-list button span { font-size: 11px; }
.build-skill-list button[aria-pressed="true"] { border-color: var(--control-gold); background: var(--control-selected); }
.build-gear-editor, .build-skill-list { display: grid; gap: 7px; min-width: 0; }
.build-gear-editor h3 { margin: 0; color: var(--control-gold); }
.build-quality-preview { margin: 0; white-space: pre-wrap; overflow-wrap: anywhere; }
.build-equipped-item { display: grid; gap: 5px; min-width: 0; }
.build-remove-item { justify-self: end; }
.build-skills-layout { grid-template-columns: minmax(120px, 1fr) minmax(0, 3fr); }
.build-skill-heading, .gem-hit-summary { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px; }
.build-skill-heading h2 { margin: 0; color: var(--control-gold); font-size: 17px; }
.gem-hit-summary { padding: 8px; background: var(--control-selected); border-radius: 4px; }
.gem-hit-stats { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(126px, 100%), 1fr)); gap: 6px; margin: 0; }
.gem-hit-stats div { padding: 6px; border: 1px solid var(--control-border); border-radius: 4px; }
.gem-hit-stats dd { margin: 3px 0 0; color: var(--control-gold); font-variant-numeric: tabular-nums; }
.build-granted-skills { list-style: none; margin: 0; max-height: 225px; overflow: auto; }
.build-granted-skills li { display: flex; flex-wrap: wrap; gap: 4px 8px; padding: 5px 0; }
.build-granted-skills li + li { border-top: 1px solid var(--control-border); }
.build-granted-skills li span { color: var(--muted); }
@media (max-width: 950px) { .build-gear-layout { grid-template-columns: minmax(0, 1fr); } }
@media (max-width: 800px) { .build-workspace.has-summary { grid-template-columns: minmax(0, 1fr); } .build-workspace-summary { order: 1; } }
@media (max-width: 500px) { .build-skills-layout { grid-template-columns: minmax(0, 1fr); } }
.build-saved { color: var(--ok); }
pre, code { white-space: pre-wrap; overflow-wrap: anywhere; }
</style>
