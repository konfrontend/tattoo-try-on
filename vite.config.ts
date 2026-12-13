import basicSsl from '@vitejs/plugin-basic-ssl'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

// Plain HTTP is enough on localhost, which is a secure context. HTTPS=1 serves HTTPS with a self-signed certificate
// for the phone: it reaches the dev server over the LAN, where WebGPU needs HTTPS to get a secure context.
export default defineConfig({
  plugins: [react(), tailwindcss(), ...(process.env.HTTPS ? [basicSsl()] : [])],
  server: { host: true },
  test: {
    // A `.test.tsx` file renders components, so it runs in a DOM; a `.test.ts` file is logic and runs in Node.
    projects: [
      { extends: true, test: { name: 'logic', include: ['src/**/*.test.ts'] } },
      { extends: true, test: { name: 'dom', include: ['src/**/*.test.tsx'], environment: 'happy-dom', setupFiles: ['src/interface/dom-test-setup.ts'] } },
    ],
  },
})
