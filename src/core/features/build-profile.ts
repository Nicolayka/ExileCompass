import { filterClass } from './filter-explain';
import { lootGroups } from './loot-filter-groups';
import { gearSlots } from './gear-planner';
import { parseItemString } from './price-check/item-parser';
import { buildPointUsage, buildRoots, buildTree, connectedBuildNodes, disconnectedWeaponSetNodes, grantedBuildPassivePoints, manifoldMasterId, type BuildAttribute } from './build-tree';
import { attackSupports, buildGem, buildGemLevel } from './build-gems';
import { buildSupportGem, uniqueBuildSupport, validBuildSupportGems } from './build-support-gems';
import { isBuildJewelSocket, parseBuildJewel } from './build-jewels';

export const buildGearSlots = gearSlots;
export type BuildGearSlot = typeof buildGearSlots[number];
export const buildDamageTypes = ['physical', 'fire', 'cold', 'lightning', 'chaos'] as const;
export type BuildDamageType = typeof buildDamageTypes[number];
export const penetrationStats = ['firePenetration', 'coldPenetration', 'lightningPenetration', 'chaosPenetration', 'elementalPenetration'] as const;
export const buildStats = ['str', 'dex', 'int', 'life', 'mana', 'es', 'armour', 'evasion', 'spirit', 'fire', 'cold', 'lightning', 'chaos', 'maxFire', 'maxCold', 'maxLightning', 'maxChaos', 'damage', 'physicalDamage', 'fireDamage', 'coldDamage', 'lightningDamage', 'chaosDamage', 'elementalDamage', 'spellDamage', 'projectileDamage', 'castSpeed', 'critChance', 'critBonus', 'attackDamage', 'attackSpeed', 'spellCritChance', 'lifeRegen', 'manaRegen', 'lifeRegenPct', 'manaRegenPct', 'esRecharge', 'esRechargeFaster', 'blockChance', 'maxBlock', ...penetrationStats, 'attackElementalPenetration'] as const;
export type BuildStat = typeof buildStats[number];
export type BuildModifier = { stat: BuildStat; kind: 'flat' | 'increased' | 'more'; value: number; source: string };
/**
 * Камень поддержки как явный эффект. Готовых чисел для чар в наших данных нет, поэтому эффект
 * задаётся в редакторе (как и ручные модификаторы), а не подставляется выдуманным значением.
 */
export type BuildSupport = { id: string; name: string; stat: BuildStat; kind: 'flat' | 'increased' | 'more'; value: number };
/** Условие расчёта: заряд, бафф или флакон, который можно включать и выключать не удаляя. */
export type BuildCondition = { id: string; name: string; enabled: boolean; stat: BuildStat; kind: 'flat' | 'increased' | 'more'; value: number };
/** Настройки расчёта: сопротивления врага по типам урона и переключаемые условия. */
export type BuildConfig = {
  enemyArmour?: number;
  enemyResistances?: Partial<Record<BuildDamageType, number>>;
  /** Числа условий берутся из описаний в игре: готовых значений в наших данных нет. */
  conditions?: BuildCondition[];
};
export type BuildSkill = {
  attack?: { hitChance: number; supports?: string[]; thrownWeapon?: string; weaponThrown?: boolean };
  supports?: BuildSupport[];
  supportGemIds?: string[];
  id: string;
  name: string;
  gemId?: string;
  quality?: number;
  damageType?: BuildDamageType;
  projectile?: boolean;
  level: number;
  minimum: number;
  maximum: number;
  castTime: number;
  critChance: number;
  enemyResistance: number;
  modifiers: BuildModifier[];
};
export type BuildProfile = {
  version: 1;
  importSource?: { kind: 'pob2'; xml: string };
  id: string;
  revision: number;
  name: string;
  classId: string;
  ascendancyId: string;
  level: number;
  questPoints: number;
  weaponSetQuestPoints?: number;
  passivePoints?: number;
  ascendancyPoints: number;
  treeVersion: string;
  nodes: string[];
  attributes: Record<string, BuildAttribute>;
  variants?: Record<string, number>;
  weaponSets?: Record<string, 1 | 2 | 3>;
  weaponLoadouts?: Partial<Record<2 | 3, BuildWeaponPair>>;
  gear: Partial<Record<BuildGearSlot, string>>;
  jewels?: Record<string, string>;
  skills: BuildSkill[];
  modifiers: BuildModifier[];
  config?: BuildConfig;
  elementalPenalty: number;
  notes: string;
};
type BuildWeaponPair = Partial<Pick<BuildProfile['gear'], 'weapon1' | 'weapon2'>>;

