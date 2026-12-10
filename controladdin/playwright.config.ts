import { defineConfig, devices } from '@playwright/test';

const executablePath = process.env['PLAYWRIGHT_CHROMIUM_PATH'];

export default defineConfig({
    testDir: 'e2e',
    forbidOnly: process.env['CI'] !== undefined,
    reporter: [['list']],
    use: {
        baseURL: 'http://127.0.0.1:5199',
        trace: 'off',
        launchOptions: {
            ...(executablePath === undefined ? {} : { executablePath }),
            args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
        },
    },
    projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
    webServer: {
        command: 'node scripts/build.ts --serve --port 5199',
        url: 'http://127.0.0.1:5199/index.html',
        reuseExistingServer: process.env['CI'] === undefined,
        timeout: 60_000,
    },
});
