import snapshot from '../../../data/build-tree.json';

export type BuildAttribute = 'str' | 'dex' | 'int';
export type BuildTreeNode = {
  name: string;
  icon?: string;
  connections?: { to: string; orbit: number; orbitX: number; orbitY: number }[];
  stats?: string[];
  x: number;
  y: number;
  links: string[];
  ascendancyId?: string;
  isAscendancyStart?: boolean;
  isGenericAttribute?: boolean;
  isNotable?: boolean;
  isFree?: boolean;
  isKeystone?: boolean;
  isJewelSocket?: boolean;
  classStartIndex?: number[];
  unlockConstraint?: { nodes: number[] };
  hideConnection?: boolean;
  isMultipleChoice?: boolean;
  isMultipleChoiceVariant?: boolean;
  variantEffects?: { effect: number }[];
  isMultipleChoiceOption?: boolean;
  multipleChoiceParent?: number;
  grantedPassivePoints?: number;
  special: boolean;
};
export type BuildClass = {
  id: string;
  name: string;
  root: string;
  attributes: Record<BuildAttribute, number>;
  overrides: Record<string, number>;
  ascendancies: { id: string; name: string; root: string; overrides: Record<string, number>; portraitIndex: number; offsetX: number; offsetY: number }[];
};
export const buildTree = snapshot as unknown as {
  version: string;
  source: string;
  retrieved: string;
  sha256: string;
  classes: BuildClass[];
  nodes: Record<string, BuildTreeNode>;
  overrides: Record<string, { name: string; stats: string[]; icon?: string }>;
  pob27ChangedNodes: string[];
  pob27ChangedOverrides: number[];
  pob27NewLinks: [string, string][];
};

export function plainTreeText(text: string): string {
  return text.replace(/\[([^\]|]+)(?:\|([^\]]+))?\]/gu, (_, key: string, label?: string) => label ?? key);
}

export function buildClass(id: string): BuildClass {
  const entry = buildTree.classes.find(candidate => candidate.id === id);
  if (!entry) throw Error('build.invalidClass');
  return entry;
}

export function buildNode(id: string, classId: string, ascendancyId: string, variants: Record<string, number> = {}): BuildTreeNode | undefined {
  const node = buildTree.nodes[id];
  if (!node) return undefined;
  const character = buildClass(classId);
  const ascendancy = character.ascendancies.find(entry => entry.id === ascendancyId);
  const variant = node.variantEffects?.some(entry=>entry.effect===variants[id]) ? variants[id] : undefined;
  const override = variant ?? ascendancy?.overrides[id] ?? character.overrides[id];
  const effect = override === undefined ? undefined : buildTree.overrides[String(override)];
  return effect ? { ...node, ...effect } : node;
}

export function ascendancyTreeId(classId: string, ascendancyId: string): string {
  const entry = buildClass(classId).ascendancies.find(ascendancy => ascendancy.id === ascendancyId);
  return entry ? buildTree.nodes[entry.root]?.ascendancyId ?? entry.id : '';
}

export function availableBuildNode(id: string, classId: string, ascendancyId: string): boolean {
  const node = buildTree.nodes[id];
  if (!node) return false;
  if (node.classStartIndex) return node.classStartIndex.includes(Number(classId));
  return !node.ascendancyId || node.ascendancyId === ascendancyTreeId(classId, ascendancyId);
}

export function buildRoots(classId: string, ascendancyId: string): string[] {
  const character = buildClass(classId);
  const ascendancy = character.ascendancies.find(entry => entry.id === ascendancyId);
  return [character.root, ...(ascendancy?.root ? [ascendancy.root] : [])];
}

function sameTree(a: string, b: string): boolean {
  return buildTree.nodes[a]?.ascendancyId === buildTree.nodes[b]?.ascendancyId;
}

