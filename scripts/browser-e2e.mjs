#!/usr/bin/env node
/**
 * ÇELİK KODU — Gerçek Mobil Tarayıcı (390x844) Uçtan Uca & Görsel Doğrulama Süiti
 * Kullanım:
 *   node scripts/browser-e2e.mjs
 *
 * Amaç:
 *   - Sahte VM/DOM veya metin taraması yerine gerçek Chromium içinde uygulamayı çalıştırır.
 *   - 0 sayfa hatası, 0 yerel 404, 0 mobil yatay taşma, 0 scroll zıplaması,
 *     0 WCAG kontrast ihlali ve gerçek tıklamalarla "istenen = çıkan" sağlaması yapar.
 */
import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import puppeteer from 'puppeteer-core';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, '..');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.woff2': 'font/woff2',
  '.ico': 'image/x-icon'
};

function findChromeExecutable() {
  const candidates = [
    process.env.CHROME_PATH,
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Chromium.app/Contents/MacOS/Chromium',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser'
  ].filter(Boolean);
  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }
  return null;
}

function startStaticServer() {
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      try {
        const reqUrl = new URL(req.url || '/', 'http://127.0.0.1');
        let relPath = decodeURIComponent(reqUrl.pathname);
        if (relPath === '/' || relPath === '') relPath = '/index.html';
        const absPath = path.resolve(ROOT, '.' + relPath);
        if (!absPath.startsWith(ROOT)) {
          res.writeHead(403);
          res.end('Forbidden');
          return;
        }
        let targetPath = absPath;
        if (fs.existsSync(targetPath) && fs.statSync(targetPath).isDirectory()) {
          targetPath = path.join(targetPath, 'index.html');
        }
        if (!fs.existsSync(targetPath)) {
          res.writeHead(404);
          res.end('Not found');
          return;
        }
        const ext = path.extname(targetPath).toLowerCase();
        const mime = MIME_TYPES[ext] || 'application/octet-stream';
        const stat = fs.statSync(targetPath);

        const range = req.headers.range;
        if (range && (ext === '.mp4' || ext === '.webm')) {
          const parts = range.replace(/bytes=/, '').split('-');
          const start = parseInt(parts[0], 10) || 0;
          const end = parts[1] ? parseInt(parts[1], 10) : stat.size - 1;
          res.writeHead(206, {
            'Content-Range': `bytes ${start}-${end}/${stat.size}`,
            'Accept-Ranges': 'bytes',
            'Content-Length': (end - start) + 1,
            'Content-Type': mime
          });
          fs.createReadStream(targetPath, { start, end }).pipe(res);
          return;
        }

        res.writeHead(200, {
          'Content-Type': mime,
          'Content-Length': stat.size,
          'Cache-Control': 'no-store'
        });
        fs.createReadStream(targetPath).pipe(res);
      } catch (err) {
        res.writeHead(500);
        res.end(String(err && err.message ? err.message : err));
      }
    });
    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve({ server, port: addr.port, baseUrl: `http://127.0.0.1:${addr.port}` });
    });
  });
}

function sleep(ms) {
  return new Promise(r => setTimeout(r, ms));
}

