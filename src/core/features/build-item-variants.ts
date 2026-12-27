type Option = { id: number; en: string; ru: string };
export type ItemVariantSelection = Record<string, number>;
type Control = { key: string; value: number; options: Option[] };
type ItemLine = { text: string; continuation: boolean; versions: number[]; variants: number[]; groups: number[]; bases: number[] };

const alternates = ['', ' Two', ' Three', ' Four', ' Five'];
const selectionTags = /\{(version|variant|group|base):([^}]*)\}/gu;

/** PoB2 selectors are one-based. Only grouped options reserve their choice across slots. */
export function parseItemVariants(source: string, localized: string, language: 'ru' | 'en' = 'en') {
  const versions: Option[] = [], variants: Option[] = [], bases: Option[] = [];
  const groups = new Set<number>();
  const defaults: ItemVariantSelection = {};
  const slots = ['variant'];
  const lines: ItemLine[] = [];
  let duplicateVariants = false;
  const translated = localized.split('\n');
  for (const [index, raw] of source.split('\n').entries()) {
    const text = translated[index] ?? raw;
    const header = /^([^:]+): (.*)$/u.exec(raw);
    if (header) {
      const key = header[1]!;
      const value = header[2]!;
      const options = key === 'Version' ? versions : key === 'Variant' ? variants : key === 'Base Variant' ? bases : undefined;
      if (options) {
        const label = (line: string) => line.replace(/^.*?:\s*/u, '').replace(/^\{[\w]+\}/u, '');
        options.push({ id: options.length + 1, en: value.replace(/^\{[\w]+\}/u, ''), ru: label(text) });
        continue;
      }
      if (key === 'Selected Variant Group') {
        const pair = /^(\d+)\s*=\s*(\d+)$/u.exec(value);
        if (pair) defaults['group-' + pair[1]] = Number(pair[2]);
        continue;
      }
      if (key === 'Selected Version' || key === 'Selected Base Variant' || key === 'Selected Variant') {
        defaults[key === 'Selected Version' ? 'version' : key === 'Selected Base Variant' ? 'base' : 'variant'] = Number(value);
        continue;
      }
      const alternate = alternates.findIndex(suffix => key === 'Has Alt Variant' + suffix || key === 'Selected Alt Variant' + suffix);
      if (alternate >= 0) {
        if (key.startsWith('Has ')) slots.push('alternate-' + alternate);
        else defaults['alternate-' + alternate] = Number(value);
        continue;
      }
      if (key === 'Allow Duplicate Variants') {
        duplicateVariants = value === 'true';
        continue;
      }
      if (key === 'Base Type Id' || key === 'Implicits' || key === 'Crafted') continue;
    }
    const tags = new Map([...raw.matchAll(selectionTags)].map(([, key, ids]) =>
      [key, [...ids!.matchAll(/\d+/gu)].map(match => Number(match[0]))] as const));
    const groupIds = (tags.get('group') ?? []).filter(id => id > 0);
    if (tags.get('variant')?.length) groupIds.forEach(id => groups.add(id));
    const body = text.replace(/^(?:\{[^}]+\})+/u, '').replace(/\b(?:unique|normal)\{([^}]+)\}/gu, '$1').trim();
    const rawBody = raw.replace(/^(?:\{[^}]+\})+/u, '').trim();
    const label = raw.includes('{desecrated}') ? (language === 'ru' ? 'Осквернённое свойство' : 'Desecrated')
      : raw.includes('{enchant}') ? (language === 'ru' ? 'Зачарование' : 'Enchantment') : '';
    lines.push({ text: label && body ? `${label}: ${body}` : body, continuation: /^[a-z]/u.test(rawBody) && !label,
      versions: tags.get('version') ?? [], variants: tags.get('variant') ?? [], groups: groupIds, bases: tags.get('base') ?? [] });
  }
  return { versions, variants, bases, groups: [...groups].sort((a, b) => a - b), defaults, slots, lines, duplicateVariants };
}

export function selectItemVariant(item: ReturnType<typeof parseItemVariants>, selected: ItemVariantSelection) {
  const { versions, variants, bases, groups, defaults, slots, lines } = item;
  const controls: Control[] = [];
  const resolve = (key: string, options: Option[], fallback: number) => {
    const id = selected[key] ?? defaults[key];
    return options.find(option => option.id === id)?.id ?? fallback;
  };
  const version = resolve('version', versions, versions.length);
  const base = resolve('base', bases, 1);
  if (versions.length > 1) controls.push({ key: 'version', value: version, options: versions });
  if (bases.length > 1) controls.push({ key: 'base', value: base, options: bases });
  const groupValues = new Map<number, number>();
  const variantValues: number[] = [];
  if (groups.length) {
    const eligible = groups.map(group => {
      const ids = new Set(lines.filter(line => line.groups.includes(group) && (!line.versions.length || line.versions.includes(version)))
        .flatMap(line => line.variants));
      return { group, key: 'group-' + group, options: variants.filter(option => ids.has(option.id)) };
    }).filter(row => row.options.length);
    const used = new Set<number>();
    for (const { group, key, options } of eligible) {
      const value = resolve(key, options, 0);
      if (!value || used.has(value)) continue;
      used.add(value);
      groupValues.set(group, value);
    }
    for (const { group, options } of eligible) {
      if (groupValues.has(group)) continue;
      const value = options.find(option => !used.has(option.id))?.id;
      if (!value) continue;
      groupValues.set(group, value);
      used.add(value);
    }
    for (const { group, key, options } of eligible) {
      const value = groupValues.get(group);
      if (value) controls.push({ key, value, options: options.filter(option => option.id === value || !used.has(option.id)) });
    }
  } else if (variants.length) {
    for (const key of slots) {
      const value = resolve(key, variants, variants.length);
      variantValues.push(value);
      if (variants.length > 1) controls.push({ key, value, options: variants });
    }
  }
  const displayLines = lines.filter(line => line.text &&
    (!line.versions.length || line.versions.includes(version)) &&
    (!line.bases.length || line.bases.includes(base)) &&
    (line.groups.length
      ? line.groups.some(group => line.variants.includes(groupValues.get(group) ?? 0))
      : !line.variants.length || variantValues.some(value => line.variants.includes(value))))
  const rows: string[] = [];
  for (const line of displayLines) {
    const count = item.duplicateVariants ? variantValues.filter(id => line.variants.includes(id)).length : 0;
    if (line.continuation && rows.length) rows[rows.length - 1] += ' ' + line.text;
    else rows.push(count > 1 ? `×${count} ${line.text}` : line.text);
  }
  return { controls, text: rows.join('\n') };
}
