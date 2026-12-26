import { defineConfig } from '@playwright/test'

const baseURL = process.env.PLAYWRIGHT_BASE_URL ?? 'http://127.0.0.1:5174'
const benchmark = process.env.LAB_BENCHMARK === '1'
const functional = '**/{e2e,accessibility}/**/*.spec.ts'

export default defineConfig({
  testDir: './tests',
  forbidOnly: true,
  workers: 2,
  timeout: 60_000,
  reporter: 'list',
  use: {
    baseURL,
    trace: 'retain-on-failure',
    viewport: { width: 1280, height: 720 },
  },
  projects: [
    { name: 'chromium', testMatch: functional, use: { browserName: 'chromium' } },
    { name: 'firefox', testMatch: functional, use: { browserName: 'firefox' } },
    {
      name: 'visual',
      testMatch: '**/{visual,performance}/**/*.spec.ts',
      use: {
        browserName: 'chromium',
        deviceScaleFactor: 1,
        // Headless Chromium defaults to software rasterization on Linux.
        // Opt into the host GPU only for timing runs. Report the detected renderer.
        launchOptions: benchmark ? { args: ['--enable-gpu'] } : {},
      },
    },
  ],
  webServer: process.env.PLAYWRIGHT_BASE_URL
    ? []
    : {
        command: benchmark
          ? 'npm run build && npm run preview -- --host 127.0.0.1 --port 5174 --strictPort'
          : 'npm run dev -- --host 127.0.0.1 --port 5174 --strictPort',
        url: baseURL,
      },
})
