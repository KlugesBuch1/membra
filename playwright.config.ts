import { defineConfig } from "@playwright/test";
import { sessionFor } from "./server/auth.mjs";

const password = "e2e-password";

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  retries: process.env.CI ? 2 : 0,
  reporter: "list",
  use: {
    baseURL: "http://127.0.0.1:8787",
    viewport: { width: 390, height: 844 },
    trace: "retain-on-failure",
    storageState: {
      cookies: [
        {
          name: "ryuk_session",
          value: sessionFor(password),
          domain: "127.0.0.1",
          path: "/",
          expires: -1,
          httpOnly: true,
          secure: false,
          sameSite: "Strict",
        },
      ],
      origins: [],
    },
  },
  webServer: {
    command: "npm run build && npm start",
    url: "http://127.0.0.1:8787/api/health",
    env: { RYUK_PASSWORD: password },
    reuseExistingServer: !process.env.CI,
    timeout: 120000,
  },
});
