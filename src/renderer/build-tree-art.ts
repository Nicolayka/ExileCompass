import frames from '../../assets/build-tree/frame.json';
import frameUrl from '../../assets/build-tree/frame.webp';
import skills from '../../assets/build-tree/skills.json';
import skillUrl from '../../assets/build-tree/skills.webp';
import disabled from '../../assets/build-tree/skills-disabled.json';
import disabledUrl from '../../assets/build-tree/skills-disabled.webp';
import masteryActive from '../../assets/build-tree/mastery-effect-active.json';
import masteryActiveUrl from '../../assets/build-tree/mastery-effect-active.webp';
import masteryInactive from '../../assets/build-tree/mastery-effect-disabled.json';
import masteryInactiveUrl from '../../assets/build-tree/mastery-effect-disabled.webp';
import masteryFiles from '../../data/build-tree-mastery.json';
import groups from '../../assets/build-tree/group-background.json';
import groupUrl from '../../assets/build-tree/group-background.webp';
import lines from '../../assets/build-tree/line.json';
import lineUrl from '../../assets/build-tree/line.webp';
import backgroundUrl from '../../assets/build-tree/background.webp';
import { buildFrameName, type BuildNodeState } from '../core/features/build-tree-display';
import type { BuildAttribute, BuildClass, BuildTreeNode } from '../core/features/build-tree';

type Atlas = { frames: Record<string, { frame: { x: number; y: number; w: number; h: number } }>; meta: { scale: string; size: { w: number; h: number } } };
export type TreeSprite = { url: string; rect: { x: number; y: number; w: number; h: number }; scale: number; atlasWidth: number; atlasHeight: number };
const portraits = import.meta.glob<Atlas>('../../assets/build-tree/background-*.json', { eager: true, import: 'default' });
const portraitUrls = import.meta.glob<string>('../../assets/build-tree/background-*.webp', { eager: true, query: '?url', import: 'default' });
function sprite(atlas: Atlas, url: string, key: string): TreeSprite | null {
  const entry = atlas.frames[key];
  return entry ? { url, rect: entry.frame, scale: Number(atlas.meta.scale), atlasWidth: atlas.meta.size.w, atlasHeight: atlas.meta.size.h } : null;
}
export function treeFrame(node: BuildTreeNode, state: BuildNodeState): TreeSprite | null {
  return sprite(frames, frameUrl, 'frame:' + buildFrameName(node, state));
}
export function treeIcon(node: BuildTreeNode, state: BuildNodeState, attribute?: BuildAttribute): TreeSprite | null {
  const attributeIcons = { str: 'plusstrength', dex: 'plusdexterity', int: 'plusintelligence' };
  const icon = node.isGenericAttribute && attribute ? `Art/2DArt/SkillIcons/passives/${attributeIcons[attribute]}.png` : node.icon;
  if (!icon || node.isJewelSocket) return null;
  const kind = node.isKeystone ? 'keystone' : node.isNotable ? 'notable' : 'normal';
  const active = state === 'allocated';
  const atlas = active ? skills : disabled;
  const url = active ? skillUrl : disabledUrl;
  const suffix = (active ? 'Active:' : 'Inactive:') + icon;
  return sprite(atlas, url, kind + suffix) ?? sprite(atlas, url, 'normal' + suffix) ?? sprite(atlas, url, 'notable' + suffix);
}
export function treeMastery(id: string, active: boolean): TreeSprite | null {
  const file = (masteryFiles as Record<string, string>)[id];
  if (!file) return null;
  const path = 'Art/2DArt/UIImages/InGame/PassiveMastery/MasteryBackgroundGraphic/' + file;
  return active ? sprite(masteryActive, masteryActiveUrl, 'masteryEffectActive:' + path)
    : sprite(masteryInactive, masteryInactiveUrl, 'masteryEffectInactive:' + path);
}
export function treePortrait(character: BuildClass, ascendancyId: string): TreeSprite | null {
  const name = character.name.toLowerCase();
  const path = '../../assets/build-tree/background-' + name;
  const atlas = portraits[path + '.json'], url = portraitUrls[path + '.webp'];
  if (!atlas || !url) return null;
  const index = character.ascendancies.find(entry => entry.id === ascendancyId)?.portraitIndex ?? 0;
  return sprite(atlas, url, `class${character.name}:Class${index}`);
}
export function treeConnector(state: BuildNodeState): TreeSprite {
  const suffix = { unallocated: 'Normal', available: 'Intermediate', allocated: 'Active' }[state];
  return sprite(lines, lineUrl, 'line:LineConnector' + suffix)!;
}
export const treeCircleBase = sprite(groups, groupUrl, 'startNode:MainCircle');
export const treeCircle = sprite(groups, groupUrl, 'startNode:MainCircleActive');
export const treeBackground = backgroundUrl;
// Centre pixels of GGG's LineConnectorNormal/Intermediate/Active textures.
export const treeLineColors = { unallocated: '#5a5346', available: '#746941', allocated: '#d9b982' } as const;
