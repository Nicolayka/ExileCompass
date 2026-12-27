export const settingsTabGroups = [
  { id: 'application', tabs: ['general', 'overlay'] },
  { id: 'tools', tabs: ['trading', 'campaign', 'tools'] },
  { id: 'information', tabs: ['game', 'changelog', 'about'] },
] as const;
export type SettingsTab = typeof settingsTabGroups[number]['tabs'][number];
export const settingsTabs: SettingsTab[] = settingsTabGroups.flatMap(group => [...group.tabs]);
