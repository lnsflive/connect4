import { defineConfig, loadEnv } from 'vite'
import vue from '@vitejs/plugin-vue'

export default defineConfig(({ mode }) => {
  const { APP_BASE_PATH, BUILD_OUTPUT } = loadEnv(mode, process.cwd(), ['APP_BASE_PATH', 'BUILD_OUTPUT'])
  return {
    base: APP_BASE_PATH || '/',
    build: { outDir: BUILD_OUTPUT || 'dist' },
    plugins: [vue()],
  }
})
