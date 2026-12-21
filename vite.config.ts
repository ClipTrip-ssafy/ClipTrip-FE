import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [vue()],
  server: {
    // 백엔드 기본 CLIPTRIP_FRONTEND_ORIGIN(http://localhost:5173)과 맞춘다.
    port: 5173,
    strictPort: true,
  },
})
