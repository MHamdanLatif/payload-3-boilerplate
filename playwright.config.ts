import { defineConfig } from '@playwright/test'

import { baseURL, databaseURL, metaAppSecret, metaGraphPort, metaVerifyToken, payloadSecret, port } from './tests/e2e/env'

const slowMo = Number(process.env.PLAYWRIGHT_SLOW_MO ?? '0')

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: false,
  retries: process.env.CI ? 1 : 0,
  timeout: 180000,
  expect: {
    timeout: 15000,
  },
  reporter: 'list',
  use: {
    baseURL,
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
    launchOptions: slowMo > 0 ? { slowMo } : undefined,
  },
  webServer: {
    command: 'node ./tests/e2e/web-server.mjs',
    url: baseURL,
    reuseExistingServer: !process.env.CI,
    stdout: 'pipe',
    stderr: 'pipe',
    env: {
      ...process.env,
      PORT: String(port),
      DATABASE_URI: databaseURL,
      DISABLE_SEARCH_SYNC: 'true',
      META_CAPI_ACCESS_TOKEN: '',
      CRM_PUSH_DISABLED: 'true',
      USE_LOCAL_SEED_MEDIA: 'true',
      PAYLOAD_SECRET: payloadSecret,
      NEXT_PUBLIC_SERVER_URL: baseURL,
      META_APP_SECRET: metaAppSecret,
      META_LEADGEN_VERIFY_TOKEN: metaVerifyToken,
      META_LEADGEN_PAGE_TOKEN: 'e2e-page-token',
      META_PAGE_ID: '',
      META_GRAPH_BASE: `http://127.0.0.1:${metaGraphPort}`,
    },
    timeout: 180000,
  },
})
