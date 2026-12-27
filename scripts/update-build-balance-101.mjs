import fs from 'node:fs';
import { join } from 'node:path';

const source = process.argv[2] ?? '.privacy-work/poe2-101';
const read = file => JSON.parse(fs.readFileSync(file, 'utf8'));
const en = read(join(source, 'skills.en.min.json'));
const ru = read(join(source, 'skills.ru.min.json'));
const mods = read(join(source, 'mods.en.min.json'));
const patch = { version: '1.0.1.2.2', source: 'https://repoe-fork.github.io/poe2/' };
const gems = read('data/build-skills.json');
const items = read('data/build-item-reference.json');

const unmark = text => text.replace(/\[([^|\]]+)(?:\|([^\]]+))?\]/g, (_, key, label) => label ?? key);
const crossbow = new Map([
  ['FragmentationRounds', 'FragmentationRoundsPlayer'], ['IceShards', 'IceShardsPlayer'],
  ['RapidShot', 'RapidShotPlayer'], ['GalvanicRounds', 'GalvanicRoundsPlayer'],
  ['ArmourPiercingRounds', 'ArmourPiercingBoltsPlayer'], ['ShockburstShards', 'ShockburstShardsPlayer'],
]);
const described = new Set(['Detonate', 'Contagion', 'HeraldOfPlague', 'ContingencyPlan', 'FireTrap', 'PoisonTrap',
  'FreezingTrap', 'ConcussiveTrap', 'ClusterTrap', 'Cyclone', 'Backstab', 'LivingBomb']);
for (const gem of gems.gems) {
  const skill = en[gem.pobSkillId];
  const levels = gem.levels.map((_, index) => gem.tier + index);
  const shot = en[crossbow.get(gem.id)];
  if (shot) {
    gem.firingMana = levels.map(level => shot.per_level[level]?.costs?.Mana);
    if (!gem.firingMana.every(Number.isFinite)) throw Error('Missing firing costs: ' + gem.id);
  }
  if (described.has(gem.id)) {
    for (const [lang, data] of Object.entries({ en, ru })) {
      const description = data[gem.pobSkillId]?.active_skill?.description;
      if (description) gem.descriptions[lang] = unmark(description);
    }
    if (gem.id === 'Detonate') {
      gem.kind = 'spell';
      gem.types = skill.active_skill.types;
    }
  }
  if (!gem.damage && !gem.attack) continue;
  const set = skill?.stat_sets?.[0];
  if (!set) throw Error('Missing first stat set: ' + gem.id);
  if (gem.damage) {
    const statIndex = new Map(set.static.stats.map((stat, index) => [stat.id, index]));
    const hit = level => {
      const row = set.per_level[level]?.stats;
      const minimum = row?.[statIndex.get('spell_minimum_base_' + gem.damage.type + '_damage')]?.value;
      const maximum = row?.[statIndex.get('spell_maximum_base_' + gem.damage.type + '_damage')]?.value;
      const crit = set.per_level[level]?.crit_chance ?? set.static.crit_chance;
      if (![minimum, maximum, crit].every(Number.isFinite)) throw Error('Missing spell damage: ' + gem.id + ' ' + level);
      return [minimum, maximum, crit / 100];
    };
    gem.damage.castTime = skill.cast_time / 1000;
    gem.damage.levels = levels.map(hit);
    if (gem.types.includes('Fire')) {
      const level = levels.at(-1) + 1;
      gem.damage.levels.push(hit(level));
      gem.bonusLevelMana = skill.per_level[level]?.costs?.Mana;
      if (!Number.isFinite(gem.bonusLevelMana)) throw Error('Missing bonus level mana: ' + gem.id);
    }
  } else {
    gem.attack.levels = levels.map(level => {
      const factor = set.per_level[level]?.damage_multiplier;
      if (!Number.isFinite(factor)) throw Error('Missing attack factor: ' + gem.id + ' ' + level);
      return [factor / 100, skill.per_level[level]?.attack_speed_multiplier ?? skill.static?.attack_speed_multiplier ?? 0];
    });
    gem.attack.convertedPercent = set.static.stats.find(stat =>
      stat.id === 'active_skill_base_physical_damage_%_to_convert_to_' + gem.attack.conversion)?.value;
    if (!Number.isFinite(gem.attack.convertedPercent)) throw Error('Missing damage conversion: ' + gem.id);
  }
  for (const level of levels) {
    const mana = skill.per_level[level]?.costs?.Mana;
    if (Number.isFinite(mana)) gem.levels[level - gem.tier][2] = mana;
  }
}
for (const support of gems.supports) {
  if (!['MultiTrapSupport', 'StreamlinedRoundsSupport'].includes(support.id)) continue;
  support.manaCostMultiplier = (en[support.pobSkillId]?.static?.cost_multiplier ?? 100) / 100;
  for (const [lang, data] of Object.entries({ en, ru })) {
    const lines = (data[support.pobSkillId]?.stat_sets ?? []).flatMap(set => Object.values(set.static?.stat_text ?? {}))
      .filter(line => typeof line === 'string').map(unmark);
    if (lines.length) support.descriptions[lang] = [...new Set(lines)].join(' ');
  }
}
let affixCount = 0;
for (const affix of items.affixes) {
  if (!/^(?:(?:Fire|Cold|Lightning|Chaos)DamagePercent[1-4]|SpellDamage[1-6])$/u.test(affix.id)) continue;
  const [values] = mods[affix.id]?.stats ?? [];
  if (!values || ![values.min, values.max].every(Number.isFinite)) throw Error('Missing roll range: ' + affix.id);
  for (const key of ['text', 'textRu']) {
    if (!/\(\d+-\d+\)/u.test(affix[key])) throw Error('Unmatched range: ' + affix.id + ' ' + key);
    affix[key] = affix[key].replace(/\(\d+-\d+\)/u, `(${values.min}-${values.max})`);
  }
  affixCount++;
}
if (affixCount !== 22) throw Error('Expected 22 jewellery affixes');
items.balance = patch;
gems.balance = patch;
const rows = records => records.map(record => '    ' + JSON.stringify(record)).join(',\n');
fs.writeFileSync('data/build-skills.json', `{\n  "revision": "${gems.revision}",\n  "balance": ${JSON.stringify(patch)},\n  "grants": ${JSON.stringify(gems.grants)},\n  "gems": [\n${rows(gems.gems)}\n  ],\n  "supports": [\n${rows(gems.supports)}\n  ]\n}\n`);
fs.writeFileSync('data/build-item-reference.json', JSON.stringify(items) + '\n');
console.log(`Synchronized ${affixCount} jewellery ranges and the supported skill data with RePoE ${patch.version}`);