async function run() {
  const chromePath = findChromeExecutable();
  if (!chromePath) {
    console.error('❌ [BROWSER-E2E] Yerel Chrome/Chromium bulunamadı. CHROME_PATH ayarlayın.');
    process.exitCode = 1;
    return;
  }

  let srv = null;
  let browser = null;
  const pageErrors = [];
  const localHttpErrors = [];
  const results = [];

  try {
    srv = await startStaticServer();
    browser = await puppeteer.launch({
      executablePath: chromePath,
      headless: 'new',
      args: [
        '--no-sandbox',
        '--disable-setuid-sandbox',
        '--disable-dev-shm-usage',
        '--disable-gpu'
      ]
    });

    const page = await browser.newPage();
    await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });

    page.on('pageerror', err => {
      pageErrors.push(err && err.message ? err.message : String(err));
    });
    page.on('response', res => {
      try {
        const u = res.url();
        if (u.startsWith(srv.baseUrl) && res.status() >= 400) {
          localHttpErrors.push(`${res.status()} ${u.replace(srv.baseUrl, '')}`);
        }
      } catch {}
    });
    page.on('dialog', async dialog => {
      try {
        await dialog.accept();
      } catch {}
    });

    // Harici ağ isteklerini deterministik boş yanıtla izole et; yerel dosyaları gerçek sunucudan ver
    await page.setRequestInterception(true);
    page.on('request', req => {
      const url = req.url();
      if (url.startsWith(srv.baseUrl) || url.startsWith('data:') || url.startsWith('blob:')) {
        req.continue();
        return;
      }
      const lower = url.toLowerCase();
      if (lower.includes('.css') || lower.includes('fonts.googleapis.com')) {
        req.respond({ status: 200, contentType: 'text/css', body: '' });
      } else if (lower.includes('.js') || lower.includes('gstatic.com') || lower.includes('gsi/client')) {
        req.respond({ status: 200, contentType: 'application/javascript', body: '' });
      } else {
        req.respond({ status: 200, contentType: 'application/json', body: '{}' });
      }
    });

    const record = async (id, title, expected, fn) => {
      try {
        const out = await fn();
        results.push({ id, title, expected, actual: out.actual, ok: Boolean(out.ok) });
      } catch (err) {
        results.push({
          id,
          title,
          expected,
          actual: `HATA: ${err && err.message ? err.message : String(err)}`,
          ok: false
        });
      }
    };

    // E1 — Açılış, yerel varlıklar ve sıfır JS hatası
    await record('E1', 'Açılış, Yerel Varlık Yükleme & Sıfır Çalışma Zamanı Hatası', '0 pageerror, 0 yerel 404/500, Demo giriş butonu görünür', async () => {
      await page.goto(srv.baseUrl + '/index.html', { waitUntil: 'domcontentloaded', timeout: 25000 });
      await page.waitForSelector('#btnEnterDemoMode', { visible: true, timeout: 10000 });
      await sleep(250);
      const demoVisible = await page.evaluate(() => {
        const btn = document.getElementById('btnEnterDemoMode');
        if (!btn) return false;
        const r = btn.getBoundingClientRect();
        return r.width > 0 && r.height > 0;
      });
      const ok = pageErrors.length === 0 && localHttpErrors.length === 0 && demoVisible;
      return {
        ok,
        actual: `pageErrors=${pageErrors.length}, localHttpErrors=${localHttpErrors.length}, demoVisible=${demoVisible}`
      };
    });

    // E2 — Demo giriş + 6 sekme gezinme + mobil taşma kontrolü
    await record('E2', 'Demo Giriş, 6 Sekme Gezinme & Mobil Yatay Taşma (390px)', 'Tüm 6 sekme görünür, yatay taşma scrollWidth <= 392', async () => {
      await page.click('#btnEnterDemoMode');
      await page.waitForFunction(() => {
        const auth = document.getElementById('authScreen');
        const gen = document.getElementById('generatorTab');
        const authHidden = !auth || getComputedStyle(auth).display === 'none';
        return authHidden && gen && gen.classList.contains('active') && gen.offsetHeight > 0;
      }, { timeout: 10000 });

      const tabOrder = ['generatorTab', 'activeWorkoutTab', 'libraryTab', 'historyTab', 'analyticsTab', 'profileTab'];
      const tabMetrics = [];
      for (const tabId of tabOrder) {
        await page.evaluate((id) => {
          const btn = document.querySelector(`.tab-btn[onclick*="${id}"]`);
          if (btn) btn.click();
        }, tabId);
        await sleep(160);
        const m = await page.evaluate((id) => {
          const el = document.getElementById(id);
          return {
            id,
            active: Boolean(el && el.classList.contains('active')),
            height: el ? el.offsetHeight : 0,
            scrollWidth: document.documentElement.scrollWidth,
            innerWidth: window.innerWidth
          };
        }, tabId);
        tabMetrics.push(m);
      }

      // Üretici sekmesine geri dön
      await page.evaluate(() => {
        const btn = document.querySelector('.tab-btn[onclick*="generatorTab"]');
        if (btn) btn.click();
      });
      await sleep(150);

      const bad = tabMetrics.filter(m => !m.active || m.height <= 0 || m.scrollWidth > m.innerWidth + 2);
      const maxSw = Math.max(...tabMetrics.map(m => m.scrollWidth));
      return {
        ok: bad.length === 0,
        actual: bad.length === 0
          ? `6/6 sekme aktif, max scrollWidth=${maxSw}/390`
          : `Sorunlu: ${JSON.stringify(bad)}`
      };
    });

    // E3 — Üretici program üretimi & detay modal merkezleme
    await record('E3', 'Üretici Program Üretimi & Hareket Detay Modalı Merkezleme', 'En az 3 hareket üretilir ve detay modalı 390px ekranda ortalanır', async () => {
      await page.waitForSelector('#btnUnifiedAiGenerate', { visible: true, timeout: 8000 });
      await page.click('#btnUnifiedAiGenerate');
      await page.waitForFunction(() => {
        return typeof currentGeneratedWorkout !== 'undefined'
          && currentGeneratedWorkout
          && Array.isArray(currentGeneratedWorkout.exercises)
          && currentGeneratedWorkout.exercises.length >= 3
          && document.querySelectorAll('#generatedWorkoutOutput .wk-ex-row-clean, #generatedWorkoutOutput .wk-carousel-card').length >= 3;
      }, { timeout: 10000 });
      await sleep(200);

      const exCount = await page.evaluate(() => currentGeneratedWorkout.exercises.length);
      // Üretilen hareketten gerçek tıklamayla QuickInfo modalını aç, oradan "Tam Rehber" butonuna basıp detay modalını aç
      await page.evaluate(() => {
        if (!document.querySelector('#wkCarouselWrap [onclick*="openExerciseDetailModal"]')) {
          const viewBtn = document.querySelector('#generatedWorkoutOutput .wk-view-toggle-btn');
          if (viewBtn) viewBtn.click();
        }
      });
      await sleep(150);
      await page.evaluate(() => {
        const trigger = document.querySelector('#generatedWorkoutOutput [onclick*="openExerciseDetailModal"]');
        if (trigger) trigger.click();
      });
      await page.waitForFunction(() => {
        const m = document.getElementById('exerciseDetailModal');
        return m && m.classList.contains('active');
      }, { timeout: 6000 });
      await sleep(150);

      const modalPos = await page.evaluate(() => {
        const box = document.querySelector('#exerciseDetailModal .modal-box');
        if (!box) return { ok: false, reason: 'modal-box yok' };
        const r = box.getBoundingClientRect();
        const centerDiff = Math.abs(((r.left + r.right) / 2) - (window.innerWidth / 2));
        return {
          ok: r.width > 200 && r.height > 150 && r.left >= -2 && r.right <= window.innerWidth + 2 && centerDiff <= 24,
          centerDiff: Math.round(centerDiff),
          left: Math.round(r.left),
          right: Math.round(r.right),
          width: Math.round(r.width)
        };
      });

      await page.evaluate(() => {
        const closeBtn = document.querySelector('#exerciseDetailModal .modal-close');
        if (closeBtn) closeBtn.click();
      });
      await sleep(150);

      return {
        ok: exCount >= 3 && modalPos.ok,
        actual: `hareket=${exCount}, modal=${JSON.stringify(modalPos)}`
      };
    });

    // E4 — Gerçek kaydırma zıplaması (scroll-jump) ölçümü
    await record('E4', 'Gerçek Kaydırma Zıplaması (Scroll-Jump) Ölçümü', 'İç akordiyon/form açıldığında scrollY sıfırlanmaz (fark < 120px)', async () => {
      // Eğer kart görünümündeyse liste görünümüne geç; zaten liste görünümündeyse doğrudan kullan
      await page.evaluate(() => {
        if (!document.querySelector('#wkListView .wk-ex-row-clean')) {
          const viewBtn = document.querySelector('#generatedWorkoutOutput .wk-view-toggle-btn');
          if (viewBtn) viewBtn.click();
        }
      });
      await page.waitForSelector('#wkListView .wk-ex-row-clean', { visible: true, timeout: 6000 });
      await sleep(120);

      const scrollState = await page.evaluate(async () => {
        const rows = document.querySelectorAll('#wkListView .wk-ex-row-clean');
        const row = rows[rows.length - 1] || rows[0];
        if (!row) return { hasToggle: false, beforeY: 0, afterY: 0, delta: 0 };
        const maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
        const targetY = Math.min(maxScroll, Math.max(120, Math.round(maxScroll)));
        window.scrollTo({ top: targetY, behavior: 'instant' });
        await new Promise(r => setTimeout(r, 80));
        const beforeY = window.scrollY;
        row.click();
        await new Promise(r => setTimeout(r, 120));
        const afterY = window.scrollY;
        return { hasToggle: true, beforeY: Math.round(beforeY), afterY: Math.round(afterY), delta: Math.round(Math.abs(afterY - beforeY)), maxScroll: Math.round(maxScroll) };
      });
      const ok = scrollState.hasToggle && scrollState.beforeY >= 40 && scrollState.delta < 120;
      return {
        ok,
        actual: `beforeY=${scrollState.beforeY}, afterY=${scrollState.afterY}, delta=${scrollState.delta}, hasToggle=${scrollState.hasToggle}`
      };
    });

    // E5 — Gerçek Antrenman Başlat -> Set Gir -> Bitir & Kaydet -> Geçmiş & Analiz Sağlaması
    await record('E5', 'Gerçek Antrenman Başlat → Set Tamamla → Kaydet → Geçmiş & Analiz Sağlaması', 'Kaydedilen set/egzersiz Geçmişte 1 kart ve Analizde artan set sayısıyla örtüşür', async () => {
      // Başlat butonuna tıkla
      await page.evaluate(() => {
        window.scrollTo({ top: 0, behavior: 'instant' });
        const startBtn = document.querySelector('#generatedWorkoutOutput [onclick*="startActiveWorkoutFromGenerated"], [onclick*="startActiveWorkoutFromGenerated"]');
        if (startBtn) startBtn.click();
      });
      await page.waitForFunction(() => {
        const tab = document.getElementById('activeWorkoutTab');
        return tab && tab.classList.contains('active')
          && typeof activeWorkoutSession !== 'undefined'
          && activeWorkoutSession
          && Array.isArray(activeWorkoutSession.exercises)
          && activeWorkoutSession.exercises.length > 0;
      }, { timeout: 8000 });
      await sleep(200);

      // İlk hareketin ilk 2 setini gerçek DOM butonlarıyla tamamla
      const sessionSummary = await page.evaluate(() => {
        const ex = activeWorkoutSession.exercises[0];
        if (!ex) return null;
        const sets = activeWorkoutSetsData[ex.id] || [];
        if (sets.length === 0) return null;

        const targetCount = Math.min(2, sets.length);
        const completedSets = [];
        for (let i = 0; i < targetCount; i++) {
          const setPill = document.querySelector(`[onclick*="selectDaylightSet('${ex.id}', ${i})"]`);
          if (setPill) setPill.click();
          if (activeWorkoutSetsData[ex.id] && activeWorkoutSetsData[ex.id][i]) {
            if (!activeWorkoutSetsData[ex.id][i].reps || Number(activeWorkoutSetsData[ex.id][i].reps) <= 0) {
              activeWorkoutSetsData[ex.id][i].reps = 10;
            }
            if (!activeWorkoutSetsData[ex.id][i].weight || Number(activeWorkoutSetsData[ex.id][i].weight) <= 0) {
              activeWorkoutSetsData[ex.id][i].weight = 20;
            }
          }
          const checkBtn = document.querySelector(`[onclick*="handleSetCheckClick('${ex.id}', ${i})"]`);
          if (checkBtn) {
            checkBtn.click();
          } else if (typeof handleSetCheckClick === 'function') {
            handleSetCheckClick(ex.id, i);
          }
          completedSets.push({
            weight: Number(activeWorkoutSetsData[ex.id][i].weight || 0),
            reps: Number(activeWorkoutSetsData[ex.id][i].reps || 0),
            done: Boolean(activeWorkoutSetsData[ex.id][i].completed)
          });
        }
        return {
          exId: ex.id,
          exName: ex.name,
          primaryMuscle: ex.muscle,
          targetCount,
          completedSets
        };
      });

      if (!sessionSummary || sessionSummary.completedSets.filter(s => s.done).length === 0) {
        return { ok: false, actual: `Set tamamlanamadı: ${JSON.stringify(sessionSummary)}` };
      }

      // Dinlenme odak ekranı açıldıysa "Atla / Kapat" butonuyla kapat ki Bitir butonu görünsün
      await page.evaluate(() => {
        const skipBtn = document.querySelector('#activeWorkoutTab [onclick*="skipRestTimer"], #activeWorkoutTab [onclick*="dismissDaylightRest"]');
        if (skipBtn) skipBtn.click();
      });
      await sleep(120);

      // Bitir & Kaydet modalını gerçek butonla aç ve kaydet
      await page.evaluate(() => {
        const finBtn = document.querySelector('#activeWorkoutTab [onclick*="openCompleteModal"]')
          || document.querySelector('[onclick*="openCompleteModal"]');
        if (finBtn) finBtn.click();
      });
      await page.waitForFunction(() => {
        const m = document.getElementById('completeModal');
        return m && m.classList.contains('active');
      }, { timeout: 6000 });
      await sleep(120);

      await page.click('#completeModal [onclick*="saveCompletedWorkout"]');
      await sleep(250);

      // Geçmiş sekmesine geç ve kartı kontrol et
      await page.evaluate(() => {
        const btn = document.querySelector('.tab-btn[onclick*="historyTab"]');
        if (btn) btn.click();
      });
      await sleep(200);

      const histInfo = await page.evaluate(() => {
        const cards = document.querySelectorAll('#historyTab .log-history-card');
        const uid = typeof getActiveUserId === 'function' ? getActiveUserId() : 'demo_guest';
        const logs = JSON.parse(localStorage.getItem(`celik_kodu_history_${uid}`) || '[]');
        const firstCardText = cards[0] ? cards[0].innerText : '';
        return {
          cardCount: cards.length,
          storedCount: logs.length,
          totalSetsInStored: logs[0] ? (logs[0].totalSetsCompleted ?? logs[0].totalCompletedSets ?? 0) : 0,
          hasText: firstCardText.length > 10
        };
      });

      // Analiz sekmesine geç ve çalışılan kas setinin 0'dan yukarı çıktığını doğrula
      await page.evaluate(() => {
        const btn = document.querySelector('.tab-btn[onclick*="analyticsTab"]');
        if (btn) btn.click();
      });
      await sleep(250);

      const analyticsInfo = await page.evaluate(() => {
        let totalSets = 0;
        if (typeof calculateWeeklyMuscleSufficiency === 'function') {
          const analysis = calculateWeeklyMuscleSufficiency('week_done', 0);
          totalSets = (analysis && Array.isArray(analysis.muscles))
            ? analysis.muscles.reduce((sum, m) => sum + Number(m.effectiveDone || 0), 0)
            : 0;
        }
        const analyticsText = (document.getElementById('analyticsTab') || {}).innerText || '';
        return { totalEffectiveSets: Math.round(totalSets * 10) / 10, hasContent: analyticsText.length > 50 };
      });

      const doneCount = sessionSummary.completedSets.filter(s => s.done).length;
      const ok = histInfo.cardCount === 1 && histInfo.storedCount === 1 && histInfo.totalSetsInStored >= doneCount && analyticsInfo.totalEffectiveSets > 0 && analyticsInfo.hasContent;
      return {
        ok,
        actual: `tamamlananSet=${doneCount}, geçmişKart=${histInfo.cardCount}, kayıtlıSet=${histInfo.totalSetsInStored}, analizEfektifSet=${analyticsInfo.totalEffectiveSets}`
      };
    });

    // E6 — Kütüphane hareket gizleme & geri açma
    await record('E6', 'Kütüphane Hareket Gizleme & Geri Açma Akışı', 'Gizlenen hareket aktif listeden düşer ve geri açılınca eski sayıya döner', async () => {
      await page.evaluate(() => {
        const btn = document.querySelector('.tab-btn[onclick*="libraryTab"]');
        if (btn) btn.click();
      });
      await sleep(200);

      await page.evaluate(() => {
        if (typeof switchLibrarySubTab === 'function') switchLibrarySubTab('exercises');
      });
      await sleep(150);

      const beforeState = await page.evaluate(() => {
        const visibleCards = Array.from(document.querySelectorAll('#libExercisesCatalogGrid .lib-ex-card'))
          .filter(el => el.style.display !== 'none');
        const firstCard = visibleCards[0] || null;
        const hasPrimary = Boolean(firstCard && firstCard.querySelector('.lib-card-primary-muscle')?.textContent?.trim());
        const hasEquip = Boolean(firstCard && firstCard.querySelector('.lib-card-equipment')?.textContent?.trim());
        const badgeText = document.getElementById('libExCountBadge')?.innerText || '0';
        return {
          pageCards: visibleCards.length,
          totalCount: parseInt(String(badgeText), 10) || 0,
          hasPrimary,
          hasEquip
        };
      });
      const beforeCount = beforeState.totalCount;

      // İlk görünür kartın bilgi (i) butonuna tıkla (#wkExQuickInfoModalOverlay açılır)
      await page.evaluate(() => {
        const visibleCard = Array.from(document.querySelectorAll('#libExercisesCatalogGrid .lib-ex-card'))
          .find(el => el.style.display !== 'none');
        const infoBtn = visibleCard ? visibleCard.querySelector('.wk-ex-i-btn') : null;
        if (infoBtn) infoBtn.click();
      });
      await page.waitForFunction(() => {
        const ov = document.getElementById('wkExQuickInfoModalOverlay');
        return ov && ov.querySelector('[onclick*="toggleExerciseExclusionAndRefresh"]');
      }, { timeout: 6000 });
      await sleep(120);

      // QuickInfo modal içindeki Gizle butonuna tıkla
      await page.evaluate(() => {
        const ov = document.getElementById('wkExQuickInfoModalOverlay');
        const hideBtn = ov ? ov.querySelector('[onclick*="toggleExerciseExclusionAndRefresh"]') : null;
        if (hideBtn) hideBtn.click();
      });
      await sleep(180);

      const midState = await page.evaluate(() => {
        const excluded = typeof getUserExcludedExerciseIds === 'function' ? getUserExcludedExerciseIds() : [];
        const badgeText = document.getElementById('libExCountBadge')?.innerText || '0';
        return { excludedCount: excluded.length, count: parseInt(String(badgeText), 10) || 0, firstId: excluded[0] || null };
      });

      // Gizlenenler kutucuğunu işaretleyip çıkan gizli karttaki geri açma butonuna tıkla
      await page.evaluate(() => {
        const chk = document.getElementById('chkLibShowExcluded');
        if (chk) {
          chk.checked = true;
          chk.dispatchEvent(new Event('change', { bubbles: true }));
        }
      });
      await sleep(150);

      await page.evaluate(() => {
        const unhideBtn = document.querySelector('#libExercisesCatalogGrid .lib-ex-card [onclick*="toggleExerciseExclusionAndRefresh"]');
        if (unhideBtn) unhideBtn.click();
      });
      await sleep(150);

      await page.evaluate(() => {
        const chk = document.getElementById('chkLibShowExcluded');
        if (chk) {
          chk.checked = false;
          chk.dispatchEvent(new Event('change', { bubbles: true }));
        }
      });
      await sleep(150);

      const afterState = await page.evaluate(() => {
        const excluded = typeof getUserExcludedExerciseIds === 'function' ? getUserExcludedExerciseIds() : [];
        const badgeText = document.getElementById('libExCountBadge')?.innerText || '0';
        return { excludedCount: excluded.length, count: parseInt(String(badgeText), 10) || 0 };
      });

      const ok = beforeCount > 0 && beforeState.pageCards >= 1 && beforeState.pageCards <= 6 && beforeState.hasPrimary && beforeState.hasEquip && midState.excludedCount === 1 && midState.count === beforeCount - 1 && afterState.excludedCount === 0 && afterState.count === beforeCount;
      return {
        ok,
        actual: `sayfaKart=${beforeState.pageCards}, başlangıç=${beforeCount}, gizlenince=${midState.count}(excluded=${midState.excludedCount}), geriAçılınca=${afterState.count}(excluded=${afterState.excludedCount})`
      };
    });

    // E7 — Geçmiş kayıt silme -> Analiz senkronu
    await record('E7', 'Geçmiş Kayıt Silme → Analiz Senkronu', 'Antrenman Geçmişten silinince kart=0 ve Analiz seti=0 olur', async () => {
      await page.evaluate(() => {
        const btn = document.querySelector('.tab-btn[onclick*="historyTab"]');
        if (btn) btn.click();
      });
      await sleep(200);

      const deleted = await page.evaluate(() => {
        const menuBtn = document.querySelector('#historyTab [onclick*="toggleHistoryActionMenu"]');
        if (menuBtn) menuBtn.click();
        const delBtn = document.querySelector('#historyTab [onclick*="deleteWorkoutLog"]');
        if (!delBtn) return false;
        delBtn.click();
        return true;
      });
      await sleep(220);

      const afterHistory = await page.evaluate(() => {
        const cards = document.querySelectorAll('#historyTab .log-history-card').length;
        const uid = typeof getActiveUserId === 'function' ? getActiveUserId() : 'demo_guest';
        const logs = JSON.parse(localStorage.getItem(`celik_kodu_history_${uid}`) || '[]');
        return { cards, stored: logs.length };
      });

      await page.evaluate(() => {
        const btn = document.querySelector('.tab-btn[onclick*="analyticsTab"]');
        if (btn) btn.click();
      });
      await sleep(200);

      const afterAnalyticsSets = await page.evaluate(() => {
        if (typeof calculateWeeklyMuscleSufficiency !== 'function') return -1;
        const analysis = calculateWeeklyMuscleSufficiency('week_done', 0);
        return (analysis && Array.isArray(analysis.muscles))
          ? analysis.muscles.reduce((sum, m) => sum + Number(m.effectiveDone || 0), 0)
          : -1;
      });

      const ok = deleted && afterHistory.cards === 0 && afterHistory.stored === 0 && afterAnalyticsSets === 0;
      return {
        ok,
        actual: `silindi=${deleted}, kalanKart=${afterHistory.cards}, kalanKayıt=${afterHistory.stored}, analizSet=${afterAnalyticsSets}`
      };
    });

    // E8 — Gerçek Tarayıcı WCAG Kontrast Denetimi (6 sekme)
    await record('E8', 'Gerçek Tarayıcı WCAG Kontrast Denetimi (6 Sekme)', 'Görünür başlık/buton/rozetlerde kontrast >= 4.5 (büyük >= 3.0)', async () => {
      const tabOrder = ['generatorTab', 'activeWorkoutTab', 'libraryTab', 'historyTab', 'analyticsTab', 'profileTab'];
      const violations = [];
      let checkedTotal = 0;

      for (const tabId of tabOrder) {
        await page.evaluate((id) => {
          const btn = document.querySelector(`.tab-btn[onclick*="${id}"]`);
          if (btn) btn.click();
        }, tabId);
        await sleep(140);

        const tabRes = await page.evaluate((id) => {
          const parseColor = (str) => {
            if (!str) return null;
            const m = str.match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)(?:\s*,\s*([\d.]+))?\s*\)/i);
            if (!m) return null;
            return {
              r: Number(m[1]),
              g: Number(m[2]),
              b: Number(m[3]),
              a: m[4] !== undefined ? Number(m[4]) : 1
            };
          };
          const relLum = ({ r, g, b }) => {
            const lin = (v) => {
              const s = v / 255;
              return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
            };
            return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
          };
          const contrastRatio = (c1, c2) => {
            const l1 = relLum(c1);
            const l2 = relLum(c2);
            const hi = Math.max(l1, l2);
            const lo = Math.min(l1, l2);
            return (hi + 0.05) / (lo + 0.05);
          };
          const resolveBg = (el) => {
            let cur = el;
            while (cur && cur.nodeType === 1) {
              const st = getComputedStyle(cur);
              if (st.backgroundImage && st.backgroundImage.includes('gradient')) {
                const gm = st.backgroundImage.match(/rgba?\(\s*\d+\s*,\s*\d+\s*,\s*\d+(?:\s*,\s*[\d.]+)?\s*\)/i);
                if (gm) {
                  const gc = parseColor(gm[0]);
                  if (gc && gc.a >= 0.6) return gc;
                }
              }
              const bg = parseColor(st.backgroundColor);
              if (bg && bg.a >= 0.75) return bg;
              cur = cur.parentElement;
            }
            return { r: 11, g: 10, b: 20, a: 1 }; // #0B0A14 fallback
          };

          const root = document.getElementById(id);
          if (!root) return { checked: 0, bad: [] };
          const els = root.querySelectorAll('h1, h2, h3, h4, button, .badge, [class*="badge"], [class*="pill"], [class*="title"]');
          const bad = [];
          let checked = 0;

          for (const el of els) {
            const st = getComputedStyle(el);
            if (st.display === 'none' || st.visibility === 'hidden' || parseFloat(st.opacity || '1') < 0.5) continue;
            if (el.disabled) continue;
            const rect = el.getBoundingClientRect();
            if (rect.width < 4 || rect.height < 4) continue;
            const text = (el.innerText || '').trim();
            if (!text || text.length < 2) continue;

            const fg = parseColor(st.color);
            if (!fg || fg.a < 0.4) continue;
            const bg = resolveBg(el);
            const ratio = contrastRatio(fg, bg);
            const fontSize = parseFloat(st.fontSize || '14');
            const fontWeight = parseInt(st.fontWeight || '400', 10);
            const isLarge = fontSize >= 18 || (fontSize >= 14 && fontWeight >= 700);
            const minReq = isLarge ? 3.0 : 4.5;
            checked++;

            if (ratio < minReq) {
              bad.push({
                tab: id,
                tag: el.tagName.toLowerCase(),
                text: text.replace(/\s+/g, ' ').slice(0, 40),
                ratio: Math.round(ratio * 100) / 100,
                minReq,
                fg: st.color,
                bg: `rgb(${bg.r}, ${bg.g}, ${bg.b})`
              });
            }
          }
          return { checked, bad };
        }, tabId);

        checkedTotal += tabRes.checked;
        violations.push(...tabRes.bad);
      }

      return {
        ok: checkedTotal > 0 && violations.length === 0,
        actual: violations.length === 0
          ? `${checkedTotal} görünür öğe denetlendi, 0 kontrast ihlali`
          : `${violations.length} ihlal (${checkedTotal} öğe): ${JSON.stringify(violations.slice(0, 5))}`
      };
    });

    // E9 — Kütüphane > Programlarım içerik açma, ekleme/çıkarma, Farklı Kaydet & Üstüne Yaz (390px)
    await record('E9', 'Programlarım İçerik, Düzenleme, Farklı Kaydet & Üstüne Yaz (390px)', 'Kart içi çekmece taşmaz, sıçrama yapmaz, hareket ekleme/çıkarma ve iki kayıt yolu çalışır', async () => {
      await page.evaluate(() => {
        const btn = document.querySelector('.tab-btn[onclick*="libraryTab"]');
        if (btn) btn.click();
        if (typeof switchLibrarySubTab === 'function') switchLibrarySubTab('programs');
        const uid = typeof getActiveUserId === 'function' ? getActiveUserId() : 'demo_guest';
        const sample = {
          id: 'saved_e9_base',
          title: 'E9 Test Programı',
          style: 'classic',
          scheme: { sets: 3, reps: '8-12', rest: 60 },
          exercises: [
            { id: 'db_bench_press', targetSets: 3, targetReps: '8-12' },
            { id: 'bw_hollow_body', targetSets: 3, targetReps: '30 sn' },
            { id: 'cond_indoor_row', targetSets: 1, targetReps: '20 dk' }
          ],
          duration: 24,
          updatedAt: Date.now(),
          isCustom: true
        };
        if (typeof saveUserCustomPrograms === 'function') saveUserCustomPrograms([sample], uid);
        if (typeof renderSavedProgramsPane === 'function') renderSavedProgramsPane();
      });
      await sleep(180);

      const beforeOpenY = await page.evaluate(() => window.scrollY);
      await page.evaluate(() => {
        const head = document.querySelector('[data-lib-prog-card="saved_e9_base"] .lib-prog-head');
        if (head) head.click();
      });
      await sleep(180);
      const afterOpen = await page.evaluate(() => {
        const drawer = document.querySelector('[data-lib-prog-card="saved_e9_base"] .lib-prog-drawer');
        return {
          opened: Boolean(drawer),
          afterY: window.scrollY,
          scrollWidth: document.documentElement.scrollWidth
        };
      });

      // + Hareket Ekle modalını aç, arama yap, hareket ekle, kapat
      await page.evaluate(() => {
        const addBtn = document.querySelector('[data-lib-prog-card="saved_e9_base"] .lib-prog-add-btn');
        if (addBtn) addBtn.click();
      });
      await sleep(160);
      await page.evaluate(() => {
        const inp = document.getElementById('libProgramPickerSearchInput');
        if (inp) {
          inp.value = 'plank';
          inp.dispatchEvent(new Event('input', { bubbles: true }));
        }
      });
      await sleep(120);
      const pickerCheck = await page.evaluate(() => {
        const modal = document.getElementById('libProgramPickerModal');
        const btn = modal ? modal.querySelector('.lib-prog-picker-action') : null;
        if (btn) btn.click();
        return {
          modalActive: Boolean(modal && modal.classList.contains('active')),
          clickedAdd: Boolean(btn),
          scrollWidth: document.documentElement.scrollWidth
        };
      });
      await sleep(120);
      await page.evaluate(() => {
        if (typeof closeLibProgramPickerModal === 'function') closeLibProgramPickerModal();
      });
      await sleep(120);

      // Set değiştir ve Farklı Kaydet
      await page.evaluate(() => {
        const sel = document.querySelector('[data-lib-prog-card="saved_e9_base"] .lib-prog-select-sets');
        if (sel) {
          sel.value = '4';
          sel.dispatchEvent(new Event('change', { bubbles: true }));
        }
      });
      await sleep(120);
      await page.evaluate(() => {
        const btns = Array.from(document.querySelectorAll('[data-lib-prog-card="saved_e9_base"] .lib-prog-save-actions button'));
        const saveAsBtn = btns.find(b => b.textContent.trim() === 'Farklı Kaydet');
        if (saveAsBtn) saveAsBtn.click();
      });
      await sleep(120);
      await page.evaluate(() => {
        const inp = document.querySelector('[data-lib-prog-card="saved_e9_base"] .lib-prog-saveas-input');
        if (inp) {
          inp.value = 'E9 Yeni Kayıt';
          inp.dispatchEvent(new Event('input', { bubbles: true }));
        }
        const btns = Array.from(document.querySelectorAll('[data-lib-prog-card="saved_e9_base"] .lib-prog-save-actions button'));
        const confirmBtn = btns.find(b => b.textContent.trim() === 'Yeni Kayıt Oluştur');
        if (confirmBtn) confirmBtn.click();
      });
      await sleep(160);
      const afterSaveAs = await page.evaluate(() => {
        const uid = typeof getActiveUserId === 'function' ? getActiveUserId() : 'demo_guest';
        const list = typeof getUserCustomPrograms === 'function' ? getUserCustomPrograms(uid) : [];
        const txt = document.getElementById('savedProgramsList')?.innerText || '';
        return {
          count: list.length,
          hasOrig: txt.includes('E9 Test Programı'),
          hasCopy: txt.includes('E9 Yeni Kayıt'),
          origLen: list.find(p => p.id === 'saved_e9_base')?.exercises?.length || 0,
          copyLen: list.find(p => p.title === 'E9 Yeni Kayıt')?.exercises?.length || 0
        };
      });

      // Orijinal kartta hareket çıkar ve Üstüne Yaz
      await page.evaluate(() => {
        const head = document.querySelector('[data-lib-prog-card="saved_e9_base"] .lib-prog-head');
        const isOpen = Boolean(document.querySelector('[data-lib-prog-card="saved_e9_base"] .lib-prog-drawer'));
        if (!isOpen && head) head.click();
      });
      await sleep(120);
      await page.evaluate(() => {
        const remBtn = document.querySelector('[data-lib-prog-card="saved_e9_base"] .lib-prog-ex-remove-btn');
        if (remBtn) remBtn.click();
      });
      await sleep(120);
      await page.evaluate(() => {
        const btns = Array.from(document.querySelectorAll('[data-lib-prog-card="saved_e9_base"] .lib-prog-save-actions button'));
        const ovBtn = btns.find(b => b.textContent.trim() === 'Üstüne Yaz');
        if (ovBtn) ovBtn.click();
      });
      await sleep(160);
      await page.evaluate(() => {
        const head = document.querySelector('[data-lib-prog-card="saved_e9_base"] .lib-prog-head');
        const isOpen = Boolean(document.querySelector('[data-lib-prog-card="saved_e9_base"] .lib-prog-drawer'));
        if (!isOpen && head) head.click();
      });
      await sleep(120);
      await page.evaluate(() => {
        const titleInp = document.querySelector('[data-lib-prog-card="saved_e9_base"] .lib-prog-title-edit-input');
        if (titleInp) {
          titleInp.value = 'E9 Güncel Başlık';
          titleInp.dispatchEvent(new Event('input', { bubbles: true }));
        }
      });
      await sleep(120);
      await page.evaluate(() => {
        const btns = Array.from(document.querySelectorAll('[data-lib-prog-card="saved_e9_base"] .lib-prog-save-actions button'));
        const ovBtn = btns.find(b => b.textContent.trim() === 'Üstüne Yaz');
        if (ovBtn) ovBtn.click();
      });
      await sleep(160);
      const afterOverwrite = await page.evaluate(() => {
        const uid = typeof getActiveUserId === 'function' ? getActiveUserId() : 'demo_guest';
        const list = typeof getUserCustomPrograms === 'function' ? getUserCustomPrograms(uid) : [];
        const orig = list.find(p => p.id === 'saved_e9_base');
        const titleTxt = document.querySelector('[data-lib-prog-card="saved_e9_base"] .lib-prog-title')?.innerText || '';
        const metaTxt = document.querySelector('[data-lib-prog-card="saved_e9_base"] .lib-prog-meta')?.innerText || '';
        const sw = document.documentElement.scrollWidth;
        // Temizle
        if (typeof saveUserCustomPrograms === 'function') saveUserCustomPrograms([], uid);
        if (typeof switchLibrarySubTab === 'function') switchLibrarySubTab('exercises');
        return {
          origLen: orig ? orig.exercises.length : -1,
          origTitle: orig ? orig.title : '',
          titleUpdated: titleTxt.includes('E9 Güncel Başlık'),
          metaShows2: metaTxt.includes('2 Hareket'),
          scrollWidth: sw
        };
      });

      const scrollDelta = Math.abs(afterOpen.afterY - beforeOpenY);
      const ok = Boolean(
        afterOpen.opened && scrollDelta <= 4 && afterOpen.scrollWidth <= 390
        && pickerCheck.modalActive && pickerCheck.clickedAdd && pickerCheck.scrollWidth <= 390
        && afterSaveAs.count === 2 && afterSaveAs.hasOrig && afterSaveAs.hasCopy
        && afterSaveAs.origLen === 3 && afterSaveAs.copyLen === 4
        && afterOverwrite.origLen === 2 && afterOverwrite.origTitle === 'E9 Güncel Başlık' && afterOverwrite.titleUpdated && afterOverwrite.metaShows2 && afterOverwrite.scrollWidth <= 390
      );
      return {
        ok,
        actual: JSON.stringify({ scrollDelta, afterOpenWidth: afterOpen.scrollWidth, pickerCheck, afterSaveAs, afterOverwrite })
      };
    });

    const passed = results.filter(r => r.ok).length;
    console.log(`🌐 [BROWSER-E2E] Mobil Gerçek Tarayıcı (390×844): ${passed}/${results.length} senaryo geçti (pageErrors=${pageErrors.length}, localHttpErrors=${localHttpErrors.length}).`);
    for (const r of results) {
      const icon = r.ok ? '✅' : '❌';
      console.log(`   ${icon} ${r.id} | ${r.title} -> ${r.actual}`);
    }
    if (pageErrors.length > 0) {
      console.error('   ❌ [PAGE ERRORS]', pageErrors);
    }
    if (localHttpErrors.length > 0) {
      console.error('   ❌ [LOCAL HTTP ERRORS]', localHttpErrors);
    }

    if (passed < results.length || pageErrors.length > 0 || localHttpErrors.length > 0) {
      process.exitCode = 1;
    }
  } finally {
    if (browser) {
      try { await browser.close(); } catch {}
    }
    if (srv && srv.server) {
      try { srv.server.close(); } catch {}
    }
  }
}

run().catch(err => {
  console.error('❌ [BROWSER-E2E FATAL]', err);
  process.exitCode = 1;
});
