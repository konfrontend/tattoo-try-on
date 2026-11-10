import basicSsl from '@vitejs/plugin-basic-ssl'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// HTTPS with a self-signed certificate: the phone needs a secure context for getUserMedia.
// NO_HTTPS=1 serves plain HTTP for desktop checks on localhost.
export default defineConfig({
  plugins: [react(), ...(process.env.NO_HTTPS ? [] : [basicSsl()])],
  server: { host: true },
})
