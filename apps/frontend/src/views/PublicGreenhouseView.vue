<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { Eye } from '@lucide/vue'
import BackLink from '@/components/common/BackLink.vue'
import CollectorAvatar from '@/components/common/CollectorAvatar.vue'
import GreenhouseStage from '@/components/greenhouse/GreenhouseStage.vue'
import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'

const route = useRoute()
const username = computed(() => String(route.params.username))

// Read-only: plant names only. Sensor readings and health are never shown publicly.
const onDisplay = [
  { name: 'Anthurium crystallinum', genus: 'Anthurium' },
  { name: "Monstera 'Albo Borsigiana'", genus: 'Monstera' },
  { name: 'Philodendron gloriosum', genus: 'Philodendron' },
  { name: 'Hoya kerrii variegata', genus: 'Hoya' },
  { name: 'Marcgravia sintenisii', genus: 'Marcgravia' },
]
</script>

<template>
  <GreenhouseStage
    :title="`@${username}’s greenhouse`"
    subtitle="A read-only view of this collector’s featured plants."
  >
    <template #eyebrow>
      <p class="inline-flex items-center gap-1.5 text-sm text-ivory/75">
        <Eye class="size-4" aria-hidden="true" />
        Public view
      </p>
    </template>
  </GreenhouseStage>

  <aside
    aria-labelledby="collector-heading"
    class="w-full shrink-0 overflow-y-auto border-l border-forest-900/20 bg-background lg:w-[360px]"
  >
    <div class="space-y-6 p-6">
      <BackLink :to="`/collectors/${username}`" label="Back to profile" />
      <div class="flex items-center gap-4">
        <CollectorAvatar :avatar-id="null" size="lg" />
        <div>
          <h2 id="collector-heading" class="text-xl font-medium text-ink">Theo Achterberg</h2>
          <p class="text-sm text-muted-foreground">@{{ username }}</p>
        </div>
      </div>
      <Button class="w-full">Follow</Button>
      <Separator />
      <section aria-labelledby="display-heading" class="space-y-3">
        <h3 id="display-heading" class="font-heading text-lg font-medium">On display</h3>
        <ul class="divide-y rounded-xl border bg-card">
          <li v-for="plant in onDisplay" :key="plant.name" class="px-4 py-3">
            <p class="text-sm font-medium text-ink">{{ plant.name }}</p>
            <p class="text-xs text-muted-foreground">{{ plant.genus }}</p>
          </li>
        </ul>
      </section>
    </div>
  </aside>
</template>
