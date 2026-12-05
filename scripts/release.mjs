#!/usr/bin/env node
/**
 * ÇELİK KODU — Sıfır-Token Otomatik Canlıya Alma Programı
 * Kullanım:
 *   npm run release                  -> Sürümü artırır, tüm testleri geçirir, GitHub'a gönderir ve canlıyı doğrular.
 *   npm run release -- --dry-run     -> Dosyaları değiştirmeden ve push yapmadan tüm kapıları test eder.
 *   npm run release -- -m "mesaj"    -> Özel commit mesajıyla canlıya alır.
 *   npm run release -- --add dosya   -> Yeni oluşturulan izlenmeyen (untracked) dosyayı da sürüme dahil eder.
 */
import fs from 'fs';
import http from 'http';
import https from 'https';
import path from 'path';
import { execFileSync, spawnSync } from 'child_process';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = process.env.RELEASE_ROOT
  ? path.resolve(process.env.RELEASE_ROOT)
  : path.resolve(__dirname, '..');

const args = process.argv.slice(2);
const isDryRun = args.includes('--dry-run');
const skipLiveCheck = args.includes('--skip-live-check');

let customMsg = '';
let targetBranch = 'main';
const explicitAdds = [];

for (let i = 0; i < args.length; i++) {
  const arg = args[i];
  if ((arg === '-m' || arg === '--message') && args[i + 1]) {
    customMsg = String(args[i + 1]).trim();
    i++;
  } else if (arg === '--branch' && args[i + 1]) {
    targetBranch = String(args[i + 1]).trim();
    i++;
  } else if ((arg === '--add' || arg === '--include') && args[i + 1]) {
    explicitAdds.push(String(args[i + 1]).trim());
    i++;
  }
}

function runGit(gitArgs, extraEnv = {}) {
  return execFileSync('git', gitArgs, {
    cwd: ROOT,
    encoding: 'utf8',
    env: { ...process.env, ...extraEnv }
  }).trim();
}

function runCommand(cmd, cmdArgs, extraEnv = {}) {
  const res = spawnSync(cmd, cmdArgs, {
    cwd: ROOT,
    stdio: 'inherit',
    env: { ...process.env, ...extraEnv }
  });
  return res.status === 0;
}

function parseGitStatusZ() {
  const raw = execFileSync('git', ['status', '--porcelain=v1', '-z'], {
    cwd: ROOT,
    encoding: 'utf8'
  });
  const tokens = raw.split('\0');
  const trackedEntries = [];
  const untracked = [];

  for (let i = 0; i < tokens.length; i++) {
    const entry = tokens[i];
    if (!entry || entry.length < 4) continue;
    const x = entry[0];
    const y = entry[1];
    const code = entry.slice(0, 2);
    const filePath = entry.slice(3);

    if (code === '??') {
      untracked.push(filePath);
      continue;
    }

    if (x === 'R' || x === 'C' || y === 'R' || y === 'C') {
      const origPath = tokens[i + 1] || '';
      i++;
      trackedEntries.push({ code, filePath, origPath });
    } else {
      trackedEntries.push({ code, filePath, origPath: '' });
    }
  }

  return { trackedEntries, untracked };
}

function checkBranchAndUpstreamSafety(branchName) {
  const currentBranch = runGit(['rev-parse', '--abbrev-ref', 'HEAD']);
  if (currentBranch !== branchName) {
    throw new Error(
      `Yanlış git dalındasınız (${currentBranch}). Canlıya alma yalnızca '${branchName}' dalından yapılabilir.`
    );
  }

  let hasOrigin = false;
  try {
    const remotes = runGit(['remote']).split(/\r?\n/).map(s => s.trim()).filter(Boolean);
    hasOrigin = remotes.includes('origin');
  } catch {}

  if (!hasOrigin) {
    if (!isDryRun) {
      throw new Error("Git 'origin' uzak sunucusu tanımlı değil.");
    }
    return;
  }

  try {
    execFileSync('git', ['fetch', '--quiet', 'origin', branchName], {
      cwd: ROOT,
      stdio: 'pipe',
      timeout: 15000
    });
    const behindStr = runGit(['rev-list', '--count', `HEAD..origin/${branchName}`]);
    const behind = Number(behindStr) || 0;
    if (behind > 0) {
      throw new Error(
        `GitHub (${branchName}) yerel deponuzdan ${behind} kayıt ileride. Önce 'git pull --rebase origin ${branchName}' çalıştırın.`
      );
    }
  } catch (err) {
    if (err && err.message && err.message.includes('kayıt ileride')) {
      throw err;
    }
    if (!isDryRun) {
      console.warn(`⚠️  Uzak sunucu ön kontrolü atlandı (${err.message || 'bağlantı yok'}), gönderim adımında denenecek.`);
    }
  }
}

