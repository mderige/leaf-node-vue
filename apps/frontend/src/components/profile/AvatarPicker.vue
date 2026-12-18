<script setup lang="ts">
import { RadioGroupItem, RadioGroupRoot, type AcceptableValue } from 'reka-ui'
import { Check } from '@lucide/vue'
import type { AvatarId } from '@leaf-node/shared'
import CollectorAvatar from '@/components/common/CollectorAvatar.vue'
import { AVATAR_PRESETS, findAvatarPreset } from '@/lib/avatars'

defineProps<{
  /** The id of the element that names the group, such as a heading or label. */
  labelledby: string
}>()

/** The chosen preset, or null while none is chosen (the default avatar). */
const model = defineModel<AvatarId | null>({ required: true })

function choose(value: AcceptableValue) {
  model.value = findAvatarPreset(typeof value === 'string' ? value : null)?.id ?? null
}
</script>

<template>
  <!-- A radio group: Tab moves into and out of the grid, arrow keys move between presets. -->
  <RadioGroupRoot
    :model-value="model"
    :aria-labelledby="labelledby"
    loop
    class="grid grid-cols-4 gap-3 sm:grid-cols-6"
    @update:model-value="choose"
  >
    <RadioGroupItem
      v-for="preset in AVATAR_PRESETS"
      :key="preset.id"
      :value="preset.id"
      :aria-label="preset.label"
      :title="preset.label"
      class="group relative rounded-full outline-none focus-visible:ring-3 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card"
    >
      <CollectorAvatar
        :avatar-id="preset.id"
        class="size-auto w-full ring-2 ring-transparent ring-offset-2 ring-offset-card transition-shadow group-hover:ring-sand group-data-[state=checked]:ring-forest-700"
      />
      <span
        class="absolute -top-1 -right-1 hidden size-6 items-center justify-center rounded-full bg-forest-700 text-ivory ring-2 ring-card group-data-[state=checked]:flex"
        aria-hidden="true"
      >
        <Check class="size-3.5" />
      </span>
    </RadioGroupItem>
  </RadioGroupRoot>
</template>
