<script setup lang="ts">
import { computed, nextTick, ref, useTemplateRef, watch } from 'vue'
import { VueDraggable } from 'vue-draggable-plus'
import { CircleAlert, ImagePlus, Images, LoaderCircle, RotateCw, X } from '@lucide/vue'
import type { Photo, Plant } from '@leaf-node/shared'
import PlantPhotoImage from '@/components/plants/PlantPhotoImage.vue'
import PlantPhotoTile from '@/components/plants/PlantPhotoTile.vue'
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import {
  limitMessage,
  UPLOAD_STEPS,
  usePhotoUploads,
  type PhotoUpload,
} from '@/composables/usePhotoUploads'
import { photoAltText } from '@/lib/photoAltText'
import { PHOTO_PICKER_ACCEPT } from '@/lib/preparePhoto'
import { useCollectionStore } from '@/stores/collection'

/**
 * A plant's photo gallery, for its owner: add photos (each prepared in the browser, then uploaded
 * in three steps), reorder them by dragging or with the Move buttons, view one larger, and remove
 * them. The first photo is the plant's cover.
 */
const props = defineProps<{ plant: Plant }>()

const collection = useCollectionStore()
const plantId = computed(() => props.plant.id)
const plantName = computed(() => props.plant.displayName)

const photos = computed((): Photo[] =>
  collection.photos?.plantId === plantId.value ? collection.photos.photos : [],
)
const status = ref<'loading' | 'loaded' | 'failed'>('loading')

async function load() {
  const id = plantId.value
  if (collection.photos?.plantId !== id) status.value = 'loading'
  try {
    await collection.loadPhotos(id)
    if (plantId.value === id) status.value = 'loaded'
  } catch (error) {
    console.error(error)
    if (plantId.value === id && collection.photos?.plantId !== id) status.value = 'failed'
  }
}
watch(plantId, load, { immediate: true })

const photoCount = computed(() => photos.value.length)
const photoLimit = computed(() => collection.photoLimit)
/** "3 of 10. ", once the API has said how many photos a plant can have. */
const countText = computed(() =>
  photoLimit.value === null ? '' : `${photoCount.value} of ${photoLimit.value}. `,
)
/** Shown once the plant has as many photos as the API allows. */
const fullMessage = computed(() =>
  photoLimit.value !== null && photoCount.value >= photoLimit.value
    ? limitMessage(photoLimit.value)
    : null,
)
const {
  uploads,
  announcement: uploadNews,
  room,
  add,
  retry,
  dismiss,
} = usePhotoUploads(plantId, photoCount, photoLimit)

/** What screen readers hear about reordering and removing; uploads have their own. */
const news = ref('')
const problem = ref<string | null>(null)
const heading = useTemplateRef<HTMLElement>('heading')
const grid = useTemplateRef<InstanceType<typeof VueDraggable>>('grid')

// ---- Adding -----------------------------------------------------------------------------------

const picker = useTemplateRef<HTMLInputElement>('picker')

function choose(event: Event) {
  const input = event.target as HTMLInputElement
  if (input.files) add([...input.files])
  // Lets the same file be picked again after a failure.
  input.value = ''
}

function stepOf(upload: PhotoUpload): { number: number; label: string } | null {
  const index = UPLOAD_STEPS.findIndex((step) => step.stage === upload.stage)
  return index === -1 ? null : { number: index + 1, label: UPLOAD_STEPS[index]!.label }
}

// ---- Reordering -------------------------------------------------------------------------------

const ORDER_FAILED = 'The new order couldn’t be saved. Check your connection, then try again.'

async function saveOrder(photoIds: string[], done: string) {
  problem.value = null
  try {
    const answer = await collection.reorderPhotos(plantId.value, photoIds)
    if (answer.status === 'reordered') {
      news.value = done
      return
    }
    // The photos changed elsewhere, in another tab: show them as they are now.
    problem.value = ORDER_FAILED
    await load()
  } catch (error) {
    console.error(error)
    problem.value = ORDER_FAILED
  }
}

/** Dragging hands over the whole new order. */
const ordered = computed({
  get: () => photos.value,
  set: (next: Photo[]) => {
    void saveOrder(
      next.map((photo) => photo.id),
      'Photos reordered. The first photo is the cover.',
    )
  },
})

