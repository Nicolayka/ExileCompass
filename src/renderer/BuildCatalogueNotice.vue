<script setup lang="ts">
import { buildCatalogueRepository } from '../core/features/build-catalogue-notice';
import license from '../../assets/pob2/LICENSE.txt?raw';
defineProps<{ t: (key: string) => string }>();
const openSource = () => window.marketRitual.openBuildCatalogueSource?.();
</script>

<template>
  <details class="settings-group">
    <summary>Path of Building Community (PoE 2) · MIT</summary>
    <div class="settings-group-body">
      <p>{{ t('thirdParty.buildCatalogue') }}</p>
      <a :href="buildCatalogueRepository" @click.prevent="openSource">Path of Building PoE 2 · GitHub</a>
      <pre>{{ license }}</pre>
    </div>
  </details>
</template>

<style scoped>
pre { white-space: pre-wrap; overflow-wrap: anywhere; max-height: 180px; overflow: auto; }
</style>
