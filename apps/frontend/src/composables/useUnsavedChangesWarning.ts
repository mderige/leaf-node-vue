import { toValue, type MaybeRefOrGetter } from 'vue'
import { onBeforeRouteLeave } from 'vue-router'
import { useEventListener } from '@vueuse/core'

/**
 * Warns before the collector leaves a page with unsaved changes: Vue Router's leave guard asks
 * before moving to another page of the app, and the browser's own "leave page?" prompt covers
 * closing the tab, reloading and going to another site. `onDiscard` runs when they choose to
 * leave anyway.
 */
export function useUnsavedChangesWarning(
  hasUnsavedChanges: MaybeRefOrGetter<boolean>,
  { message, onDiscard }: { message: string; onDiscard?: () => void },
) {
  onBeforeRouteLeave(() => {
    if (!toValue(hasUnsavedChanges)) return true
    if (!window.confirm(message)) return false
    onDiscard?.()
    return true
  })

  useEventListener(window, 'beforeunload', (event: BeforeUnloadEvent) => {
    if (!toValue(hasUnsavedChanges)) return
    event.preventDefault()
    // Older browsers show the prompt only when returnValue is set.
    event.returnValue = ''
  })
}
