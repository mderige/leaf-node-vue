import { describe, expect, it } from 'vitest'
import { nextTick, reactive } from 'vue'
import { useServerErrors } from '../useServerErrors'

describe('useServerErrors', () => {
  it('keeps the API’s errors until any value changes', async () => {
    const values = reactive({ type: 'other', note: '' })
    const serverErrors = useServerErrors<'type' | 'note'>(values)

    serverErrors.value = { note: 'Add a note to say what you did.' }
    await nextTick()
    expect(serverErrors.value.note).toBe('Add a note to say what you did.')

    values.type = 'watering'
    await nextTick()
    expect(serverErrors.value).toEqual({})
  })
})
