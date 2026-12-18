import { ref, watch } from 'vue'

/**
 * The API's errors for the values a form last sent, by form field, for `FormField`'s
 * `serverError`. VeeValidate drops errors set with `setErrors` the next time it checks the form,
 * such as when a field loses focus, so the API's errors are kept here instead. They're about the
 * values that were sent, so they're cleared as soon as anything in the form changes.
 *
 * `values` is the form's values, as `useForm` gives them.
 */
export function useServerErrors<Field extends string>(values: object) {
  const serverErrors = ref<Partial<Record<Field, string>>>({})
  watch(values, () => (serverErrors.value = {}), { deep: true })
  return serverErrors
}
