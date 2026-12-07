<script setup lang="ts">
import { computed, toRef } from 'vue'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { useCultivars } from '@/composables/useCultivars'

/**
 * Chooses a cultivar of the chosen species, or none. The list follows the species: it loads that
 * species' cultivars whenever the species changes, and is disabled until there is one to choose.
 */
const props = defineProps<{
  id: string
  /** The chosen species, whose cultivars are listed; null before one is chosen. */
  speciesId: string | null
  invalid?: boolean
  describedby?: string
}>()

const cultivarId = defineModel<string | null>({ default: null })

const { cultivars, status } = useCultivars(toRef(props, 'speciesId'))

// The select holds "" for "no cultivar"; the form holds null.
const selected = computed({
  get: () => cultivarId.value ?? '',
  set: (value: unknown) => {
    cultivarId.value = typeof value === 'string' && value !== '' ? value : null
  },
})

const statusMessage = computed(() => {
  switch (status.value) {
    case 'no-species':
      return 'Choose a species first.'
    case 'loading':
      return 'Loading cultivars…'
    case 'failed':
      return 'We couldn’t load the cultivars. Choose the species again to retry.'
    default:
      return cultivars.value.length === 0 ? 'No cultivars are listed for this species.' : ''
  }
})
</script>

<template>
  <div class="space-y-2">
    <NativeSelect
      :id="props.id"
      v-model="selected"
      class="w-full bg-card"
      :disabled="cultivars.length === 0"
      :aria-invalid="props.invalid || undefined"
      :aria-describedby="[`${props.id}-status`, props.describedby].filter(Boolean).join(' ')"
    >
      <NativeSelectOption value="">No cultivar</NativeSelectOption>
      <NativeSelectOption v-for="cultivar in cultivars" :key="cultivar.id" :value="cultivar.id">
        {{ cultivar.name }}
      </NativeSelectOption>
    </NativeSelect>
    <p
      :id="`${props.id}-status`"
      class="text-sm text-muted-foreground"
      :class="{ 'sr-only': !statusMessage }"
      aria-live="polite"
    >
      {{ statusMessage }}
    </p>
  </div>
</template>