async function move(photo: Photo, direction: 'earlier' | 'later') {
  const ids = photos.value.map((each) => each.id)
  const from = ids.indexOf(photo.id)
  const to = direction === 'earlier' ? from - 1 : from + 1
  if (from === -1 || to < 0 || to >= ids.length) return
  ids.splice(from, 1)
  ids.splice(to, 0, photo.id)

  const saved = saveOrder(
    ids,
    `Photo moved to position ${to + 1} of ${ids.length}.${to === 0 ? ' It’s now the cover.' : ''}`,
  )
  // The photo has moved on screen already; keep focus on it, on whichever button still works.
  await nextTick()
  const tile = (grid.value?.$el as HTMLElement | undefined)?.querySelector(
    `[data-photo-id="${photo.id}"]`,
  )
  const same = tile?.querySelector<HTMLButtonElement>(`[data-action="${direction}"]`)
  const other = tile?.querySelector<HTMLButtonElement>(
    `[data-action="${direction === 'earlier' ? 'later' : 'earlier'}"]`,
  )
  ;(same && !same.disabled ? same : other)?.focus()
  await saved
}

// ---- Removing ---------------------------------------------------------------------------------

const toRemove = ref<{ photo: Photo; index: number } | null>(null)
const removing = ref(false)
const removeProblem = ref<string | null>(null)

const confirmOpen = computed({
  get: () => toRemove.value !== null,
  set: (open: boolean) => {
    if (!open && !removing.value) toRemove.value = null
  },
})

function askToRemove(photo: Photo, index: number) {
  removeProblem.value = null
  toRemove.value = { photo, index }
}

async function remove() {
  const target = toRemove.value
  if (!target || removing.value) return
  removing.value = true
  removeProblem.value = null
  try {
    const answer = await collection.removePhoto(plantId.value, target.photo.id)
    if (answer.status === 'not-found') await load()
    toRemove.value = null
    news.value = `Photo ${target.index + 1} removed.`
    await nextTick()
    heading.value?.focus()
  } catch (error) {
    console.error(error)
    removeProblem.value = 'We couldn’t remove the photo. Please try again.'
  } finally {
    removing.value = false
  }
}

// ---- Viewing ----------------------------------------------------------------------------------

const viewing = ref<{ photo: Photo; index: number } | null>(null)
const viewerOpen = computed({
  get: () => viewing.value !== null,
  set: (open: boolean) => {
    if (!open) viewing.value = null
  },
})
const viewingAlt = computed(() =>
  viewing.value ? photoAltText(plantName.value, viewing.value.index, photos.value.length) : '',
)
</script>

