import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'

const proxy = { '/api': process.env.SORTVISION_PROXY || 'http://127.0.0.1:8000' }

export default defineConfig({
  plugins: [react()],
  server: { port: 5173, strictPort: true, proxy },
  preview: { port: 5173, strictPort: true, proxy },
  build: {
    chunkSizeWarningLimit: 950,
    rollupOptions: {
      output: {
        manualChunks: {
          react: ['react', 'react-dom/client'],
          charts: ['recharts'],
          animation: ['motion/react'],
          three: ['three', '@react-three/fiber', '@react-three/drei'],
        },
      },
    },
  },
  test: { include: ['src/**/*.test.ts'] },
})
