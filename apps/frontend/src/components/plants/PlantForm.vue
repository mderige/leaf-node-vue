<script setup lang="ts">
import { nextTick, ref, useTemplateRef } from 'vue'
import type { RouteLocationRaw } from 'vue-router'
import { useForm } from 'vee-validate'
import { CircleAlert, LoaderCircle } from '@lucide/vue'
import {
  ACQUISITION_SOURCE_MAX_LENGTH,
  GROWTH_STAGES,
  NICKNAME_MAX_LENGTH,
  NOTES_MAX_LENGTH,
  VARIEGATION_LEVELS,
  VARIEGATION_NOTE_MAX_LENGTH,
  type Plant,
  type PlantSaveResponse,
  type SpeciesSummary,
} from '@leaf-node/shared'
import FormField from '@/components/common/FormField.vue'
import PlainDatePicker from '@/components/common/PlainDatePicker.vue'
import CultivarPicker from '@/components/plants/CultivarPicker.vue'
import SpeciesPicker from '@/components/plants/SpeciesPicker.vue'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { FieldGroup } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { NativeSelect, NativeSelectOption } from '@/components/ui/native-select'
import { Textarea } from '@/components/ui/textarea'
import { useServerErrors } from '@/composables/useServerErrors'
import { toTypedSchema } from '@/lib/forms'
import { GROWTH_STAGE_LABELS, VARIEGATION_LABELS } from '@/lib/labels'
import {
  blankPlantForm,
  PLANT_FORM_FIELD_FOR,
  plantFormSchema,
  type PlantField,
  type PlantFormOutput,
  type PlantFormValues,
} from '@/lib/plantForm'

/**
 * The add and edit plant form. It checks every field against the API's limits as the collector
 * types, with the same messages as the server, and shows the server's own errors after saving,
 * such as a cultivar that doesn't belong to the species.
 */
const props = defineProps<{
  /** The values the form starts with. A new plant starts blank. */
  initialValues?: PlantFormValues
  /** The species already chosen, shown in the species picker. */
  initialSpecies?: SpeciesSummary | null
  submitLabel: string
  /** Where Cancel goes. */
  cancelTo: RouteLocationRaw
  /** Saves the checked values. The form shows the answer's errors, if any. */
  save: (values: PlantFormOutput) => Promise<PlantSaveResponse>
}>()

const emit = defineEmits<{
  /** The plant was saved; the answer's plant is as saved. */
  saved: [plant: Plant]
}>()

const { handleSubmit, setFieldValue, isSubmitting, values } = useForm({
  validationSchema: toTypedSchema<PlantFormValues, PlantFormOutput>(plantFormSchema),
  initialValues: props.initialValues ?? blankPlantForm(),
})

const serverErrors = useServerErrors<keyof PlantFormValues>(values)

/** The species picked in the picker, which shows its name; the form keeps only its id. */
const chosenSpecies = ref<SpeciesSummary | null>(props.initialSpecies ?? null)

function chooseSpecies(species: SpeciesSummary | null, setSpeciesId: (id: string | null) => void) {
  const changed = species?.id !== chosenSpecies.value?.id
  chosenSpecies.value = species
  setSpeciesId(species?.id ?? null)
  // A cultivar belongs to one species, so a new species starts without one.
  if (changed) setFieldValue('cultivarId', null)
}

const formMessage = ref<string | null>(null)
const formElement = useTemplateRef<HTMLFormElement>('form')

async function focusFirstError() {
  await nextTick()
  formElement.value?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus()
}

/** The server's field errors, on the form fields that show them. */
function onFormFields(
  fieldErrors: Record<string, string[] | undefined>,
): Partial<Record<keyof PlantFormValues, string>> {
  return Object.fromEntries(
    Object.entries(fieldErrors)
      .filter(([field]) => field in PLANT_FORM_FIELD_FOR)
      .map(([field, messages]) => [PLANT_FORM_FIELD_FOR[field as PlantField], messages?.[0]]),
  )
}

const FIX_FIELDS = 'Please fix the highlighted fields, then save again.'

