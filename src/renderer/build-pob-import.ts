import { buildPassiveBudget, newBuildProfile, validBuildProfile, validBuildEquipment, type BuildGearSlot, type BuildProfile } from '../core/features/build-profile';
import { availableBuildNode, buildPointUsage, buildRoots, buildTree, connectedBuildNodes } from '../core/features/build-tree';
import { buildGemFromPob, buildGemLevel, catalogBuildSkill } from '../core/features/build-gems';
import { supportFromPob, uniqueBuildSupport, validBuildSupportGems } from '../core/features/build-support-gems';
import { importPobWeaponItem } from '../core/features/build-pob-weapon-item';

export function editablePobGems(doc: Document) {
  const skills = doc.querySelector('Skills');
  const skillSets = Array.from(skills?.querySelectorAll(':scope > SkillSet') ?? []);
  const active = skillSets.find(set => set.getAttribute('id') === (skills?.getAttribute('activeSkillSet') ?? '1')) ?? skillSets[0] ?? skills;
  return Array.from(active?.querySelectorAll(':scope > Skill > Gem') ?? []).filter(gem =>
    gem.getAttribute('enabled') !== 'false' && gem.closest('Skill')?.getAttribute('enabled') !== 'false');
}
import { importBuildJewel, isBuildJewelSocket } from '../core/features/build-jewels';
import { connectedWeaponSets, importedWeaponSets } from './build-pob-weapon-sets';
import { previousBuildTreeVersion } from '../core/features/build-tree-migration';
export type BuildImportPreview = { profile: BuildProfile; warnings: string[] };
/** Parse data only. XML is never inserted into the DOM or interpreted as markup. */
export function importPobBuild(xml: string, id: string): BuildImportPreview {
  if (xml.length > 500000) throw Error('build.importTooLarge');
  if (/<!DOCTYPE|<!ENTITY/iu.test(xml)) throw Error('build.importInvalid');
  const doc = new DOMParser().parseFromString(xml, 'application/xml');
  if (doc.querySelector('parsererror') || doc.documentElement.tagName !== 'PathOfBuilding2') throw Error('build.importInvalid');
  const build = doc.querySelector('Build'), tree = doc.querySelector('Tree');
  if (!build || !tree) throw Error('build.importInvalid');
  const specs = Array.from(tree.querySelectorAll('Spec'));
  const active = Number(tree.getAttribute('activeSpec') ?? 1);
  const spec = specs[active - 1];
  if (!spec) throw Error('build.importInvalid');
  const character = buildTree.classes.find(entry => entry.name === build.getAttribute('className'));
  if (!character) throw Error('build.importInvalid');
  const profile = newBuildProfile(id, (spec.getAttribute('title') || character.name).slice(0, 80));
  profile.importSource = { kind: 'pob2', xml };
  profile.classId = character.id;
  const ascName = build.getAttribute('ascendClassName');
  const ascendancy = character.ascendancies.find(entry => entry.name === ascName);
  if (ascName && ascName !== 'None' && !ascendancy) throw Error('build.importInvalid');
  profile.ascendancyId = ascendancy?.id ?? '';
  const level = Number(build.getAttribute('level'));
  if (!Number.isInteger(level) || level < 1 || level > 100) throw Error('build.importInvalid');
  profile.level = level;
  const warnings = ['build.importPobScope'];
  const roots = buildRoots(profile.classId, profile.ascendancyId);
  const ids = [...new Set((spec.getAttribute('nodes') ?? '').split(',').map(value => value.trim()).filter(Boolean))].filter(node => !roots.includes(node));
  if (ids.length > 200) throw Error('build.importInvalid');
  const knownOldTree = ids.includes('18849') && profile.ascendancyId === 'Sorceress1' &&
    ids.every(node => node === '18849' || availableBuildNode(node, profile.classId, profile.ascendancyId));
  if (!knownOldTree && (ids.some(node => !availableBuildNode(node, profile.classId, profile.ascendancyId)) || !connectedBuildNodes(ids, profile.classId, profile.ascendancyId))) {
    warnings.push('build.importTreeSkipped');
  } else {
    if (knownOldTree) {
      profile.treeVersion = previousBuildTreeVersion;
      warnings.push('build.treeMismatch');
    }
    profile.nodes = ids;
    for (const node of ids.filter(node => buildTree.nodes[node]?.isGenericAttribute)) profile.attributes[node] = 'str';
    const attributeOverride=spec.querySelector('Overrides > AttributeOverride');
    for (const attr of ['str','dex','int'] as const) for (const node of (attributeOverride?.getAttribute(attr+'Nodes')??'').split(',')) {
      if (profile.attributes[node]) profile.attributes[node]=attr;
    }
    if (Object.keys(profile.attributes).length && !attributeOverride) warnings.push('build.importAttributes');
    const variants: Record<string,number>={};
    for (const override of Array.from(spec.querySelectorAll('Overrides > VariantOverride'))) {
      const node=override.getAttribute('nodeId')??'',effect=Number(override.getAttribute('effectId'));
      if(ids.includes(node)&&buildTree.nodes[node]?.variantEffects?.some(entry=>entry.effect===effect))variants[node]=effect;
    }
    if(Object.keys(variants).length)profile.variants=variants;
    const sets = importedWeaponSets(profile);
    if (sets.size) {
      if (knownOldTree || connectedWeaponSets(profile, ids, sets)) profile.weaponSets = Object.fromEntries(sets);
      else { profile.weaponSets = {}; warnings.push('build.importWeaponSetsSkipped'); }
    }
    const usage = buildPointUsage(ids.filter(id => id !== '18849'), profile.weaponSets);
    profile.passivePoints = Math.max(buildPassiveBudget(profile), usage.passive);
    profile.ascendancyPoints = usage.ascendancy + Number(knownOldTree);
    if (profile.ascendancyPoints > 8) throw Error('build.importInvalid');
    warnings.push('build.importBudget');
  }
  const itemSets = Array.from(doc.querySelectorAll('Items > ItemSet'));
  const itemSet = itemSets.find(set => set.getAttribute('id') === doc.querySelector('Items')?.getAttribute('activeItemSet')) ?? itemSets[0];
  const items = new Map(Array.from(doc.querySelectorAll('Items > Item')).map(item => [item.getAttribute('id'), item.textContent?.trim()]));
  const slots: Record<string, BuildGearSlot> = { Helmet: 'helmet', 'Body Armour': 'body', Gloves: 'gloves', Boots: 'boots', Belt: 'belt', Amulet: 'amulet', 'Ring 1': 'ring1', 'Ring 2': 'ring2', 'Weapon 1': 'weapon1', 'Weapon 2': 'weapon2' };
  const alternateSlots = new Map<string, { set: 2 | 3; hand: 'weapon1' | 'weapon2' }>([
    ['Weapon 1 Swap', { set: 2, hand: 'weapon1' }], ['Weapon 2 Swap', { set: 2, hand: 'weapon2' }],
    ['Weapon 1 Set 3', { set: 3, hand: 'weapon1' }], ['Weapon 2 Set 3', { set: 3, hand: 'weapon2' }],
  ]);
  let skippedItems = false;
  for (const slot of Array.from(itemSet?.querySelectorAll(':scope > Slot') ?? doc.querySelectorAll('Items > Slot'))) {
    const name = slot.getAttribute('name') ?? '';
    const alternate = alternateSlots.get(name);
    const target = alternate?.hand ?? slots[name];
    const itemId = slot.getAttribute('itemId');
    if (!itemId || itemId === '0') continue;
    const raw = items.get(itemId);
    const item = raw && (target === 'weapon1' || target === 'weapon2') ? importPobWeaponItem(raw) : raw;
    if (!target || !item || !validBuildEquipment(target, item)) { skippedItems = true; continue; }
    if (alternate) {
      const sets = profile.weaponLoadouts ??= {};
      (sets[alternate.set] ??= {})[alternate.hand] = item;
    } else profile.gear[target] = item;
  }
  if (skippedItems) warnings.push('build.importItemsSkipped');
  let skippedJewels = false;
  for (const socket of Array.from(spec.querySelectorAll(':scope > Sockets > Socket'))) {
    const id = socket.getAttribute('nodeId') ?? '';
    const itemId = socket.getAttribute('itemId');
    if (!itemId || itemId === '0') continue;
    const raw = items.get(itemId);
    const jewel = raw && profile.nodes.includes(id) && isBuildJewelSocket(id) ? importBuildJewel(raw) : undefined;
    if (jewel) (profile.jewels ??= {})[id] = jewel;
    else skippedJewels = true;
  }
  if (skippedJewels) warnings.push('build.jewel.importSkipped');
  let skippedSkills = false;
  const seen = new Set<string>();
  const gems = editablePobGems(doc);
  const usedUniqueSupports = new Set<string>();
  const supportEntry = (element: Element) => supportFromPob(element.getAttribute('skillId'), element.getAttribute('nameSpec'));
  for (const gem of gems) {
    if (supportEntry(gem)) continue;
    const level = Number(gem.getAttribute('level'));
    const entry = buildGemFromPob(gem.getAttribute('skillId'), gem.getAttribute('nameSpec'));
    if (entry && buildGemLevel(entry, level) && profile.skills.length < 12 && !seen.has(entry.id)) {
      const quality = Number(gem.getAttribute('quality') ?? 0);
      const skill = catalogBuildSkill(entry, entry.id.toLowerCase(), level);
      if (Number.isInteger(quality) && quality > 0 && quality <= 100) skill.quality = quality;
      const supports = gems.filter(other => other.parentElement === gem.parentElement).flatMap(other => supportEntry(other) ?? []);
      const available = supports.filter(support => !usedUniqueSupports.has(support.id));
      const ids = available.map(support => support.id);
      if (ids.length && validBuildSupportGems(entry, ids)) {
        skill.supportGemIds = ids;
        available.filter(uniqueBuildSupport).forEach(support => usedUniqueSupports.add(support.id));
      } else if (ids.length) skippedSkills = true;
      if (supports.length !== available.length) skippedSkills = true;
      profile.skills.push(skill); seen.add(entry.id);
    } else skippedSkills = true;
  }
  if (skippedSkills) warnings.push('build.importSkillsSkipped');
  if (!validBuildProfile(profile)) throw Error('build.importInvalid');
  return { profile, warnings };
}
