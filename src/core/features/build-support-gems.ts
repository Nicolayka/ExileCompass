import data from '../../../data/build-skills.json';
import type { BuildGem } from './build-gems';

export type BuildSupportGem = {
  id: string;
  pobSkillId: string;
  names: Record<'ru' | 'en', string>;
  descriptions: Record<'ru' | 'en', string>;
  tier: number;
  family: string;
  requires: string[];
  excludes: string[];
  adds: string[];
  spirit: number;
  reservationMultiplier: number;
  lineage?: boolean;
  ignoreMinionTypes?: boolean;
  gemsOnly?: boolean;
};

export const buildSupportGems: readonly BuildSupportGem[] = data.supports;
const supportsById = new Map(buildSupportGems.map(gem => [gem.id, gem]));
export const buildSupportGem = (id: string) => supportsById.get(id);
export const supportFromPob = (effect: string | null, name: string | null) =>
  buildSupportGems.find(gem => gem.pobSkillId === effect) ?? buildSupportGems.find(gem => gem.names.en === name);
export const maxBuildSupportGems = 5;
export const uniqueBuildSupport = (support: BuildSupportGem) => Boolean(support.lineage || support.spirit > 0);

export function supportSpiritRequirement(base: number, ids: readonly string[]): number {
  const supports = ids.flatMap(id => buildSupportGem(id) ?? []);
  const total = supports.reduce((value, support) => value + support.spirit, base);
  return Math.round(total * supports.reduce((multiplier, support) => multiplier * (1 + support.reservationMultiplier / 100), 1));
}

function matchesTypes(expression: string[], hasType: (type: string) => boolean): boolean {
  const stack: boolean[] = [];
  for (const token of expression) {
    if (token === 'NOT') stack.push(!stack.pop());
    else if (token === 'AND' || token === 'OR') {
      const right = stack.pop(), left = stack.pop();
      stack.push(Boolean(token === 'AND' ? left && right : left || right));
    } else stack.push(hasType(token));
  }
  return stack.some(Boolean);
}

function supportsTypes(skill: BuildGem, support: BuildSupportGem, types: Set<string>): boolean {
  return !skill.cannotBeSupported && !(support.gemsOnly && skill.granted) &&
    !matchesTypes(support.excludes, type => types.has(type)) &&
    (!support.requires.length || matchesTypes(support.requires, type =>
      types.has(type) || (!support.ignoreMinionTypes && skill.minionTypes.includes(type))));
}

/** Some supports add a type consumed by another support. Require a valid order and
 * recheck exclusions after all types are known. */
export function validBuildSupportGems(skill: BuildGem, ids: readonly string[]): boolean {
  if (ids.length > maxBuildSupportGems) return false;
  const supports = ids.map(buildSupportGem);
  if (supports.some(support => !support) || new Set(supports.map(support => support?.family)).size !== ids.length) return false;
  const pending = supports as BuildSupportGem[];
  const types = new Set(skill.types);
  while (pending.length) {
    const index = pending.findIndex(support => supportsTypes(skill, support, types));
    if (index < 0) return false;
    for (const type of pending.splice(index, 1)[0]!.adds) types.add(type);
  }
  return ids.every(id => {
    const support = buildSupportGem(id)!;
    const otherTypes = new Set([...skill.types, ...ids.filter(other => other !== id).flatMap(other => buildSupportGem(other)!.adds)]);
    return supportsTypes(skill, support, otherTypes);
  });
}

export function upgradedBuildSupports(support: BuildSupportGem): BuildSupportGem[] {
  if (!support.tier) return [];
  return buildSupportGems.filter(candidate => candidate.family === support.family && candidate.tier > support.tier)
    .sort((a, b) => a.tier - b.tier);
}
