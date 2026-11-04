import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// La política de seguridad (CSP) solo se inyecta en producción: el servidor de
// desarrollo de Vite necesita scripts en línea y websockets.
const CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data:",
  "font-src 'self'",
  "connect-src 'self' https://api.github.com https://raw.githubusercontent.com",
  "worker-src 'self'",
  "manifest-src 'self'",
  "base-uri 'none'",
  "form-action 'none'",
  "object-src 'none'",
].join('; ')

const csp = () => ({
  name: 'inyectar-csp',
  apply: 'build',
  transformIndexHtml: (html) => ({
    html,
    tags: [{ tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: CSP }, injectTo: 'head-prepend' }],
  }),
})

export default defineConfig({
  base: './',
  plugins: [react(), csp()],
  build: { target: 'es2022', sourcemap: false },
})
