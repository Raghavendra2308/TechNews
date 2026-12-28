import { cpSync, existsSync } from 'node:fs'
import { readFile, stat } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig, type Plugin } from 'vitest/config'

const rootDir = path.dirname(fileURLToPath(import.meta.url))
const categoryImagesDir = path.resolve(rootDir, '../server/public/images/categories')

const CONTENT_TYPES: Record<string, string> = {
  '.webp': 'image/webp',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
}

/**
 * The category fallback images live in the legacy `server/public` tree.
 * They are plain static assets (no backend calls), so instead of duplicating
 * 26 MB / 190 files into this project they are served from that folder in dev
 * and copied into the production bundle at build time.
 */
const serveCategoryImages = (): Plugin => ({
  name: 'starktechfeed-category-images',
  configureServer(server) {
    server.middlewares.use(
      '/images/categories',
      async (request, response, next) => {
        try {
          const requestPath = decodeURIComponent(
            (request.url ?? '').split('?')[0] ?? '',
          )
          if (requestPath.includes('..')) {
            response.statusCode = 400
            response.end()
            return
          }
          const filePath = path.join(categoryImagesDir, requestPath)
          const info = await stat(filePath)
          if (!info.isFile()) {
            response.statusCode = 404
            response.end()
            return
          }
          response.setHeader('Content-Type', CONTENT_TYPES[path.extname(filePath).toLowerCase()] ?? 'application/octet-stream')
          response.setHeader('Cache-Control', 'public, max-age=604800')
          response.end(await readFile(filePath))
        } catch {
          next()
        }
      },
    )
  },
  closeBundle() {
    if (!existsSync(categoryImagesDir)) return
    cpSync(categoryImagesDir, path.resolve(rootDir, 'dist/images/categories'), {
      recursive: true,
    })
  },
})

export default defineConfig({
  plugins: [react(), tailwindcss(), serveCategoryImages()],
  server: {
    port: 5173,
    strictPort: true,
  },
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    setupFiles: ['tests/setup.ts'],
  },
})