<template>
  <Card>
    <CardHeader>
      <CardTitle class="font-heading text-xl">
        <h2 ref="heading" tabindex="-1" class="outline-none">Photos</h2>
      </CardTitle>
      <CardDescription id="plant-photos-hint">
        {{ countText }}The first photo is the cover. Drag photos, or use the arrow buttons, to
        change the order.
      </CardDescription>
      <CardAction>
        <input
          ref="picker"
          type="file"
          multiple
          :accept="PHOTO_PICKER_ACCEPT"
          class="sr-only"
          tabindex="-1"
          aria-hidden="true"
          data-testid="photo-picker"
          @change="choose"
        />
        <Button
          variant="outline"
          class="bg-card"
          :disabled="room === 0"
          :aria-describedby="fullMessage ? 'plant-photos-full' : undefined"
          @click="picker?.click()"
        >
          <ImagePlus aria-hidden="true" />
          Add photos
        </Button>
      </CardAction>
    </CardHeader>

    <CardContent class="space-y-4">
      <p v-if="fullMessage" id="plant-photos-full" class="text-sm text-muted-foreground">
        {{ fullMessage }}
      </p>

      <ul v-if="uploads.length > 0" class="space-y-2" aria-label="Uploads">
        <li
          v-for="upload in uploads"
          :key="upload.id"
          class="rounded-lg border px-3 py-2 text-sm"
          :data-upload-stage="upload.stage"
        >
          <template v-if="upload.stage === 'failed'">
            <div class="flex flex-wrap items-center gap-2">
              <CircleAlert class="size-4 shrink-0 text-destructive" aria-hidden="true" />
              <p class="min-w-0 flex-1 text-destructive">{{ upload.message }}</p>
              <Button v-if="upload.retryable" size="sm" variant="outline" @click="retry(upload.id)">
                <RotateCw aria-hidden="true" />
                Try again
              </Button>
              <Button size="icon-sm" variant="ghost" @click="dismiss(upload.id)">
                <X aria-hidden="true" />
                <span class="sr-only">Dismiss the message about “{{ upload.name }}”</span>
              </Button>
            </div>
          </template>
          <template v-else>
            <div class="flex items-center gap-2">
              <LoaderCircle
                class="size-4 shrink-0 animate-spin text-muted-foreground motion-reduce:animate-none"
                aria-hidden="true"
              />
              <span class="min-w-0 flex-1 truncate font-medium text-ink">{{ upload.name }}</span>
              <span class="shrink-0 text-muted-foreground">
                <template v-if="stepOf(upload)">
                  Step {{ stepOf(upload)!.number }} of {{ UPLOAD_STEPS.length }}:
                  {{ stepOf(upload)!.label }}…
                </template>
                <template v-else>Waiting…</template>
              </span>
            </div>
            <div class="mt-2 h-1 overflow-hidden rounded-full bg-muted" aria-hidden="true">
              <div
                class="h-full bg-primary transition-[width] motion-reduce:transition-none"
                :style="{
                  width: `${((stepOf(upload)?.number ?? 0) / UPLOAD_STEPS.length) * 100}%`,
                }"
              />
            </div>
          </template>
        </li>
      </ul>

      <p v-if="problem" role="alert" class="flex items-center gap-1.5 text-sm text-destructive">
        <CircleAlert class="size-4 shrink-0" aria-hidden="true" />
        {{ problem }}
      </p>

      <p v-if="status === 'loading'" role="status" class="text-sm text-muted-foreground">
        Loading photos…
      </p>
      <div
        v-else-if="status === 'failed'"
        role="alert"
        class="flex flex-wrap items-center gap-3 text-sm text-destructive"
      >
        <CircleAlert class="size-4 shrink-0" aria-hidden="true" />
        We couldn’t load the photos.
        <Button variant="outline" size="sm" class="bg-card" @click="load">Try again</Button>
      </div>
      <div
        v-else-if="photos.length === 0 && uploads.length === 0"
        class="flex flex-col items-center gap-2 rounded-lg border border-dashed px-6 py-10 text-center text-sm text-muted-foreground"
      >
        <Images class="size-6 text-forest-700" aria-hidden="true" />
        No photos yet. Add up to {{ photoLimit }}: JPEG, PNG, WebP or HEIC.
      </div>

      <VueDraggable
        v-show="photos.length > 0"
        ref="grid"
        v-model="ordered"
        tag="ul"
        handle=".photo-drag-handle"
        :animation="150"
        class="grid grid-cols-2 gap-3 sm:grid-cols-3"
        aria-label="Photos, in order"
        aria-describedby="plant-photos-hint"
      >
        <li v-for="(photo, index) in ordered" :key="photo.id">
          <PlantPhotoTile
            :photo="photo"
            :index="index"
            :total="ordered.length"
            :plant-name="plantName"
            @open="viewing = { photo, index }"
            @move="(direction) => move(photo, direction)"
            @remove="askToRemove(photo, index)"
          />
        </li>
      </VueDraggable>

      <p class="sr-only" aria-live="polite">{{ uploadNews }}</p>
      <p class="sr-only" aria-live="polite">{{ news }}</p>
    </CardContent>
  </Card>

  <Dialog v-model:open="viewerOpen">
    <DialogContent class="sm:max-w-4xl">
      <DialogTitle class="pr-8">{{ viewingAlt }}</DialogTitle>
      <DialogDescription class="sr-only">Press Escape to close.</DialogDescription>
      <PlantPhotoImage
        v-if="viewing"
        :src="viewing.photo.url"
        :alt="viewingAlt"
        class="max-h-[75vh] w-full rounded-md object-contain"
      />
    </DialogContent>
  </Dialog>

  <AlertDialog v-model:open="confirmOpen">
    <AlertDialogContent>
      <AlertDialogHeader>
        <AlertDialogTitle>Remove photo {{ (toRemove?.index ?? 0) + 1 }}?</AlertDialogTitle>
        <AlertDialogDescription>
          It’s deleted from {{ plantName }}. This can’t be undone.
        </AlertDialogDescription>
      </AlertDialogHeader>
      <PlantPhotoImage
        v-if="toRemove"
        :src="toRemove.photo.url"
        :alt="photoAltText(plantName, toRemove.index, photos.length)"
        class="mx-auto max-h-48 rounded-md object-contain"
      />
      <p
        v-if="removeProblem"
        role="alert"
        class="flex items-center gap-1.5 text-sm text-destructive"
      >
        <CircleAlert class="size-4 shrink-0" aria-hidden="true" />
        {{ removeProblem }}
      </p>
      <AlertDialogFooter>
        <AlertDialogCancel>Keep photo</AlertDialogCancel>
        <Button
          class="bg-attention text-white hover:bg-attention/90"
          :aria-disabled="removing"
          @click="remove"
        >
          <LoaderCircle
            v-if="removing"
            class="animate-spin motion-reduce:animate-none"
            aria-hidden="true"
          />
          {{ removing ? 'Removing…' : 'Remove photo' }}
        </Button>
      </AlertDialogFooter>
    </AlertDialogContent>
  </AlertDialog>
</template>
