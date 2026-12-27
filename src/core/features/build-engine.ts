import { parseItemString } from './price-check/item-parser';
import { firstNumber, meanDamage, propertyKey, weaponDamage } from './price-check/item-properties';
import { filterClass } from './filter-explain';
import { activeBuildGear, assertBuildProfile, buildGearForSet, type BuildDamageType, type BuildGearSlot, type BuildModifier, type BuildProfile, type BuildSkill, type BuildStat } from './build-profile';
import { buildClass, buildNode, buildNodeConstraintsMet, buildTree, plainTreeText, weaponSetCount } from './build-tree';
import { attackSupports, buildGem, buildGemWeapons, burnoutNodeId, catalogBuildSkill, effectiveBuildGemLevel, tsoathaNodeId, type BuildGem } from './build-gems';
import { buildSupportGem } from './build-support-gems';
import { isBuildJewelSocket, parseBuildJewel } from './build-jewels';
import { armourMultiplier, baseBlockCap, calculateHitDefence, maximumBlockCap } from './build-defence';

type BuildSource = { slot?: BuildGearSlot; nodeId?: string; lineIndex?: number; jewel?: boolean };
type AppliedModifier = BuildModifier & BuildSource;
export type BuildIssue = BuildSource & { source: string; text: string; reason: 'unsupported' | 'special' | 'itemRules' | 'bowPairing' };
export type BuildCalculation = { value: number; base: number; flat: number; increased: number; more: number; uncapped?: number; modifiers: AppliedModifier[]; formula: string;
  basis?: { stat: 'mana' | 'es'; maximum: number; percent: number }; minimum?: number;
  rounding?: { from: number; to: number; mode: 'nearest' | 'truncate' } };
type BuildResistance = { target: number; effective: number; penetration: BuildCalculation };
export type SkillCalculation = {
  attack?: {
    hitChance: number; weaponMultiplier: number; convertedPercent?: number; conversion?: 'lightning' | 'cold'; manaMultiplier: number;
    parts: { type: keyof typeof weaponDamageLabels | 'elemental'; damage: BuildCalculation; multiplier: number; resistance?: BuildResistance }[];
    tsoatha?: { state: 'inactive' | 'unknown' } | { state: 'active'; weaponLightning: number; added: number; hit: number; dps: number };
  };
  id: string; hit: number; casts: number; critChance: number; critBonus: number; dps: number;
  normalHit: number; criticalHit: number;
  damage: BuildCalculation; speed: BuildCalculation; critical: BuildCalculation; bonus: BuildCalculation;
  resistanceMultiplier: number; criticalMultiplier: number;
  resistance?: BuildResistance;
  formula: string; modifiers: AppliedModifier[];
};
export type BuildResult = { stats: Partial<Record<BuildStat, BuildCalculation>>; skills: SkillCalculation[]; issues: BuildIssue[];
  modifiers: BuildModifier[]; hitDefence: ReturnType<typeof calculateHitDefence>;
  rechargeDelay?: { seconds: number | null; baseSeconds: number; startRate: BuildCalculation } };

