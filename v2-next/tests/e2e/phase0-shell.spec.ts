import { test, expect } from '@playwright/test';

const PICTOGRAPHIC_RE = /\p{Extended_Pictographic}/u;

test.describe('Phase 0 Yalın Koyu visual shell', () => {
  test('renders dark surface, single-line header, shadow banner, accessible modal, and rollback-safe PWA endpoints with zero CSP/console errors', async ({
    page,
    request,
  }) => {
    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];
    const cspViolations: string[] = [];

    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        consoleErrors.push(msg.text());
      }
    });
    page.on('pageerror', (err) => {
      pageErrors.push(err.message);
    });

    await page.addInitScript(() => {
      const store: string[] = [];
      (window as unknown as { __cspViolations?: string[] }).__cspViolations = store;
      document.addEventListener('securitypolicyviolation', (e) => {
        store.push(`${e.violatedDirective}:${e.blockedURI}`);
      });
    });

    const homeResponse = await page.goto('/', { waitUntil: 'networkidle' });
    expect(homeResponse?.status()).toBe(200);

    const cspHeader = homeResponse?.headers()['content-security-policy'] ?? '';
    expect(cspHeader).toBeTruthy();
    expect(cspHeader).not.toContain('unsafe-eval');
    expect(cspHeader).not.toContain('wasm-unsafe-eval');
    expect(cspHeader).not.toMatch(/https:\/\/\*/);

    // Dark canvas surface (#0B0A14)
    const bodyBg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    expect(bodyBg).toBe('rgb(11, 10, 20)');

    // Single-line header with ÇELİK KODU
    const brand = page.locator('header').getByText('ÇELİK KODU', { exact: true });
    await expect(brand).toBeVisible();
    const brandStyle = await brand.evaluate((el) => {
      const rect = el.getBoundingClientRect();
      return {
        whiteSpace: getComputedStyle(el).whiteSpace,
        height: rect.height,
      };
    });
    expect(brandStyle.whiteSpace).toBe('nowrap');
    expect(brandStyle.height).toBeLessThanOrEqual(36);

    // Equal-height 34px right actions inside header
    const headerActions = page.locator('header [data-header-action]');
    const actionCount = await headerActions.count();
    expect(actionCount).toBeGreaterThanOrEqual(1);
    for (let i = 0; i < actionCount; i++) {
      const box = await headerActions.nth(i).boundingBox();
      expect(box?.height).toBe(34);
    }

    // Shadow read-only banner shown in default allowlist mode
    await expect(page.getByText('Salt-Okunur Doğrulama Modu')).toBeVisible();

    // Zero phone emojis anywhere in visible UI text
    const visibleText = await page.evaluate(() => document.body.innerText);
    expect(visibleText).not.toMatch(PICTOGRAPHIC_RE);

    // Zero horizontal overflow at 390x844 mobile viewport
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth
    );
    expect(overflow).toBe(true);

    // All 6 navigation tabs visible without clipping
    const nav = page.getByRole('navigation', { name: 'Ana sekmeler' });
    await expect(nav).toBeVisible();
    for (const label of ['Üretici', 'Stüdyo', 'Kütüphane', 'Geçmiş', 'Analiz', 'Profil']) {
      await expect(nav.getByRole('button', { name: label })).toBeVisible();
    }
    const navOverflow = await nav.evaluate((el) => el.scrollWidth <= el.clientWidth + 1);
    expect(navOverflow).toBe(true);

    // Hollow i info modal opens with role="dialog" and closes via ✕ button
    const infoTrigger = page.getByRole('button', { name: 'Uygulama bilgisi' });
    await expect(infoTrigger).toBeVisible();
    await infoTrigger.click();

    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    const closeBtn = dialog.getByRole('button', { name: 'Kapat' });
    await expect(closeBtn).toHaveText('✕');
    await closeBtn.click();
    await expect(dialog).toBeHidden();

    // Info modal also closes via Escape
    await infoTrigger.click();
    await expect(dialog).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();

    // PWA manifest endpoint
    const manifestRes = await request.get('/manifest.webmanifest');
    expect(manifestRes.status()).toBe(200);
    const manifest = (await manifestRes.json()) as {
      short_name?: string;
      background_color?: string;
      theme_color?: string;
      display?: string;
    };
    expect(manifest.short_name).toBe('Çelik Kodu');
    expect(manifest.background_color).toBe('#0B0A14');
    expect(manifest.theme_color).toBe('#0B0A14');
    expect(manifest.display).toBe('standalone');

    // Rollback-safe Service Worker endpoint
    const swRes = await request.get('/sw.js');
    expect(swRes.status()).toBe(200);
    const swBody = await swRes.text();
    expect(swBody).toContain("request.mode === 'navigate'");
    expect(swBody).toContain('fetch(event.request)');
    expect(swBody).toContain('celik-kodu-cache-v');

    // Collect client-side CSP violations
    const observedViolations = await page.evaluate(
      () => (window as unknown as { __cspViolations?: string[] }).__cspViolations ?? []
    );
    cspViolations.push(...observedViolations);

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
    expect(cspViolations).toEqual([]);
  });
});
