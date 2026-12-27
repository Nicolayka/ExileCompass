<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue';
import BuildPlanner from './BuildPlanner.vue';
import { I18n, type Dictionary } from '../core/platform/i18n';
import ru from '../../locales/ru.json';
import en from '../../locales/en.json';
import appIcon from '../../assets/exilecompass-icon-256.png';
import { version } from '../../package.json';
import { buildFeedbackLinks, type BuildFeedbackTarget } from '../shared/community';
const language = ref<'ru' | 'en'>('ru');
const theme = ref<'ornate' | 'simple'>('ornate');
const failed = ref(false);
const feedbackError = ref<BuildFeedbackTarget>();
const i18n = new I18n({ ru: ru as Dictionary, en: en as Dictionary });
const t = (key: string, vars?: Record<string, string | number>) => { i18n.setLang(language.value); return i18n.t(key, vars); };
let active = true, generation = 0;
async function openFeedback(target: BuildFeedbackTarget) {
  feedbackError.value = undefined;
  try { await window.marketRitual.openBuildFeedback(target); }
  catch { if (active) feedbackError.value = target; }
}
async function refreshAppearance() {
  const request = ++generation;
  try {
    const settings = await window.marketRitual.settings();
    if (!active || request !== generation) return;
    language.value = settings.uiLanguage === 'auto' ? (navigator.language.startsWith('ru') ? 'ru' : 'en') : settings.uiLanguage;
    theme.value = settings.overlayTheme ?? 'ornate';
    failed.value = false;
    document.title = 'Exile Compass — ' + t('build.title');
  } catch { if (active && request === generation) failed.value = true; }
}
onMounted(() => {
  document.body.classList.add('settings-window', 'builds-window');
  void refreshAppearance(); window.addEventListener('focus', refreshAppearance);
});
onBeforeUnmount(() => { active = false; generation++; window.removeEventListener('focus', refreshAppearance); document.body.classList.remove('builds-window', 'settings-window'); });
</script>
<template>
  <div class="settings build-window" :data-overlay-theme="theme" :data-language="language">
    <header class="build-window-header">
      <img :src="appIcon" alt="" />
      <div><h1>{{ t('build.title') }}</h1><span class="development-badge">{{ t('campaignSamples.development') }}</span><span>Exile Compass · {{ version }}</span></div>
      <div class="build-feedback">
        <span>{{ t('build.feedback') }}</span>
        <a :href="buildFeedbackLinks.github" @click.prevent="openFeedback('github')">GitHub</a>
        <a :href="buildFeedbackLinks.discord" @click.prevent="openFeedback('discord')">Discord</a>
      </div>
    </header>
    <main class="settings-content build-window-main">
      <p v-if="feedbackError" class="warn" role="alert">{{ t('about.openExternalFailed', { url: buildFeedbackLinks[feedbackError] }) }}</p>
      <p v-if="failed" class="warn" role="alert">{{ t('build.appearanceFailed') }} <button type="button" @click="refreshAppearance">{{ t('build.retry') }}</button></p>
      <BuildPlanner :language="language" :t="t" />
    </main>
  </div>
</template>
<style scoped>
.build-window.settings { display: flex; flex-direction: column; width: 100%; max-width: none; height: 100vh; min-height: 0; padding: 0; gap: 0; overflow: hidden; }
.build-window .build-window-header { justify-content: flex-start; flex: 0 0 auto; display: flex; flex-wrap: wrap; align-items: center; gap: 8px; padding: 5px 12px; border-bottom: 1px solid var(--control-border); }
.build-window-header img { width: 25px; height: 25px; }
.build-window-header > div { display: flex; align-items: baseline; flex-wrap: wrap; gap: 8px; }
.build-window-header h1 { margin: 0; font-size: 14px; }
.build-window-header span { font-size: 11px; color: var(--muted); }
.build-window-header .development-badge { margin-left: 0; }
.build-window-header .build-feedback { margin-inline-start: auto; font-size: 12px; }
.build-feedback a { color: var(--control-gold); text-decoration: underline; text-underline-offset: 3px; }
.build-window-main { flex: 1; min-height: 0; overflow: auto; padding: 9px 12px; }
.build-window-main:has(.build-tree-canvas) { scrollbar-gutter: stable; overflow-anchor: none; }
</style>
