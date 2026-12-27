import { parseItemString } from './price-check/item-parser';

const qualityLine = /^(Quality|Качество):\s*\+?(\d+)%(.*)$/mu;
const scaledProperty = /^(Physical Damage|Физический урон|Armour|Броня|Evasion Rating|Уклонение|Рейтинг уклонения|Energy Shield|Энергетический щит|Runic Ward|Рунический барьер|Рунический покров|Руническая защита):([ \t]*)(\d+(?:[ \u00a0\u202f]\d{3})*)(?:([-–])(\d+(?:[ \u00a0\u202f]\d{3})*))?(.*)$/gmu;
const flaskClass = /^(?:Item Class: (?:Life|Mana) Flasks|Класс предмета: Флаконы (?:здоровья|маны))\s*$/imu;
const flaskRecovery = /^(Recovers[ \t]+|Восстанавливает[ \t]+)(\d+(?:[ \u00a0\u202f]\d{3})*)([ \t]+(?:Life|Mana|здоровья|маны).*)$/gmu;
const charmClass = /^(?:Item Class: Charms|Класс предмета: Обереги)\s*$/imu;
const charmDuration = /^(Lasts[ \t]+|Длится[ \t]+)(\d+(?:[.,]\d+)?)([ \t]+(?:Seconds?|сек).*)$/gimu;
const casterClass = /^(?:Item Class: (?:Wands|Staves|Sceptres)|Класс предмета: (?:Жезлы|Посохи|Скипетры))\s*$/imu;
const catalystQuality = /^(?:Quality \(([^)]+) Modifiers\)|Качество \(([^)]+)\)):\s*\+?(\d+)%(.*)$/mu;
const catalystTags = [
  ['life', 'жизнь', 'здоровье', 'здоровья'], ['mana', 'мана', 'маны'],
  ['defence', 'defences', 'armour', 'evasion', 'energy shield', 'защита', 'защиты', 'броня', 'уклонение', 'энергетический щит'],
  ['physical', 'физический', 'физического урона'], ['fire', 'огонь', 'огня'], ['cold', 'холод', 'холода'],
  ['lightning', 'молния', 'молнии'], ['chaos', 'хаос', 'хаоса'], ['attack', 'атака', 'атак'],
  ['caster', 'чары', 'чар'], ['speed', 'скорость', 'скорости'],
  ['attribute', 'характеристика', 'характеристики', 'характеристик'], ['minion', 'приспешник', 'приспешники', 'приспешников'],
];
const catalystTypes = ['Life', 'Mana', 'Defence', 'Physical', 'Fire', 'Cold', 'Lightning', 'Chaos', 'Attack', 'Caster', 'Speed', 'Attribute', 'Minion'];
const catalystRussian = ['здоровье', 'мана', 'защита', 'физический', 'огонь', 'холод', 'молния', 'хаос', 'атака', 'чары', 'скорость', 'характеристика', 'приспешник'];
const catalystClass = /^(?:Item Class: (?:Rings|Amulets|Jewels)|Класс предмета: (?:Кольца|Амулеты|Самоцветы))\s*$/imu;

export function itemQuality(text: string) {
  const value = Number(qualityLine.exec(text)?.[2] ?? catalystQuality.exec(text)?.[3] ?? 0);
  return Number.isInteger(value) ? value : 0;
}
export function itemQualityLimit(text: string) {
  const previous = itemQuality(text);
  if (/^(?:Refined Breach Ring|Очищенное кольцо Разлома)\s*$/imu.test(text)) return Math.max(45, previous);
  if (/^(?:Breach Ring|Кольцо Разлома)\s*$/imu.test(text)) return Math.max(40, previous);
  if (/^(?:Exceptional |Исключительн[а-я]+ )/imu.test(text)) return Math.max(30, previous);
  return Math.max(20, previous);
}
function catalystMatches(text: string, selectedType?: string) {
  const header = catalystQuality.exec(text);
  const type = (header?.[1] ?? header?.[2] ?? selectedType)?.toLowerCase().replace(/^свойства?:?\s*/u, '');
  const tags = catalystTags.find(group => type && group.includes(type));
  if (!tags) return [];
  return parseItemString(text).mods.filter(mod => mod.group?.tags.some(tag => tags.includes(tag.toLowerCase())) &&
    /^[+-]?\d+(?:[.,]\d+)?(?:\([^)]*\))?[^\d]*$/u.test(mod.text));
}
export function itemCatalystOptions(text: string, language: 'ru' | 'en') {
  if (!catalystClass.test(text) || catalystQuality.test(text)) return [];
  return catalystTypes.flatMap((id, index) => catalystMatches(text, id).length ?
    [{ id, label: language === 'ru' ? catalystRussian[index]! : id }] : []);
}

