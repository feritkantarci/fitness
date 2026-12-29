import { test, expect, type Locator, type Page } from '@playwright/test';

const PICTOGRAPHIC_RE = /\p{Extended_Pictographic}/u;

interface RuntimeMonitor {
  assertClean: () => Promise<void>;
}

async function attachRuntimeMonitors(page: Page): Promise<RuntimeMonitor> {
  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];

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

  return {
    assertClean: async () => {
      const cspViolations = await page.evaluate(
        () => (window as unknown as { __cspViolations?: string[] }).__cspViolations ?? []
      );
      expect(consoleErrors, 'unexpected console errors').toEqual([]);
      expect(pageErrors, 'unexpected page errors').toEqual([]);
      expect(cspViolations, 'unexpected CSP violations').toEqual([]);
    },
  };
}

async function assertCleanLayout(page: Page, contextLabel: string): Promise<void> {
  const metrics = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    innerWidth: window.innerWidth,
    bodyText: document.body.innerText,
  }));
  expect(
    metrics.scrollWidth <= metrics.innerWidth,
    `${contextLabel}: horizontal overflow (${metrics.scrollWidth} > ${metrics.innerWidth})`
  ).toBe(true);
  expect(metrics.bodyText, `${contextLabel}: unexpected phone emoji`).not.toMatch(PICTOGRAPHIC_RE);
}

async function assertSingleLineNowrapHeading(
  locator: Locator,
  label: string,
  maxHeight = 36
): Promise<void> {
  await expect(locator, `${label} should be visible`).toBeVisible();
  const metrics = await locator.evaluate((el) => {
    const style = getComputedStyle(el);
    const rect = el.getBoundingClientRect();
    return {
      whiteSpace: style.whiteSpace,
      height: rect.height,
    };
  });
  expect(metrics.whiteSpace, `${label} white-space must be nowrap`).toBe('nowrap');
  expect(
    metrics.height,
    `${label} height (${metrics.height}px) must stay single-line`
  ).toBeLessThanOrEqual(maxHeight);
}

async function verifyInfoModalCycle(page: Page, contextLabel: string): Promise<void> {
  const infoTrigger = page.getByRole('button', { name: 'Uygulama bilgisi' });
  await expect(infoTrigger, `${contextLabel}: InfoModal trigger`).toBeVisible();

  await infoTrigger.click();
  const dialog = page.getByRole('dialog');
  await expect(dialog, `${contextLabel}: InfoModal dialog open`).toBeVisible();
  await assertSingleLineNowrapHeading(
    dialog.getByRole('heading', { name: 'Çelik Kodu' }),
    `${contextLabel}: InfoModal heading`
  );

  const closeBtn = dialog.getByRole('button', { name: 'Kapat' });
  await expect(closeBtn).toHaveText('✕');
  await closeBtn.click();
  await expect(dialog, `${contextLabel}: InfoModal closed via ✕`).toBeHidden();

  const afterClose = await page.evaluate(() => ({
    bodyOverflow: document.body.style.overflow,
    focusedLabel: document.activeElement?.getAttribute('aria-label'),
  }));
  expect(afterClose.bodyOverflow).toBe('');
  expect(afterClose.focusedLabel).toBe('Uygulama bilgisi');

  await infoTrigger.click();
  await expect(dialog, `${contextLabel}: InfoModal re-open`).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialog, `${contextLabel}: InfoModal closed via Escape`).toBeHidden();

  const afterEscape = await page.evaluate(() => ({
    bodyOverflow: document.body.style.overflow,
    focusedLabel: document.activeElement?.getAttribute('aria-label'),
  }));
  expect(afterEscape.bodyOverflow).toBe('');
  expect(afterEscape.focusedLabel).toBe('Uygulama bilgisi');
}

const PHASE3_ROUTES = [
  {
    path: '/history',
    navLabel: 'Geçmiş',
    headerSubtitle: 'GEÇMİŞ • v2',
    gateTitle: 'Antrenman Geçmişi',
  },
  {
    path: '/analytics',
    navLabel: 'Analiz',
    headerSubtitle: 'ANALİZ • v2',
    gateTitle: 'Performans Analizi',
  },
] as const;

