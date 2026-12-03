import { test, expect } from '@playwright/test';

test.describe('content correctness', () => {
  test('landing leads with the outcome, not an inventory', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('.landing-headline')).toHaveText('Review AI-written code before it merges.');
  });

  test('landing does not repeat the retired counts', async ({ page }) => {
    await page.goto('/');
    const body = await page.locator('body').innerText();

    expect(body).not.toContain('36 skills');
    expect(body).not.toContain('36 on-demand skills');
    expect(body).not.toContain('19 commands');
    expect(body).not.toContain('28 on-demand skills');
    expect(body).not.toContain('Seven agents');
  });

  test('landing offers the agentic install beside the install command', async ({ page }) => {
    await page.goto('/');
    const link = page.getByRole('link', { name: /let an agent install it/i });
    await expect(link).toBeVisible();
    await expect(link).toHaveAttribute('href', '/getting-started/');
  });

  test('getting-started leads with the agentic install tab', async ({ page }) => {
    await page.goto('/getting-started/');
    const tabs = page.getByRole('tab');
    await expect(tabs).toHaveCount(2);
    await expect(tabs.nth(0)).toHaveText(/Let an agent install it/);
    await expect(tabs.nth(0)).toHaveAttribute('aria-selected', 'true');
    await expect(tabs.nth(1)).toHaveText(/Manual install/);

    // The visible panel is the agentic one; the manual commands live behind tab 2.
    await expect(page.getByRole('tabpanel')).toContainText('npx agents-opencode --project .');
    await tabs.nth(1).click();
    await expect(tabs.nth(1)).toHaveAttribute('aria-selected', 'true');
    await expect(page.getByRole('tabpanel')).toContainText('npx agents-opencode --global');
  });

  test('the review stage does not claim the agent blocks merges', async ({ page }) => {
    await page.goto('/');
    const body = await page.locator('body').innerText();
    expect(body).not.toContain('blocks bad merges');
    expect(body.toLowerCase()).toContain('reports findings');
  });

  test('getting-started carries the copy-paste agent prompt', async ({ page }) => {
    await page.goto('/getting-started/');
    const panel = page.getByRole('tabpanel');

    await expect(panel).toContainText('Install the OpenCode agents pack in this session');
    await expect(panel).toContainText('npx agents-opencode --status');
  });

  test('the measure page says CI metrics are planned, not shipped', async ({ page }) => {
    await page.goto('/measure/');
    const main = page.locator('main');
    await expect(main).toContainText('records no metrics');
    await expect(main).toContainText('#193');
  });

  test('llms.txt is served and names the install command', async ({ request }) => {
    const res = await request.get('/llms.txt');
    expect(res.status()).toBe(200);
    const text = await res.text();
    expect(text).toContain('npx agents-opencode --global');
    expect(text).toContain('10 skills');
  });
});
