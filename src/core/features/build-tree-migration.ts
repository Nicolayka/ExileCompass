import { validBuildProfile, type BuildProfile } from './build-profile';
import { availableBuildNode, buildNodeConstraintsMet, buildRoots, buildTree, isBuildJewelSocket, reachableBuildNodes, weaponSetCount } from './build-tree';

export const previousBuildTreeVersion = 'ggg-765bcfa6f95d';
export const retiredBuildTreeNodes = { '18849': 'shaperOfWinter', '27417': 'prosperosPact' } as const;
export type RetiredBuildTreeNode = keyof typeof retiredBuildTreeNodes;

/** Revalidate the existing routes on the new graph without spending any additional points. */
export function planBuildTreeMigration(profile: BuildProfile, assignments = profile.weaponSets ?? {}) {
  if (profile.treeVersion !== previousBuildTreeVersion) return undefined;
  const { classId, ascendancyId } = profile;
  const roots = new Set(buildRoots(classId, ascendancyId));
  const usable = (id: string) => !Object.hasOwn(retiredBuildTreeNodes, id) && !roots.has(id) &&
    availableBuildNode(id, classId, ascendancyId) && (!buildTree.nodes[id]?.isGenericAttribute || !!profile.attributes[id]);
  let nodes = profile.nodes.filter(usable);
  let count: number;
  const variants = profile.variants ?? {};
  const compatibleVariants = Object.fromEntries(Object.entries(variants)
    .filter(([id, value]) => buildTree.nodes[id]?.variantEffects?.some(entry => entry.effect === value)));
  do {
    count = nodes.length;
    const sets = weaponSetCount({ nodes });
    const passes = [0, ...Array.from({ length: sets }, (_, index) => index + 1)];
    const reached = passes.map(set => reachableBuildNodes(nodes.filter(id => !assignments[id] || assignments[id] === set), classId, ascendancyId));
    nodes = nodes.filter(id => buildNodeConstraintsMet(id, nodes, compatibleVariants) &&
      (assignments[id] ? reached[assignments[id]]?.has(id) : reached.every(set => set.has(id))));
  } while (nodes.length < count);
  const selected = new Set(nodes);
  const byAllocation = <T>(entries: Readonly<Record<string, T>>) =>
    Object.fromEntries(Object.entries(entries).filter(([id]) => selected.has(id)));
  const migrated: BuildProfile = {
    ...profile,
    treeVersion: buildTree.version,
    nodes,
    attributes: byAllocation(profile.attributes),
    weaponSets: byAllocation(assignments),
    ...(profile.variants && { variants: byAllocation(compatibleVariants) }),
    ...(profile.jewels && { jewels: Object.fromEntries(Object.entries(profile.jewels).filter(([id]) => isBuildJewelSocket(id))) }),
  };
  if (!validBuildProfile(migrated)) return undefined;
  return {
    profile: migrated,
    refunded: profile.nodes.filter(id => !selected.has(id)),
    detachedJewels: Object.keys(profile.jewels ?? {}).filter(id => !isBuildJewelSocket(id)),
  };
}
