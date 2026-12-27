import data from '../../../data/build-skills.json';
import type { BuildDamageType, BuildProfile, BuildSkill } from './build-profile';
import type { BuildResult } from './build-engine';
import { filterClass } from './filter-explain';
import { lootGroups } from './loot-filter-groups';
import { parseItemString } from './price-check/item-parser';
import { supportSpiritRequirement } from './build-support-gems';
import { buildTree } from './build-tree';

type Weapon = 'Bow' | 'Crossbow' | 'Quarterstaff' | 'One Hand Mace' | 'Two Hand Mace' |
  'Spear' | 'Talisman' | 'One Hand Sword' | 'Two Hand Sword' | 'Dagger' | 'Armoured Shield' | 'Any Martial Weapon' |
  'Any Melee Martial Weapon' | 'Any Melee Martial Weapon or Unarmed' | 'Any Shield' | 'Parrying Shield' |
  'Any non-Talisman Martial Weapon' | 'Any non-Talisman Melee Martial Weapon' | 'Dagger & Parrying Shield' |
  'Dual Daggers' | 'Dual Swords' | 'Unarmed' | 'The Unborn Lich';
type SkillEquipment = Weapon | `granted:${string}`;
export type BuildGem = {
  id: string;
  pobSkillId: string;
  names: { ru: string; en: string };
  descriptions: Record<'ru' | 'en', string>;
  kind: 'spell' | 'attack' | 'persistent' | 'utility';
  category: 'skill' | 'spirit' | 'granted';
  naturalMaxLevel: number;
  firingMana?: number[];
  bonusLevelMana?: number;
  types: string[];
  minionTypes: string[];
  cannotBeSupported?: boolean;
  creatureDependent?: boolean;
  granted?: boolean;
  tier: number;
  weapons: Weapon[];
  weights: number[];
  levels: number[][];
  damage?: { type: BuildDamageType; castTime: number; projectile: boolean; levels: number[][] };
  attack?: { conversion: 'lightning' | 'cold'; convertedPercent: number; projectile: boolean; levels: number[][] };
};
export const attackSupports = [
  { id: 'RapidAttacksI', gemId: 'RapidAttacksSupport', stat: 'attackSpeed', kind: 'increased', value: 15, manaMultiplier: 1 },
  { id: 'ElementalArmamentI', gemId: 'ElementalArmamentSupport', stat: 'elementalDamage', kind: 'more', value: 20, manaMultiplier: 1.2 },
] as const;
export const tsoathaNodeId = '62321';
export const buildGems: readonly BuildGem[] = data.gems as BuildGem[];
const byId = new Map(buildGems.map(gem => [gem.id, gem]));
const grantNames = new Map(buildGems.filter(gem => gem.granted).flatMap(gem =>
  [gem.names.en, gem.names.ru].map(name => [name.toLowerCase(), gem.names.en] as const)));
const baseGrants = data.grants as Record<string, string[]>;
export const buildGem = (id?: string) => id ? byId.get(id) : undefined;
export const buildGemFromPob = (effect: string | null, name: string | null) =>
  (effect ? buildGems.find(gem => gem.pobSkillId === effect) : undefined) ??
  buildGems.find(gem => !gem.granted && gem.names.en === name) ??
  buildGems.find(gem => gem.names.en === name);
export const buildGemLevel = (gem: BuildGem, level: number) => gem.levels[level - gem.tier];
export const burnoutNodeId = '35324';
export function effectiveBuildGemLevel(gem: BuildGem, level: number, profile: Pick<BuildProfile, 'treeVersion' | 'nodes' | 'weaponSets'>, set: 1 | 2 | 3): number {
  const assigned = profile.weaponSets?.[burnoutNodeId];
  return level + Number(!gem.granted && gem.types.includes('Fire') && profile.treeVersion === buildTree.version &&
    profile.nodes.includes(burnoutNodeId) && (!assigned || assigned === set));
}
export function buildGemManaCost(gem: BuildGem, level: number) {
  return gem.firingMana?.[level - gem.tier] ?? buildGemLevel(gem, level)?.[2] ??
    (level === gem.tier + gem.levels.length ? gem.bonusLevelMana : undefined);
}
const attributes = ['str', 'dex', 'int'] as const;
const weaponClasses = {
  Bow: ['Bows'], Crossbow: ['Crossbows'], Quarterstaff: ['Quarterstaves'],
  'One Hand Mace': ['One Hand Maces'], 'Two Hand Mace': ['Two Hand Maces'],
  Spear: ['Spears'], Talisman: ['Talismans'], Dagger: ['Daggers'],
  'One Hand Sword': ['One Hand Swords'], 'Two Hand Sword': ['Two Hand Swords'],
  'Any Martial Weapon': [
    'Bows', 'Crossbows', 'Daggers', 'Flails', 'One Hand Axes', 'One Hand Maces', 'One Hand Swords',
    'Quarterstaves', 'Spears', 'Talismans', 'Two Hand Axes', 'Two Hand Maces', 'Two Hand Swords',
  ],
} satisfies Partial<Record<Weapon, string[]>>;
const shields = new Set([...lootGroups.shields, 'Shields']);
const swords = new Set(['One Hand Swords', 'Two Hand Swords']);