const targets: Record<string, BuildStat[]> = {
  'Strength': ['str'], 'Dexterity': ['dex'], 'Intelligence': ['int'], 'all Attributes': ['str', 'dex', 'int'],
  'Strength and Dexterity': ['str', 'dex'], 'Strength and Intelligence': ['str', 'int'], 'Dexterity and Intelligence': ['dex', 'int'],
  'maximum Life': ['life'], 'maximum Mana': ['mana'], 'maximum Energy Shield': ['es'], 'Energy Shield': ['es'],
  'Armour': ['armour'], 'Evasion Rating': ['evasion'], 'Global Evasion Rating': ['evasion'], 'Spirit': ['spirit'],
  'Armour and Evasion': ['armour', 'evasion'], 'Armour and Evasion Rating': ['armour', 'evasion'],
  'Armour and Energy Shield': ['armour', 'es'], 'Evasion and Energy Shield': ['evasion', 'es'],
  'Block Chance': ['blockChance'], 'Block chance': ['blockChance'], 'maximum Block chance': ['maxBlock'],
  'maximum Block Chance': ['maxBlock'], 'шансу блока': ['blockChance'], 'шанса блока': ['blockChance'],
  'максимуму шанса блока': ['maxBlock'],
  'Fire Resistance': ['fire'], 'Cold Resistance': ['cold'], 'Lightning Resistance': ['lightning'], 'Chaos Resistance': ['chaos'],
  'all Elemental Resistances': ['fire', 'cold', 'lightning'], 'all Resistances': ['fire', 'cold', 'lightning', 'chaos'],
  'maximum Fire Resistance': ['maxFire'], 'maximum Cold Resistance': ['maxCold'], 'maximum Lightning Resistance': ['maxLightning'],
  'maximum Chaos Resistance': ['maxChaos'], 'all Maximum Elemental Resistances': ['maxFire', 'maxCold', 'maxLightning'],
  'Damage': ['damage'], 'Physical Damage': ['physicalDamage'], 'Fire Damage': ['fireDamage'], 'Cold Damage': ['coldDamage'],
  'Lightning Damage': ['lightningDamage'], 'Chaos Damage': ['chaosDamage'], 'Elemental Damage': ['elementalDamage'], 'Spell Damage': ['spellDamage'],
  'Projectile Damage': ['projectileDamage'], 'Cast Speed': ['castSpeed'], 'Critical Hit Chance': ['critChance'],
  'Spell Critical Hit Chance': ['spellCritChance'], 'Critical Damage Bonus': ['critBonus'],
  'Attack Damage': ['attackDamage'], 'Attack Speed': ['attackSpeed'], 'Global Critical Hit Chance': ['critChance'],
  'Life Regeneration Rate': ['lifeRegen'], 'Life Regeneration rate': ['lifeRegen'],
  'Mana Regeneration Rate': ['manaRegen'], 'Mana Regeneration rate': ['manaRegen'],
  'Energy Shield Recharge Rate': ['esRecharge'], 'скорости регенерации здоровья': ['lifeRegen'],
  'скорости регенерации маны': ['manaRegen'], 'скорости перезарядки энергетического щита': ['esRecharge'],
  'урона от атак': ['attackDamage'], 'скорости атаки': ['attackSpeed'],
  'силе': ['str'], 'ловкости': ['dex'], 'интеллекту': ['int'], 'всем характеристикам': ['str', 'dex', 'int'],
  'максимуму здоровья': ['life'], 'максимуму маны': ['mana'], 'максимуму энергетического щита': ['es'],
  'сопротивлению огню': ['fire'], 'сопротивлению холоду': ['cold'], 'сопротивлению молнии': ['lightning'], 'сопротивлению хаосу': ['chaos'],
  'сопротивлениям всем стихиям': ['fire', 'cold', 'lightning'], 'сопротивлению всем стихиям': ['fire', 'cold', 'lightning'],
  'максимальному сопротивлению огню': ['maxFire'], 'максимальному сопротивлению холоду': ['maxCold'],
  'максимальному сопротивлению молнии': ['maxLightning'], 'максимальному сопротивлению хаосу': ['maxChaos'],
  'максимума здоровья': ['life'], 'максимума маны': ['mana'], 'энергетического щита': ['es'], 'максимума энергетического щита': ['es'],
  'брони': ['armour'], 'уклонения': ['evasion'], 'уклонению': ['evasion'],
  'рейтинга уклонения': ['evasion'], 'рейтингу уклонения': ['evasion'],
  'брони и уклонения': ['armour', 'evasion'], 'брони и энергетического щита': ['armour', 'es'],
  'уклонения и энергетического щита': ['evasion', 'es'],
  'силы': ['str'], 'ловкости и интеллекта': ['dex', 'int'],
  'интеллекта': ['int'], 'урона': ['damage'], 'физического урона': ['physicalDamage'], 'урона от огня': ['fireDamage'],
  'урона от холода': ['coldDamage'], 'урона от молнии': ['lightningDamage'], 'урона хаосом': ['chaosDamage'], 'урона от хаоса': ['chaosDamage'],
  'стихийного урона': ['elementalDamage'], 'урона от чар': ['spellDamage'], 'урона снарядов': ['projectileDamage'],
  'скорости сотворения чар': ['castSpeed'], 'шанса критического удара': ['critChance'], 'бонуса критического урона': ['critBonus'],
};

