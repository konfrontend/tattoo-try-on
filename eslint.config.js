import js from '@eslint/js'
import { defineConfig, globalIgnores } from 'eslint/config'
import globals from 'globals'
import reactHooks from 'eslint-plugin-react-hooks'
import tseslint from 'typescript-eslint'

export default defineConfig([
  globalIgnores(['dist', '.claude']),
  js.configs.recommended,
  tseslint.configs.recommended,
  reactHooks.configs.flat.recommended,
  {
    files: ['src/**/*.{ts,tsx}'],
    languageOptions: { globals: globals.browser },
  },
  {
    files: ['*.{js,ts}'],
    languageOptions: { globals: globals.node },
  },
  {
    // The Try-on stays free of React, the Interface, Available Designs and the Body set, so it can move to another site.
    files: ['src/try-on/**'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            { group: ['react', 'react/*', 'react-dom', 'react-dom/*'], message: 'The Try-on module is framework-free.' },
            {
              group: ['**/interface', '**/interface/**', '**/designs', '**/designs/**', '**/body-set', '**/body-set/**'],
              message: 'The Try-on module may not import the Interface, the Designs module or the Body set module.',
            },
          ],
        },
      ],
    },
  },
])
