<script setup lang="ts">
import { Field as VeeField } from 'vee-validate'
import { Field, FieldDescription, FieldError, FieldLabel } from '@/components/ui/field'

/**
 * One field of a VeeValidate form, laid out with shadcn-vue's Field components: label, the
 * control (from the slot), an optional hint and character count, and the field's error, which is
 * announced as it appears. The slot gets what the control needs to be labelled and described.
 */
const props = defineProps<{
  /** The form value this field edits. */
  name: string
  /** The control's id, which the label points at. */
  id: string
  label: string
  description?: string
  /** Shows a count of the characters that will be saved: the text without outer spaces. */
  maxLength?: number
  /**
   * The API's error for this field after a save, shown while the form's own checks find nothing
   * wrong. VeeValidate drops errors set from outside whenever it checks the form again, so a rule
   * only the API knows passes its error this way instead.
   */
  serverError?: string
}>()

const describedby = [
  props.description ? `${props.id}-hint` : null,
  props.maxLength ? `${props.id}-count` : null,
  `${props.id}-error`,
]
  .filter(Boolean)
  .join(' ')

function characterCount(value: unknown): number {
  return typeof value === 'string' ? value.trim().length : 0
}

/** The form's own errors for the field, or else the API's. */
function shown(errors: string[]): string[] {
  if (errors.length > 0) return errors
  return props.serverError ? [props.serverError] : []
}
</script>

<template>
  <VeeField v-slot="{ componentField, errors, value, handleChange }" :name="name">
    <Field :data-invalid="shown(errors).length > 0 || undefined">
      <div class="flex items-baseline justify-between gap-4">
        <FieldLabel :id="`${id}-label`" :for="id">{{ label }}</FieldLabel>
        <span
          v-if="maxLength"
          :id="`${id}-count`"
          class="text-xs text-muted-foreground tabular-nums"
          :class="{ 'text-destructive': characterCount(value) > maxLength }"
        >
          {{ characterCount(value) }}/{{ maxLength }}
        </span>
      </div>
      <slot
        :id="id"
        :component-field="componentField"
        :value="value"
        :handle-change="handleChange"
        :invalid="shown(errors).length > 0"
        :describedby="describedby"
      />
      <FieldDescription v-if="description" :id="`${id}-hint`">{{ description }}</FieldDescription>
      <FieldError :id="`${id}-error`" :errors="shown(errors)" />
    </Field>
  </VeeField>
</template>
