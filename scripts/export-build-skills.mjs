import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

// Curated active gems. Russian names are checked against the matching PoE2DB gem pages.
const selected = {
  Fireball: ['Огненный шар', 'fire'],
  Spark: ['Искра', 'lightning'],
  IceNova: ['Кольцо льда', 'cold'],
  FrostBolt: ['Морозный шар', 'cold'],
  Arc: ['Цепь молний', 'lightning'],
  EssenceDrain: ['Похищение сущности', 'chaos'],
  Bonestorm: ['Буря костей'],
  EmberFusillade: ['Янтарный шквал'],
  LightningArrow: ['Стрела молнии'],
  LeapSlam: ['Наскок'],
  ShieldCharge: ['Удар щитом'],
  IceStrike: ['Ледяной удар'],
  ExplosiveShot: ['Взрывной выстрел'],
  WindDancer: ['Танцующий с ветром'],
  HeraldOfAsh: ['Вестник пепла'],
  FallingThunder: ['Раскаты грома'],
  RollingSlam: ['Крутящий удар'],
  Unearth: ['Эксгумация', 'physical'],
  FlameWall: ['Стена пламени'],
  WitheringPresence: ['Истощающее присутствие'],
  LightningSpear: ['Копьё молнии'],
  FuriousSlam: ['Яростный удар'],
  ChargedSlash: ['Заряженный разрез'],
  ViperStrike: ['Удар гадюки'],
  EtherealKnives: ['Бесплотные ножи'],
  RollingMagma: ['Ползучая магма'],
};
const weaponAttacks = { LightningArrow: 'lightning', IceStrike: 'cold' };

const root = process.argv[2] ?? '.privacy-work/pob2-engine';
const { revision } = JSON.parse(readFileSync(join(root, 'pob2-engine.json'), 'utf8'));
const translations = process.argv[3] ?? '.privacy-work/catalog-l10n';
const skillTranslations = Object.fromEntries(['ru', 'en'].map(lang =>
  [lang, JSON.parse(readFileSync(join(translations, `skills.${lang}.min.json`), 'utf8'))]));
const localizedSkills = skillTranslations.ru;
const russianBases = JSON.parse(readFileSync(join(translations, 'base_items.min.json'), 'utf8'));
const gameNames = new Map(JSON.parse(readFileSync(new URL('../data/filter-base-names.json', import.meta.url), 'utf8')).entries
  .map(({ en, ru }) => [en, ru]));
