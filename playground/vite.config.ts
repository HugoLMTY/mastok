import vue from '@vitejs/plugin-vue'
import anubis from 'anubis-ui'
import { defineConfig } from 'vite'

export default defineConfig({
  base: './',
  plugins: [anubis.plugin, vue()],
  // Mastok ships .vue files: Vite must not try to pre-bundle them with esbuild.
  optimizeDeps: { exclude: ['mastok'] },
  server: { host: '0.0.0.0', port: 5199 },
})
