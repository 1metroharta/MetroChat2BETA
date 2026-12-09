import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

const extra = (process.env.__VITE_ADDITIONAL_SERVER_ALLOWED_HOSTS || '')
  .split(',')
  .map((h) => h.trim())
  .filter(Boolean)
const known = [
  'qxck35zhkb-3000.agent37.app',
  'pv-aa67cdc069c0-a37l-290f6364-08ff-45b1-895d-716f8e3ec9be.freebuff.site',
]

export default defineConfig({
  // Relative asset paths, so the build also works under /MetroChat2BETA/ on GitHub Pages.
  base: './',
  plugins: [react()],
  server: { port: 3000, host: '0.0.0.0', allowedHosts: [...extra, ...known] },
  preview: { port: 3000, host: '0.0.0.0', allowedHosts: true },
})
