// ==================== ORKESTRA ŞEFİ & 7 BAĞIMSIZ ODA KAYIT HARİTASI (tab-orchestra) ====================
window.CELIK_CHIEF_ROOMS = Object.freeze({
    "generator-guard": "js/chiefs/generator-chief.js",
    "workout-guard": "js/chiefs/workout-chief.js",
    "library-guard": "js/chiefs/library-chief.js",
    "history-guard": "js/chiefs/history-chief.js",
    "analytics-guard": "js/chiefs/analytics-chief.js",
    "profile-guard": "js/chiefs/profile-chief.js",
    "garmin-tredict-guard": "js/garmin-tredict-bridge.js",
    "bridge-customs": "js/chiefs/bridge-customs.js",
    "liaison-subchiefs": "js/chiefs/liaison-subchiefs.js",
    "shared-core": "js/chiefs/shared-core.js"
});
        // RESUME / VISIBILITY LISTENERS
        document.addEventListener('visibilitychange', () => {
            if (document.visibilityState === 'visible') {
                updateWorkoutTimerDisplay();
                updateTimerDisplay();
            }
        });
        window.addEventListener('pageshow', () => {
            updateWorkoutTimerDisplay();
            updateTimerDisplay();
        });

        // PWA SERVICE WORKER & FORCE CACHE CLEAR
        async function forceAppUpdate() {
            try {
                if ('caches' in window) {
                    const keys = await caches.keys();
                    await Promise.all(keys.map(k => caches.delete(k)));
                }
                if ('serviceWorker' in navigator) {
                    const regs = await navigator.serviceWorker.getRegistrations();
                    for (const r of regs) await r.unregister();
                }
            } catch(e) {}
            window.location.href = window.location.origin + window.location.pathname + '?v=' + Date.now();
        }

        try {
            const isLocalHost = typeof window !== 'undefined' && window.location && (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');
            if (isLocalHost && 'serviceWorker' in navigator) {
                navigator.serviceWorker.getRegistrations().then(regs => {
                    for (const r of regs) r.unregister();
                }).catch(() => {});
                if ('caches' in window) {
                    caches.keys().then(keys => {
                        keys.forEach(k => caches.delete(k));
                    }).catch(() => {});
                }
            } else if ('serviceWorker' in navigator && navigator.serviceWorker) {
                const hadInitialController = Boolean(navigator.serviceWorker.controller);
                window.addEventListener('load', () => {
                    try {
                        navigator.serviceWorker.register('./sw.js?v=378')
                            .then(reg => {
                                if (reg.update) reg.update().catch(() => {});
                                document.addEventListener('visibilitychange', () => {
                                    if (document.visibilityState === 'visible' && reg.update) {
                                        reg.update().catch(() => {});
                                    }
                                });
                            })
                            .catch(() => {});
                    } catch (e) {}
                });

                // Yalnızca önceki bir SW aktifken ve sayfa farklı bir sürümü çalıştırıyorsa yenile (aynı sürümde gereksiz reload'u önle)
                let refreshing = false;
                navigator.serviceWorker.addEventListener('controllerchange', () => {
                    if (refreshing || !hadInitialController) return;
                    const badgeEl = typeof document !== 'undefined' ? document.getElementById('appVersionBadge') : null;
                    const domVer = (badgeEl && badgeEl.textContent ? badgeEl.textContent.trim() : '') || 'v378';
                    const ctrlUrl = String((navigator.serviceWorker.controller && navigator.serviceWorker.controller.scriptURL) || '');
                    const swVerMatch = ctrlUrl.match(/[?&]v=([^&]+)/);
                    const swVer = swVerMatch ? ('v' + swVerMatch[1]) : '';
                    if (swVer && domVer && swVer === domVer) return;
                    const reloadGuardKey = 'celik_sw_ctrl_reload_' + domVer;
                    try {
                        if (typeof sessionStorage !== 'undefined' && sessionStorage.getItem(reloadGuardKey)) return;
                        if (typeof sessionStorage !== 'undefined') sessionStorage.setItem(reloadGuardKey, '1');
                    } catch (_) {}
                    refreshing = true;
                    window.location.reload();
                });
            }
        } catch (e) {}

        // INITIALIZE APPLICATION
        window.addEventListener('DOMContentLoaded', () => {
            window.generatedWorkoutNeedsPreview = false;
            ensureBilingualExerciseNames();
            initAuthDatabase();
            initFirebaseEngine();
            hydrateLocalSnapshotIfDev();
            syncAppViewState();
            const session = getSession();
            if (session) {
                // Kullanıcı talebi: Takvimi sıfırla ve izinsiz otomatik program atamalarını temizle
                if (!localStorage.getItem('celik_kodu_calendar_zeroed_v4')) {
                    purgeAllUnrequestedSchedules();
                    localStorage.setItem('celik_kodu_calendar_zeroed_v4', 'true');
                }
                applyWednesdayHammerCurlPatch();
                if (typeof window.pruneStaleWatchTelemetryAndDrafts === 'function') {
                    window.pruneStaleWatchTelemetryAndDrafts(session.userId);
                }
                if (typeof window.refreshWorkoutLogsForCurrentBodyweight === 'function') {
                    window.refreshWorkoutLogsForCurrentBodyweight(session.userId, { syncToCloud: false, skipRender: true });
                }
                updateProfileGeminiStatusUI();
                if (typeof syncAiCoachContextUI === 'function') syncAiCoachContextUI();
                renderAiHybridHeroBanner();
                updateSelectedSplitLabel();
                renderSplitCards();
                updateSelectedEquipLabel();
                updateSelectedParamLabel();
                refreshTopFitnessCardioScoreBars();
                const isDemoSession = typeof isDemoGuestSession === 'function' && isDemoGuestSession(session);
                if (isDemoSession) {
                    window.generatedWorkoutNeedsPreview = false;
                    if (typeof switchTab === 'function') switchTab('generatorTab');
                } else {
                    const hasRestored = restoreActiveWorkoutStateFromStorage();
                    if (hasRestored) {
                        switchTab('activeWorkoutTab');
                    } else {
                        renderActiveWorkout();
                    }
                }
            }
        });
    

