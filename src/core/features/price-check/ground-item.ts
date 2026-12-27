import type { BaseCatalog } from '../market-api/base-catalog';
import type { Lang } from '../../../shared/types';

export type GroundItemBase = { locale: Lang; type: string; name?: string };
const normalized = (text: string) => text.normalize('NFC').replace(/[’‘]/gu, "'").replace(/\s+/gu, ' ').trim().toLowerCase();
const knownUnique: Record<Lang, { name: string; type: string }> = {
  ru: { name: 'Прибежище Джофри', type: 'Одеяние досточтимого' },
  en: { name: "Geofri's Sanctuary", type: 'Revered Vestments' },
};

export function groundItemBases(lines: string[], catalogs: BaseCatalog[]): GroundItemBase[] {
  const keys = new Set(lines.slice(0, 150).map(line => normalized(line)
    .replace(/^\d+\s*[x×х]\s*/iu, '').replace(/\s*[x×х]\s*\d+$/iu, '')));
  const matches = new Map<string, GroundItemBase>();
  const basesOfUniques = new Set<string>();
  for (const { locale, uniques } of catalogs) {
    const entries = Array.isArray(uniques) ? uniques : [];
    for (const entry of [...entries, knownUnique[locale]]) {
      if (typeof entry?.name !== 'string' || typeof entry.type !== 'string') continue;
      const { name, type } = entry;
      const key = normalized(name);
      if (!keys.has(key) && !keys.has(key + ' ' + normalized(type))) continue;
      if (!matches.has(key)) matches.set(key, { locale, name, type });
      basesOfUniques.add(normalized(type));
    }
  }
  for (const { locale, types } of catalogs) {
    for (const type of types) {
      const key = normalized(type);
      if (keys.has(key) && !matches.has(key) && !basesOfUniques.has(key)) matches.set(key, { locale, type });
    }
  }
  return [...matches.values()];
}