const read = file => readFileSync(join(root, 'src', 'Data', file), 'utf8').replace(/\r\n/g, '\n');
const gemBlocks = [...new Map(read('Gems.lua').split(/\n\t(?=\[")/u).slice(1)
  .map(block => [block.split('\n')[0], block])).values()];
const skillBlocks = ['act_dex', 'act_int', 'act_str', 'other', 'minion', 'spectre', 'sup_dex', 'sup_int', 'sup_str']
  .flatMap(file => read('Skills/' + file + '.lua').split(/\n(?=skills\[")/u));
const skills = new Map(skillBlocks.flatMap(block => {
  const id = /^skills\["([^"]+)"\]/u.exec(block)?.[1];
  return id ? [[id, block]] : [];
}));
const field = (block, key) => new RegExp(`\\b${key} = "([^"]+)"`, 'u').exec(block)?.[1];
const number = (block, key) => {
  const value = new RegExp(`\\b${key} = (-?[\\d.]+)`, 'u').exec(block)?.[1];
  return value === undefined ? undefined : Number(value);
};
const statRows = (block, indent) => Array.from(block.matchAll(new RegExp(`^\\t{${indent}}\\[(\\d+)\\] = \\{ ([^\\n]+)$`, 'gmu')), match => [Number(match[1]), match[2]]);
// Engraving families differ from mechanical tags (for example War Banner and Tame Beast).
const spiritNames = new Set([
  'Raging Spirits', 'Grim Feast', 'Withering Presence', 'Ravenous Swarm', 'Blasphemy', 'Barrier Invocation',
  'Cast on Minion Death', 'Cast on Critical', 'Sacrifice', 'Herald of Ice', 'Herald of Thunder', 'Plague Bearer',
  'Wind Dancer', "Alchemist's Boon", 'Herald of Plague', 'Projected Mirage', 'Combat Frenzy', 'Rhoa Mount',
  'Trinity', 'Arcane Parry', 'War Banner', 'Herald of Blood', 'Seething Metal', 'Defiance Banner',
  'Overwhelming Presence', 'Dread Banner', 'Berserk', 'Ghost Dance', 'Scrap Collector', 'Jagged Edge',
  'Trail of Caltrops', 'Grim Bargain', 'Cloak of Darkness', 'Herald of Ash', 'Magma Barrier',
  'Scavenged Plating', 'Iron Ward', 'Time of Need', 'Arctic Armour', 'Mana Remnants', 'Convalescence',
  'Spirits of Solerai', 'Blink', 'Elemental Invocation', 'Siphon Elements', 'Cast on Elemental Ailment',
  'Elemental Conflux', 'Archmage', 'Attrition', 'Shard Scavenger', 'Charge Regulation', 'Lingering Illusion',
  'Cast on Dodge', "Reaper's Invocation", 'Briarpatch', 'Savage Fury', 'Wolf Pack', 'Barkskin', 'Eternal Rage', 'Feral Invocation',
]);
const cleanDescription = text => (text ?? '').replace(/\[([^|\]]+)(?:\|([^\]]+))?\]/gu, (_, term, label) => label ?? term).trim();
const typeList = (block, key) => {
  const section = new RegExp(String.raw`^\t${key} = \{([^}]+)\}`, 'mu').exec(block ?? '')?.[1] ?? '';
  return Array.from(section.matchAll(/(?:\[)?SkillType\.(\w+)(?:\] = true)?/gu), match => match[1]);
};
const specialGems = {
  SummonSpectre: ['Spectre', 'Призрак', 'Призывает дух связанного монстра в виде возрождающегося приспешника.'],
  SummonBeast: ['Beast Companion', 'Зверь-спутник', 'Призывает пойманного зверя-спутника, который возрождается после гибели.'],
  SoulCrystal: ['Soul Crystal', 'Кристалл души', 'Призывает возрождающегося спутника-нежить.'],
};
const activeRussianDescriptions = {
  MountainsWake: 'Умение, даруемое экипировкой.',
  CommandSquireLeapSlam: 'Приказывает оруженосцу выполнить наскок.',
  CommandSquireShieldWall: 'Приказывает оруженосцу возвести стену щитов.',
  CommandSquireWarcry: 'Приказывает оруженосцу применить боевой клич.',
};
const supportRussianDescriptions = {
  CombustionSupport: 'Убийство подожжённого усиленным умением врага временно добавляет огненный урон атакам.',
  DazeSupport: 'Попадания атак накапливают оцепенение в зависимости от физического урона.',
  BurningRunesSupport: 'По истечении времени рунические начертания создают горящую землю, зависящую от максимальной маны.',
  RendingApexSupport: 'Последний удар серии пробивает броню при попадании.',
  ParryArmourBreakSupport: 'Усиленное парирование пробивает броню врага.',
  ErodingSandsSupport: 'Песчаные диски пробивают броню при попадании.',
  ImpalingBladeSupport: 'При попадании ударом из земли периодически вырывается огромный меч.',
  ImpalingBladeSupportTwo: 'При попадании ударом из земли периодически вырывается огромный меч, прокалывающий врага.',
  ImpalingBladeSupportThree: 'При попадании ударом из земли периодически вырывается огромный меч, прокалывающий врага.',
  ReprieveSupport: 'Применение усиленного умения ненадолго замедляет ближайших врагов.',
  BreakingPinSupport: 'Попадания пробивают броню врагов, пригвождённых усиленным умением.',
  SplinteringIceSupport: 'При потере здоровья ледяные кристаллы вызывают соответствующие осколки льда.',
  VolatileShadesSupport: 'Тени, созданные усиленным умением, взрываются при гибели.',
  ExplosiveRetreatSupport: 'При переходе в скрытность усиленное умение оставляет взрывающийся снаряд под ногами.',
};
const skipped = [];
const seen = new Set();
const gems = gemBlocks.flatMap(gem => {
  if (!/\bgrants_active_skill = true/u.test(gem) || field(gem, 'gemType') === 'Support') return [];
  const id = field(gem, 'variantId');
  const effect = field(gem, 'grantedEffectId');
  const skill = skills.get(effect);
  const special = specialGems[id];
  const en = special?.[0] ?? field(gem, 'name');
  const [curatedRu, type] = selected[id] ?? [];
  const candidate = localizedSkills[effect]?.active_skill?.display_name;
  const ru = special?.[1] ?? curatedRu ?? gameNames.get(en) ?? (/[А-Яа-яЁё]/u.test(candidate ?? '') ? candidate : undefined);
  const sourceTier = number(gem, 'Tier');
  const granted = sourceTier === 0;
  const tier = granted ? 1 : sourceTier;
  const cap = number(gem, 'naturalMaxLevel');
  const omit = reason => {
    if (sourceTier > 0) throw Error(`Incomplete active gem ${id}: ${reason}`);
    skipped.push({ id, name: en, reason });
    return [];
  };
  if (!id || !en || !ru || !tier || !cap || !skill || /\bDNT\b|\{\d+\}/iu.test(en)) return omit('unverified metadata');
  if (seen.has(id)) return omit('duplicate variant ID');
  const weapons = field(gem, 'weaponRequirements')?.split(', ') ?? [];
  if (id === 'Parry') weapons.push('Parrying Shield');
  if (id === 'ParrySword') weapons.splice(0, weapons.length, 'One Hand Sword');
  if (id === 'ParrySwordTwoHand') weapons.splice(0, weapons.length, 'Two Hand Sword');
  const availableLevels = statRows(skill, 2).filter(([level, row]) => level >= tier && level <= 40 && number(row, 'levelRequirement') !== undefined);
  let levels = availableLevels.filter(([level]) => level <= cap);
  if (granted && !levels.length && availableLevels.length === 1) levels = availableLevels;
  const firstLevel = levels[0]?.[0];
  if (!firstLevel || levels.some(([level], index) => level !== firstLevel + index) ||
      (!granted && levels.length !== cap - tier + 1)) return omit('missing level rows');
  if (!granted || special) {
    const corruptedLevel = availableLevels.find(([level]) => level === cap + 1);
    if (corruptedLevel) levels.push(corruptedLevel);
  }
  seen.add(id);
  const skillTypes = /^\tskillTypes = \{(.+)\},$/mu.exec(skill)?.[1] ?? '';
  const kind = skillTypes.includes('[SkillType.HasReservation]') ? 'persistent' :
    skillTypes.includes('[SkillType.Attack]') ? 'attack' : skillTypes.includes('[SkillType.Spell]') ? 'spell' : 'utility';
  let damage;
  if (type) {
    const firstSet = skill.split('\n\tstatSets = {')[1]?.split(/\n\t\t\[2\] = /u)[0];
    if (!firstSet) throw Error('Missing primary stat set for ' + id);
    const stats = /\n\t\t\tstats = \{([\s\S]*?)\n\t\t\t\},/u.exec(firstSet)?.[1];
    const keys = Array.from(stats?.matchAll(/"([^"]+)"/gu) ?? [], match => match[1]);
    const min = keys.indexOf(`spell_minimum_base_${type}_damage`);
    const max = keys.indexOf(`spell_maximum_base_${type}_damage`);
    const rows = new Map(statRows(firstSet, 4));
    const castTime = number(skill, 'castTime');
    if (min < 0 || max < 0 || !castTime) throw Error('Missing hit data for ' + id);
    damage = { type, castTime, projectile: skillTypes.includes('[SkillType.Projectile] = true'), levels: levels.map(([level, levelRow]) => {
      const row = rows.get(level);
      const match = row && /^([\d.,\s]+)statInterpolation = \{ ([\d,\s]+)\}/u.exec(row);
      const values = match?.[1].split(',').map(part => Number(part.trim()));
      const interpolation = match?.[2].split(',').map(Number);
      const crit = number(levelRow, 'critChance');
      if (!values || !interpolation || interpolation[min] !== 1 || interpolation[max] !== 1 ||
          !Number.isFinite(values[min]) || !Number.isFinite(values[max]) || crit === undefined) throw Error(`Unsupported hit data for ${id} at ${level}`);
      return [values[min], values[max], crit];
    }) };
  }
  const conversion = weaponAttacks[id];
  const attack = conversion && {
    conversion,
    convertedPercent: Number(new RegExp(`active_skill_base_physical_damage_%_to_convert_to_${conversion}", (\\d+)`, 'u').exec(skill)?.[1]),
    projectile: skillTypes.includes('[SkillType.Projectile] = true'),
    levels: levels.map(([,row]) => [number(row, 'baseMultiplier'), number(row, 'attackSpeedMultiplier') ?? 0]),
  };
  if (attack && (!Number.isFinite(attack.convertedPercent) || attack.levels.some(([multiplier]) => !Number.isFinite(multiplier)))) {
    throw Error('Missing attack data for ' + id);
  }
  return [{
    id, pobSkillId: effect, names: { en, ru }, kind, tier: firstLevel, weapons,
    category: granted ? 'granted' : spiritNames.has(en) ? 'spirit' : 'skill',
    naturalMaxLevel: cap,
    ...(special && { creatureDependent: true }),
    descriptions: Object.fromEntries(Object.entries(skillTranslations).map(([lang, records]) =>
      [lang, cleanDescription(records[effect]?.active_skill?.description || (lang === 'ru' ? special?.[2] ?? activeRussianDescriptions[id] : field(skill, 'description')))])),
    types: typeList(skill, 'skillTypes'), minionTypes: typeList(skill, 'minionSkillTypes'),
    ...(granted ? { granted: true } : {}),
    ...(/\bcannotBeSupported = true/u.test(skill) && { cannotBeSupported: true }),
    weights: ['reqStr', 'reqDex', 'reqInt'].map(key => number(gem, key) ?? 0),
    levels: levels.map(([,row]) => [number(row, 'levelRequirement'), special ? 0 : number(row, 'spiritReservationFlat') ?? 0, number(row, 'Mana') ?? 0]),
    ...(damage && { damage }),
    ...(attack && { attack }),
  }];
});

const supportIds = new Set();
const supports = gemBlocks.flatMap(gem => {
  if (field(gem, 'gemType') !== 'Support') return [];
  const id = field(gem, 'variantId');
  const effect = field(gem, 'grantedEffectId');
  const en = field(gem, 'name');
  const base = russianBases[field(gem, 'gameId')];
  if (base?.release_state && base.release_state !== 'released') return [];
  const ru = base?.name ?? gameNames.get(en);
  const skill = skills.get(effect);
  if (!id || !effect || !en || !ru || !skill || !/[А-Яа-яЁё]/u.test(ru)) throw Error(`Incomplete support gem ${id}: ${en}`);
  if (supportIds.has(id)) throw Error(`Duplicate support gem: ${id}`);
  supportIds.add(id);
  const descriptions = Object.fromEntries(Object.entries(skillTranslations).map(([lang, records]) => {
    const lines = (records[effect]?.stat_sets ?? []).flatMap(set => Object.values(set.static?.stat_text ?? {}))
      .filter(line => typeof line === 'string').map(cleanDescription);
    return [lang, [...new Set(lines)].join(' ') || (lang === 'en' ? field(skill, 'description') ?? '' : supportRussianDescriptions[id] ?? '')];
  }));
  const supportLevel = statRows(skill, 2).find(([level]) => level === 1)?.[1] ?? '';
  return [{
    id, pobSkillId: effect, names: { en, ru }, descriptions,
    tier: number(gem, 'Tier'), family: field(gem, 'gemFamily') ?? id,
    requires: typeList(skill, 'requireSkillTypes'), excludes: typeList(skill, 'excludeSkillTypes'),
    adds: typeList(skill, 'addSkillTypes'),
    spirit: number(supportLevel, 'spiritReservationFlat') ?? 0,
    reservationMultiplier: number(supportLevel, 'reservationMultiplier') ?? 0,
    ...(/\blineage = true/u.test(gem) && { lineage: true }),
    ...(/\bignoreMinionTypes = true/u.test(skill) && { ignoreMinionTypes: true }),
    ...(/\bsupportGemsOnly = true/u.test(skill) && { gemsOnly: true }),
  }];
});

const grants = {};
const grantedNames = new Set(gems.filter(gem => gem.granted).map(gem => gem.names.en));
for (const file of readdirSync(join(root, 'src', 'Data', 'Bases')).filter(file => file.endsWith('.lua'))) {
  for (const base of read('Bases/' + file).split(/\n(?=itemBases\[)/u)) {
    const name = field(base, 'name');
    const implicit = field(base, 'implicit');
    if (!name || !implicit) continue;
    for (const line of implicit.split('\\n')) {
      const skill = /^Grants Skill: (?:Level (?:\d+|\([^)]*\)) )?(.+)$/u.exec(line)?.[1];
      if (skill && grantedNames.has(skill)) {
        for (const label of new Set([name, gameNames.get(name)].filter(Boolean))) (grants[label] ??= []).push(skill);
      }
    }
  }
}
const rows = gems.map(gem => '    ' + JSON.stringify(gem)).join(',\n');
const supportRows = supports.map(gem => '    ' + JSON.stringify(gem)).join(',\n');
writeFileSync(new URL('../data/build-skills.json', import.meta.url), `{\n  "revision": "${revision}",\n  "grants": ${JSON.stringify(grants)},\n  "gems": [\n${rows}\n  ],\n  "supports": [\n${supportRows}\n  ]\n}\n`);
console.log({ gems: gems.filter(gem => !gem.granted).length, granted: gems.filter(gem => gem.granted).length, supports: supports.length, omitted: skipped.length });
console.log(skipped);
