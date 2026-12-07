<script setup lang="ts">
import { computed } from 'vue'
import { ArrowLeft, ArrowRight, GripVertical, Trash2 } from '@lucide/vue'
import type { Photo } from '@leaf-node/shared'
import PlantPhotoImage from '@/components/plants/PlantPhotoImage.vue'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { photoAltText } from '@/lib/photoAltText'

/**
 * One photo in a plant's gallery. The first is labelled Cover. It can be dragged by its handle,
 * or moved with the Move earlier and Move later buttons, which work by keyboard and screen reader.
 */
const props = defineProps<{
  photo: Photo
  /** Where the photo is in the order, from 0. */
  index: number
  total: number
  plantName: string
}>()

const emit = defineEmits<{
  /** Show the photo larger. */
  open: []
  move: [direction: 'earlier' | 'later']
  remove: []
}>()

const alt = computed(() => photoAltText(props.plantName, props.index, props.total))
const number = computed(() => props.index + 1)
</script>

<template>
  <figure class="overflow-hidden rounded-lg border bg-card" :data-photo-id="photo.id">
    <div class="relative">
      <button
        type="button"
        class="block aspect-square w-full bg-muted focus-visible:outline-3 focus-visible:-outline-offset-3 focus-visible:outline-amber"
        :aria-label="`View ${alt}`"
        @click="emit('open')"
      >
        <PlantPhotoImage :src="photo.url" :alt="alt" class="size-full object-cover" />
      </button>
      <Badge v-if="index === 0" class="pointer-events-none absolute top-2 left-2">Cover</Badge>
    </div>

    <figcaption class="flex items-center justify-between gap-1 p-1.5">
      <span
        class="photo-drag-handle flex size-8 cursor-grab touch-none items-center justify-center rounded-md text-muted-foreground hover:bg-muted active:cursor-grabbing"
        title="Drag to reorder"
        aria-hidden="true"
      >
        <GripVertical class="size-4" />
      </span>
      <span class="flex gap-1">
        <Button
          variant="ghost"
          size="icon-sm"
          data-action="earlier"
          title="Move earlier"
          :disabled="index === 0"
          @click="emit('move', 'earlier')"
        >
          <ArrowLeft aria-hidden="true" />
          <span class="sr-only">Move photo {{ number }} earlier</span>
        </Button>
        <Button
          variant="ghost"
          size="icon-sm"
          data-action="later"
          title="Move later"
          :disabled="index === total - 1"
          @click="emit('move', 'later')"
        >
          <ArrowRight aria-hidden="true" />
          <span class="sr-only">Move photo {{ number }} later</span>
        </Button>
        <Button
          variant="ghost"
          size="icon-sm"
          class="text-destructive hover:text-destructive"
          data-action="remove"
          title="Remove"
          @click="emit('remove')"
        >
          <Trash2 aria-hidden="true" />
          <span class="sr-only">Remove photo {{ number }}</span>
        </Button>
      </span>
    </figcaption>
  </figure>
</template>
