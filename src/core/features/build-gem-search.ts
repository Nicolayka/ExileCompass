import type { Lang } from '../../shared/types';

type SearchableGem = {
  id: string;
  names: Record<Lang, string>;
  descriptions: Record<Lang, string>;
  category?: 'skill' | 'spirit' | 'granted';
  types?: string[];
  requires?: string[];
};

const normalize = (value: string) => value.toLocaleLowerCase().replaceAll('ё', 'е');
const words = (value: string) => normalize(value).match(/[\p{L}\p{N}]+/gu) ?? [];
const ignored = new Set(('хочу хочется нужно нужен нужна нужны мне чтобы больше меньше получить просто эффективно сильнее быстрее ' +
  'урон урона бить ударить наносить враг врагов противник противников цель цели умение умения камень камни ' +
  'поддержка поддержки для как который и или по от на в с за ' +
  'i want need more less gain get hit deal damage enemies enemy target targets skill skills gem gems support ' +
  'with that to for the and or a an can would').split(' '));

type Concept = { wording: RegExp; evidence: RegExp; tag?: string };
const concept = (wording: RegExp, evidence = wording, tag?: string): Concept => ({ wording, evidence, tag });
const concepts = [
  concept(/молни|электр|\b(?:lightning|electrocut\w*|electric\w*)\b|(?:^|\s)ток(?:ом|а|у)?(?=$|\s|[,.!?])|\bzap\w*\b/u,
    /молни|электр|пораж.{0,14} ток|\b(?:lightning|electrocute|electrocution)\b/u, 'Lightning'),
  concept(/огнен|огнем|огня|пламен|\bfire\b/u, /огнен|огнем|огня|пламен|\bfire\b/u, 'Fire'),
  concept(/ледян|льдом|холод|\b(?:cold|ice|icy)\b/u, /ледян|льдом|холод|\b(?:cold|ice|icy)\b/u, 'Cold'),
  concept(/хаос|\bchaos\b/u, /хаос|\bchaos\b/u, 'Chaos'),
  concept(/физическ|\bphysical\b/u, /физическ|\bphysical\b/u, 'Physical'),
  concept(/подж[её]г|поджиг|поджеч|горящ|сжеч|сжиг|\bignit\w*|\bburn\w*/u),
  concept(/замороз|замораж|\bfreez\w*|\bfrozen\b/u),
  concept(/охлад|озноб|\bchill\w*/u),
  concept(/шок|\bshock(?:ed|ing|s)?\b/u),
  concept(/отрав|(?<!\p{L})(?:травить|яд(?:ом|а|у|ы|ов)?)(?!\p{L})|\bpoison\w*/u,
    /отрав|(?<!\p{L})яд(?:ом|а|у|ы|ов)?(?!\p{L})|\bpoison\w*/u),
  concept(/кровотеч|пустить кровь|\bbleed\w*/u, /кровотеч|\bbleed\w*/u),
  concept(/оглуш|\bstun\w*/u),
  concept(/замедл|\bslow\w*/u),
  concept(/приспеш|миньон|спутник|призват|призыв|\b(?:minion|companion|summon)\w*/u),
  concept(/призв(ат|ать)|призыва|\bsummon\w*/u, /призыва.{0,34}(?:приспеш|скелет|спутник|призрак|зомби|дух)|\bsummon\w*.{0,30}(?:minion|skeleton|companion|spectre|zombie|spirit)/u),
  concept(/пробива.{0,12} брон|пробити.{0,12} брон|сломать брон|снять брон|armor break|armour break|break.{0,12}armou?r/u,
    /пробива.{0,12} брон|пробити.{0,12} брон|armor break|armour break|break.{0,12}armou?r/u),
  concept(/скорост.{0,12} атак|быстр.{0,12} атак|атакова.{0,12} быстр|attack speed|attack faster/u,
    /скорост.{0,12} атак|attack speed/u),
  concept(/скорост.{0,17} сотвор|быстр.{0,25} чар|быстр.{0,9} каст|кастова.{0,12} быстр|cast(?:ing)? speed|cast faster/u,
    /скорост.{0,17} сотвор|cast(?:ing)? speed/u),
  concept(/вампир|похищ.{0,12} здоров|life leech/u, /похищ.{0,12} здоров|life leech/u),
  concept(/восстанов.{0,12} здоров|регенерац.{0,12} здоров|лечен|лечи|исцел|(?<!\p{L})хил\p{L}*|health recovery|life recovery|life regen|\bheal\w*/u,
    /восстанов.{0,30} здоров|регенерац.{0,22} здоров|лечит|исцел|health recovery|life recovery|life regen|recover.{0,26}life|\bheal\w*/u),
  concept(/восстанов.{0,12} ман|регенерац.{0,12} ман|mana regen|mana recovery|recover.{0,10} mana/u),
  concept(/(?:расход|стоимост).{0,14} ман|(?:трат|меньше|эконом).{0,14} ман|mana cost|spend less mana/u,
    /(?:снижен|меньше|понижен|уменьш|сокращ|замен|эффективност|вместо).{0,40}(?:расход|стоимост|затрат|маны)|(?:расход|стоимост|затрат).{0,28}(?:снижен|уменьш|сокращ)|(?:reduced|less|lower|efficiency|instead).{0,32}mana cost|mana cost.{0,24}(?:reduced|efficiency|instead|paid)/u),
  concept(/област|по площади|по группам|групп[ыау]\s+(?:враг|противник)|зачища.{0,10} пак|area of effect|\baoe\b/u,
    /област|по площади|area of effect|\barea\b/u, 'Area'),
  concept(/снаряд|\bprojectile\w*/u, /снаряд|\bprojectile\w*/u, 'Projectile'),
  concept(/больше.{0,16}снаряд|дополнительн.{0,14}снаряд|(?:more|extra|additional).{0,12}projectile/u,
    /дополнительн.{0,14}снаряд|снаряд.{0,20}(?:больше|дополнительн)|(?:extra|additional).{0,16}projectile/u),
  concept(/критич|(?<!\p{L})крит(?:ы|ов|ами|а|ить)?(?!\p{L})|\bcrit(?:s|ical)?\b/u,
    /критич|\bcrit(?:s|ical)?\b/u),
  concept(/удержан|резервирован|\breserv(?:e|ation|ed)\w*/u),
  concept(/парирова|\bparry\w*/u),
  concept(/блокир|шанс блок|\bblock\w*/u),
  concept(/передвиж|побыстрее бега|быстр.{0,10} бега|бега.{0,10} быстр|movement speed|run faster/u,
    /скорост.{0,14} передвиж|movement speed/u),
  concept(/проклят|\bcurse\w*|\bhex\w*/u, /проклят|\bcurse\w*|\bhex\w*/u, 'Curse'),
  concept(/аур[ауыо]|\baura\w*/u, /аур[ауыо]|\baura\w*/u, 'Aura'),
  concept(/тотем|\btotem\w*/u, /тотем|\btotem\w*/u, 'Totem'),
  concept(/ловуш|\btrap\w*/u, /ловуш|\btrap\w*/u, 'Trap'),
  concept(/уклонен|\bevasion\b|\bevade\w*/u),
  concept(/энергощит|энергетическ.{0,6} щит|energy shield/u, /энергощит|энергетическ.{0,6} щит|energy shield/u),
];