/** Exact whole-line rules keep conditions and local weapon bonuses out of global calculations. */
export function parseBuildModifiers(raw: string, source: string): BuildModifier[] | null {
  const line = plainTreeText(raw)
    .replace(/\(\s*[+-]?\d+(?:[.,]\d+)?\s*[-–]\s*[+-]?\d+(?:[.,]\d+)?\s*\)/gu, '')
    .replace(/\s*\((?:implicit|enchant|crafted|rune|augmented|неявное|зачарование|ремесленное)\)\s*$/iu, '')
    .replace(/\s+/gu, ' ').trim();
  const penetration = /^(Damage|Attack Damage) Penetrates (\d+(?:[.,]\d+)?)% (?:of Enemy )?(Fire|Cold|Lightning|Chaos|Elemental) Resistances?$/iu.exec(line)
    ?? /^(Урон|Урон от атак) пробивает (\d+(?:[.,]\d+)?)% (?:вражеского )?сопротивления (огню|холоду|молнии|хаосу|стихиям)(?: врага)?$/iu.exec(line);
  if (penetration) {
    const types = { огню: 'fire', холоду: 'cold', молнии: 'lightning', хаосу: 'chaos', стихиям: 'elemental' } as const;
    const name = penetration[3]!.toLowerCase();
    const type = types[name as keyof typeof types] ?? name;
    const attackOnly = /^(Attack Damage|Урон от атак)$/iu.test(penetration[1]!);
    if (attackOnly && type !== 'elemental') return null;
    const stat = (attackOnly ? 'attackElementalPenetration' : `${type}Penetration`) as BuildStat;
    return [{ stat, kind: 'flat', value: Number(penetration[2]!.replace(',', '.')), source }];
  }
  const regeneration = /^(?:regenerate|регенерация) (\d+(?:[.,]\d+)?)(%)? (?:(?:of )?(?:maximum )?(life|mana) per second|(здоровья|маны) в секунду)$/iu.exec(line);
  if (regeneration) {
    const life = /^(life|здоровья)$/iu.test(regeneration[3] ?? regeneration[4] ?? '');
    const stat = life
      ? regeneration[2] ? 'lifeRegenPct' : 'lifeRegen'
      : regeneration[2] ? 'manaRegenPct' : 'manaRegen';
    return [{ stat, kind: 'flat', value: Number(regeneration[1]!.replace(',', '.')), source }];
  }
  const rechargeStart = /^(\d+(?:[.,]\d+)?)% (faster start of Energy Shield Recharge|slower start of Energy Shield Recharge|ускорение начала перезарядки энергетического щита|замедление начала перезарядки энергетического щита)$/iu.exec(line);
  if (rechargeStart) {
    const direction = /^(slower|замедление)/iu.test(rechargeStart[2]!) ? -1 : 1;
    return [{ stat: 'esRechargeFaster', kind: 'increased', value: direction * Number(rechargeStart[1]!.replace(',', '.')), source }];
  }
  const flat = /^([+-]?\d+(?:[.,]\d+)?)%? (?:to |к |ко )(.+)$/u.exec(line);
  if (flat) {
    const stats = targets[flat[2]!];
    return stats ? stats.map(stat => ({ stat, kind: 'flat', value: Number(flat[1]!.replace(',', '.')), source })) : null;
  }
  const percent = /^(\d+(?:[.,]\d+)?)% (increased|reduced|more|less) (.+)$/u.exec(line);
  if (percent) {
    const stats = targets[percent[3]!];
    const value = Number(percent[1]!.replace(',', '.')) * (['reduced', 'less'].includes(percent[2]!) ? -1 : 1);
    const kind = ['more', 'less'].includes(percent[2]!) ? 'more' : 'increased';
    return stats ? stats.map(stat => ({ stat, kind, value, source })) : null;
  }
  const russian = /^(\d+(?:[.,]\d+)?)% (увеличение|повышение|снижение|больше|меньше) (.+)$/u.exec(line);
  if (russian) {
    const stats = targets[russian[3]!];
    const value = Number(russian[1]!.replace(',', '.')) * (['снижение', 'меньше'].includes(russian[2]!) ? -1 : 1);
    const kind = ['больше', 'меньше'].includes(russian[2]!) ? 'more' : 'increased';
    return stats ? stats.map(stat => ({ stat, kind, value, source })) : null;
  }
  return null;
}

function roundBuildValue(calculation: BuildCalculation, mode: 'nearest' | 'truncate') {
  const from = calculation.value;
  const to = (mode === 'nearest' ? Math.round(from) : Math.trunc(from)) || 0;
  if (from !== to) calculation.rounding = { from, to, mode };
  calculation.value = to;
  return calculation;
}

export function calculateBuildStat(base: number, stats: BuildStat[], modifiers: AppliedModifier[], round = true, allowNegative = false): BuildCalculation {
  const applied = modifiers.filter(modifier => stats.includes(modifier.stat));
  const flat = applied.filter(modifier => modifier.kind === 'flat').reduce((sum, modifier) => sum + modifier.value, 0);
  const increased = applied.filter(modifier => modifier.kind === 'increased').reduce((sum, modifier) => sum + modifier.value, 0);
  const more = applied.filter(modifier => modifier.kind === 'more').reduce((product, modifier) => product * (1 + modifier.value / 100), 1);
  const raw = (base + flat) * Math.max(0, 1 + increased / 100) * more;
  if (!Number.isFinite(raw)) throw Error('build.invalidProfile');
  const value = allowNegative ? raw : Math.max(0, raw);
  const result = { value, base, flat, increased, more, modifiers: applied,
    formula: `(${base} + ${flat}) × ${Math.max(0, 1 + increased / 100)} × ${more}` };
  return round ? roundBuildValue(result, 'nearest') : result;
}

