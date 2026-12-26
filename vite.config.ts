import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  plugins: [react()],
  server: {
    // Playwright captures page HTML during tests. Its snapshots must not
    // trigger Vite page reloads or interrupt an in-progress circuit edit.
    watch: { ignored: ['**/.cache/**', '**/test-results/**', '**/playwright-report/**'] },
  },
  build: {
    rolldownOptions: {
      output: {
        // Cache renderer and math/geometry independently of application edits.
        codeSplitting: {
          groups: [
            { name: 'three-core', test: /three\/build\/three\.core\.js/ },
            { name: 'three-webgl', test: /three\/build\/three\.module\.js/ },
            { name: 'fiber', test: /node_modules\/@react-three\/fiber\// },
          ],
        },
      },
    },
  },
  test: {
    environment: 'node',
    include: ['{src,tests}/**/*.test.{ts,tsx}'],
  },
})
