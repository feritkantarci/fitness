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

test.describe('Phase 5 Workout & Studio Room', () => {
  test('cross-room flow / -> /workout renders active session, activates Dinlenme timer, enforces Shadow Mode in WatchSyncModal, and finishes locally', async ({
    page,
  }) => {
    const monitor = await attachRuntimeMonitors(page);

    const res = await page.goto('/', { waitUntil: 'networkidle' });
    expect(res?.status(), 'GET / should return 200').toBe(200);

    // 1. Generate workout in / and transition cleanly via Antrenmanı Başlat
    await page.getByRole('button', { name: 'Program Oluştur' }).click();
    const outputSection = page.getByTestId('generated-workout-output');
    await expect(outputSection).toBeVisible();
    const generatedTitle = (await outputSection.locator('h2').innerText()).trim();
    expect(generatedTitle.length).toBeGreaterThan(0);

    await outputSection.getByRole('button', { name: 'Antrenmanı Başlat' }).click();
    await page.waitForURL('**/workout');

    // 2. Verify /workout active session, nowrap headings, nav active state, zero overflow/emojis
    const activeCard = page.locator('[data-testid^="workout-exercise-card-"]').first();
    await expect(activeCard).toBeVisible();

    await assertSingleLineNowrapHeading(
      page.locator('header').getByText('ÇELİK KODU', { exact: true }),
      '/workout: header brand'
    );
    await assertSingleLineNowrapHeading(
      page.locator('header').getByText('STÜDYO • v2', { exact: true }),
      '/workout: header subtitle',
      28
    );
    await assertSingleLineNowrapHeading(page.locator('main h1'), '/workout: active session h1');
    await expect(page.locator('main h1')).toHaveText(generatedTitle);

    const nav = page.getByRole('navigation', { name: 'Ana sekmeler' });
    await expect(nav).toBeVisible();
    await expect(nav.getByRole('link', { name: 'Stüdyo' })).toHaveAttribute(
      'aria-current',
      'page'
    );
    const navOverflow = await nav.evaluate((el) => el.scrollWidth <= el.clientWidth + 1);
    expect(navOverflow, '/workout: bottom nav clipped').toBe(true);

    await expect(page.getByText('Salt-Okunur Doğrulama Modu')).toBeVisible();
    await assertCleanLayout(page, '/workout (active session)');

    // 3. Complete a set and verify Dinlenme rest timer activates
    // (In superset mode A1 has 0s transition rest and auto-advances to A2, which starts round rest)
    await activeCard.getByRole('button', { name: 'Set 1 Tamamla' }).click();
    const restRegion = page.getByRole('region', { name: 'Dinlenme Sayacı' });
    if (!(await restRegion.isVisible())) {
      await page
        .locator('[data-testid^="workout-exercise-card-"]')
        .first()
        .getByRole('button', { name: 'Set 1 Tamamla' })
        .click();
    }
    await expect(restRegion).toBeVisible();
    await expect(restRegion.getByText('Dinlenme', { exact: true })).toBeVisible();
    await expect(restRegion.getByText(/^\d{2}:\d{2}$/)).toBeVisible();
    await assertCleanLayout(page, '/workout (rest timer active)');

    // 4. Open Saat Senkronu modal -> verify disabled in Shadow Mode & close via Escape and ✕
    await page.getByRole('button', { name: 'Saat Senkronu' }).click();
    const watchDialog = page.getByRole('dialog', { name: 'Saat Senkronu' });
    await expect(watchDialog).toBeVisible();
    await assertSingleLineNowrapHeading(
      watchDialog.locator('h2'),
      '/workout: WatchSyncModal heading'
    );
    await expect(watchDialog.getByRole('button', { name: 'Saate Gönder' })).toBeDisabled();
    await expect(watchDialog.getByRole('button', { name: 'Saatten Çek' })).toBeDisabled();
    await assertCleanLayout(page, '/workout (WatchSyncModal open)');

    await page.keyboard.press('Escape');
    await expect(watchDialog).toBeHidden();

    await page.getByRole('button', { name: 'Saat Senkronu' }).click();
    await expect(watchDialog).toBeVisible();
    await watchDialog.getByRole('button', { name: 'Kapat' }).click();
    await expect(watchDialog).toBeHidden();

    // 5. Finish workout -> verify local completion state & Shadow Mode protection
    await page.getByRole('button', { name: 'Antrenmanı Bitir' }).click();
    const finishDialog = page.getByRole('dialog', { name: 'Antrenmanı Tamamla' });
    await expect(finishDialog).toBeVisible();
    await assertSingleLineNowrapHeading(
      finishDialog.locator('h2'),
      '/workout: FinishWorkoutModal heading'
    );
    await assertCleanLayout(page, '/workout (FinishWorkoutModal open)');

    await finishDialog.getByRole('button', { name: 'Kaydet ve Bitir' }).click();
    await expect(finishDialog).toBeHidden();

    await assertSingleLineNowrapHeading(
      page.locator('main h1'),
      '/workout: completion summary h1'
    );
    await expect(page.locator('main h1')).toHaveText('Antrenman Tamamlandı');
    await expect(page.getByText('Salt-Okunur Doğrulama Modu')).toBeVisible();

    const storageState = await page.evaluate(() => ({
      activeDraft: window.localStorage.getItem('v2:active_workout:guest'),
      clearedFlag: window.localStorage.getItem('v2:active_workout_cleared:guest'),
      historyRaw: window.localStorage.getItem('v2:history:guest'),
    }));
    expect(storageState.activeDraft).toBeNull();
    expect(storageState.clearedFlag).toBe('1');
    expect(storageState.historyRaw).toBeTruthy();
    const historyParsed = JSON.parse(storageState.historyRaw || '[]') as Array<{
      program?: string;
      totalSetsCompleted?: number;
    }>;
    expect(Array.isArray(historyParsed)).toBe(true);
    expect(historyParsed.length).toBe(1);
    expect(historyParsed[0]?.program).toBe(generatedTitle);
    expect(Number(historyParsed[0]?.totalSetsCompleted)).toBeGreaterThanOrEqual(1);

    await assertCleanLayout(page, '/workout (completion summary)');
    await monitor.assertClean();
  });

  test('/workout starts Kendi Programını Kur, opens/closes InfoModal cleanly, reloads cleanly after clearing v2: draft, and leaves legacy celik_* keys untouched', async ({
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
      celik_kodu_gemini_api_key_usr_test: 'legacy-gemini-sentinel-phase5',
      celik_garmin_watch_vault_v1_usr_test: '{"token":"legacy-watch-sentinel-phase5"}',
    };

    await page.addInitScript((seed) => {
      if (!window.sessionStorage.getItem('__e2e_phase5_legacy_seeded')) {
        for (const [key, value] of Object.entries(seed)) {
          window.localStorage.setItem(key, value);
        }
        window.sessionStorage.setItem('__e2e_phase5_legacy_seeded', '1');
      }
    }, LEGACY_SEED);

    const res = await page.goto('/workout', { waitUntil: 'networkidle' });
    expect(res?.status(), 'GET /workout should return 200').toBe(200);

    const csp = res?.headers()['content-security-policy'] ?? '';
    expect(csp, '/workout: CSP header present').toBeTruthy();
    expect(csp).not.toContain('unsafe-eval');
    expect(csp).not.toContain('wasm-unsafe-eval');
    expect(csp).not.toMatch(/https:\/\/\*/);

    await assertSingleLineNowrapHeading(page.locator('main h1'), '/workout: studio launchpad h1');
    await expect(page.locator('main h1')).toHaveText('Antrenman Stüdyosu');
    await assertCleanLayout(page, '/workout (Studio Launchpad)');

    // Verify InfoModal opens and closes cleanly via Escape and ✕
    await page.getByRole('button', { name: 'Stüdyo bilgisi' }).click();
    const infoDialog = page.getByRole('dialog', { name: 'Stüdyo Bilgisi' });
    await expect(infoDialog).toBeVisible();
    await assertSingleLineNowrapHeading(infoDialog.locator('h2'), '/workout: InfoModal heading');
    await assertCleanLayout(page, '/workout (InfoModal open)');

    await page.keyboard.press('Escape');
    await expect(infoDialog).toBeHidden();

    await page.getByRole('button', { name: 'Stüdyo bilgisi' }).click();
    await expect(infoDialog).toBeVisible();
    await infoDialog.getByRole('button', { name: 'Kapat' }).click();
    await expect(infoDialog).toBeHidden();

    // Start Kendi Programını Kur directly
    await page.getByRole('button', { name: 'Kendi Programını Kur' }).click();
    await assertSingleLineNowrapHeading(page.locator('main h1'), '/workout: custom studio h1');
    await expect(page.locator('main h1')).toHaveText('Stüdyo Antrenmanı');
    await expect(page.getByRole('button', { name: 'İlk Hareketi Ekle' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Antrenmanı Bitir' })).toBeVisible();

    const activeInfoTrigger = page.getByRole('button', { name: 'Antrenman bilgisi' });
    await activeInfoTrigger.click();
    const activeInfoDialog = page.getByRole('dialog', { name: 'Aktif Antrenman' });
    await expect(activeInfoDialog).toBeVisible();
    await activeInfoDialog.getByRole('button', { name: 'Kapat' }).click();
    await expect(activeInfoDialog).toBeHidden();

    // Add first exercise in Studio so a non-empty active workout draft persists locally
    await page.getByRole('button', { name: 'İlk Hareketi Ekle' }).click();
    const pickerDialog = page.getByRole('dialog');
    await expect(pickerDialog).toBeVisible();
    await pickerDialog.getByRole('button', { name: 'Ekle' }).first().click();
    await expect(pickerDialog).toBeHidden();

    const draftAfterStart = await page.evaluate(() =>
      window.localStorage.getItem('v2:active_workout:guest')
    );
    expect(draftAfterStart).toBeTruthy();

    // Clear v2: draft keys and reload /workout -> returns cleanly to Studio Launchpad
    await page.evaluate(() => {
      for (const key of Object.keys(window.localStorage)) {
        if (key.startsWith('v2:active_workout') || key.startsWith('v2:last_generated_workout')) {
          window.localStorage.removeItem(key);
        }
      }
    });
    await page.reload({ waitUntil: 'networkidle' });

    await expect(page.locator('main h1')).toHaveText('Antrenman Stüdyosu');
    await expect(page.getByRole('button', { name: 'Kendi Programını Kur' })).toBeVisible();
    await expect(page.getByText('Çevrimdışı taslak kurtarıldı')).toHaveCount(0);

    // Verify seeded legacy celik_* keys remain completely untouched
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
        `legacy key "${key}" must remain untouched`
      ).toBe(expectedValue);
    }
    expect(snapshot.allCelikKeys).toEqual(Object.keys(LEGACY_SEED).sort());

    await assertCleanLayout(page, '/workout (Studio reload & legacy isolation)');
    await monitor.assertClean();
  });
});
