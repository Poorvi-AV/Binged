import { expect, test } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const VIEWPORTS = [
  { name: '320px', width: 320, height: 568 },
  { name: '390px', width: 390, height: 844 },
  { name: '768px', width: 768, height: 1024 },
  { name: '1440px', width: 1440, height: 900 },
];

test.describe('Binged public smoke & accessibility checks', () => {
  for (const vp of VIEWPORTS) {
    test(`login page renders without horizontal scroll or serious axe issues at ${vp.name}`, async ({
      page,
    }) => {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto('#/login');

      await expect(
        page.getByRole('heading', { name: 'Binged', level: 1 })
      ).toBeVisible();
      await expect(page).toHaveTitle('Sign in - Binged');

      const hasHorizontalScroll = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth
      );
      expect(hasHorizontalScroll).toBe(false);

      const results = await new AxeBuilder({ page }).analyze();
      const seriousOrCritical = results.violations.filter(
        (v) => v.impact === 'serious' || v.impact === 'critical'
      );
      expect(seriousOrCritical).toEqual([]);
    });
  }

  test('protected route redirects to login', async ({ page }) => {
    await page.goto('#/stats');
    await expect(page).toHaveURL(/#\/login$/);
    await expect(
      page.getByRole('heading', { name: 'Binged', level: 1 })
    ).toBeVisible();
  });

  test('unknown route renders 404 page without serious axe issues', async ({
    page,
  }) => {
    await page.goto('#/this-route-does-not-exist');
    await expect(
      page.getByRole('heading', { name: 'Page not found', level: 1 })
    ).toBeVisible();
    await expect(page).toHaveTitle('Page not found - Binged');

    const results = await new AxeBuilder({ page }).analyze();
    const seriousOrCritical = results.violations.filter(
      (v) => v.impact === 'serious' || v.impact === 'critical'
    );
    expect(seriousOrCritical).toEqual([]);
  });
});
