<script setup lang="ts">
import { computed, ref } from 'vue'
import { Check } from '@lucide/vue'
import type { SpeciesSummary } from '@leaf-node/shared'
import {
  Combobox,
  ComboboxAnchor,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxItemIndicator,
  ComboboxList,
} from '@/components/ui/combobox'
import { useSpeciesSearch } from '@/composables/useSpeciesSearch'

/**
 * Chooses a species from the shared list by searching as the collector types, by common or
 * botanical name, typos included. It's a combobox: arrow keys move through the matches, Enter
 * chooses one and Escape closes the list. How many matches there are is announced as they arrive.
 */
const props = defineProps<{
  /** The text input's id, for its label. */
  id: string
  invalid?: boolean
  /** Ids of the elements that describe the field, such as its hint and error. */
  describedby?: string
}>()

const species = defineModel<SpeciesSummary | null>({ required: true })

/** What's in the text input: typed text, or the chosen species' name once one is chosen. */
const inputText = ref('')

function speciesLabel(value: SpeciesSummary | null | undefined): string {
  return value ? `${value.commonName} (${value.botanicalName})` : ''
}

// The input shows the chosen species' name, which isn't worth searching for.
const searchText = computed(() =>
  inputText.value === speciesLabel(species.value) ? '' : inputText.value,
)
const { results, status } = useSpeciesSearch(searchText)

const statusMessage = computed(() => {
  switch (status.value) {
    case 'searching':
      return 'Searching…'
    case 'failed':
      return 'We couldn’t search the species list. Please try again.'
    case 'done':
      return results.value.length === 0
        ? 'No species match. Check the spelling, or try the botanical name.'
        : `${results.value.length} ${results.value.length === 1 ? 'species matches' : 'species match'}. Use the arrow keys to choose.`
    default:
      return ''
  }
})
</script>

<template>
  <div>
    <Combobox v-model="species" by="id" ignore-filter>
      <ComboboxAnchor class="block w-full *:data-[slot=input-group]:w-full">
        <ComboboxInput
          :id="props.id"
          v-model="inputText"
          class="h-full bg-transparent pr-2.5 text-base md:text-sm"
          :display-value="speciesLabel"
          placeholder="Search by common or botanical name"
          autocomplete="off"
          :aria-invalid="props.invalid || undefined"
          :aria-describedby="props.describedby"
        />
      </ComboboxAnchor>

      <ComboboxList class="max-h-80 overflow-y-auto p-1" align="start">
        <ComboboxEmpty class="px-2 py-3 text-sm text-muted-foreground">
          {{ statusMessage || 'Type a name to search the species list.' }}
        </ComboboxEmpty>
        <ComboboxItem v-for="option in results" :key="option.id" :value="option">
          <span class="flex min-w-0 flex-col">
            <span class="truncate text-ink">{{ option.commonName }}</span>
            <span class="truncate text-xs text-muted-foreground italic">{{
              option.botanicalName
            }}</span>
          </span>
          <ComboboxItemIndicator class="absolute right-2">
            <Check class="size-4" aria-hidden="true" />
          </ComboboxItemIndicator>
        </ComboboxItem>
      </ComboboxList>
    </Combobox>
    <p class="sr-only" aria-live="polite">{{ statusMessage }}</p>
  </div>
</template>
