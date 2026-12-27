import { readdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const root = process.argv[2] ?? '.privacy-work/pob2-engine';
const dir = join(root, 'src', 'Data');
const metadata = JSON.parse(await readFile(join(root, 'pob2-engine.json'), 'utf8'));
const names = JSON.parse(await readFile('data/filter-base-names.json', 'utf8'));
const localized = new Map(names.entries.map(({ en, ru }) => [en, ru]));
const translationDir = process.argv[3] ?? '.privacy-work/catalog-l10n';
const load = async name => JSON.parse(await readFile(join(translationDir, name), 'utf8'));
const [ruBases, ruMods, enMods, ruUniques] = await Promise.all([
  load('base_items.min.json'), load('mods.min.json'), load('mods.en.min.json'), load('uniques.min.json'),
]);
const uniqueNames = new Map(Object.values(ruUniques).filter(item => !item.is_alternate_art).map(item => [item.id, item.name]));
// Trade catalogue and PoE2DB supplements for entries absent from the RePoE unique index.
for (const [en, ru] of Object.entries({
  Byrnabas: 'Барнабас', 'Molten Tenet': 'Литой догмат', 'The Road Warrior': 'Воин дорог',
  'The Biting Gale': 'Кусачий шквал', Reverie: 'Грёза', 'Vow of Naoma': 'Клятва Наомы',
  'Pledge of Absolution': 'Обет прощения', "The Master's Reach": 'Хватка Хозяина',
  'Horns of Brynden': 'Рога Бриндена', "Eshtera's Path": 'Путь Эштеры',
  "Safrin's Resolve": 'Решимость Сафрина', "Zaida's Longevity": 'Долгожительство Заиды',
  'Splinter of Lorrata': 'Осколок Лоратты',
})) if (!uniqueNames.has(en)) uniqueNames.set(en, ru);
const markup = text => text.replace(/\[([^\]|]+)(?:\|([^\]]+))?\]/gu, (_, key, label) => label ?? key);
const numbers = /\(-?\d+(?:\.\d+)?--?\d+(?:\.\d+)?\)|-?\d+(?:\.\d+)?/gu;
const patterns = new Map();
function addTranslation(en, ru) {
  const enValues = en.match(numbers) ?? [];
  const ruValues = ru.match(numbers) ?? [];
  if (enValues.length !== ruValues.length || enValues.some((value, index) => value !== ruValues[index])) return;
  const key = en.replace(numbers, '#');
  const value = ru.replace(numbers, '#');
  if (!patterns.has(key)) patterns.set(key, value);
  else if (patterns.get(key) !== value) patterns.set(key, null);
}
for (const [id, mod] of Object.entries(enMods)) {
  if (!mod.text || !ruMods[id]?.text) continue;
  const en = markup(mod.text).split('\n');
  const ru = markup(ruMods[id].text).split('\n');
  if (en.length === ru.length) en.forEach((line, index) => addTranslation(line, ru[index]));
}
const enStats = JSON.parse(await readFile('data/item-stats.en.json', 'utf8')).groups.flatMap(group => group.entries);
const ruStats = new Map(JSON.parse(await readFile('data/item-stats.ru.json', 'utf8')).groups
  .flatMap(group => group.entries).map(entry => [entry.id, entry.text]));
