<script setup lang="ts">
import { ref } from 'vue'
import { useRoute } from 'vue-router'
import { Show, SignInButton, SignUpButton } from '@clerk/vue'
import { Menu } from '@lucide/vue'
import BrandMark from '@/components/layout/BrandMark.vue'
import UserMenu from '@/components/layout/UserMenu.vue'
import { isNavItemActive, mainNav, type MainNavItem } from '@/components/layout/navigation'
import { Button } from '@/components/ui/button'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from '@/components/ui/sheet'
import { useGreenhousePrefetch } from '@/composables/useGreenhousePrefetch'
import { cn } from '@/lib/utils'

const route = useRoute()
const mobileOpen = ref(false)

const { prefetch } = useGreenhousePrefetch()
function prefetchFor(item: MainNavItem, event: Event) {
  if (item.prefetchesGreenhouse) prefetch(event)
}
</script>

<template>
  <header class="sticky top-0 z-40 bg-forest-900 text-ivory">
    <div
      class="mx-auto flex h-16 w-full max-w-[1440px] items-center gap-2 px-3 sm:gap-4 sm:px-6 lg:px-10"
    >
      <!-- Mobile menu (below md) -->
      <Sheet v-model:open="mobileOpen">
        <SheetTrigger as-child>
          <Button
            variant="ghost"
            size="icon"
            class="text-ivory hover:bg-ivory/10 hover:text-ivory md:hidden"
            aria-label="Open navigation menu"
          >
            <Menu class="size-5" aria-hidden="true" />
          </Button>
        </SheetTrigger>
        <SheetContent
          side="left"
          class="w-72 bg-forest-900 text-ivory border-forest-700 [&>[data-slot=sheet-close]]:text-ivory [&>[data-slot=sheet-close]]:hover:bg-ivory/10"
        >
          <SheetHeader class="pt-5">
            <SheetTitle class="sr-only">Navigation</SheetTitle>
            <SheetDescription class="sr-only">Main sections of Leaf Node</SheetDescription>
            <BrandMark @click="mobileOpen = false" />
          </SheetHeader>
          <nav aria-label="Main" class="px-3">
            <ul class="flex flex-col gap-1">
              <li v-for="item in mainNav" :key="item.to">
                <RouterLink
                  :to="item.to"
                  :aria-current="isNavItemActive(item, route.path) ? 'page' : undefined"
                  :class="
                    cn(
                      'flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium',
                      isNavItemActive(item, route.path)
                        ? 'bg-forest-700 text-ivory'
                        : 'text-ivory/80 hover:bg-ivory/10 hover:text-ivory',
                    )
                  "
                  @click="mobileOpen = false"
                  @pointerenter="prefetchFor(item, $event)"
                  @focus="prefetchFor(item, $event)"
                >
                  <component :is="item.icon" class="size-4" aria-hidden="true" />
                  {{ item.label }}
                  <span
                    v-if="item.badge"
                    class="ml-auto rounded-full bg-amber px-2 py-0.5 text-xs font-semibold text-ink"
                  >
                    {{ item.badge }}<span class="sr-only"> unread</span>
                  </span>
                </RouterLink>
              </li>
            </ul>
          </nav>
        </SheetContent>
      </Sheet>

      <BrandMark mark-only-when-narrow />

      <!-- Desktop nav -->
      <nav aria-label="Main" class="ml-2 hidden md:block lg:ml-6">
        <ul class="flex items-center gap-1">
          <li v-for="item in mainNav" :key="item.to">
            <RouterLink
              :to="item.to"
              :aria-current="isNavItemActive(item, route.path) ? 'page' : undefined"
              :class="
                cn(
                  'flex items-center gap-2 rounded-lg px-2 py-2 text-sm font-medium whitespace-nowrap transition-colors lg:px-3',
                  isNavItemActive(item, route.path)
                    ? 'bg-forest-700 text-ivory'
                    : 'text-ivory/80 hover:bg-ivory/10 hover:text-ivory',
                )
              "
              @pointerenter="prefetchFor(item, $event)"
              @focus="prefetchFor(item, $event)"
            >
              {{ item.label }}
              <span
                v-if="item.badge"
                class="rounded-full bg-amber px-1.5 py-px text-xs leading-4 font-semibold text-ink"
              >
                {{ item.badge }}<span class="sr-only"> unread</span>
              </span>
            </RouterLink>
          </li>
        </ul>
      </nav>

      <div class="ml-auto flex items-center gap-2">
        <Show when="signed-out">
          <SignInButton>
            <Button variant="ghost" class="text-ivory hover:bg-ivory/10 hover:text-ivory">
              Sign in
            </Button>
          </SignInButton>
          <SignUpButton>
            <Button class="bg-ivory text-forest-900 hover:bg-ivory/90">Sign up</Button>
          </SignUpButton>
        </Show>
        <Show when="signed-in">
          <UserMenu />
        </Show>
      </div>
    </div>
  </header>
</template>
