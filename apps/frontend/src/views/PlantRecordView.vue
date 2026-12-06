<script setup lang="ts">
import { Pencil, Tag, Warehouse } from '@lucide/vue'
import BackLink from '@/components/common/BackLink.vue'
import HealthBadge from '@/components/common/HealthBadge.vue'
import PageHeader from '@/components/common/PageHeader.vue'
import PhotoPlaceholder from '@/components/common/PhotoPlaceholder.vue'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'

const identity = [
  ['Genus', 'Anthurium'],
  ['Species', 'crystallinum'],
  ['Nickname', 'Velvet'],
  ['Growth stage', 'Established, 7 leaves'],
  ['Leaf texture', 'Velvety, silver venation'],
  ['Potting mix', 'Bark, perlite, sphagnum'],
]

const acquisition = [
  ['Acquired from', '@velvetleaf'],
  ['Date', 'March 14, 2025'],
  ['Price paid', '$120'],
  ['Source', 'Leaf Node trade'],
  ['Arrived as', 'Rooted cutting, 2 leaves'],
]

const photos = ['moss', 'fern', 'sand', 'clay', 'moss', 'fern'] as const
</script>

<template>
  <div class="mb-6"><BackLink to="/collection" label="Back to My Collection" /></div>

  <PageHeader title="Anthurium crystallinum" subtitle="Added to your collection in March 2025.">
    <template #eyebrow>
      <div class="flex flex-wrap items-center gap-3">
        <HealthBadge status="healthy" />
        <Badge variant="outline">Private</Badge>
      </div>
    </template>
    <template #actions>
      <Button variant="outline" class="bg-card">
        <Pencil aria-hidden="true" />
        Edit
      </Button>
      <Button>
        <Tag aria-hidden="true" />
        Mark available for sale
      </Button>
    </template>
  </PageHeader>

  <div class="grid gap-8 lg:grid-cols-[1.3fr_1fr]">
    <section aria-label="Photos" class="grid grid-cols-3 gap-3 self-start">
      <PhotoPlaceholder
        v-for="(tone, i) in photos"
        :key="i"
        :tone="tone"
        :label="`Photo ${i + 1}`"
        :class="i === 0 ? 'col-span-3 aspect-[16/10] rounded-2xl' : 'aspect-square rounded-lg'"
      />
    </section>

    <div class="space-y-6">
      <Card>
        <CardHeader><CardTitle class="font-heading text-xl">Identity and traits</CardTitle></CardHeader>
        <CardContent>
          <dl class="grid gap-x-6 gap-y-3 sm:grid-cols-2">
            <div v-for="[term, value] in identity" :key="term">
              <dt class="text-sm text-muted-foreground">{{ term }}</dt>
              <dd class="text-sm font-medium text-ink">{{ value }}</dd>
            </div>
          </dl>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle class="font-heading text-xl">Acquisition details</CardTitle></CardHeader>
        <CardContent>
          <dl class="grid gap-x-6 gap-y-3 sm:grid-cols-2">
            <div v-for="[term, value] in acquisition" :key="term">
              <dt class="text-sm text-muted-foreground">{{ term }}</dt>
              <dd class="text-sm font-medium text-ink">{{ value }}</dd>
            </div>
          </dl>
        </CardContent>
      </Card>

      <Button variant="link" as-child class="px-0">
        <RouterLink to="/greenhouse">
          <Warehouse aria-hidden="true" />
          View in My Greenhouse
        </RouterLink>
      </Button>
    </div>
  </div>
</template>
