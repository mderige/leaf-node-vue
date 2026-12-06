<script setup lang="ts">
import AppHeader from '@/components/layout/AppHeader.vue'
</script>

<!--
  Immersive layout: no content max-width and no footer.
  Pages fill the space below the header with a stage + side panel.
-->
<template>
  <div class="flex min-h-svh flex-col bg-forest-800 lg:h-svh">
    <AppHeader />
    <main id="main" class="flex min-h-0 flex-1 flex-col lg:flex-row">
      <RouterView />
    </main>
  </div>
</template>
