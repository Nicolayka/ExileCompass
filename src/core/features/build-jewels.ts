import { normalizeRarity, parseItemString } from './price-check/item-parser';
export { isBuildJewelSocket } from './build-tree';

const bases = new Set(['Ruby', 'Emerald', 'Sapphire', 'Diamond', 'Рубин', 'Изумруд', 'Сапфир', 'Алмаз']);

export function parseBuildJewel(value: unknown) {
  if (typeof value !== 'string' || value.length > 24000 || !/^(?:Item Class: Jewels|Класс предмета: Самоцветы)\s*$/mu.test(value)) return;
  const item = parseItemString(value);
  const rarity = normalizeRarity(item.rarity);
  if (!bases.has(item.baseType) || !['normal', 'magic', 'rare'].includes(rarity) ||
      /^(?:Unidentified|Неопознано|Неопознанный)\s*$/miu.test(value)) return;
  return item;
}

export function importBuildJewel(value: string): string | undefined {
  if (/^(?:Item Class|Класс предмета):/mu.test(value)) return parseBuildJewel(value) ? value : undefined;
  const [rarity, ...lines] = value.split(/\r?\n/u).map(line => line.trim()).filter(Boolean);
  const classification = /^Rarity: (NORMAL|MAGIC|RARE)$/iu.exec(rarity ?? '');
  if (!classification) return;
  const header = ['Item Class: Jewels', rarity!];
  if (lines.includes('--------')) {
    const text = [...header, ...lines].join('\n');
    return parseBuildJewel(text) ? text : undefined;
  }
  // PoB's compact item format places metadata and modifiers after one or two identity lines.
  const identity = lines.splice(0, classification[1]!.toLowerCase() === 'rare' ? 2 : 1);
  const mods = lines.filter(line => !/^(?:Implicits|Item Level|Base Type Id|Unique ID|League): /u.test(line));
  const text = [...header, ...identity, '--------', ...mods].join('\n');
  return parseBuildJewel(text) ? text : undefined;
}