const defensiveProperties: Record<string, BuildStat> = {
  'Armour': 'armour', 'Броня': 'armour', 'Evasion Rating': 'evasion', 'Уклонение': 'evasion', 'Рейтинг уклонения': 'evasion',
  'Energy Shield': 'es', 'Энергетический щит': 'es', 'Spirit': 'spirit', 'Дух': 'spirit',
};
function itemModifiers(text: string, slot: BuildGearSlot, modifiers: AppliedModifier[], issues: BuildIssue[]) {
  const item = parseItemString(text);
  const properties = new Set<BuildStat>();
  for (const property of item.properties) {
    const stat: BuildStat | undefined = slot === 'weapon2' && propertyKey(property.label) === 'block' ? 'blockChance' : defensiveProperties[property.label];
    const value = stat === 'blockChance' ? firstNumber(property.value)
      : Number(property.value.replace(/\([^)]*\)/gu, '').trim().replace(/(?<=\d)[ \u00a0\u202f](?=\d)/gu, '').replace(',', '.'));
    if (stat && value !== undefined && Number.isFinite(value)) {
      properties.add(stat);
      modifiers.push({ stat, kind: 'flat', value, source: '', slot });
    }
  }
  const isWeapon = item.properties.some(property => /^(?:Attacks per Second|Атак в секунду|Critical Hit Chance|Шанс критического удара|Шанс крит\. попадания)$/iu.test(property.label));
  for (const line of [...item.mods.map(mod => mod.text), ...item.freeText]) {
    const parsed = parseBuildModifiers(line, line);
    // Displayed equipment properties already include local modifiers.
    if (parsed && parsed.every(entry => ['armour', 'evasion', 'es', 'spirit', 'blockChance'].includes(entry.stat))
      && parsed.some(entry => properties.has(entry.stat))
      && !/\bglobal\b|глобальн/iu.test(line)) continue;
    if (parsed && isWeapon && !/\bglobal\b|глобальн/iu.test(line)
      && parsed.every(entry => ['physicalDamage', 'critChance', 'attackSpeed'].includes(entry.stat))) continue;
    if (parsed) modifiers.push(...parsed.map(entry => ({ ...entry, slot })));
    else issues.push({ source: slot, slot, text: line, reason: 'unsupported' });
  }
  if (item.warnings.length) issues.push({ source: slot, slot, text: item.warnings.join(' · ').slice(0, 1000), reason: 'itemRules' });
}

/** Эффекты камней поддержки применяются так же, как прочие модификаторы, но с пометкой источника. */
function supportModifiers(skill: BuildSkill): AppliedModifier[] {
  return (skill.supports ?? []).map(support => ({
    stat: support.stat, kind: support.kind, value: support.value, source: `build.support.${support.name}`,
  }));
}
function skillQualityModifiers(skill: BuildSkill): AppliedModifier[] {
  const quality = skill.quality ?? 0;
  if (!quality) return [];
  if (skill.gemId === 'Bonestorm') return [{ stat: 'castSpeed', kind: 'more', value: quality * 0.5, source: 'build.gem.quality' }];
  if (skill.gemId === 'IceStrike') return [{ stat: 'attackSpeed', kind: 'increased', value: quality, source: 'build.gem.quality' }];
  return [];
}

/** Сопротивление врага по типу урона: настройка расчёта важнее значения, записанного в умении. */
function enemyResistanceFor(type: BuildDamageType, skill: BuildSkill, resistances?: Partial<Record<BuildDamageType, number>>): number {
  return resistances?.[type] ?? skill.enemyResistance;
}
function resolveResistance(type: Exclude<BuildDamageType, 'physical'>, target: number, modifiers: AppliedModifier[], attack = false): BuildResistance {
  const stats: BuildStat[] = [`${type}Penetration`];
  if (type !== 'chaos') {
    stats.push('elementalPenetration');
    if (attack) stats.push('attackElementalPenetration');
  }
  const penetration = calculateBuildStat(0, stats, modifiers, false);
  return { target, penetration, effective: target - Math.min(Math.max(0, target), penetration.value) };
}

