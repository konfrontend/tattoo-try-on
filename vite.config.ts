import basicSsl from '@vitejs/plugin-basic-ssl'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// HTTPS with a self-signed certificate: WebGPU needs a secure context, and the phone reaches the dev server over the LAN.
// NO_HTTPS=1 serves plain HTTP for desktop checks on localhost.
export default defineConfig({
  plugins: [react(), tailwindcss(), ...(process.env.NO_HTTPS ? [] : [basicSsl()])],
  server: { host: true },
})
