<script setup lang="ts">
import { computed } from 'vue'
import { useUser } from '@clerk/vue'
import { Heart, LogOut, Settings, User, Users } from '@lucide/vue'
import UserAvatar from '@/components/common/UserAvatar.vue'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { useSignOut } from '@/composables/useSignOut'
import { currentUser } from '@/data/placeholder'
import { useProfileStore } from '@/stores/profile'

const { user } = useUser()
const profileStore = useProfileStore()
const signOut = useSignOut()

const email = computed(() => user.value?.primaryEmailAddress?.emailAddress ?? '')
const displayName = computed(() => user.value?.fullName || profileStore.username || email.value)
// The collector's @username, or their email address until it has loaded.
const secondaryLine = computed(() =>
  profileStore.username ? `@${profileStore.username}` : email.value,
)

// Collector profiles are still placeholder data, so Profile keeps pointing at the sample collector.
const links = [
  { label: 'Profile', icon: User, to: `/collectors/${currentUser.username}` },
  { label: 'Wishlist', icon: Heart, to: '/wishlist' },
  { label: 'Following', icon: Users, to: '/following' },
  { label: 'Settings', icon: Settings, to: '/settings' },
]
</script>

<template>
  <DropdownMenu>
    <DropdownMenuTrigger
      class="rounded-full focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-amber"
      aria-label="Open account menu"
    >
      <UserAvatar :name="displayName" size="sm" tone="dark" class="size-9" />
    </DropdownMenuTrigger>
    <DropdownMenuContent align="end" class="w-56">
      <DropdownMenuLabel class="flex flex-col gap-0.5 py-2">
        <span class="truncate text-sm font-medium text-ink">{{ displayName }}</span>
        <span
          v-if="secondaryLine !== displayName"
          class="truncate text-xs font-normal text-muted-foreground"
          >{{ secondaryLine }}</span
        >
      </DropdownMenuLabel>
      <DropdownMenuSeparator />
      <DropdownMenuItem v-for="link in links" :key="link.to" as-child>
        <RouterLink :to="link.to">
          <component :is="link.icon" aria-hidden="true" />
          {{ link.label }}
        </RouterLink>
      </DropdownMenuItem>
      <DropdownMenuSeparator />
      <DropdownMenuItem @select="signOut">
        <LogOut aria-hidden="true" />
        Sign out
      </DropdownMenuItem>
    </DropdownMenuContent>
  </DropdownMenu>
</template>
