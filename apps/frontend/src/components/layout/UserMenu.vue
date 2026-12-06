<script setup lang="ts">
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
import { currentUser } from '@/data/placeholder'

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
      <UserAvatar :name="currentUser.displayName" size="sm" tone="dark" class="size-9" />
    </DropdownMenuTrigger>
    <DropdownMenuContent align="end" class="w-56">
      <DropdownMenuLabel class="flex flex-col gap-0.5 py-2">
        <span class="text-sm font-medium text-ink">{{ currentUser.displayName }}</span>
        <span class="text-xs font-normal text-muted-foreground">@{{ currentUser.username }}</span>
      </DropdownMenuLabel>
      <DropdownMenuSeparator />
      <DropdownMenuItem v-for="link in links" :key="link.to" as-child>
        <RouterLink :to="link.to">
          <component :is="link.icon" aria-hidden="true" />
          {{ link.label }}
        </RouterLink>
      </DropdownMenuItem>
      <DropdownMenuSeparator />
      <!-- Sign out is intentionally inert until auth is added. -->
      <DropdownMenuItem>
        <LogOut aria-hidden="true" />
        Sign out
      </DropdownMenuItem>
    </DropdownMenuContent>
  </DropdownMenu>
</template>
