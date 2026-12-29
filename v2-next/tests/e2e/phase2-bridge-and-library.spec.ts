import { test, expect, type Page } from '@playwright/test';

const PICTOGRAPHIC_RE = /\p{Extended_Pictographic}/u;

const ADMIN_EDIT_CHUNK_MARKERS = [
  'Kütüphane Grubu',
  'Gerekli Ekipmanlar',
  'Ana Kas Grupları',
  'Yardımcı Kas Grupları',
  'En az bir ekipman seçilmelidir.',
  'En az bir ana kas grubu seçilmelidir.',
  'AdminExerciseEditModal',
] as const;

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

test.describe('Phase 2 Cloud Bridge & Library Room', () => {
  test('Route Handler smoke checks enforce auth, watch token, and status contracts', async ({
    request,
  }) => {
    const aiStatusRes = await request.get('/api/tredict/ai-status');
    expect(aiStatusRes.status()).toBe(200);
    const aiStatusBody = (await aiStatusRes.json()) as Record<string, unknown>;
    expect(aiStatusBody.ok).toBe(true);
    expect(typeof aiStatusBody.configured).toBe('boolean');

    const healthRes = await request.get('/api/tredict/health');
    expect(healthRes.status()).toBe(401);
    const healthBody = (await healthRes.json()) as Record<string, unknown>;
    expect(healthBody.ok).toBe(false);
    expect(healthBody.reason).toBe('missing_token');

    const aiGenRes = await request.post('/api/tredict/ai-generate', {
      data: { prompt: 'Test antrenman önerisi' },
    });
    expect(aiGenRes.status()).toBe(401);
    const aiGenBody = (await aiGenRes.json()) as Record<string, unknown>;
    expect(aiGenBody.ok).toBe(false);

    const pushRes = await request.post('/api/tredict/push-workout', {
      data: { workouts: [] },
    });
    expect(pushRes.status()).toBe(401);
    const pushBody = (await pushRes.json()) as Record<string, unknown>;
    expect(pushBody.ok).toBe(false);
  });

  test('/library renders 6 cards, switches Fitness/Fonksiyonel/Kardiyo/Programlar, inspects classic drawer, and isolates admin chunk', async ({
    page,
  }) => {
    const monitor = await attachRuntimeMonitors(page);
    const chunkBodyPromises: Array<Promise<{ url: string; body: string } | null>> = [];

    page.on('response', (response) => {
      const url = response.url();
      if (response.status() !== 200) return;
      if (!url.includes('/_next/static/') || !url.endsWith('.js')) return;

      chunkBodyPromises.push(
        response
          .text()
          .then((body) => ({ url, body }))
          .catch(() => null)
      );
    });

    const res = await page.goto('/library', { waitUntil: 'load' });
    expect(res?.status()).toBe(200);

    await expect(page.locator('main h1')).toHaveText('Egzersiz Kütüphanesi');
    await expect(page.locator('article[data-lib-ex-id]')).toHaveCount(6);
    await expect(page.locator('[data-lib-edit-btn]')).toHaveCount(0);
    await assertCleanLayout(page, '/library (Fitness page 1)');

    // Switch Fitness -> Fonksiyonel -> Kardiyo -> Programlar
    const tablist = page.getByRole('tablist', { name: 'Kütüphane bölümleri' });

    const functionalTab = tablist.getByRole('tab', { name: 'Fonksiyonel' });
    await functionalTab.click();
    await expect(functionalTab).toHaveAttribute('aria-selected', 'true');
    const functionalCount = await page.locator('article[data-lib-ex-id]').count();
    expect(functionalCount).toBeGreaterThan(0);
    expect(functionalCount).toBeLessThanOrEqual(6);
    await assertCleanLayout(page, '/library (Fonksiyonel)');

    const cardioTab = tablist.getByRole('tab', { name: 'Kardiyo' });
    await cardioTab.click();
    await expect(cardioTab).toHaveAttribute('aria-selected', 'true');
    const cardioCount = await page.locator('article[data-lib-ex-id]').count();
    expect(cardioCount).toBeGreaterThan(0);
    expect(cardioCount).toBeLessThanOrEqual(6);
    await assertCleanLayout(page, '/library (Kardiyo)');

    const programsTab = tablist.getByRole('tab', { name: 'Programlar' });
    await programsTab.click();
    await expect(programsTab).toHaveAttribute('aria-selected', 'true');

    const classicCard = page.getByTestId('lib-prog-card-celik_kodu_day1');
    await expect(classicCard).toBeVisible();
    await classicCard.getByRole('button', { name: 'Göster' }).click();

    const classicDrawer = page.getByTestId('lib-prog-drawer-celik_kodu_day1');
    await expect(classicDrawer).toBeVisible();
    await expect(classicDrawer.getByRole('button', { name: 'Farklı Kaydet' })).toBeVisible();
    await expect(classicDrawer.getByRole('button', { name: 'Üstüne Yaz' })).toHaveCount(0);
    await assertCleanLayout(page, '/library (Programlar flush drawer)');

    // Verify lazy admin chunk was never downloaded for unauthenticated visitor
    await expect(page.locator('[data-lib-edit-btn]')).toHaveCount(0);
    const chunks = (await Promise.all(chunkBodyPromises)).filter(
      (entry): entry is { url: string; body: string } => entry !== null && entry.body.length > 0
    );
    expect(chunks.length, 'should intercept Next.js static JS chunks').toBeGreaterThan(0);

    for (const chunk of chunks) {
      for (const marker of ADMIN_EDIT_CHUNK_MARKERS) {
        expect(
          chunk.body.includes(marker),
          `chunk ${chunk.url} must not contain lazy AdminExerciseEditModal marker "${marker}"`
        ).toBe(false);
      }
    }

    await monitor.assertClean();
  });

  test('/library searches bench, opens/closes ExerciseDetailModal via ✕ & Escape, and hides/unhides locally without mutating legacy celik_* keys', async ({
    page,
  }) => {
    const monitor = await attachRuntimeMonitors(page);

    const LEGACY_EXCLUDED_KEY = 'celik_excluded_exercises';
    const LEGACY_EXCLUDED_VAL = JSON.stringify(['bw_plank']);
    const LEGACY_GEMINI_KEY = 'celik_kodu_gemini_api_key_usr_test';
    const LEGACY_GEMINI_VAL = 'legacy-gemini-sentinel-phase2';

    await page.addInitScript(
      ({ exKey, exVal, gKey, gVal }) => {
        if (!window.sessionStorage.getItem('__e2e_phase2_legacy_seeded')) {
          window.localStorage.setItem(exKey, exVal);
          window.localStorage.setItem(gKey, gVal);
          window.sessionStorage.setItem('__e2e_phase2_legacy_seeded', '1');
        }
      },
      {
        exKey: LEGACY_EXCLUDED_KEY,
        exVal: LEGACY_EXCLUDED_VAL,
        gKey: LEGACY_GEMINI_KEY,
        gVal: LEGACY_GEMINI_VAL,
      }
    );

    const res = await page.goto('/library', { waitUntil: 'load' });
    expect(res?.status()).toBe(200);

    // Search for "bench"
    const searchInput = page.getByRole('searchbox', { name: 'Egzersiz ara' });
    await searchInput.fill('bench');

    const benchCard = page.locator('article[data-lib-ex-id="bb_bench_press"]');
    await expect(benchCard).toBeVisible();
    await expect(page.locator('article[data-lib-ex-id]')).toHaveCount(5);

    // Open ExerciseDetailModal and close via ✕
    await benchCard.getByRole('button', { name: 'Barbell Bench formunu aç' }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await expect(dialog.getByRole('heading', { name: 'Barbell Bench' })).toBeVisible();

    const closeBtn = dialog.getByRole('button', { name: 'Kapat' });
    await expect(closeBtn).toHaveText('✕');
    await closeBtn.click();
    await expect(dialog).toBeHidden();

    // Re-open via info button and close via Escape
    await benchCard.getByRole('button', { name: 'Barbell Bench detayı' }).click();
    await expect(dialog).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();

    // Hide Barbell Bench locally
    await benchCard.getByRole('button', { name: 'Gizle' }).click();
    await expect(benchCard).toHaveCount(0);

    // Switch to Gizlenenler and unhide Barbell Bench
    const hiddenFilterBtn = page.getByRole('button', { name: /Gizlenenler/ });
    await hiddenFilterBtn.click();
    await expect(benchCard).toBeVisible();
    await benchCard.getByRole('button', { name: 'Geri Al' }).click();
    await expect(benchCard).toHaveCount(0);

    // Exit Gizlenenler and confirm Barbell Bench is restored
    await hiddenFilterBtn.click();
    await expect(benchCard).toBeVisible();

    // Verify legacy celik_* keys were never mutated or deleted
    const stored = await page.evaluate(
      ({ exKey, gKey }) => ({
        excludedLegacy: window.localStorage.getItem(exKey),
        geminiLegacy: window.localStorage.getItem(gKey),
        v2GuestExcluded: window.localStorage.getItem('v2:excluded_exercises:guest'),
      }),
      { exKey: LEGACY_EXCLUDED_KEY, gKey: LEGACY_GEMINI_KEY }
    );

    expect(stored.excludedLegacy).toBe(LEGACY_EXCLUDED_VAL);
    expect(stored.geminiLegacy).toBe(LEGACY_GEMINI_VAL);
    expect(stored.v2GuestExcluded).toBe(JSON.stringify(['bw_plank']));

    await assertCleanLayout(page, '/library (search & hide/unhide)');
    await monitor.assertClean();
  });
});
