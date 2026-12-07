<script setup lang="ts">
import { computed } from 'vue'
import type { AvatarId } from '@leaf-node/shared'
import { avatarUrl } from '@/lib/avatars'
import { cn } from '@/lib/utils'

const props = withDefaults(
  defineProps<{
    /** The collector's chosen preset, or null for the default avatar. */
    avatarId: AvatarId | null
    size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl'
    /**
     * What a screen reader says for the picture. Leave it empty (the default) when the avatar sits
     * next to the collector's name or inside a labelled control, so it isn't announced twice.
     */
    label?: string
    class?: string
  }>(),
  { size: 'md', label: '', class: '' },
)

const sizeClass = {
  xs: 'size-6',
  sm: 'size-8',
  md: 'size-10',
  lg: 'size-14',
  xl: 'size-24',
}

const src = computed(() => avatarUrl(props.avatarId))
</script>

<template>
  <img
    :src="src"
    :alt="label"
    width="96"
    height="96"
    data-slot="collector-avatar"
    :class="cn('shrink-0 rounded-full bg-muted object-cover', sizeClass[size], props.class)"
  />
</template>
