export const buildHitTypes = ['physical', 'fire', 'cold', 'lightning', 'chaos'] as const;
export type BuildHitType = (typeof buildHitTypes)[number];
export type BuildHitDefence = {
  life: number;
  energyShield: number;
  shieldMultiplier: number;
  pool: number;
  armour: number;
  resistance: number;
  maximum: number;
};

// Character armour ratio and physical damage reduction cap from the pinned PoB2 data.
export const armourHitRatio = 10;
export const armourReductionCap = 0.9;
export const baseBlockCap = 50;
export const maximumBlockCap = 90;

export function armourMultiplier(armour: number, incoming: number): number {
  return armour > 0 && incoming >= 0
    ? 1 - Math.min(armourReductionCap, armour / (armour + armourHitRatio * incoming))
    : 1;
}

export function monsterAttackEvadeChance(evasion: number, accuracy: number): number {
  if (evasion <= 0) return 0;
  const hit = Math.round((1 - .95 * evasion / (evasion + 4 * accuracy)) * 100);
  return 100 - Math.max(5, Math.min(100, hit));
}

export function calculateRepeatedHits(defence: BuildHitDefence, incoming: number, evade: number, block: number) {
  const passChance = (1 - evade / 100) * (1 - block / 100);
  const taken = incoming * (1 - buildHitReduction(defence, incoming));
  const hitEquivalents = defence.pool / taken;
  // Treat floating-point noise around exact integer ratios as an exact lethal hit.
  const damagingHits = Math.max(1, Math.ceil(hitEquivalents - Number.EPSILON * Math.max(1, hitEquivalents) * 4));
  return { passChance, taken, hitEquivalents, damagingHits,
    attempts: damagingHits / passChance, effectivePool: (defence.pool / (taken / incoming)) / passChance };
}

export function buildHitReduction(defence: BuildHitDefence, incoming: number): number {
  if (defence.armour > 0) return 1 - armourMultiplier(defence.armour, incoming);
  return defence.resistance / 100;
}

export function calculateHitDefence(life: number, energyShield: number, armour: number,
  resistances: Record<Exclude<BuildHitType, 'physical'>, number>): Record<BuildHitType, BuildHitDefence> {
  const against = (type: BuildHitType): BuildHitDefence => {
    const shieldMultiplier = type === 'chaos' ? 2 : 1;
    const pool = life + energyShield / shieldMultiplier;
    if (type !== 'physical') {
      const resistance = resistances[type];
      return { life, energyShield, shieldMultiplier, pool, armour: 0, resistance, maximum: pool / (1 - resistance / 100) };
    }
    // Solve H − A × H / (A + ratio × H) = pool, then apply the reduction cap.
    const uncapped = (pool + Math.hypot(pool, 2 * Math.sqrt(pool) * Math.sqrt(armour / armourHitRatio))) / 2;
    return { life, energyShield, shieldMultiplier, pool, armour, resistance: 0,
      maximum: Math.min(uncapped, pool / (1 - armourReductionCap)) };
  };
  return { physical: against('physical'), fire: against('fire'), cold: against('cold'),
    lightning: against('lightning'), chaos: against('chaos') };
}
