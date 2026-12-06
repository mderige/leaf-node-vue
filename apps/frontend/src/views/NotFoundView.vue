<script setup lang="ts">
import { Compass } from '@lucide/vue'
import { Button } from '@/components/ui/button'
</script>

<template>
  <section class="flex flex-col items-center justify-center gap-4 py-20 text-center">
    <p class="font-heading text-7xl font-medium text-forest-700">404</p>
    <h1 class="text-3xl font-medium text-ink">This page has gone to seed</h1>
    <p class="max-w-md text-muted-foreground">
      We couldn’t find what you were looking for. It may have moved, or the link might be mistyped.
    </p>
    <Button size="lg" class="mt-2" as-child>
      <RouterLink to="/discover">
        <Compass aria-hidden="true" />
        Back to Discover
      </RouterLink>
    </Button>
  </section>
</template>