export function canPreviewItemQuality(text: string, selectedType?: string) {
  return /^(?:Item Class|Класс предмета):/mu.test(text) &&
    !/(?:per \d+% Quality|за каждые \d+% качества|Quality instead|качество вместо)/iu.test(text) &&
    (catalystQuality.test(text) || selectedType ? catalystMatches(text, selectedType).length > 0 :
      [...text.matchAll(scaledProperty)].length > 0 || flaskClass.test(text) && [...text.matchAll(flaskRecovery)].length > 0 ||
      charmClass.test(text) && [...text.matchAll(charmDuration)].length > 0 || casterClass.test(text));
}

export function previewItemQuality(text: string, quality: number, selectedType?: string) {
  const previous = itemQuality(text);
  if (!Number.isInteger(quality) || quality < 0 || quality > itemQualityLimit(text) ||
      quality === previous || !canPreviewItemQuality(text, selectedType)) return text;
  const scale = (100 + quality) / (100 + previous);
  const adjust = (value: string) => String(Math.round(Number(value.replace(/[ \u00a0\u202f]/gu, '')) * scale));
  const catalyst = catalystQuality.exec(text);
  if (catalyst || selectedType) {
    const matches = new Set(catalystMatches(text, selectedType).map(mod => mod.group!.header + '\n' + mod.text));
    let group = '';
    const updated = text.split(/\r?\n/u).map(line => {
      if (/^(?:\{|----)/u.test(line.trim())) group = line.trim();
      if (!matches.has(group + '\n' + line.trim())) return line;
      return line.replace(/^(\+|-)?(\d+(?:[.,]\d+)?)/u, (_, sign: string | undefined, value: string) => {
        const precision = value.split(/[.,]/u)[1]?.length ?? 0;
        const scaled = (Number(value.replace(',', '.')) * scale).toFixed(precision);
        return (sign ?? '') + (value.includes(',') ? scaled.replace('.', ',') : scaled);
      });
    }).join('\n');
    if (catalyst) return updated.replace(catalyst[0], catalyst[0].replace(/\+?\d+%/u, '+' + quality + '%'));
    const index = catalystTypes.indexOf(selectedType!);
    if (index < 0) return text;
    const label = /^Класс предмета:/mu.test(text) ? `Качество (${catalystRussian[index]})` : `Quality (${selectedType} Modifiers)`;
    return updated.replace(/^(-{4,})$/mu, `$1\n${label}: +${quality}%`);
  }
  const isFlask = flaskClass.test(text), isCharm = charmClass.test(text);
  const withProperties = isFlask ? text.replace(flaskRecovery, (_, prefix, value, rest) => prefix + adjust(value) + rest) :
    isCharm ? text.replace(charmDuration, (_, prefix, value, rest) => {
      const duration = String(Math.round(Number(value.replace(',', '.')) * scale * 10) / 10);
      return prefix + (value.includes(',') ? duration.replace('.', ',') : duration) + rest;
    }) :
    text.replace(scaledProperty,
    (_, label, gap, minimum, delimiter, maximum, rest) =>
      `${label}:${gap}${adjust(minimum)}${delimiter ? delimiter + adjust(maximum) : ''}${rest}`);
  if (qualityLine.test(text)) return withProperties.replace(qualityLine, (_, label, _value, rest) => `${label}: +${quality}%${rest}`);
  const label = /^Класс предмета:/mu.test(text) ? 'Качество' : 'Quality';
  const firstProperty = [...withProperties.matchAll(isFlask ? flaskRecovery : isCharm ? charmDuration : scaledProperty)][0]?.index;
  if (firstProperty === undefined) return withProperties.replace(/^(-{4,})$/mu, `$1\n${label}: +${quality}%`);
  return withProperties.slice(0, firstProperty) + `${label}: +${quality}%\n` + withProperties.slice(firstProperty);
}
