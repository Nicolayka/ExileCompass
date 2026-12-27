<script setup lang="ts">
import { onBeforeUnmount, ref, watch } from 'vue';
import { buildProfileDisconnectedWeaponSetNodes, type BuildProfile } from '../core/features/build-profile';
import { buildClass } from '../core/features/build-tree';
import { buildDocumentLimit, importBuildDocument } from '../core/features/build-document';
import { importPobBuild, type BuildImportPreview } from './build-pob-import';
import { importedWeaponSets } from './build-pob-weapon-sets';
const props = defineProps<{ t: (key: string, vars?: Record<string, string | number>) => string; profile: BuildProfile | null; blocked: boolean; open: boolean }>();
const emit = defineEmits<{ imported: [profile: BuildProfile]; 'update:open': [value: boolean] }>();
const source = ref(''), busy = ref(false), error = ref(''), exported = ref('');
const preview = ref<BuildImportPreview | null>(null);
let generation = 0;
onBeforeUnmount(() => { generation++; });
watch(source, () => { generation++; preview.value = null; error.value = ''; busy.value = false; });
async function readFile(event: Event) {
  const input = event.target as HTMLInputElement, file = input.files?.[0];
  input.value = '';
  if (!file) return;
  if (file.size > buildDocumentLimit) { error.value = 'build.importTooLarge'; return; }
  const token = ++generation;
  try { const text = await file.text(); if (token === generation) source.value = text; }
  catch { if (token === generation) error.value = 'build.importInvalid'; }
}
async function inspect() {
  const token = ++generation; busy.value = true; error.value = ''; preview.value = null;
  try {
    const text = source.value.trim(), id = crypto.randomUUID();
    const result = text.startsWith('{') ? { profile: importBuildDocument(text, id), warnings: [] } : importPobBuild(await window.marketRitual.loadBuildSource!(text), id);
    if (text.startsWith('{') && !result.profile.weaponSets) {
      const sets = importedWeaponSets(result.profile);
      if (sets.size) {
        result.profile.weaponSets = Object.fromEntries(sets);
        if (buildProfileDisconnectedWeaponSetNodes(result.profile).length) throw Error('build.importWeaponSetDisconnected');
      }
    }
    if (token === generation) preview.value = result;
  } catch (cause) { if (token === generation) error.value = cause instanceof Error && /^build\.import/u.test(cause.message) ? cause.message : 'build.importNetwork'; }
  finally { if (token === generation) busy.value = false; }
}
function apply() {
  if (!preview.value || props.blocked) return;
  emit('imported', preview.value.profile); preview.value = null; source.value = ''; emit('update:open', false);
}
async function exportJson() {
  if (!props.profile) return;
  busy.value = true; error.value = ''; exported.value = '';
  try { exported.value = await window.marketRitual.exportBuild!(JSON.parse(JSON.stringify(props.profile))) ?? ''; }
  catch { error.value = 'build.exportFailed'; }
  finally { busy.value = false; }
}
</script>
<template>
  <div class="build-transfer">
    <div class="companion-actions"><button type="button" @click="emit('update:open', !open)">{{ t('build.import') }}</button><button v-if="profile" type="button" :disabled="busy" @click="exportJson">{{ t('build.exportJson') }}</button><span v-if="exported" role="status">{{ t('build.exported') }} {{ exported }}</span></div>
    <div v-if="open" class="build-transfer-panel">
      <h2>{{ t('build.importTitle') }}</h2><p class="muted">{{ t('build.importHelp') }}</p>
      <label>{{ t('build.importFile') }}<input type="file" accept=".json,.xml,.txt,application/json,text/plain" :disabled="busy" @change="readFile" /></label>
      <label>{{ t('build.importSource') }}<textarea v-model="source" rows="3" :maxlength="buildDocumentLimit" /></label>
      <div class="companion-actions"><button type="button" :disabled="busy || !source.trim()" @click="inspect">{{ t(busy ? 'build.importLoading' : 'build.importPreview') }}</button><button type="button" @click="emit('update:open', false)">{{ t('capture.cancel') }}</button></div>
      <article v-if="preview" class="build-import-preview"><h3>{{ preview.profile.name }}</h3><p>{{ t('build.class.' + buildClass(preview.profile.classId).name) }}<template v-if="preview.profile.ascendancyId"> · {{ t('build.ascendancy.' + preview.profile.ascendancyId) }}</template> · {{ t('build.importSummary', { level: preview.profile.level, nodes: preview.profile.nodes.length, gear: Object.keys(preview.profile.gear).length + Object.values(preview.profile.weaponLoadouts ?? {}).reduce((count, pair) => count + Object.keys(pair).length, 0), skills: preview.profile.skills.length }) }}</p><p v-for="warning in preview.warnings" :key="warning" class="warn">{{ t(warning) }}</p><p v-if="blocked" class="warn">{{ t('build.importBlocked') }}</p><button type="button" :disabled="blocked" @click="apply">{{ t('build.importApply') }}</button></article>
    </div>
    <p v-if="error" class="warn" role="alert">{{ t(error) }}</p>
  </div>
</template>
<style scoped>
.build-transfer { display: grid; gap: 8px; min-width: 0; }
.build-transfer > .companion-actions { justify-content: flex-end; font-size: 11px; }
.build-transfer-panel { display: grid; gap: 12px; padding: 20px; border: 1px solid var(--control-border); border-radius: 6px; background: var(--control-surface); }
.build-transfer-panel h2 { margin: 0; font-size: 16px; }
.build-transfer-panel p { margin: 0; line-height: 1.6; }
.build-transfer-panel textarea { width: 100%; }
.build-import-preview { display: grid; gap: 10px; padding: 16px; border-left: 2px solid var(--control-gold); }
.build-import-preview h3 { margin: 0; }
.build-import-preview button { justify-self: start; }
</style>
