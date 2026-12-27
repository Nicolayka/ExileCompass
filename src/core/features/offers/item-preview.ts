import type { ItemStatRow } from '../market-api/stat-catalog';
import type { SourceItemView } from '../price-check/source-item-view';
import type { ItemTooltip, TooltipLine } from '../price-check/tooltip';
import { corruptionUpgradeHeader, itemMetadataHeader } from '../price-check/item-sources';

const itemName = (name: string) => name.normalize('NFC').trim().replace(/\s+/gu, ' ').toLowerCase();
const itemStatus = /^(?:Corrupted|Осквернено|Mirrored|Отражено|Split|Разделено|Unidentified|Неопознано|Sanctified|Освящено|Fractured|Расколото|Desecrated|Осквернено нечестием)$/iu;

function trailingFlavour(item: SourceItemView, rows: ReadonlyMap<number, ItemStatRow>): Set<number> {
  if (item.rarity !== 'unique') return new Set();
  const blocks: NonNullable<SourceItemView['lines']>[] = [[]];
  for (const line of item.lines ?? []) {
    if (line.separator) blocks.push([]);
    else if (!itemStatus.test(line.text)) blocks.at(-1)!.push(line);
  }
  const last = blocks.findLastIndex(block => block.length > 0);
  if (last < 1 || !blocks.slice(0, last).some(block => block.some(line =>
    line.sourceKind || rows.get(line.lineIndex)?.propertyIndex === undefined && rows.has(line.lineIndex)))) return new Set();
  const prose = blocks[last]!;
  if (prose.some(line => line.sourceKind || rows.has(line.lineIndex) || itemMetadataHeader(line.text) ||
      /^(?:[+-]?\d|[^:]+:\s)|\d\s*%/u.test(line.text))) return new Set();
  return new Set(prose.map(line => line.lineIndex));
}

export function capturedOfferTooltip(offerName: string, item: SourceItemView, rows: ItemStatRow[]): ItemTooltip | undefined {
  const expected = itemName(offerName);
  if (!expected || !item.title.length || ![item.title[0]!, item.title.join(' ')].some(name => itemName(name) === expected)) return undefined;
  return copiedItemTooltip(item, rows);
}

export function copiedItemTooltip(item: SourceItemView, rows: ItemStatRow[] = [], grouped = false): ItemTooltip {
  const lines: ItemTooltip['lines'] = item.title.map((text, index) => ({ text, kind: index === 0 ? 'name' : 'type' }));
  const rowsByLine = new Map<number, ItemStatRow>();
  for (const row of rows) {
    if (row.lineIndex !== undefined) rowsByLine.set(row.lineIndex, row);
  }
  const prose = grouped ? trailingFlavour(item, rowsByLine) : new Set<number>();
  let corruption = false, flavour = false, annotation: string | undefined, previousAffix: string | undefined;
  for (const line of item.lines ?? []) {
    if (line.separator) { corruption = false; flavour = false; annotation = undefined; previousAffix = undefined; continue; }
    const row = rowsByLine.get(line.lineIndex);
    const metadata = grouped ? corruptionUpgradeHeader(line.text) ?? itemMetadataHeader(line.text) : undefined;
    if (metadata) {
      corruption = Boolean(corruptionUpgradeHeader(line.text));
      annotation = [metadata.title, ...metadata.tags].join(' · ');
      continue;
    }
    const affix = row?.affix?.kind ?? (line.sourceKind === 'implicit' ? 'implicit' : undefined);
    const isCorrupted = /^(Corrupted|Осквернено)$/iu.test(line.text);
    if (grouped && /^[«“"]/u.test(line.text) && !row?.affix && !line.sourceKind) flavour = true;
    const group = !grouped ? undefined : isCorrupted ? 'corrupted' : flavour || prose.has(line.lineIndex) ? 'flavour'
      : line.sourceKind === 'rune' ? 'rune' : corruption ? 'corruption'
      : affix ?? (line.sourceKind === 'unique' ? 'unique' : undefined);
    const kind: TooltipLine['kind'] = /^(Требуется|Requires)\s*:/iu.test(line.text) ? 'requirement'
      : /^(Дарует умение|Grants Skill)\s*:/iu.test(line.text) ? 'skill'
      : group === 'flavour' || group === 'corrupted' ? 'meta'
      : group || line.sourceKind || row?.sourceKind === 'explicit' ? 'mod' : 'property';
    const affixHeader = row?.affix?.header;
    if (grouped && row?.affix && affixHeader !== previousAffix) {
      annotation = row.affix.affix + (row.affix.tier === null ? '' : ' · T' + row.affix.tier);
    }
    const clean = (text: string) => group === 'rune' ? text.replace(/\s*\((?:rune|руна)\)\s*$/iu, '') : text;
    lines.push({ text: clean(line.text), kind, affix, group, annotation,
      segments: line.segments?.map(segment => ({ text: clean(segment.text), tone: segment.tone === 'normal' ? 'value' : segment.tone })) });
    annotation = undefined;
    previousAffix = affixHeader;
  }
  const firstFlavour = lines.findIndex(line => line.group === 'flavour');
  const status = lines.findIndex(line => line.group === 'corrupted');
  if (firstFlavour >= 0 && status > firstFlavour) {
    lines.splice(firstFlavour, 0, lines.splice(status, 1)[0]!);
  }
  return {
    lines,
    frameType: item.rarity ? item.rarity.charAt(0).toUpperCase() + item.rarity.slice(1) : null,
    width: null,
    height: null,
    sockets: item.sockets,
  };
}
