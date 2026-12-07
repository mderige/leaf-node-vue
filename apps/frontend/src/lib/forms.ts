import type { TypedSchema, TypedSchemaError } from 'vee-validate'
import type { z } from 'zod'

/**
 * Lets a VeeValidate form check its values with one of the shared Zod schemas, so the browser
 * shows exactly the messages the API would. Errors are keyed by field path, and a valid form
 * submits the schema's output: trimmed text, numbers and cents, ready to send.
 *
 * (`@vee-validate/zod` does the same for Zod 3 only; the shared package uses Zod 4.)
 */
export function toTypedSchema<Values, Output>(
  schema: z.ZodType<Output>,
): TypedSchema<Values, Output> {
  return {
    __type: 'VVTypedSchema',
    async parse(values) {
      const result = await schema.safeParseAsync(values)
      if (result.success) return { value: result.data, errors: [] }

      const byPath = new Map<string, string[]>()
      for (const issue of result.error.issues) {
        const path = issue.path.join('.')
        byPath.set(path, [...(byPath.get(path) ?? []), issue.message])
      }
      const errors: TypedSchemaError[] = [...byPath].map(([path, messages]) => ({
        path,
        errors: messages,
      }))
      return { errors }
    },
  }
}
