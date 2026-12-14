import { createRouter, createWebHistory, type RouteLocationNormalized } from 'vue-router'
import type { MeResponse } from '@leaf-node/shared'
import AppLayout from '@/layouts/AppLayout.vue'
import { useProfileStore } from '@/stores/profile'
import { decideAccess } from './access'

declare module 'vue-router' {
  interface RouteMeta {
    /** Used for document.title */
    title?: string
    /** Open to everyone. Routes without it need a signed-in collector with a profile and username. */
    public?: boolean
    /** A public page a signed-in collector can open before choosing a username. */
    beforeUsername?: boolean
  }
}

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  scrollBehavior(to, _from, savedPosition) {
    if (savedPosition) return savedPosition
    // Clerk keeps its own state in `#/...` hashes; only scroll for real element anchors.
    if (to.hash && !to.hash.startsWith('#/')) return { el: to.hash, top: 96 }
    return { top: 0 }
  },
  routes: [
    { path: '/', redirect: '/discover' },

    // Standard pages: top nav, centered content, footer
    {
      path: '/',
      component: AppLayout,
      children: [
        {
          path: 'discover',
          name: 'discover',
          component: () => import('@/views/DiscoverView.vue'),
          meta: { title: 'Discover', public: true },
        },
        {
          path: 'listings/:id',
          name: 'listing',
          component: () => import('@/views/ListingDetailView.vue'),
          meta: { title: 'Listing', public: true },
        },
        {
          path: 'collection',
          name: 'collection',
          component: () => import('@/views/CollectionView.vue'),
          meta: { title: 'My Collection' },
        },
        {
          path: 'collection/new',
          name: 'plant-new',
          component: () => import('@/views/AddPlantView.vue'),
          meta: { title: 'Add plant' },
        },
        {
          path: 'collection/:id',
          name: 'plant',
          component: () => import('@/views/PlantRecordView.vue'),
          meta: { title: 'Plant record' },
        },
        {
          path: 'collection/:id/edit',
          name: 'plant-edit',
          component: () => import('@/views/EditPlantView.vue'),
          meta: { title: 'Edit plant' },
        },
        {
          path: 'inbox',
          name: 'inbox',
          component: () => import('@/views/InboxView.vue'),
          meta: { title: 'Inbox' },
        },
        {
          path: 'wishlist',
          name: 'wishlist',
          component: () => import('@/views/WishlistView.vue'),
          meta: { title: 'Wishlist' },
        },
        {
          path: 'following',
          name: 'following',
          component: () => import('@/views/FollowingView.vue'),
          meta: { title: 'Following' },
        },
        {
          path: 'collectors/:username',
          name: 'collector',
          component: () => import('@/views/CollectorProfileView.vue'),
          meta: { title: 'Collector', public: true },
        },
        {
          path: 'settings',
          name: 'settings',
          component: () => import('@/views/SettingsView.vue'),
          meta: { title: 'Settings' },
        },
        {
          path: 'terms',
          name: 'terms',
          component: () => import('@/views/legal/TermsView.vue'),
          meta: { title: 'Terms of service', public: true, beforeUsername: true },
        },
        {
          path: 'privacy',
          name: 'privacy',
          component: () => import('@/views/legal/PrivacyView.vue'),
          meta: { title: 'Privacy policy', public: true, beforeUsername: true },
        },
      ],
    },

    // Immersive greenhouse: full-width stage + side panel
    {
      path: '/',
      component: () => import('@/layouts/GreenhouseLayout.vue'),
      children: [
        {
          path: 'greenhouse',
          name: 'greenhouse',
          component: () => import('@/views/GreenhouseView.vue'),
          meta: { title: 'My Greenhouse' },
        },
        {
          path: 'collectors/:username/greenhouse',
          name: 'public-greenhouse',
          component: () => import('@/views/PublicGreenhouseView.vue'),
          meta: { title: 'Greenhouse', public: true },
        },
      ],
    },

    // Auth: centered card, no main nav.
    // Catch-all paths so Clerk's <SignIn>/<SignUp> can route their own steps
    // (e.g. /sign-in/factor-one, /sign-up/verify-email-address).
    {
      path: '/',
      component: () => import('@/layouts/AuthLayout.vue'),
      children: [
        {
          path: 'sign-in/:pathMatch(.*)*',
          name: 'sign-in',
          component: () => import('@/views/auth/SignInView.vue'),
          meta: { title: 'Sign in', public: true, beforeUsername: true },
        },
        {
          path: 'sign-up/:pathMatch(.*)*',
          name: 'sign-up',
          component: () => import('@/views/auth/SignUpView.vue'),
          meta: { title: 'Sign up', public: true, beforeUsername: true },
        },
        // Signed in, waiting for Clerk's sign-up webhook to create the profile
        {
          path: 'setting-up',
          name: 'setting-up',
          component: () => import('@/views/auth/SettingUpView.vue'),
          meta: { title: 'Setting up your account' },
        },
        // Signed in with a profile, but no username yet: a required first step
        {
          path: 'choose-username',
          name: 'choose-username',
          component: () => import('@/views/auth/ChooseUsernameView.vue'),
          meta: { title: 'Choose your username' },
        },
      ],
    },

    // 404 inside the standard layout
    {
      path: '/:pathMatch(.*)*',
      component: AppLayout,
      children: [
        {
          path: '',
          name: 'not-found',
          component: () => import('@/views/NotFoundView.vue'),
          meta: { title: 'Page not found', public: true },
        },
      ],
    },
  ],
})

router.beforeEach(async (to) => {
  const profileStore = useProfileStore()
  // Public pages don't wait for Clerk or the backend: they decide with what's already known, and
  // otherwise check once the page is open (see afterEach).
  if (to.meta.public) return profileStore.me ? decideAccess(to, profileStore.me) : true
  // If the backend can't be reached, treat the profile as not ready yet: the setting-up screen
  // keeps checking and says so while the API stays unreachable.
  const me = await profileStore.load().catch((): MeResponse => ({ status: 'profile-pending' }))
  return decideAccess(to, me)
})

router.afterEach((to, _from, failure) => {
  document.title = to.meta.title ? `${to.meta.title} · Leaf Node` : 'Leaf Node'
  if (!failure && to.meta.public && !useProfileStore().me) void checkPublicPage(to)
})

/**
 * Applies the access rules to a public page that opened before the visitor's profile was known,
 * such as the first page after signing in: a collector without a username is sent to choose one.
 * Visitors who aren't signed in cost nothing here, as the store answers without a request.
 */
async function checkPublicPage(to: RouteLocationNormalized) {
  const me = await useProfileStore()
    .load()
    .catch(() => null)
  // Only act if they're still on that page; any other navigation runs the guard itself.
  if (!me || router.currentRoute.value.fullPath !== to.fullPath) return
  const destination = decideAccess(to, me)
  if (destination !== true) await router.replace(destination)
}

export default router