export function rankBuildGems<T extends SearchableGem>(gems: readonly T[], query: string, language: Lang): T[] {
  const phrase = normalize(query.trim());
  const byName = (a: T, b: T) => a.names[language].localeCompare(b.names[language], language);
  if (!phrase) return [...gems].sort(byName);
  const exact = gems.filter(gem => [gem.names.ru, gem.names.en].some(name => normalize(name) === phrase));
  if (exact.length) return exact;
  const [goal = '', ...without] = phrase.split(/(?:^|\s+)(?:без|without|но не|but not)\s+/u);
  const tokens = [...new Set(words(goal).filter(word => word.length > 1 && !ignored.has(word)))];
  const desired = concepts.filter(({ wording }) => wording.test(goal));
  const excluded = concepts.filter(({ wording }) => without.some(part => wording.test(part)));
  return gems.map(gem => {
    const names = [gem.names.ru, gem.names.en].map(normalize);
    const tags = [...(gem.types ?? []), ...(gem.requires ?? [])];
    const descriptions = normalize(gem.descriptions.ru + ' ' + gem.descriptions.en)
      // A penalty to other elements is not evidence that the gem deals that damage.
      .replace(/(?:\bless\b|меньше) [^.!,;\n]{1,70}?(?:damage|урона)(?: от [^.!,;\n]{1,48})?/gu, ' ');
    const description = [descriptions, ...tags.map(tag => normalize(tag.replace(/(?<=[a-z])(?=[A-Z])/gu, ' ')))].join(' ');
    const searchable = new Set(words([...names, description].join(' ')));
    const relevance = ({ evidence, tag }: Concept) =>
      Number(evidence.test(description)) + (names.some(name => evidence.test(name)) ? 3 : 0) +
      (tag && tags.includes(tag) ? 5 : 0);
    if (excluded.some(entry => relevance(entry))) return { gem, score: 0 };
    const evidence = desired.map(relevance);
    const matched = evidence.filter(Boolean).length;
    if (desired.length && !matched) return { gem, score: 0 };
    const substring = names.some(name => name.includes(phrase));
    const lexical = tokens.filter(token => searchable.has(token)).length;
    const direct = gem.category === 'skill' || gem.category === 'spirit';
    return { gem, score: (substring ? 100 : 0) + matched * 48 + evidence.reduce((sum, value) => sum + value, 0) * 3 +
      lexical + (matched && direct ? 4 : 0) };
  }).filter(entry => entry.score > 0)
    .sort((a, b) => b.score - a.score || byName(a.gem, b.gem))
    .map(entry => entry.gem);
}
