<script setup lang="ts">
import { computed } from 'vue'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { initials } from '@/lib/format'
import { cn } from '@/lib/utils'

const props = withDefaults(
  defineProps<{
    name: string
    size?: 'sm' | 'md' | 'lg' | 'xl'
    /** Use `dark` when the avatar sits on a forest background. */
    tone?: 'light' | 'dark'
  }>(),
  { size: 'md', tone: 'light' },
)

const sizeClass = {
  sm: 'size-8 text-xs',
  md: 'size-10 text-sm',
  lg: 'size-14 text-base',
  xl: 'size-24 text-2xl',
}

const letters = computed(() => initials(props.name))
</script>

<template>
  <Avatar :class="cn(sizeClass[size])">
    <AvatarFallback
      :class="cn('font-medium', tone === 'dark' ? 'bg-ivory text-forest-900' : 'bg-forest-700/12 text-forest-700')"
    >{{ letters }}</AvatarFallback>
  </Avatar>
</template>
