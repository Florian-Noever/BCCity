import { defineConfig, devices } from '@playwright/test';

const executablePath = process.env['PLAYWRIGHT_CHROMIUM_PATH'];
const isCi = process.env['CI'] !== undefined;

export default defineConfig({
    testDir: 'e2e',
    timeout: isCi ? 60_000 : 30_000,
    forbidOnly: isCi,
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
        reuseExistingServer: !isCi,
        timeout: 60_000,
    },
});
