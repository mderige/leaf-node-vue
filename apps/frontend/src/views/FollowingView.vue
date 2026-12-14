<script setup lang="ts">
import { MapPin } from '@lucide/vue'
import PageHeader from '@/components/common/PageHeader.vue'
import CollectorAvatar from '@/components/common/CollectorAvatar.vue'
import { Button } from '@/components/ui/button'
import { collectors } from '@/data/placeholder'

const counts = [
  { plants: 64, listings: 5 },
  { plants: 41, listings: 2 },
  { plants: 28, listings: 0 },
  { plants: 17, listings: 3 },
]
</script>

<template>
  <PageHeader
    title="Following"
    subtitle="Collectors whose plants and listings you keep an eye on."
  />
  <ul class="divide-y rounded-xl border bg-card">
    <li
      v-for="(collector, i) in collectors"
      :key="collector.username"
      class="flex flex-col gap-4 px-5 py-5 sm:flex-row sm:items-center"
    >
      <div class="flex min-w-0 flex-1 items-center gap-4">
        <CollectorAvatar :avatar-id="null" size="lg" />
        <div class="min-w-0">
          <p class="font-medium text-ink">{{ collector.displayName }}</p>
          <p class="text-sm text-muted-foreground">@{{ collector.username }}</p>
          <p class="mt-1 flex flex-wrap items-center gap-x-3 text-sm text-muted-foreground">
            <span class="inline-flex items-center gap-1">
              <MapPin class="size-3.5" aria-hidden="true" />{{ collector.location }}
            </span>
            <span>{{ counts[i]?.plants }} plants · {{ counts[i]?.listings }} listings</span>
          </p>
        </div>
      </div>
      <div class="flex gap-2">
        <Button variant="outline" size="sm" class="bg-card" as-child>
          <RouterLink :to="`/collectors/${collector.username}`">View profile</RouterLink>
        </Button>
        <Button variant="secondary" size="sm">Following</Button>
      </div>
    </li>
  </ul>
</template>