export function buildGearForSet(profile: Pick<BuildProfile, 'gear' | 'weaponLoadouts'>, set: 1 | 2 | 3): BuildProfile['gear'] {
  if (set === 1) return profile.gear;
  const { weapon1: _main, weapon2: _offhand, ...shared } = profile.gear;
  return { ...shared, ...profile.weaponLoadouts?.[set] };
}

export function withBuildGearForSet(profile: BuildProfile, gear: BuildProfile['gear'], set: 1 | 2 | 3): BuildProfile {
  if (set === 1) return { ...profile, gear };
  const { weapon1, weapon2, ...shared } = gear;
  const pair: BuildWeaponPair = { ...(weapon1 ? { weapon1 } : {}), ...(weapon2 ? { weapon2 } : {}) };
  const weaponLoadouts = { ...profile.weaponLoadouts };
  if (weapon1 || weapon2) weaponLoadouts[set] = pair;
  else delete weaponLoadouts[set];
  const primary = { ...(profile.gear.weapon1 ? { weapon1: profile.gear.weapon1 } : {}),
    ...(profile.gear.weapon2 ? { weapon2: profile.gear.weapon2 } : {}) };
  return { ...profile, gear: { ...shared, ...primary }, weaponLoadouts };
}
export function newBuildProfile(id: string, name: string): BuildProfile {
  return { version: 1, id, revision: 0, name, classId: '7', ascendancyId: '', level: 1, questPoints: 0,
    ascendancyPoints: 0, treeVersion: buildTree.version, nodes: [], attributes: {}, gear: {}, skills: [],
    modifiers: [], elementalPenalty: 0, notes: '' };
}
export function buildPassiveBudget(profile: Pick<BuildProfile, 'level' | 'questPoints' | 'passivePoints'> & { nodes?: readonly string[] }): number {
  return profile.passivePoints ?? (profile.level - 1 + profile.questPoints + grantedBuildPassivePoints(profile.nodes ?? []));
}
export const campaignWeaponPointCap = 24;
export const rewardWeaponPointCap = campaignWeaponPointCap + 1;
export function buildWeaponPointBudget(profile: Pick<BuildProfile, 'nodes' | 'questPoints' | 'weaponSetQuestPoints' | 'weaponSets'>) {
  const witchhunterWeaponMasterId = '8272';
  const conversion = (profile.nodes.includes(manifoldMasterId) ? 6 : 0) + (profile.nodes.includes(witchhunterWeaponMasterId) ? 100 : 0);
  if (profile.weaponSetQuestPoints !== undefined) return profile.weaponSetQuestPoints + conversion;
  const earned = Math.min(campaignWeaponPointCap, profile.questPoints) + conversion;
  // Old profiles and original PoB2 imports did not record quest progress.
  return Math.min(rewardWeaponPointCap + conversion, Math.max(earned, ...buildPointUsage(profile.nodes, profile.weaponSets).weaponSets));
}
const text = (value: unknown, maximum: number): value is string => typeof value === 'string' && value.length <= maximum;
const integer = (value: unknown, minimum: number, maximum: number): value is number => Number.isInteger(value) && Number(value) >= minimum && Number(value) <= maximum;
const finite = (value: unknown, minimum: number, maximum: number): value is number => typeof value === 'number' && Number.isFinite(value) && value >= minimum && value <= maximum;
function validModifiers(value: unknown): value is BuildModifier[] {
  return Array.isArray(value) && value.length <= 60 && value.every(mod => mod && buildStats.includes(mod.stat)
    && ['flat', 'increased', 'more'].includes(mod.kind) && finite(mod.value, mod.kind === 'more' ? -100 : -1e6, mod.kind === 'more' ? 1000 : 1e6) && text(mod.source, 120));
}
function validSupports(value: unknown): boolean {
  if (value === undefined) return true;
  return Array.isArray(value) && value.length <= 8 && new Set(value.map(support => support?.id)).size === value.length
    && value.every(support => support && text(support.id, 80) && /^[a-zA-Z0-9-]+$/u.test(support.id)
      && text(support.name, 80) && support.name.trim() && buildStats.includes(support.stat)
      && ['flat', 'increased', 'more'].includes(support.kind)
      && finite(support.value, support.kind === 'more' ? -100 : -1e6, support.kind === 'more' ? 1000 : 1e6));
}
function validConfig(value: unknown): boolean {
  if (value === undefined) return true;
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const config = value as BuildConfig;
  if (config.conditions !== undefined) {
    const conditions = config.conditions;
    if (!Array.isArray(conditions) || conditions.length > 24
      || new Set(conditions.map(condition => condition?.id)).size !== conditions.length) return false;
    if (!conditions.every(condition => condition && text(condition.id, 80) && /^[a-zA-Z0-9-]+$/u.test(condition.id)
      && text(condition.name, 80) && condition.name.trim() && typeof condition.enabled === 'boolean'
      && buildStats.includes(condition.stat) && ['flat', 'increased', 'more'].includes(condition.kind)
      && finite(condition.value, condition.kind === 'more' ? -100 : -1e6, condition.kind === 'more' ? 1000 : 1e6))) return false;
  }
  const resistances = config.enemyResistances;
  if (config.enemyArmour !== undefined && !finite(config.enemyArmour, 0, 1e9)) return false;
  if (resistances === undefined) return true;
  if (!resistances || typeof resistances !== 'object' || Array.isArray(resistances)) return false;
  return Object.entries(resistances).every(([type, resistance]) =>
    buildDamageTypes.includes(type as BuildDamageType) && finite(resistance, -200, 90));
}
function validSkillGem(skill: BuildSkill): boolean {
  if (skill.quality !== undefined && !integer(skill.quality, 0, 100)) return false;
  if (skill.gemId === undefined) return skill.supportGemIds === undefined;
  const gem = buildGem(skill.gemId);
  return Boolean(gem && buildGemLevel(gem, skill.level) && (skill.supportGemIds === undefined ||
    (Array.isArray(skill.supportGemIds) && validBuildSupportGems(gem, skill.supportGemIds))));
}
const equipmentClasses: Record<BuildGearSlot, string[]> = {
  helmet: lootGroups.helmets, body: lootGroups.body, gloves: lootGroups.gloves, boots: lootGroups.boots,
  belt: lootGroups.belts, amulet: lootGroups.amulets, ring1: lootGroups.rings, ring2: lootGroups.rings,
  weapon1: lootGroups.weapons,
  weapon2: [...lootGroups.weapons, ...lootGroups.shields, ...lootGroups.foci, ...lootGroups.quivers, 'Shields'],
};
const giantsBloodClasses = new Set(['Two Hand Axes', 'Two Hand Maces', 'Two Hand Swords']);
const mainHandOnlyClasses = new Set(['Bows', 'Crossbows', 'Quarterstaves', 'Staves', 'Talismans']);
function equipmentClass(text: string): string | undefined {
  if (typeof text !== 'string' || text.length > 24000 || !/^(?:Класс предмета|Item Class)\s*:/mu.test(text) || !/^(?:Редкость|Rarity)\s*:/mu.test(text)) return;
  const item = parseItemString(text);
  if (item.rarity === 'unknown' || item.baseType === 'unknown') return;
  return filterClass(item.itemClass) ?? item.itemClass;
}
export function validBuildEquipment(slot: BuildGearSlot, text: string): boolean {
  const itemClass = equipmentClass(text);
  return itemClass !== undefined && Boolean(equipmentClasses[slot]?.includes(itemClass));
}
export function compatibleBuildEquipmentSlots(text: string, giantsBlood = false): BuildGearSlot[] {
  const itemClass = equipmentClass(text);
  if (itemClass === undefined) return [];
  const mainHandOnly = mainHandOnlyClasses.has(itemClass) || (!giantsBlood && giantsBloodClasses.has(itemClass));
  return buildGearSlots.filter(slot => equipmentClasses[slot].includes(itemClass) && (!mainHandOnly || slot === 'weapon1'));
}
/** Keep stored gear for editing, but ignore an off-hand item incompatible with a bow pairing. */
export function activeBuildGear(gear: BuildProfile['gear']): BuildProfile['gear'] {
  const { weapon1, weapon2 } = gear;
  if (!weapon2) return gear;
  const bow = Boolean(weapon1 && equipmentClass(weapon1) === 'Bows');
  const quiver = equipmentClass(weapon2) === 'Quivers';
  if (bow === quiver) return gear;
  const active = { ...gear };
  delete active.weapon2;
  return active;
}
/** Older stored profiles may contain disconnected weapon assignments and need to stay editable. */
export function validStoredBuildProfile(raw: unknown): raw is BuildProfile {
  if (!raw || typeof raw !== 'object') return false;
  const build = raw as BuildProfile;
  if (build.importSource !== undefined && (!build.importSource || build.importSource.kind !== 'pob2' || !text(build.importSource.xml, 500000))) return false;
  if (build.version !== 1 || !text(build.id, 80) || !/^[a-zA-Z0-9-]+$/u.test(build.id) || !integer(build.revision, 0, 1e9)
    || !text(build.name, 80) || !build.name.trim() || !text(build.notes, 8000) || !text(build.treeVersion, 100)
    || (build.passivePoints !== undefined && !integer(build.passivePoints, 0, 200))
    || !integer(build.level, 1, 100) || !integer(build.questPoints, 0, 40) || !integer(build.ascendancyPoints, 0, 8)
    || (build.weaponSetQuestPoints !== undefined && !integer(build.weaponSetQuestPoints, 0, rewardWeaponPointCap))
    || !finite(build.elementalPenalty, -100, 0) || !validModifiers(build.modifiers) || !validConfig(build.config)) return false;
  const character = buildTree.classes.find(entry => entry.id === build.classId);
  if (!character || (build.ascendancyId !== '' && !character.ascendancies.some(entry => entry.id === build.ascendancyId))) return false;
  if (!Array.isArray(build.nodes) || build.nodes.length > 200 || !build.nodes.every(id => text(id, 20)) || new Set(build.nodes).size !== build.nodes.length) return false;
  if (!build.attributes || typeof build.attributes !== 'object' || Array.isArray(build.attributes)
    || Object.entries(build.attributes).some(([id, value]) => !build.nodes.includes(id) || !['str', 'dex', 'int'].includes(value))) return false;
  if (build.variants !== undefined && (!build.variants || typeof build.variants !== 'object' || Array.isArray(build.variants)
    || Object.entries(build.variants).some(([id,effect])=>!build.nodes.includes(id) || !integer(effect,1,65535)
      || (build.treeVersion===buildTree.version && !buildTree.nodes[id]?.variantEffects?.some(entry=>entry.effect===effect))))) return false;
  if (build.weaponSets !== undefined && (!build.weaponSets || typeof build.weaponSets !== 'object' || Array.isArray(build.weaponSets)
    || Object.entries(build.weaponSets).some(([id, set]) => !build.nodes.includes(id) || (set !== 1 && set !== 2 && set !== 3)))) return false;
  if (build.weaponLoadouts !== undefined && (!build.weaponLoadouts || typeof build.weaponLoadouts !== 'object' || Array.isArray(build.weaponLoadouts)
    || Object.entries(build.weaponLoadouts).some(([set, pair]) => (set !== '2' && set !== '3') || !pair || typeof pair !== 'object' ||
      Array.isArray(pair) || Object.entries(pair).some(([slot, item]) =>
        (slot !== 'weapon1' && slot !== 'weapon2') || !text(item, 24000) || !validBuildEquipment(slot, item))))) return false;
  if (build.jewels !== undefined) {
    if (!build.jewels || typeof build.jewels !== 'object' || Array.isArray(build.jewels)) return false;
    const jewels = Object.entries(build.jewels);
    if (jewels.length > 200 || jewels.some(([id, item]) =>
      !/^\d{1,10}$/u.test(id) || (build.treeVersion === buildTree.version && !isBuildJewelSocket(id)) || !parseBuildJewel(item))) return false;
  }
  if (build.treeVersion === buildTree.version) {
    const roots = buildRoots(build.classId, build.ascendancyId);
    if (build.nodes.some(id => roots.includes(id)) || !connectedBuildNodes(build.nodes, build.classId, build.ascendancyId)) return false;
    const usage = buildPointUsage(build.nodes, build.weaponSets);
    if (usage.passive > buildPassiveBudget(build) || usage.ascendancy > build.ascendancyPoints ||
      usage.weaponSets.some(used => used > buildWeaponPointBudget(build))) return false;
    if (build.nodes.some(id => buildTree.nodes[id]?.isGenericAttribute && !build.attributes[id])) return false;
  }
  if (!build.gear || typeof build.gear !== 'object' || Array.isArray(build.gear) || Object.entries(build.gear).some(([slot, item]) => {
    if (!buildGearSlots.includes(slot as BuildGearSlot) || !text(item, 24000)) return true;
    return !validBuildEquipment(slot as BuildGearSlot, item);
  })) return false;
  if (!(Array.isArray(build.skills) && build.skills.length <= 12 && new Set(build.skills.map(skill => skill?.id)).size === build.skills.length && build.skills.every(skill => skill
    && text(skill.id, 80) && /^[a-zA-Z0-9-]+$/u.test(skill.id) && text(skill.name, 80) && skill.name.trim() && integer(skill.level, 1, 40)
    && validSkillGem(skill) && (skill.damageType === undefined || buildDamageTypes.includes(skill.damageType))
    && (skill.attack === undefined || (skill.attack && (!skill.gemId || buildGem(skill.gemId)?.attack) && finite(skill.attack.hitChance, 0, 100)
      && (skill.attack.weaponThrown === undefined || typeof skill.attack.weaponThrown === 'boolean')
      && (skill.attack.thrownWeapon === undefined || typeof skill.attack.thrownWeapon === 'string' && skill.attack.thrownWeapon.length <= 24000)
      && (skill.attack.supports === undefined || Array.isArray(skill.attack.supports)
        && new Set(skill.attack.supports).size === skill.attack.supports.length
        && skill.attack.supports.every(id => attackSupports.some(support => support.id === id)))))
    && (skill.projectile === undefined || typeof skill.projectile === 'boolean')
    && finite(skill.minimum, 0, 1e8) && finite(skill.maximum, skill.minimum, 1e8) && finite(skill.castTime, .05, 100)
    && finite(skill.critChance, 0, 100) && finite(skill.enemyResistance, -200, 90) && validModifiers(skill.modifiers)
    && validSupports(skill.supports)))) return false;
  const uniqueSupports = build.skills.flatMap(skill => skill.supportGemIds ?? []).filter(id => {
    const support = buildSupportGem(id);
    return support && uniqueBuildSupport(support);
  });
  return new Set(uniqueSupports).size === uniqueSupports.length;
}

