<script setup lang="ts">
import { computed, reactive, ref, useTemplateRef } from 'vue'
import { CircleAlert, CircleCheck, LoaderCircle, Lock } from '@lucide/vue'
import {
  BIO_MAX_LENGTH,
  NAME_MAX_LENGTH,
  type AvatarId,
  type ProfileUpdate,
  type TemperatureUnit,
} from '@leaf-node/shared'
import CollectorAvatar from '@/components/common/CollectorAvatar.vue'
import PageHeader from '@/components/common/PageHeader.vue'
import AvatarPicker from '@/components/profile/AvatarPicker.vue'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'
import { findAvatarPreset } from '@/lib/avatars'
import { bioSchema, nameSchema } from '@/lib/profileForm'
import { useProfileStore } from '@/stores/profile'

const privacy = [
  {
    id: 'public-profile',
    label: 'Public profile',
    description: 'Anyone can view your profile and listings.',
    on: true,
  },
  {
    id: 'public-collection',
    label: 'Show collection publicly',
    description: 'Plants marked public appear on your profile.',
    on: true,
  },
  {
    id: 'public-greenhouse',
    label: 'Show greenhouse publicly',
    description: 'Visitors see plants on display, never sensor readings.',
    on: false,
  },
]

const sections = [
  { id: 'profile', label: 'Profile' },
  { id: 'preferences', label: 'Preferences' },
  { id: 'privacy', label: 'Privacy' },
  { id: 'danger', label: 'Danger zone' },
]

const profileStore = useProfileStore()

// What's in the form. It starts from the saved profile (the route guard has loaded it, with a
// username) and keeps the collector's edits until they're saved, including after a failed save.
const form = reactive({
  name: profileStore.name ?? '',
  bio: profileStore.bio ?? '',
  avatarId: profileStore.avatarId as AvatarId | null,
  temperatureUnit: (profileStore.temperatureUnit ?? 'celsius') as TemperatureUnit,
})

// Lengths count what will be saved: the text without spaces at either end.
const nameLength = computed(() => form.name.trim().length)
const bioLength = computed(() => form.bio.trim().length)

// Errors from the server for the last save, by field. Editing a field clears its own.
const serverErrors = ref<Partial<Record<'name' | 'bio' | 'avatarId' | 'temperatureUnit', string>>>(
  {},
)

function problemWith(schema: typeof nameSchema | typeof bioSchema, value: string) {
  const result = schema.safeParse(value)
  return result.success ? undefined : result.error.issues[0]?.message
}
const nameError = computed(() => problemWith(nameSchema, form.name) ?? serverErrors.value.name)
const bioError = computed(() => problemWith(bioSchema, form.bio) ?? serverErrors.value.bio)

/** Only the fields that differ from the saved profile, as the server would save them. */
const changes = computed((): ProfileUpdate => {
  const update: ProfileUpdate = {}
  const name = form.name.trim() || null
  const bio = form.bio.trim() || null
  if (name !== profileStore.name) update.name = name
  if (bio !== profileStore.bio) update.bio = bio
  if (form.avatarId !== profileStore.avatarId && form.avatarId) update.avatarId = form.avatarId
  if (form.temperatureUnit !== profileStore.temperatureUnit) {
    update.temperatureUnit = form.temperatureUnit
  }
  return update
})
const hasChanges = computed(() => Object.keys(changes.value).length > 0)

const chosenAvatarLabel = computed(
  () => findAvatarPreset(form.avatarId)?.label ?? 'Default sprout (no avatar chosen yet)',
)

type SaveStatus = { kind: 'saved' | 'unchanged' | 'invalid' | 'failed'; text: string }
const saving = ref(false)
const saveStatus = ref<SaveStatus | null>(null)

const nameInput = useTemplateRef<{ $el: HTMLInputElement }>('name-input')
const bioInput = useTemplateRef<{ $el: HTMLTextAreaElement }>('bio-input')

function focusFirstError() {
  if (nameError.value) nameInput.value?.$el.focus()
  else if (bioError.value) bioInput.value?.$el.focus()
}

function clearServerError(field: keyof typeof serverErrors.value) {
  if (serverErrors.value[field]) serverErrors.value = { ...serverErrors.value, [field]: undefined }
}

