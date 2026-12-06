<script setup lang="ts">
import BrandMark from '@/components/layout/BrandMark.vue'
</script>

<template>
  <div class="flex min-h-svh flex-col items-center justify-center gap-8 px-4 py-12">
    <BrandMark tone="light" />
    <main id="main" class="w-full max-w-md">
      <RouterView />
    </main>
    <nav aria-label="Legal" class="flex gap-5 text-sm text-muted-foreground">
      <RouterLink to="/terms" class="hover:text-ink">Terms of service</RouterLink>
      <RouterLink to="/privacy" class="hover:text-ink">Privacy policy</RouterLink>
    </nav>
  </div>
</template>