export function buildProfileDisconnectedWeaponSetNodes(profile: BuildProfile): string[] {
  if (profile.treeVersion !== buildTree.version || !profile.weaponSets) return [];
  return disconnectedWeaponSetNodes(profile.nodes, profile.classId, profile.ascendancyId, new Map(Object.entries(profile.weaponSets)));
}

export function validBuildProfile(raw: unknown): raw is BuildProfile {
  return validStoredBuildProfile(raw) && buildProfileDisconnectedWeaponSetNodes(raw).length === 0;
}

export function assertBuildProfile(raw: unknown): asserts raw is BuildProfile {
  if (!validStoredBuildProfile(raw)) throw Error('build.invalidProfile');
  if (buildProfileDisconnectedWeaponSetNodes(raw).length) throw Error('build.weaponSet.disconnectedProfile');
}

/** Keep one profile's optimistic revision independent of other companion changes. */
export function saveBuildProfile(profiles: BuildProfile[], profile: BuildProfile, expectedRevision: number): BuildProfile[] {
  assertBuildProfile(profile);
  const previous = profiles.find(entry => entry.id === profile.id);
  if ((previous?.revision ?? 0) !== expectedRevision || profile.revision !== expectedRevision) throw Error('build.conflict');
  if (!previous && profiles.length >= 8) throw Error('build.profileLimit');
  const saved = structuredClone({ ...profile, revision: expectedRevision + 1, name: profile.name.trim() });
  return previous ? profiles.map(entry => entry.id === saved.id ? saved : entry) : [...profiles, saved];
}
