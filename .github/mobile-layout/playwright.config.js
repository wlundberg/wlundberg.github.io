const { defineConfig } = require('@playwright/test');

const port = 4173;
const baseURL = 'http://127.0.0.1:' + port;

module.exports = defineConfig({
  forbidOnly: true,
  workers: 2,
  reporter: 'list',
  webServer: {
    command: 'python3 serve.py ' + port,
    url: baseURL,
    stderr: 'ignore',
  },
  use: {
    baseURL,
    colorScheme: 'light',
    reducedMotion: 'reduce',
    screenshot: { mode: 'only-on-failure', fullPage: true },
  },
  projects: [
    { name: 'chromium', use: { browserName: 'chromium' } },
    { name: 'webkit', use: { browserName: 'webkit' } },
    { name: 'firefox', use: { browserName: 'firefox' } },
  ],
});
