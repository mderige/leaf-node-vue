import { createRouter, createWebHistory } from 'vue-router'
import type { MeResponse } from '@leaf-node/shared'
import AppLayout from '@/layouts/AppLayout.vue'
import { useProfileStore } from '@/stores/profile'
import { decideAccess } from './access'

declare module 'vue-router' {
  interface RouteMeta {
    /** Used for document.title */
    title?: string
    /** Open to everyone. Routes without it need a signed-in collector with a profile. */
    public?: boolean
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
        { path: 'discover', name: 'discover', component: () => import('@/views/DiscoverView.vue'), meta: { title: 'Discover', public: true } },
        { path: 'listings/:id', name: 'listing', component: () => import('@/views/ListingDetailView.vue'), meta: { title: 'Listing', public: true } },
        { path: 'collection', name: 'collection', component: () => import('@/views/CollectionView.vue'), meta: { title: 'My Collection' } },
        { path: 'collection/:id', name: 'plant', component: () => import('@/views/PlantRecordView.vue'), meta: { title: 'Plant record' } },
        { path: 'inbox', name: 'inbox', component: () => import('@/views/InboxView.vue'), meta: { title: 'Inbox' } },
        { path: 'wishlist', name: 'wishlist', component: () => import('@/views/WishlistView.vue'), meta: { title: 'Wishlist' } },
        { path: 'following', name: 'following', component: () => import('@/views/FollowingView.vue'), meta: { title: 'Following' } },
        { path: 'collectors/:username', name: 'collector', component: () => import('@/views/CollectorProfileView.vue'), meta: { title: 'Collector', public: true } },
        { path: 'settings', name: 'settings', component: () => import('@/views/SettingsView.vue'), meta: { title: 'Settings' } },
        { path: 'terms', name: 'terms', component: () => import('@/views/legal/TermsView.vue'), meta: { title: 'Terms of service', public: true } },
        { path: 'privacy', name: 'privacy', component: () => import('@/views/legal/PrivacyView.vue'), meta: { title: 'Privacy policy', public: true } },
      ],
    },

    // Immersive greenhouse: full-width stage + side panel
    {
      path: '/',
      component: () => import('@/layouts/GreenhouseLayout.vue'),
      children: [
        { path: 'greenhouse', name: 'greenhouse', component: () => import('@/views/GreenhouseView.vue'), meta: { title: 'My Greenhouse' } },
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
        { path: 'sign-in/:pathMatch(.*)*', name: 'sign-in', component: () => import('@/views/auth/SignInView.vue'), meta: { title: 'Sign in', public: true } },
        { path: 'sign-up/:pathMatch(.*)*', name: 'sign-up', component: () => import('@/views/auth/SignUpView.vue'), meta: { title: 'Sign up', public: true } },
        // Signed in, waiting for Clerk's sign-up webhook to create the profile
        {
          path: 'setting-up',
          name: 'setting-up',
          component: () => import('@/views/auth/SettingUpView.vue'),
          meta: { title: 'Setting up your account' },
        },
      ],
    },

    // Admin: own sidebar
    {
      path: '/admin',
      component: () => import('@/layouts/AdminLayout.vue'),
      redirect: '/admin/reports',
      children: [
        { path: 'reports', name: 'admin-reports', component: () => import('@/views/admin/AdminReportsView.vue'), meta: { title: 'Reports · Admin' } },
        { path: 'accounts', name: 'admin-accounts', component: () => import('@/views/admin/AdminAccountsView.vue'), meta: { title: 'Accounts · Admin' } },
        { path: 'species', name: 'admin-species', component: () => import('@/views/admin/AdminSpeciesView.vue'), meta: { title: 'Species list · Admin' } },
        { path: 'featured', name: 'admin-featured', component: () => import('@/views/admin/AdminFeaturedView.vue'), meta: { title: 'Featured content · Admin' } },
      ],
    },

    // 404 inside the standard layout
    {
      path: '/:pathMatch(.*)*',
      component: AppLayout,
      children: [{ path: '', name: 'not-found', component: () => import('@/views/NotFoundView.vue'), meta: { title: 'Page not found', public: true } }],
    },
  ],
})

router.beforeEach(async (to) => {
  // Public pages don't wait for Clerk or the backend.
  if (to.meta.public) return true
  // If the backend can't be reached, treat the profile as not ready yet: the setting-up screen
  // keeps checking and says so while the API stays unreachable.
  const me = await useProfileStore()
    .load()
    .catch((): MeResponse => ({ status: 'profile-pending' }))
  return decideAccess(to, me)
})

router.afterEach((to) => {
  document.title = to.meta.title ? `${to.meta.title} · Leaf Node` : 'Leaf Node'
})

export default router
