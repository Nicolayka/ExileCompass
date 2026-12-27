import { sekhemaCatalog, type SekhemaEntry } from './sekhema-catalog';
import type { Lang } from '../../shared/types';

export type SekhemaTooltip = { typeId: string; effects: string[]; unrecognized: string[] };

function normalize(text: string): string {
  return text.toLowerCase().replace(/ё/gu, 'е').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
}

const languages = ['ru', 'en'] as const;
const names = (entry: SekhemaEntry, language: Lang) => normalize(entry[language].name);
const headings = /^(?:накладывает на вас проклятие(?: при входе)?|дарует благословение|afflicts you on entering|grants (?:a )?boon)\s*[:：]/iu;

function closeName(text: string, label: string): boolean {
  text = text.replaceAll(' ', '');
  label = label.replaceAll(' ', '');
  const limit = label.length >= 12 ? Math.min(4, Math.ceil(label.length / 4)) : 0;
  if (!limit || Math.abs(text.length - label.length) > limit) return false;
  let row = Array.from({ length: label.length + 1 }, (_, index) => index);
  for (let i = 0; i < text.length; i++) {
    const next = [i + 1];
    for (let j = 0; j < label.length; j++) {
      next.push(Math.min(next[j]! + 1, row[j + 1]! + 1, row[j]! + Number(text[i] !== label[j])));
    }
    row = next;
  }
  return row[label.length]! <= limit;
}

export function recognizeSekhemaTooltip(input: readonly string[]): SekhemaTooltip | null {
  const rows = input.map((raw, index) => {
    const trimmed = raw.trim();
    const text = headings.test(trimmed) && /[:：]$/u.test(trimmed) && input[index + 1]
      ? trimmed + ' ' + input[index + 1]!.trim() : trimmed;
    return { raw: text, text: normalize(text) };
  }).filter(row => row.text);
  const roomTypes = sekhemaCatalog.filter(entry => entry.category === 'room');
  const roomMatches = rows.flatMap(row => roomTypes.filter(entry => languages.some(lang => names(entry, lang) === row.text)));
  const roomIds = [...new Set(roomMatches.map(entry => entry.id))];
  if (roomIds.length !== 1) return null;

  const effects: string[] = [];
  const unrecognized: string[] = [];
  for (const row of rows) {
    const separator = row.raw.search(/[:：]/u);
    const heading = separator < 0 ? '' : normalize(row.raw.slice(0, separator));
    const category = /проклятие при входе|^afflicts you on entering/u.test(heading) ? 'affliction'
      : /дарует благословение|^grants (?:a )?boon/u.test(heading) ? 'boon' : undefined;
    const text = category ? normalize(row.raw.slice(separator + 1)) : row.text;
    // Match whole labels. Shorter rewards can share the title of a larger one.
    const eligible = sekhemaCatalog.filter(entry => category ? entry.category === category : entry.category !== 'room');
    let candidates = eligible.filter(entry => languages.some(lang => names(entry, lang) === text));
    if (!candidates.length && category) candidates = eligible.filter(entry => languages.some(lang => closeName(text, names(entry, lang))));
    if (candidates.length > 1) {
      const byDescription = candidates.filter(entry => languages.some(lang => {
        const description = normalize(entry[lang].description);
        return description.length > 12 && rows.some(other => other.text === description);
      }));
      if (byDescription.length) candidates = byDescription;
    }
    if (candidates.length === 1) {
      const id = candidates[0]!.id;
      if (!effects.includes(id) && effects.length < 24) effects.push(id);
    } else if (category || candidates.length > 1) {
      if (!unrecognized.includes(row.raw) && unrecognized.length < 12) unrecognized.push(row.raw.slice(0, 300));
    }
  }
  return { typeId: roomIds[0]!, effects, unrecognized };
}
