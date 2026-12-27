import { buildProfileDisconnectedWeaponSetNodes, validBuildProfile, validStoredBuildProfile, type BuildProfile } from './build-profile';
export const buildDocumentLimit = 1024 * 1024;
export function exportBuildDocument(profile: BuildProfile): string {
  if (!validBuildProfile(profile)) throw Error('build.importInvalid');
  return JSON.stringify({ format: 'exile-compass-build', version: 1, profile }, null, 2);
}
export function importBuildDocument(text: string, id: string): BuildProfile {
  if (typeof text !== 'string' || text.length > buildDocumentLimit) throw Error('build.importTooLarge');
  let raw: unknown;
  try { raw = JSON.parse(text.replace(/^\uFEFF/u, '')); } catch { throw Error('build.importInvalid'); }
  const document = raw as { format?: string; version?: number; profile?: unknown } | null;
  if (!document || document.format !== 'exile-compass-build' || document.version !== 1 || !validStoredBuildProfile(document.profile)) throw Error('build.importInvalid');
  if (buildProfileDisconnectedWeaponSetNodes(document.profile).length) throw Error('build.importWeaponSetDisconnected');
  // Imported files always become a separate unsaved profile.
  return { ...JSON.parse(JSON.stringify(document.profile)) as BuildProfile, id, revision: 0 };
}
