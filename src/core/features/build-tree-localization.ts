import russian from '../../../data/build-tree.ru.json';
import { ascendancyTreeId, buildClass, buildTree, buildNode, buildNodeVisible, plainTreeText, type BuildTreeNode } from './build-tree';
import type { Lang } from '../../shared/types';
import type { BuildProfile } from './build-profile';
type Text = { name: string; stats: string[] };
const ru = russian as { nodes: Record<string, Text>; overrides: Record<string, Text> };
/** Display only: calculation stats, IDs and snapshot identity remain the original export. */
export function localizedBuildNode(id: string, classId: string, ascendancyId: string, language: Lang, variants: Record<string, number> = {}): BuildTreeNode | undefined {
 const node = buildNode(id, classId, ascendancyId, variants);
 if (!node || language !== 'ru') return node;
 const character = buildClass(classId);
 const ascendancy = character.ascendancies.find(entry=>entry.id===ascendancyId);
 const variant = node.variantEffects?.some(entry=>entry.effect===variants[id]) ? variants[id] : undefined;
 const override = variant ?? ascendancy?.overrides[id] ?? character.overrides[id];
 const text = override === undefined ? ru.nodes[id] : ru.overrides[String(override)];
 return text ? {...node, ...text} : node;
}

export function localizedBuildVariant(effect: number, language: Lang): Text | undefined {
 return language==='ru' ? ru.overrides[String(effect)] : buildTree.overrides[String(effect)];
}

export function ascendancySkillGrants(profile: BuildProfile, language: Lang) {
 const grant = language === 'ru' ? /^Дарует умение:\s*(.+)$/u : /^Grants Skill:\s*(.+)$/u;
 if (profile.treeVersion !== buildTree.version) return [];
 return buildClass(profile.classId).ascendancies.flatMap(ascendancy => {
  const treeId = ascendancyTreeId(profile.classId, ascendancy.id);
  return Object.entries(buildTree.nodes).filter(([id, node]) => node.ascendancyId === treeId &&
   buildNodeVisible(id, profile.nodes, profile.variants)).flatMap(([id]) => {
   const display = localizedBuildNode(id, profile.classId, ascendancy.id, language, profile.variants);
   return (display?.stats ?? []).flatMap(line => {
    const skill = grant.exec(plainTreeText(line))?.[1]?.replace(/<[^>]+>\{([^}]+)\}/gu, '$1');
    return skill ? [{
     id, skill, node: plainTreeText(display!.name), ascendancy: ascendancy.id,
     allocated: profile.ascendancyId === ascendancy.id && profile.nodes.includes(id),
    }] : [];
   });
  });
 });
}
