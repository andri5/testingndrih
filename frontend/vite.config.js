import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  resolve: {
    dedupe: ['react', 'react-dom'],
  },
  server: {
    port: 3001,
    host: '0.0.0.0',
    proxy: {
      '/api': {
        target: process.env.VITE_API_URL || 'http://localhost:5001',
        changeOrigin: true,
        secure: false,
        bypass(req) {
          const path = req.url || ''
          // Proxy only /api/... endpoints, not SPA routes like /api-testing
          if (!path.startsWith('/api/')) {
            return path
          }
        },
      }
    }
  },
  appType: 'spa',
  build: {
    // Vite 8 (LightningCSS/rolldown) expects lowercase esbuild targets.
    target: 'es2020',
    outDir: 'dist',
    sourcemap: false,
  }
})
