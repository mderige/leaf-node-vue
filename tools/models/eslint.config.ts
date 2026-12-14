import { defineConfig, globalIgnores } from 'eslint/config'
import tseslint from 'typescript-eslint'
import pluginVitest from '@vitest/eslint-plugin'
import skipFormatting from 'eslint-config-prettier/flat'

export default defineConfig(
  {
    name: 'model-tools/files-to-lint',
    files: ['**/*.ts'],
  },

  globalIgnores(['**/dist/**', '**/coverage/**']),

  tseslint.configs.recommended,

  {
    ...pluginVitest.configs.recommended,
    files: ['__tests__/*'],
  },

  {
    // `const { left: _, ...rest } = value` leaves a property out of a copy.
    rules: { '@typescript-eslint/no-unused-vars': ['error', { ignoreRestSiblings: true }] },
  },

  skipFormatting,
)
