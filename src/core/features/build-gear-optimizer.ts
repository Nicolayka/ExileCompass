import { calculateBuild, type BuildResult } from './build-engine';
import { activeBuildGear, buildGearForSet, buildGearSlots, compatibleBuildEquipmentSlots, type BuildProfile } from './build-profile';
import { buildGem, buildGemRequirements, buildGemWeapons } from './build-gems';

export const buildGearGoalStats = ['fire', 'cold', 'lightning', 'chaos', 'life', 'es'] as const;
export type BuildGearGoalStat = typeof buildGearGoalStats[number];
export type BuildGearGoals = Partial<Record<BuildGearGoalStat, number>>;
type Gear = BuildProfile['gear'];
type Candidate = {
  gear: Gear;
  result: BuildResult;
  replacements: number;
  shortage: number;
  unresolved: number;
  usableSkills: string[];
};
const clothingSlots = buildGearSlots.filter(slot => slot !== 'weapon1' && slot !== 'weapon2');
const searchWidth = 20;
const exactLimit = 2000;
const slotShortlistLimit = 32;

export function optimizeBuildGear(profile: BuildProfile, items: readonly string[], goals: BuildGearGoals, weaponSet: 1 | 2 | 3, skillId?: string) {
  const targets = buildGearGoalStats.flatMap(stat => {
    const target = goals[stat];
    return target === undefined ? [] : [{ stat, target }];
  });
  if (!targets.length || targets.some(({ stat, target }) =>
    !Number.isFinite(target) || target < 0 || target > (stat === 'life' || stat === 'es' ? 1000000 : 90))) throw Error('build.gearGoal.invalid');

  const weapons = buildGemWeapons(activeBuildGear(buildGearForSet(profile, weaponSet)));
  const score = (gear: Gear, replacements: number): Candidate => {
    const result = calculateBuild({ ...profile, gear }, weaponSet);
    const deficits = targets.map(({ stat, target }) => Math.max(0, target - (result.stats[stat]?.value ?? 0)));
    const shortage = deficits.reduce((sum, deficit, index) => {
      const { stat, target } = targets[index]!;
      return sum + deficit / Math.max(stat === 'life' || stat === 'es' ? 1 : 75, target);
    }, 0);
    const usableSkills = profile.skills.filter(skill => {
      const gem = buildGem(skill.gemId);
      return gem && buildGemRequirements(gem, skill.level, profile.level, result.stats, weapons).state === 'met';
    }).map(skill => skill.id);
    return { gear, result, replacements, shortage, unresolved: deficits.filter(value => value > 0).length, usableSkills };
  };
  const baseline = score(profile.gear, 0);
  const dps = (candidate: Candidate) => candidate.result.skills.find(skill => skill.id === skillId)?.dps ?? 0;
  const lostSkills = (candidate: Candidate) => baseline.usableSkills.filter(id => !candidate.usableSkills.includes(id)).length;
  const compare = (a: Candidate, b: Candidate) => lostSkills(a) - lostSkills(b) || a.shortage - b.shortage || a.unresolved - b.unresolved
    || a.replacements - b.replacements || dps(b) - dps(a)
    || (b.result.stats.life?.value ?? 0) - (a.result.stats.life?.value ?? 0);

  // A saved text is one candidate item. Do not copy it into a second slot or duplicate currently equipped gear.
  const equipped = new Set(Object.values(buildGearForSet(profile, weaponSet)));
  const choices = [...new Set(items)].filter(text => !equipped.has(text)).map(text => ({ text, slots: compatibleBuildEquipmentSlots(text) }));
  const slots = clothingSlots.map(slot => ({
    slot, items: choices.filter(choice => choice.slots.includes(slot)).map(choice => choice.text),
  })).filter(choice => choice.items.length);
  const exhaustive = slots.reduce((count, { items }) => count * (items.length + 1), 1) <= exactLimit;
  let candidates = [baseline];
  for (const { slot, items: slotItems } of slots) {
    let options = slotItems;
    if (!exhaustive && slotItems.length > slotShortlistLimit) {
      const ranked = slotItems.flatMap(text => {
        try {
          return [{ text, candidate: score({ ...profile.gear, [slot]: text }, 1) }];
        } catch {
          return [];
        }
      });
      options = ranked.sort((a, b) => compare(a.candidate, b.candidate)).slice(0, slotShortlistLimit).map(entry => entry.text);
    }
    const next = [...candidates];
    for (const candidate of candidates) {
      const used = new Set(Object.values(candidate.gear));
      for (const text of options) {
        if (used.has(text)) continue;
        try {
          next.push(score({ ...candidate.gear, [slot]: text }, candidate.replacements + 1));
        } catch {
          // A copied item's modifiers may exceed the numeric range accepted by the calculator.
        }
      }
    }
    candidates = exhaustive ? next : next.sort(compare).slice(0, searchWidth);
  }
  const best = [...candidates, baseline].sort(compare)[0]!;
  const changes = clothingSlots.flatMap(slot => {
    const text = best.gear[slot];
    if (!text || text === profile.gear[slot]) return [];
    const without = { ...best.gear };
    const oldItem = profile.gear[slot];
    if (oldItem) without[slot] = oldItem;
    else delete without[slot];
    let impact: { stat: BuildGearGoalStat; delta: number }[] = [];
    try {
      const previous = calculateBuild({ ...profile, gear: without }, weaponSet);
      impact = targets.map(({ stat }) => ({ stat, delta: (best.result.stats[stat]?.value ?? 0) - (previous.stats[stat]?.value ?? 0) }))
        .filter(row => row.delta !== 0);
    } catch { /* The full proposed outfit is still valid. */ }
    return [{ slot, text, impact }];
  });
  return { baseline: baseline.result, result: best.result, gear: best.gear, changes, targets, exhaustive };
}