test.describe('Phase 3 History & Analytics Rooms', () => {
  test('/history and /analytics load with HTTP 200, single-line headings, AuthGate, InfoModal (✕ & Escape), zero overflow, zero emojis, and zero runtime errors', async ({
    page,
  }) => {
    const monitor = await attachRuntimeMonitors(page);

    for (const route of PHASE3_ROUTES) {
      const res = await page.goto(route.path, { waitUntil: 'networkidle' });
      expect(res?.status(), `GET ${route.path} should return 200`).toBe(200);

      const csp = res?.headers()['content-security-policy'] ?? '';
      expect(csp, `${route.path}: CSP header present`).toBeTruthy();
      expect(csp).not.toContain('unsafe-eval');
      expect(csp).not.toContain('wasm-unsafe-eval');
      expect(csp).not.toMatch(/https:\/\/\*/);

      // Single-line header & AuthGate headings
      await assertSingleLineNowrapHeading(
        page.locator('header').getByText('ÇELİK KODU', { exact: true }),
        `${route.path}: header brand`
      );
      await assertSingleLineNowrapHeading(
        page.locator('header').getByText(route.headerSubtitle, { exact: true }),
        `${route.path}: header subtitle`,
        28
      );
      await assertSingleLineNowrapHeading(
        page.locator('main h1'),
        `${route.path}: AuthGate h1`
      );
      await expect(page.locator('main h1')).toHaveText(route.gateTitle);

      // AuthGate unauthenticated visitor surface
      await expect(page.getByText('Salt-Okunur Doğrulama Modu')).toBeVisible();
      await expect(
        page.locator('main').getByText('Devam etmek için hesabınızla giriş yapın.')
      ).toBeVisible();
      const loginLink = page.locator('main').getByRole('link', { name: 'Giriş Yap' });
      await expect(loginLink).toBeVisible();
      await expect(loginLink).toHaveAttribute('href', '/login');

      // Bottom navigation active tab and overflow guard
      const nav = page.getByRole('navigation', { name: 'Ana sekmeler' });
      await expect(nav).toBeVisible();
      await expect(nav.getByRole('link', { name: route.navLabel })).toHaveAttribute(
        'aria-current',
        'page'
      );
      const navOverflow = await nav.evaluate((el) => el.scrollWidth <= el.clientWidth + 1);
      expect(navOverflow, `${route.path}: bottom nav clipped`).toBe(true);

      await assertCleanLayout(page, route.path);

      // InfoModal opens and closes via ✕ and Escape
      await verifyInfoModalCycle(page, route.path);
    }

    await monitor.assertClean();
  });

  test('/history and /analytics preserve legacy celik_* localStorage keys untouched', async ({
    page,
  }) => {
    const monitor = await attachRuntimeMonitors(page);

    const LEGACY_SEED: Record<string, string> = {
      celik_workout_logs: JSON.stringify([
        { id: 'legacy_w1', date: '2026-11-18', title: 'Kuvvet Seansı' },
      ]),
      celik_scale_logs: JSON.stringify([{ date: '2026-11-18', weight: 81.4 }]),
      celik_measurement_logs: JSON.stringify([{ date: '2026-11-18', waist: 82 }]),
      celik_excluded_exercises: JSON.stringify(['bw_plank']),
      celik_kodu_gemini_api_key_usr_test: 'legacy-gemini-sentinel-phase3',
      celik_garmin_watch_vault_v1_usr_test: '{"token":"legacy-watch-sentinel-phase3"}',
    };

    await page.addInitScript((seed) => {
      if (!window.sessionStorage.getItem('__e2e_phase3_legacy_seeded')) {
        for (const [key, value] of Object.entries(seed)) {
          window.localStorage.setItem(key, value);
        }
        window.sessionStorage.setItem('__e2e_phase3_legacy_seeded', '1');
      }
    }, LEGACY_SEED);

    for (const route of PHASE3_ROUTES) {
      const res = await page.goto(route.path, { waitUntil: 'networkidle' });
      expect(res?.status(), `GET ${route.path} should return 200`).toBe(200);
      await expect(page.locator('main h1')).toHaveText(route.gateTitle);

      await verifyInfoModalCycle(page, `${route.path} legacy-guard`);
      await assertCleanLayout(page, `${route.path} legacy-guard`);

      const snapshot = await page.evaluate((keys) => {
        const values: Record<string, string | null> = {};
        for (const k of keys) {
          values[k] = window.localStorage.getItem(k);
        }
        const allCelikKeys = Object.keys(window.localStorage)
          .filter((k) => k.startsWith('celik_'))
          .sort();
        return { values, allCelikKeys };
      }, Object.keys(LEGACY_SEED));

      for (const [key, expectedValue] of Object.entries(LEGACY_SEED)) {
        expect(
          snapshot.values[key],
          `${route.path}: legacy key "${key}" must remain untouched`
        ).toBe(expectedValue);
      }
      expect(snapshot.allCelikKeys).toEqual(Object.keys(LEGACY_SEED).sort());
    }

    await monitor.assertClean();
  });
});
