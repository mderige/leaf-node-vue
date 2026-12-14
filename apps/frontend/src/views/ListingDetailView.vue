<script setup lang="ts">
import { Heart, MapPin, Truck } from '@lucide/vue'
import BackLink from '@/components/common/BackLink.vue'
import PhotoPlaceholder from '@/components/common/PhotoPlaceholder.vue'
import CollectorAvatar from '@/components/common/CollectorAvatar.vue'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import { formatUsdCents } from '@/lib/format'

// Static sample; the route's :id will select a real listing later.
const listing = {
  name: "Monstera deliciosa 'Thai Constellation'",
  genus: 'Monstera',
  priceCents: 18500,
  traits: ['Variegated', 'Rooted', 'Tissue culture origin'],
  details: [
    ['Genus', 'Monstera'],
    ['Species', 'deliciosa'],
    ['Cultivar', 'Thai Constellation'],
    ['Growth stage', 'Juvenile, 4 leaves'],
    ['Pot size', '4 in nursery pot'],
    ['Variegation', 'Stable, sectoral and speckled'],
  ],
  shipsFrom: 'Asheville, NC, United States',
  shipsTo: 'United States and Canada',
  description:
    'Healthy juvenile with four fully unfurled leaves and a fifth on the way. Grown under lights at 65% humidity in a chunky aroid mix. Ships bare-root with a heat pack when needed.',
  seller: {
    displayName: 'Theo Achterberg',
    username: 'aroidhollow',
    memberSince: '2022',
    sales: 48,
  },
}

const thumbs = ['fern', 'moss', 'sand', 'clay'] as const
</script>

<template>
  <div class="mb-6"><BackLink to="/discover" label="Back to Discover" /></div>

  <div class="grid gap-10 lg:grid-cols-[1.15fr_1fr]">
    <section aria-label="Photos" class="space-y-3">
      <PhotoPlaceholder
        tone="fern"
        :label="`Main photo of ${listing.name}`"
        class="aspect-[4/3] rounded-2xl"
      />
      <div class="grid grid-cols-4 gap-3">
        <PhotoPlaceholder
          v-for="(tone, i) in thumbs"
          :key="i"
          :tone="tone"
          :label="`Photo ${i + 1}`"
          class="aspect-square rounded-lg"
        />
      </div>
    </section>

    <div class="space-y-8">
      <div class="space-y-3">
        <p class="text-sm font-medium tracking-wide text-muted-foreground uppercase">
          {{ listing.genus }}
        </p>
        <h1 class="text-3xl font-medium text-ink sm:text-4xl">{{ listing.name }}</h1>
        <ul class="flex flex-wrap gap-2" aria-label="Traits">
          <li v-for="trait in listing.traits" :key="trait">
            <Badge variant="secondary">{{ trait }}</Badge>
          </li>
        </ul>
      </div>

      <div class="space-y-4">
        <p class="font-heading text-4xl font-medium text-ink">
          {{ formatUsdCents(listing.priceCents) }}
        </p>
        <div class="flex flex-wrap gap-3">
          <Button size="lg" class="px-6">I’m interested</Button>
          <Button size="lg" variant="outline" class="bg-card px-4">
            <Heart aria-hidden="true" />
            Save to wishlist
          </Button>
        </div>
      </div>

      <div class="grid gap-4 rounded-xl border bg-card p-5 sm:grid-cols-2">
        <div class="flex gap-3">
          <MapPin class="mt-0.5 size-4 shrink-0 text-forest-700" aria-hidden="true" />
          <div>
            <p class="text-sm text-muted-foreground">Ships from</p>
            <p class="text-sm font-medium text-ink">{{ listing.shipsFrom }}</p>
          </div>
        </div>
        <div class="flex gap-3">
          <Truck class="mt-0.5 size-4 shrink-0 text-forest-700" aria-hidden="true" />
          <div>
            <p class="text-sm text-muted-foreground">Ships to</p>
            <p class="text-sm font-medium text-ink">{{ listing.shipsTo }}</p>
          </div>
        </div>
      </div>

      <section aria-labelledby="seller-heading" class="rounded-xl border bg-card p-5">
        <h2 id="seller-heading" class="sr-only">Seller</h2>
        <div class="flex items-center gap-4">
          <CollectorAvatar :avatar-id="null" size="lg" />
          <div class="min-w-0 flex-1">
            <p class="font-medium text-ink">{{ listing.seller.displayName }}</p>
            <p class="text-sm text-muted-foreground">
              @{{ listing.seller.username }} · Member since {{ listing.seller.memberSince }} ·
              {{ listing.seller.sales }} sales
            </p>
          </div>
          <Button variant="outline" size="sm" as-child>
            <RouterLink :to="`/collectors/${listing.seller.username}`">View profile</RouterLink>
          </Button>
        </div>
      </section>

      <Separator />

      <section aria-labelledby="about-heading" class="space-y-4">
        <h2 id="about-heading" class="text-xl font-medium">About this plant</h2>
        <p class="leading-relaxed text-ink/90">{{ listing.description }}</p>
        <dl class="grid gap-x-6 gap-y-3 sm:grid-cols-2">
          <div v-for="[term, value] in listing.details" :key="term">
            <dt class="text-sm text-muted-foreground">{{ term }}</dt>
            <dd class="text-sm font-medium text-ink">{{ value }}</dd>
          </div>
        </dl>
      </section>
    </div>
  </div>
</template>