function normalizeRelPath(p) {
  return p.replace(/\\/g, '/').replace(/^\.\//, '');
}

function collectReferencedLocalFiles(indexHtml, swJs, pkgJsonStr) {
  const refs = new Set();

  // 1. index.html local css/js references
  const htmlAttrRe = /\b(?:href|src)=["']([^"'?#]+)(?:\?[^"']*)?["']/gi;
  let m;
  while ((m = htmlAttrRe.exec(indexHtml)) !== null) {
    const raw = m[1].trim();
    if (!raw || /^(https?:|data:|mailto:|tel:|\/\/|#)/i.test(raw)) continue;
    const clean = normalizeRelPath(raw.replace(/^\//, ''));
    if (clean) refs.add(clean);
  }

  // 2. sw.js ASSETS list
  const assetsBlock = swJs.match(/const\s+ASSETS\s*=\s*\[([\s\S]*?)\];/);
  if (assetsBlock) {
    const strRe = /['"]([^'"]+)['"]/g;
    let sm;
    while ((sm = strRe.exec(assetsBlock[1])) !== null) {
      const val = normalizeRelPath(sm[1].trim());
      if (val && val !== '' && val !== '.') {
        refs.add(val);
      }
    }
  }

  // 3. package.json scripts referencing local files (e.g. node scripts/foo.mjs)
  try {
    const pkg = JSON.parse(pkgJsonStr);
    const scripts = (pkg && pkg.scripts) || {};
    for (const cmd of Object.values(scripts)) {
      if (typeof cmd !== 'string') continue;
      const fileTokenRe = /(?:^|\s)((?:scripts|js|api|css)\/[A-Za-z0-9._/-]+\.(?:m?js|cjs|css|json))\b/g;
      let pm;
      while ((pm = fileTokenRe.exec(cmd)) !== null) {
        refs.add(normalizeRelPath(pm[1]));
      }
      if (/\bserver\.js\b/.test(cmd)) {
        refs.add('server.js');
      }
    }
  } catch {}

  return refs;
}

function assertNoMissingOrUntrackedReferences(refs, untrackedList, explicitAddSet) {
  const untrackedSet = new Set(untrackedList.map(normalizeRelPath));
  const blockedUntracked = [];
  const missingOnDisk = [];

  for (const rel of refs) {
    const abs = path.join(ROOT, rel);
    if (!fs.existsSync(abs)) {
      missingOnDisk.push(rel);
      continue;
    }
    if (untrackedSet.has(rel) && !explicitAddSet.has(rel)) {
      blockedUntracked.push(rel);
    }
  }

  if (missingOnDisk.length > 0) {
    throw new Error(
      `Proje dosyalarında referans verilen ancak diskte bulunamayan dosya(lar) var: ${missingOnDisk.join(', ')}`
    );
  }

  if (blockedUntracked.length > 0) {
    throw new Error(
      `Projede kullanılan şu yeni dosya(lar) henüz git takibinde değil (untracked): ${blockedUntracked.join(', ')}. ` +
      `Canlıda kırık bağlantı oluşmaması için 'git add ${blockedUntracked.join(' ')}' yapın veya '--add ${blockedUntracked[0]}' parametresiyle çalıştırın.`
    );
  }
}

function detectCurrentVersion(indexHtml, swJs, appJs) {
  const versions = [];
  const swMatch = swJs.match(/celik-kodu-cache-v(\d+)/);
  if (swMatch) versions.push(Number(swMatch[1]));

  const appMatch = appJs.match(/sw\.js\?v=(\d+)/);
  if (appMatch) versions.push(Number(appMatch[1]));

  const badgeMatch = indexHtml.match(/id="appVersionBadge"[^>]*>v(\d+)</);
  if (badgeMatch) versions.push(Number(badgeMatch[1]));

  const localAssetMatches = indexHtml.matchAll(/\b(?:href|src)=["'](?:css|js)\/[^"'?]+\?v=(\d+)["']/g);
  for (const m of localAssetMatches) {
    versions.push(Number(m[1]));
  }

  const valid = versions.filter(n => Number.isFinite(n) && n > 0);
  if (valid.length === 0) {
    throw new Error('Mevcut sürüm numarası tespit edilemedi.');
  }
  return Math.max(...valid);
}

function applyVersionBump(contentMap, nextVer) {
  const nextStr = String(nextVer);

  // Normalize ALL local css/ and js/ ?v= tags + version badges in index.html (self-heals any prior drift)
  const nextIndex = contentMap.indexHtml
    .replace(/(\b(?:href|src)=["'](?:\.\/)?(?:css|js)\/[^"'?]+\?v=)\d+(["'])/g, `$1${nextStr}$2`)
    .replace(/(id="appVersionBadge"[^>]*>)v\d+(<)/g, `$1v${nextStr}$2`)
    .replace(/(id="headerPopupVersionLabel"[^>]*>)v\d+(<)/g, `$1v${nextStr}$2`)
    .replace(/(<div[^>]*class="[^"]*\bbadge-brand\b[^"]*"[^>]*>[^<]*?•\s*)v\d+(\s*<\/div>)/g, `$1v${nextStr}$2`);

  const nextSw = contentMap.swJs.replace(
    /celik-kodu-cache-v\d+\b/g,
    `celik-kodu-cache-v${nextStr}`
  );

  const nextApp = contentMap.appJs
    .replace(/(sw\.js\?v=)\d+\b/g, `$1${nextStr}`)
    .replace(/(\|\|\s*')v\d+(')/g, `$1v${nextStr}$2`);

  return { nextIndex, nextSw, nextApp };
}

function verifyPostBumpIntegrity(nextIndex, nextSw, nextApp, nextVer) {
  const nextStr = String(nextVer);

  // 1. Check local css/js ?v= tags in index.html
  const localTagRe = /\b(?:href|src)=["'](?:\.\/)?(?:css|js)\/([^"'?]+)(?:\?v=(\d+))?["']/g;
  let totalVersionedLocal = 0;
  const mismatchedLocal = [];
  let m;
  while ((m = localTagRe.exec(nextIndex)) !== null) {
    const relAsset = m[1];
    const ver = m[2];
    if (!ver) {
      mismatchedLocal.push(`${relAsset} (?v etiketi yok)`);
    } else if (ver !== nextStr) {
      mismatchedLocal.push(`${relAsset}?v=${ver}`);
    } else {
      totalVersionedLocal++;
    }
  }
  if (mismatchedLocal.length > 0) {
    throw new Error(`index.html içinde sürümü eşleşmeyen yerel kaynak(lar) kaldı: ${mismatchedLocal.join(', ')}`);
  }
  if (totalVersionedLocal < 13) {
    throw new Error(`index.html yerel önbellek etiketi sayısı beklenenden az (${totalVersionedLocal} < 13).`);
  }

  // 2. Check both UI version badges
  const appBadge = nextIndex.match(/id="appVersionBadge"[^>]*>v(\d+)</);
  const popupBadge = nextIndex.match(/id="headerPopupVersionLabel"[^>]*>v(\d+)</);
  if (!appBadge || appBadge[1] !== nextStr) {
    throw new Error(`index.html #appVersionBadge sürümü v${nextStr} olarak doğrulanamadı.`);
  }
  if (!popupBadge || popupBadge[1] !== nextStr) {
    throw new Error(`index.html #headerPopupVersionLabel sürümü v${nextStr} olarak doğrulanamadı.`);
  }

  // 3. Check sw.js cache name & app-shell pre-cache size budget (< 6 MB, 0 mp4/gif)
  if (!new RegExp(`const\\s+CACHE_NAME\\s*=\\s*['"]celik-kodu-cache-v${nextStr}['"]`).test(nextSw)) {
    throw new Error(`sw.js CACHE_NAME v${nextStr} olarak güncellenemedi.`);
  }
  const assetsBlock = nextSw.match(/const\s+ASSETS\s*=\s*\[([\s\S]*?)\];/);
  if (!assetsBlock) {
    throw new Error('sw.js içinde ASSETS dizisi bulunamadı.');
  }
  let totalPreCacheBytes = 0;
  const strRe = /['"]([^'"]+)['"]/g;
  let sm;
  while ((sm = strRe.exec(assetsBlock[1])) !== null) {
    const rawEntry = sm[1].trim();
    if (/\.(mp4|gif|webm|mov)(\?|$)/i.test(rawEntry)) {
      throw new Error(`sw.js ASSETS içinde ağır medya dosyası tespit edildi (${rawEntry}). Açılış hızı için engellendi.`);
    }
    const cleanRel = normalizeRelPath(rawEntry);
    if (!cleanRel || cleanRel === '.') continue;
    const absAsset = path.join(ROOT, cleanRel);
    if (!fs.existsSync(absAsset)) {
      throw new Error(`sw.js ASSETS içindeki dosya bulunamadı: ${cleanRel}`);
    }
    totalPreCacheBytes += fs.statSync(absAsset).size;
  }
  const maxPreCacheBytes = 6 * 1024 * 1024;
  if (totalPreCacheBytes > maxPreCacheBytes) {
    throw new Error(
      `sw.js ön-yükleme boyutu sınırı aşıldı (${(totalPreCacheBytes / 1048576).toFixed(2)} MB > 6.00 MB).`
    );
  }

  // 4. Check js/app.js SW registration & fallback version
  if (!nextApp.includes(`./sw.js?v=${nextStr}`)) {
    throw new Error(`js/app.js içinde ./sw.js?v=${nextStr} kaydı doğrulanamadı.`);
  }
  if (!new RegExp(`\\|\\|\\s*['"]v${nextStr}['"]`).test(nextApp)) {
    throw new Error(`js/app.js içinde domVer yedek sürümü v${nextStr} olarak doğrulanamadı.`);
  }
}

function checkSyntaxAll() {
  const targets = [
    'server.js',
    'api/tredict.mjs',
    'sw.js',
    'js/app.js',
    'js/garmin-tredict-bridge.js',
    'scripts/tab-watchdog.js',
    'scripts/release.mjs'
  ];
  const chiefsDir = path.join(ROOT, 'js', 'chiefs');
  if (fs.existsSync(chiefsDir)) {
    for (const f of fs.readdirSync(chiefsDir)) {
      if (f.endsWith('.js')) targets.push(path.join('js', 'chiefs', f));
    }
  }
  for (const rel of targets) {
    const abs = path.join(ROOT, rel);
    if (!fs.existsSync(abs)) continue;
    const res = spawnSync('node', ['--check', abs], { cwd: ROOT, encoding: 'utf8' });
    if (res.status !== 0) {
      throw new Error(`Sözdizimi hatası (${rel}): ${res.stderr || res.stdout}`);
    }
  }
}

function httpGetRaw(targetUrl, timeoutMs = 8000) {
  return new Promise((resolve, reject) => {
    const u = new URL(targetUrl);
    const mod = u.protocol === 'https:' ? https : http;
    const req = mod.get(
      u,
      {
        headers: {
          'Cache-Control': 'no-cache, no-store, must-revalidate',
          Pragma: 'no-cache',
          'User-Agent': 'CelikKodu-ReleaseVerifier/1.0'
        },
        timeout: timeoutMs
      },
      res => {
        if (res.statusCode && res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
          res.resume();
          const redirected = new URL(res.headers.location, u).toString();
          httpGetRaw(redirected, timeoutMs).then(resolve, reject);
          return;
        }
        let body = '';
        res.setEncoding('utf8');
        res.on('data', chunk => {
          body += chunk;
        });
        res.on('end', () => {
          resolve({ status: res.statusCode || 0, body });
        });
      }
    );
    req.on('timeout', () => {
      req.destroy(new Error('HTTP timeout'));
    });
    req.on('error', reject);
  });
}

async function verifyLiveDeployment(expectedVer) {
  const liveBase = process.env.RELEASE_LIVE_URL || 'https://fitness.kantarci.io/';
  const bridgeUrl = process.env.RELEASE_BRIDGE_URL || 'https://celik-kodu.vercel.app/api/tredict/ai-status';
  const useDirectHttp = Boolean(process.env.RELEASE_LIVE_URL || process.env.RELEASE_BRIDGE_URL);
  const timeoutMs = Number(process.env.RELEASE_LIVE_TIMEOUT_MS) || 95000;
  const pollIntervalMs = Number(process.env.RELEASE_LIVE_POLL_MS) || 5000;
  const deadline = Date.now() + timeoutMs;
  let liveOk = false;

  const fetchText = async (urlStr) => {
    if (useDirectHttp) {
      const r = await httpGetRaw(urlStr, 8000);
      return { ok: r.status >= 200 && r.status < 300, text: r.body };
    }
    const resp = await fetch(urlStr, {
      cache: 'no-store',
      headers: { 'Cache-Control': 'no-cache, no-store, must-revalidate', Pragma: 'no-cache' },
      signal: AbortSignal.timeout(8000)
    });
    return { ok: resp.ok, text: resp.ok ? await resp.text() : '' };
  };

  console.log(`\n🌐 Canlı yayın doğrulanıyor (v${expectedVer})...`);
  while (Date.now() < deadline) {
    try {
      const sep = liveBase.includes('?') ? '&' : '?';
      const liveUrl = `${liveBase}${sep}nocache=${Date.now()}`;
      const resp = await fetchText(liveUrl);
      if (resp.ok) {
        const html = resp.text;
        if (html.includes(`css/style.css?v=${expectedVer}`) && html.includes(`>v${expectedVer}<`)) {
          liveOk = true;
          break;
        }
      }
    } catch {}
    if (Date.now() + pollIntervalMs >= deadline) break;
    await new Promise(r => setTimeout(r, pollIntervalMs));
  }

  let bridgeOk = false;
  try {
    const bResp = await fetchText(bridgeUrl);
    if (bResp.ok) {
      const data = JSON.parse(bResp.text);
      bridgeOk = Boolean(data && data.ok);
    }
  } catch {}

  return { liveOk, bridgeOk };
}

async function main() {
  console.log(`🚀 ÇELİK KODU — Otomatik Canlıya Alma (${isDryRun ? 'KURU TEST / DRY-RUN' : 'CANLI YAYIN'})`);

  checkBranchAndUpstreamSafety(targetBranch);

  const explicitAddNormalized = explicitAdds.map(normalizeRelPath).filter(Boolean);
  for (const rel of explicitAddNormalized) {
    if (!fs.existsSync(path.join(ROOT, rel))) {
      throw new Error(`--add ile belirtilen dosya bulunamadı: ${rel}`);
    }
  }
  const explicitAddSet = new Set(explicitAddNormalized);

  const { trackedEntries, untracked } = parseGitStatusZ();
  const remainingUntracked = untracked.filter(u => !explicitAddSet.has(normalizeRelPath(u)));
  if (remainingUntracked.length > 0) {
    console.log(`⚠️  İzlenmeyen (canlıya alınmayacak) dosyalar: ${remainingUntracked.join(', ')}`);
  }

  const indexPath = path.join(ROOT, 'index.html');
  const swPath = path.join(ROOT, 'sw.js');
  const appPath = path.join(ROOT, 'js', 'app.js');
  const pkgPath = path.join(ROOT, 'package.json');

  const origIndex = fs.readFileSync(indexPath, 'utf8');
  const origSw = fs.readFileSync(swPath, 'utf8');
  const origApp = fs.readFileSync(appPath, 'utf8');
  const origPkg = fs.existsSync(pkgPath) ? fs.readFileSync(pkgPath, 'utf8') : '{}';

  // Ensure no file referenced by index.html, sw.js, or package.json is missing or left untracked
  const referencedFiles = collectReferencedLocalFiles(origIndex, origSw, origPkg);
  assertNoMissingOrUntrackedReferences(referencedFiles, untracked, explicitAddSet);

  const hasChangesToRelease = trackedEntries.length > 0 || explicitAddNormalized.length > 0;
  if (!isDryRun && !hasChangesToRelease) {
    console.log('ℹ️  Canlıya alınacak yeni değişiklik bulunamadı.');
    process.exit(0);
  }

  const origHead = runGit(['rev-parse', 'HEAD']);
  const initiallyStagedPaths = trackedEntries
    .filter(e => e.code[0] !== ' ' && e.code[0] !== '?')
    .map(e => e.filePath);

  const curVer = detectCurrentVersion(origIndex, origSw, origApp);
  const nextVer = curVer + 1;
  console.log(`📦 Sürüm: v${curVer} -> v${nextVer}`);

  const { nextIndex, nextSw, nextApp } = applyVersionBump(
    { indexHtml: origIndex, swJs: origSw, appJs: origApp },
    nextVer
  );

  if (nextIndex === origIndex && nextSw === origSw && nextApp === origApp) {
    throw new Error('Sürüm etiketi güncellenemedi (eşleşme eksik).');
  }

  // Validate version tags & Service Worker pre-cache budget BEFORE touching disk or running heavy tests
  verifyPostBumpIntegrity(nextIndex, nextSw, nextApp, nextVer);

  let filesWritten = false;
  let indexMutated = false;
  let commitCreated = false;

  const rollback = () => {
    try {
      if (commitCreated) {
        runGit(['reset', '--soft', origHead]);
      }
      if (indexMutated || commitCreated) {
        runGit(['reset', 'HEAD']);
        if (initiallyStagedPaths.length > 0) {
          runGit(['add', '--', ...initiallyStagedPaths]);
        }
      }
    } catch (gitErr) {
      console.error(`⚠️  Git geri alma uyarısı: ${gitErr.message}`);
    }

    if (filesWritten) {
      fs.writeFileSync(indexPath, origIndex, 'utf8');
      fs.writeFileSync(swPath, origSw, 'utf8');
      fs.writeFileSync(appPath, origApp, 'utf8');
    }
    console.log(`↩️  Hata nedeniyle git kaydı ve dosyalar v${curVer} sürümüne eksiksiz geri alındı.`);
  };

  if (!isDryRun) {
    fs.writeFileSync(indexPath, nextIndex, 'utf8');
    fs.writeFileSync(swPath, nextSw, 'utf8');
    fs.writeFileSync(appPath, nextApp, 'utf8');
    filesWritten = true;
  }

  try {
    console.log('🔍 Sözdizimi kontrolleri yapılıyor...');
    checkSyntaxAll();

    const verifyScript = process.env.RELEASE_VERIFY_SCRIPT || 'verify';
    console.log('🛡️  7 Şef Bekçisi ve Gerçek Mobil Tarayıcı Testi çalıştırılıyor...');
    const verifyOk = runCommand('npm', ['run', verifyScript]);
    if (!verifyOk) {
      throw new Error(`Doğrulama kapısı (npm run ${verifyScript}) başarısız oldu.`);
    }

    if (isDryRun) {
      console.log(`\n✅ KURU TEST TAMAMLANDI: v${curVer} -> v${nextVer} geçişi ve tüm doğrulama kapıları hazır.`);
      return;
    }

    // Stage all tracked modifications/deletions/renames safely without touching untracked ?? files
    indexMutated = true;
    runGit(['add', '-u']);
    runGit(['add', '--', 'index.html', 'sw.js', 'js/app.js', ...explicitAddNormalized]);

    const commitTitle = customMsg
      ? `${customMsg} (v${nextVer})`
      : `chore: release v${nextVer}`;
    runGit(['commit', '-m', commitTitle]);
    commitCreated = true;

    const newHeadSha = runGit(['rev-parse', 'HEAD']);

    console.log('📤 GitHub canlı sunucusuna gönderiliyor...');
    const pushOk = runCommand('git', ['push', 'origin', targetBranch], {
      CELIK_VERIFIED_COMMIT: newHeadSha
    });
    if (!pushOk) {
      throw new Error(`git push origin ${targetBranch} başarısız oldu.`);
    }

    if (!skipLiveCheck) {
      const { liveOk, bridgeOk } = await verifyLiveDeployment(nextVer);
      console.log(`   • GitHub Pages (v${nextVer}): ${liveOk ? '✅ Aktif' : '⏳ Henüz CDN önbelleğinde (60 sn içinde yansır)'}`);
      console.log(`   • Vercel Bulut Köprüsü: ${bridgeOk ? '✅ Aktif' : '⚠️ Yanıt alınamadı'}`);
    }

    console.log(`\n🎉 v${nextVer} başarıyla canlıya alındı!`);
  } catch (err) {
    if (!isDryRun) {
      rollback();
    }
    console.error(`\n❌ Canlıya alma durduruldu: ${err && err.message ? err.message : String(err)}`);
    process.exit(1);
  }
}

main();
