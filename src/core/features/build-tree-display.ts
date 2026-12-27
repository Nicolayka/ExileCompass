import type { BuildTreeNode } from './build-tree';
export type BuildNodeState = 'allocated' | 'available' | 'unallocated';

export function buildFrameName(node: BuildTreeNode, state: BuildNodeState): string {
  const suffix = { allocated: 'Allocated', available: 'CanAllocate', unallocated: 'Unallocated' }[state];
  if (node.isAscendancyStart) return 'AscendancyStartNode';
  if (node.isJewelSocket) return 'JewelFrame' + suffix;
  if (node.isKeystone) return 'KeystoneFrame' + suffix;
  if (node.ascendancyId?.startsWith('Druid1')) return (node.isNotable ? 'OracleFrameNotable' : 'OracleFrame') + suffix;
  if (node.ascendancyId && (node.isMultipleChoice || node.isMultipleChoiceVariant)) return 'AscendancyFrameMultichoice' + suffix;
  if (node.ascendancyId) return (node.isNotable ? 'AscendancyFrameNotable' : 'AscendancyFrameNormal') + suffix;
  if (node.isNotable) return 'NotableFrame' + suffix;
  return { allocated: 'PSSkillFrameActive', available: 'PSSkillFrameHighlighted', unallocated: 'PSSkillFrame' }[state];
}

/** Preserve the exported circular connections between cluster nodes. */
export function buildEdgePath(from: BuildTreeNode & { id: string }, to: BuildTreeNode & { id: string }): string {
  const link = from.connections?.find(connection => connection.to === to.id) ?? to.connections?.find(connection => connection.to === from.id);
  if (!link || link.orbit === 0) return `M ${from.x} ${from.y} L ${to.x} ${to.y}`;
  const radius = Math.hypot(from.x - link.orbitX, from.y - link.orbitY);
  if (radius < 1 || Math.abs(Math.hypot(to.x - link.orbitX, to.y - link.orbitY) - radius) > 5) return `M ${from.x} ${from.y} L ${to.x} ${to.y}`;
  const a = Math.atan2(from.y - link.orbitY, from.x - link.orbitX), b = Math.atan2(to.y - link.orbitY, to.x - link.orbitX);
  const delta = Math.atan2(Math.sin(b - a), Math.cos(b - a));
  return `M ${from.x} ${from.y} A ${radius} ${radius} 0 0 ${delta >= 0 ? 1 : 0} ${to.x} ${to.y}`;
}