export function calculateBuildSkill(skill: BuildSkill, modifiers: AppliedModifier[], resistances?: Partial<Record<BuildDamageType, number>>, armour = 0): SkillCalculation {
  const combined = [...modifiers, ...skill.modifiers, ...supportModifiers(skill), ...skillQualityModifiers(skill)];
  const damageType = skill.damageType ?? 'fire';
  const damageStats: BuildStat[] = ['damage', 'spellDamage', `${damageType}Damage`];
  if (damageType !== 'physical' && damageType !== 'chaos') damageStats.push('elementalDamage');
  if (skill.projectile !== false) damageStats.push('projectileDamage');
  const damage = calculateBuildStat((skill.minimum + skill.maximum) / 2, damageStats, combined, false);
  const speed = calculateBuildStat(1 / skill.castTime, ['castSpeed'], combined, false);
  const critical = calculateBuildStat(skill.critChance, ['critChance', 'spellCritChance'], combined, false);
  const critChance = Math.max(0, Math.min(100, critical.value));
  const bonus = calculateBuildStat(100, ['critBonus'], combined, false);
  const criticalMultiplier = 1 + critChance / 100 * bonus.value / 100;
  const criticalDamage = damage.value * (1 + bonus.value / 100);
  const resistance = damageType === 'physical' ? undefined
    : resolveResistance(damageType, enemyResistanceFor(damageType, skill, resistances), combined);
  const resistanceMultiplier = resistance ? 1 - resistance.effective / 100 : armourMultiplier(armour, damage.value);
  const normalHit = damage.value * resistanceMultiplier;
  const criticalHit = criticalDamage * (damageType === 'physical' ? armourMultiplier(armour, criticalDamage) : resistanceMultiplier);
  const hit = normalHit + (criticalHit - normalHit) * critChance / 100;
  if (!Number.isFinite(hit * speed.value)) throw Error('build.invalidProfile');
  return { id: skill.id, hit, normalHit, criticalHit, casts: speed.value, critChance, critBonus: bonus.value, dps: hit * speed.value,
    damage, speed, critical, bonus, resistance, resistanceMultiplier, criticalMultiplier,
    formula: `(${normalHit} + (${criticalHit} − ${normalHit}) × ${critChance}/100) × (${speed.formula})`,
    modifiers: [...damage.modifiers, ...speed.modifiers, ...critical.modifiers, ...bonus.modifiers, ...(resistance?.penetration.modifiers ?? [])] };
}

const weaponDamageLabels = {
  physical: /^(Physical Damage|Физический урон)$/iu,
  fire: /^(Fire Damage|Урон от огня)$/iu,
  cold: /^(Cold Damage|Урон от холода)$/iu,
  lightning: /^(Lightning Damage|Урон от молнии)$/iu,
  chaos: /^(Chaos Damage|Урон хаосом|Урон от хаоса)$/iu,
};

function weaponDamageBases(item: ReturnType<typeof parseItemString>) {
  const bases = { physical: 0, fire: 0, cold: 0, lightning: 0, chaos: 0, elemental: 0 };
  for (const type of Object.keys(weaponDamageLabels) as (keyof typeof weaponDamageLabels)[]) {
    for (const property of item.properties.filter(property => weaponDamageLabels[type].test(property.label))) {
      bases[type] += meanDamage(property.value) ?? 0;
    }
  }
  for (const property of item.properties.filter(property => /^(Elemental Damage|Урон от стихий|Стихийный урон)$/iu.test(property.label))) {
    bases.elemental += meanDamage(property.value) ?? 0;
    // The item parser stores the final parenthesis in flags and strips it from the value.
    const lastFlag = property.flags.at(-1);
    const tagged = /^(fire|cold|lightning)$/u.test(lastFlag ?? '') ? `${property.value} (${lastFlag})` : property.value;
    for (const match of tagged.matchAll(/([\d.,]+\s*[-–]\s*[\d.,]+)\s*\((fire|cold|lightning)\)/gu)) {
      const base = meanDamage(match[1]!) ?? 0;
      bases[match[2] as 'fire' | 'cold' | 'lightning'] += base;
      bases.elemental -= base;
    }
  }
  bases.elemental = Math.max(0, bases.elemental);
  return bases;
}

