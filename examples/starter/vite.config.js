import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [vue()],
  // Mastok ships .vue and .ts sources: keep the dev server's pre-bundler away from them.
  optimizeDeps: { exclude: ['mastok'] },
})
