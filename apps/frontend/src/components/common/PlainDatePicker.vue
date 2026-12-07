<script setup lang="ts">
import { computed, ref } from 'vue'
import { CalendarDays, X } from '@lucide/vue'
import { parseDate, type DateValue } from '@internationalized/date'
import { isPlainDate } from '@leaf-node/shared'
import { Button } from '@/components/ui/button'
import { Calendar } from '@/components/ui/calendar'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { formatPlainDate } from '@/lib/format'

/**
 * Picks a plain calendar date (`YYYY-MM-DD`, or "" for none) from a calendar in a popover. The
 * date has no time of day or time zone. The calendar works by keyboard: arrow keys move between
 * days, Page Up/Down between months, Enter picks.
 */
const props = defineProps<{
  /** The button's id, for its label. */
  id: string
  /** What the date is, for the Clear button's accessible name, such as "acquisition date". */
  name: string
  invalid?: boolean
  describedby?: string
}>()

const date = defineModel<string>({ default: '' })

const open = ref(false)

const calendarValue = computed({
  get: (): DateValue | undefined => (isPlainDate(date.value) ? parseDate(date.value) : undefined),
  set: (value: DateValue | undefined) => {
    date.value = value ? value.toString() : ''
    open.value = false
  },
})
</script>

<template>
  <div class="flex items-center gap-2">
    <Popover v-model:open="open">
      <PopoverTrigger as-child>
        <Button
          :id="props.id"
          type="button"
          variant="outline"
          class="flex-1 justify-start bg-card font-normal"
          :class="{ 'text-muted-foreground': !date }"
          :aria-labelledby="`${props.id}-label ${props.id}-value`"
          :aria-invalid="props.invalid || undefined"
          :aria-describedby="props.describedby"
        >
          <CalendarDays aria-hidden="true" />
          <span :id="`${props.id}-value`">{{ date ? formatPlainDate(date) : 'Pick a date' }}</span>
        </Button>
      </PopoverTrigger>
      <PopoverContent class="w-auto p-0" align="start">
        <Calendar v-model="calendarValue" layout="month-and-year" initial-focus />
      </PopoverContent>
    </Popover>
    <Button v-if="date" type="button" variant="ghost" size="sm" @click="date = ''">
      <X aria-hidden="true" />
      Clear <span class="sr-only">{{ props.name }}</span>
    </Button>
  </div>
</template>
