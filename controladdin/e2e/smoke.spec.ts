import { expect, test, type Page } from '@playwright/test';

function collectErrors(page: Page): string[] {
    const errors: string[] = [];
    page.on('console', message => {
        if (message.type() === 'error') {
            errors.push(message.text());
        }
    });
    page.on('pageerror', error => {
        errors.push(error.message);
    });
    return errors;
}

async function vehicleCount(page: Page): Promise<number> {
    const count = Number.parseInt((await page.locator('.cc-hud__counts').textContent()) ?? '', 10);
    return Number.isNaN(count) ? 0 : count;
}

test('standalone demo city renders and dispatches vehicles', async ({ page }) => {
    const errors = collectErrors(page);
    await page.goto('/index.html');
    await expect(page.locator('.cc-hud__status')).toHaveText('Demo mode');
    await expect(page.locator('canvas.cc-canvas')).toBeVisible();
    await expect(page.locator('.cc-ticker__line').first()).toBeVisible({ timeout: 15_000 });
    await expect.poll(async () => vehicleCount(page), { timeout: 15_000 }).toBeGreaterThan(0);
    await page.screenshot({ path: 'test-results/standalone.png' });
    expect(errors).toStrictEqual([]);
});

test('fake Business Central host drives the live feed', async ({ page }) => {
    const errors = collectErrors(page);
    await page.goto('/index.html?host=bc');
    await expect(page.locator('.cc-badge--live')).toBeVisible();
    await expect(page.locator('.cc-hud__status')).toHaveText('Live', { timeout: 15_000 });
    await expect(page.locator('.cc-ticker__line').first()).toBeVisible({ timeout: 20_000 });
    await expect.poll(async () => vehicleCount(page), { timeout: 15_000 }).toBeGreaterThan(0);
    await page.screenshot({ path: 'test-results/fake-bc.png' });
    expect(errors).toStrictEqual([]);
});
