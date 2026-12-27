import type { BuildProfile } from '../core/features/build-profile';
import { buildNodePath, buildTree, disconnectedWeaponSetNodes, manifoldMasterId, weaponSetCount, type WeaponSetId } from '../core/features/build-tree';
export { manifoldMasterId, weaponSetCount, type WeaponSetId };

/** Бесплатное оружейное мастерство — узел возвышения, который игра просит назначить на набор. */
export function isWeaponMastery(id: string): boolean {
  const node = buildTree.nodes[id];
  return Boolean(node?.isFree && /^Weapon Mastery:/.test(node.name ?? '') && node.links?.includes(manifoldMasterId));
}

export function importedWeaponSets(profile: BuildProfile): Map<string, WeaponSetId> {
  const xml = profile.importSource?.xml;
  const sets = new Map<string, WeaponSetId>();
  if (profile.weaponSets) return new Map(Object.entries(profile.weaponSets));
  if (!xml || !profile.nodes.length || /<!DOCTYPE|<!ENTITY/iu.test(xml)) return sets;
  const tree = new DOMParser().parseFromString(xml, 'application/xml').querySelector('Tree');
  const spec = tree?.querySelectorAll('Spec')[Number(tree.getAttribute('activeSpec') ?? 1) - 1];
  if (!spec) return sets;
  const allocated = new Set(profile.nodes);
  for (const set of [1, 2, 3] as const) {
    for (const id of (spec.querySelector(':scope > WeaponSet' + set)?.getAttribute('nodes') ?? '').split(',')) {
      const node = id.trim();
      if (allocated.has(node)) sets.set(node, set);
    }
  }
  return sets;
}

/**
 * Назначать набор можно обычным пассивкам и — если взят Manifold Master — бесплатным оружейным
 * мастерствам. Прочие узлы возвышения, ключевые и гнёзда самоцветов набору не назначаются.
 */
export function canAssignWeaponSet(id: string, profile?: Pick<BuildProfile, 'nodes'>): boolean {
  const node = buildTree.nodes[id];
  if (!node || node.isAscendancyStart || node.isKeystone || node.isJewelSocket) return false;
  if (isWeaponMastery(id)) return Boolean(profile?.nodes.includes(manifoldMasterId));
  return !node.ascendancyId;
}

/** По правилам игры на каждый набор выбирается одно бесплатное оружейное мастерство. */
export function masterySetAvailable(profile: BuildProfile, id: string, set: WeaponSetId): boolean {
  if (set > weaponSetCount(profile)) return false;
  if (!isWeaponMastery(id)) return true;
  const sets = importedWeaponSets(profile);
  return ![...sets].some(([node, value]) => node !== id && isWeaponMastery(node) && value === set);
}

export function connectedWeaponSets(profile: BuildProfile, nodes: string[], sets: ReadonlyMap<string, WeaponSetId>): boolean {
  return disconnectedWeaponSetNodes(nodes, profile.classId, profile.ascendancyId, sets).length === 0;
}
export function weaponSetAllocationPath(profile: BuildProfile, id: string, set: WeaponSetId, sets: ReadonlyMap<string, WeaponSetId>, includeStart = false) {
  if (set > weaponSetCount(profile) || !canAssignWeaponSet(id, profile) || buildTree.nodes[id]?.ascendancyId) return null;
  const active = profile.nodes.filter(node => !sets.has(node) || sets.get(node) === set);
  const activeNodes = new Set(active);
  const excluded = new Set([...sets].filter(([, assigned]) => assigned !== set).map(([node]) => node));
  for (const [node, data] of Object.entries(buildTree.nodes)) {
    if (!activeNodes.has(node) && (data.isKeystone || data.isJewelSocket || data.ascendancyId)) excluded.add(node);
  }
  return buildNodePath(active, id, profile.classId, profile.ascendancyId, includeStart, profile.variants, excluded);
}