export function buildGemWeapons(gear: BuildProfile['gear']): ReadonlySet<SkillEquipment> {
  const weapons = new Set<SkillEquipment>();
  const hands: string[] = [];
  for (const [slot, raw] of Object.entries(gear)) {
    if (!raw) continue;
    const item = parseItemString(raw);
    const itemClass = filterClass(item.itemClass) ?? item.itemClass;
    const grants = new Set(baseGrants[item.baseType] ?? []);
    for (const line of raw.split(/\r?\n/u)) {
      const name = /^(?:Grants Skill|Дарует умение):\s*(?:Level \d+\s+)?(.+?)(?:\s+\d+ уровня)?(?:\s*\(implicit\))?$/iu.exec(line.trim())?.[1];
      const grant = name && grantNames.get(name.toLowerCase());
      if (grant) grants.add(grant);
    }
    for (const grant of grants) weapons.add(`granted:${grant}`);
    if (slot !== 'weapon1' && slot !== 'weapon2') continue;
    hands.push(itemClass);
    if (grants.has('Parry')) {
      if (itemClass === 'Daggers') weapons.add('granted:ParryDagger');
      if (itemClass === 'One Hand Swords') weapons.add('granted:ParrySword');
      if (itemClass === 'Two Hand Swords') weapons.add('granted:ParrySwordTwoHand');
    }
    for (const [weapon, classes] of Object.entries(weaponClasses)) {
      if (classes.includes(itemClass)) weapons.add(weapon as Weapon);
    }
    if (shields.has(itemClass)) {
      weapons.add('Any Shield');
      if (itemClass === 'Bucklers' || itemClass === 'Targes' || grants.has('Parry')) {
        weapons.add('Parrying Shield');
        weapons.add('granted:ParryShield');
      }
      if (item.properties.some(property => /^(Armour|Броня)$/u.test(property.label) && Number.parseFloat(property.value) > 0)) weapons.add('Armoured Shield');
    }
  }
  const martial = hands.filter(itemClass => weaponClasses['Any Martial Weapon'].includes(itemClass));
  const melee = martial.filter(itemClass => itemClass !== 'Bows' && itemClass !== 'Crossbows');
  if (!gear.weapon1 && hands.every(itemClass => shields.has(itemClass))) weapons.add('Unarmed');
  if (melee.length) weapons.add('Any Melee Martial Weapon');
  if (melee.length || weapons.has('Unarmed')) weapons.add('Any Melee Martial Weapon or Unarmed');
  if (martial.some(itemClass => itemClass !== 'Talismans')) weapons.add('Any non-Talisman Martial Weapon');
  if (melee.some(itemClass => itemClass !== 'Talismans')) weapons.add('Any non-Talisman Melee Martial Weapon');
  if (hands.filter(itemClass => itemClass === 'Daggers').length === 2) weapons.add('Dual Daggers');
  if (hands.filter(itemClass => swords.has(itemClass)).length === 2) weapons.add('Dual Swords');
  if (weapons.has('Dagger') && weapons.has('Parrying Shield')) weapons.add('Dagger & Parrying Shield');
  return weapons;
}

export type GemRequirement = { key: 'level' | 'str' | 'dex' | 'int' | 'spirit'; required: number; actual?: number };
// Active gem requirement from CalcTools.lua in the pinned PathOfBuilding-PoE2 source.
function attributeRequirement(level: number, weight: number): number {
  if (!weight) return 0;
  const amount = Math.round((5 + (level - 3) * 1.7) * (weight / 100) ** 0.9) + 4;
  return amount < 8 ? 0 : amount;
}

export function buildGemRequirements(gem: BuildGem, level: number, characterLevel: number, stats: BuildResult['stats'] | undefined, weapons: ReadonlySet<SkillEquipment>, supports: readonly string[] = []) {
  const row = buildGemLevel(gem, level);
  if (!row) throw Error('build.invalidSkill');
  const [requiredLevel, spirit] = row;
  const allRequirements: GemRequirement[] = [
    { key: 'level', required: Math.max(1, requiredLevel!), actual: characterLevel },
    ...attributes.map((key, index) => ({ key, required: attributeRequirement(requiredLevel!, gem.weights[index]!), actual: stats?.[key]?.value })),
    { key: 'spirit', required: supportSpiritRequirement(spirit!, supports), actual: stats?.spirit?.value },
  ];
  const requirements = allRequirements.filter(requirement => requirement.required > 0);
  const weaponMet = !gem.weapons.length || gem.weapons.some(weapon => weapons.has(weapon));
  const source = gem.names.en === 'Parry' ? (gem.id === 'Parry' ? 'ParryShield' : gem.id) : gem.names.en;
  const grantKnown = !gem.granted || weapons.has(`granted:${source}`);
  const state = !weaponMet || requirements.some(req => req.actual !== undefined && req.actual < req.required) ? 'unmet' :
    !grantKnown || gem.creatureDependent || requirements.some(req => req.actual === undefined) ? 'unknown' : 'met';
  return { requirements, weaponMet, grantKnown, state } as const;
}

export function catalogBuildSkill(gem: BuildGem, id: string, level: number, previous?: BuildSkill): BuildSkill {
  if (!buildGemLevel(gem, level)) throw Error('build.invalidSkill');
  const damage = gem.damage;
  const hit = damage?.levels[level - gem.tier];
  return {
    id, gemId: gem.id, name: gem.names.en, level,
    minimum: hit?.[0] ?? 0, maximum: hit?.[1] ?? 0, castTime: damage?.castTime ?? 1, critChance: hit?.[2] ?? 0,
    ...(damage && { damageType: damage.type, projectile: damage.projectile }),
    ...(gem.attack && { attack: previous?.attack ?? { hitChance: 100 } }),
    enemyResistance: previous?.enemyResistance ?? 0, modifiers: previous?.modifiers ?? [],
    ...(previous?.supports && { supports: previous.supports }),
    ...(previous?.supportGemIds && { supportGemIds: previous.supportGemIds }),
    ...(previous?.quality !== undefined && { quality: previous.quality }),
  };
}
