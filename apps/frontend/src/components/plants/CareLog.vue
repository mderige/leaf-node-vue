<script setup lang="ts">
import { computed, nextTick, ref, useTemplateRef } from 'vue'
import { CircleAlert, LoaderCircle, Lock, Pencil, Plus, Trash2 } from '@lucide/vue'
import {
  plantDisplayName,
  type CareLogEntry,
  type CareLogEntryValues,
  type Plant,
} from '@leaf-node/shared'
import CareLogEntryForm from '@/components/plants/CareLogEntryForm.vue'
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
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { useCareLog } from '@/composables/useCareLog'
import { blankCareLogForm, careLogFormValues } from '@/lib/careLogForm'
import { formatPlainDate } from '@/lib/format'
import { CARE_TYPE_LABELS } from '@/lib/labels'

/**
 * A plant's care log, for its owner: the entries newest first, and adding, editing and removing
 * them. Each entry is a type of care, the day it happened and an optional note.
 */
const props = defineProps<{ plant: Plant }>()

const plantId = computed(() => props.plant.id)
const plantName = computed(() => plantDisplayName(props.plant))
const { entries, status, reload, add, save, remove: removeEntry } = useCareLog(plantId)

/** An entry as buttons and dialogs name it, such as "Watering on March 14, 2025". */
function describe(entry: CareLogEntry): string {
  return `${CARE_TYPE_LABELS[entry.type]} on ${formatPlainDate(entry.occurredOn)}`
}

/** What screen readers hear once a change is saved. */
const news = ref('')
const heading = useTemplateRef<HTMLElement>('heading')

// ---- Adding and editing -----------------------------------------------------------------------

const formOpen = ref(false)
/** The entry being edited, or null while adding one. */
const editing = ref<CareLogEntry | null>(null)

function openForm(entry: CareLogEntry | null) {
  editing.value = entry
  formOpen.value = true
}

function saveEntry(values: CareLogEntryValues) {
  return editing.value ? save(editing.value.id, values) : add(values)
}

/** Closing the dialog puts focus back on the button that opened it. */
function onSaved() {
  formOpen.value = false
  news.value = editing.value ? 'Entry saved.' : 'Entry added.'
}

// ---- Removing ---------------------------------------------------------------------------------

const toRemove = ref<CareLogEntry | null>(null)
const removing = ref(false)
const removeProblem = ref<string | null>(null)

const confirmOpen = computed({
  get: () => toRemove.value !== null,
  set: (open: boolean) => {
    if (!open && !removing.value) toRemove.value = null
  },
})

function askToRemove(entry: CareLogEntry) {
  removeProblem.value = null
  toRemove.value = entry
}

async function remove() {
  const target = toRemove.value
  if (!target || removing.value) return
  removing.value = true
  removeProblem.value = null
  try {
    // Removed now, or already gone: either way it's no longer in the log.
    await removeEntry(target.id)
    toRemove.value = null
    news.value = `${describe(target)} removed.`
    // The entry's buttons are gone, so focus moves to the log's heading.
    await nextTick()
    heading.value?.focus()
  } catch (error) {
    console.error(error)
    removeProblem.value = 'We couldn’t remove the entry. Please try again.'
  } finally {
    removing.value = false
  }
}
</script>

<template>
  <Card>
    <CardHeader>
      <CardTitle class="font-heading text-xl">
        <h2 ref="heading" tabindex="-1" class="outline-none">Care log</h2>
      </CardTitle>
      <CardDescription>Watering, feeding, repotting and other care, newest first.</CardDescription>
      <CardAction>
        <Button
          variant="outline"
          class="bg-card"
          :disabled="status === 'loading'"
          @click="openForm(null)"
        >
          <Plus aria-hidden="true" />
          Add entry
        </Button>
      </CardAction>
    </CardHeader>

    <CardContent class="space-y-4">
      <p v-if="status === 'loading'" role="status" class="text-sm text-muted-foreground">
        Loading the care log…
      </p>

      <div
        v-else-if="status === 'failed'"
        role="alert"
        class="flex flex-wrap items-center gap-3 text-sm text-destructive"
      >
        <CircleAlert class="size-4 shrink-0" aria-hidden="true" />
        We couldn’t load the care log.
        <Button variant="outline" size="sm" class="bg-card" @click="reload">Try again</Button>
      </div>

      <p v-else-if="entries.length === 0" class="text-sm text-muted-foreground">
        Nothing logged yet.
      </p>

      <ul v-else class="divide-y">
        <li
          v-for="entry in entries"
          :key="entry.id"
          class="flex items-start gap-4 py-3 first:pt-0 last:pb-0"
          :data-entry-id="entry.id"
        >
          <div class="min-w-0 flex-1 text-sm">
            <p>
              <span class="font-medium text-ink">{{ CARE_TYPE_LABELS[entry.type] }}</span>
              <span class="text-muted-foreground">
                ·
                <time :datetime="entry.occurredOn">{{ formatPlainDate(entry.occurredOn) }}</time>
              </span>
            </p>
            <p v-if="entry.note" class="mt-1 break-words whitespace-pre-line text-ink">
              {{ entry.note }}
            </p>
          </div>
          <div class="flex shrink-0 gap-1">
            <Button variant="ghost" size="icon-sm" @click="openForm(entry)">
              <Pencil aria-hidden="true" />
              <span class="sr-only">Edit {{ describe(entry) }}</span>
            </Button>
            <Button variant="ghost" size="icon-sm" @click="askToRemove(entry)">
              <Trash2 aria-hidden="true" />
              <span class="sr-only">Remove {{ describe(entry) }}</span>
            </Button>
          </div>
        </li>
      </ul>

      <p class="flex items-center gap-1.5 text-xs text-muted-foreground">
        <Lock class="size-3.5" aria-hidden="true" />
        The care log is visible only to you.
      </p>
      <p class="sr-only" aria-live="polite">{{ news }}</p>
    </CardContent>
  </Card>

  <Dialog v-model:open="formOpen">
    <DialogContent class="sm:max-w-lg">
      <DialogHeader>
        <DialogTitle class="font-heading text-xl">
          {{ editing ? 'Edit entry' : 'Add a care-log entry' }}
        </DialogTitle>
        <DialogDescription>For {{ plantName }}.</DialogDescription>
      </DialogHeader>
      <CareLogEntryForm
        :initial-values="editing ? careLogFormValues(editing) : blankCareLogForm()"
        :submit-label="editing ? 'Save entry' : 'Add entry'"
        :save="saveEntry"
        @saved="onSaved"
        @cancel="formOpen = false"
      />
    </DialogContent>
  </Dialog>

  <AlertDialog v-model:open="confirmOpen">
    <AlertDialogContent>
      <AlertDialogHeader>
        <AlertDialogTitle>Remove this entry?</AlertDialogTitle>
        <AlertDialogDescription>
          {{ toRemove ? describe(toRemove) : '' }} is deleted from {{ plantName }}’s care log. This
          can’t be undone.
        </AlertDialogDescription>
      </AlertDialogHeader>
      <p
        v-if="removeProblem"
        role="alert"
        class="flex items-center gap-1.5 text-sm text-destructive"
      >
        <CircleAlert class="size-4 shrink-0" aria-hidden="true" />
        {{ removeProblem }}
      </p>
      <AlertDialogFooter>
        <AlertDialogCancel>Keep entry</AlertDialogCancel>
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
          {{ removing ? 'Removing…' : 'Remove entry' }}
        </Button>
      </AlertDialogFooter>
    </AlertDialogContent>
  </AlertDialog>
</template>
