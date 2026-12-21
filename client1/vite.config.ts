import { cpSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'

const copyCategoryFallbackImages = (): Plugin => ({
  name: 'copy-category-fallback-images',
  apply: 'build',
  closeBundle() {
    const source = fileURLToPath(
      new URL('../server/public/images/categories', import.meta.url),
    )
    const destination = fileURLToPath(
      new URL('./dist/images/categories', import.meta.url),
    )
    cpSync(source, destination, { recursive: true })
  },
})

export default defineConfig({
  plugins: [react(), tailwindcss(), copyCategoryFallbackImages()],
  server: {
    port: 5173,
    strictPort: true,
    proxy: {
      '/api': {
        target: 'http://localhost:3000',
        changeOrigin: true,
      },
      '/images': {
        target: 'http://localhost:3000',
        changeOrigin: true,
      },
    },
  },
})
