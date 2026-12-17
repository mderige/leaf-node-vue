<script setup lang="ts">
import { computed, nextTick, onMounted, ref, shallowRef, useTemplateRef, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { watchDebounced } from '@vueuse/core'
import { ChevronRight, CircleAlert, Plus, Search, SearchX, Sprout } from '@lucide/vue'
import {
  GROWTH_STAGES,
  growthStageSchema,
  PLANT_SEARCH_MAX_LENGTH,
  PLANT_SORTS,
  plantDisplayName,
  plantSortSchema,
  type CollectionSummary,
} from '@leaf-node/shared'
import { fetchCollectionSummary } from '@/api/plants'
import EmptyState from '@/components/common/EmptyState.vue'
import PageHeader from '@/components/common/PageHeader.vue'
import PlantPhotoImage from '@/components/plants/PlantPhotoImage.vue'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { PLANT_SEARCH_DELAY_MS, usePlantList } from '@/composables/usePlantList'
import { formatCount } from '@/lib/format'
import { GROWTH_STAGE_LABELS, PLANT_SORT_LABELS } from '@/lib/labels'
import { coverAltText } from '@/lib/photoAltText'
import {
  filtersFromQuery,
  isFiltered,
  listQueryFor,
  queryFromFilters,
  type PlantListFilters,
} from '@/lib/plantListFilters'

const route = useRoute()
const router = useRouter()

/** The search, sort and filters, kept in the page address so Back from a plant returns to them. */
const filters = computed(() => filtersFromQuery(route.query))

function showFilters(changes: Partial<PlantListFilters>) {
  // Replacing, not adding, the address, so Back leaves the page rather than undoing each change.
  void router.replace({
    name: 'collection',
    query: queryFromFilters({ ...filters.value, ...changes }),
  })
}

function clearFilters() {
  showFilters({ q: '', genus: '', growthStage: '' })
}

// What's typed in the search box. The list is searched once typing pauses.
const searchText = ref(filters.value.q)
watchDebounced(searchText, (text) => showFilters({ q: text.trim() }), {
  debounce: PLANT_SEARCH_DELAY_MS,
})
// The address changes the search too, through Back, Forward or "Clear filters".
watch(
  () => filters.value.q,
  (q) => {
    if (q !== searchText.value.trim()) searchText.value = q
  },
)

// The selects hold their options' values; choosing one puts it in the address.
const sort = computed({
  get: () => filters.value.sort,
  set: (value: unknown) => {
    const chosen = plantSortSchema.safeParse(value)
    if (chosen.success) showFilters({ sort: chosen.data })
  },
})
const genus = computed({
  get: () => filters.value.genus,
  set: (value: unknown) => showFilters({ genus: typeof value === 'string' ? value : '' }),
})
const growthStage = computed({
  get: () => filters.value.growthStage,
  set: (value: unknown) => {
    const chosen = growthStageSchema.safeParse(value)
    showFilters({ growthStage: chosen.success ? chosen.data : '' })
  },
})

const { plants, hasMore, status, moreStatus, reload, loadMore } = usePlantList(() =>
  listQueryFor(filters.value),
)

/** Statistics for the whole collection, whatever is searched or filtered; null until loaded. */
const summary = shallowRef<CollectionSummary | null>(null)
onMounted(async () => {
  try {
    summary.value = await fetchCollectionSummary()
  } catch (error) {
    // The plants still show without their statistics.
    console.error(error)
  }
})

const statistics = computed(() =>
  summary.value && summary.value.plantCount > 0
    ? `${formatCount(summary.value.plantCount, 'plant', 'plants')} · ${formatCount(summary.value.genera.length, 'genus', 'genera')}`
    : null,
)

/** The genera to filter by: the collection's, plus one the address asks for that isn't. */
const genusOptions = computed(() => {
  const genera = summary.value?.genera ?? []
  const asked = filters.value.genus
  return asked === '' || genera.includes(asked) ? genera : [...genera, asked].sort()
})

/** The collection has no plants at all: nothing is filtered, and still nothing was found. */
const collectionIsEmpty = computed(
  () => status.value === 'loaded' && plants.value?.length === 0 && !isFiltered(filters.value),
)

const list = useTemplateRef('list')

/** Shows the next plants, and moves focus to the first of them. */
async function showMore() {
  const shownBefore = plants.value?.length ?? 0
  await loadMore()
  if (moreStatus.value !== 'idle' || (plants.value?.length ?? 0) <= shownBefore) return
  await nextTick()
  list.value?.querySelectorAll<HTMLAnchorElement>(':scope > li > a')[shownBefore]?.focus()
}
</script>

<template>
  <PageHeader title="My Collection" subtitle="Every plant you’ve grown, traded or brought home.">
    <template #actions>
      <Button as-child>
        <RouterLink :to="{ name: 'plant-new' }">
          <Plus aria-hidden="true" />
          Add plant
        </RouterLink>
      </Button>
    </template>
  </PageHeader>

  <p v-if="statistics" class="-mt-2 mb-5 text-sm font-medium text-forest-700">{{ statistics }}</p>

  <div
    v-if="!collectionIsEmpty"
    role="search"
    aria-label="Your plants"
    class="mb-5 flex max-w-3xl flex-wrap items-end gap-3"
  >
    <div class="relative min-w-56 flex-1">
      <Search
        class="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
        aria-hidden="true"
      />
      <Input
        v-model="searchText"
        type="search"
        aria-label="Search your plants by name, species or cultivar"
        placeholder="Search by name, species or cultivar"
        :maxlength="PLANT_SEARCH_MAX_LENGTH"
        class="bg-card pl-9"
      />
    </div>
    <div class="grid gap-1.5">
      <Label for="collection-sort">Sort by</Label>
      <NativeSelect id="collection-sort" v-model="sort" class="bg-card">
        <NativeSelectOption v-for="order in PLANT_SORTS" :key="order" :value="order">{{
          PLANT_SORT_LABELS[order]
        }}</NativeSelectOption>
      </NativeSelect>
    </div>
    <div class="grid gap-1.5">
      <Label for="collection-genus">Genus</Label>
      <NativeSelect id="collection-genus" v-model="genus" class="bg-card">
        <NativeSelectOption value="">All genera</NativeSelectOption>
        <NativeSelectOption v-for="option in genusOptions" :key="option" :value="option">{{
          option
        }}</NativeSelectOption>
      </NativeSelect>
    </div>
    <div class="grid gap-1.5">
      <Label for="collection-growth-stage">Growth stage</Label>
      <NativeSelect id="collection-growth-stage" v-model="growthStage" class="bg-card">
        <NativeSelectOption value="">All stages</NativeSelectOption>
        <NativeSelectOption v-for="stage in GROWTH_STAGES" :key="stage" :value="stage">{{
          GROWTH_STAGE_LABELS[stage]
        }}</NativeSelectOption>
      </NativeSelect>
    </div>
  </div>

  <div
    v-if="status === 'failed'"
    role="alert"
    class="flex flex-wrap items-center gap-3 text-sm text-destructive"
  >
    <CircleAlert class="size-4 shrink-0" aria-hidden="true" />
    We couldn’t load your plants.
    <Button variant="outline" size="sm" class="bg-card" @click="reload">Try again</Button>
  </div>

  <p
    v-else-if="!plants || (status === 'loading' && plants.length === 0)"
    role="status"
    class="text-sm text-muted-foreground"
  >
    Loading your plants…
  </p>

  <EmptyState
    v-else-if="collectionIsEmpty"
    :icon="Sprout"
    title="No plants yet"
    description="Add your first plant to start keeping its record. Your collection is private."
  >
    <Button as-child>
      <RouterLink :to="{ name: 'plant-new' }">
        <Plus aria-hidden="true" />
        Add plant
      </RouterLink>
    </Button>
  </EmptyState>

  <div v-else-if="plants.length === 0" role="status" class="max-w-3xl">
    <EmptyState
      :icon="SearchX"
      title="No plants match"
      description="Try a different search, or clear the filters to see your whole collection."
    >
      <Button variant="outline" class="bg-card" @click="clearFilters">Clear filters</Button>
    </EmptyState>
  </div>

  <section v-else aria-labelledby="plants-heading" class="max-w-3xl">
    <h2 id="plants-heading" class="sr-only">Plants</h2>
    <ul
      ref="list"
      class="divide-y overflow-hidden rounded-xl border bg-card"
      :aria-busy="status === 'loading'"
    >
      <li v-for="plant in plants" :key="plant.id">
        <RouterLink
          :to="{ name: 'plant', params: { id: plant.id } }"
          class="flex items-center justify-between gap-4 px-5 py-4 transition-colors hover:bg-muted focus-visible:bg-muted focus-visible:outline-3 focus-visible:-outline-offset-3 focus-visible:outline-amber"
        >
          <span class="flex min-w-0 items-center gap-4">
            <PlantPhotoImage
              v-if="plant.coverPhoto"
              :src="plant.coverPhoto.url"
              :alt="coverAltText(plantDisplayName(plant))"
              loading="lazy"
              class="size-14 shrink-0 rounded-md bg-muted object-cover"
            />
            <span
              v-else
              class="flex size-14 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground"
              data-testid="no-cover-photo"
            >
              <Sprout class="size-5" aria-hidden="true" />
            </span>
            <span class="min-w-0">
              <span class="block truncate font-medium text-ink">{{ plantDisplayName(plant) }}</span>
              <span class="block truncate text-sm text-muted-foreground">
                <span class="italic">{{ plant.species.botanicalName }}</span>
              </span>
            </span>
          </span>
          <ChevronRight class="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
        </RouterLink>
      </li>
    </ul>

    <div v-if="hasMore" class="mt-4 flex flex-wrap items-center gap-3">
      <Button
        variant="outline"
        class="bg-card"
        :disabled="moreStatus === 'loading'"
        @click="showMore"
      >
        {{ moreStatus === 'loading' ? 'Loading…' : 'Load more' }}
      </Button>
      <p v-if="moreStatus === 'failed'" role="alert" class="text-sm text-destructive">
        We couldn’t load more plants. Try again.
      </p>
    </div>
  </section>
</template>
