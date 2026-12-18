<script setup lang="ts">
import { computed, ref, useTemplateRef, type Component } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { AtSign, CircleAlert, CircleCheck, LoaderCircle, Lock } from '@lucide/vue'
import {
  USERNAME_MAX_LENGTH,
  USERNAME_MIN_LENGTH,
  type TemperatureUnit,
  type UsernameProblem,
} from '@leaf-node/shared'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { useSignOut } from '@/composables/useSignOut'
import { useUsernameAvailability } from '@/composables/useUsernameAvailability'
import { defaultTemperatureUnit } from '@/lib/temperatureUnit'
import { findUsernameProblem } from '@/lib/usernameFormat'
import { continueTo } from '@/router/access'
import { useProfileStore } from '@/stores/profile'

const route = useRoute()
const router = useRouter()
const profileStore = useProfileStore()
const signOut = useSignOut()

const username = ref('')
const temperatureUnit = ref<TemperatureUnit>(defaultTemperatureUnit(navigator.languages))
const { status, checkNow, markUnavailable } = useUsernameAvailability(username)

const saving = ref(false)
const saveFailed = ref(false)
const usernameInput = useTemplateRef<{ $el: HTMLInputElement }>('username-input')

const problemMessages: Record<UsernameProblem, string> = {
  'too-short': `Usernames need at least ${USERNAME_MIN_LENGTH} characters.`,
  'too-long': `Usernames can have at most ${USERNAME_MAX_LENGTH} characters.`,
  'invalid-characters': 'Use only letters, numbers, underscores (_) and hyphens (-).',
}

const message = computed((): { text: string; icon: Component; tone: string } | null => {
  const current = status.value
  switch (current.kind) {
    case 'empty':
    case 'typing':
      return null
    case 'invalid':
      return { text: problemMessages[current.reason], icon: CircleAlert, tone: 'text-destructive' }
    case 'checking':
      return { text: 'Checking availability…', icon: LoaderCircle, tone: 'text-muted-foreground' }
    case 'available':
      return { text: `${username.value} is available.`, icon: CircleCheck, tone: 'text-forest-700' }
    case 'unavailable':
      return {
        text: 'That username isn’t available. Please choose another.',
        icon: CircleAlert,
        tone: 'text-destructive',
      }
    case 'unknown':
      return {
        text: 'We couldn’t check this username just now. You can still try to save it.',
        icon: CircleAlert,
        tone: 'text-muted-foreground',
      }
  }
  return null
})

const isInvalid = computed(
  () => status.value.kind === 'invalid' || status.value.kind === 'unavailable',
)

function focusUsername() {
  usernameInput.value?.$el.focus()
}

async function save() {
  if (saving.value) return
  checkNow()
  saveFailed.value = false
  if (findUsernameProblem(username.value) || status.value.kind === 'unavailable') {
    focusUsername()
    return
  }

  saving.value = true
  try {
    const choice = { username: username.value, temperatureUnit: temperatureUnit.value }
    const answer = await profileStore.chooseUsername(choice)
    if (answer.status === 'saved' || answer.status === 'already-set') {
      await router.replace(continueTo(route.query.redirect_url))
    } else if (answer.status === 'unavailable') {
      // Taken by someone else since it was checked.
      markUnavailable(choice.username)
      focusUsername()
    } else {
      saveFailed.value = true
    }
  } catch (error) {
    console.error(error)
    saveFailed.value = true
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <!-- Sized like Clerk's sign-in and sign-up cards -->
  <section
    class="mx-auto w-full max-w-[25rem] rounded-xl border bg-card px-6 py-10 shadow-sm sm:px-10"
    aria-labelledby="choose-username-title"
  >
    <div class="text-center">
      <span
        class="mx-auto flex size-12 items-center justify-center rounded-full bg-muted text-forest-700"
      >
        <AtSign class="size-6" aria-hidden="true" />
      </span>
      <h1 id="choose-username-title" class="mt-5 text-2xl font-medium text-ink">
        Choose your username
      </h1>
      <p class="mt-2 text-sm text-muted-foreground">
        This is how other collectors will know you on Leaf Node.
      </p>
    </div>

    <form class="mt-8 space-y-6" novalidate @submit.prevent="save">
      <div class="space-y-2">
        <Label for="username">Username</Label>
        <div class="relative">
          <AtSign
            class="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <Input
            id="username"
            ref="username-input"
            v-model="username"
            class="bg-card pl-9"
            autocomplete="off"
            autocapitalize="none"
            spellcheck="false"
            :aria-invalid="isInvalid"
            aria-describedby="username-hint username-status"
          />
        </div>
        <p id="username-hint" class="text-xs text-muted-foreground">
          {{ USERNAME_MIN_LENGTH }}–{{ USERNAME_MAX_LENGTH }} characters: letters, numbers,
          underscores and hyphens.
        </p>
        <!-- Announced to screen readers as it changes; kept in the page so it always is. -->
        <p
          id="username-status"
          role="status"
          class="flex min-h-5 items-start gap-1.5 text-sm"
          :class="message?.tone"
        >
          <template v-if="message">
            <component
              :is="message.icon"
              class="mt-0.5 size-4 shrink-0"
              :class="{ 'animate-spin motion-reduce:animate-none': status.kind === 'checking' }"
              aria-hidden="true"
            />
            <span>{{ message.text }}</span>
          </template>
        </p>
      </div>

      <div class="space-y-3">
        <p id="temperature-unit-label" class="text-sm font-medium text-ink">Temperatures</p>
        <RadioGroup
          v-model="temperatureUnit"
          aria-labelledby="temperature-unit-label"
          aria-describedby="temperature-unit-hint"
          class="flex gap-6"
        >
          <div class="flex items-center gap-2">
            <RadioGroupItem id="unit-fahrenheit" value="fahrenheit" />
            <Label for="unit-fahrenheit" class="font-normal">Fahrenheit (°F)</Label>
          </div>
          <div class="flex items-center gap-2">
            <RadioGroupItem id="unit-celsius" value="celsius" />
            <Label for="unit-celsius" class="font-normal">Celsius (°C)</Label>
          </div>
        </RadioGroup>
        <p id="temperature-unit-hint" class="text-xs text-muted-foreground">
          Used for greenhouse readings and care ranges.
        </p>
      </div>

      <p
        id="username-permanent"
        class="flex items-start gap-2.5 rounded-lg bg-muted px-3 py-2.5 text-sm text-ink"
      >
        <Lock class="mt-0.5 size-4 shrink-0 text-forest-700" aria-hidden="true" />
        <span>
          <strong class="font-medium">Your username can’t be changed later.</strong>
          Please check it before you save.
        </span>
      </p>

      <div class="space-y-3">
        <Button
          type="submit"
          size="lg"
          class="w-full"
          :aria-disabled="saving"
          aria-describedby="username-permanent"
        >
          <LoaderCircle
            v-if="saving"
            class="animate-spin motion-reduce:animate-none"
            aria-hidden="true"
          />
          {{ saving ? 'Saving…' : 'Save username' }}
        </Button>
        <p v-if="saveFailed" role="alert" class="text-center text-sm text-destructive">
          Something went wrong while saving. Please try again.
        </p>
      </div>
    </form>

    <div class="mt-6 text-center">
      <Button variant="link" class="text-muted-foreground" @click="signOut">Sign out</Button>
    </div>
  </section>
</template>
