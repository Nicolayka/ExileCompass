import type { BuildGem } from '../core/features/build-gems';
import type { BuildSupportGem } from '../core/features/build-support-gems';

type Translate = (key: string, vars?: Record<string, string | number>) => string;

export function buildGemUnlockLabel(gem: BuildGem | BuildSupportGem, t: Translate): string {
  if ('category' in gem) {
    if (gem.creatureDependent) return t('build.gem.unlockCreature');
    if (gem.category === 'granted') return t('build.gem.unlockGranted');
    return t(gem.category === 'spirit' ? 'build.gem.unlockSpirit' : 'build.gem.unlockSkill', { level: gem.tier });
  }
  if (gem.lineage) return t('build.gem.unlockLineage');
  if (!gem.tier) return t('build.gem.unlockUnknown');
  return t('build.gem.unlockSupport', { level: gem.tier });
}