function calculateWeaponHit(skill: BuildSkill, text: string | undefined, modifiers: AppliedModifier[], gem: BuildGem | undefined, hasBlessing: boolean, resistances?: Partial<Record<BuildDamageType, number>>, armour = 0): SkillCalculation[] {
  if (!text || !skill.attack) return [];
  const item = parseItemString(text);
  const weaponClass = filterClass(item.itemClass);
  const bow = weaponClass === 'Bows';
  if (gem?.attack) {
    const weapons = buildGemWeapons({ weapon1: text });
    if (!gem.weapons.some(type => weapons.has(type))) return [];
  } else if (!bow && weaponClass !== 'One Hand Swords' && weaponClass !== 'Two Hand Swords') return [];
  const weapon = weaponDamage(item);
  const critProperty = item.properties.find(property => propertyKey(property.label) === 'crit');
  const baseCrit = critProperty && firstNumber(critProperty.value);
  if (!weapon || baseCrit === undefined || baseCrit < 0 || baseCrit > 100) return [];
  const model = gem?.attack;
  const [weaponMultiplier = 1, attackSpeedMultiplier = 0] = model?.levels[skill.level - (gem?.tier ?? 1)] ?? [];
  const supportFamilies = new Set(skill.supportGemIds?.map(id => buildSupportGem(id)?.family));
  const supports = model ? attackSupports.filter(support => skill.supportGemIds?.includes(support.gemId) ||
    (skill.attack?.supports?.includes(support.id) && !supportFamilies.has(buildSupportGem(support.gemId)?.family))) : [];
  const combined: AppliedModifier[] = [...modifiers, ...skill.modifiers, ...supportModifiers(skill), ...skillQualityModifiers(skill),
    ...supports.map(support => ({ stat: support.stat, kind: support.kind, value: support.value, source: 'build.support.' + support.id }))];
  const { hitChance } = skill.attack;
  const bases = weaponDamageBases(item);
  if (model) {
    const converted = bases.physical * model.convertedPercent / 100;
    bases.physical -= converted;
    bases[model.conversion] += converted;
  }
  let tsoatha: NonNullable<SkillCalculation['attack']>['tsoatha'];
  let extraLightning = 0;
  if (hasBlessing) {
    tsoatha = { state: 'inactive' };
    if (skill.attack.weaponThrown) {
      tsoatha = { state: 'unknown' };
      const thrown = skill.attack.thrownWeapon && parseItemString(skill.attack.thrownWeapon);
      const thrownClass = thrown && filterClass(thrown.itemClass);
      if (thrown && thrownClass && !['Bows', 'Crossbows', 'Talismans', 'Traps'].includes(thrownClass)
        && buildGemWeapons({ weapon1: skill.attack.thrownWeapon }).has('Any Martial Weapon') && weaponDamage(thrown)) {
        const damage = weaponDamageBases(thrown);
        if (damage.elemental === 0) {
          extraLightning = damage.lightning * .3;
          tsoatha = { state: 'active', weaponLightning: damage.lightning, added: extraLightning, hit: 0, dps: 0 };
        }
      }
    }
  }
  let blessingBeforeResistance = 0;
  const parts = (Object.keys(bases) as (keyof typeof bases)[]).flatMap(type => {
    const added = type === 'lightning' ? extraLightning * weaponMultiplier : 0;
    if (bases[type] <= 0 && !added) return [];
    const stats: BuildStat[] = ['damage', 'attackDamage', `${type}Damage`];
    if (type === 'fire' || type === 'cold' || type === 'lightning') stats.push('elementalDamage');
    if (model?.projectile ?? bow) stats.push('projectileDamage');
    const base = bases[type] * weaponMultiplier;
    const local: AppliedModifier[] = added ? [...combined, { stat: 'lightningDamage', kind: 'flat', value: added, nodeId: tsoathaNodeId, source: "Tsoatha's Blessing" }] : combined;
    const damage = calculateBuildStat(base, stats, local, false);
    if (added) blessingBeforeResistance = damage.value - calculateBuildStat(base, stats, combined, false).value;
    // Unknown elemental parts keep the skill fallback because they have no known resistance type.
    const resistance = type === 'physical' || type === 'elemental' ? undefined
      : resolveResistance(type, enemyResistanceFor(type, skill, resistances), combined, true);
    const multiplier = type === 'physical' ? armourMultiplier(armour, damage.value)
      : 1 - (resistance?.effective ?? skill.enemyResistance) / 100;
    return [{ type, damage, multiplier, resistance }];
  });
  const damage = calculateBuildStat(parts.reduce((sum, part) => sum + part.damage.value, 0), [], [], false);
  const speed = calculateBuildStat(weapon.aps * (1 + attackSpeedMultiplier / 100), ['attackSpeed'], combined, false);
  const critical = calculateBuildStat(baseCrit, ['critChance'], combined, false);
  const bonus = calculateBuildStat(100, ['critBonus'], combined, false);
  const critChance = Math.max(0, Math.min(100, critical.value)) * hitChance / 100;
  const criticalMultiplier = 1 + critChance / 100 * bonus.value / 100;
  const normalHit = parts.reduce((sum, part) => sum + part.damage.value * part.multiplier, 0);
  const criticalHit = parts.reduce((sum, part) => {
    const raw = part.damage.value * (1 + bonus.value / 100);
    return sum + raw * (part.type === 'physical' ? armourMultiplier(armour, raw) : part.multiplier);
  }, 0);
  const hit = normalHit + (criticalHit - normalHit) * critChance / 100;
  const dps = hit * speed.value * hitChance / 100;
  if (tsoatha?.state === 'active') {
    const lightning = parts.find(part => part.type === 'lightning');
    tsoatha.hit = blessingBeforeResistance * (lightning?.multiplier ?? 1) * criticalMultiplier;
    tsoatha.dps = tsoatha.hit * speed.value * hitChance / 100;
  }
  if (!Number.isFinite(dps)) throw Error('build.invalidProfile');
  return [{ id: skill.id, hit, normalHit, criticalHit, casts: speed.value, critChance, critBonus: bonus.value, dps, damage, speed, critical, bonus,
    criticalMultiplier, resistanceMultiplier: damage.value ? normalHit / damage.value : 1,
    formula: `(${normalHit} + (${criticalHit} − ${normalHit}) × ${critChance}/100) × ${speed.value} × ${hitChance / 100}`,
    modifiers: [...new Set([...parts.flatMap(part => [...part.damage.modifiers, ...(part.resistance?.penetration.modifiers ?? [])]), ...speed.modifiers, ...critical.modifiers, ...bonus.modifiers])],
    attack: { hitChance, weaponMultiplier, convertedPercent: model?.convertedPercent, conversion: model?.conversion,
      manaMultiplier: supports.reduce((value, support) => value * support.manaMultiplier, 1), parts, tsoatha } }];
}

