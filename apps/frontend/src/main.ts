import './assets/main.css'

import { createApp } from 'vue'
import { createPinia } from 'pinia'
import { clerkPlugin } from '@clerk/vue'
import { shadcn } from '@clerk/ui/themes'

import App from './App.vue'
import router from './router'

const PUBLISHABLE_KEY = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY
if (!PUBLISHABLE_KEY) {
  throw new Error(
    'Missing VITE_CLERK_PUBLISHABLE_KEY. Add your key to .env.local.\nRun: 1) clerk auth login  2) clerk link  3) clerk env pull — then restart the dev server.',
  )
}

const app = createApp(App)

// Pinia and Clerk go first: the router's guard reads both.
app.use(createPinia())
app.use(clerkPlugin, {
  publishableKey: PUBLISHABLE_KEY,
  // Send users to the app's own auth pages (see router) rather than Clerk's hosted Account Portal,
  // and let Clerk navigate through Vue Router instead of doing full page loads.
  signInUrl: '/sign-in',
  signUpUrl: '/sign-up',
  // Clerk isn't handed the navigation's promise (`void`). After a sign-in or sign-up, Clerk waits
  // for its navigation to finish before publishing the new session, while the route guard waits
  // for that session to know who is signed in: awaiting each other, both would hang.
  routerPush: (to) => void router.push(to),
  routerReplace: (to) => void router.replace(to),
  // Picks up the shadcn tokens in assets/main.css, so Clerk's UI uses the Leaf Node palette. The
  // theme puts Clerk's styles in a lower CSS layer, so Tailwind classes in `elements` win.
  appearance: {
    theme: shadcn,
    elements: { headerTitle: 'font-heading text-2xl font-medium tracking-tight' },
  },
  localization: {
    signIn: { start: { title: 'Welcome back', subtitle: 'Sign in to tend your collection.' } },
    signUp: {
      start: {
        title: 'Join Leaf Node',
        subtitle: 'Catalogue your plants and trade with other collectors.',
      },
    },
  },
})
app.use(router)

app.mount('#app')
