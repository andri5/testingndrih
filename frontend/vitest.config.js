import { defineConfig, mergeConfig } from 'vite'
import viteConfig from './vite.config.js'

// Vitest config — reuses Vite config (React plugin, aliases) and adds unit-test settings.
// Playwright E2E specs live in ./e2e and must NOT be collected by Vitest.
export default mergeConfig(
  viteConfig,
  defineConfig({
    test: {
      environment: 'jsdom',
      globals: true,
      setupFiles: ['./src/test/setup.js'],
      include: ['src/**/*.{test,spec}.{js,jsx}'],
      exclude: ['node_modules/**', 'dist/**', 'e2e/**', 'playwright-report/**', 'test-results/**'],
      coverage: {
        provider: 'v8',
        all: false,
        include: ['src/**/*.{js,jsx}'],
        exclude: ['src/**/__tests__/**', 'src/test/**'],
        reporter: ['text', 'lcov', 'html'],
      },
    },
  })
)
