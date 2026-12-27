import type { BuildSkill } from './build-profile';
import type { Lang } from '../../shared/types';
import { buildGem, buildGemLevel } from './build-gems';

const fireball = buildGem('Fireball')!;
const fireballData = fireball.damage!;
export const fireballLevels = fireballData.levels.slice(0, fireball.levels.length)
  .map(([minimum, maximum], offset) => [fireball.tier + offset, minimum!, maximum!] as const);
export function fireballSkill(id: string, name: string, level = fireball.tier): BuildSkill {
  const hit = fireballData.levels[level - fireball.tier];
  if (!hit || !buildGemLevel(fireball, level)) throw Error('build.invalidSkill');
  return { id, name, level, minimum: hit[0]!, maximum: hit[1]!, castTime: fireballData.castTime,
    critChance: hit[2]!, enemyResistance: 0, modifiers: [] };
}

export function buildSkillName(skill: BuildSkill, language: Lang): string {
  const gem = buildGem(skill.gemId);
  if (gem) return gem.names[language];
  return skill.name === fireball.names.en || skill.name === fireball.names.ru ? fireball.names[language] : skill.name;
}
