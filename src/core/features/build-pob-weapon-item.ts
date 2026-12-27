import classes from '../../../data/build-weapon-base-classes.json';

const bases = Object.entries(classes).sort(([a], [b]) => b.length - a.length);

/** Rebuild the clipboard identity for compact PoB2 weapons using the pinned base class. */
export function importPobWeaponItem(text: string) {
  if (/^(?:Item Class|Класс предмета):/mu.test(text)) return text;
  const [rarity, ...lines] = text.trim().split(/\r?\n/u);
  const kind = /^Rarity: (Normal|Magic|Rare|Unique)$/iu.exec(rarity ?? '')?.[1]?.toLowerCase();
  if (!kind) return text;
  const identity = lines.splice(0, kind === 'rare' || kind === 'unique' ? 2 : 1);
  const title = identity.at(-1);
  if (!title) return text;
  const itemClass = bases.find(([base]) => title === base ||
    (kind === 'magic' && ` ${title} `.includes(` ${base} `)))?.[1];
  if (!itemClass) return text;
  if (lines[0] !== '--------') lines.unshift('--------');
  return [`Item Class: ${itemClass}`, rarity, ...identity, ...lines].join('\n');
}
