import { test, expect, type Locator, type Page } from '@playwright/test';

const PICTOGRAPHIC_RE = /\p{Extended_Pictographic}/u;

const ALL_ROUTES = [
  '/',
  '/workout',
  '/library',
  '/history',
  '/analytics',
  '/profile',
  '/login',
] as const;

const NAV_TABS = [
  { label: 'Stüdyo', href: '/workout' },
  { label: 'Kütüphane', href: '/library' },
  { label: 'Geçmiş', href: '/history' },
  { label: 'Analiz', href: '/analytics' },
  { label: 'Profil', href: '/profile' },
  { label: 'Üretici', href: '/' },
] as const;

const ADMIN_DOM_FORBIDDEN_STRINGS = [
  'Yönetici Portalı',
  'Yönetici sekmeleri',
  'Onay Bekleyen:',
  'Salt-Okunur Doğrulama Modu — yönetici değişiklikleri kapalı.',
] as const;

const ADMIN_CHUNK_FORBIDDEN_STRINGS = [
  'Sporcu Yönetim Portalı',
  'admin-repository',
  'Salt-Okunur Doğrulama Modu — yönetici değişiklikleri kapalı.',
  'Yönetici sekmeleri',
  'Hedef sporcunun Firebase kimliği bulunamadı.',
  'pending-approval-banner',
  'listAllUsersForAdmin',
] as const;

const EXTERNAL_AUTH_HOSTS_RE =
  /(googleapis\.com|firebaseio\.com|identitytoolkit|securetoken|accounts\.google\.com|cloudfunctions\.net)/i;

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

async function measureContrastRatio(locator: Locator): Promise<number> {
  return locator.evaluate((el) => {
    type Rgba = { r: number; g: number; b: number; a: number };

    function parseColor(raw: string): Rgba {
      const match = raw.match(/rgba?\(([^)]+)\)/i);
      if (!match) return { r: 0, g: 0, b: 0, a: 0 };
      const parts = match[1]!.split(',').map((p) => Number.parseFloat(p.trim()));
      return {
        r: parts[0] ?? 0,
        g: parts[1] ?? 0,
        b: parts[2] ?? 0,
        a: parts[3] === undefined || Number.isNaN(parts[3]) ? 1 : parts[3],
      };
    }

    function composite(fg: Rgba, bg: Rgba): Rgba {
      const a = fg.a + bg.a * (1 - fg.a);
      if (a === 0) return { r: 0, g: 0, b: 0, a: 0 };
      return {
        r: (fg.r * fg.a + bg.r * bg.a * (1 - fg.a)) / a,
        g: (fg.g * fg.a + bg.g * bg.a * (1 - fg.a)) / a,
        b: (fg.b * fg.a + bg.b * bg.a * (1 - fg.a)) / a,
        a,
      };
    }

    function luminance(c: Rgba): number {
      const toLinear = (channel: number) => {
        const s = channel / 255;
        return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
      };
      return 0.2126 * toLinear(c.r) + 0.7152 * toLinear(c.g) + 0.0722 * toLinear(c.b);
    }

    const layers: Rgba[] = [];
    let current: HTMLElement | null = el as HTMLElement;
    while (current) {
      const bg = parseColor(getComputedStyle(current).backgroundColor);
      if (bg.a > 0) layers.push(bg);
      current = current.parentElement;
    }

    // Default root canvas (#0B0A14) underneath all layers
    let effectiveBg: Rgba = { r: 11, g: 10, b: 20, a: 1 };
    for (let i = layers.length - 1; i >= 0; i--) {
      effectiveBg = composite(layers[i]!, effectiveBg);
    }

    const fgRaw = parseColor(getComputedStyle(el).color);
    const effectiveFg = composite(fgRaw, effectiveBg);

    const l1 = luminance(effectiveFg);
    const l2 = luminance(effectiveBg);
    const lighter = Math.max(l1, l2);
    const darker = Math.min(l1, l2);
    return (lighter + 0.05) / (darker + 0.05);
  });
}

