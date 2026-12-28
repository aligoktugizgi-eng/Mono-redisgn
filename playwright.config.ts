import { defineConfig } from "@playwright/test";

const port = 3210;
// BASE=http://localhost:3000 npm test: against a site that is already running.
const baseURL = process.env.BASE ?? `http://localhost:${port}`;

export default defineConfig({
  testDir: "tests",
  outputDir: "tests/results",
  fullyParallel: true,
  reporter: "list",
  use: {
    baseURL,
    // Cloud sessions bring their own browser. Everywhere else the installed Chrome is used.
    channel: process.env.PLAYWRIGHT_BROWSERS_PATH ? undefined : "chrome",
    // Without 3D, as on computers without a graphics card: these tests are about content and behaviour.
    launchOptions: { args: ["--disable-3d-apis"] },
  },
  projects: [
    { name: "phone", use: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true } },
    { name: "laptop", use: { viewport: { width: 1440, height: 900 } } },
  ],
  webServer: process.env.BASE ? undefined : { command: `npm start -- -p ${port}`, url: baseURL, reuseExistingServer: true },
});