async function save() {
  if (saving.value) return
  saveStatus.value = null
  if (nameError.value || bioError.value) {
    saveStatus.value = {
      kind: 'invalid',
      text: 'Please fix the highlighted fields, then save again.',
    }
    focusFirstError()
    return
  }
  if (!hasChanges.value) {
    saveStatus.value = { kind: 'unchanged', text: 'There are no changes to save.' }
    return
  }

  saving.value = true
  try {
    const answer = await profileStore.updateProfile(changes.value)
    if (answer.status === 'saved') {
      // Show what was saved: trimmed text, and cleared fields as empty.
      form.name = answer.profile.name ?? ''
      form.bio = answer.profile.bio ?? ''
      serverErrors.value = {}
      saveStatus.value = { kind: 'saved', text: 'Your profile is saved.' }
    } else if (answer.status === 'invalid') {
      const fieldErrors = answer.errors.fieldErrors
      serverErrors.value = Object.fromEntries(
        Object.entries(fieldErrors).map(([field, messages]) => [field, messages?.[0] ?? '']),
      )
      saveStatus.value = {
        kind: 'invalid',
        text: answer.errors.formErrors[0] ?? 'Please fix the highlighted fields, then save again.',
      }
      focusFirstError()
    } else {
      saveStatus.value = {
        kind: 'failed',
        text: 'We couldn’t save your changes. Please try again.',
      }
    }
  } catch (error) {
    console.error(error)
    saveStatus.value = {
      kind: 'failed',
      text: 'We couldn’t save your changes. They’re still here, so you can try again.',
    }
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <PageHeader title="Settings" subtitle="Manage your profile, privacy and preferences." />

  <div class="grid gap-10 lg:grid-cols-[200px_1fr]">
    <nav aria-label="Settings sections" class="hidden lg:block">
      <ul class="sticky top-24 space-y-1">
        <li v-for="s in sections" :key="s.id">
          <a
            :href="`#${s.id}`"
            class="block rounded-lg px-3 py-2 text-sm text-muted-foreground hover:bg-muted hover:text-ink"
          >
            {{ s.label }}
          </a>
        </li>
      </ul>
    </nav>

    <div class="max-w-3xl space-y-6">
      <form
        class="space-y-6"
        novalidate
        aria-label="Profile and preferences"
        @submit.prevent="save"
      >
        <Card id="profile" class="scroll-mt-24">
          <CardHeader>
            <CardTitle class="font-heading text-xl">Profile</CardTitle>
            <CardDescription>How other collectors see you.</CardDescription>
          </CardHeader>
          <CardContent class="space-y-8">
            <div class="space-y-4">
              <div class="flex items-center gap-4">
                <CollectorAvatar :avatar-id="form.avatarId" size="xl" />
                <div>
                  <p id="avatar-label" class="text-sm font-medium text-ink">Avatar</p>
                  <p class="mt-1 text-sm text-muted-foreground">{{ chosenAvatarLabel }}</p>
                </div>
              </div>
              <AvatarPicker v-model="form.avatarId" labelledby="avatar-label" />
            </div>

            <div class="space-y-2">
              <div class="flex items-baseline justify-between gap-4">
                <Label for="name">Name</Label>
                <span
                  id="name-count"
                  class="text-xs text-muted-foreground tabular-nums"
                  :class="{ 'text-destructive': nameLength > NAME_MAX_LENGTH }"
                >
                  {{ nameLength }}/{{ NAME_MAX_LENGTH }}
                </span>
              </div>
              <Input
                id="name"
                ref="name-input"
                v-model="form.name"
                class="bg-card"
                autocomplete="name"
                :aria-invalid="!!nameError"
                aria-describedby="name-hint name-count name-error"
                @update:model-value="clearServerError('name')"
              />
              <p id="name-hint" class="text-xs text-muted-foreground">
                Optional. Without one, collectors see your username.
              </p>
              <p
                id="name-error"
                class="flex items-start gap-1.5 text-sm text-destructive empty:hidden"
                aria-live="polite"
              >
                <template v-if="nameError"
                  ><CircleAlert class="mt-0.5 size-4 shrink-0" aria-hidden="true" />{{
                    nameError
                  }}</template
                >
              </p>
            </div>

            <div class="space-y-2">
              <div class="flex items-baseline justify-between gap-4">
                <Label for="bio">Bio</Label>
                <span
                  id="bio-count"
                  class="text-xs text-muted-foreground tabular-nums"
                  :class="{ 'text-destructive': bioLength > BIO_MAX_LENGTH }"
                >
                  {{ bioLength }}/{{ BIO_MAX_LENGTH }}
                </span>
              </div>
              <Textarea
                id="bio"
                ref="bio-input"
                v-model="form.bio"
                rows="3"
                class="bg-card"
                placeholder="Tell collectors what you grow"
                :aria-invalid="!!bioError"
                aria-describedby="bio-hint bio-count bio-error"
                @update:model-value="clearServerError('bio')"
              />
              <p id="bio-hint" class="text-xs text-muted-foreground">
                Optional. Plain text, no links or formatting.
              </p>
              <p
                id="bio-error"
                class="flex items-start gap-1.5 text-sm text-destructive empty:hidden"
                aria-live="polite"
              >
                <template v-if="bioError"
                  ><CircleAlert class="mt-0.5 size-4 shrink-0" aria-hidden="true" />{{
                    bioError
                  }}</template
                >
              </p>
            </div>

            <dl class="space-y-1">
              <dt class="text-sm font-medium text-ink">Username</dt>
              <dd id="username" class="text-base text-ink">@{{ profileStore.username }}</dd>
              <dd class="flex items-center gap-1.5 text-xs text-muted-foreground">
                <Lock class="size-3.5" aria-hidden="true" />
                Usernames can’t be changed.
              </dd>
            </dl>
          </CardContent>
        </Card>

        <Card id="preferences" class="scroll-mt-24">
          <CardHeader>
            <CardTitle class="font-heading text-xl">Preferences</CardTitle>
            <CardDescription
              >Temperatures appear in this unit everywhere, including live readings and care
              ranges.</CardDescription
            >
          </CardHeader>
          <CardContent>
            <RadioGroup
              v-model="form.temperatureUnit"
              aria-label="Temperature unit"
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
          </CardContent>
        </Card>

        <div
          class="flex flex-col-reverse items-stretch gap-3 sm:flex-row sm:items-center sm:justify-end"
        >
          <p
            v-if="saveStatus?.kind === 'saved' || saveStatus?.kind === 'unchanged'"
            role="status"
            class="flex items-center gap-1.5 text-sm"
            :class="saveStatus.kind === 'saved' ? 'text-forest-700' : 'text-muted-foreground'"
          >
            <CircleCheck
              v-if="saveStatus.kind === 'saved'"
              class="size-4 shrink-0"
              aria-hidden="true"
            />
            {{ saveStatus.text }}
          </p>
          <p
            v-else-if="saveStatus"
            role="alert"
            class="flex items-center gap-1.5 text-sm text-destructive"
          >
            <CircleAlert class="size-4 shrink-0" aria-hidden="true" />
            {{ saveStatus.text }}
          </p>
          <p v-else-if="hasChanges" class="text-sm text-muted-foreground">
            You have unsaved changes.
          </p>
          <Button type="submit" :aria-disabled="saving">
            <LoaderCircle
              v-if="saving"
              class="animate-spin motion-reduce:animate-none"
              aria-hidden="true"
            />
            {{ saving ? 'Saving…' : 'Save changes' }}
          </Button>
        </div>
      </form>

      <Card id="privacy" class="scroll-mt-24">
        <CardHeader>
          <CardTitle class="font-heading text-xl">Privacy</CardTitle>
          <CardDescription>Choose what appears on your public profile.</CardDescription>
        </CardHeader>
        <CardContent>
          <ul class="divide-y">
            <li
              v-for="item in privacy"
              :key="item.id"
              class="flex items-start justify-between gap-6 py-4 first:pt-0 last:pb-0"
            >
              <div>
                <Label :for="item.id" class="text-sm font-medium text-ink">{{ item.label }}</Label>
                <p :id="`${item.id}-desc`" class="mt-1 text-sm text-muted-foreground">
                  {{ item.description }}
                </p>
              </div>
              <Switch
                :id="item.id"
                :default-value="item.on"
                :aria-describedby="`${item.id}-desc`"
              />
            </li>
          </ul>
        </CardContent>
      </Card>

      <Card id="danger" class="scroll-mt-24 ring-attention/40">
        <CardHeader>
          <CardTitle class="font-heading text-xl text-attention">Danger zone</CardTitle>
          <CardDescription>
            Deleting your account removes your collection, listings and messages. This can’t be
            undone.
          </CardDescription>
        </CardHeader>
        <CardFooter>
          <Button type="button" class="bg-attention text-white hover:bg-attention/90"
            >Delete account</Button
          >
        </CardFooter>
      </Card>
    </div>
  </div>
</template>
