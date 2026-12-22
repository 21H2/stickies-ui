import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
export default defineConfig({
  plugins: [react()],
  publicDir: 'demo/public',
  build: { outDir: 'site', manifest: true, assetsInlineLimit: 0 },
  base: '/',
})