for (const { id, text } of enStats) {
  if ((text.match(/#/gu)?.length ?? 0) <= 1 && ruStats.has(id) && !patterns.has(text)) addTranslation(text, ruStats.get(id));
}
const supplements = await readFile(new URL('./build-item-ru.tsv', import.meta.url), 'utf8');
for (const row of supplements.trim().split(/\r?\n/u)) {
  const [en, ru] = row.split('\t');
  if (!en || !ru) throw Error('Invalid item translation row');
  patterns.set(en.trim(), ru.trim());
}
const localizedNames = new Map(localized);
const enTree = JSON.parse(await readFile('data/build-tree.json', 'utf8')).nodes;
const ruTree = JSON.parse(await readFile('data/build-tree.ru.json', 'utf8')).nodes;
for (const [id, node] of Object.entries(enTree)) {
  if (node.name && ruTree[id]?.name) localizedNames.set(node.name, ruTree[id].name);
}
for (const { id, text } of enStats) {
  const en = id.startsWith('skill.') && text.match(/^Grants Skill: (?:Level # )?(.+)$/u)?.[1];
  const ru = ruStats.get(id)?.match(/^Дарует умение: (.+?)(?: # уровня)?$/u)?.[1];
  if (en && ru && /[А-Яа-яЁё]/u.test(ru)) localizedNames.set(en, ru);
}
for (const { names } of JSON.parse(await readFile('data/build-skills.json', 'utf8')).gems) localizedNames.set(names.en, names.ru);
for (const [en, ru] of Object.entries({
  'Dark Pact': 'Тёмный договор', Exsanguinate: 'Обескровливание', Wither: 'Увядание',
  'Pinnacle of Power': 'Вершина могущества', 'Twisted Domain': 'Искажённое владение',
  'The Trial of Chaos': 'Испытание Хаоса', 'Vaal Temple': 'Храм ваал', 'The Burning Monolith': 'Пылающий монолит',
  'Crux of Nothingness': 'Сердце пустоты', 'Trialmaster': 'Мастер испытаний',
  'The King in the Mists': 'Король в туманах', 'Arbiter of Ash': 'Вершитель пепла',
  'Xesht, We That Are One': 'Ксешт, Мы — Единое', 'Zarokh, the Temporal': 'Зарок, Властелин времени',
  'Olroth, Origin of the Fall': 'Олрот, Источник падения', 'Kosis, The Revelation': 'Козис, Откровение',
  'Sevira, Sovereign of Silas': 'Севира, правительница Силаса', "Atziri's Vault": 'Хранилище Атзири',
  'Vessel of Kulemak': 'Сосуд Кулемака', 'Runes of Aldur': 'Руны Альдура',
  'Animus Exchange': 'Обмен духом', 'Animus Splinters': 'Осколки духа', "Arohongui's Bloodmoon": 'Кровавая луна Арохонгуи',
  'Bitter Dead': 'Озлобленные мертвецы', 'Conductive Runes': 'Проводящие руны', 'Dead Ringer': 'Двойник',
  'Detonate Living': 'Подрыв живых', 'Eternal March': 'Вечный марш', 'Explosive Transmutation': 'Взрывное превращение',
  'Fragments Of The Past': 'Осколки прошлого', 'Frostflame Nova': 'Кольцо морозного пламени',
  'Grim Pillars': 'Мрачные столпы', 'Hollow Shell': 'Пустая оболочка', Leylines: 'Линии силы',
  'Powered by Verisium': 'Подпитка веризием', 'Rain of Blades': 'Дождь клинков', Refutation: 'Опровержение',
  'Remnants of Kalguur': 'Остатки Калгуура', Repulsion: 'Отталкивание', 'Runic Reprieve': 'Руническая передышка',
  'Shield Throw': 'Бросок щита', Skyfall: 'Падение с небес', 'Soul Crystal: {0}': 'Кристалл души: {0}',
  'Sulphite Grenade': 'Сульфитная граната', 'Tame Beast': 'Приручение зверя', 'Triskelion Cascade': 'Каскад трискелиона',
  'Verisium Manifestations': 'Проявления веризия', 'Voltaic Barrier': 'Электрический барьер',
  'Wardbound Minions': 'Приспешники под защитой', 'Trarthan Ingenuity': 'Изобретательность Трарты',
})) if (!localizedNames.has(en)) localizedNames.set(en, ru);
for (const [en, ru] of Object.entries({
  'Grants Skill: Parry': 'Дарует умение: Парирование',
  'Grants Skill: Raise Shield': 'Дарует умение: Поднятие щита',
  'Grants Skill: Spear Throw': 'Дарует умение: Бросок копья',
  'Grants Skill: Shrapnel Trap': 'Дарует умение: Осколочная ловушка',
  '#% increased Armour': '#% увеличение брони',
  '#% increased Rarity of Items found': '#% увеличение редкости найденных предметов',
  'Source: No longer obtainable': 'Источник: больше нельзя получить',
  'Limited to: #': 'Максимум: #',
  'containing Corrupted Magic Jewels': 'содержащих осквернённые волшебные самоцветы',
  'containing Corrupted Rare Jewels': 'содержащих осквернённые редкие самоцветы',
  '# to maximum Valour': '# к максимуму доблести',
})) patterns.set(en, ru);
const variantLabels = {
  Current: 'Текущая', Uncultivated: 'Без взращивания', 'Cultivated (Rare Jewel Effect)': 'Взращённый (эффект редких самоцветов)',
  None: 'Нет', Small: 'Малый', Medium: 'Средний', Large: 'Большой',
  'Very Small': 'Очень малый', 'Very Large': 'Очень большой', 'Ring': 'Кольцо',
  'Everything (QoL Test Variant)': 'Все эффекты (тестовый вариант)',
  Life: 'Здоровье', Mana: 'Мана', Spirit: 'Дух', Armour: 'Броня', Evasion: 'Уклонение',
  'Energy Shield': 'Энергетический щит', Strength: 'Сила', Dexterity: 'Ловкость', Intelligence: 'Интеллект',
  'No Greater Affinity': 'Без великого сродства', Unrevealed: 'Нераскрытый', 'His Dark Horizon': 'Его тёмный горизонт',
};
function localName(text) {
  const known = localizedNames.get(text) ?? variantLabels[text];
  if (known) return known;
  const historical = /^(.+) \(Pre (.+)\)$/u.exec(text);
  if (historical && localName(historical[1]) !== historical[1]) return localName(historical[1]) + ' (до ' + historical[2] + ')';
  return text;
}
const propertyLabels = {
  req: 'Требования', armour: 'Защита', weapon: 'Оружие', flask: 'Флакон', charm: 'Оберег',
  quality: 'Предел качества', socketLimit: 'Предел гнёзд', level: 'уровень', str: 'сила', dex: 'ловкость', int: 'интеллект',
  Armour: 'броня', Evasion: 'уклонение', EnergyShield: 'энергетический щит', Ward: 'барьер',
  MovementPenalty: 'штраф к скорости передвижения', BlockChance: 'шанс блока',
  PhysicalMin: 'мин. физический урон', PhysicalMax: 'макс. физический урон', CritChanceBase: 'базовый шанс крит. удара',
  AttackRateBase: 'базовые атаки в секунду', Range: 'дальность',
  FireMin: 'мин. урон от огня', FireMax: 'макс. урон от огня', ColdMin: 'мин. урон от холода', ColdMax: 'макс. урон от холода',
  LightningMin: 'мин. урон от молнии', LightningMax: 'макс. урон от молнии', ChaosMin: 'мин. урон хаосом', ChaosMax: 'макс. урон хаосом',
  ReloadTimeBase: 'базовое время перезарядки', duration: 'длительность', chargesUsed: 'расход зарядов',
  chargesMax: 'максимум зарядов', buff: 'эффект', life: 'здоровье', mana: 'мана',
};
const charmBuffs = {
  'Immune to Freeze': 'Иммунитет к заморозке', 'You are Immune to Bleeding': 'Иммунитет к кровотечению',
  'Immune to Poison': 'Иммунитет к отравлению', 'Immune to Ignite': 'Иммунитет к поджогу',
  'Immune to Shock': 'Иммунитет к шоку', 'Cannot be Stunned': 'Не может быть оглушён',
  'Your speed is unaffected by Slows': 'Замедления не влияют на вашу скорость', 'Immune to Curses': 'Иммунитет к проклятиям',
};
function translate(line) {
  const prefix = line.match(/^(?:\{[^}]+\})+/u)?.[0] ?? '';
  const text = line.slice(prefix.length);
  if (text === 'You take {0:+%}% of damage from Blocked Hits while Blocking') {
    return prefix + 'При блокировании вы получаете часть урона от заблокированных ударов';
  }
  const headers = { 'Variant': 'Вариант', 'Version': 'Версия', 'Base Variant': 'Вариант базы', 'League': 'Лига', 'Implicits': 'Собственных свойств',
    'Radius': 'Радиус', 'Sockets': 'Гнёзда', 'LevelReq': 'Требуемый уровень',
    'Selected Variant': 'Выбранный вариант', 'Selected Variant Group': 'Выбранная группа вариантов' };
  const header = text.match(/^([^:]+): (.*)$/u);
  if (header && headers[header[1]]) {
    const value = localName(header[2]).replace(/^Pre /u, 'До ');
    return prefix + headers[header[1]] + ': ' + value;
  }
  const source = /^Source: Drops from unique\{([^}]+)\}(?: in normal\{([^}]+)\})?$/u.exec(text);
  if (source) return prefix + 'Источник: добыча с босса «' + localName(source[1]) + '»' +
    (source[2] ? ' в области «' + localName(source[2]) + '»' : '');
  const act = /^Source: Drops in Act (\d+)$/u.exec(text);
  if (act) return prefix + 'Источник: выпадает в акте ' + act[1];
  const granted = /^Grants Skill: (?:Level (\([^)]*\)|\d+) )?(.+)$/u.exec(text);
  if (granted && localName(granted[2]) !== granted[2]) {
    return prefix + 'Дарует умение: ' + localName(granted[2]) + (granted[1] ? ' ' + granted[1] + ' уровня' : '');
  }
  const gained = /^(\+\([^)]*\)) to Level of all (.+) Skills$/u.exec(text);
  if (gained) return prefix + gained[1] + ' к уровню всех умений «' + localName(gained[2]) + '»';
  const radial = /^Passives in radius of (.+) can be Allocated without being connected to your tree$/u.exec(text);
  if (radial) return prefix + 'Пассивные умения в радиусе «' + localName(radial[1]) + '» можно выбрать без соединения с деревом';
  const radiusBonus = /^(Small|Notable) Passive Skills in Radius also grant (.+)$/u.exec(text);
  if (radiusBonus) return prefix + (radiusBonus[1] === 'Small' ? 'Малые' : 'Значимые') + ' пассивные умения в радиусе также дают: ' + translate(radiusBonus[2]);
  if (localizedNames.has(text)) return prefix + localizedNames.get(text);
  if (/^Requires Level \d+$/u.test(text)) return prefix + text.replace('Requires Level', 'Требуемый уровень:');
  const values = text.match(numbers) ?? [];
  const translated = patterns.get(text.replace(numbers, '#'));
  if (!translated || (translated.match(/#/gu)?.length ?? 0) !== values.length) return line;
  let index = 0;
  return prefix + translated.replace(/#/gu, () => values[index++]).replace(/\s*\n\s*/gu, ' ');
}
function translateAffix(id, lines) {
  const en = markup(enMods[id]?.text ?? '').split('\n');
  const ru = markup(ruMods[id]?.text ?? '').split('\n');
  return lines.map((line, index) => {
    // Keep source values when the localized export describes a different roll or variant.
    const values = line.match(numbers) ?? [];
    if (en[index] === line && ru.length === en.length && ru[index] &&
        JSON.stringify(ru[index].match(numbers) ?? []) === JSON.stringify(values)) return ru[index];
    return translate(line);
  });
}
const decode = value => value.replace(/\\(n|r|t|"|\\)/gu, (_, char) => ({n:'\n', r:'\r', t:'\t'}[char] ?? char));
const quoted = /"((?:[^"\\]|\\.)*)"/gu;
const fileStem = path => path.split(/[\\/]/u).at(-1).replace(/\.lua$/u, '');
const field = (source, key) => {
  const match = source.match(new RegExp('^\\s*' + key + ' = "((?:[^"\\\\]|\\\\.)*)"', 'mu'));
  return match ? decode(match[1]) : '';
};
async function files(folder) {
  const entries = await readdir(folder, { withFileTypes: true });
  return (await Promise.all(entries.map(entry => {
    const path = join(folder, entry.name);
    if (entry.isDirectory()) return files(path);
    return entry.name.endsWith('.lua') ? [path] : [];
  }))).flat().sort();
}

const bases = [];
const jewelTags = new Map();
const weaponClasses = new Map();
const weaponItemClasses = {
  'One Hand Axe': 'One Hand Axes', 'Two Hand Axe': 'Two Hand Axes', Bow: 'Bows', Crossbow: 'Crossbows',
  Dagger: 'Daggers', 'Fishing Rod': 'Fishing Rods', Flail: 'Flails', Focus: 'Foci',
  'One Hand Mace': 'One Hand Maces', 'Two Hand Mace': 'Two Hand Maces', Quiver: 'Quivers',
  Sceptre: 'Sceptres', Shield: 'Shields', Spear: 'Spears', Staff: 'Staves',
  'Staff · Warstaff': 'Quarterstaves', 'One Hand Sword': 'One Hand Swords', 'Two Hand Sword': 'Two Hand Swords',
  Talisman: 'Talismans', Trap: 'Traps', Wand: 'Wands',
};
for (const path of await files(join(dir, 'Bases'))) {
  const source = await readFile(path, 'utf8');
  for (const [, id, body] of source.matchAll(/^itemBases\["([^"]+)"\] = \{([\s\S]*?)^\}/gmu)) {
    const name = field(body, 'name');
    if (!name) throw Error('Missing base name ' + id);
    const category = [field(body, 'type'), field(body, 'subType')].filter(Boolean).join(' · ');
    const weaponClass = weaponItemClasses[category] ?? weaponItemClasses[category.split(' · ')[0]];
    if (weaponClass) weaponClasses.set(name, weaponClass);
    const properties = [...body.matchAll(/^\s*(req|armour|weapon|flask|quality|socketLimit|charm) = (.+?),?$/gmu)]
      .map(([, key, value]) => key + ': ' + value.replace(/\s*,\s*$/u, '').replace(/^\{\s*|\s*\}$/gu, '').replace(/,\s*$/u, ''))
      .filter(line => !line.endsWith(': '));
    const implicit = field(body, 'implicit');
    const ru = ruBases[id]?.name || localized.get(name);
    if (ru && !localizedNames.has(name)) localizedNames.set(name, ru);
    const quality = Number(body.match(/^\s*quality = (\d+)/mu)?.[1] ?? 0);
    const qualityStats = [...body.matchAll(/^\s*(weapon|armour|flask) = \{([^\n]*)\}/gmu)]
      .flatMap(([, , section]) => [...section.matchAll(/\b(PhysicalMin|PhysicalMax|Armour|Evasion|EnergyShield|Ward|life|mana) = (\d+(?:\.\d+)?)/gu)])
      .map(([, key, value]) => ({ en: key, ru: propertyLabels[key], value: Number(value) }));
    if (fileStem(path) === 'jewel' && !/^\s*hidden = true/mu.test(body)) {
      const tags = body.match(/^\s*tags = \{([^\n]*)\}/mu)?.[1] ?? '';
      jewelTags.set(id, new Set([...tags.matchAll(/([\w]+) = true/gu)].map(match => match[1])));
    }
    bases.push({ id, name, ...(ru ? { ru } : {}), category, family: category === 'Charm' ? 'charm' : fileStem(path),
      ...(quality && qualityStats.length ? { quality, qualityStats } : {}),
      text: [...properties, implicit].filter(Boolean).join('\n'),
      textRu: [...properties.map(line => line.replace(/\b(\w+)(?=:| =)/gu, (key) => propertyLabels[key] ?? key)
        .replace(quoted, (_, label) => '"' + (charmBuffs[label] ?? translate(label)) + '"')),
        ...implicit.split('\n').map(translate)].filter(Boolean).join('\n') });
  }
}
const uniques = [];
const byBaseName = new Map(bases.map(base => [base.name, base]));
function addUnique(raw, fallbackFamily = '') {
  const [name, base, ...lines] = raw.trim().split(/\r?\n/u);
  if (!name || !base) return;
  const mods = lines.map(line => line.replace(/\{tags:[^}]*\}/gu, ''));
  const textRu = mods.map(translate);
  const options = new Map();
  for (const [index, line] of mods.entries()) {
    const ids = line.match(/\{variant:([^}]+)\}/u)?.[1];
    if (!ids) continue;
    const label = textRu[index].replace(/^(?:\{[^}]+\})+/u, '').trim();
    if (!/[А-Яа-яЁё]/u.test(label)) continue;
    for (const id of ids.match(/\d+/gu) ?? []) if (!options.has(Number(id))) options.set(Number(id), label);
  }
  let variantIndex = 0;
  for (const [index, line] of mods.entries()) {
    if (!line.startsWith('Variant: ')) continue;
    variantIndex++;
    const fallback = options.get(variantIndex);
    if (fallback && !/[А-Яа-яЁё]/u.test(textRu[index].slice('Вариант: '.length))) textRu[index] = 'Вариант: ' + fallback;
  }
  uniques.push({ name, base, ru: uniqueNames.get(name), baseRu: byBaseName.get(base)?.ru ?? localized.get(base) ?? (base === 'Ring' ? 'Кольцо' : undefined),
    family: byBaseName.get(base)?.family ?? fallbackFamily,
    text: mods.join('\n'), textRu: textRu.join('\n') });
}
for (const path of await files(join(dir, 'Uniques'))) {
  const source = await readFile(path, 'utf8');
  for (const [, , raw] of source.matchAll(/\[(=*)\[([\s\S]*?)\]\1\]/gu)) {
    addUnique(raw, fileStem(path));
  }
}
const generatedOutput = await readFile(process.argv[4] ?? '.privacy-work/generated-uniques-output.txt', 'utf8');
const generated = generatedOutput.match(/\r?\nGENERATED_UNIQUES\r?\n([^\r\n]+)\r?\nEND_GENERATED_UNIQUES/u);
if (!generated) throw Error('Missing generated PoB2 uniques');
for (const raw of JSON.parse(generated[1])) addUnique(raw);
const affixes = [];
const jewelAffixes = new Map([...jewelTags.keys()].map(id => [id, []]));
for (const [file, family] of [['Item', 'equipment'], ['Jewel', 'jewels'], ['Flask', 'flasks'], ['Charm', 'charms'],
  ['Corrupted', 'equipment'], ['ItemExclusive', 'equipment'], ['Runes', 'other'], ['Veiled', 'equipment']]) {
  const mods = await readFile(join(dir, 'Mod' + file + '.lua'), 'utf8');
  for (const [, id, body] of mods.matchAll(/^\s*\["([^"]+)"\] = \{ (.*) \},\s*$/gmu)) {
    const match = body.match(/^(?:type = "([^"]+)", )?affix = "((?:[^"\\]|\\.)*)", (.*?)\bstatOrder =/u);
    if (!match) continue;
    const [, category, name, stat] = match;
    const lines = [...stat.matchAll(quoted)].map(([, value]) => decode(value));
    if (!lines.length || lines.some(line => /\bDNT[- ]UNUSED\b/iu.test(line))) continue;
    const level = Number(body.match(/\blevel = (\d+)/u)?.[1] ?? 0);
    const translated = translateAffix(id, lines);
    const display = lines.map(line => {
      if (line === 'You take {0:+%}% of damage from Blocked Hits while Blocking') return 'You take a portion of damage from blocked hits while blocking';
      return line;
    });
    if (display.length === 1 && display[0] === '(1-38)' && /RandomKeystoneFromTable/u.test(id)) {
      display[0] = 'Random keystone (1 of 38)';
      translated[0] = 'Случайное ключевое умение (1 из 38)';
    }
    if (family === 'jewels' && (category === 'Prefix' || category === 'Suffix')) {
      const keys = [...(body.match(/\bweightKey = \{([^}]*)\}/u)?.[1] ?? '').matchAll(quoted)].map(match => match[1]);
      const weights = (body.match(/\bweightVal = \{([^}]*)\}/u)?.[1] ?? '').match(/-?\d+/gu)?.map(Number) ?? [];
      for (const [baseId, tags] of jewelTags) {
        const index = keys.findIndex(key => tags.has(key));
        if (index >= 0 && weights[index] > 0) jewelAffixes.get(baseId).push(id);
      }
    }
    affixes.push({ id, family, category: category ?? 'Other', name: decode(name) || display[0],
      ru: (name && ruMods[id]?.name) || translated[0], level, text: display.join('\n'), textRu: translated.join('\n') });
  }
}
if (bases.length < 500 || uniques.length < 300 || affixes.length < 1000) throw Error('Incomplete PoB2 catalogue export');
await writeFile('data/build-item-reference.json', JSON.stringify({
  version: metadata.version, revision: metadata.revision, bases, uniques, affixes, jewelAffixes: Object.fromEntries(jewelAffixes),
}) + '\n');
await writeFile('data/build-weapon-base-classes.json', JSON.stringify(Object.fromEntries(weaponClasses)) + '\n');
for (const [kind, entries] of Object.entries({ bases, uniques, affixes })) {
  console.log(kind, { total: entries.length, localizedNames: entries.filter(item => item.ru).length,
    localizedText: entries.filter(item => item.text && item.text !== item.textRu).length });
}