export function calculateBuild(profile: BuildProfile, weaponSet: 1 | 2 | 3 = 1): BuildResult {
  assertBuildProfile(profile);
  if (profile.treeVersion !== buildTree.version) throw Error('build.treeMismatch');
  const setCount = weaponSetCount(profile);
  if (weaponSet > setCount || Object.values(profile.weaponSets ?? {}).some(set => set > setCount)) throw Error('build.weaponSet.unavailable');
  const character = buildClass(profile.classId);
  const modifiers: AppliedModifier[] = [...profile.modifiers];
  // Включённые условия расчёта (заряды, баффы, флаконы) действуют на весь билд; выключенные просто не участвуют.
  for (const condition of profile.config?.conditions ?? []) {
    if (!condition.enabled) continue;
    modifiers.push({ stat: condition.stat, kind: condition.kind, value: condition.value, source: `build.condition.${condition.name}` });
  }
  const issues: BuildIssue[] = [];
  for (const id of profile.nodes) {
    if (profile.weaponSets?.[id] && profile.weaponSets[id] !== weaponSet) continue;
    const node = buildNode(id, profile.classId, profile.ascendancyId, profile.variants)!;
    const source = plainTreeText(node.name);
    if (node.isGenericAttribute) {
      modifiers.push({ stat: profile.attributes[id]!, kind: 'flat', value: 5, source, nodeId: id });
      continue;
    }
    if (isBuildJewelSocket(id)) {
      const item = parseBuildJewel(profile.jewels?.[id]);
      if (item) {
        const source = item.name ?? item.baseType;
        const origin = { jewel: true, nodeId: id };
        for (const line of [...item.mods.map(mod => mod.text), ...item.freeText]) {
          const parsed = parseBuildModifiers(line, source);
          if (parsed) modifiers.push(...parsed.map(entry => ({ ...entry, ...origin })));
          else issues.push({ source, ...origin, text: line, reason: 'unsupported' });
        }
      }
      continue;
    }
    if (id === tsoathaNodeId) continue;
    if (node.grantedPassivePoints) continue;
    if (node.isKeystone || node.isJewelSocket || node.special) {
      issues.push({ source, nodeId: id, text: (node.stats ?? []).map(plainTreeText).join(' · ') || source, reason: 'special' });
      continue;
    }
    for (const [lineIndex, line] of (node.stats ?? []).entries()) {
      if (id === burnoutNodeId && line.startsWith('+1 to Level of all ')) continue;
      const parsed = parseBuildModifiers(line, source);
      if (parsed) modifiers.push(...parsed.map(entry => ({ ...entry, nodeId: id, lineIndex })));
      else issues.push({ source, nodeId: id, lineIndex, text: plainTreeText(line), reason: 'unsupported' });
    }
  }
  const selectedGear = buildGearForSet(profile, weaponSet);
  const gear = activeBuildGear(selectedGear);
  if (selectedGear.weapon2 && !gear.weapon2) issues.push({ slot: 'weapon2', source: 'weapon2', text: '', reason: 'bowPairing' });
  for (const [slot, text] of Object.entries(gear)) itemModifiers(text, slot as BuildGearSlot, modifiers, issues);
  const stats: BuildResult['stats'] = {};
  for (const stat of ['str', 'dex', 'int'] as const) stats[stat] = calculateBuildStat(character.attributes[stat], [stat], modifiers);
  modifiers.push({ stat: 'life', kind: 'flat', value: stats.str!.value * 2, source: 'build.strLife' });
  modifiers.push({ stat: 'mana', kind: 'flat', value: stats.int!.value * 2, source: 'build.intMana' });
  stats.life = calculateBuildStat(28 + (profile.level - 1) * 12, ['life'], modifiers);
  stats.mana = calculateBuildStat(34 + (profile.level - 1) * 4, ['mana'], modifiers);
  for (const pool of ['life', 'mana'] as const) {
    if (stats[pool]!.value < 1) {
      stats[pool]!.minimum = 1;
      stats[pool]!.value = 1;
    }
  }
  for (const stat of ['es', 'armour', 'spirit'] as const) stats[stat] = calculateBuildStat(0, [stat], modifiers);
  // Inherent character rating from the pinned PoE2 character constants.
  stats.evasion = calculateBuildStat(7, ['evasion'], modifiers);
  stats.maxBlock = calculateBuildStat(baseBlockCap, ['maxBlock'], modifiers, false);
  stats.maxBlock.uncapped = stats.maxBlock.value;
  stats.maxBlock.value = Math.min(maximumBlockCap, stats.maxBlock.value);
  stats.blockChance = calculateBuildStat(0, ['blockChance'], modifiers);
  stats.blockChance.uncapped = stats.blockChance.value;
  stats.blockChance.value = Math.min(stats.maxBlock.value, stats.blockChance.uncapped);
  // PoB2 character constants are 240% of mana and 750% of ES per minute.
  for (const { pool, stat, percentStat, inherent } of [
    { pool: 'life', stat: 'lifeRegen', percentStat: 'lifeRegenPct', inherent: 0 },
    { pool: 'mana', stat: 'manaRegen', percentStat: 'manaRegenPct', inherent: 4 },
  ] as const) {
    const maximum = stats[pool]!.value;
    const converted: AppliedModifier[] = modifiers.filter(modifier => modifier.stat === percentStat && modifier.kind === 'flat')
      .map(modifier => ({ ...modifier, stat, value: maximum * modifier.value / 100 }));
    stats[stat] = calculateBuildStat(maximum * inherent / 100, [stat], [...modifiers, ...converted], false);
    if (pool === 'mana') stats[stat]!.basis = { stat: pool, maximum, percent: inherent };
  }
  const shield = stats.es!.value;
  let rechargeDelay: BuildResult['rechargeDelay'];
  if (shield > 0) {
    stats.esRecharge = calculateBuildStat(shield * .125, ['esRecharge'], modifiers, false);
    stats.esRecharge.basis = { stat: 'es', maximum: shield, percent: 12.5 };
    const startRate = calculateBuildStat(100, ['esRechargeFaster'], modifiers, false);
    rechargeDelay = { baseSeconds: 4, startRate, seconds: startRate.value > 0 ? 4 / (startRate.value / 100) : null };
  }
  for (const [stat, maximum] of [['fire', 'maxFire'], ['cold', 'maxCold'], ['lightning', 'maxLightning'], ['chaos', 'maxChaos']] as const) {
    stats[maximum] = roundBuildValue(calculateBuildStat(75, [maximum], modifiers, false, true), 'truncate');
    stats[maximum]!.uncapped = stats[maximum]!.value;
    stats[maximum]!.value = Math.max(-200, Math.min(90, stats[maximum]!.value));
    if (stats[maximum]!.uncapped! < -200) stats[maximum]!.minimum = -200;
    const base = stat === 'chaos' ? 0 : profile.elementalPenalty;
    stats[stat] = roundBuildValue(calculateBuildStat(base, [stat], modifiers, false, true), 'truncate');
    const uncapped = stats[stat]!.value;
    stats[stat]!.uncapped = uncapped;
    stats[stat]!.value = Math.max(-200, Math.min(stats[maximum]!.value, uncapped));
    if (uncapped < -200) stats[stat]!.minimum = -200;
  }
  const hasBlessing = profile.nodes.includes(tsoathaNodeId) && buildNodeConstraintsMet(tsoathaNodeId, profile.nodes, profile.variants);
  const resistances = profile.config?.enemyResistances;
  const armour = profile.config?.enemyArmour;
  const skills = profile.skills.flatMap(skill => {
    const gem = buildGem(skill.gemId);
    if (skill.attack || gem?.attack) {
      const attack = skill.attack ?? { hitChance: 100 };
      return calculateWeaponHit({ ...skill, attack }, gear.weapon1, modifiers, gem, hasBlessing, resistances, armour);
    }
    if (!skill.gemId) return [calculateBuildSkill(skill, modifiers, resistances, armour)];
    if (!gem?.damage) return [];
    const modeled = catalogBuildSkill(gem, skill.id, skill.level, skill);
    const level = effectiveBuildGemLevel(gem, skill.level, profile, weaponSet);
    const hit = gem.damage.levels[level - gem.tier];
    if (hit && level !== skill.level) {
      [modeled.minimum, modeled.maximum, modeled.critChance] = [hit[0]!, hit[1]!, hit[2]!];
    }
    return [calculateBuildSkill(modeled, modifiers, resistances, armour)];
  });
  const hitDefence = calculateHitDefence(stats.life.value, stats.es!.value, stats.armour!.value, {
    fire: stats.fire!.value, cold: stats.cold!.value, lightning: stats.lightning!.value, chaos: stats.chaos!.value,
  });
  return { stats, skills, issues, modifiers, hitDefence, rechargeDelay };
}
