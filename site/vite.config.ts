import { fileURLToPath } from 'node:url'
import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vite'

const here = (path: string) => fileURLToPath(new URL(path, import.meta.url))

// The site reads mastok's own sources and the playground's scenes: nothing to pack or to copy.
export default defineConfig({
  base: './',
  plugins: [vue()],
  resolve: {
    alias: [
      { find: /^mastok$/, replacement: here('../src/index.ts') },
      { find: /^mastok\/([a-z]+)$/, replacement: here('../src') + '/$1/index.ts' },
      { find: /^@pg\//, replacement: here('../playground/src') + '/' },
    ],
    // Those files sit outside this folder: always take these packages from here.
    dedupe: ['vue', 'gesture-os', '@lucide/vue'],
  },
  // Found up front, so a first visit in dev never reloads halfway.
  optimizeDeps: { include: ['vue', '@lucide/vue', 'gesture-os', 'gesture-os/apps', 'gesture-os/apps/vue', 'gesture-os/drag', 'gesture-os/grid', 'gesture-os/hands', 'gesture-os/home', 'gesture-os/home/vue', 'gesture-os/layout', 'gesture-os/layout/vue', 'gesture-os/pages', 'gesture-os/pages/vue', 'gesture-os/panels', 'gesture-os/panels/vue', 'gesture-os/presence', 'gesture-os/space', 'gesture-os/transport'] },
  css: { preprocessorOptions: { scss: { loadPaths: [here('../playground/src/css')] } } },
  server: { port: 5198, fs: { allow: [here('..')] } },
  build: { rollupOptions: { input: { index: here('index.html'), stage: here('stage.html'), discover: here('discover/index.html') } } },
})
