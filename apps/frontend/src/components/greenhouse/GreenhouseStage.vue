<script setup lang="ts">
import { Box } from '@lucide/vue'

withDefaults(
  defineProps<{
    title: string
    subtitle?: string
    sceneLabel?: string
  }>(),
  { sceneLabel: '3D greenhouse' },
)
</script>

<template>
  <section
    class="relative flex min-h-[420px] flex-1 flex-col bg-forest-800 text-ivory lg:min-h-0"
    aria-labelledby="stage-title"
  >
    <!-- Stage header overlays the scene -->
    <header class="flex flex-col gap-4 p-6 sm:flex-row sm:items-start sm:justify-between lg:p-8">
      <div class="space-y-1">
        <slot name="eyebrow" />
        <h1 id="stage-title" class="text-3xl font-medium sm:text-4xl">{{ title }}</h1>
        <p v-if="subtitle" class="text-ivory/75">{{ subtitle }}</p>
      </div>
      <div v-if="$slots.actions" class="flex flex-wrap gap-2">
        <slot name="actions" />
      </div>
    </header>

    <!-- The page's view of the greenhouse, such as the List view -->
    <div v-if="$slots.default" class="flex-1 px-6 pb-6 lg:overflow-y-auto lg:px-8 lg:pb-8">
      <slot />
    </div>

    <!-- 3D scene placeholder: TresJS canvas mounts here later -->
    <div v-else class="flex flex-1 items-center justify-center px-6 pb-6">
      <div
        class="flex aspect-[16/10] w-full max-w-3xl flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-ivory/25 text-center"
      >
        <Box class="size-10 text-ivory/60" stroke-width="1.25" aria-hidden="true" />
        <p class="font-heading text-xl">{{ sceneLabel }}</p>
        <p class="max-w-xs text-sm text-ivory/70">The interactive scene will render here.</p>
      </div>
    </div>

    <footer v-if="$slots.footer" class="border-t border-ivory/10 px-6 py-4 lg:px-8">
      <slot name="footer" />
    </footer>
  </section>
</template>
