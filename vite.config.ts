import basicSsl from '@vitejs/plugin-basic-ssl'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import type { Plugin } from 'vite'
import { defineConfig } from 'vitest/config'

/** Sleeve's bundle loads Special Elite from Google Fonts. The app serves the font itself, and the vendored file is never edited, so the import is dropped from the built stylesheet. */
const dropSleeveFontImport: Plugin = {
  name: 'drop-sleeve-font-import',
  transform(code, id) {
    if (id.endsWith('/interface/look.css')) return code.replace(/@import url\(['"]?https:\/\/fonts\.googleapis\.com[^;]*;/, '')
  },
}

// HTTPS with a self-signed certificate: WebGPU needs a secure context, and the phone reaches the dev server over the LAN.
// NO_HTTPS=1 serves plain HTTP for desktop checks on localhost.
export default defineConfig({
  plugins: [react(), tailwindcss(), dropSleeveFontImport, ...(process.env.NO_HTTPS ? [] : [basicSsl()])],
  server: { host: true },
  test: {
    // A `.test.tsx` file renders components, so it runs in a DOM; a `.test.ts` file is logic and runs in Node.
    projects: [
      { extends: true, test: { name: 'logic', include: ['src/**/*.test.ts'] } },
      { extends: true, test: { name: 'dom', include: ['src/**/*.test.tsx'], environment: 'happy-dom', setupFiles: ['src/interface/dom-test-setup.ts'] } },
    ],
  },
})
