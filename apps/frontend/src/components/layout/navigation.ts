import type { Component } from 'vue'
import { Compass, Inbox, Sprout, Warehouse } from '@lucide/vue'

export interface MainNavItem {
  label: string
  to: string
  icon: Component
  /** Other path prefixes that should also mark this item active. */
  matches: string[]
  /** Placeholder count until the inbox is wired up. */
  badge?: number
  /** Hovering over or focusing the link prefetches the 3D greenhouse. */
  prefetchesGreenhouse?: boolean
}

export const mainNav: MainNavItem[] = [
  { label: 'Discover', to: '/discover', icon: Compass, matches: ['/discover', '/listings'] },
  { label: 'My Collection', to: '/collection', icon: Sprout, matches: ['/collection'] },
  {
    label: 'My Greenhouse',
    to: '/greenhouse',
    icon: Warehouse,
    matches: ['/greenhouse'],
    prefetchesGreenhouse: true,
  },
  { label: 'Inbox', to: '/inbox', icon: Inbox, matches: ['/inbox'], badge: 3 },
]

export function isNavItemActive(item: MainNavItem, path: string): boolean {
  return item.matches.some((prefix) => path === prefix || path.startsWith(`${prefix}/`))
}
