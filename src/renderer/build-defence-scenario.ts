import { inject, provide, reactive, type InjectionKey } from 'vue';
import { calculateRepeatedHits, monsterAttackEvadeChance, type BuildHitDefence, type BuildHitType } from '../core/features/build-defence';

function createScenario() {
  return reactive({
    sample: 1000 as number | string,
    type: 'physical' as BuildHitType,
    accuracy: 1000 as number | string,
    evadable: true,
    blockable: true,
  });
}

const scenarioKey: InjectionKey<ReturnType<typeof createScenario>> = Symbol('buildDefenceScenario');

export function provideBuildDefenceScenario() {
  const scenario = createScenario();
  provide(scenarioKey, scenario);
  return () => Object.assign(scenario, createScenario());
}

export function useBuildDefenceScenario() {
  return inject(scenarioKey, createScenario, true);
}

export function evaluateBuildDefenceScenario(scenario: ReturnType<typeof createScenario>, defence: Record<BuildHitType, BuildHitDefence>, evasion: number, block: number) {
  const incoming = typeof scenario.sample === 'number' && Number.isFinite(scenario.sample) && scenario.sample > 0 ? scenario.sample : null;
  const evadeChance = scenario.evadable
    ? typeof scenario.accuracy === 'number' && Number.isFinite(scenario.accuracy) && scenario.accuracy >= 0
      ? monsterAttackEvadeChance(evasion, scenario.accuracy) : null
    : 0;
  const blockChance = scenario.blockable ? block : 0;
  const repeated = incoming === null || evadeChance === null ? null
    : calculateRepeatedHits(defence[scenario.type], incoming, evadeChance, blockChance);
  return { incoming, evadeChance, blockChance, repeated };
}