const submit = handleSubmit(
  async (values) => {
    formMessage.value = null
    try {
      const answer = await props.save(values)
      if (answer.status === 'saved') {
        emit('saved', answer.plant)
      } else if (answer.status === 'invalid') {
        serverErrors.value = onFormFields(answer.errors.fieldErrors)
        formMessage.value = answer.errors.formErrors[0] ?? FIX_FIELDS
        await focusFirstError()
      } else {
        formMessage.value = 'This plant is no longer in your collection.'
      }
    } catch (error) {
      console.error(error)
      formMessage.value =
        'We couldn’t save the plant. Your changes are still here, so you can try again.'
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
  <form ref="form" class="max-w-3xl space-y-6" novalidate @submit="onSubmit">
    <Card>
      <CardHeader>
        <CardTitle class="font-heading text-xl">Identity</CardTitle>
        <CardDescription>Only the species is required.</CardDescription>
      </CardHeader>
      <CardContent>
        <FieldGroup>
          <FormField
            v-slot="{ id, invalid, describedby, handleChange }"
            name="speciesId"
            :server-error="serverErrors.speciesId"
            id="plant-species"
            label="Species"
            description="Search by common or botanical name."
          >
            <SpeciesPicker
              :id="id"
              :model-value="chosenSpecies"
              :invalid="invalid"
              :describedby="describedby"
              @update:model-value="(species) => chooseSpecies(species, handleChange)"
            />
          </FormField>

          <FormField
            v-slot="{ id, componentField, invalid, describedby }"
            name="cultivarId"
            :server-error="serverErrors.cultivarId"
            id="plant-cultivar"
            label="Cultivar"
          >
            <CultivarPicker
              :id="id"
              v-bind="componentField"
              :species-id="chosenSpecies?.id ?? null"
              :invalid="invalid"
              :describedby="describedby"
            />
          </FormField>

          <FormField
            v-slot="{ id, componentField, invalid, describedby }"
            name="nickname"
            :server-error="serverErrors.nickname"
            id="plant-nickname"
            label="Nickname"
            description="Optional. Shown instead of the species name."
            :max-length="NICKNAME_MAX_LENGTH"
          >
            <Input
              :id="id"
              v-bind="componentField"
              class="bg-card"
              :aria-invalid="invalid || undefined"
              :aria-describedby="describedby"
            />
          </FormField>
        </FieldGroup>
      </CardContent>
    </Card>

    <Card>
      <CardHeader>
        <CardTitle class="font-heading text-xl">Traits</CardTitle>
        <CardDescription>What makes this plant distinctive.</CardDescription>
      </CardHeader>
      <CardContent>
        <FieldGroup class="grid gap-6 sm:grid-cols-2">
          <FormField
            v-slot="{ id, componentField, invalid, describedby }"
            name="growthStage"
            :server-error="serverErrors.growthStage"
            id="plant-growth-stage"
            label="Growth stage"
          >
            <NativeSelect
              :id="id"
              v-bind="componentField"
              class="w-full bg-card"
              :aria-invalid="invalid || undefined"
              :aria-describedby="describedby"
            >
              <NativeSelectOption value="">Not recorded</NativeSelectOption>
              <NativeSelectOption v-for="stage in GROWTH_STAGES" :key="stage" :value="stage">{{
                GROWTH_STAGE_LABELS[stage]
              }}</NativeSelectOption>
            </NativeSelect>
          </FormField>

          <FormField
            v-slot="{ id, componentField, invalid, describedby }"
            name="nodeCount"
            :server-error="serverErrors.nodeCount"
            id="plant-node-count"
            label="Node count"
            description="A whole number, 0–999."
          >
            <Input
              :id="id"
              v-bind="componentField"
              class="bg-card"
              inputmode="numeric"
              :aria-invalid="invalid || undefined"
              :aria-describedby="describedby"
            />
          </FormField>

          <FormField
            v-slot="{ id, componentField, invalid, describedby }"
            name="variegation"
            :server-error="serverErrors.variegation"
            id="plant-variegation"
            label="Variegation"
          >
            <NativeSelect
              :id="id"
              v-bind="componentField"
              class="w-full bg-card"
              :aria-invalid="invalid || undefined"
              :aria-describedby="describedby"
            >
              <NativeSelectOption value="">Not recorded</NativeSelectOption>
              <NativeSelectOption v-for="level in VARIEGATION_LEVELS" :key="level" :value="level">{{
                VARIEGATION_LABELS[level]
              }}</NativeSelectOption>
            </NativeSelect>
          </FormField>

          <FormField
            v-slot="{ id, componentField, invalid, describedby }"
            name="variegationNote"
            :server-error="serverErrors.variegationNote"
            id="plant-variegation-note"
            label="Variegation note"
            :max-length="VARIEGATION_NOTE_MAX_LENGTH"
          >
            <Input
              :id="id"
              v-bind="componentField"
              class="bg-card"
              :aria-invalid="invalid || undefined"
              :aria-describedby="describedby"
            />
          </FormField>
        </FieldGroup>
      </CardContent>
    </Card>

    <Card>
      <CardHeader>
        <CardTitle class="font-heading text-xl">Acquisition</CardTitle>
        <CardDescription
          >Where and when it came from. Prices are visible only to you.</CardDescription
        >
      </CardHeader>
      <CardContent>
        <FieldGroup class="grid gap-6 sm:grid-cols-2">
          <FormField
            v-slot="{ id, componentField, invalid, describedby }"
            name="acquiredOn"
            :server-error="serverErrors.acquiredOn"
            id="plant-acquired-on"
            label="Acquired on"
          >
            <PlainDatePicker
              :id="id"
              v-bind="componentField"
              name="acquisition date"
              :invalid="invalid"
              :describedby="describedby"
            />
          </FormField>

          <FormField
            v-slot="{ id, componentField, invalid, describedby }"
            name="acquisitionSource"
            :server-error="serverErrors.acquisitionSource"
            id="plant-source"
            label="Source"
            description="A shop, a nursery or another collector."
            :max-length="ACQUISITION_SOURCE_MAX_LENGTH"
          >
            <Input
              :id="id"
              v-bind="componentField"
              class="bg-card"
              :aria-invalid="invalid || undefined"
              :aria-describedby="describedby"
            />
          </FormField>

          <FormField
            v-slot="{ id, componentField, invalid, describedby }"
            name="pricePaid"
            :server-error="serverErrors.pricePaid"
            id="plant-price-paid"
            label="Price paid (US$)"
            description="Up to $100,000."
          >
            <Input
              :id="id"
              v-bind="componentField"
              class="bg-card"
              inputmode="decimal"
              placeholder="0.00"
              :aria-invalid="invalid || undefined"
              :aria-describedby="describedby"
            />
          </FormField>

          <FormField
            v-slot="{ id, componentField, invalid, describedby }"
            name="estimatedValue"
            :server-error="serverErrors.estimatedValue"
            id="plant-estimated-value"
            label="Estimated value (US$)"
            description="What you think it’s worth."
          >
            <Input
              :id="id"
              v-bind="componentField"
              class="bg-card"
              inputmode="decimal"
              placeholder="0.00"
              :aria-invalid="invalid || undefined"
              :aria-describedby="describedby"
            />
          </FormField>
        </FieldGroup>
      </CardContent>
    </Card>

    <Card>
      <CardHeader>
        <CardTitle class="font-heading text-xl">Notes</CardTitle>
      </CardHeader>
      <CardContent>
        <FormField
          v-slot="{ id, componentField, invalid, describedby }"
          name="notes"
          :server-error="serverErrors.notes"
          id="plant-notes"
          label="Notes"
          description="Plain text, no links or formatting."
          :max-length="NOTES_MAX_LENGTH"
        >
          <Textarea
            :id="id"
            v-bind="componentField"
            rows="5"
            class="bg-card"
            :aria-invalid="invalid || undefined"
            :aria-describedby="describedby"
          />
        </FormField>
      </CardContent>
    </Card>

    <div
      class="flex flex-col-reverse items-stretch gap-3 sm:flex-row sm:items-center sm:justify-end"
    >
      <p
        v-if="formMessage"
        id="plant-form-message"
        role="alert"
        class="flex items-center gap-1.5 text-sm text-destructive sm:mr-auto"
      >
        <CircleAlert class="size-4 shrink-0" aria-hidden="true" />
        {{ formMessage }}
      </p>
      <Button variant="outline" class="bg-card" as-child>
        <RouterLink :to="cancelTo">Cancel</RouterLink>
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
