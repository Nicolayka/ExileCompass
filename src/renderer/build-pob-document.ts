import type { BuildProfile, BuildGearSlot } from '../core/features/build-profile';
import { validBuildProfile } from '../core/features/build-profile';
import { buildTree } from '../core/features/build-tree';
import { fireballSkill } from '../core/features/build-skills';
import { editablePobGems, importPobBuild } from './build-pob-import';
import { buildGem, buildGemFromPob, buildGemLevel, catalogBuildSkill } from '../core/features/build-gems';
import { buildSupportGem, supportFromPob } from '../core/features/build-support-gems';
import type { Pob2Request } from '../shared/pob2';

/** Preserve sections the partial editor cannot represent. Replace only edited sections. */
export function buildPobDocument(profile: BuildProfile): { request: Pob2Request; warnings: string[] } {
 if (!validBuildProfile(profile)) throw Error('build.invalidProfile');
 const allocatedNodes = new Set(profile.nodes);
 if (buildTree.pob27ChangedNodes.some(id => allocatedNodes.has(id)) ||
   Object.values(profile.variants ?? {}).some(effect => buildTree.pob27ChangedOverrides.includes(effect)) ||
   buildTree.pob27NewLinks.some(([from, to]) => allocatedNodes.has(from) && allocatedNodes.has(to))) {
  throw Error('pob2.patchTreeUnsupported');
 }
 const original = profile.importSource?.xml;
 const baseline = original ? importPobBuild(original, profile.id).profile : undefined;
 const doc = new DOMParser().parseFromString(original ?? '<PathOfBuilding2><Build/><Tree activeSpec="1"><Spec/></Tree><Skills/><Items/><Config/></PathOfBuilding2>', 'application/xml');
 const root = doc.documentElement;
 const section = (name: string) => {
  let element = Array.from(root.children).find(child => child.tagName === name);
  if (!element) { element = doc.createElementNS(null,name); root.appendChild(element); }
  return element;
 };
 const add = (parent: Element, name: string, attrs: Record<string,string|number>) => {
  const element = doc.createElementNS(null,name); for (const [key,value] of Object.entries(attrs)) element.setAttribute(key,String(value)); parent.appendChild(element); return element;
 };
 const changed = (keys: (keyof BuildProfile)[]) => !baseline || keys.some(key =>
  JSON.stringify(key === 'weaponSets' && profile.weaponSets === undefined ? baseline.weaponSets : profile[key]) !== JSON.stringify(baseline[key]));
 const character = buildTree.classes.find(entry => entry.id === profile.classId)!;
 const ascendancy = character.ascendancies.find(entry => entry.id === profile.ascendancyId);
 const build = section('Build');
 if(original && build.getAttribute('targetVersion') && build.getAttribute('targetVersion')!=='0_1')throw Error('pob2.targetUnsupported');
 // Engine format version and passive tree version are different identifiers.
 build.setAttribute('targetVersion','0_1');
 build.setAttribute('level',String(profile.level));
 build.setAttribute('className',character.name);
 build.setAttribute('ascendClassName',ascendancy?.name ?? 'None');
 if (changed(['nodes','attributes','variants','weaponSets','classId','ascendancyId','treeVersion'])) {
  if (profile.treeVersion !== buildTree.version) throw Error('build.treeMismatch');
  const tree = section('Tree');
  const spec = tree.querySelectorAll('Spec')[Number(tree.getAttribute('activeSpec') ?? 1)-1];
  if (!spec) throw Error('build.importInvalid');
  for (const key of ['classId','ascendClassId','secondaryAscendClassId','masteryEffects','weaponSet1','weaponSet2']) spec.removeAttribute(key);
  spec.setAttribute('classInternalId',profile.classId); spec.setAttribute('ascendancyInternalId',profile.ascendancyId);
  spec.setAttribute('treeVersion','1_0'); spec.setAttribute('nodes',profile.nodes.join(','));
  const allocated = new Set(profile.nodes);
  for (const set of Array.from(spec.children).filter(element => /^WeaponSet\d+$/u.test(element.tagName))) {
   const retained = (set.getAttribute('nodes') ?? '').split(',').map(id => id.trim())
     .filter(id => allocated.has(id) && (profile.weaponSets === undefined || !/^WeaponSet[123]$/u.test(set.tagName)));
   if (retained.length) set.setAttribute('nodes', retained.join(','));
   else set.remove();
  }
  if (profile.weaponSets) {
   for (const set of [1, 2, 3] as const) {
    const nodes = profile.nodes.filter(id => profile.weaponSets?.[id] === set);
    if (nodes.length) add(spec, 'WeaponSet' + set, { nodes: nodes.join(',') });
   }
  }
  spec.querySelector('Overrides')?.remove();
  const overrides = add(spec,'Overrides',{});
  for (const [nodeId,effectId] of Object.entries(profile.variants ?? {})) add(overrides,'VariantOverride',{nodeId,effectId});
  add(overrides,'AttributeOverride',Object.fromEntries(['str','dex','int'].map(attr => [attr+'Nodes',Object.entries(profile.attributes).filter(([,value])=>value===attr).map(([id])=>id).join(',')])));
 }
 const warnings = ['pob2.scope'];
 if (baseline && JSON.stringify(profile.jewels ?? {}) !== JSON.stringify(baseline.jewels ?? {})) {
  throw Error('pob2.importedGearUnsupported');
 }
 if (profile.modifiers.length || profile.config?.conditions?.some(condition => condition.enabled)
     || profile.skills.some(skill => skill.modifiers.length || skill.supports?.length)) throw Error('pob2.manualUnsupported');
 if (changed(['gear', 'weaponLoadouts'])) {
  if (baseline) throw Error('pob2.importedGearUnsupported');
  const items = section('Items'); items.replaceChildren(); items.setAttribute('activeItemSet','1');
  const set = add(items,'ItemSet',{id:1,useSecondWeaponSet:'false'});
  const slots: Record<BuildGearSlot,string> = {helmet:'Helmet',body:'Body Armour',gloves:'Gloves',boots:'Boots',belt:'Belt',amulet:'Amulet',ring1:'Ring 1',ring2:'Ring 2',weapon1:'Weapon 1',weapon2:'Weapon 2'};
  const equipped: [string, string][] = Object.entries(profile.gear).map(([slot, text]) => [slots[slot as BuildGearSlot], text]);
  for (const [set, suffix] of [[2, ' Swap'], [3, ' Set 3']] as const) {
   const pair = profile.weaponLoadouts?.[set];
   if (pair?.weapon1) equipped.push(['Weapon 1' + suffix, pair.weapon1]);
   if (pair?.weapon2) equipped.push(['Weapon 2' + suffix, pair.weapon2]);
  }
  for (const [index,[slot,text]] of equipped.entries()) {
   if (!/^Rarity:/mu.test(text) || /[А-Яа-яЁё]/u.test(text)) throw Error('pob2.englishItems');
   const id=index+1; add(items,'Item',{id}).textContent=text.replace(/^Item Class:.*\r?\n/mu,'');
   add(set,'Slot',{name:slot,itemId:id});
  }
  const equippedJewels = Object.entries(profile.jewels ?? {}).filter(([id]) => profile.nodes.includes(id));
  if (equippedJewels.length) {
   const sockets = add(section('Tree').querySelector('Spec')!, 'Sockets', {});
   let itemId = equipped.length;
   for (const [nodeId, text] of equippedJewels) {
    if (!/^Item Class: Jewels/mu.test(text) || !/^Rarity:/mu.test(text) || /[А-Яа-яЁё]/u.test(text)) throw Error('pob2.englishItems');
    itemId++;
    add(items, 'Item', { id: itemId }).textContent = text.replace(/^Item Class:.*\r?\n/mu, '');
    add(sockets, 'Socket', { nodeId, itemId });
   }
  }
 }
 let expectedSkill: string | undefined;
 if (changed(['skills']) && baseline) {
  if (profile.skills.length !== baseline.skills.length) throw Error('pob2.importedSkillsUnsupported');
  const elements = editablePobGems(doc);
  for (const [index, skill] of profile.skills.entries()) {
   const before = baseline.skills[index]!;
   if (JSON.stringify(skill) === JSON.stringify(before)) continue;
   const gem = buildGem(before.gemId);
   if (!gem) throw Error('pob2.importedSkillsUnsupported');
   const intended = catalogBuildSkill(gem, before.id, skill.level, before);
   if (JSON.stringify({ ...intended, quality: skill.quality, supportGemIds: undefined }) !== JSON.stringify({ ...skill, quality: skill.quality, supportGemIds: undefined })) {
    throw Error('pob2.importedSkillsUnsupported');
   }
   const element = elements.find(entry => buildGemFromPob(entry.getAttribute('skillId'), entry.getAttribute('nameSpec'))?.id === gem.id &&
     buildGemLevel(gem, Number(entry.getAttribute('level'))));
   if (!element) throw Error('pob2.importedSkillsUnsupported');
   if (JSON.stringify(before.supportGemIds ?? []) !== JSON.stringify(skill.supportGemIds ?? [])) {
    const group = element.parentElement!;
    if (elements.filter(entry => entry.parentElement === group &&
      buildGemFromPob(entry.getAttribute('skillId'), entry.getAttribute('nameSpec'))).length !== 1) throw Error('pob2.importedSkillsUnsupported');
    const existing = elements.filter(entry => entry.parentElement === group).flatMap(entry => {
     const support = supportFromPob(entry.getAttribute('skillId'), entry.getAttribute('nameSpec'));
     return support ? [{ entry, id: support.id }] : [];
    });
    if (existing.some(({ id }) => !before.supportGemIds?.includes(id))) throw Error('pob2.importedSkillsUnsupported');
    for (const { entry } of existing) entry.remove();
    for (const id of skill.supportGemIds ?? []) {
     const support = buildSupportGem(id)!;
     add(group, 'Gem', { skillId: support.pobSkillId, nameSpec: support.names.en, level: 1, quality: 0, enabled: 'true' });
    }
   }
   element.setAttribute('level', String(skill.level));
   element.setAttribute('quality', String(skill.quality ?? 0));
  }
 } else if (changed(['skills'])) {
  if (profile.skills.length !== 1 || (profile.skills[0]?.gemId && profile.skills[0].gemId !== 'Fireball')) throw Error('pob2.oneSkill');
  const skill = profile.skills[0]!;
  if (skill.attack) throw Error('pob2.oneSkill');
  if (!skill.gemId) {
   let preset: ReturnType<typeof fireballSkill>;
   try { preset = fireballSkill(skill.id, skill.name, skill.level); } catch { throw Error('pob2.oneSkill'); }
   if (skill.minimum !== preset.minimum || skill.maximum !== preset.maximum || skill.castTime !== preset.castTime
       || skill.critChance !== preset.critChance || (skill.damageType ?? 'fire') !== 'fire' || skill.projectile === false) throw Error('pob2.oneSkill');
  }
  const skills = section('Skills'); skills.replaceChildren();
  const group = add(skills,'Skill',{mainActiveSkill:1,enabled:'true',slot:'Weapon 1'});
  add(group,'Gem',{skillId:'FireballPlayer',nameSpec:'Fireball',level:skill.level,quality:skill.quality ?? 0,enabled:'true'});
  for (const id of skill.supportGemIds ?? []) {
   const support = buildSupportGem(id)!;
   add(group, 'Gem', { skillId: support.pobSkillId, nameSpec: support.names.en, level: 1, quality: 0, enabled: 'true' });
  }
  build.setAttribute('mainSocketGroup','1'); expectedSkill='Fireball'; warnings.push('pob2.gemData');
 }
 const targetSettingsChanged = changed(['config']);
 if (changed(['elementalPenalty']) || (!baseline && changed(['skills'])) || targetSettingsChanged) {
  const config=section('Config');
  // An imported configuration can contain multiple named sets; do not overwrite it silently.
  if (baseline && config.querySelector('ConfigSet')) throw Error('pob2.configUnsupported');
  const input=(name:string,value:number)=>{config.querySelector(`Input[name="${name}"]`)?.remove();add(config,'Input',{name,number:value});};
  if (changed(['elementalPenalty'])) input('resistancePenalty',profile.elementalPenalty);
  if (!baseline || profile.config?.enemyResistances || profile.config?.enemyArmour !== undefined) {
   const resistances = profile.config?.enemyResistances;
   if (resistances?.fire !== undefined) input('enemyFireResist',resistances.fire);
   else if (!baseline && profile.skills.length===1) input('enemyFireResist',profile.skills[0]!.enemyResistance);
   for (const [type,name] of [['cold','enemyColdResist'],['lightning','enemyLightningResist'],['chaos','enemyChaosResist']] as const) {
    if (resistances?.[type] !== undefined) input(name,resistances[type]);
   }
   if (profile.config?.enemyArmour !== undefined) input('enemyArmour',profile.config.enemyArmour);
  }
 }
 const tree=section('Tree'),spec=tree.querySelectorAll('Spec')[Number(tree.getAttribute('activeSpec')??1)-1];
 const expectedNodes=(spec?.getAttribute('nodes')??'').split(',').map(id=>id.trim()).filter(Boolean);
 return { request:{xml:new XMLSerializer().serializeToString(doc),expectedClass:character.name,expectedNodes,...(expectedSkill?{expectedSkill}:{})}, warnings };
}
