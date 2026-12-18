<script setup lang="ts">
import { nextTick, ref, useTemplateRef } from 'vue'
import { useForm } from 'vee-validate'
import { CircleAlert, LoaderCircle } from '@lucide/vue'
import { CARE_NOTE_MAX_LENGTH, CARE_TYPES, type CareLogSaveResponse } from '@leaf-node/shared'
import FormField from '@/components/common/FormField.vue'
import PlainDatePicker from '@/components/common/PlainDatePicker.vue'
import { Button } from '@/components/ui/button'
import { FieldGroup } from '@/components/ui/field'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { Textarea } from '@/components/ui/textarea'
import { useServerErrors } from '@/composables/useServerErrors'
import {
  careLogFormSchema,
  type CareLogFormOutput,
  type CareLogFormValues,
} from '@/lib/careLogForm'
import { toTypedSchema } from '@/lib/forms'
import { CARE_TYPE_LABELS } from '@/lib/labels'

/**
 * The add and edit care-log entry form. It checks each field before saving, with the same messages
 * as the server, and shows the server's own errors after saving, such as Other needing a note.
 */
const props = defineProps<{
  initialValues: CareLogFormValues
  submitLabel: string
  /** Saves the checked entry. The form shows the answer's errors, if any. */
  save: (entry: CareLogFormOutput) => Promise<CareLogSaveResponse>
}>()

const emit = defineEmits<{
  saved: []
  cancel: []
}>()

const { handleSubmit, isSubmitting, values } = useForm({
  validationSchema: toTypedSchema<CareLogFormValues, CareLogFormOutput>(careLogFormSchema),
  initialValues: props.initialValues,
})
const serverErrors = useServerErrors<keyof CareLogFormValues>(values)

const formMessage = ref<string | null>(null)
const formElement = useTemplateRef<HTMLFormElement>('form')

async function focusFirstError() {
  await nextTick()
  formElement.value?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus()
}

const FIX_FIELDS = 'Please fix the highlighted fields, then save again.'

const submit = handleSubmit(
  async (entry) => {
    formMessage.value = null
    try {
      const answer = await props.save(entry)
      if (answer.status === 'saved') {
        emit('saved')
      } else if (answer.status === 'invalid') {
        const { fieldErrors, formErrors } = answer.errors
        serverErrors.value = {
          type: fieldErrors.type?.[0],
          occurredOn: fieldErrors.occurredOn?.[0],
          note: fieldErrors.note?.[0],
        }
        formMessage.value = formErrors[0] ?? FIX_FIELDS
        await focusFirstError()
      } else {
        formMessage.value = 'This entry has been removed, so it can’t be saved.'
      }
    } catch (error) {
      console.error(error)
      formMessage.value = 'We couldn’t save the entry. Please try again.'
    }
  },
  async () => {
    formMessage.value = FIX_FIELDS
    await focusFirstError()
  },
)

function onSubmit(event: Event) {
  if (isSubmitting.value) {
    event.preventDefault()
    return
  }
  void submit(event)
}
</script>

<template>
  <form ref="form" class="space-y-6" novalidate @submit="onSubmit">
    <FieldGroup>
      <FormField
        v-slot="{ id, componentField, invalid, describedby }"
        name="type"
        id="care-log-type"
        label="Type of care"
        :server-error="serverErrors.type"
      >
        <NativeSelect
          :id="id"
          v-bind="componentField"
          class="w-full bg-card"
          :aria-invalid="invalid || undefined"
          :aria-describedby="describedby"
        >
          <NativeSelectOption value="" disabled>Choose a type</NativeSelectOption>
          <NativeSelectOption v-for="type in CARE_TYPES" :key="type" :value="type">{{
            CARE_TYPE_LABELS[type]
          }}</NativeSelectOption>
        </NativeSelect>
      </FormField>

      <FormField
        v-slot="{ id, componentField, invalid, describedby }"
        name="occurredOn"
        id="care-log-date"
        label="Date"
        :server-error="serverErrors.occurredOn"
      >
        <PlainDatePicker
          :id="id"
          v-bind="componentField"
          name="date"
          :invalid="invalid"
          :describedby="describedby"
        />
      </FormField>

      <FormField
        v-slot="{ id, componentField, invalid, describedby }"
        name="note"
        id="care-log-note"
        label="Note"
        description="Optional, except for Other."
        :max-length="CARE_NOTE_MAX_LENGTH"
        :server-error="serverErrors.note"
      >
        <Textarea
          :id="id"
          v-bind="componentField"
          rows="3"
          class="bg-card"
          :aria-invalid="invalid || undefined"
          :aria-describedby="describedby"
        />
      </FormField>
    </FieldGroup>

    <p v-if="formMessage" role="alert" class="flex items-center gap-1.5 text-sm text-destructive">
      <CircleAlert class="size-4 shrink-0" aria-hidden="true" />
      {{ formMessage }}
    </p>

    <div class="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
      <Button type="button" variant="outline" class="bg-card" @click="emit('cancel')">
        Cancel
      </Button>
      <Button type="submit" :aria-disabled="isSubmitting">
        <LoaderCircle
          v-if="isSubmitting"
          class="animate-spin motion-reduce:animate-none"
          aria-hidden="true"
        />
        {{ isSubmitting ? 'Saving…' : submitLabel }}
      </Button>
    </div>
  </form>
</template>