test.describe('Phase 1 Auth, Profile, and Lazy Admin Isolation', () => {
  test('navigates bottom 6-tab bar across all Phase 1 routes and /login with HTTP 200, zero overflow, zero emojis, and zero runtime errors', async ({
    page,
    request,
  }) => {
    const monitor = await attachRuntimeMonitors(page);

    for (const route of ALL_ROUTES) {
      const res = await request.get(route);
      expect(res.status(), `GET ${route} should return 200`).toBe(200);
      const csp = res.headers()['content-security-policy'] ?? '';
      expect(csp, `${route} CSP header`).toBeTruthy();
      expect(csp).not.toContain('unsafe-eval');
      expect(csp).not.toContain('wasm-unsafe-eval');
      expect(csp).not.toMatch(/https:\/\/\*/);
    }

    const homeRes = await page.goto('/', { waitUntil: 'networkidle' });
    expect(homeRes?.status()).toBe(200);
    await assertCleanLayout(page, '/');

    const nav = page.getByRole('navigation', { name: 'Ana sekmeler' });
    await expect(nav).toBeVisible();

    for (const tab of NAV_TABS) {
      const link = nav.getByRole('link', { name: tab.label });
      await expect(link).toBeVisible();
      await link.click();
      await expect(page).toHaveURL(new RegExp(`${tab.href === '/' ? '/$' : `${tab.href}$`}`));
      await expect(nav.getByRole('link', { name: tab.label })).toHaveAttribute(
        'aria-current',
        'page'
      );
      await expect(page.locator('main h1').first()).toBeVisible();

      const navOverflow = await nav.evaluate((el) => el.scrollWidth <= el.clientWidth + 1);
      expect(navOverflow, `${tab.href}: bottom nav clipped`).toBe(true);
      await assertCleanLayout(page, tab.href);
    }

    const loginHeaderLink = page.locator('header').getByRole('link', { name: 'Giriş Yap' });
    await expect(loginHeaderLink).toBeVisible();
    await loginHeaderLink.click();
    await expect(page).toHaveURL(/\/login$/);
    await expect(page.getByRole('button', { name: 'Google ile Giriş Yap' })).toBeVisible();
    await assertCleanLayout(page, '/login');

    await monitor.assertClean();
  });

  test('/login renders auth actions, WCAG contrast, single-line header, and rejects weak registration password before network calls', async ({
    page,
  }) => {
    const monitor = await attachRuntimeMonitors(page);
    const networkCallsAfterSubmit: string[] = [];
    let captureNetwork = false;

    page.on('request', (req) => {
      if (captureNetwork) {
        networkCallsAfterSubmit.push(req.url());
      }
    });

    const loginRes = await page.goto('/login', { waitUntil: 'networkidle' });
    expect(loginRes?.status()).toBe(200);

    // Single-line header check
    const brand = page.locator('header').getByRole('link', { name: 'ÇELİK KODU' });
    await expect(brand).toBeVisible();
    const brandMetrics = await brand.evaluate((el) => ({
      whiteSpace: getComputedStyle(el).whiteSpace,
      height: el.getBoundingClientRect().height,
    }));
    expect(brandMetrics.whiteSpace).toBe('nowrap');
    expect(brandMetrics.height).toBeLessThanOrEqual(36);

    const homeLink = page.locator('header').getByRole('link', { name: 'Ana Sayfa' });
    await expect(homeLink).toBeVisible();
    const homeBox = await homeLink.boundingBox();
    expect(homeBox?.height).toBe(34);

    // Visible auth controls
    const loginTab = page.getByRole('tab', { name: 'Giriş Yap' });
    const registerTab = page.getByRole('tab', { name: 'Kayıt Ol' });
    const forgotBtn = page.getByRole('button', { name: 'Şifremi Unuttum' });
    const googleBtn = page.getByRole('button', { name: 'Google ile Giriş Yap' });
    const submitLoginBtn = page.locator('form button[type="submit"]');

    await expect(loginTab).toBeVisible();
    await expect(registerTab).toBeVisible();
    await expect(forgotBtn).toBeVisible();
    await expect(googleBtn).toBeVisible();
    await expect(submitLoginBtn).toBeVisible();
    await expect(submitLoginBtn).toHaveText('Giriş Yap');

    // WCAG AA (>= 4.5:1) contrast checks on key visible text elements
    for (const [label, locator] of [
      ['brand link', brand],
      ['Ana Sayfa link', homeLink],
      ['Giriş Yap tab', loginTab],
      ['Kayıt Ol tab', registerTab],
      ['Şifremi Unuttum button', forgotBtn],
      ['Giriş Yap submit', submitLoginBtn],
      ['Google ile Giriş Yap button', googleBtn],
    ] as const) {
      const ratio = await measureContrastRatio(locator);
      expect(ratio, `${label} WCAG contrast`).toBeGreaterThanOrEqual(4.5);
    }

    // Switch to Kayıt Ol and submit weak password -> inline Turkish error before any network call
    await registerTab.click();
    await page.getByLabel('Ad Soyad').fill('Test Sporcu');
    await page.getByLabel('Kullanıcı Adı').fill('test.sporcu');
    await page.getByLabel('E-posta').fill('test.sporcu@example.com');
    await page.getByLabel('Şifre', { exact: true }).fill('12345678');
    await page.getByLabel('Şifre Tekrar').fill('12345678');

    captureNetwork = true;
    await page.getByRole('button', { name: 'Başvuru Gönder' }).click();

    const alert = page.locator('form [role="alert"]');
    await expect(alert).toBeVisible();
    await expect(alert).toContainText('Şifreniz en az 1 harf ve 1 rakam içermelidir.');

    await page.waitForTimeout(250);
    captureNetwork = false;

    const authNetworkCalls = networkCallsAfterSubmit.filter(
      (url) => EXTERNAL_AUTH_HOSTS_RE.test(url) || url.includes('/api/')
    );
    expect(authNetworkCalls, 'weak password must fail locally before any auth network call').toEqual(
      []
    );

    await assertCleanLayout(page, '/login (register)');
    await monitor.assertClean();
  });

  test('/profile unauthenticated state renders shadow banner, Giriş Yap prompt, InfoModal (✕ & Escape), and preserves legacy celik_* keys', async ({
    page,
  }) => {
    const monitor = await attachRuntimeMonitors(page);

    const GEMINI_KEY = 'celik_kodu_gemini_api_key_usr_test';
    const WATCH_KEY = 'celik_garmin_watch_vault_v1_usr_test';
    const GEMINI_VAL = 'legacy-gemini-sentinel-v1';
    const WATCH_VAL = '{"token":"legacy-watch-sentinel-v1"}';

    await page.addInitScript(
      ({ gKey, gVal, wKey, wVal }) => {
        if (!window.sessionStorage.getItem('__e2e_legacy_seeded')) {
          window.localStorage.setItem(gKey, gVal);
          window.localStorage.setItem(wKey, wVal);
          window.sessionStorage.setItem('__e2e_legacy_seeded', '1');
        }
      },
      { gKey: GEMINI_KEY, gVal: GEMINI_VAL, wKey: WATCH_KEY, wVal: WATCH_VAL }
    );

    const res = await page.goto('/profile', { waitUntil: 'networkidle' });
    expect(res?.status()).toBe(200);

    await expect(page.getByText('Salt-Okunur Doğrulama Modu')).toBeVisible();
    await expect(page.locator('main h1')).toHaveText('Profil');
    await expect(page.locator('main').getByText('Devam etmek için hesabınızla giriş yapın.')).toBeVisible();
    const loginPromptLink = page.locator('main').getByRole('link', { name: 'Giriş Yap' });
    await expect(loginPromptLink).toBeVisible();
    await expect(loginPromptLink).toHaveAttribute('href', '/login');

    // Open and close hollow i InfoModal via ✕ and Escape
    const infoTrigger = page.getByRole('button', { name: 'Uygulama bilgisi' });
    await expect(infoTrigger).toBeVisible();
    await infoTrigger.click();

    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    const closeBtn = dialog.getByRole('button', { name: 'Kapat' });
    await expect(closeBtn).toHaveText('✕');
    await closeBtn.click();
    await expect(dialog).toBeHidden();

    await infoTrigger.click();
    await expect(dialog).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();

    // Verify seeded legacy celik_* localStorage keys remained 100% untouched
    const stored = await page.evaluate(
      ({ gKey, wKey }) => ({
        gemini: window.localStorage.getItem(gKey),
        watch: window.localStorage.getItem(wKey),
        celikKeys: Object.keys(window.localStorage)
          .filter((k) => k.startsWith('celik_'))
          .sort(),
      }),
      { gKey: GEMINI_KEY, wKey: WATCH_KEY }
    );
    expect(stored.gemini).toBe(GEMINI_VAL);
    expect(stored.watch).toBe(WATCH_VAL);
    expect(stored.celikKeys).toContain(GEMINI_KEY);
    expect(stored.celikKeys).toContain(WATCH_KEY);

    await assertCleanLayout(page, '/profile');
    await monitor.assertClean();
  });

  test('unauthenticated visitors across /, /login, and /profile never render admin UI or download the lazy admin chunk', async ({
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

    for (const route of ['/', '/login', '/profile'] as const) {
      const res = await page.goto(route, { waitUntil: 'networkidle' });
      expect(res?.status()).toBe(200);
      await expect(page.locator('main')).toBeVisible();

      const domText = await page.evaluate(() => document.body.innerText);
      for (const forbidden of ADMIN_DOM_FORBIDDEN_STRINGS) {
        expect(domText, `${route} must not render admin UI string "${forbidden}"`).not.toContain(
          forbidden
        );
      }
      await expect(page.getByRole('dialog')).toHaveCount(0);
    }

    const chunks = (await Promise.all(chunkBodyPromises)).filter(
      (entry): entry is { url: string; body: string } => entry !== null && entry.body.length > 0
    );

    expect(chunks.length, 'should intercept Next.js static JS chunks').toBeGreaterThan(0);

    for (const chunk of chunks) {
      for (const marker of ADMIN_CHUNK_FORBIDDEN_STRINGS) {
        expect(
          chunk.body.includes(marker),
          `chunk ${chunk.url} must not contain lazy admin marker "${marker}"`
        ).toBe(false);
      }
    }

    await monitor.assertClean();
  });
});
