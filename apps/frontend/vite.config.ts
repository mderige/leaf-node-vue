import { fileURLToPath, URL } from 'node:url'

import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import templateCompilerOptions from '@tresjs/core/template-compiler-options'
import tailwindcss from '@tailwindcss/vite'
import vueDevTools from 'vite-plugin-vue-devtools'
import { modelsCheck } from './build/modelsCheck.ts'
import { sceneChunkGuard } from './build/sceneChunkGuard.ts'

// The frontend calls the API on its own origin (`/api/...`); locally, Vite forwards those
// requests to the backend (`npm run dev:backend`, port 3000).
const apiProxy = { '/api': 'http://localhost:3000' }

// https://vite.dev/config/
export default defineConfig({
  // TresJS's <Tres…> tags are Three.js objects, not Vue components or HTML elements.
  plugins: [
    vue({ ...templateCompilerOptions }),
    tailwindcss(),
    vueDevTools(),
    sceneChunkGuard(),
    modelsCheck(),
  ],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  server: { proxy: apiProxy },
  preview: { proxy: apiProxy },
})