const pathSeeker = 16433;
function isPathSeekerChoice(id: string): boolean {
  return buildTree.nodes[id]?.multipleChoiceParent === pathSeeker;
}
function canTraverseBuildLink(from: string, to: string): boolean {
  return sameTree(from, to) || (isPathSeekerChoice(from) && !buildTree.nodes[to]?.ascendancyId);
}
export function validBuildPathChoice(nodes: string[]): boolean {
  return nodes.filter(isPathSeekerChoice).length <= 1;
}
export function grantedBuildPassivePoints(nodes: readonly string[]): number {
  return nodes.reduce((points, id) => points + (buildTree.nodes[id]?.grantedPassivePoints ?? 0), 0);
}

export function isBuildJewelSocket(id: string): boolean {
  const node = buildTree.nodes[id];
  return Boolean(node?.isJewelSocket && plainTreeText(node.name) === 'Jewel Socket' && !node.stats?.length);
}

const placeholderAlternatives = new Map<string,string[]>(Object.entries(buildTree.nodes).filter(([id,node])=>node.icon?.endsWith('/MasteryBlank.png') && !isBuildJewelSocket(id)).map(([id,node])=>[
  id, Object.entries(buildTree.nodes).filter(([,other])=>other.unlockConstraint && other.ascendancyId===node.ascendancyId && Math.hypot(other.x-node.x,other.y-node.y)<2).map(([other])=>other),
]));
export function buildVariantSource(id: string): string | undefined {
  if (!placeholderAlternatives.has(id)) return undefined;
  const choices = buildTree.nodes[id]!.links.filter(link => buildTree.nodes[link]?.variantEffects?.length);
  return choices.length === 1 ? choices[0] : undefined;
}
export function buildNodeConstraintsMet(id: string, selected: string[], variants: Record<string, number> = {}): boolean {
  const constraint = buildTree.nodes[id]?.unlockConstraint;
  if (!constraint) return Boolean(buildTree.nodes[id]);
  const active = new Set([...selected.map(Number), ...Object.entries(variants).filter(([parent])=>selected.includes(parent)).map(([,effect])=>effect)]);
  return constraint.nodes.every(required=>active.has(required));
}
export function buildNodeVisible(id: string, selected: string[], variants: Record<string, number> = {}): boolean {
  if (!buildTree.nodes[id]) return false;
  if (placeholderAlternatives.has(id)) return !placeholderAlternatives.get(id)!.some(alternative=>buildNodeConstraintsMet(alternative,selected,variants));
  return selected.includes(id) || buildNodeConstraintsMet(id,selected,variants);
}
/** Already allocated legacy nodes stay inspectable; blank placeholders are never new allocations. */
export function buildNodeUnlocked(id: string, selected: string[], variants: Record<string, number> = {}): boolean {
  const node = buildTree.nodes[id];
  return Boolean(node && (selected.includes(id) || ((!node.icon?.endsWith('/MasteryBlank.png') || isBuildJewelSocket(id)) && buildNodeVisible(id,selected,variants) && buildNodeConstraintsMet(id,selected,variants))));
}

/** Find a shortest path from any allocated node in the same tree. */
export function buildNodePath(selected: string[], target: string, classId: string, ascendancyId: string, includeStart = false, variants: Record<string, number> = {}, excluded?: ReadonlySet<string>): string[] | null {
  if (!availableBuildNode(target, classId, ascendancyId) || !buildNodeUnlocked(target, selected, variants)) return null;
  if (isPathSeekerChoice(target) && selected.some(id => id !== target && isPathSeekerChoice(id))) return null;
  const starts = [...buildRoots(classId, ascendancyId), ...selected].filter(id =>
    sameTree(id, target) || (isPathSeekerChoice(id) && !buildTree.nodes[target]?.ascendancyId));
  const queue = [...starts];
  const previous = new Map<string, string | null>(starts.map(id => [id, null]));
  for (let cursor = 0; cursor < queue.length; cursor++) {
    const id = queue[cursor]!;
    if (id === target) {
      const path: string[] = [];
      let current: string | null = target;
      while (current !== null) { path.unshift(current); current = previous.get(current) ?? null; }
      return includeStart ? path : path.filter(node => !starts.includes(node));
    }
    for (const next of buildTree.nodes[id]!.links) {
      if (excluded?.has(next) || previous.has(next) || !canTraverseBuildLink(id, next) || !availableBuildNode(next, classId, ascendancyId) || !buildNodeUnlocked(next, selected, variants)) continue;
      previous.set(next, id);
      queue.push(next);
    }
  }
  return null;
}

