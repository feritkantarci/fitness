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

test.describe('Phase 4 Generator Room', () => {
  test('/ loads cleanly, switches Klasik Seçim & Yapay Zekâ Koçu tabs, generates workout, swaps inline with zero scroll-jump & drawer stability, and disables Takvime Ata in Shadow Mode', async ({
    page,
  }) => {
    const monitor = await attachRuntimeMonitors(page);

    const res = await page.goto('/', { waitUntil: 'networkidle' });
    expect(res?.status(), 'GET / should return 200').toBe(200);

    const csp = res?.headers()['content-security-policy'] ?? '';
    expect(csp, '/: CSP header present').toBeTruthy();
    expect(csp).not.toContain('unsafe-eval');
    expect(csp).not.toContain('wasm-unsafe-eval');
    expect(csp).not.toMatch(/https:\/\/\*/);

    // Single-line nowrap headings in header and page
    await assertSingleLineNowrapHeading(
      page.locator('header').getByText('ÇELİK KODU', { exact: true }),
      '/: header brand'
    );
    await assertSingleLineNowrapHeading(
      page.locator('header').getByText('ÜRETİCİ • v2', { exact: true }),
      '/: header subtitle',
      28
    );
    await assertSingleLineNowrapHeading(page.locator('main h1'), '/: page h1');
    await expect(page.locator('main h1')).toHaveText('Program Üretici');

    // Bottom navigation active tab
    const nav = page.getByRole('navigation', { name: 'Ana sekmeler' });
    await expect(nav).toBeVisible();
    await expect(nav.getByRole('link', { name: 'Üretici' })).toHaveAttribute(
      'aria-current',
      'page'
    );
    const navOverflow = await nav.evaluate((el) => el.scrollWidth <= el.clientWidth + 1);
    expect(navOverflow, '/: bottom nav clipped').toBe(true);

    // Shadow Mode banner visible
    await expect(page.getByText('Salt-Okunur Doğrulama Modu')).toBeVisible();
    await assertCleanLayout(page, '/ (initial Klasik Seçim)');

    // Switch between Klasik Seçim and Yapay Zekâ Koçu tabs cleanly
    const modeTablist = page.getByRole('tablist', { name: 'Üretici Modu' });
    const classicTab = modeTablist.getByRole('tab', { name: 'Klasik Seçim' });
    const aiTab = modeTablist.getByRole('tab', { name: 'Yapay Zekâ Koçu' });

    await expect(classicTab).toHaveAttribute('aria-selected', 'true');
    await expect(aiTab).toHaveAttribute('aria-selected', 'false');

    await aiTab.click();
    await expect(aiTab).toHaveAttribute('aria-selected', 'true');
    await expect(classicTab).toHaveAttribute('aria-selected', 'false');
    await expect(page.getByLabel('Koça mesajın')).toBeVisible();
    await expect(
      page.getByText(/^(Yapay Zekâ Aktif|Bağlantı Kapalı)$/)
    ).toBeVisible();
    await assertCleanLayout(page, '/ (Yapay Zekâ Koçu tab)');

    await classicTab.click();
    await expect(classicTab).toHaveAttribute('aria-selected', 'true');
    await expect(aiTab).toHaveAttribute('aria-selected', 'false');
    await expect(page.getByRole('button', { name: 'Program Oluştur' })).toBeVisible();
    await assertCleanLayout(page, '/ (back to Klasik Seçim tab)');

    // Generate a daily workout in Klasik Seçim
    await page.getByRole('button', { name: 'Program Oluştur' }).click();

    const outputSection = page.getByTestId('generated-workout-output');
    await expect(outputSection).toBeVisible();
    await assertSingleLineNowrapHeading(
      outputSection.locator('h2'),
      '/: generated workout title'
    );

    const exerciseRows = outputSection.getByTestId('generated-exercise-row');
    const rowCount = await exerciseRows.count();
    expect(rowCount).toBeGreaterThanOrEqual(4);

    // Takvime Ata stays disabled in Shadow Mode
    const assignBtn = outputSection.getByRole('button', { name: 'Takvime Ata' });
    await expect(assignBtn).toBeVisible();
    await expect(assignBtn).toBeDisabled();
    await assertCleanLayout(page, '/ (generated workout)');

    // Scroll first row cleanly into viewport before measuring scroll stability
    const firstRow = exerciseRows.nth(0);
    await firstRow.scrollIntoViewIfNeeded();
    const firstOriginalId = await firstRow.getAttribute('data-exercise-id');
    expect(firstOriginalId).toBeTruthy();

    // Expand first exercise row and verify zero scroll-jump
    const scrollBeforeExpand = await page.evaluate(() => ({
      y: window.scrollY,
      rowTop: document
        .querySelector('[data-testid="generated-exercise-row"]')
        ?.getBoundingClientRect().top ?? 0,
    }));

    await firstRow.getByRole('button', { name: 'Detay' }).click();
    const drawer = firstRow.getByTestId('exercise-inline-drawer');
    await expect(drawer).toBeVisible();

    const scrollAfterExpand = await page.evaluate(() => ({
      y: window.scrollY,
      rowTop: document
        .querySelector('[data-testid="generated-exercise-row"]')
        ?.getBoundingClientRect().top ?? 0,
    }));
    expect(
      Math.abs(scrollAfterExpand.y - scrollBeforeExpand.y),
      'expanding exercise drawer must not jump window.scrollY'
    ).toBeLessThanOrEqual(2);
    expect(
      Math.abs(scrollAfterExpand.rowTop - scrollBeforeExpand.rowTop),
      'expanding exercise drawer must not shift row top'
    ).toBeLessThanOrEqual(2);

    // Open Değiştir (ExercisePickerModal) and swap an exercise
    const replaceBtn = firstRow.getByRole('button', { name: 'Değiştir' });
    await replaceBtn.scrollIntoViewIfNeeded();
    const scrollBeforeSwap = await page.evaluate(() => ({
      y: window.scrollY,
      rowTop: document
        .querySelector('[data-testid="generated-exercise-row"]')
        ?.getBoundingClientRect().top ?? 0,
    }));

    await replaceBtn.click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await assertSingleLineNowrapHeading(
      dialog.locator('h2'),
      '/: ExercisePickerModal heading'
    );
    await assertCleanLayout(page, '/ (ExercisePickerModal open)');

    const selectBtns = dialog.getByRole('button', { name: 'Seç' });
    expect(await selectBtns.count()).toBeGreaterThan(0);
    await selectBtns.first().click();

    await expect(dialog).toBeHidden();

    // Verify exercise swapped, inline drawer stayed open, and zero scroll-jump occurred
    const updatedFirstRow = outputSection.getByTestId('generated-exercise-row').nth(0);
    const updatedId = await updatedFirstRow.getAttribute('data-exercise-id');
    expect(updatedId).toBeTruthy();
    expect(updatedId).not.toBe(firstOriginalId);
    await expect(updatedFirstRow.getByTestId('exercise-inline-drawer')).toBeVisible();

    const scrollAfterSwap = await page.evaluate(() => ({
      y: window.scrollY,
      rowTop: document
        .querySelector('[data-testid="generated-exercise-row"]')
        ?.getBoundingClientRect().top ?? 0,
    }));
    expect(
      Math.abs(scrollAfterSwap.y - scrollBeforeSwap.y),
      'swapping exercise via modal must not jump window.scrollY'
    ).toBeLessThanOrEqual(2);
    expect(
      Math.abs(scrollAfterSwap.rowTop - scrollBeforeSwap.rowTop),
      'swapping exercise via modal must not shift row top'
    ).toBeLessThanOrEqual(4);

    // Takvime Ata remains disabled after swap
    await expect(outputSection.getByRole('button', { name: 'Takvime Ata' })).toBeDisabled();
    await assertCleanLayout(page, '/ (after inline exercise swap)');

    await monitor.assertClean();
  });

  test('/ preserves legacy celik_* localStorage keys untouched across generator flows', async ({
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
      celik_kodu_gemini_api_key_usr_test: 'legacy-gemini-sentinel-phase4',
      celik_garmin_watch_vault_v1_usr_test: '{"token":"legacy-watch-sentinel-phase4"}',
    };

    await page.addInitScript((seed) => {
      if (!window.sessionStorage.getItem('__e2e_phase4_legacy_seeded')) {
        for (const [key, value] of Object.entries(seed)) {
          window.localStorage.setItem(key, value);
        }
        window.sessionStorage.setItem('__e2e_phase4_legacy_seeded', '1');
      }
    }, LEGACY_SEED);

    const res = await page.goto('/', { waitUntil: 'networkidle' });
    expect(res?.status(), 'GET / should return 200').toBe(200);

    // Exercise Generator flows: AI tab -> Classic tab -> Generate -> Swap
    const modeTablist = page.getByRole('tablist', { name: 'Üretici Modu' });
    await modeTablist.getByRole('tab', { name: 'Yapay Zekâ Koçu' }).click();
    await modeTablist.getByRole('tab', { name: 'Klasik Seçim' }).click();
    await page.getByRole('button', { name: 'Program Oluştur' }).click();

    const outputSection = page.getByTestId('generated-workout-output');
    await expect(outputSection).toBeVisible();
    const firstRow = outputSection.getByTestId('generated-exercise-row').nth(0);
    await firstRow.getByRole('button', { name: 'Değiştir' }).click();

    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await dialog.getByRole('button', { name: 'Seç' }).first().click();
    await expect(dialog).toBeHidden();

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

    await assertCleanLayout(page, '/ (legacy localStorage guard)');
    await monitor.assertClean();
  });
});
