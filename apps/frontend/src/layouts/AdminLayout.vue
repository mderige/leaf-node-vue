<script setup lang="ts">
import { ArrowLeft, BookOpen, Flag, Star, Users } from '@lucide/vue'
import BrandMark from '@/components/layout/BrandMark.vue'
import { Badge } from '@/components/ui/badge'

const sections = [
  { label: 'Reports', to: '/admin/reports', icon: Flag },
  { label: 'Accounts', to: '/admin/accounts', icon: Users },
  { label: 'Species list', to: '/admin/species', icon: BookOpen },
  { label: 'Featured content', to: '/admin/featured', icon: Star },
]
</script>

<template>
  <div class="flex min-h-svh flex-col md:flex-row">
    <aside class="shrink-0 border-b bg-card md:sticky md:top-0 md:flex md:h-svh md:w-64 md:flex-col md:border-r md:border-b-0">
      <div class="flex items-center gap-2 px-5 py-5">
        <BrandMark tone="light" to="/admin" />
        <Badge variant="outline" class="text-muted-foreground">Admin</Badge>
      </div>
      <nav aria-label="Admin" class="px-3 pb-3 md:flex-1">
        <ul class="flex gap-1 overflow-x-auto md:flex-col">
          <li v-for="section in sections" :key="section.to" class="shrink-0">
            <RouterLink
              :to="section.to"
              class="flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-muted-foreground hover:bg-muted hover:text-ink"
              active-class="!bg-forest-700 !text-ivory"
            >
              <component :is="section.icon" class="size-4" aria-hidden="true" />
              {{ section.label }}
            </RouterLink>
          </li>
        </ul>
      </nav>
      <div class="hidden border-t p-3 md:block">
        <RouterLink
          to="/discover"
          class="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-muted-foreground hover:bg-muted hover:text-ink"
        >
          <ArrowLeft class="size-4" aria-hidden="true" />
          Back to Leaf Node
        </RouterLink>
      </div>
    </aside>
    <main id="main" class="min-w-0 flex-1 px-4 py-8 sm:px-6 lg:px-10 lg:py-12">
      <div class="mx-auto max-w-5xl">
        <RouterView />
      </div>
    </main>
  </div>
</template>