export function reachableBuildNodes(selected: string[], classId: string, ascendancyId: string): Set<string> {
  const roots = buildRoots(classId, ascendancyId);
  const allowed = new Set([...roots, ...selected]);
  const reached = new Set(roots);
  const queue = [...roots];
  for (let cursor = 0; cursor < queue.length; cursor++) {
    const id = queue[cursor]!;
    for (const next of buildTree.nodes[id]?.links ?? []) {
      if (allowed.has(next) && !reached.has(next) && canTraverseBuildLink(id, next)) { reached.add(next); queue.push(next); }
    }
  }
  return reached;
}
export function connectedBuildNodes(selected: string[], classId: string, ascendancyId: string): boolean {
  const reached = reachableBuildNodes(selected, classId, ascendancyId);
  return validBuildPathChoice(selected) && selected.every(id => availableBuildNode(id, classId, ascendancyId) && reached.has(id));
}

export const manifoldMasterId = '50042';
export function weaponSetCount(profile: { nodes: readonly string[] }): 2 | 3 {
  return profile.nodes.includes(manifoldMasterId) ? 3 : 2;
}

export type WeaponSetId = 1 | 2 | 3;
export function disconnectedWeaponSetNodes(
  nodes: string[], classId: string, ascendancyId: string, assignments: ReadonlyMap<string, WeaponSetId>,
): string[] {
  if (!assignments.size) return [];
  const setCount = weaponSetCount({ nodes });
  const disconnected = new Set(nodes.filter(id => (assignments.get(id) ?? 0) > setCount));
  // Pass zero requires shared nodes to remain reachable without a weapon set.
  for (let set = 0; set <= setCount; set++) {
    const active = nodes.filter(id => !assignments.has(id) || assignments.get(id) === set);
    const reached = reachableBuildNodes(active, classId, ascendancyId);
    for (const id of active) {
      if (!reached.has(id)) disconnected.add(id);
    }
  }
  return nodes.filter(id => disconnected.has(id));
}

export function buildPointUsage(selected: string[], weaponSets?: Readonly<Record<string, 1 | 2 | 3>>) {
  const passiveNodes = selected.filter(id => !buildTree.nodes[id]?.ascendancyId && !buildTree.nodes[id]?.isFree);
  const counts: [number, number, number, number] = [0, 0, 0, 0];
  for (const id of passiveNodes) counts[weaponSets?.[id] ?? 0]++;
  return {
    passive: counts[0] + Math.max(counts[1], counts[2], counts[3]),
    shared: counts[0],
    weaponSets: [counts[1], counts[2], counts[3]] as const,
    ascendancy: selected.filter(id => Boolean(buildTree.nodes[id]?.ascendancyId) && !buildTree.nodes[id]?.isFree && !isPathSeekerChoice(id)).length,
  };
}

export function weaponSetPointBalance(
  usage: Pick<ReturnType<typeof buildPointUsage>, 'shared' | 'weaponSets'>,
  passiveBudget: number,
  quota: number,
) {
  const spendLimit = Math.max(0, Math.min(quota, passiveBudget - usage.shared));
  return usage.weaponSets.map(used => ({
    used,
    quota,
    remaining: Math.max(0, quota - used),
    spendable: Math.max(0, spendLimit - used),
    overspent: used > spendLimit,
  }));
}
