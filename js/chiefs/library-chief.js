// ==================== ODA 3: KÜTÜPHANE & KİŞİSEL HAVUZ ŞEFİ (library-guard) ====================
        // ==================== KULLANICI ÖZEL HAVUZ & GİZLEME YASASI ====================
        function purgeExcludedExerciseFromSavedPlans(exId) {
            if (!exId) return;
            try {
                const uid = typeof getActiveUserId === 'function' ? getActiveUserId() : null;
                const stripEx = (arr) => Array.isArray(arr) ? arr.filter(item => item && item.id !== exId && item.exId !== exId) : arr;
                const cleanGenWorkoutKey = (storageKey, requireUidMatch) => {
                    const rawGen = localStorage.getItem(storageKey);
                    if (!rawGen || !rawGen.includes(exId)) return;
                    const parsedGen = JSON.parse(rawGen);
                    if (!parsedGen || typeof parsedGen !== 'object') return;
                    if (requireUidMatch && parsedGen.userId && uid && parsedGen.userId !== uid) return;
                    if (Array.isArray(parsedGen.exercises)) {
                        const next = stripEx(parsedGen.exercises);
                        if (next.length !== parsedGen.exercises.length) {
                            parsedGen.exercises = next;
                            if (typeof persistLastGeneratedWorkout === 'function') {
                                persistLastGeneratedWorkout(parsedGen, parsedGen.userId || uid, { skipCloudSync: true });
                            } else {
                                localStorage.setItem(storageKey, JSON.stringify(parsedGen));
                            }
                        }
                    }
                };
                if (uid) cleanGenWorkoutKey(`celik_kodu_last_generated_workout_${uid}`, true);
                cleanGenWorkoutKey('celik_kodu_last_generated_workout', true);
                if (typeof currentGeneratedWorkout !== 'undefined' && currentGeneratedWorkout && Array.isArray(currentGeneratedWorkout.exercises)) {
                    currentGeneratedWorkout.exercises = stripEx(currentGeneratedWorkout.exercises);
                }
                if (typeof activeWorkoutSession !== 'undefined' && activeWorkoutSession && Array.isArray(activeWorkoutSession.exercises)) {
                    activeWorkoutSession.exercises = stripEx(activeWorkoutSession.exercises);
                }
                if (typeof customRoutineState !== 'undefined' && customRoutineState && Array.isArray(customRoutineState.exercises)) {
                    customRoutineState.exercises = stripEx(customRoutineState.exercises);
                }
                for (let i = 0; i < localStorage.length; i++) {
                    const k = localStorage.key(i);
                    if (!k) continue;
                    if (
                        k.startsWith('celik_kodu_active_state_') ||
                        k.startsWith('celik_kodu_weekly_schedule_') ||
                        k.startsWith('celik_kodu_next_weekly_schedule_') ||
                        k.startsWith('celik_kodu_date_schedule_') ||
                        k.startsWith('celik_kodu_date_overrides_') ||
                        k.startsWith('celik_kodu_pending_ai_weekly_')
                    ) {
                        const rawVal = localStorage.getItem(k);
                        if (!rawVal || !rawVal.includes(exId)) continue;
                        const obj = JSON.parse(rawVal);
                        if (!obj || typeof obj !== 'object') continue;
                        let changed = false;
                        if (Array.isArray(obj.exercises)) {
                            const next = stripEx(obj.exercises);
                            if (next.length !== obj.exercises.length) { obj.exercises = next; changed = true; }
                        }
                        if (obj.workout && Array.isArray(obj.workout.exercises)) {
                            const next = stripEx(obj.workout.exercises);
                            if (next.length !== obj.workout.exercises.length) { obj.workout.exercises = next; changed = true; }
                        }
                        Object.keys(obj).forEach(subKey => {
                            const dayObj = obj[subKey];
                            if (dayObj && typeof dayObj === 'object') {
                                if (Array.isArray(dayObj.exercises)) {
                                    const next = stripEx(dayObj.exercises);
                                    if (next.length !== dayObj.exercises.length) { dayObj.exercises = next; changed = true; }
                                }
                                if (dayObj.customWorkout && Array.isArray(dayObj.customWorkout.exercises)) {
                                    const next = stripEx(dayObj.customWorkout.exercises);
                                    if (next.length !== dayObj.customWorkout.exercises.length) { dayObj.customWorkout.exercises = next; changed = true; }
                                }
                            }
                        });
                        if (changed) {
                            localStorage.setItem(k, JSON.stringify(obj));
                        }
                    }
                }
            } catch (e) {}
        }

        function getExcludedExercisesStorageKey(targetUid) {
            const uid = targetUid
                || (typeof getActiveUserId === 'function' ? getActiveUserId() : null)
                || (window.CelikLiaisonSubChiefs && typeof window.CelikLiaisonSubChiefs.resolveCanonicalActiveUid === 'function'
                    ? window.CelikLiaisonSubChiefs.resolveCanonicalActiveUid()
                    : null);
            return uid ? `celik_excluded_exercises_${uid}` : 'celik_excluded_exercises';
        }

        function getExcludedExercisesUpdatedAt(targetUid) {
            const uid = targetUid || (typeof getActiveUserId === 'function' ? getActiveUserId() : null);
            if (!uid) return 0;
            try {
                const n = Number(localStorage.getItem(`celik_excluded_updated_at_${uid}`) || 0);
                return (Number.isFinite(n) && n > 0) ? n : 0;
            } catch (e) {
                return 0;
            }
        }

        let _excludedCacheDepth = 0;
        let _excludedScopeMap = new Map();

        function invalidateExcludedExercisesCache() {
            _excludedScopeMap.clear();
        }
        window.invalidateExcludedExercisesCache = invalidateExcludedExercisesCache;

        function beginExcludedExercisesCacheScope() {
            if (_excludedCacheDepth === 0) {
                _excludedScopeMap.clear();
            }
            _excludedCacheDepth++;
        }
        window.beginExcludedExercisesCacheScope = beginExcludedExercisesCacheScope;

        function endExcludedExercisesCacheScope() {
            if (_excludedCacheDepth > 0) {
                _excludedCacheDepth--;
            }
            if (_excludedCacheDepth === 0) {
                _excludedScopeMap.clear();
            }
        }
        window.endExcludedExercisesCacheScope = endExcludedExercisesCacheScope;

        function _loadExcludedEntry(targetUid) {
            const uid = targetUid || (typeof getActiveUserId === 'function' ? getActiveUserId() : null);
            const cacheKey = uid || '__anon__';
            if (_excludedCacheDepth > 0 && _excludedScopeMap.has(cacheKey)) {
                return _excludedScopeMap.get(cacheKey);
            }
            const scopedKey = getExcludedExercisesStorageKey(uid);
            let raw = localStorage.getItem(scopedKey);
            if (!raw && uid === 'usr_admin') {
                raw = localStorage.getItem('celik_excluded_exercises');
            }
            let arr = typeof sanitizeExcludedExerciseIds === 'function'
                ? sanitizeExcludedExerciseIds(JSON.parse(raw || '[]'))
                : JSON.parse(raw || '[]');
            if (!Array.isArray(arr)) arr = [];
            if (uid === 'usr_admin' && typeof EXERCISES_DB !== 'undefined' && Array.isArray(EXERCISES_DB) && EXERCISES_DB.some(e => e && e.id === 'bw_sissy_squat') && !localStorage.getItem('celik_excl_seed_sissy_v1')) {
                if (!arr.includes('bw_sissy_squat')) {
                    arr.push('bw_sissy_squat');
                    localStorage.setItem(scopedKey, JSON.stringify(arr));
                }
                localStorage.setItem('celik_excl_seed_sissy_v1', '1');
                purgeExcludedExerciseFromSavedPlans('bw_sissy_squat');
            }
            const entry = { arr, set: new Set(arr) };
            if (_excludedCacheDepth > 0) {
                _excludedScopeMap.set(cacheKey, entry);
            }
            return entry;
        }

        function getUserExcludedExerciseIds(targetUid) {
            try {
                return _loadExcludedEntry(targetUid).arr.slice();
            } catch(e) {
                return [];
            }
        }
        getUserExcludedExerciseIds();

        function setUserExcludedExerciseIds(arr, options = {}) {
            try {
                const uid = options.uid || (typeof getActiveUserId === 'function' ? getActiveUserId() : null);
                const scopedKey = getExcludedExercisesStorageKey(uid);
                const cleanArr = typeof sanitizeExcludedExerciseIds === 'function'
                    ? sanitizeExcludedExerciseIds(arr)
                    : (Array.isArray(arr) ? arr : []);
                localStorage.setItem(scopedKey, JSON.stringify(cleanArr));
                if (uid === 'usr_admin') {
                    localStorage.setItem('celik_excluded_exercises', JSON.stringify(cleanArr));
                }
                if (uid) {
                    const ts = (Number.isFinite(Number(options.updatedAt)) && Number(options.updatedAt) >= 0)
                        ? Number(options.updatedAt)
                        : Date.now();
                    localStorage.setItem(`celik_excluded_updated_at_${uid}`, String(ts));
                }
                invalidateExcludedExercisesCache();
                if (!options.fromCloud && !options.skipCloudSync && typeof window.scheduleUserStateCloudSync === 'function') {
                    window.scheduleUserStateCloudSync(uid);
                }
            } catch(e) {}
        }

        function isExerciseExcludedByUser(exId) {
            if (!exId) return false;
            try {
                return _loadExcludedEntry().set.has(exId);
            } catch(e) {
                return false;
            }
        }

        function toggleExcludeExercise(exId, opts = {}) {
            if (!exId) return [];
            if (opts && opts.silent) {
                const current = getUserExcludedExerciseIds();
                const isAdding = !current.includes(exId);
                const next = isAdding ? [...current, exId] : current.filter(id => id !== exId);
                const saved = setUserExcludedExerciseIds(next, { skipCloudSync: true });
                if (isAdding && window.CelikLiaisonSubChiefs && typeof window.CelikLiaisonSubChiefs.inspectLibraryExclusionChange === 'function') {
                    if (typeof currentGeneratedWorkout !== 'undefined' && currentGeneratedWorkout && !window.currentGeneratedWorkout) {
                        window.currentGeneratedWorkout = currentGeneratedWorkout;
                    }
                    window.CelikLiaisonSubChiefs.inspectLibraryExclusionChange(exId);
                    if (typeof currentGeneratedWorkout !== 'undefined' && window.currentGeneratedWorkout) {
                        currentGeneratedWorkout = window.currentGeneratedWorkout;
                    }
                }
                return saved;
            }
            return toggleExerciseExclusionAndRefresh(exId);
        }
        window.toggleExcludeExercise = toggleExcludeExercise;

        function toggleExerciseExclusionAndRefresh(exId) {
            if (!exId) return false;
            const ex = EXERCISES_DB.find(e => e.id === exId);
            const exName = ex ? ex.name : exId;
            let list = getUserExcludedExerciseIds();
            const idx = list.indexOf(exId);
            let isNowExcluded = false;

            if (idx >= 0) {
                list.splice(idx, 1);
                isNowExcluded = false;
                if (typeof showToast === 'function') {
                    showToast(`"${exName}" geri alındı.`);
                }
            } else {
                list.push(exId);
                isNowExcluded = true;
                if (typeof showToast === 'function') {
                    showToast(`"${exName}" gizlendi.`);
                }
            }

            setUserExcludedExerciseIds(list);
            if (isNowExcluded) {
                purgeExcludedExerciseFromSavedPlans(exId);
                if (window.CelikLiaisonSubChiefs && typeof window.CelikLiaisonSubChiefs.inspectLibraryExclusionChange === 'function') {
                    if (typeof currentGeneratedWorkout !== 'undefined' && currentGeneratedWorkout && !window.currentGeneratedWorkout) {
                        window.currentGeneratedWorkout = currentGeneratedWorkout;
                    }
                    window.CelikLiaisonSubChiefs.inspectLibraryExclusionChange(exId);
                    if (typeof currentGeneratedWorkout !== 'undefined' && window.currentGeneratedWorkout) {
                        currentGeneratedWorkout = window.currentGeneratedWorkout;
                    }
                }
            }

            if (typeof updateExDetailModalHideButton === 'function') {
                updateExDetailModalHideButton(exId);
            }
            if (typeof renderLibraryExerciseCatalog === 'function') {
                renderLibraryExerciseCatalog();
            }
            if (typeof renderStudioExerciseCatalog === 'function') {
                renderStudioExerciseCatalog();
            }
            if (typeof renderGeneratedWorkout === 'function' && currentGeneratedWorkout) {
                renderGeneratedWorkout();
            }
            if (typeof renderActiveWorkout === 'function' && activeWorkoutSession) {
                renderActiveWorkout();
            }
            if (typeof renderExercisePicker === 'function' && document.getElementById('exercisePickerModal')?.classList.contains('active')) {
                renderExercisePicker();
            }
            return isNowExcluded;
        }

        function updateExDetailModalHideButton(exId) {
            const btn = document.getElementById('btnExDetailToggleHide');
            if (!btn) return;
            const isExcluded = isExerciseExcludedByUser(exId);
            if (isExcluded) {
                btn.innerHTML = 'Geri Al';
                btn.style.color = '#15803D';
                btn.style.borderColor = '#10b981';
                btn.style.background = 'rgba(16, 185, 129, 0.15)';
                btn.title = 'Aktif havuzunuza geri ekleyin';
            } else {
                btn.innerHTML = 'Gizle';
                btn.style.color = '#DC2626';
                btn.style.borderColor = 'rgba(239, 68, 68, 0.4)';
                btn.style.background = 'rgba(239, 68, 68, 0.1)';
                btn.title = 'Kişisel havuzunuzdan gizleyin';
            }
        }

        function getEffectiveExerciseCategory(ex) {
            if (!ex) return '';
            if (ex.id === 'db_lying_leg_curl') return 'legs_hinge';
            if (ex.id === 'db_standing_calf_raise' || ex.id === 'bw_sissy_squat') return 'legs_quad';
            return ex.category || '';
        }

        function filterExercises(category, excludeIds = []) {
            return EXERCISES_DB.filter(ex => {
                if (isExerciseExcludedByUser(ex.id)) return false;
                if (excludeIds.includes(ex.id)) return false;
                if (!isExerciseEquipmentAvailable(ex)) return false;
                if (category === 'any') return true;
                const effCat = getEffectiveExerciseCategory(ex);
                if (Array.isArray(category)) return category.includes(effCat);
                return effCat === category;
            });
        }


        // ==================== LIBRARY & SAVED PROGRAMS ====================
        function saveGeneratedToLibrary() {
            if (!currentGeneratedWorkout) return;
            const user = typeof getActiveUser === 'function' ? getActiveUser() : null;
            const uid = (user && user.id) || (typeof getActiveUserId === 'function' ? getActiveUserId() : null);
            if (!uid) return;

            const name = prompt("Bu antrenman programı için bir isim verin:", currentGeneratedWorkout.title);
            if (!name || !name.trim()) return;

            const programToSave = JSON.parse(JSON.stringify(currentGeneratedWorkout));
            programToSave.id = 'saved_' + Date.now();
            programToSave.title = name.trim().slice(0, 160);
            programToSave.isCustom = true;
            programToSave.updatedAt = Date.now();

            upsertUserCustomProgram(programToSave, uid);
            if (typeof renderLibrary === 'function') renderLibrary();
            if (typeof showToast === 'function') {
                showToast("Program kütüphaneye kaydedildi.");
            } else {
                alert("Program başarıyla kütüphanenize kaydedildi.");
            }
        }

        // ==================== LIBRARY SUB-TABS & EXERCISE CATALOG ====================
        let currentLibrarySubTab = 'exercises';

        function updateLibrarySubTabButtons() {
            const btnEx = document.getElementById('libSubTabExercisesBtn');
            const btnProg = document.getElementById('libSubTabProgramsBtn');
            const isProg = currentLibrarySubTab === 'programs';
            if (btnEx && btnEx.parentElement) {
                btnEx.parentElement.style.background = '#121024';
                btnEx.parentElement.style.borderColor = 'rgba(167, 139, 250, 0.25)';
            }
            if (btnEx) {
                if (!isProg) {
                    btnEx.style.background = 'linear-gradient(135deg, #7C3AED 0%, #5B21B6 100%)';
                    btnEx.style.backgroundColor = '#6D28D9';
                    btnEx.style.color = '#FFFFFF';
                } else {
                    btnEx.style.background = 'transparent';
                    btnEx.style.backgroundColor = 'transparent';
                    btnEx.style.color = '#CBD5E1';
                }
            }
            if (btnProg) {
                if (isProg) {
                    btnProg.style.background = 'linear-gradient(135deg, #7C3AED 0%, #5B21B6 100%)';
                    btnProg.style.backgroundColor = '#6D28D9';
                    btnProg.style.color = '#FFFFFF';
                } else {
                    btnProg.style.background = 'transparent';
                    btnProg.style.backgroundColor = 'transparent';
                    btnProg.style.color = '#CBD5E1';
                }
                const savedCount = typeof getUserCustomPrograms === 'function' ? getUserCustomPrograms().length : 0;
                btnProg.textContent = savedCount > 0 ? `Programlarım (${savedCount})` : 'Programlarım';
            }
        }

        function switchLibrarySubTab(tab) {
            currentLibrarySubTab = (tab === 'programs') ? 'programs' : 'exercises';
            const paneProg = document.getElementById('libPanePrograms');
            const paneEx = document.getElementById('libPaneExercises');

            if (paneProg) paneProg.style.display = currentLibrarySubTab === 'programs' ? 'block' : 'none';
            if (paneEx) paneEx.style.display = currentLibrarySubTab === 'programs' ? 'none' : 'block';

            updateLibrarySubTabButtons();
            if (currentLibrarySubTab === 'programs') {
                renderSavedProgramsPane();
            } else {
                renderLibraryExerciseCatalog();
            }
        }

        function openExerciseLibraryTab(searchQuery = '') {
            switchTab('libraryTab');
            switchLibrarySubTab('exercises');
            if (searchQuery) {
                const inp = document.getElementById('libExSearchInput');
                if (inp) inp.value = searchQuery;
            }
            renderLibraryExerciseCatalog();
        }

        function normalizeSearchTextTR(str) {
            if (!str) return '';
            return String(str)
                .toLocaleLowerCase('tr-TR')
                .replace(/ı/g, 'i')
                .replace(/İ/g, 'i')
                .replace(/ğ/g, 'g')
                .replace(/ü/g, 'u')
                .replace(/ş/g, 's')
                .replace(/ö/g, 'o')
                .replace(/ç/g, 'c')
                .normalize('NFD')
                .replace(/[\u0300-\u036f]/g, '')
                .replace(/['’`\-_\/()]/g, ' ')
                .replace(/\s+/g, ' ')
                .trim();
        }

        const EXERCISE_BILINGUAL_NAME_PATCHES = {
            db_farmers_walk: "Çiftçi Yürüyüşü (Farmer's Walk / Carry)",
            db_suitcase_carry: "Tek El Çanta Taşıma (Suitcase Carry)",
            db_walking_lunge: "Yürüyerek Lunge (Walking Lunge)"
        };

        let _bilingualNamesPatched = false;
        function ensureBilingualExerciseNames() {
            if (_bilingualNamesPatched) return;
            if (typeof EXERCISES_DB === 'undefined' || !Array.isArray(EXERCISES_DB)) return;
            EXERCISES_DB.forEach(ex => {
                if (ex && EXERCISE_BILINGUAL_NAME_PATCHES[ex.id]) {
                    if (!ex.searchAliases) ex.searchAliases = EXERCISE_BILINGUAL_NAME_PATCHES[ex.id];
                    delete ex._cachedSearchHaystack;
                }
            });
            _bilingualNamesPatched = true;
        }

        const EXERCISE_SEARCH_SYNONYMS = {
            db_farmers_walk: "ciftci yuruyusu ciftci tasimasi cift yuruyus farmer walk farmers walk farmer carry farmers carry agirlik tasima",
            db_suitcase_carry: "tek el canta tasima valiz tasima suitcase carry",
            db_walking_lunge: "yuruyerek lunge adim lunge walking lunge",
            db_swing: "kettlebell dambil swing salinim rus swing",
            bw_pushup: "sinav push up pushup",
            bw_pullup: "barfiks pull up pullup",
            bw_chinup: "barfiks chin up chinup",
            bw_plank: "plank karin",
            bw_burpee: "burpee kondisyon",
            bw_jumping_jack: "jumping jack yildiz sicrama ziplama kardiyo kondisyon isinma",
            bw_high_knees: "high knees dize cekerek kosu diz cekme kardiyo isinma",
            bw_jump_rope: "jump rope ip atlama golge ip sicrama kalf kardiyo",
            bw_skater_jumps: "skater jumps paten sicramasi yanal sicrama",
            bw_plank_jacks: "plank jacks plank bacak ac kapa karin kardiyo",
            bw_squat_thrust: "squat thrust yarim burpee kondisyon",
            bw_lateral_shuffle: "lateral shuffle yanal kayma hizli adimlama ceviklik kisa bant mini band",
            cond_indoor_row: "kurek cekme indoor row rowing ergometre kardiyo kondisyon isinma",
            cond_walking: "yuruyus walking doga yuruyusu hiking kardiyo kondisyon",
            cond_running: "kosu kosu bandi running treadmill jog sprint kardiyo kondisyon"
        };

        function getExerciseSearchHaystack(ex) {
            if (!ex) return '';
            if (typeof ex._cachedSearchHaystack === 'string') return ex._cachedSearchHaystack;
            const eqLabel = (typeof formatExerciseEquipmentText === 'function' ? formatExerciseEquipmentText(ex) : '')
                || ((typeof EQUIP_LABELS !== 'undefined' && EQUIP_LABELS[ex.equipment]?.label) || '');
            const syn = EXERCISE_SEARCH_SYNONYMS[ex.id] || '';
            const patchedName = EXERCISE_BILINGUAL_NAME_PATCHES[ex.id] || '';
            ex._cachedSearchHaystack = normalizeSearchTextTR(
                (ex.name || '') + ' ' +
                (ex.searchAliases || '') + ' ' +
                patchedName + ' ' +
                (ex.id || '') + ' ' +
                (ex.muscle || '') + ' ' +
                (ex.cue || '') + ' ' +
                (ex.equipment || '') + ' ' +
                eqLabel + ' ' +
                (ex.category || '') + ' ' +
                ((Array.isArray(ex.tags) && ex.tags.includes('functional_fitness')) ? 'fonksiyonel fitness functional ' : '') +
                syn
            );
            return ex._cachedSearchHaystack;
        }

        function matchesExerciseSearch(ex, rawQuery, precomputedTokens = null) {
            if (!rawQuery && !precomputedTokens) return true;
            const tokens = precomputedTokens || normalizeSearchTextTR(rawQuery).split(' ').filter(Boolean);
            if (tokens.length === 0) return true;
            const haystack = getExerciseSearchHaystack(ex);
            return tokens.every(tok => haystack.includes(tok));
        }

        function clearLibExSearch() {
            const inp = document.getElementById('libExSearchInput');
            if (inp) inp.value = '';
            renderLibraryExerciseCatalog();
        }

        let currentLibraryExerciseMode = 'fitness'; // 'fitness' | 'cardio'

        function updateLibraryModeButtons() {
            const modes = [
                ['fitness', document.getElementById('libModeFitnessBtn')],
                ['functional', document.getElementById('libModeFunctionalBtn')],
                ['cardio', document.getElementById('libModeCardioBtn')]
            ];
            const fitBtn = modes[0][1];
            if (fitBtn && fitBtn.parentElement) {
                fitBtn.parentElement.style.background = '#121024';
                fitBtn.parentElement.style.borderColor = 'rgba(167, 139, 250, 0.25)';
            }
            modes.forEach(([modeKey, btn]) => {
                if (!btn) return;
                const active = currentLibraryExerciseMode === modeKey;
                btn.style.background = active ? 'linear-gradient(135deg, #7C3AED 0%, #5B21B6 100%)' : 'transparent';
                btn.style.backgroundColor = active ? '#6D28D9' : 'transparent';
                btn.style.color = active ? '#FFFFFF' : '#CBD5E1';
                btn.style.borderColor = active ? 'rgba(167, 139, 250, 0.35)' : 'transparent';
            });
        }

        const LIB_PAGE_SIZE = 6;
        let currentLibraryPage = 1;
        let activeLibEditModalExId = null;
        let libEditDrafts = {};
        let _lastLibFilterSignature = '';
        let _hasPendingCloudCatalogSync = false;
        let _lastCanUseLibraryEditMode = null;

        function canUseLibraryEditMode() {
            const fn = (typeof window !== 'undefined' && typeof window.isVerifiedAdminSession === 'function')
                ? window.isVerifiedAdminSession
                : (typeof isVerifiedAdminSession === 'function' ? isVerifiedAdminSession : null);
            return Boolean(fn && fn());
        }

        function updateLibraryEditSyncBarUI() {
            const syncBar = document.getElementById('libEditModeSyncBar');
            const statusText = document.getElementById('libEditModeStatusText');
            const syncBtn = document.getElementById('libEditSyncCloudBtn');
            const isLocalPreview = typeof IS_LOCAL_DEV !== 'undefined' && IS_LOCAL_DEV;
            const showBar = canUseLibraryEditMode() && !isLocalPreview && _hasPendingCloudCatalogSync;
            if (syncBar) {
                syncBar.style.display = showBar ? 'flex' : 'none';
                if (typeof syncBar.style.setProperty === 'function') {
                    syncBar.style.setProperty('display', showBar ? 'flex' : 'none', 'important');
                }
                syncBar.hidden = !showBar;
            }
            if (!showBar) return;
            if (statusText) {
                statusText.textContent = 'Buluta eşitlenmemiş değişiklik var';
                statusText.style.color = '#FCD34D';
            }
            if (syncBtn) {
                syncBtn.style.display = '';
                syncBtn.disabled = false;
                syncBtn.textContent = 'Buluta Gönder';
            }
        }

        function syncLibraryViewModeAccess() {
            const canEdit = canUseLibraryEditMode();
            if (!canEdit && activeLibEditModalExId) {
                closeLibExerciseEditModal();
            }
            updateLibraryEditSyncBarUI();
            const changed = _lastCanUseLibraryEditMode !== null && _lastCanUseLibraryEditMode !== canEdit;
            _lastCanUseLibraryEditMode = canEdit;
            if (changed && document.getElementById('libraryTab')?.classList.contains('active')) {
                renderLibraryExerciseCatalog();
            }
        }

        function switchLibraryViewMode() {
            syncLibraryViewModeAccess();
        }

        function getLibExerciseEquipText(ex) {
            if (typeof formatExerciseEquipmentText === 'function') {
                const txt = formatExerciseEquipmentText(ex);
                if (txt) return txt;
            }
            if (typeof EQUIP_LABELS !== 'undefined' && EQUIP_LABELS[ex.equipment]) {
                return EQUIP_LABELS[ex.equipment].label;
            }
            return ex.equipment || 'Vücut Ağırlığı';
        }

        function getLibExercisePrimaryMuscleText(ex) {
            if (!ex) return 'Kas Grubu';
            if (typeof formatMainMusclesText === 'function' && Array.isArray(ex.primaryMuscles) && ex.primaryMuscles.length > 0) {
                const txt = formatMainMusclesText(ex.primaryMuscles);
                if (txt) return txt;
            }
            if (typeof getExerciseAnatomy === 'function') {
                const anat = getExerciseAnatomy(ex);
                if (anat && anat.primary) return anat.primary;
            }
            return ex.muscle || 'Kas Grubu';
        }

        function buildLibCardMediaHTML(ex, isPlaying = false) {
            const media = getExerciseVisualMedia(ex.id, ex.category);
            const thumbImg = media.still || '';
            const clipUrl = media.clip || '';
            const playIconSvg = `<svg width="11" height="11" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M4 2.5L13 8L4 13.5V2.5Z"/></svg>`;
            const stopIconSvg = `<svg width="10" height="10" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><rect x="3" y="3" width="10" height="10" rx="1.5"/></svg>`;
            const placeholderSvg = `<svg width="42" height="42" viewBox="0 0 24 24" fill="none" stroke="#64748B" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><path d="M6 7v10M18 7v10M3 9v6M21 9v6M6 12h12"/></svg>`;
            const encodedId = encodeURIComponent(String(ex.id || ''));

            if (isPlaying && clipUrl) {
                return `
                    <video src="${escapeHTML(clipUrl)}" poster="${escapeHTML(thumbImg)}" autoplay loop muted playsinline onerror="this.style.display='none';"></video>
                    <div class="lib-card-media-controls">
                        <button type="button" class="lib-card-play-badge" onclick="event.stopPropagation(); openImageLightbox(decodeURIComponent('${encodeURIComponent(clipUrl)}'), decodeURIComponent('${encodeURIComponent(ex.name || '')}'))">Tam Ekran</button>
                        <button type="button" class="lib-card-play-badge" onclick="event.stopPropagation(); toggleLibCardMediaPlay(decodeURIComponent('${encodedId}'))">${stopIconSvg} Durdur</button>
                    </div>
                `;
            }

            return `
                ${thumbImg ? `<img src="${escapeHTML(thumbImg)}" decoding="async" loading="lazy" alt="${escapeHTML(ex.name)}">` : placeholderSvg}
                ${clipUrl ? `<div class="lib-card-media-controls"><span class="lib-card-play-badge">${playIconSvg} Oynat</span></div>` : ''}
            `;
        }

        function stopAllLibInlineVideos(exceptExId = '') {
            const container = document.getElementById('libExercisesCatalogGrid');
            if (!container) return;
            container.querySelectorAll('[data-media-ex-id]').forEach(wrap => {
                const wId = wrap.getAttribute('data-media-ex-id') || '';
                if (exceptExId && wId === exceptExId) return;
                if (wrap.getAttribute('data-playing') === '1') {
                    wrap.querySelectorAll('video').forEach(v => {
                        try { v.pause(); v.removeAttribute('src'); v.load(); } catch (e) {}
                    });
                    const ex = EXERCISES_DB.find(e => e && e.id === wId);
                    wrap.setAttribute('data-playing', '0');
                    if (ex) wrap.innerHTML = buildLibCardMediaHTML(ex, false);
                }
            });
        }

        function toggleLibCardMediaPlay(exId) {
            const ex = EXERCISES_DB.find(e => e && e.id === exId);
            const container = document.getElementById('libExercisesCatalogGrid');
            if (!ex || !container) return;
            const wraps = container.querySelectorAll('[data-media-ex-id]');
            let wrap = null;
            for (let i = 0; i < wraps.length; i++) {
                if (wraps[i].getAttribute('data-media-ex-id') === exId) {
                    wrap = wraps[i];
                    break;
                }
            }
            if (!wrap) return;
            const media = getExerciseVisualMedia(ex.id, ex.category);
            if (!media.clip) {
                if (media.still) openImageLightbox(media.still, ex.name || '');
                return;
            }
            const isCurrentlyPlaying = wrap.getAttribute('data-playing') === '1';
            if (isCurrentlyPlaying) {
                stopAllLibInlineVideos('');
                return;
            }
            stopAllLibInlineVideos(exId);
            wrap.setAttribute('data-playing', '1');
            wrap.innerHTML = buildLibCardMediaHTML(ex, true);
            wrap.querySelectorAll('video').forEach(v => {
                v.muted = true;
                v.defaultMuted = true;
                v.playsInline = true;
                v.play().catch(() => {});
            });
        }

        function renderNormalLibraryCard(ex, isExcluded) {
            const encodedId = encodeURIComponent(String(ex.id || ''));
            const primaryMuscleText = getLibExercisePrimaryMuscleText(ex);
            const eqLabel = getLibExerciseEquipText(ex);
            const isAdmin = canUseLibraryEditMode();
            const overrides = isAdmin && typeof getStoredAdminCatalogOverrides === 'function' ? getStoredAdminCatalogOverrides() : {};
            const isEdited = Boolean(isAdmin && overrides && overrides[ex.id]);
            const infoIconSvg = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>`;
            const pencilIconSvg = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>`;
            const media = getExerciseVisualMedia(ex.id, ex.category);
            const hasMedia = Boolean((media && (media.still || media.clip)) || ex.diagram);

            return `
                <div class="lib-ex-card is-normal-card${isExcluded ? ' is-excluded' : ''}" data-lib-ex-id="${escapeHTML(ex.id)}">
                    ${hasMedia ? `<div class="lib-card-media-wrap" data-media-ex-id="${escapeHTML(ex.id)}" data-playing="0" onclick="toggleLibCardMediaPlay(decodeURIComponent('${encodedId}'))">
                        ${buildLibCardMediaHTML(ex, false)}
                    </div>` : ''}
                    <div class="lib-card-body">
                        <div class="lib-card-title-row">
                            <div class="lib-card-title">${escapeHTML(ex.name)}</div>
                            ${isExcluded ? `<span class="lib-card-status-dot">Gizli</span>` : (isEdited ? `<span class="lib-card-edited-dot">Düzenlendi</span>` : '')}
                        </div>
                        <div class="lib-card-primary-muscle">Primer: ${escapeHTML(primaryMuscleText)}</div>
                        <div class="lib-card-equipment">Aletler: ${escapeHTML(eqLabel)}</div>
                    </div>
                    <div class="lib-card-actions">
                        <div class="lib-card-actions-left">
                            <button type="button" class="wk-ex-i-btn" style="background:#181530; color:#94A3B8; border:1px solid rgba(167, 139, 250, 0.25); width:30px; height:30px; display:inline-flex; align-items:center; justify-content:center;" onclick="event.stopPropagation(); openExerciseQuickInfoModal(decodeURIComponent('${encodedId}'))" title="Hareket Bilgisi" aria-label="Hareket Bilgisi">${infoIconSvg}</button>
                            ${isAdmin ? `<button type="button" class="lib-card-edit-btn" data-lib-edit-btn="${escapeHTML(ex.id)}" onclick="event.stopPropagation(); openLibExerciseEditModal(decodeURIComponent('${encodedId}'))" title="Hareketi Düzenle" aria-label="Hareketi Düzenle">${pencilIconSvg}</button>` : ''}
                        </div>
                        ${isExcluded ? `
                            <button type="button" class="stitch-ex-swap-pill" style="background:#15803D; color:#FFFFFF; border-color:#15803D; padding:7px 14px; font-size:12px; font-weight:800;" onclick="event.stopPropagation(); toggleExerciseExclusionAndRefresh(decodeURIComponent('${encodedId}'))">
                                Geri Al
                            </button>
                        ` : `
                            <button type="button" data-lib-add-btn="${escapeHTML(ex.id)}" style="background:#6D28D9; color:#FFFFFF; border:1px solid rgba(167, 139, 250, 0.45); border-radius:999px; padding:7px 16px; font-size:12px; font-weight:800; cursor:pointer; white-space:nowrap;" onclick="event.stopPropagation(); toggleLibraryTrayExercise(decodeURIComponent('${encodedId}'))">
                                + Ekle
                            </button>
                        `}
                    </div>
                </div>
            `;
        }

        function getLibEditBaseState(ex) {
            const pList = (typeof normalizeMainMuscleList === 'function')
                ? normalizeMainMuscleList(ex.primaryMuscles)
                : (Array.isArray(ex.primaryMuscles) ? ex.primaryMuscles.slice() : []);
            const pSet = new Set(pList);
            const sList = ((typeof normalizeMainMuscleList === 'function')
                ? normalizeMainMuscleList(ex.secondaryMuscles)
                : (Array.isArray(ex.secondaryMuscles) ? ex.secondaryMuscles.slice() : []))
                .filter(k => !pSet.has(k));
            const reqs = (typeof getExerciseRequiredEquipments === 'function')
                ? getExerciseRequiredEquipments(ex)
                : [ex.equipment || 'bodyweight'];
            const libGroup = (typeof getExerciseLibraryMode === 'function')
                ? getExerciseLibraryMode(ex)
                : (/^cond_/.test(String(ex.id || '')) ? 'cardio' : (isFunctionalFitnessExercise(ex) ? 'functional' : 'fitness'));
            return {
                primaryMuscles: pList,
                secondaryMuscles: sList,
                requiredEquipments: reqs,
                libraryGroup: libGroup
            };
        }

        function getLibEditEffectiveState(ex) {
            const draft = libEditDrafts[ex.id];
            if (draft) return draft;
            return getLibEditBaseState(ex);
        }

        function isLibEditStateEqual(a, b) {
            const sameArr = (x, y) => {
                const sx = [...(x || [])].sort().join('|');
                const sy = [...(y || [])].sort().join('|');
                return sx === sy;
            };
            return a.libraryGroup === b.libraryGroup
                && sameArr(a.requiredEquipments, b.requiredEquipments)
                && sameArr(a.primaryMuscles, b.primaryMuscles)
                && sameArr(a.secondaryMuscles, b.secondaryMuscles);
        }

        function buildLibEditModalBodyHTML(ex) {
            const encodedId = encodeURIComponent(String(ex.id || ''));
            const st = getLibEditEffectiveState(ex);
            const base = getLibEditBaseState(ex);
            const isDirty = !isLibEditStateEqual(st, base);
            const overrides = (typeof getStoredAdminCatalogOverrides === 'function') ? getStoredAdminCatalogOverrides() : {};
            const hasSavedOverride = Boolean(overrides && overrides[ex.id]);
            const media = getExerciseVisualMedia(ex.id, ex.category);
            const thumbImg = media.still || '';

            const mainMuscles = (typeof LIB_MAIN_MUSCLE_GROUPS !== 'undefined' && Array.isArray(LIB_MAIN_MUSCLE_GROUPS))
                ? LIB_MAIN_MUSCLE_GROUPS
                : [
                    { key: 'chest', label: 'Göğüs' }, { key: 'back', label: 'Sırt' }, { key: 'shoulders', label: 'Omuz' },
                    { key: 'biceps', label: 'Pazı' }, { key: 'triceps', label: 'Arka Kol' }, { key: 'quads', label: 'Ön Bacak' },
                    { key: 'hamstrings', label: 'Arka Bacak' }, { key: 'glutes', label: 'Kalça' }, { key: 'core', label: 'Karın' },
                    { key: 'calves', label: 'Baldır' }
                ];
            const eqKeys = (typeof ALL_EQUIPMENT_KEYS !== 'undefined' && Array.isArray(ALL_EQUIPMENT_KEYS))
                ? ALL_EQUIPMENT_KEYS
                : ['dumbbell', 'bench', 'kettlebell', 'barbell', 'plate', 'pullup_bar', 'dips_bar', 'machine', 'mini_band', 'resistance_band', 'bodyweight'];
            const eqNames = (typeof EQUIPMENT_DISPLAY_NAMES !== 'undefined') ? EQUIPMENT_DISPLAY_NAMES : {};

            const groupBtns = [
                { key: 'fitness', label: 'Fitness' },
                { key: 'functional', label: 'Fonksiyonel' },
                { key: 'cardio', label: 'Kardiyo' }
            ].map(g => `
                <button type="button" class="lib-edit-chip${st.libraryGroup === g.key ? ' is-group-active' : ''}" onclick="setLibEditDraftGroup(decodeURIComponent('${encodedId}'), '${g.key}')">${g.label}</button>
            `).join('');

            const eqBtns = eqKeys.map(k => {
                const active = st.requiredEquipments.includes(k);
                const lbl = eqNames[k] || k;
                return `<button type="button" class="lib-edit-chip${active ? ' is-equip-active' : ''}" onclick="toggleLibEditDraftEquipment(decodeURIComponent('${encodedId}'), '${k}')">${escapeHTML(lbl)}</button>`;
            }).join('');

            const priBtns = mainMuscles.map(m => {
                const active = st.primaryMuscles.includes(m.key);
                return `<button type="button" class="lib-edit-chip${active ? ' is-primary-active' : ''}" onclick="toggleLibEditDraftMuscle(decodeURIComponent('${encodedId}'), 'primary', '${m.key}')">${escapeHTML(m.label)}</button>`;
            }).join('');

            const secBtns = mainMuscles.map(m => {
                const active = st.secondaryMuscles.includes(m.key);
                return `<button type="button" class="lib-edit-chip${active ? ' is-secondary-active' : ''}" onclick="toggleLibEditDraftMuscle(decodeURIComponent('${encodedId}'), 'secondary', '${m.key}')">${escapeHTML(m.label)}</button>`;
            }).join('');

            let stateLabel = 'Varsayılan';
            let stateClass = '';
            if (isDirty) {
                stateLabel = 'Kaydedilmemiş değişiklik';
                stateClass = ' is-dirty';
            } else if (hasSavedOverride) {
                stateLabel = 'Özelleştirildi';
                stateClass = ' is-saved';
            }

            return `
                <div class="lib-edit-modal-head-info">
                    ${thumbImg ? `<div class="lib-edit-modal-thumb"><img src="${escapeHTML(thumbImg)}" alt="${escapeHTML(ex.name)}"></div>` : ''}
                    <div style="min-width:0; flex:1;">
                        <div style="font-size:13.5px; font-weight:800; color:#FFFFFF; line-height:1.25;">${escapeHTML(ex.name)}</div>
                        <div style="font-size:11.5px; font-weight:600; color:#94A3B8; margin-top:2px;">${escapeHTML(getLibExercisePrimaryMuscleText(ex))}</div>
                    </div>
                </div>

                <div class="lib-edit-section">
                    <div class="lib-edit-label"><span>Kart Gösterimi</span></div>
                    <div class="lib-edit-chips">${groupBtns}</div>
                </div>

                <div class="lib-edit-section">
                    <div class="lib-edit-label"><span>Gerekli Aletler</span></div>
                    <div class="lib-edit-chips">${eqBtns}</div>
                </div>

                <div class="lib-edit-section">
                    <div class="lib-edit-label"><span>Primer Kas (Ana Hedef)</span></div>
                    <div class="lib-edit-chips">${priBtns}</div>
                </div>

                <div class="lib-edit-section">
                    <div class="lib-edit-label"><span>Sekonder Kas (Yardımcı)</span></div>
                    <div class="lib-edit-chips">${secBtns}</div>
                </div>

                <div class="lib-edit-footer">
                    <span class="lib-edit-state-text${stateClass}">${stateLabel}</span>
                    <div class="lib-edit-footer-btns">
                        ${(isDirty || hasSavedOverride) ? `<button type="button" class="lib-edit-reset-btn" onclick="resetLibEditCard(decodeURIComponent('${encodedId}'))">Sıfırla</button>` : ''}
                        <button type="button" class="lib-edit-reset-btn" onclick="closeLibExerciseEditModal()">Vazgeç</button>
                        <button type="button" class="lib-edit-save-btn" ${isDirty ? '' : 'disabled'} onclick="saveLibEditCard(decodeURIComponent('${encodedId}'))">Kaydet</button>
                    </div>
                </div>
            `;
        }

        function renderLibExerciseEditModalBody(exId) {
            const ex = EXERCISES_DB.find(e => e && e.id === exId);
            const titleEl = document.getElementById('libEditModalTitle');
            const bodyEl = document.getElementById('libEditModalBody');
            if (!ex || !bodyEl) return;
            if (titleEl) titleEl.textContent = ex.name || 'Hareketi Düzenle';
            bodyEl.innerHTML = buildLibEditModalBodyHTML(ex);
        }

        function openLibExerciseEditModal(exId) {
            if (!canUseLibraryEditMode()) {
                if (typeof showToast === 'function') showToast('Düzenleme yalnızca yönetici içindir.');
                return false;
            }
            const ex = EXERCISES_DB.find(e => e && e.id === exId);
            const modal = document.getElementById('libExerciseEditModal');
            if (!ex || !modal) return false;
            activeLibEditModalExId = exId;
            ensureLibEditDraft(exId);
            renderLibExerciseEditModalBody(exId);
            modal.classList.add('active');
            const box = modal.querySelector('.modal-box');
            if (box) box.scrollTop = 0;
            return true;
        }

        function closeLibExerciseEditModal() {
            const modal = document.getElementById('libExerciseEditModal');
            if (modal) modal.classList.remove('active');
            activeLibEditModalExId = null;
        }

        function refreshSingleLibEditCard(exId) {
            if (activeLibEditModalExId === exId) {
                renderLibExerciseEditModalBody(exId);
            }
        }

        function ensureLibEditDraft(exId) {
            const ex = EXERCISES_DB.find(e => e && e.id === exId);
            if (!ex) return null;
            if (!libEditDrafts[exId]) {
                const base = getLibEditBaseState(ex);
                libEditDrafts[exId] = {
                    primaryMuscles: base.primaryMuscles.slice(),
                    secondaryMuscles: base.secondaryMuscles.slice(),
                    requiredEquipments: base.requiredEquipments.slice(),
                    libraryGroup: base.libraryGroup
                };
            }
            return libEditDrafts[exId];
        }

        function setLibEditDraftGroup(exId, group) {
            if (!canUseLibraryEditMode()) return;
            const draft = ensureLibEditDraft(exId);
            if (!draft) return;
            if (group === 'fitness' || group === 'functional' || group === 'cardio') {
                draft.libraryGroup = group;
                refreshSingleLibEditCard(exId);
            }
        }

        function toggleLibEditDraftEquipment(exId, eqKey) {
            if (!canUseLibraryEditMode()) return;
            const draft = ensureLibEditDraft(exId);
            if (!draft) return;
            const idx = draft.requiredEquipments.indexOf(eqKey);
            if (idx >= 0) {
                if (draft.requiredEquipments.length <= 1) {
                    if (typeof showToast === 'function') showToast('En az 1 alet seçili olmalıdır.');
                    return;
                }
                draft.requiredEquipments.splice(idx, 1);
            } else {
                draft.requiredEquipments.push(eqKey);
            }
            refreshSingleLibEditCard(exId);
        }

        function toggleLibEditDraftMuscle(exId, tier, muscleKey) {
            if (!canUseLibraryEditMode()) return;
            const draft = ensureLibEditDraft(exId);
            if (!draft) return;
            if (tier === 'primary') {
                const idx = draft.primaryMuscles.indexOf(muscleKey);
                if (idx >= 0) {
                    draft.primaryMuscles.splice(idx, 1);
                } else {
                    draft.primaryMuscles.push(muscleKey);
                    draft.secondaryMuscles = draft.secondaryMuscles.filter(k => k !== muscleKey);
                }
            } else if (tier === 'secondary') {
                const idx = draft.secondaryMuscles.indexOf(muscleKey);
                if (idx >= 0) {
                    draft.secondaryMuscles.splice(idx, 1);
                } else {
                    draft.secondaryMuscles.push(muscleKey);
                    draft.primaryMuscles = draft.primaryMuscles.filter(k => k !== muscleKey);
                }
            }
            refreshSingleLibEditCard(exId);
        }

        async function saveLibEditCard(exId) {
            if (!canUseLibraryEditMode()) return false;
            const draft = libEditDrafts[exId];
            if (!draft) return false;
            if (!Array.isArray(draft.requiredEquipments) || draft.requiredEquipments.length === 0) {
                if (typeof showToast === 'function') showToast('En az 1 alet seçili olmalıdır.');
                return false;
            }
            if (draft.libraryGroup !== 'cardio' && (!Array.isArray(draft.primaryMuscles) || draft.primaryMuscles.length === 0)) {
                if (typeof showToast === 'function') showToast('En az 1 primer kas seçin.');
                return false;
            }
            if (typeof saveSingleExerciseCatalogOverride !== 'function') return false;
            const updatedEx = saveSingleExerciseCatalogOverride(exId, draft);
            if (!updatedEx) return false;
            delete libEditDrafts[exId];

            const isLocalPreview = typeof IS_LOCAL_DEV !== 'undefined' && IS_LOCAL_DEV;
            let cloudOk = false;
            if (!isLocalPreview && typeof publishMasterCatalogToCloud === 'function' && typeof isFirebaseReady !== 'undefined' && isFirebaseReady && typeof fbDb !== 'undefined' && fbDb) {
                try {
                    cloudOk = await publishMasterCatalogToCloud();
                } catch (e) {
                    cloudOk = false;
                }
            }
            _hasPendingCloudCatalogSync = !isLocalPreview && !cloudOk;
            closeLibExerciseEditModal();
            updateLibraryEditSyncBarUI();
            renderLibraryExerciseCatalog();

            if (typeof renderAnalytics === 'function' && document.getElementById('analyticsTab')?.classList.contains('active')) {
                renderAnalytics();
            }
            if (typeof renderGeneratedWorkout === 'function' && currentGeneratedWorkout && document.getElementById('generatorTab')?.classList.contains('active')) {
                renderGeneratedWorkout();
            }
            if (typeof renderStudioExerciseCatalog === 'function') {
                renderStudioExerciseCatalog();
            }
            if (typeof showToast === 'function') {
                if (isLocalPreview) {
                    showToast(`"${updatedEx.name}" yerel önbelleğe kaydedildi (Canlı bulut yerel testte korunur).`);
                } else {
                    showToast(cloudOk
                        ? `"${updatedEx.name}" kaydedildi ve bulut veritabanına işlendi.`
                        : `"${updatedEx.name}" yerelde kaydedildi. Buluta göndermek için Eşitle'ye basın.`);
                }
            }
            return true;
        }

        async function resetLibEditCard(exId) {
            if (!canUseLibraryEditMode()) return false;
            const hadDraft = Boolean(libEditDrafts[exId]);
            delete libEditDrafts[exId];
            const overrides = (typeof getStoredAdminCatalogOverrides === 'function') ? getStoredAdminCatalogOverrides() : {};
            const hadSavedOverride = Boolean(overrides && overrides[exId]);
            const isLocalPreview = typeof IS_LOCAL_DEV !== 'undefined' && IS_LOCAL_DEV;

            if (hadSavedOverride && typeof resetSingleExerciseCatalogOverride === 'function') {
                resetSingleExerciseCatalogOverride(exId);
                let cloudOk = false;
                if (!isLocalPreview && typeof publishMasterCatalogToCloud === 'function' && typeof isFirebaseReady !== 'undefined' && isFirebaseReady && typeof fbDb !== 'undefined' && fbDb) {
                    try {
                        cloudOk = await publishMasterCatalogToCloud();
                    } catch (e) {
                        cloudOk = false;
                    }
                }
                _hasPendingCloudCatalogSync = !isLocalPreview && !cloudOk;
            }

            updateLibraryEditSyncBarUI();
            if (activeLibEditModalExId === exId) {
                renderLibExerciseEditModalBody(exId);
            }
            renderLibraryExerciseCatalog();
            if (typeof renderAnalytics === 'function' && document.getElementById('analyticsTab')?.classList.contains('active')) {
                renderAnalytics();
            }
            if (typeof showToast === 'function') {
                showToast(hadSavedOverride ? 'Hareket varsayılan değerlere döndürüldü.' : (hadDraft ? 'Kaydedilmemiş değişiklikler iptal edildi.' : 'Varsayılan değerde.'));
            }
            return true;
        }

        async function syncPendingLibraryEditsToCloud() {
            if (!canUseLibraryEditMode()) return false;
            if (typeof publishMasterCatalogToCloud !== 'function' || typeof isFirebaseReady === 'undefined' || !isFirebaseReady || typeof fbDb === 'undefined' || !fbDb) {
                if (typeof showToast === 'function') showToast('Bulut bağlantısı hazır değil.');
                return false;
            }
            try {
                const ok = await publishMasterCatalogToCloud();
                _hasPendingCloudCatalogSync = !ok;
                updateLibraryEditSyncBarUI();
                if (typeof showToast === 'function') {
                    showToast(ok ? 'Tüm değişiklikler buluta eşitlendi.' : 'Buluta eşitleme tamamlanamadı.');
                }
                return ok;
            } catch (e) {
                if (typeof showToast === 'function') showToast('Bulut eşitlemesi başarısız.');
                return false;
            }
        }

        function setLibraryPage(page, options = {}) {
            const p = Math.max(1, parseInt(page, 10) || 1);
            currentLibraryPage = p;
            renderLibraryExerciseCatalog();
            if (options && options.scrollToTop === true && typeof window !== 'undefined' && typeof window.scrollTo === 'function') {
                const topEl = document.getElementById('libraryTab');
                const targetY = topEl ? Math.max(0, topEl.offsetTop - 8) : 0;
                if (options.scrollToTop) window.scrollTo({ top: targetY, behavior: 'smooth' });
            }
        }

        function renderLibraryPaginationBar(totalItems, totalPages) {
            const bar = document.getElementById('libPaginationBar');
            if (!bar) return;
            if (totalItems === 0 || totalPages <= 1) {
                bar.style.display = 'none';
                bar.innerHTML = '';
                return;
            }
            const pageOptions = [];
            for (let p = 1; p <= totalPages; p++) {
                pageOptions.push(`<option value="${p}" ${p === currentLibraryPage ? 'selected' : ''}>${p}</option>`);
            }
            bar.style.display = 'flex';
            bar.innerHTML = `
                <button type="button" class="lib-page-btn" ${currentLibraryPage <= 1 ? 'disabled' : ''} onclick="setLibraryPage(${currentLibraryPage - 1}, { scrollToTop: true })">‹ Önceki</button>
                <div class="lib-page-center">
                    <span>Sayfa</span>
                    <select class="lib-page-select" aria-label="Sayfa seçin" onchange="setLibraryPage(this.value, { scrollToTop: true })">${pageOptions.join('')}</select>
                    <span>/ ${totalPages}</span>
                </div>
                <button type="button" class="lib-page-btn" ${currentLibraryPage >= totalPages ? 'disabled' : ''} onclick="setLibraryPage(${currentLibraryPage + 1}, { scrollToTop: true })">Sonraki ›</button>
            `;
        }

        function switchLibraryExerciseMode(mode) {
            currentLibraryExerciseMode = (mode === 'cardio' || mode === 'functional') ? mode : 'fitness';
            currentLibraryPage = 1;
            updateLibraryModeButtons();
            renderLibraryExerciseCatalog();
        }

        var activeLibSubRegion = 'all';
        var activeLibSmartRecoveryFilter = false;
        const LIB_MUSCLE_GROUP_LABELS = {
            chest: 'Göğüs',
            back: 'Sırt',
            shoulders: 'Omuz',
            legs: 'Bacak',
            core: 'Karın',
            arms: 'Kol'
        };

        /**
         * Maps an exercise's primary muscles into Library muscle group keys.
         */
        function getLibraryMuscleGroupsForExercise(ex) {
            const rawP = (ex && Array.isArray(ex.primaryMuscles)) ? ex.primaryMuscles : [];
            const p = (typeof normalizeMainMuscleList === 'function') ? normalizeMainMuscleList(rawP) : rawP;
            const groups = [];
            if (p.includes('chest')) groups.push('chest');
            if (p.includes('back') || p.includes('lats')) groups.push('back');
            if (p.includes('shoulders')) groups.push('shoulders');
            if (p.some(m => ['quads', 'hamstrings', 'glutes', 'calves'].includes(m))) groups.push('legs');
            if (p.includes('core')) groups.push('core');
            if (p.some(m => ['biceps', 'triceps', 'forearms'].includes(m))) groups.push('arms');
            return groups;
        }

        /**
         * Resolves completed exercise set counts per muscle group for a workout log entry.
         */
        function collectLibraryLogMuscleSets(log, groupSetsOut, exerciseIdsOut) {
            if (!log || !Array.isArray(log.exercises)) return;
            const hasAnyExplicitCompleted = log.exercises.some(e =>
                (e && e.completedSetsCount !== undefined && Number(e.completedSetsCount) > 0) ||
                (e && Array.isArray(e.sets) && e.sets.some(s => s && s.completed))
            );
            log.exercises.forEach(ex => {
                if (!ex) return;
                if (hasAnyExplicitCompleted) {
                    const explicitZero = (ex.completedSetsCount !== undefined && ex.completedSetsCount !== null && Number(ex.completedSetsCount) === 0) ||
                        (Array.isArray(ex.sets) && ex.sets.length > 0 && ex.sets.every(s => s && s.completed === false));
                    if (explicitZero) return;
                }
                const dbEx = (typeof resolveDbExercise === 'function')
                    ? resolveDbExercise(ex)
                    : EXERCISES_DB.find(e => e.id === (ex.id || ex.exId) || e.name === ex.name);
                const resolvedId = (dbEx && dbEx.id) ? dbEx.id : (ex.id || ex.exId || '');
                if (resolvedId && exerciseIdsOut && !ex.isInterSetExtra) {
                    exerciseIdsOut.add(resolvedId);
                }
                const completedCount = (ex.completedSetsCount !== undefined && Number(ex.completedSetsCount) > 0)
                    ? Number(ex.completedSetsCount)
                    : (Array.isArray(ex.sets) ? (ex.sets.filter(s => s && s.completed).length || ex.sets.length) : (Number(ex.targetSets || ex.sets) || 3));
                const groups = getLibraryMuscleGroupsForExercise(dbEx || ex);
                groups.forEach(g => {
                    groupSetsOut[g] = (groupSetsOut[g] || 0) + completedCount;
                });
            });
        }

        /**
         * Evaluates the most recent workout (48h cooldown vs. 7-day weekly balance) to determine excluded muscles.
         */
        function evaluateLibraryRecentWorkoutFilter() {
            const rawLogs = typeof getWorkoutLogs === 'function' ? getWorkoutLogs() : [];
            const nowMs = Date.now();
            const parsedLogs = (Array.isArray(rawLogs) ? rawLogs : [])
                .map(lg => {
                    const dObj = typeof parseWorkoutLogDateLocal === 'function'
                        ? parseWorkoutLogDateLocal(lg)
                        : new Date(lg && (lg.completedAt || lg.timestamp || lg.date || 0));
                    return { log: lg, dateObj: dObj };
                })
                .filter(item => item.log && item.dateObj && !isNaN(item.dateObj.getTime()) && item.dateObj.getTime() <= nowMs + 60000)
                .sort((a, b) => b.dateObj.getTime() - a.dateObj.getTime());

            if (parsedLogs.length === 0) {
                return { hasHistory: false, excludedGroups: new Set(), excludedExIds: new Set(), statusText: 'Geçmiş antrenman bulunamadı' };
            }

            const latest = parsedLogs[0];
            const hoursAgo = Math.max(0, (nowMs - latest.dateObj.getTime()) / 3600000);
            const excludedExIds = new Set();
            const excludedGroups = new Set();

            if (hoursAgo <= 48) {
                const latestGroupSets = {};
                collectLibraryLogMuscleSets(latest.log, latestGroupSets, excludedExIds);
                const sortedGroups = Object.entries(latestGroupSets)
                    .filter(([, sets]) => sets > 0)
                    .sort((a, b) => b[1] - a[1])
                    .map(([g]) => g);
                sortedGroups.slice(0, 4).forEach(g => excludedGroups.add(g));
                const names = Array.from(excludedGroups).map(g => LIB_MUSCLE_GROUP_LABELS[g] || g);
                return {
                    hasHistory: true,
                    mode: 'recent_48h',
                    excludedGroups,
                    excludedExIds,
                    statusText: names.length ? `Son seans (<48s): ${names.join(', ')} elendi` : 'Son seans kas bilgisi bulunamadı'
                };
            }

            const weekGroupSets = {};
            parsedLogs.forEach(item => {
                const ageHours = (nowMs - item.dateObj.getTime()) / 3600000;
                if (ageHours <= 168) {
                    collectLibraryLogMuscleSets(item.log, weekGroupSets, null);
                }
            });
            const weekSorted = Object.entries(weekGroupSets)
                .filter(([, sets]) => sets > 0)
                .sort((a, b) => b[1] - a[1]);

            const overTarget = weekSorted.filter(([, sets]) => sets >= 9).map(([g]) => g);
            if (overTarget.length > 0) {
                overTarget.slice(0, 4).forEach(g => excludedGroups.add(g));
            } else if (weekSorted.length > 0) {
                weekSorted.slice(0, 2).map(([g]) => g).forEach(g => excludedGroups.add(g));
            } else {
                const fallbackSets = {};
                collectLibraryLogMuscleSets(latest.log, fallbackSets, null);
                Object.entries(fallbackSets)
                    .sort((a, b) => b[1] - a[1])
                    .slice(0, 2)
                    .map(([g]) => g)
                    .forEach(g => excludedGroups.add(g));
            }

            const names = Array.from(excludedGroups).map(g => LIB_MUSCLE_GROUP_LABELS[g] || g);
            return {
                hasHistory: true,
                mode: 'weekly_balance',
                excludedGroups,
                excludedExIds,
                statusText: names.length ? `Haftalık denge (>48s): ${names.join(', ')} elendi` : 'Haftalık kas geçmişi bulunamadı'
            };
        }

        /**
         * Toggles the recent-workout muscle filter in the Library tab.
         */
        function toggleLibrarySmartRecoveryFilter() {
            activeLibSmartRecoveryFilter = !activeLibSmartRecoveryFilter;
            if (activeLibSmartRecoveryFilter) {
                const mFilter = document.getElementById('libExMuscleFilter');
                const eFilter = document.getElementById('libExEquipFilter');
                if (mFilter) mFilter.value = 'all';
                if (eFilter) eFilter.value = 'all';
                activeLibSubRegion = 'all';
            }
            renderLibraryExerciseCatalog();
        }
        window.toggleLibrarySmartRecoveryFilter = toggleLibrarySmartRecoveryFilter;
        window.evaluateLibraryRecentWorkoutFilter = evaluateLibraryRecentWorkoutFilter;

        function renderLibSubRegionChips() {
            const container = document.getElementById('libSubRegionChips');
            if (!container) return;

            const muscle = document.getElementById('libExMuscleFilter')?.value || 'all';
            const subOpts = (typeof SUBREGION_FILTER_OPTIONS !== 'undefined' && SUBREGION_FILTER_OPTIONS[muscle]) 
                || (typeof window !== 'undefined' && window.SUBREGION_FILTER_OPTIONS && window.SUBREGION_FILTER_OPTIONS[muscle])
                || null;

            if (muscle === 'all' || muscle === 'conditioning' || muscle === 'functional_fitness' || !subOpts) {
                container.style.display = 'none';
                container.innerHTML = '';
                return;
            }

            container.style.display = 'flex';
            container.style.background = '#121024';
            container.style.borderColor = 'rgba(167, 139, 250, 0.25)';
            container.innerHTML = subOpts.map(sub => {
                const isActive = activeLibSubRegion === sub.id;
                return `
                    <button type="button"
                            onclick="setLibSubRegion('${sub.id}')"
                            style="border-radius:6px; padding:3px 8px; font-size:11px; font-weight:700; cursor:pointer; transition:all 0.12s; ${isActive ? 'background:linear-gradient(135deg, #7C3AED 0%, #5B21B6 100%); background-color:#6D28D9; color:#FFFFFF; border:1px solid #A78BFA;' : 'background:#181530; color:#E2E8F0; border:1px solid rgba(167, 139, 250, 0.28);'}">
                        ${escapeHTML(sub.label)}
                    </button>
                `;
            }).join('');
        }
        const renderLibrarySubRegionChips = renderLibSubRegionChips;
        window.renderLibrarySubRegionChips = renderLibSubRegionChips;

        function setLibSubRegion(subId) {
            activeLibSubRegion = subId || 'all';
            renderLibSubRegionChips();
            renderLibraryExerciseCatalog();
        }

        function onLibraryMuscleFilterChange() {
            const muscle = document.getElementById('libExMuscleFilter')?.value || 'all';
            if (muscle !== 'all') activeLibSmartRecoveryFilter = false;
            activeLibSubRegion = 'all';
            renderLibSubRegionChips();
            renderLibraryExerciseCatalog();
        }

        function renderLibraryExerciseCatalog() {
            ensureBilingualExerciseNames();
            syncLibraryViewModeAccess();
            if (typeof updateLibrarySubTabButtons === 'function') updateLibrarySubTabButtons();
            if (typeof updateLibraryModeButtons === 'function') updateLibraryModeButtons();
            renderLibSubRegionChips();
            const container = document.getElementById('libExercisesCatalogGrid');
            const countBadge = document.getElementById('libExCountBadge');
            const subCountBadge = document.getElementById('libExSubCountBadge');
            const clearBtn = document.getElementById('libExClearSearchBtn');
            const excludedCountEl = document.getElementById('libExcludedCount');
            if (!container) return;

            const q = (document.getElementById('libExSearchInput')?.value || '').trim();
            const qTokens = q ? normalizeSearchTextTR(q).split(' ').filter(Boolean) : null;
            const muscle = document.getElementById('libExMuscleFilter')?.value || 'all';
            const equip = document.getElementById('libExEquipFilter')?.value || 'all';
            const showExcluded = !!document.getElementById('chkLibShowExcluded')?.checked;
            const recoveryEval = activeLibSmartRecoveryFilter ? evaluateLibraryRecentWorkoutFilter() : null;
            const smartBtn = document.getElementById('libSmartRecoveryFilterBtn');
            const smartStatus = document.getElementById('libSmartRecoveryStatus');
            if (smartBtn) {
                if (activeLibSmartRecoveryFilter) {
                    smartBtn.textContent = '✓ Son Seansa Göre Süzüldü';
                    smartBtn.style.background = 'linear-gradient(135deg, #7C3AED 0%, #5B21B6 100%)';
                    smartBtn.style.backgroundColor = '#6D28D9';
                    smartBtn.style.color = '#FFFFFF';
                    smartBtn.style.borderColor = '#A78BFA';
                } else {
                    smartBtn.textContent = 'Son Seansa Göre Süz';
                    smartBtn.style.background = '#181530';
                    smartBtn.style.backgroundColor = '#181530';
                    smartBtn.style.color = '#E2E8F0';
                    smartBtn.style.borderColor = 'rgba(167, 139, 250, 0.35)';
                }
            }
            if (smartStatus) {
                if (activeLibSmartRecoveryFilter && recoveryEval) {
                    smartStatus.style.display = 'inline';
                    smartStatus.textContent = recoveryEval.statusText;
                } else {
                    smartStatus.style.display = 'none';
                    smartStatus.textContent = '';
                }
            }

            const filterSig = `${q}|${muscle}|${activeLibSubRegion}|${equip}|${showExcluded ? 1 : 0}|${currentLibraryExerciseMode}|${activeLibSmartRecoveryFilter ? 1 : 0}`;
            if (_lastLibFilterSignature && _lastLibFilterSignature !== filterSig) {
                currentLibraryPage = 1;
            }
            _lastLibFilterSignature = filterSig;

            const excludedIds = getUserExcludedExerciseIds();
            const excludedSet = new Set(excludedIds);

            if (excludedCountEl) {
                excludedCountEl.innerText = excludedIds.length;
            }

            if (clearBtn) {
                clearBtn.style.display = q ? 'block' : 'none';
                clearBtn.style.color = '#CBD5E1';
            }

            const filtered = EXERCISES_DB.filter(ex => {
                const isExcluded = excludedSet.has(ex.id);
                const exMode = (typeof getExerciseLibraryMode === 'function')
                    ? getExerciseLibraryMode(ex)
                    : (/^cond_/.test(String(ex.id || '')) ? 'cardio' : (isFunctionalFitnessExercise(ex) ? 'functional' : 'fitness'));
                if (currentLibraryExerciseMode === 'cardio') {
                    if (exMode !== 'cardio') return false;
                } else if (currentLibraryExerciseMode === 'functional') {
                    if (exMode !== 'functional') return false;
                } else if (!q) {
                    if (exMode === 'cardio') return false;
                    if (exMode === 'functional' && muscle !== 'functional_fitness') return false;
                }
                if (!q && (showExcluded ? !isExcluded : isExcluded)) return false;

                if (equip !== 'all' && !(typeof matchesExerciseEquipmentFilter === 'function' ? matchesExerciseEquipmentFilter(ex, equip) : (typeof getExerciseRequiredEquipments === 'function' ? getExerciseRequiredEquipments(ex).includes(equip) : ex.equipment === equip))) return false;

                if (muscle !== 'all') {
                    const rawP = ex.primaryMuscles || [];
                    const p = (typeof normalizeMainMuscleList === 'function') ? normalizeMainMuscleList(rawP) : rawP;

                    if (muscle === 'chest') {
                        if (!p.includes('chest')) return false;
                    } else if (muscle === 'back') {
                        if (!p.includes('back') && !rawP.includes('lats')) return false;
                    } else if (muscle === 'shoulders') {
                        if (!p.includes('shoulders')) return false;
                    } else if (muscle === 'legs') {
                        const legMuscles = ['quads', 'hamstrings', 'glutes', 'calves'];
                        if (!p.some(m => legMuscles.includes(m))) return false;
                    } else if (muscle === 'core') {
                        if (!p.includes('core')) return false;
                    } else if (muscle === 'arms') {
                        if (!p.some(m => ['biceps', 'triceps'].includes(m)) && !rawP.includes('forearms')) return false;
                    } else if (muscle === 'conditioning') {
                        if (ex.category !== 'conditioning' && !(ex.tags || []).includes('conditioning') && !ex.isComplex) return false;
                    } else if (muscle === 'functional_fitness') {
                        if (exMode !== 'functional') return false;
                    }

                    if (activeLibSubRegion !== 'all') {
                        if (typeof matchesExerciseSubRegion === 'function' && !matchesExerciseSubRegion(ex, muscle, activeLibSubRegion)) return false;
                    }
                }

                if (qTokens && qTokens.length > 0 && !matchesExerciseSearch(ex, q, qTokens)) return false;

                if (!q && recoveryEval && recoveryEval.hasHistory) {
                    if (recoveryEval.excludedExIds.has(ex.id)) return false;
                    const exGroups = getLibraryMuscleGroupsForExercise(ex);
                    if (exGroups.length > 0 && exGroups.every(g => recoveryEval.excludedGroups.has(g))) {
                        return false;
                    }
                }

                return true;
            });

            if (currentLibraryExerciseMode === 'cardio') {
                filtered.sort((a, b) => (/^cond_/.test(b.id) ? 1 : 0) - (/^cond_/.test(a.id) ? 1 : 0));
            }

            const badgeText = `${filtered.length} ${currentLibraryExerciseMode === 'cardio' ? 'Kardiyo & Kondisyon' : 'Egzersiz'} ${showExcluded ? '(Gizlenenler)' : ''}`;
            if (countBadge) {
                countBadge.innerText = badgeText;
                countBadge.style.background = '#121024';
                countBadge.style.borderColor = 'rgba(167, 139, 250, 0.25)';
                countBadge.style.color = '#E2E8F0';
            }
            if (subCountBadge) {
                subCountBadge.innerText = badgeText;
                subCountBadge.style.color = '#CBD5E1';
            }

            stopAllLibInlineVideos('');

            const totalPages = Math.max(1, Math.ceil(filtered.length / LIB_PAGE_SIZE));
            if (currentLibraryPage > totalPages) currentLibraryPage = totalPages;
            if (currentLibraryPage < 1) currentLibraryPage = 1;
            const startIdx = (currentLibraryPage - 1) * LIB_PAGE_SIZE;
            const pageItems = filtered.slice(startIdx, startIdx + LIB_PAGE_SIZE);

            if (filtered.length === 0) {
                container.innerHTML = `
                    <div id="libCatalogEmptyState" style="text-align:center; padding:32px 16px; background:#121024; border-radius:12px; border:1px dashed rgba(167, 139, 250, 0.25); color:#F8FAFC;">
                        <div style="font-size:13.5px; font-weight:800; color:#FFFFFF; margin-bottom:4px;">${showExcluded ? 'Kişisel Havuzunuzdan Gizlenmiş Egzersiz Yok' : 'Aramanıza Uygun Egzersiz Bulunamadı'}</div>
                        <div style="font-size:12px; color:#CBD5E1; margin-bottom:12px;">${showExcluded ? 'Bir hareketi istemediğinizde "Gizle" butonuna basarak bu listeye alabilirsiniz.' : 'Filtreleri veya arama kelimesini değiştirerek tekrar deneyebilirsiniz.'}</div>
                        ${!showExcluded ? `<button type="button" class="btn btn-outline" style="font-size:11px; padding:6px 12px; background:#181530; color:#F3E8FF; border:1px solid rgba(167, 139, 250, 0.35);" onclick="activeLibSmartRecoveryFilter=false; document.getElementById('libExSearchInput').value=''; document.getElementById('libExMuscleFilter').value='all'; document.getElementById('libExEquipFilter').value='all'; renderLibraryExerciseCatalog();">Filtreleri Sıfırla</button>` : ''}
                    </div>
                `;
            } else {
                container.innerHTML = pageItems.map(ex => {
                    const isExcluded = excludedSet.has(ex.id);
                    return renderNormalLibraryCard(ex, isExcluded);
                }).join('');
            }

            renderLibraryPaginationBar(filtered.length, totalPages);
            syncLibraryProgramTrayUI();
        }

        function toggleLibExerciseForm(exId) {
            const box = document.getElementById('lib_form_expand_' + exId);
            if (!box) {
                openExerciseDetailModal(exId);
                return;
            }
            const isHidden = box.style.display === 'none' || !box.style.display;
            if (isHidden) {
                if (!box.hasChildNodes()) {
                    const clipUrl = box.getAttribute('data-clip') || '';
                    const thumbImg = box.getAttribute('data-thumb') || '';
                    const exName = box.getAttribute('data-name') || '';
                    if (clipUrl) {
                        box.innerHTML = `
                            <div style="text-align:center; background:#FFFFFF; border-radius:8px; overflow:hidden; border:1px solid #E2E8F0; min-height:150px; display:flex; align-items:center; justify-content:center; cursor:pointer;" onclick="event.stopPropagation(); openImageLightbox(decodeURIComponent('${encodeURIComponent(clipUrl)}'), decodeURIComponent('${encodeURIComponent(exName)}'))">
                                <video src="${escapeHTML(clipUrl)}" poster="${escapeHTML(thumbImg)}" autoplay loop muted playsinline style="max-width:100%; max-height:36vh; object-fit:contain; display:block; margin:0 auto;" onerror="this.style.display='none'; if(this.nextElementSibling) this.nextElementSibling.style.display='block';"></video>
                                <img src="${escapeHTML(thumbImg)}" style="display:none; max-width:100%; max-height:36vh; object-fit:contain; margin:0 auto;" alt="${escapeHTML(exName)} Form">
                            </div>
                        `;
                    } else if (thumbImg) {
                        box.innerHTML = `
                            <div style="text-align:center; background:#FFFFFF; border-radius:8px; overflow:hidden; border:1px solid #E2E8F0; min-height:150px; display:flex; align-items:center; justify-content:center;">
                                <img src="${escapeHTML(thumbImg)}" style="max-width:100%; max-height:36vh; object-fit:contain; display:block; margin:0 auto;" alt="${escapeHTML(exName)} Form">
                            </div>
                        `;
                    }
                }
                box.style.display = 'block';
                box.querySelectorAll('video').forEach(v => {
                    v.muted = true;
                    v.defaultMuted = true;
                    v.playsInline = true;
                    v.play().catch(() => {});
                });
            } else {
                box.querySelectorAll('video').forEach(v => {
                    try { v.pause(); v.removeAttribute('src'); v.load(); } catch(e) {}
                });
                box.innerHTML = '';
                box.style.display = 'none';
            }
        }
        window.toggleLibExerciseForm = toggleLibExerciseForm;

        // ==================== ADD TO PROGRAM OPTIONS MODAL LOGIC ====================
        function openAddToProgramOptions(exId) {
            const ex = EXERCISES_DB.find(e => e.id === exId);
            if (!ex) return;

            activeQuickAddExId = exId;
            const modal = document.getElementById('addToProgramOptionsModal');
            if (!modal) return;

            const titleEl = document.getElementById('addToProgModalTitle');
            if (/^cond_/.test(String(exId || ''))) { openQuickAddToDayModal(exId); return; }
            const subEl = document.getElementById('addToProgModalSubtitle');
            const dynamicBody = document.getElementById('addToProgModalBody');

            if (titleEl) titleEl.innerText = ex.name;
            if (subEl) subEl.style.display = 'none';

            const isWorkoutActive = Boolean(activeWorkoutSession && Array.isArray(activeWorkoutSession.exercises));

            let html = `
                <div style="display:flex; flex-direction:column; gap:8px;">
                    <div class="add-to-prog-card" style="padding:10px 12px;" onclick="closeAddToProgramOptionsModal(); openQuickAddToDayModal(decodeURIComponent('${encodeURIComponent(ex.id)}'));">
                        <div style="width:20px; height:20px; color:#A78BFA; flex-shrink:0; display:flex; align-items:center; justify-content:center;">${CANVA_ICONS.calendar}</div>
                        <div style="flex:1; font-size:13px; font-weight:800; color:#F8FAFC;">Haftalık Güne Planla</div>
                        <div style="font-size:12px; color:#FB923C; font-weight:800;">Güne Ata ➔</div>
                    </div>

                    <div class="add-to-prog-card" style="padding:10px 12px; cursor:default;">
                        <div style="width:20px; height:20px; color:#A78BFA; flex-shrink:0; display:flex; align-items:center; justify-content:center;">${CANVA_ICONS.sliders}</div>
                        <div style="flex:1;">
                            <div style="font-size:13px; font-weight:800; color:#F8FAFC; margin-bottom:6px;">Program Atölyesine Ekle</div>
                            <div style="display:flex; align-items:center; gap:6px; flex-wrap:wrap;">
                                <select id="addToStudioSetsSelect" class="form-input" style="width:74px; padding:5px 6px; font-size:11.5px;">
                                    <option value="2">2 Set</option>
                                    <option value="3" selected>3 Set</option>
                                    <option value="4">4 Set</option>
                                    <option value="5">5 Set</option>
                                </select>
                                <select id="addToStudioRepsSelect" class="form-input" style="width:88px; padding:5px 6px; font-size:11.5px;">
                                    <option value="6-8">6-8 T.</option>
                                    <option value="8-10">8-10 T.</option>
                                    <option value="8-12" selected>8-12 T.</option>
                                    <option value="10-12">10-12 T.</option>
                                    <option value="12-15">12-15 T.</option>
                                    <option value="Maks">Maks</option>
                                </select>
                                <button type="button" class="stitch-ex-swap-pill" style="background:#8B5CF6; color:#FFFFFF; border-color:rgba(167, 139, 250, 0.45); padding:6px 12px; font-size:11.5px; font-weight:800;" onclick="applyAddToStudioRoutine(decodeURIComponent('${encodeURIComponent(ex.id)}'))">
                                    + Ekle
                                </button>
                            </div>
                        </div>
                    </div>
            `;

            if (isWorkoutActive) {
                html += `
                    <div class="add-to-prog-card active-workout-highlight" style="padding:10px 12px;" onclick="applyAddToActiveWorkout('${ex.id}')">
                        <div style="width:20px; height:20px; color:#4ADE80; flex-shrink:0; display:flex; align-items:center; justify-content:center;">${CANVA_ICONS.play}</div>
                        <div style="flex:1; font-size:13px; font-weight:800; color:#F8FAFC;">Canlı Antrenmana Ekle</div>
                        <div style="font-size:12px; color:#4ADE80; font-weight:800;">Ekle ➔</div>
                    </div>
                `;
            } else {
                html += `
                    <div class="add-to-prog-card" style="padding:10px 12px;" onclick="startQuickWorkoutWithExercise('${ex.id}')">
                        <div style="width:20px; height:20px; color:#38BDF8; flex-shrink:0; display:flex; align-items:center; justify-content:center;">${CANVA_ICONS.bolt}</div>
                        <div style="flex:1; font-size:13px; font-weight:800; color:#F8FAFC;">Hızlı Seans Başlat</div>
                        <div style="font-size:12px; color:#38BDF8; font-weight:800;">Başlat ➔</div>
                    </div>
                `;
            }

            html += `</div>`;
            dynamicBody.innerHTML = html;
            modal.classList.add('active');
        }

        function closeAddToProgramOptionsModal() {
            const modal = document.getElementById('addToProgramOptionsModal');
            if (modal) modal.classList.remove('active');
        }

        /**
         * Toggles an exercise directly in the Library program tray without opening a modal.
         */
        function toggleLibraryTrayExercise(exId) {
            const ex = EXERCISES_DB.find(e => e.id === exId);
            if (!ex || typeof customRoutineState === 'undefined' || !customRoutineState) return;
            if (!Array.isArray(customRoutineState.exercises)) customRoutineState.exercises = [];

            const existingIdx = customRoutineState.exercises.findIndex(item => item.exId === exId);
            if (existingIdx !== -1) {
                customRoutineState.exercises.splice(existingIdx, 1);
            } else {
                const normT = (typeof normalizeExerciseTargetByMetricMode === 'function')
                    ? normalizeExerciseTargetByMetricMode(ex, 3, '8-12')
                    : { sets: 3, reps: '8-12' };
                customRoutineState.exercises.push({
                    exId: exId,
                    sets: normT.sets,
                    reps: normT.reps,
                    weight: ''
                });
            }

            syncLibraryProgramTrayUI();
            if (typeof renderCustomRoutine === 'function') renderCustomRoutine();
            if (typeof renderRegionStatus === 'function') renderRegionStatus();
        }

        /**
         * Updates Library '+ Ekle' buttons in-place and syncs the sticky bottom tray bar.
         */
        function syncLibraryProgramTrayUI() {
            const list = (typeof customRoutineState !== 'undefined' && customRoutineState && Array.isArray(customRoutineState.exercises))
                ? customRoutineState.exercises
                : [];
            const selectedIds = new Set(list.map(item => item.exId));

            document.querySelectorAll('[data-lib-add-btn]').forEach(btn => {
                const exId = btn.getAttribute('data-lib-add-btn');
                const isSelected = selectedIds.has(exId);
                btn.textContent = isSelected ? '✓ Eklendi' : '+ Ekle';
                btn.style.background = isSelected ? '#15803D' : '#6D28D9';
                btn.style.borderColor = isSelected ? '#22C55E' : 'rgba(167, 139, 250, 0.45)';
            });

            const trayBar = document.getElementById('libProgramTrayBar');
            const trayCount = document.getElementById('libProgramTrayCount');
            if (trayBar) {
                trayBar.style.display = list.length > 0 ? 'flex' : 'none';
            }
            if (trayCount) {
                trayCount.textContent = `${list.length} Hareket Seçildi`;
            }
        }

        /**
         * Clears all selected exercises from the Library tray and closes any open summary modal.
         */
        function clearLibraryProgramTray() {
            if (typeof customRoutineState !== 'undefined' && customRoutineState) {
                customRoutineState.exercises = [];
            }
            syncLibraryProgramTrayUI();
            if (typeof renderCustomRoutine === 'function') renderCustomRoutine();
            if (typeof renderRegionStatus === 'function') renderRegionStatus();
            closeAddToProgramOptionsModal();
        }

        /**
         * Syncs program title across the summary modal and studio title input.
         */
        function syncLibraryTrayTitle(val) {
            if (typeof customRoutineState !== 'undefined' && customRoutineState) {
                customRoutineState.title = val;
            }
            const mainInput = document.getElementById('customWorkoutTitleInput');
            if (mainInput) mainInput.value = val;
        }

        /**
         * Updates set count for a selected exercise inside the Library summary modal.
         */
        function updateLibraryTrayExerciseSets(idx, val) {
            if (typeof updateCustomExerciseSets === 'function') {
                updateCustomExerciseSets(idx, val);
            }
        }

        /**
         * Updates reps/seconds/minutes for a selected exercise inside the Library summary modal.
         */
        function updateLibraryTrayExerciseReps(idx, val) {
            if (typeof updateCustomExerciseReps === 'function') {
                updateCustomExerciseReps(idx, val);
            }
        }

        /**
         * Removes an exercise from the Library summary modal and refreshes or closes it.
         */
        function removeLibraryTrayExercise(idx) {
            if (typeof customRoutineState === 'undefined' || !Array.isArray(customRoutineState.exercises)) return;
            customRoutineState.exercises.splice(idx, 1);
            syncLibraryProgramTrayUI();
            if (typeof renderCustomRoutine === 'function') renderCustomRoutine();
            if (typeof renderRegionStatus === 'function') renderRegionStatus();
            if (customRoutineState.exercises.length > 0) {
                openLibraryProgramSummaryModal();
            } else {
                closeAddToProgramOptionsModal();
            }
        }

        /**
         * Opens the final summary modal where the user names the program, adjusts sets, and picks an action.
         */
        function openLibraryProgramSummaryModal() {
            const list = (typeof customRoutineState !== 'undefined' && customRoutineState && Array.isArray(customRoutineState.exercises))
                ? customRoutineState.exercises
                : [];
            if (list.length === 0) {
                showToast('Önce en az 1 hareket seçin.');
                return;
            }

            const modal = document.getElementById('addToProgramOptionsModal');
            const titleEl = document.getElementById('addToProgModalTitle');
            const subEl = document.getElementById('addToProgModalSubtitle');
            const dynamicBody = document.getElementById('addToProgModalBody');
            if (!modal || !dynamicBody) return;

            if (titleEl) titleEl.innerText = 'Programını Özelleştir';
            if (subEl) subEl.style.display = 'none';

            const currentTitle = (document.getElementById('customWorkoutTitleInput')?.value || customRoutineState.title || '').trim();
            const inputValue = (currentTitle && currentTitle !== 'Özel Programım') ? currentTitle : '';

            const rowsHtml = list.map((item, idx) => {
                const ex = EXERCISES_DB.find(e => e.id === item.exId);
                if (!ex) return '';
                const media = getExerciseVisualMedia(ex.id, ex.category);
                const thumb = media.still || '';
                const mode = (typeof getExerciseMetricMode === 'function') ? getExerciseMetricMode(ex) : 'reps';
                const normVal = String(item.reps || (mode === 'cardio_min' ? '20 dk' : (mode === 'time_sec' ? '30 sn' : '8-12'))).trim();

                let setsHtml = '';
                let repsOpts = [];
                if (mode === 'cardio_min') {
                    setsHtml = `<span style="font-size:11px; font-weight:700; color:#94A3B8; white-space:nowrap; padding:0 4px;">1 Set</span>`;
                    const baseCardio = ['10 dk', '15 dk', '20 dk', '30 dk', '45 dk', '60 dk'];
                    repsOpts = baseCardio.includes(normVal) ? baseCardio : [normVal, ...baseCardio];
                } else {
                    setsHtml = `
                        <select class="form-input" style="width:66px; padding:4px 6px; font-size:11.5px; font-weight:700; background:#121024; color:#F8FAFC; border:1px solid rgba(167,139,250,0.3); height:30px;" onchange="updateLibraryTrayExerciseSets(${idx}, this.value)">
                            ${[2, 3, 4, 5].map(n => `<option value="${n}" ${Number(item.sets) === n ? 'selected' : ''}>${n} Set</option>`).join('')}
                        </select>
                    `;
                    if (mode === 'time_sec') {
                        const baseSec = ['20 sn', '30 sn', '45 sn', '60 sn', '90 sn'];
                        repsOpts = baseSec.includes(normVal) ? baseSec : [normVal, ...baseSec];
                    } else {
                        const compactVal = normVal.replace(/\s+/g, '');
                        const baseReps = ['5-6', '6-8', '8-10', '8-12', '10-12', '12-15', '15-20', 'Maks'];
                        repsOpts = baseReps.includes(compactVal) ? baseReps : [compactVal, ...baseReps];
                    }
                }

                const selectedCheck = mode === 'reps' ? normVal.replace(/\s+/g, '') : normVal;
                const repsHtml = `
                    <select class="form-input" style="width:82px; padding:4px 6px; font-size:11.5px; font-weight:700; background:#121024; color:#F8FAFC; border:1px solid rgba(167,139,250,0.3); height:30px;" onchange="updateLibraryTrayExerciseReps(${idx}, this.value)">
                        ${repsOpts.map(opt => {
                            const label = (mode === 'reps' && opt !== 'Maks') ? `${opt} T.` : opt;
                            return `<option value="${escapeHTML(opt)}" ${selectedCheck === opt ? 'selected' : ''}>${escapeHTML(label)}</option>`;
                        }).join('')}
                    </select>
                `;

                return `
                    <div style="display:flex; align-items:center; justify-content:space-between; gap:8px; padding:9px 2px; border-bottom:1px solid rgba(255,255,255,0.06);">
                        <div style="display:flex; align-items:center; gap:8px; min-width:0; flex:1;">
                            ${thumb ? `<div style="width:32px; height:32px; border-radius:7px; background:#FFFFFF; border:1px solid rgba(167,139,250,0.22); overflow:hidden; flex-shrink:0; display:flex; align-items:center; justify-content:center;">
                                <img src="${escapeHTML(thumb)}" alt="${escapeHTML(ex.name)}" style="width:100%; height:100%; object-fit:contain; display:block;" onerror="this.style.display='none';">
                            </div>` : ''}
                            <div style="font-size:12.5px; font-weight:700; color:#F8FAFC; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${escapeHTML(ex.name)}</div>
                        </div>
                        <div style="display:flex; align-items:center; gap:5px; flex-shrink:0;">
                            ${setsHtml}
                            ${repsHtml}
                            <button type="button" aria-label="Çıkar" onclick="removeLibraryTrayExercise(${idx})" style="width:26px; height:26px; border-radius:6px; border:1px solid rgba(248,113,113,0.35); background:rgba(239,68,68,0.12); color:#FCA5A5; font-size:11px; font-weight:800; cursor:pointer; display:inline-flex; align-items:center; justify-content:center;">✕</button>
                        </div>
                    </div>
                `;
            }).join('');

            dynamicBody.innerHTML = `
                <div style="display:flex; flex-direction:column; gap:12px;">
                    <div>
                        <label for="libTrayTitleInput" style="display:block; font-size:10.5px; font-weight:800; color:#94A3B8; letter-spacing:0.5px; text-transform:uppercase; margin-bottom:5px;">Program Adı</label>
                        <input type="text" id="libTrayTitleInput" class="form-input" value="${escapeHTML(inputValue)}" placeholder="Program adını yazın (örn: Üst Vücut)" autocomplete="off" style="width:100%; padding:9px 12px; font-size:13.5px; font-weight:700; background:#0B0A14; color:#FFFFFF; border:1px solid rgba(167,139,250,0.35); border-radius:10px;" oninput="syncLibraryTrayTitle(this.value)" onkeydown="if(event.key==='Enter'){event.preventDefault();finishLibraryTrayAction('save');}">
                    </div>
                    <div style="max-height:42vh; overflow-y:auto; padding-right:2px;">
                        ${rowsHtml}
                    </div>
                    <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px; padding-top:4px;">
                        <button type="button" onclick="finishLibraryTrayAction('save')" style="width:100%; padding:11px 10px; border-radius:10px; border:1px solid rgba(167,139,250,0.5); background:linear-gradient(135deg, #7C3AED 0%, #5B21B6 100%); background-color:#6D28D9; color:#FFFFFF; font-size:13px; font-weight:800; cursor:pointer; white-space:nowrap;">
                            Programlarıma Kaydet
                        </button>
                        <button type="button" onclick="finishLibraryTrayAction('assign_day')" style="width:100%; padding:11px 10px; border-radius:10px; border:1px solid rgba(167,139,250,0.42); background:#2C2550; color:#F8FAFC; font-size:13px; font-weight:800; cursor:pointer; white-space:nowrap;">
                            Güne Ata
                        </button>
                    </div>
                </div>
            `;

            modal.classList.add('active');
        }

        function resolveLibraryTrayProgramTitle(rawTitle, uid) {
            const cleaned = String(rawTitle || '').trim().slice(0, 160);
            if (cleaned && cleaned !== 'Özel Programım') return cleaned;
            const saved = typeof getUserCustomPrograms === 'function' ? getUserCustomPrograms(uid) : [];
            const existsDefault = saved.some(p => String((p && p.title) || '').trim().toLowerCase() === 'özel programım');
            return existsDefault ? suggestUniqueProgramTitle('Özel Programım') : 'Özel Programım';
        }

        let pendingPostAssignLibraryProgram = null;

        function buildLibraryTrayWorkoutObject(rawTitle) {
            const list = (typeof customRoutineState !== 'undefined' && customRoutineState && Array.isArray(customRoutineState.exercises))
                ? customRoutineState.exercises
                : [];
            if (list.length === 0) {
                if (typeof showToast === 'function') showToast('Önce en az 1 hareket seçin.');
                return null;
            }
            const uid = typeof getActiveUserId === 'function' ? getActiveUserId() : null;
            const scheme = { sets: 3, reps: '8-12', rest: 60 };
            const finalExercises = list
                .map(item => normalizeSavedProgramExerciseItem({
                    id: item.exId,
                    targetSets: item.sets || 3,
                    targetReps: item.reps || '8-12'
                }, scheme))
                .filter(Boolean);
            if (finalExercises.length === 0) {
                if (typeof showToast === 'function') showToast('Önce en az 1 hareket seçin.');
                return null;
            }
            const stats = estimateSavedProgramDurationStats(finalExercises, 'classic', scheme);
            const usedIds = finalExercises.map(e => e.id);
            const usedFamilies = new Set(finalExercises.map(e => (typeof getExerciseMovementFamily === 'function' ? getExerciseMovementFamily(e) : '')).filter(Boolean));
            const safeFinisher = (typeof resolveSafeWorkoutFinisher === 'function')
                ? resolveSafeWorkoutFinisher(usedIds, usedFamilies)
                : { name: "Balistik Bitiş", desc: "Maksimum tempolu bitiş seansı." };
            const finalTitle = resolveLibraryTrayProgramTitle(rawTitle, uid);
            const newId = 'saved_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6);
            return {
                id: newId,
                title: finalTitle,
                split: 'custom',
                splitName: finalTitle,
                style: 'classic',
                goal: 'hypertrophy',
                scheme: scheme,
                warmups: [
                    { name: "Eklemsel CARs (Omuz & Kalça Dairesi)", dur: "90 sn", cue: "Tüm eklemleri kontrollü ısıt." }
                ],
                exercises: finalExercises,
                finisher: safeFinisher,
                duration: stats.totalMinutes,
                estimatedDurationMin: stats.totalMinutes,
                estimatedDurationSec: stats.totalSec,
                estimatedTotalSets: stats.totalSets,
                updatedAt: Date.now(),
                isCustom: true
            };
        }

        function clearLibraryTraySelectionSilent() {
            if (typeof customRoutineState !== 'undefined' && customRoutineState) {
                customRoutineState.exercises = [];
                customRoutineState.title = 'Özel Programım';
            }
            const mainInput = document.getElementById('customWorkoutTitleInput');
            if (mainInput) mainInput.value = 'Özel Programım';
            syncLibraryProgramTrayUI();
            if (typeof renderCustomRoutine === 'function') renderCustomRoutine();
            if (typeof renderRegionStatus === 'function') renderRegionStatus();
        }

        function buildAndPersistLibraryTrayProgram(rawTitle) {
            const newProg = buildLibraryTrayWorkoutObject(rawTitle);
            if (!newProg) return null;
            const uid = typeof getActiveUserId === 'function' ? getActiveUserId() : null;
            if (typeof upsertUserCustomProgram === 'function') {
                upsertUserCustomProgram(newProg, uid);
            }
            clearLibraryTraySelectionSilent();
            return newProg;
        }

        function openPostAssignSaveToLibraryPrompt(progObj) {
            if (!progObj || typeof progObj !== 'object') return;
            const cleanCopy = JSON.parse(JSON.stringify(progObj));
            delete cleanCopy._offerSaveToLibraryAfterAssign;
            delete cleanCopy.date;
            pendingPostAssignLibraryProgram = cleanCopy;

            const modal = document.getElementById('addToProgramOptionsModal');
            const titleEl = document.getElementById('addToProgModalTitle');
            const subEl = document.getElementById('addToProgModalSubtitle');
            const dynamicBody = document.getElementById('addToProgModalBody');
            if (!modal || !dynamicBody) return;

            if (titleEl) titleEl.innerText = 'Programlarıma Kaydet';
            if (subEl) subEl.style.display = 'none';

            dynamicBody.innerHTML = `
                <div style="display:flex; flex-direction:column; gap:14px;">
                    <div style="font-size:13.5px; font-weight:700; color:#E2E8F0; line-height:1.45;">
                        "${escapeHTML(cleanCopy.title || 'Özel Programım')}" Programlarıma da kaydedilsin mi?
                    </div>
                    <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px;">
                        <button type="button" onclick="confirmPostAssignSaveToLibrary(true)" style="width:100%; padding:10px 12px; border-radius:10px; border:1px solid rgba(167,139,250,0.5); background:linear-gradient(135deg, #7C3AED 0%, #5B21B6 100%); background-color:#6D28D9; color:#FFFFFF; font-size:13px; font-weight:800; cursor:pointer;">
                            Evet
                        </button>
                        <button type="button" onclick="confirmPostAssignSaveToLibrary(false)" style="width:100%; padding:10px 12px; border-radius:10px; border:1px solid rgba(255,255,255,0.18); background:#121024; color:#CBD5E1; font-size:13px; font-weight:800; cursor:pointer;">
                            Hayır
                        </button>
                    </div>
                </div>
            `;
            modal.classList.add('active');
        }

        function confirmPostAssignSaveToLibrary(shouldSave) {
            const prog = pendingPostAssignLibraryProgram;
            pendingPostAssignLibraryProgram = null;
            closeAddToProgramOptionsModal();
            if (shouldSave && prog) {
                const uid = typeof getActiveUserId === 'function' ? getActiveUserId() : null;
                prog.updatedAt = Date.now();
                if (typeof upsertUserCustomProgram === 'function') {
                    upsertUserCustomProgram(prog, uid);
                }
                if (typeof renderLibrary === 'function') renderLibrary();
                if (typeof showToast === 'function') {
                    showToast(`"${prog.title || 'Program'}" Programlarıma kaydedildi.`);
                }
                return prog;
            }
            return null;
        }

        /**
         * Finalizes the Library summary modal into starting, scheduling, or saving the program.
         */
        function finishLibraryTrayAction(mode) {
            const rawTitle = (document.getElementById('libTrayTitleInput')?.value || '').trim();

            if (mode === 'start' && typeof startActiveWorkoutFromCustom === 'function') {
                syncLibraryTrayTitle(rawTitle || 'Özel Programım');
                closeAddToProgramOptionsModal();
                startActiveWorkoutFromCustom();
                return null;
            }
            if (mode === 'assign_day') {
                const draftProg = buildLibraryTrayWorkoutObject(rawTitle);
                if (!draftProg) return null;
                closeAddToProgramOptionsModal();
                const assignPayload = Object.assign({}, JSON.parse(JSON.stringify(draftProg)), { _offerSaveToLibraryAfterAssign: true });
                if (typeof openAssignWorkoutCalendarModal === 'function') {
                    openAssignWorkoutCalendarModal(assignPayload, 'current');
                }
                return draftProg;
            }
            if (mode === 'save') {
                const savedProg = buildAndPersistLibraryTrayProgram(rawTitle);
                if (!savedProg) return null;
                closeAddToProgramOptionsModal();
                if (typeof switchLibrarySubTab === 'function') {
                    switchLibrarySubTab('programs');
                } else if (typeof renderLibrary === 'function') {
                    renderLibrary();
                }
                if (typeof showToast === 'function') {
                    showToast(`"${savedProg.title}" Programlarıma kaydedildi.`);
                }
                return savedProg;
            }
            return null;
        }

        function applyAddToStudioRoutine(exId) {
            const rawSets = parseInt(document.getElementById('addToStudioSetsSelect')?.value) || 3;
            const rawReps = document.getElementById('addToStudioRepsSelect')?.value || '8-12';
            
            const ex = EXERCISES_DB.find(e => e.id === exId);
            if (!ex) return;

            const normT = (typeof normalizeExerciseTargetByMetricMode === 'function')
                ? normalizeExerciseTargetByMetricMode(ex, rawSets, rawReps)
                : { sets: rawSets, reps: rawReps };

            if (!customRoutineState.exercises) customRoutineState.exercises = [];
            customRoutineState.exercises.push({
                exId: exId,
                sets: normT.sets,
                reps: normT.reps,
                weight: ''
            });

            closeAddToProgramOptionsModal();
            if (typeof renderCustomRoutine === 'function') renderCustomRoutine();
            if (typeof renderRegionStatus === 'function') renderRegionStatus();
            
            showToast(`"${ex.name}" Program Atölyesi taslağınıza eklendi! (Toplam ${customRoutineState.exercises.length} hareket)`);
            playAlertSound();
        }

        function applyAddToActiveWorkout(exId) {
            const ex = EXERCISES_DB.find(e => e.id === exId);
            if (!ex || !activeWorkoutSession) return;

            const normT = (typeof normalizeExerciseTargetByMetricMode === 'function')
                ? normalizeExerciseTargetByMetricMode(ex, 3, '8-12')
                : { sets: 3, reps: '8-12' };

            activeWorkoutSession.exercises.push({
                ...ex,
                targetSets: normT.sets,
                targetReps: normT.reps,
                logs: []
            });

            if (!activeWorkoutSetsData[ex.id]) {
                activeWorkoutSetsData[ex.id] = [];
                const isBw = isExerciseBodyweight(ex);
                const isCardio = isExerciseCardioMinutes(ex);
                let defaultWeight = isCardio ? '' : getExerciseRememberedWeight(ex);
                if (isBw && !isCardio && (defaultWeight === '' || defaultWeight === null || isNaN(defaultWeight))) {
                    defaultWeight = 0;
                }
                const defaultReps = resolveDefaultExerciseSetTarget(ex, '8-12');
                const targetCount = isCardio ? 1 : 3;
                for (let s = 1; s <= targetCount; s++) {
                    activeWorkoutSetsData[ex.id].push({
                        setNo: s,
                        weight: defaultWeight,
                        reps: defaultReps,
                        completed: false,
                        completedAt: null
                    });
                }
            }

            activeFocusExIndex = activeWorkoutSession.exercises.length - 1;
            activeFocusSetIndex = null;
            saveActiveWorkoutStateToStorage();
            renderActiveWorkout();
            
            closeAddToProgramOptionsModal();
            switchTab('activeWorkoutTab');
            window.scrollTo({ top: 0, behavior: 'smooth' });
            showToast(`"${ex.name}" canlı antrenmanınıza eklendi!`);
            playAlertSound();
        }

        function startQuickWorkoutWithExercise(exId) {
            const ex = EXERCISES_DB.find(e => e.id === exId);
            if (!ex) return;

            const sessionTitle = `${ex.name} Odaklı Seans`;
            if (!confirmOverwriteActiveWorkoutIfNeeded(sessionTitle)) {
                return;
            }

            const isStandaloneCardio = /^cond_/.test(String(ex.id || ''));
            let scheduledCardio = null;
            if (isStandaloneCardio) {
                try {
                    const todayPlan = (typeof getPlanForDate === 'function') ? getPlanForDate(new Date()) : null;
                    if (todayPlan && Array.isArray(todayPlan.extraCardioSessions)) {
                        scheduledCardio = todayPlan.extraCardioSessions.find(c => c && c.id === ex.id) || null;
                    }
                } catch (_) {}
            }

            const cardioDurMin = scheduledCardio && Number(scheduledCardio.durationMin) > 0
                ? Number(scheduledCardio.durationMin)
                : 20;
            const targetSetsCount = isStandaloneCardio ? 1 : 3;
            const targetRepsLabel = isStandaloneCardio
                ? (scheduledCardio && scheduledCardio.targetReps ? scheduledCardio.targetReps : `${cardioDurMin} dk`)
                : '8-12';

            const sessionObj = {
                id: 'quick_' + Date.now(),
                title: sessionTitle,
                split: 'custom',
                splitName: ex.name,
                style: 'classic',
                goal: isStandaloneCardio ? 'conditioning' : 'hypertrophy',
                duration: isStandaloneCardio ? cardioDurMin : 30,
                scheme: { sets: targetSetsCount, reps: targetRepsLabel, rest: 60 },
                warmups: [
                    { name: "Eklemsel CARs (Dinamik Isınma)", dur: "90 sn", cue: "Eklem kapsüllerini uyar ve ısıt." }
                ],
                exercises: [{
                    ...ex,
                    targetSets: targetSetsCount,
                    targetReps: targetRepsLabel,
                    cardioLimits: scheduledCardio ? {
                        durationMin: Number(scheduledCardio.durationMin || 0),
                        distanceMeters: Number(scheduledCardio.distanceMeters || 0),
                        targetHeartrate: Number(scheduledCardio.targetHeartrate || 0)
                    } : null,
                    logs: []
                }],
                finisher: { name: "Balistik Bitiş", desc: "Tempolu taşıma veya swing." },
                createdAt: Date.now()
            };

            activeWorkoutSession = sessionObj;
            activeWorkoutStartTime = Date.now();
            activeWorkoutIsPaused = false;
            activeWorkoutPausedAt = null;
            activeWorkoutTotalPausedMs = 0;
            activeWorkoutSetsData = {};
            activeWorkoutViewMode = 'focus';
            activeFocusExIndex = 0;
            activeFocusSetIndex = null;

            const isBw = isExerciseBodyweight(ex);
            const isTime = isExerciseTimeBased(ex);
            let defaultWeight = getExerciseRememberedWeight(ex);
            if (isBw && (defaultWeight === '' || defaultWeight === null || isNaN(defaultWeight))) {
                defaultWeight = 0;
            }
            const defaultReps = isStandaloneCardio ? cardioDurMin : (isTime ? 30 : 10);

            activeWorkoutSetsData[ex.id] = [];
            for (let s = 1; s <= targetSetsCount; s++) {
                activeWorkoutSetsData[ex.id].push({
                    setNo: s,
                    weight: defaultWeight,
                    reps: defaultReps,
                    completed: false,
                    completedAt: null
                });
            }

            closeAddToProgramOptionsModal();
            saveActiveWorkoutStateToStorage();
            startWorkoutTimer();
            renderActiveWorkout();
            switchTab('activeWorkoutTab');
            resetTimer(60);
            playAlertSound();
            requestWakeLock();
            showToast(`"${ex.name}" ile canlı antrenman başladı!`);
        }

        const OFFICIAL_LIBRARY_ROUTINES = [
            {
                id: 'celik_kodu_day1',
                cardTitle: 'Çelik Kodu Gün 1',
                title: 'Çelik Kodu Gün 1: Omuz & Bacak Ön Zırhı',
                meta: '45 Dk • 6 Hareket • Omuz & Bacak Ön',
                split: 'upper_push',
                style: 'superset',
                duration: 45,
                scheme: { sets: 4, reps: '8 - 10', rest: 45 },
                exerciseIds: ['db_overhead_press', 'db_goblet_squat', 'db_reverse_lunge', 'bw_decline_pushup', 'kb_halo', 'bw_hollow_body']
            },
            {
                id: 'celik_kodu_day2',
                cardTitle: 'Çelik Kodu Gün 2',
                title: 'Çelik Kodu Gün 2: Sırt Çekiş & Balistik Güç',
                meta: '45 Dk • 6 Hareket • Sırt & Balistik Güç',
                split: 'upper_pull',
                style: 'superset',
                duration: 45,
                scheme: { sets: 4, reps: '8 - 10', rest: 45 },
                exerciseIds: ['db_saw_row', 'db_rdl', 'db_swing', 'bw_pullup', 'db_farmers_walk', 'db_russian_twist']
            },
            {
                id: 'celik_kodu_day3',
                cardTitle: 'Çelik Kodu Gün 3',
                title: 'Çelik Kodu Gün 3: Kompleks & Merdiven',
                meta: '50 Dk • 5 Hareket • Kompleks & Merdiven',
                split: 'full_body',
                style: 'superset',
                duration: 50,
                scheme: { sets: 4, reps: '8 - 10', rest: 45 },
                exerciseIds: ['db_snatch', 'db_walking_lunge', 'db_saw_row', 'db_goblet_squat', 'bw_burpee']
            }
        ];

        const expandedLibraryProgramIds = new Set();
        const libraryProgramDrafts = new Map();
        let lastLibraryProgramDraftUid = null;
        let libProgramPickerState = {
            progKey: null,
            mode: 'add',
            replaceIdx: null,
            tab: 'catalog',
            equip: 'all',
            muscle: 'chest',
            targetMuscle: 'chest',
            search: '',
            addedCount: 0
        };

        const LIB_PROG_PICKER_EQUIPS = [
            { key: 'all', label: 'Tümü' },
            { key: 'dumbbell', label: 'Dambıl' },
            { key: 'bench', label: 'Sehpa' },
            { key: 'kettlebell', label: 'Kettlebell' },
            { key: 'barbell', label: 'Bar' },
            { key: 'plate', label: 'Plaka' },
            { key: 'pullup_bar', label: 'Barfiks Barı' },
            { key: 'dips_bar', label: 'Dips Barı' },
            { key: 'machine', label: 'Makine' },
            { key: 'mini_band', label: 'Kısa Bant' },
            { key: 'resistance_band', label: 'Uzun Bant' },
            { key: 'bodyweight', label: 'Vücut' }
        ];

        const LIB_PROG_PICKER_MUSCLES = [
            { key: 'chest', label: 'Göğüs' },
            { key: 'back', label: 'Sırt' },
            { key: 'shoulders', label: 'Omuz' },
            { key: 'legs', label: 'Bacak' },
            { key: 'arms', label: 'Kol' },
            { key: 'core', label: 'Karın' },
            { key: 'cardio', label: 'Kardiyo' }
        ];

        function syncLibraryProgramDraftsForActiveUser() {
            const uid = typeof getActiveUserId === 'function' ? getActiveUserId() : null;
            if (lastLibraryProgramDraftUid !== uid) {
                expandedLibraryProgramIds.clear();
                libraryProgramDrafts.clear();
                lastLibraryProgramDraftUid = uid;
            }
            return uid;
        }

        function getOfficialLibraryRoutineById(routineId) {
            const resolvedId = (typeof normalizeLegacyBuiltinProgramId === 'function' ? normalizeLegacyBuiltinProgramId(routineId) : null)
                || (typeof routineId === 'string' ? routineId.trim().replace(/^(?!celik_kodu_day)[a-z]+_[a-z]+_day([123])$/, 'celik_kodu_day$1') : routineId);
            return OFFICIAL_LIBRARY_ROUTINES.find(r => r.id === resolvedId) || null;
        }

        function normalizeSavedProgramExerciseItem(rawItem, fallbackScheme) {
            if (!rawItem || typeof rawItem !== 'object') return null;
            const rawId = String(rawItem.id || rawItem.exId || '').trim();
            const resolvedId = typeof resolveActiveOrReplacementExerciseId === 'function'
                ? resolveActiveOrReplacementExerciseId(rawId)
                : rawId;
            let dbEx = resolvedId ? EXERCISES_DB.find(e => e.id === resolvedId) : null;
            if (!dbEx && rawId && rawId !== resolvedId) {
                dbEx = EXERCISES_DB.find(e => e.id === rawId) || null;
            }
            if (!dbEx && rawItem.name && typeof findBestExerciseMatch === 'function') {
                dbEx = findBestExerciseMatch(rawItem.name);
            }
            const base = dbEx || rawItem;
            const fbSets = (fallbackScheme && Number(fallbackScheme.sets)) || 3;
            const fbReps = (fallbackScheme && fallbackScheme.reps) || '8-12';
            const rawSets = rawItem.targetSets !== undefined ? rawItem.targetSets : (rawItem.sets !== undefined ? rawItem.sets : fbSets);
            const rawReps = rawItem.targetReps !== undefined ? rawItem.targetReps : (rawItem.reps !== undefined ? rawItem.reps : fbReps);
            const specInput = Object.assign({}, base, { targetSets: rawSets, targetReps: rawReps });
            const norm = typeof normalizeExerciseTargetSpec === 'function'
                ? normalizeExerciseTargetSpec(specInput, fbSets, fbReps)
                : {
                    sets: Math.max(1, Number(rawSets) || fbSets),
                    reps: String(rawReps || fbReps).trim(),
                    metricMode: 'reps',
                    isCardioMinutes: false,
                    isTimeBased: false,
                    isBodyweight: false
                };

            const item = Object.assign({}, base, {
                id: String((dbEx && dbEx.id) || rawId || base.id || base.name || 'ex_' + Date.now()),
                name: String((dbEx && dbEx.name) || rawItem.name || 'Hareket'),
                targetSets: norm.sets,
                targetReps: norm.reps,
                sets: norm.metricMode === 'cardio_min' ? 1 : norm.sets,
                metricMode: norm.metricMode,
                isCardioMinutes: Boolean(norm.isCardioMinutes),
                isTimeBased: Boolean(norm.isTimeBased),
                isBodyweight: Boolean(norm.isBodyweight)
            });
            if (rawItem.blockType) item.blockType = rawItem.blockType;
            if (rawItem.blockLabel) item.blockLabel = rawItem.blockLabel;
            if (rawItem.blockHeader) item.blockHeader = rawItem.blockHeader;
            if (rawItem.customRest !== undefined && rawItem.customRest !== null) item.customRest = rawItem.customRest;
            delete item.logs;
            return item;
        }

        function computeLibraryProgramSignature(exercises) {
            if (!Array.isArray(exercises)) return '';
            return exercises.map(e => {
                if (!e) return '';
                const id = String(e.id || e.exId || e.name || '');
                const sets = Number(e.targetSets || e.sets || 3);
                const reps = String(e.targetReps || e.reps || '').replace(/\s+/g, '');
                return `${id}|${sets}|${reps}`;
            }).join(';;');
        }

        function computeLibraryProgramOrderIds(exercises) {
            if (!Array.isArray(exercises)) return '';
            return exercises.map(e => String((e && (e.id || e.exId)) || '')).join(',');
        }

        function isLibraryProgramDraftTitleChanged(draft) {
            if (!draft || draft.sourceType !== 'saved') return false;
            const cur = String(draft.title !== undefined ? draft.title : (draft.baseTitle || '')).trim();
            const base = String(draft.baseTitle || '').trim();
            return cur !== base;
        }

        function isLibraryProgramDraftDirty(draft) {
            if (!draft) return false;
            return computeLibraryProgramSignature(draft.exercises) !== draft.originalSignature
                || isLibraryProgramDraftTitleChanged(draft);
        }

        function estimateSavedProgramDurationStats(exercises, style, scheme) {
            const list = Array.isArray(exercises) ? exercises.filter(Boolean) : [];
            if (list.length === 0) {
                return { totalMinutes: 0, totalSec: 0, totalSets: 0 };
            }
            if (typeof estimateWorkoutMainDurationSec === 'function') {
                const res = estimateWorkoutMainDurationSec(list, style || 'superset', scheme || null);
                if (res && Number.isFinite(res.totalMinutes) && res.totalMinutes > 0) {
                    return {
                        totalMinutes: Math.round(res.totalMinutes),
                        totalSec: Math.round(res.totalSec || 0),
                        totalSets: Math.round(res.totalSets || 0)
                    };
                }
            }
            const fallbackMin = Math.max(5, Math.round(list.length * 7));
            return {
                totalMinutes: fallbackMin,
                totalSec: fallbackMin * 60,
                totalSets: list.reduce((acc, e) => acc + Math.max(1, Number(e.targetSets || e.sets || 3)), 0)
            };
        }

        function createDraftFromSavedProgram(prog, uid) {
            const scheme = prog.scheme ? JSON.parse(JSON.stringify(prog.scheme)) : { sets: 3, reps: '8-12', rest: 60 };
            const rawExs = Array.isArray(prog.exercises) ? prog.exercises : [];
            const normalized = rawExs.map(item => normalizeSavedProgramExerciseItem(item, scheme)).filter(Boolean);
            const cleanTitle = String(prog.title || 'Kayıtlı Program').trim() || 'Kayıtlı Program';
            return {
                ownerUid: uid,
                sourceType: 'saved',
                id: String(prog.id || ''),
                baseTitle: cleanTitle,
                title: cleanTitle,
                exercises: normalized,
                originalSignature: computeLibraryProgramSignature(normalized),
                originalOrderIds: computeLibraryProgramOrderIds(normalized),
                style: prog.style || 'classic',
                scheme: scheme,
                split: prog.split || 'custom',
                splitName: prog.splitName || cleanTitle,
                goal: prog.goal || 'hypertrophy',
                warmups: Array.isArray(prog.warmups) ? JSON.parse(JSON.stringify(prog.warmups)) : null,
                finisher: prog.finisher ? JSON.parse(JSON.stringify(prog.finisher)) : null,
                saveAsOpen: false,
                saveAsTitle: ''
            };
        }

        function createDraftFromOfficialRoutine(tpl, uid) {
            const scheme = tpl.scheme ? JSON.parse(JSON.stringify(tpl.scheme)) : { sets: 4, reps: '8-10', rest: 45 };
            const rawExs = (Array.isArray(tpl.exerciseIds) ? tpl.exerciseIds : [])
                .map(id => EXERCISES_DB.find(e => e.id === id))
                .filter(Boolean);
            const normalizedRaw = rawExs.map(ex => normalizeSavedProgramExerciseItem({
                id: ex.id,
                targetSets: scheme.sets || 4,
                targetReps: scheme.reps || '8-10'
            }, scheme)).filter(Boolean);
            const normalized = (typeof assignAcademicBlockStructure === 'function')
                ? assignAcademicBlockStructure(normalizedRaw, tpl.style || 'superset', scheme)
                : normalizedRaw;
            return {
                ownerUid: uid,
                sourceType: 'official',
                id: tpl.id,
                baseTitle: tpl.title,
                title: tpl.title,
                exercises: normalized,
                originalSignature: computeLibraryProgramSignature(normalized),
                originalOrderIds: computeLibraryProgramOrderIds(normalized),
                style: tpl.style || 'superset',
                scheme: scheme,
                split: tpl.split || 'full_body',
                splitName: 'Çelik Kodu Klasik',
                goal: 'hypertrophy',
                warmups: [
                    { name: "Eklemsel CARs (Omuz & Kalça Dairesi)", dur: "90 sn", cue: "Tüm eklemleri kontrollü ve geniş dairelerle ısıt." },
                    { name: "World's Greatest Stretch", dur: "60 sn", cue: "Derin lunge ile omurga rotasyonu." }
                ],
                finisher: null,
                saveAsOpen: false,
                saveAsTitle: ''
            };
        }

        function getOrEnsureLibraryProgramDraft(progKey, sourceType = 'saved') {
            const uid = syncLibraryProgramDraftsForActiveUser();
            const existing = libraryProgramDrafts.get(progKey);
            if (existing && existing.ownerUid === uid) return existing;

            if (sourceType === 'official') {
                const tpl = getOfficialLibraryRoutineById(progKey);
                if (!tpl) return null;
                const d = createDraftFromOfficialRoutine(tpl, uid);
                libraryProgramDrafts.set(progKey, d);
                return d;
            }
            const saved = typeof getUserCustomPrograms === 'function' ? getUserCustomPrograms(uid) : [];
            const prog = saved.find(p => p && p.id === progKey);
            if (!prog) return null;
            const d = createDraftFromSavedProgram(prog, uid);
            libraryProgramDrafts.set(progKey, d);
            return d;
        }

        function suggestUniqueProgramTitle(baseTitle) {
            const cleanBase = String(baseTitle || 'Yeni Program').trim().replace(/\s*\(\d+\)\s*$/, '').trim() || 'Yeni Program';
            const uid = typeof getActiveUserId === 'function' ? getActiveUserId() : null;
            const saved = typeof getUserCustomPrograms === 'function' ? getUserCustomPrograms(uid) : [];
            const existingSet = new Set(saved.map(p => String((p && p.title) || '').trim().toLowerCase()));
            for (let n = 2; n <= 99; n++) {
                const candidate = `${cleanBase} (${n})`.slice(0, 160);
                if (!existingSet.has(candidate.toLowerCase())) return candidate;
            }
            return `${cleanBase} Yeni`.slice(0, 160);
        }

        function buildPersistedProgramFromDraft(baseProg, draft, newId, newTitle) {
            const rawFinalExercises = draft.exercises
                .map(item => normalizeSavedProgramExerciseItem(item, draft.scheme))
                .filter(Boolean);
            const finalStyle = draft.style || (baseProg && baseProg.style) || 'straight';
            const finalScheme = draft.scheme ? JSON.parse(JSON.stringify(draft.scheme)) : ((baseProg && baseProg.scheme) || { sets: 3, reps: '8-12', rest: 60 });
            const finalExercises = (typeof assignAcademicBlockStructure === 'function' && rawFinalExercises.length >= 2)
                ? assignAcademicBlockStructure(rawFinalExercises, finalStyle, finalScheme)
                : rawFinalExercises;
            const stats = estimateSavedProgramDurationStats(finalExercises, draft.style, draft.scheme);
            let safeFinisher = draft.finisher ? JSON.parse(JSON.stringify(draft.finisher)) : null;
            if (!safeFinisher) {
                const usedIds = finalExercises.map(e => e.id);
                const usedFamilies = new Set(finalExercises.map(e => (typeof getExerciseMovementFamily === 'function' ? getExerciseMovementFamily(e) : '')).filter(Boolean));
                safeFinisher = (typeof resolveSafeWorkoutFinisher === 'function')
                    ? resolveSafeWorkoutFinisher(usedIds, usedFamilies)
                    : { name: "Balistik Bitiş", desc: "Maksimum tempolu bitiş seansı." };
            }
            const cleanBase = (baseProg && typeof baseProg === 'object') ? JSON.parse(JSON.stringify(baseProg)) : {};
            const cleanTitle = String(newTitle || 'Kayıtlı Program').trim().slice(0, 160);
            const prevTitle = cleanBase && cleanBase.title ? String(cleanBase.title).trim() : '';
            const nextSplitName = (!cleanBase.splitName || String(cleanBase.splitName).trim() === prevTitle)
                ? cleanTitle
                : cleanBase.splitName;
            return Object.assign({}, cleanBase, {
                id: String(newId),
                title: cleanTitle,
                split: draft.split || cleanBase.split || 'custom',
                splitName: nextSplitName,
                style: draft.style || cleanBase.style || 'classic',
                goal: draft.goal || cleanBase.goal || 'hypertrophy',
                scheme: draft.scheme ? JSON.parse(JSON.stringify(draft.scheme)) : (cleanBase.scheme || { sets: 3, reps: '8-12', rest: 60 }),
                warmups: draft.warmups ? JSON.parse(JSON.stringify(draft.warmups)) : (cleanBase.warmups || [
                    { name: "Eklemsel CARs (Omuz & Kalça Dairesi)", dur: "90 sn", cue: "Tüm eklemleri kontrollü ısıt." }
                ]),
                exercises: finalExercises,
                finisher: safeFinisher,
                duration: stats.totalMinutes,
                estimatedDurationMin: stats.totalMinutes,
                estimatedDurationSec: stats.totalSec,
                estimatedTotalSets: stats.totalSets,
                updatedAt: Date.now(),
                isCustom: true
            });
        }

        function syncScheduleEntriesForUpdatedProgram(updatedProg, uid) {
            if (!updatedProg || !updatedProg.id) return;
            const desc = `${updatedProg.exercises.length} Hareket • ${updatedProg.duration} Dk`;
            const applyToSchedule = (getFn, saveFn) => {
                if (typeof getFn !== 'function' || typeof saveFn !== 'function') return;
                const sched = getFn(uid);
                if (!sched || typeof sched !== 'object') return;
                let changed = false;
                for (let d = 0; d < 7; d++) {
                    const day = sched[d];
                    if (day && (day.id === updatedProg.id || (day.customWorkout && day.customWorkout.id === updatedProg.id))) {
                        const preservedWorkout = Object.assign({}, JSON.parse(JSON.stringify(updatedProg)), day.date ? { date: day.date } : {});
                        sched[d] = Object.assign({}, day, {
                            title: updatedProg.title,
                            desc: desc,
                            customWorkout: preservedWorkout,
                            updatedAt: updatedProg.updatedAt
                        });
                        changed = true;
                    }
                }
                if (changed) saveFn(sched, uid);
            };
            try { applyToSchedule(typeof getWeeklySchedule === 'function' ? getWeeklySchedule : null, typeof saveWeeklySchedule === 'function' ? saveWeeklySchedule : null); } catch (e) {}
            try { applyToSchedule(typeof getNextWeeklySchedule === 'function' ? getNextWeeklySchedule : null, typeof saveNextWeeklySchedule === 'function' ? saveNextWeeklySchedule : null); } catch (e) {}
            try {
                if (typeof getDateScheduleOverrides === 'function' && typeof saveDateScheduleOverride === 'function') {
                    const overrides = getDateScheduleOverrides(uid) || {};
                    for (const [dateStr, day] of Object.entries(overrides)) {
                        if (day && !day.rest && (day.id === updatedProg.id || (day.customWorkout && day.customWorkout.id === updatedProg.id))) {
                            const preservedDate = day.date || dateStr;
                            const preservedWorkout = Object.assign({}, JSON.parse(JSON.stringify(updatedProg)), preservedDate ? { date: preservedDate } : {});
                            saveDateScheduleOverride(dateStr, Object.assign({}, day, {
                                title: updatedProg.title,
                                desc: desc,
                                customWorkout: preservedWorkout,
                                updatedAt: updatedProg.updatedAt
                            }), uid);
                        }
                    }
                }
            } catch (e) {}
        }

        function findLibProgramCardElement(progKey) {
            const cards = document.querySelectorAll ? document.querySelectorAll('#libPanePrograms .lib-prog-card') : [];
            for (let i = 0; i < cards.length; i++) {
                if (cards[i].getAttribute && cards[i].getAttribute('data-lib-prog-card') === String(progKey)) {
                    return cards[i];
                }
            }
            return null;
        }

        function buildLibraryProgramDrawerHTML(progKey, draft, esc) {
            const encodedKey = encodeURIComponent(String(progKey));
            const exercises = Array.isArray(draft.exercises) ? draft.exercises : [];
            const isDirty = isLibraryProgramDraftDirty(draft);
            const upSvg = `<svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 10l4-4 4 4"/></svg>`;
            const downSvg = `<svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 6l4 4 4-4"/></svg>`;

            let rowsHtml = '';
            if (exercises.length === 0) {
                rowsHtml = `<div class="lib-prog-empty-note">Programda hareket kalmadı. En az 1 hareket ekleyin.</div>`;
            } else {
                rowsHtml = exercises.map((item, idx) => {
                    const exId = String(item.id || item.exId || '');
                    const encodedExId = encodeURIComponent(exId);
                    const media = (typeof getExerciseVisualMedia === 'function')
                        ? getExerciseVisualMedia(exId, item.category)
                        : { still: '' };
                    const thumb = (media && media.still) || '';
                    const mode = item.metricMode || (typeof getExerciseMetricMode === 'function' ? getExerciseMetricMode(item) : 'reps');
                    const curSets = Math.max(1, Number(item.targetSets || item.sets || 3));
                    const curRepsRaw = String(item.targetReps || item.reps || (mode === 'cardio_min' ? '20 dk' : (mode === 'time_sec' ? '30 sn' : '8-12'))).trim();

                    let setsHtml = '';
                    let repsOpts = [];
                    if (mode === 'cardio_min') {
                        setsHtml = `<span class="lib-prog-fixed-set">1 Set</span>`;
                        const baseCardio = ['10 dk', '15 dk', '20 dk', '30 dk', '45 dk', '60 dk'];
                        repsOpts = baseCardio.includes(curRepsRaw) ? baseCardio : [curRepsRaw, ...baseCardio];
                    } else {
                        const setChoices = [1, 2, 3, 4, 5, 6];
                        if (!setChoices.includes(curSets)) setChoices.push(curSets);
                        setChoices.sort((a, b) => a - b);
                        setsHtml = `<select class="lib-prog-select lib-prog-select-sets" aria-label="Set sayısı" onchange="updateLibraryProgramExerciseSets(decodeURIComponent('${encodedKey}'), ${idx}, this.value)">${setChoices.map(n => `<option value="${n}" ${curSets === n ? 'selected' : ''}>${n} Set</option>`).join('')}</select>`;
                        if (mode === 'time_sec') {
                            const baseSec = ['20 sn', '30 sn', '45 sn', '60 sn', '90 sn'];
                            repsOpts = baseSec.includes(curRepsRaw) ? baseSec : [curRepsRaw, ...baseSec];
                        } else {
                            const compactVal = curRepsRaw.replace(/\s+/g, '');
                            const baseReps = ['5-6', '6-8', '8-10', '8-12', '10-12', '12-15', '15-20', 'Maks'];
                            repsOpts = baseReps.includes(compactVal) ? baseReps : [compactVal, ...baseReps];
                        }
                    }

                    const selectedVal = mode === 'reps' ? curRepsRaw.replace(/\s+/g, '') : curRepsRaw;
                    const repsHtml = `<select class="lib-prog-select lib-prog-select-reps" aria-label="Tekrar veya süre" onchange="updateLibraryProgramExerciseReps(decodeURIComponent('${encodedKey}'), ${idx}, this.value)">${repsOpts.map(opt => {
                        const lbl = (mode === 'reps' && opt !== 'Maks') ? `${opt} T.` : opt;
                        return `<option value="${esc(opt)}" ${selectedVal === opt ? 'selected' : ''}>${esc(lbl)}</option>`;
                    }).join('')}</select>`;

                    return `
                        <div class="lib-prog-ex-row">
                            <div class="lib-prog-ex-top">
                                ${thumb ? `<button type="button" class="lib-prog-ex-thumb" aria-label="${esc(item.name || 'Hareket')}" onclick="event.stopPropagation(); openExerciseDetailModal(decodeURIComponent('${encodedExId}'))">
                                    <img src="${esc(thumb)}" alt="${esc(item.name || 'Hareket')}" onerror="this.style.display='none';">
                                </button>` : ''}
                                <button type="button" class="lib-prog-ex-name" onclick="event.stopPropagation(); openExerciseDetailModal(decodeURIComponent('${encodedExId}'))">${esc(item.name || 'Hareket')}</button>
                                <div class="lib-prog-ex-btns">
                                    <button type="button" class="lib-prog-ex-icon-btn" aria-label="Yukarı taşı" ${idx === 0 ? 'disabled' : ''} onclick="event.stopPropagation(); moveLibraryProgramExercise(decodeURIComponent('${encodedKey}'), ${idx}, -1)">${upSvg}</button>
                                    <button type="button" class="lib-prog-ex-icon-btn" aria-label="Aşağı taşı" ${idx === exercises.length - 1 ? 'disabled' : ''} onclick="event.stopPropagation(); moveLibraryProgramExercise(decodeURIComponent('${encodedKey}'), ${idx}, 1)">${downSvg}</button>
                                    <button type="button" class="lib-prog-ex-icon-btn lib-prog-ex-remove-btn" aria-label="Çıkar" onclick="event.stopPropagation(); removeLibraryProgramExercise(decodeURIComponent('${encodedKey}'), ${idx})">✕</button>
                                </div>
                            </div>
                            <div class="lib-prog-ex-controls" style="${thumb ? '' : 'padding-left:0;'}">
                                ${setsHtml}
                                ${repsHtml}
                                <button type="button" class="lib-prog-swap-btn" onclick="event.stopPropagation(); openLibProgramPickerModal(decodeURIComponent('${encodedKey}'), 'replace', ${idx})">Değiştir</button>
                            </div>
                        </div>
                    `;
                }).join('');
            }

            const safeKeySuffix = String(progKey).replace(/[^a-zA-Z0-9_-]/g, '_');
            const safeInputId = 'libProgSaveAsInput_' + safeKeySuffix;
            const safeTitleInputId = 'libProgTitleInput_' + safeKeySuffix;
            const titleEditHtml = draft.sourceType === 'saved'
                ? `
                    <div class="lib-prog-title-edit-row">
                        <label class="lib-prog-title-edit-label" for="${esc(safeTitleInputId)}">Program Adı</label>
                        <input type="text" id="${esc(safeTitleInputId)}" class="lib-prog-title-edit-input" autocomplete="off" maxlength="160" placeholder="Program adını yazın" value="${esc(draft.title !== undefined ? draft.title : draft.baseTitle)}" oninput="updateLibraryProgramDraftTitle(decodeURIComponent('${encodedKey}'), this.value)" onkeydown="if(event.key==='Enter'){event.preventDefault();this.blur();}">
                    </div>
                `
                : '';

            return `
                <div class="lib-prog-drawer">
                    ${titleEditHtml}
                    ${rowsHtml}
                    <button type="button" class="lib-prog-add-btn" onclick="openLibProgramPickerModal(decodeURIComponent('${encodedKey}'), 'add', null)">+ Hareket Ekle</button>
                    <div class="lib-prog-save-bar-host" data-lib-save-host="${esc(progKey)}">${isDirty ? buildLibraryProgramSaveBarInnerHTML(progKey, draft, esc) : ''}</div>
                </div>
            `;
        }

        function buildLibraryProgramSaveBarInnerHTML(progKey, draft, esc) {
            const encodedKey = encodeURIComponent(String(progKey));
            const exercises = Array.isArray(draft.exercises) ? draft.exercises : [];
            const emptyEx = exercises.length === 0;
            const cleanDraftTitle = String(draft.title !== undefined ? draft.title : (draft.baseTitle || '')).trim();
            const emptyTitle = draft.sourceType === 'saved' && cleanDraftTitle.length === 0;
            const disableOverwrite = emptyEx || emptyTitle;
            const statusText = emptyEx
                ? 'Kaydetmek için en az 1 hareket ekleyin'
                : (emptyTitle ? 'Kaydetmek için program adı girin' : 'Değişiklikler kaydedilmedi');
            const statusCls = (emptyEx || emptyTitle) ? 'lib-prog-save-status is-error' : 'lib-prog-save-status';
            const safeInputId = 'libProgSaveAsInput_' + String(progKey).replace(/[^a-zA-Z0-9_-]/g, '_');

            const actionBtns = draft.saveAsOpen
                ? `
                    <div class="lib-prog-saveas-box">
                        <label class="lib-prog-saveas-label" for="${esc(safeInputId)}">Yeni program adı</label>
                        <input type="text" id="${esc(safeInputId)}" class="lib-prog-saveas-input" autocomplete="off" maxlength="160" placeholder="Yeni program adı" value="${esc(draft.saveAsTitle || '')}" oninput="updateSavedProgramSaveAsTitle(decodeURIComponent('${encodedKey}'), this.value)" onkeydown="if(event.key==='Enter'){event.preventDefault();confirmSaveAsNewLibraryProgram(decodeURIComponent('${encodedKey}'));}">
                        <div class="lib-prog-save-actions">
                            <button type="button" class="lib-prog-btn-primary" ${emptyEx ? 'disabled' : ''} onclick="confirmSaveAsNewLibraryProgram(decodeURIComponent('${encodedKey}'))">Yeni Kayıt Oluştur</button>
                            <button type="button" class="lib-prog-btn-ghost" onclick="closeSavedProgramSaveAsInline(decodeURIComponent('${encodedKey}'))">İptal</button>
                        </div>
                    </div>
                `
                : `
                    <div class="lib-prog-save-actions">
                        ${draft.sourceType === 'saved' ? `<button type="button" class="lib-prog-btn-primary" ${disableOverwrite ? 'disabled' : ''} onclick="overwriteSavedProgramDraft(decodeURIComponent('${encodedKey}'))">Üstüne Yaz</button>` : ''}
                        <button type="button" class="${draft.sourceType === 'saved' ? 'lib-prog-btn-secondary' : 'lib-prog-btn-primary'}" ${emptyEx ? 'disabled' : ''} onclick="openSavedProgramSaveAsInline(decodeURIComponent('${encodedKey}'))">Farklı Kaydet</button>
                        <button type="button" class="lib-prog-btn-ghost" onclick="discardLibraryProgramDraft(decodeURIComponent('${encodedKey}'))">Vazgeç</button>
                    </div>
                `;

            return `
                <div class="lib-prog-save-bar">
                    <div class="${statusCls}">${esc(statusText)}</div>
                    ${actionBtns}
                </div>
            `;
        }

        function renderSavedProgramsPane(options = {}) {
            if (typeof updateLibrarySubTabButtons === 'function') updateLibrarySubTabButtons();
            const uid = syncLibraryProgramDraftsForActiveUser();
            const savedListEl = document.getElementById('savedProgramsList');
            const officialListEl = document.getElementById('officialProgramsList');
            const esc = typeof escapeHTML === 'function' ? escapeHTML : (s => String(s || '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])));
            const chevronSvg = `<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 6l4 4 4-4"/></svg>`;

            const savedScrollY = (typeof window !== 'undefined' && Number.isFinite(window.scrollY)) ? window.scrollY : 0;
            const anchorKey = options && options.anchorProgKey ? String(options.anchorProgKey) : null;
            let prevAnchorTop = null;
            if (anchorKey) {
                const prevEl = findLibProgramCardElement(anchorKey);
                if (prevEl && typeof prevEl.getBoundingClientRect === 'function') {
                    prevAnchorTop = prevEl.getBoundingClientRect().top;
                }
            }

            const pencilSvg = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>`;

            if (savedListEl) {
                const saved = typeof getUserCustomPrograms === 'function' ? getUserCustomPrograms(uid) : [];
                if (!saved.length) {
                    savedListEl.innerHTML = `<div style="background:#121024; border:1px dashed rgba(167, 139, 250, 0.25); border-radius:10px; padding:14px; text-align:center; color:#CBD5E1; font-size:13px; font-weight:600;">Henüz kayıtlı program yok.</div>`;
                } else {
                    savedListEl.innerHTML = saved.map(prog => {
                        const progId = String(prog.id || '');
                        const titleText = esc(prog.title || 'Kayıtlı Program');
                        const encodedId = encodeURIComponent(progId);
                        const isOpen = expandedLibraryProgramIds.has(progId);
                        let draft = libraryProgramDrafts.get(progId);
                        if (draft && draft.ownerUid === uid && !isLibraryProgramDraftDirty(draft)) {
                            draft = createDraftFromSavedProgram(prog, uid);
                            libraryProgramDrafts.set(progId, draft);
                        } else if (isOpen && !draft) {
                            draft = createDraftFromSavedProgram(prog, uid);
                            libraryProgramDrafts.set(progId, draft);
                        }
                        const isDirty = Boolean(draft && isLibraryProgramDraftDirty(draft));
                        const exCount = draft ? draft.exercises.length : (Array.isArray(prog.exercises) ? prog.exercises.length : 0);
                        const dur = draft
                            ? estimateSavedProgramDurationStats(draft.exercises, draft.style, draft.scheme).totalMinutes
                            : (Number(prog.duration) > 0 ? Math.round(Number(prog.duration)) : 0);
                        const metaText = dur > 0 ? `${exCount} Hareket • ${dur} Dk` : `${exCount} Hareket`;
                        const drawerHtml = (isOpen && draft) ? buildLibraryProgramDrawerHTML(progId, draft, esc) : '';

                        return `
                            <div class="lib-prog-card" data-lib-prog-card="${esc(progId)}">
                                <div class="lib-prog-head" onclick="toggleLibraryProgramDrawer(decodeURIComponent('${encodedId}'), 'saved')">
                                    <div class="lib-prog-head-main">
                                        <div class="lib-prog-title-row">
                                            <div class="lib-prog-title">${titleText}</div>
                                            <button type="button" class="lib-prog-rename-btn" title="İsim Değiştir" aria-label="Program Adını Değiştir" onclick="event.stopPropagation(); openLibraryProgramRenameFocus(decodeURIComponent('${encodedId}'))">${pencilSvg}</button>
                                        </div>
                                        <div class="lib-prog-meta">${esc(metaText)}${isDirty ? ` <span class="lib-prog-dirty-dot">• Kaydedilmedi</span>` : ''}</div>
                                    </div>
                                    <button type="button" class="lib-prog-toggle-btn${isOpen ? ' is-open' : ''}" aria-expanded="${isOpen ? 'true' : 'false'}" onclick="event.stopPropagation(); toggleLibraryProgramDrawer(decodeURIComponent('${encodedId}'), 'saved')">
                                        <span>${isOpen ? 'Gizle' : 'İçerik'}</span>${chevronSvg}
                                    </button>
                                </div>
                                <div class="lib-prog-actions">
                                    <button type="button" onclick="loadSavedProgram(decodeURIComponent('${encodedId}'))" style="flex:1; min-width:76px; padding:8px 10px; font-size:12px; font-weight:800; border-radius:8px; border:1px solid rgba(167, 139, 250, 0.35); background:linear-gradient(135deg, #7C3AED 0%, #5B21B6 100%); background-color:#6D28D9; color:#FFFFFF; cursor:pointer; white-space:nowrap;">Başlat</button>
                                    <button type="button" onclick="assignSavedProgramToCalendar(decodeURIComponent('${encodedId}'))" style="flex:1; min-width:76px; padding:8px 10px; font-size:12px; font-weight:800; border-radius:8px; border:1px solid rgba(167, 139, 250, 0.35); background:#2C2550; color:#F8FAFC; cursor:pointer; white-space:nowrap;">Güne Ata</button>
                                    <button type="button" onclick="deleteSavedProgram(decodeURIComponent('${encodedId}'))" style="padding:8px 12px; font-size:12px; font-weight:800; border-radius:8px; border:1px solid rgba(248, 113, 113, 0.4); background:#3B1219; color:#FCA5A5; cursor:pointer; white-space:nowrap;">Sil</button>
                                </div>
                                ${drawerHtml}
                            </div>
                        `;
                    }).join('');
                }
            }

            if (officialListEl) {
                officialListEl.innerHTML = OFFICIAL_LIBRARY_ROUTINES.map(tpl => {
                    const encodedId = encodeURIComponent(tpl.id);
                    const isOpen = expandedLibraryProgramIds.has(tpl.id);
                    let draft = libraryProgramDrafts.get(tpl.id);
                    if (isOpen && (!draft || draft.ownerUid !== uid)) {
                        draft = createDraftFromOfficialRoutine(tpl, uid);
                        libraryProgramDrafts.set(tpl.id, draft);
                    }
                    const isDirty = Boolean(draft && isLibraryProgramDraftDirty(draft));
                    const metaText = draft
                        ? `${draft.exercises.length} Hareket • ${estimateSavedProgramDurationStats(draft.exercises, draft.style, draft.scheme).totalMinutes} Dk`
                        : tpl.meta;
                    const drawerHtml = (isOpen && draft) ? buildLibraryProgramDrawerHTML(tpl.id, draft, esc) : '';

                    return `
                        <div class="lib-prog-card" data-lib-prog-card="${esc(tpl.id)}">
                            <div class="lib-prog-head" onclick="toggleLibraryProgramDrawer(decodeURIComponent('${encodedId}'), 'official')">
                                <div class="lib-prog-head-main">
                                    <div class="lib-prog-title">${esc(tpl.cardTitle)}</div>
                                    <div class="lib-prog-meta">${esc(metaText)}${isDirty ? ` <span class="lib-prog-dirty-dot">• Kaydedilmedi</span>` : ''}</div>
                                </div>
                                <button type="button" class="lib-prog-toggle-btn${isOpen ? ' is-open' : ''}" aria-expanded="${isOpen ? 'true' : 'false'}" onclick="event.stopPropagation(); toggleLibraryProgramDrawer(decodeURIComponent('${encodedId}'), 'official')">
                                    <span>${isOpen ? 'Gizle' : 'İçerik'}</span>${chevronSvg}
                                </button>
                            </div>
                            <div class="lib-prog-actions">
                                <button type="button" onclick="loadOfficialRoutine(decodeURIComponent('${encodedId}'))" style="flex:1; min-width:76px; padding:8px 10px; font-size:12px; font-weight:800; border-radius:8px; border:1px solid rgba(167, 139, 250, 0.35); background:linear-gradient(135deg, #7C3AED 0%, #5B21B6 100%); background-color:#6D28D9; color:#FFFFFF; cursor:pointer; white-space:nowrap;">Başlat</button>
                                <button type="button" onclick="assignOfficialRoutineToCalendar(decodeURIComponent('${encodedId}'))" style="flex:1; min-width:76px; padding:8px 10px; font-size:12px; font-weight:800; border-radius:8px; border:1px solid rgba(167, 139, 250, 0.35); background:#2C2550; color:#F8FAFC; cursor:pointer; white-space:nowrap;">Güne Ata</button>
                            </div>
                            ${drawerHtml}
                        </div>
                    `;
                }).join('');
            }

            if (anchorKey && prevAnchorTop !== null && typeof window !== 'undefined') {
                const newEl = findLibProgramCardElement(anchorKey);
                if (newEl && typeof newEl.getBoundingClientRect === 'function' && typeof window.scrollBy === 'function') {
                    const diff = newEl.getBoundingClientRect().top - prevAnchorTop;
                    if (Math.abs(diff) > 1) {
                        window.scrollBy({ top: diff, left: 0, behavior: 'instant' });
                    }
                }
            } else if (typeof window !== 'undefined' && typeof window.scrollTo === 'function' && Number.isFinite(window.scrollY) && Math.abs(window.scrollY - savedScrollY) > 1) {
                window.scrollTo({ top: savedScrollY, left: 0, behavior: 'instant' });
            }
        }
        const renderLibraryPrograms = renderSavedProgramsPane;
        window.renderLibraryPrograms = renderSavedProgramsPane;

        function toggleLibraryProgramDrawer(progKey, sourceType = 'saved') {
            syncLibraryProgramDraftsForActiveUser();
            const key = String(progKey || '');
            if (!key) return;
            if (expandedLibraryProgramIds.has(key)) {
                expandedLibraryProgramIds.delete(key);
            } else {
                const draft = getOrEnsureLibraryProgramDraft(key, sourceType);
                if (!draft) return;
                expandedLibraryProgramIds.add(key);
            }
            renderSavedProgramsPane({ anchorProgKey: key });
        }

        function updateLibraryProgramExerciseSets(progKey, idx, val) {
            const draft = getOrEnsureLibraryProgramDraft(progKey);
            if (!draft || !draft.exercises[idx]) return;
            const item = draft.exercises[idx];
            const mode = item.metricMode || (typeof getExerciseMetricMode === 'function' ? getExerciseMetricMode(item) : 'reps');
            if (mode === 'cardio_min') {
                item.targetSets = 1;
                item.sets = 1;
            } else {
                const num = Math.max(1, Math.min(12, parseInt(val, 10) || 3));
                item.targetSets = num;
                item.sets = num;
            }
            renderSavedProgramsPane({ anchorProgKey: progKey });
        }

        function updateLibraryProgramExerciseReps(progKey, idx, val) {
            const draft = getOrEnsureLibraryProgramDraft(progKey);
            if (!draft || !draft.exercises[idx]) return;
            const item = draft.exercises[idx];
            const cleaned = String(val || '').trim();
            if (!cleaned) return;
            const temp = Object.assign({}, item, { targetReps: cleaned });
            const norm = typeof normalizeExerciseTargetSpec === 'function'
                ? normalizeExerciseTargetSpec(temp, item.targetSets || 3, cleaned)
                : { sets: item.targetSets || 3, reps: cleaned, metricMode: item.metricMode || 'reps', isCardioMinutes: Boolean(item.isCardioMinutes), isTimeBased: Boolean(item.isTimeBased) };
            item.targetReps = norm.reps;
            item.targetSets = norm.sets;
            item.sets = norm.metricMode === 'cardio_min' ? 1 : norm.sets;
            item.metricMode = norm.metricMode;
            item.isCardioMinutes = Boolean(norm.isCardioMinutes);
            item.isTimeBased = Boolean(norm.isTimeBased);
            renderSavedProgramsPane({ anchorProgKey: progKey });
        }

        function moveLibraryProgramExercise(progKey, idx, dir) {
            const draft = getOrEnsureLibraryProgramDraft(progKey);
            if (!draft || !Array.isArray(draft.exercises)) return;
            const targetIdx = idx + (dir < 0 ? -1 : 1);
            if (idx < 0 || idx >= draft.exercises.length || targetIdx < 0 || targetIdx >= draft.exercises.length) return;
            const tmp = draft.exercises[idx];
            draft.exercises[idx] = draft.exercises[targetIdx];
            draft.exercises[targetIdx] = tmp;
            renderSavedProgramsPane({ anchorProgKey: progKey });
        }

        function removeLibraryProgramExercise(progKey, idx) {
            const draft = getOrEnsureLibraryProgramDraft(progKey);
            if (!draft || !Array.isArray(draft.exercises) || idx < 0 || idx >= draft.exercises.length) return;
            draft.exercises.splice(idx, 1);
            renderSavedProgramsPane({ anchorProgKey: progKey });
        }

        function updateLibraryProgramDraftTitle(progKey, val) {
            const key = String(progKey || '');
            const draft = getOrEnsureLibraryProgramDraft(key, 'saved');
            if (!draft) return;
            draft.title = String(val !== undefined && val !== null ? val : '');
            const esc = typeof escapeHTML === 'function' ? escapeHTML : (s => String(s || '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])));
            const isDirty = isLibraryProgramDraftDirty(draft);
            const cardEl = findLibProgramCardElement(key);
            if (!cardEl) {
                renderSavedProgramsPane({ anchorProgKey: key });
                return;
            }
            const host = cardEl.querySelector('[data-lib-save-host]');
            if (host) {
                host.innerHTML = isDirty ? buildLibraryProgramSaveBarInnerHTML(key, draft, esc) : '';
            }
            const metaEl = cardEl.querySelector('.lib-prog-meta');
            if (metaEl) {
                const exCount = Array.isArray(draft.exercises) ? draft.exercises.length : 0;
                const dur = estimateSavedProgramDurationStats(draft.exercises, draft.style, draft.scheme).totalMinutes;
                const metaText = dur > 0 ? `${exCount} Hareket • ${dur} Dk` : `${exCount} Hareket`;
                metaEl.innerHTML = `${esc(metaText)}${isDirty ? ` <span class="lib-prog-dirty-dot">• Kaydedilmedi</span>` : ''}`;
            }
        }

        function openLibraryProgramRenameFocus(progKey) {
            syncLibraryProgramDraftsForActiveUser();
            const key = String(progKey || '');
            if (!key) return;
            const draft = getOrEnsureLibraryProgramDraft(key, 'saved');
            if (!draft) return;
            expandedLibraryProgramIds.add(key);
            renderSavedProgramsPane({ anchorProgKey: key });
            const safeTitleInputId = 'libProgTitleInput_' + key.replace(/[^a-zA-Z0-9_-]/g, '_');
            const inp = document.getElementById(safeTitleInputId);
            if (inp && typeof inp.focus === 'function') {
                inp.focus();
                if (typeof inp.select === 'function') inp.select();
            }
        }

        function openSavedProgramSaveAsInline(progKey) {
            const draft = getOrEnsureLibraryProgramDraft(progKey);
            if (!draft) return;
            if (!Array.isArray(draft.exercises) || draft.exercises.length === 0) {
                if (typeof showToast === 'function') showToast('Kaydetmek için en az 1 hareket ekleyin.');
                return;
            }
            draft.saveAsOpen = true;
            const changedTitle = String(draft.title || '').trim();
            if (isLibraryProgramDraftTitleChanged(draft) && changedTitle) {
                draft.saveAsTitle = changedTitle;
            } else if (!draft.saveAsTitle) {
                draft.saveAsTitle = suggestUniqueProgramTitle(draft.baseTitle);
            }
            renderSavedProgramsPane({ anchorProgKey: progKey });
            const safeInputId = 'libProgSaveAsInput_' + String(progKey).replace(/[^a-zA-Z0-9_-]/g, '_');
            const inp = document.getElementById(safeInputId);
            if (inp && typeof inp.focus === 'function') {
                inp.focus();
                if (typeof inp.select === 'function') inp.select();
            }
        }

        function closeSavedProgramSaveAsInline(progKey) {
            const draft = libraryProgramDrafts.get(String(progKey || ''));
            if (!draft) return;
            draft.saveAsOpen = false;
            renderSavedProgramsPane({ anchorProgKey: progKey });
        }

        function updateSavedProgramSaveAsTitle(progKey, val) {
            const draft = libraryProgramDrafts.get(String(progKey || ''));
            if (!draft) return;
            draft.saveAsTitle = String(val || '');
        }

        function discardLibraryProgramDraft(progKey) {
            const key = String(progKey || '');
            libraryProgramDrafts.delete(key);
            renderSavedProgramsPane({ anchorProgKey: key });
        }

        function overwriteSavedProgramDraft(progKey) {
            const uid = syncLibraryProgramDraftsForActiveUser();
            const key = String(progKey || '');
            const draft = libraryProgramDrafts.get(key);
            if (!draft || draft.sourceType !== 'saved') return false;
            if (!Array.isArray(draft.exercises) || draft.exercises.length === 0) {
                if (typeof showToast === 'function') showToast('Kaydetmek için en az 1 hareket ekleyin.');
                return false;
            }
            const saved = typeof getUserCustomPrograms === 'function' ? getUserCustomPrograms(uid) : [];
            const baseProg = saved.find(p => p && p.id === key);
            if (!baseProg) {
                if (typeof showToast === 'function') showToast('Program bulunamadı.');
                return false;
            }
            const cleanTitle = String(draft.title !== undefined ? draft.title : (baseProg.title || '')).trim().slice(0, 160);
            if (!cleanTitle) {
                if (typeof showToast === 'function') showToast('Program adı girin.');
                const safeTitleInputId = 'libProgTitleInput_' + key.replace(/[^a-zA-Z0-9_-]/g, '_');
                const inp = document.getElementById(safeTitleInputId);
                if (inp && typeof inp.focus === 'function') inp.focus();
                return false;
            }
            const updatedProg = buildPersistedProgramFromDraft(baseProg, draft, baseProg.id, cleanTitle);
            if (typeof upsertUserCustomProgram === 'function') {
                upsertUserCustomProgram(updatedProg, uid);
            }
            syncScheduleEntriesForUpdatedProgram(updatedProg, uid);
            libraryProgramDrafts.delete(key);
            expandedLibraryProgramIds.add(key);
            renderSavedProgramsPane({ anchorProgKey: key });
            if (typeof showToast === 'function') showToast('Program güncellendi.');
            return true;
        }

        function confirmSaveAsNewLibraryProgram(progKey) {
            const uid = syncLibraryProgramDraftsForActiveUser();
            const key = String(progKey || '');
            const draft = libraryProgramDrafts.get(key);
            if (!draft) return null;
            if (!Array.isArray(draft.exercises) || draft.exercises.length === 0) {
                if (typeof showToast === 'function') showToast('Kaydetmek için en az 1 hareket ekleyin.');
                return null;
            }
            const safeInputId = 'libProgSaveAsInput_' + key.replace(/[^a-zA-Z0-9_-]/g, '_');
            const inp = document.getElementById(safeInputId);
            const rawTitle = (inp && String(inp.value || '').trim()) ? inp.value : draft.saveAsTitle;
            const cleanTitle = String(rawTitle || '').trim().slice(0, 160);
            if (!cleanTitle) {
                if (typeof showToast === 'function') showToast('Program adı girin.');
                if (inp && typeof inp.focus === 'function') inp.focus();
                return null;
            }
            const saved = typeof getUserCustomPrograms === 'function' ? getUserCustomPrograms(uid) : [];
            const baseProg = draft.sourceType === 'saved' ? saved.find(p => p && p.id === key) : null;
            const newId = 'saved_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6);
            const newProg = buildPersistedProgramFromDraft(baseProg, draft, newId, cleanTitle);
            if (typeof upsertUserCustomProgram === 'function') {
                upsertUserCustomProgram(newProg, uid);
            }
            libraryProgramDrafts.delete(key);
            expandedLibraryProgramIds.add(newId);
            renderSavedProgramsPane();
            if (typeof showToast === 'function') showToast('Yeni program kaydedildi.');
            return newProg;
        }

        function resolveLibProgramPickerMuscleKey(ex) {
            if (!ex) return 'chest';
            if (ex.category === 'conditioning' || String(ex.id || '').startsWith('cond_')) return 'cardio';
            const rawP = Array.isArray(ex.primaryMuscles) ? ex.primaryMuscles : [];
            const first = String(rawP[0] || '').toLowerCase();
            if (first === 'chest' || first === 'pecs') return 'chest';
            if (first === 'back' || first === 'lats' || first === 'traps' || first === 'lower_back') return 'back';
            if (first === 'shoulders' || first === 'delts') return 'shoulders';
            if (first === 'quads' || first === 'hamstrings' || first === 'glutes' || first === 'calves' || first === 'legs' || first === 'adductors' || first === 'hips') return 'legs';
            if (first === 'biceps' || first === 'triceps' || first === 'forearms' || first === 'arms') return 'arms';
            if (first === 'core' || first === 'abs' || first === 'obliques') return 'core';
            return 'chest';
        }

        function matchLibProgramPickerMuscle(ex, muscleKey) {
            if (!muscleKey || muscleKey === 'all') return true;
            if (muscleKey === 'cardio') {
                return ex.category === 'conditioning' || String(ex.id || '').startsWith('cond_');
            }
            const groupMap = {
                chest: ['chest', 'pecs', 'gogus', 'göğüs'],
                back: ['back', 'lats', 'traps', 'lower_back', 'sirt', 'sırt'],
                shoulders: ['shoulders', 'delts', 'omuz'],
                legs: ['legs', 'quads', 'hamstrings', 'glutes', 'calves', 'adductors', 'hips', 'bacak', 'kalca', 'kalça'],
                arms: ['arms', 'biceps', 'triceps', 'forearms', 'kol'],
                core: ['core', 'abs', 'obliques', 'karin', 'karın']
            };
            const targetList = groupMap[muscleKey] || [muscleKey];
            const rawP = Array.isArray(ex && ex.primaryMuscles) ? ex.primaryMuscles : [];
            const normP = (typeof normalizeMainMuscleList === 'function')
                ? normalizeMainMuscleList(rawP)
                : rawP;
            const norm = typeof normSearchText === 'function' ? normSearchText : (s => String(s || '').toLowerCase());
            const combined = normP.concat(rawP).map(x => norm(String(x || '')));
            if (combined.some(c => targetList.some(t => c === norm(t) || c.includes(norm(t))))) return true;
            if (typeof getLibExercisePrimaryMuscleText === 'function') {
                const label = norm(getLibExercisePrimaryMuscleText(ex));
                if (targetList.some(t => label.includes(norm(t)))) return true;
            }
            return false;
        }

        function openLibProgramPickerModal(progKey, mode = 'add', replaceIdx = null) {
            const key = String(progKey || '');
            const draft = getOrEnsureLibraryProgramDraft(key);
            if (!draft) return;
            const isReplace = mode === 'replace';
            const replacing = isReplace && Number.isInteger(replaceIdx) ? draft.exercises[replaceIdx] : null;
            const targetMuscle = replacing ? resolveLibProgramPickerMuscleKey(replacing) : 'chest';
            libProgramPickerState = {
                progKey: key,
                mode: isReplace ? 'replace' : 'add',
                replaceIdx: (isReplace && Number.isInteger(replaceIdx)) ? replaceIdx : null,
                tab: isReplace ? 'same_muscle' : 'catalog',
                equip: 'all',
                muscle: targetMuscle,
                targetMuscle: targetMuscle,
                search: '',
                addedCount: 0
            };
            const modal = document.getElementById('libProgramPickerModal');
            const titleEl = document.getElementById('libProgramPickerTitle');
            const subEl = document.getElementById('libProgramPickerSubtitle');
            if (titleEl) {
                if (isReplace && replacing) {
                    titleEl.textContent = (typeof formatCleanPickerExerciseName === 'function')
                        ? formatCleanPickerExerciseName(replacing)
                        : (replacing.name || 'Alternatif Seç');
                } else {
                    titleEl.textContent = 'Hareket Ekle';
                }
            }
            if (subEl) {
                subEl.textContent = '';
                subEl.style.display = 'none';
            }
            renderLibProgramPickerControls();
            renderLibProgramPickerList({ resetScroll: true });
            renderLibProgramPickerFooter();
            if (modal) modal.classList.add('active');
        }

        function closeLibProgramPickerModal() {
            const modal = document.getElementById('libProgramPickerModal');
            if (modal) modal.classList.remove('active');
        }

        function renderLibProgramPickerControls() {
            const controlsEl = document.getElementById('libProgramPickerControls');
            if (!controlsEl) return;
            const esc = typeof escapeHTML === 'function' ? escapeHTML : (s => String(s || '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])));
            const tab = libProgramPickerState.tab || 'catalog';
            const tabsHtml = `
                <div class="lib-prog-picker-tabs">
                    ${libProgramPickerState.mode === 'replace'
                        ? `<button type="button" class="lib-prog-picker-tab${tab === 'same_muscle' ? ' is-active' : ''}" onclick="setLibProgramPickerTab('same_muscle')">Aynı Bölge</button>`
                        : ''}
                    <button type="button" class="lib-prog-picker-tab${tab === 'other_muscle' ? ' is-active' : ''}" onclick="setLibProgramPickerTab('other_muscle')">${libProgramPickerState.mode === 'replace' ? 'Başka Kas' : 'Kas Bölgesi'}</button>
                    <button type="button" class="lib-prog-picker-tab${tab === 'catalog' ? ' is-active' : ''}" onclick="setLibProgramPickerTab('catalog')">Katalog</button>
                </div>
            `;
            const equipChips = LIB_PROG_PICKER_EQUIPS.map(eq => {
                const active = libProgramPickerState.equip === eq.key;
                return `<button type="button" class="lib-prog-picker-chip${active ? ' is-active' : ''}" onclick="setLibProgramPickerEquip('${eq.key}')">${esc(eq.label)}</button>`;
            }).join('');
            const muscleChips = LIB_PROG_PICKER_MUSCLES.map(m => {
                const active = libProgramPickerState.muscle === m.key;
                return `<button type="button" class="lib-prog-picker-chip${active ? ' is-active' : ''}" onclick="setLibProgramPickerMuscle('${m.key}')">${esc(m.label)}</button>`;
            }).join('');

            let filterAreaHtml = '';
            if (tab === 'same_muscle') {
                filterAreaHtml = `<div class="lib-prog-picker-chips-scroll">${equipChips}</div>`;
            } else if (tab === 'other_muscle') {
                filterAreaHtml = `<div class="lib-prog-picker-chips-scroll">${muscleChips}</div>`;
            } else {
                filterAreaHtml = `
                    <input type="search" id="libProgramPickerSearchInput" class="lib-prog-picker-search" autocomplete="off" placeholder="Hareket ara..." value="${esc(libProgramPickerState.search || '')}" oninput="setLibProgramPickerSearch(this.value)">
                    <div class="lib-prog-picker-chips-scroll">${equipChips}</div>
                `;
            }
            controlsEl.innerHTML = (libProgramPickerState.mode === 'add'
                ? tabsHtml.replace('grid-template-columns: repeat(3, 1fr);', '')
                : tabsHtml) + filterAreaHtml;
            if (libProgramPickerState.mode === 'add') {
                const tabBar = controlsEl.querySelector('.lib-prog-picker-tabs');
                if (tabBar) tabBar.style.gridTemplateColumns = 'repeat(2, 1fr)';
            }
        }

        function setLibProgramPickerTab(tab) {
            libProgramPickerState.tab = tab || 'catalog';
            renderLibProgramPickerControls();
            renderLibProgramPickerList({ resetScroll: true });
        }

        function setLibProgramPickerSearch(val) {
            libProgramPickerState.search = String(val || '');
            renderLibProgramPickerList({ resetScroll: true });
        }

        function setLibProgramPickerEquip(equipKey) {
            libProgramPickerState.equip = equipKey || 'all';
            renderLibProgramPickerControls();
            renderLibProgramPickerList({ resetScroll: true });
        }

        function setLibProgramPickerGroup(groupKey) {
            libProgramPickerState.tab = 'catalog';
            renderLibProgramPickerControls();
            renderLibProgramPickerList({ resetScroll: true });
        }

        function setLibProgramPickerMuscle(muscleKey) {
            libProgramPickerState.muscle = muscleKey || 'chest';
            renderLibProgramPickerControls();
            renderLibProgramPickerList({ resetScroll: true });
        }

        function toggleLibProgramPickerPreview(exId) {
            const box = document.getElementById('lib_prog_picker_preview_' + exId);
            if (!box) return;
            const isHidden = box.style.display === 'none' || !box.style.display;
            if (isHidden) {
                const clipUrl = box.getAttribute('data-clip') || '';
                const thumbImg = box.getAttribute('data-thumb') || '';
                const exName = box.getAttribute('data-name') || '';
                if (clipUrl) {
                    box.innerHTML = `
                        <div class="lib-prog-picker-preview-box">
                            <video src="${escapeHTML(clipUrl)}" poster="${escapeHTML(thumbImg)}" autoplay loop muted playsinline onerror="this.style.display='none'; if(this.nextElementSibling) this.nextElementSibling.style.display='block';"></video>
                            <img src="${escapeHTML(thumbImg)}" style="display:none;" alt="${escapeHTML(exName)}">
                        </div>
                    `;
                } else if (thumbImg) {
                    box.innerHTML = `<div class="lib-prog-picker-preview-box"><img src="${escapeHTML(thumbImg)}" alt="${escapeHTML(exName)}"></div>`;
                } else {
                    box.innerHTML = `<div style="font-size:11.5px; color:#94A3B8; padding:8px;">Görsel hazırlanıyor.</div>`;
                }
                box.style.display = 'block';
                box.querySelectorAll('video').forEach(v => {
                    v.muted = true;
                    v.defaultMuted = true;
                    v.playsInline = true;
                    v.play().catch(() => {});
                });
            } else {
                box.querySelectorAll('video').forEach(v => {
                    try { v.pause(); v.removeAttribute('src'); v.load(); } catch {}
                });
                box.innerHTML = '';
                box.style.display = 'none';
            }
        }

        function renderLibProgramPickerFooter() {
            const footerEl = document.getElementById('libProgramPickerFooter');
            if (!footerEl) return;
            if (libProgramPickerState.mode === 'add' && libProgramPickerState.addedCount > 0) {
                footerEl.style.display = 'flex';
                footerEl.innerHTML = `
                    <span class="lib-prog-picker-count">+${libProgramPickerState.addedCount} hareket eklendi</span>
                    <button type="button" class="lib-prog-picker-done" onclick="closeLibProgramPickerModal()">Tamam</button>
                `;
            } else {
                footerEl.style.display = 'none';
                footerEl.innerHTML = '';
            }
        }

        function renderLibProgramPickerList(options = {}) {
            const listEl = document.getElementById('libProgramPickerList');
            if (!listEl) return;
            const prevScroll = listEl.scrollTop || 0;
            const draft = libProgramPickerState.progKey ? libraryProgramDrafts.get(libProgramPickerState.progKey) : null;
            const existingIds = new Set(draft && Array.isArray(draft.exercises) ? draft.exercises.map(e => String(e.id || e.exId || '')) : []);
            const currentReplacingId = (libProgramPickerState.mode === 'replace' && draft && draft.exercises[libProgramPickerState.replaceIdx])
                ? String(draft.exercises[libProgramPickerState.replaceIdx].id || '')
                : null;
            const esc = typeof escapeHTML === 'function' ? escapeHTML : (s => String(s || '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])));
            const norm = typeof normSearchText === 'function' ? normSearchText : (s => String(s || '').toLowerCase());
            const tab = libProgramPickerState.tab || 'catalog';
            const q = tab === 'catalog' ? norm((libProgramPickerState.search || '').trim()) : '';

            let filtered = EXERCISES_DB.filter(ex => {
                if (!ex || !ex.id) return false;
                if (typeof isExerciseExcludedByUser === 'function' && isExerciseExcludedByUser(ex.id)) return false;
                if (tab === 'same_muscle') {
                    if (!matchLibProgramPickerMuscle(ex, libProgramPickerState.targetMuscle)) return false;
                    if (libProgramPickerState.equip !== 'all' && !(typeof matchesExerciseEquipmentFilter === 'function' ? matchesExerciseEquipmentFilter(ex, libProgramPickerState.equip) : ex.equipment === libProgramPickerState.equip)) return false;
                } else if (tab === 'other_muscle') {
                    if (!matchLibProgramPickerMuscle(ex, libProgramPickerState.muscle)) return false;
                } else {
                    if (libProgramPickerState.equip !== 'all' && !(typeof matchesExerciseEquipmentFilter === 'function' ? matchesExerciseEquipmentFilter(ex, libProgramPickerState.equip) : ex.equipment === libProgramPickerState.equip)) return false;
                    if (q) {
                        const shortN = typeof formatCleanPickerExerciseName === 'function' ? formatCleanPickerExerciseName(ex) : ex.name;
                        const hay = norm(`${shortN || ''} ${ex.name || ''} ${ex.searchAliases || ''} ${typeof getLibExercisePrimaryMuscleText === 'function' ? getLibExercisePrimaryMuscleText(ex) : ''}`);
                        if (!hay.includes(q)) return false;
                    }
                }
                return true;
            });

            if (tab === 'same_muscle') {
                filtered.sort((a, b) => {
                    const aPure = Array.isArray(a.primaryMuscles) && a.primaryMuscles.length === 1 && !a.isComplex ? 1 : 0;
                    const bPure = Array.isArray(b.primaryMuscles) && b.primaryMuscles.length === 1 && !b.isComplex ? 1 : 0;
                    if (aPure !== bPure) return bPure - aPure;
                    return String(a.name || '').localeCompare(String(b.name || ''), 'tr');
                });
            }

            if (filtered.length === 0) {
                listEl.innerHTML = `<div class="lib-prog-picker-empty">Bu filtrede uygun hareket bulunamadı.</div>`;
                return;
            }

            listEl.innerHTML = filtered.map(ex => {
                const exId = String(ex.id);
                const encodedId = encodeURIComponent(exId);
                const media = (typeof getExerciseVisualMedia === 'function') ? getExerciseVisualMedia(exId, ex.category) : { still: '', clip: '' };
                const thumb = (media && media.still) || '';
                const clip = (media && media.clip) || '';
                const hasMedia = Boolean(thumb || clip);
                const shortName = (typeof formatCleanPickerExerciseName === 'function')
                    ? formatCleanPickerExerciseName(ex)
                    : (ex.name || '');

                let actionHtml = '';
                if (libProgramPickerState.mode === 'replace') {
                    if (currentReplacingId === exId) {
                        actionHtml = `<span class="lib-prog-picker-badge">Mevcut</span>`;
                    } else if (existingIds.has(exId)) {
                        actionHtml = `<span class="lib-prog-picker-badge">Programda</span>`;
                    } else {
                        actionHtml = `<button type="button" class="lib-prog-picker-action" onclick="event.stopPropagation(); pickLibProgramExercise(decodeURIComponent('${encodedId}'))">Seç</button>`;
                    }
                } else {
                    if (existingIds.has(exId)) {
                        actionHtml = `<span class="lib-prog-picker-badge">Eklendi</span>`;
                    } else {
                        actionHtml = `<button type="button" class="lib-prog-picker-action" onclick="event.stopPropagation(); pickLibProgramExercise(decodeURIComponent('${encodedId}'))">Ekle</button>`;
                    }
                }

                return `
                    <div class="lib-prog-picker-row-wrap">
                        <div class="lib-prog-picker-row-main">
                            <div class="lib-prog-picker-row-trigger" ${hasMedia ? `onclick="toggleLibProgramPickerPreview(decodeURIComponent('${encodedId}'))"` : 'style="cursor:default;"'}>
                                ${hasMedia ? `<div class="lib-prog-picker-thumb">
                                    ${thumb ? `<img src="${esc(thumb)}" alt="${esc(shortName)}" onerror="this.style.display='none';">` : `<span class="lib-prog-ex-thumb-dot">•</span>`}
                                </div>` : ''}
                                <div class="lib-prog-picker-info">
                                    <div class="lib-prog-picker-name">${esc(shortName)}</div>
                                </div>
                            </div>
                            ${actionHtml}
                        </div>
                        ${hasMedia ? `<div id="lib_prog_picker_preview_${esc(exId)}" class="lib-prog-picker-preview" data-clip="${esc(clip)}" data-thumb="${esc(thumb)}" data-name="${esc(shortName)}" style="display:none;"></div>` : ''}
                    </div>
                `;
            }).join('');

            listEl.scrollTop = options.resetScroll ? 0 : prevScroll;
        }

        function pickLibProgramExercise(exId) {
            const key = libProgramPickerState.progKey;
            const draft = key ? libraryProgramDrafts.get(key) : null;
            if (!draft) return false;
            const dbEx = EXERCISES_DB.find(e => e.id === exId);
            if (!dbEx) return false;
            if (typeof isExerciseExcludedByUser === 'function' && isExerciseExcludedByUser(dbEx.id)) return false;

            if (libProgramPickerState.mode === 'replace') {
                const idx = libProgramPickerState.replaceIdx;
                if (idx === null || idx < 0 || idx >= draft.exercises.length) return false;
                if (draft.exercises.some((e, i) => i !== idx && String(e.id || e.exId || '') === dbEx.id)) return false;
                const oldItem = draft.exercises[idx];
                const newItem = normalizeSavedProgramExerciseItem({
                    id: dbEx.id,
                    targetSets: oldItem.targetSets || 3,
                    targetReps: oldItem.targetReps || '8-12'
                }, draft.scheme);
                if (!newItem) return false;
                draft.exercises[idx] = newItem;
                closeLibProgramPickerModal();
                renderSavedProgramsPane({ anchorProgKey: key });
                return true;
            }

            if (draft.exercises.some(e => String(e.id || e.exId || '') === dbEx.id)) return false;
            const addedItem = normalizeSavedProgramExerciseItem({
                id: dbEx.id
            }, { sets: (draft.scheme && draft.scheme.sets) || 3, reps: (draft.scheme && draft.scheme.reps) || '8-12' });
            if (!addedItem) return false;
            draft.exercises.push(addedItem);
            libProgramPickerState.addedCount += 1;
            renderLibProgramPickerList({ resetScroll: false });
            renderLibProgramPickerFooter();
            renderSavedProgramsPane({ anchorProgKey: key });
            return true;
        }

        function renderLibrary(options = {}) {
            if (options && (options.subTab === 'programs' || options.subTab === 'exercises')) {
                currentLibrarySubTab = options.subTab;
            }
            const paneProg = document.getElementById('libPanePrograms');
            const paneEx = document.getElementById('libPaneExercises');
            const isProg = currentLibrarySubTab === 'programs';
            if (paneProg) paneProg.style.display = isProg ? 'block' : 'none';
            if (paneEx) paneEx.style.display = isProg ? 'none' : 'block';
            if (typeof updateLibrarySubTabButtons === 'function') updateLibrarySubTabButtons();
            if (isProg) {
                renderSavedProgramsPane();
            } else {
                renderLibraryExerciseCatalog();
            }
        }

        function loadSavedProgram(progId) {
            try {
                const key = String(progId || '');
                const pendingDraft = libraryProgramDrafts.get(key);
                if (pendingDraft && isLibraryProgramDraftDirty(pendingDraft)) {
                    expandedLibraryProgramIds.add(key);
                    renderSavedProgramsPane({ anchorProgKey: key });
                    if (typeof showToast === 'function') showToast('Önce Üstüne Yaz, Farklı Kaydet veya Vazgeç seçin.');
                    return;
                }
                const uid = typeof getActiveUserId === 'function' ? getActiveUserId() : null;
                const saved = typeof getUserCustomPrograms === 'function' ? getUserCustomPrograms(uid) : [];
                const found = saved.find(p => p && p.id === progId);
                if (found) {
                    const cloned = JSON.parse(JSON.stringify(found));
                    let programHealed = false;
                    if (Array.isArray(cloned.exercises) && typeof normalizeExerciseTargetSpec === 'function') {
                        cloned.exercises = cloned.exercises.map(ex => {
                            if (!ex || typeof ex !== 'object') return ex;
                            const healed = normalizeSavedProgramExerciseItem(ex, cloned.scheme);
                            if (healed) {
                                const origId = String(ex.id || ex.exId || '');
                                if ((origId && healed.id !== origId) || healed.targetSets !== Number(ex.targetSets || ex.sets) || healed.targetReps !== String(ex.targetReps || ex.reps || '')) {
                                    programHealed = true;
                                }
                                return healed;
                            }
                            const norm = normalizeExerciseTargetSpec(ex, ex.targetSets || ex.sets || 3, ex.targetReps || ex.reps || '8-12');
                            if (norm.repsCorrected || norm.setsCorrected) {
                                programHealed = true;
                            }
                            return Object.assign({}, ex, {
                                targetSets: norm.sets,
                                targetReps: norm.reps,
                                sets: norm.metricMode === 'cardio_min' ? 1 : ex.sets,
                                metricMode: norm.metricMode,
                                isCardioMinutes: norm.isCardioMinutes,
                                isTimeBased: norm.isTimeBased
                            });
                        });
                    }
                    if (programHealed && typeof upsertUserCustomProgram === 'function') {
                        try { upsertUserCustomProgram(cloned, uid, { preserveUpdatedAt: true }); } catch {}
                    }
                    currentGeneratedWorkout = cloned;
                    window.currentGeneratedWorkout = cloned;
                    if (typeof persistLastGeneratedWorkout === 'function') {
                        persistLastGeneratedWorkout(cloned, uid, { skipCloudSync: true });
                    }
                    startActiveWorkoutFromGenerated();
                }
            } catch(e) {}
        }

        function assignSavedProgramToCalendar(progId) {
            try {
                const key = String(progId || '');
                const pendingDraft = libraryProgramDrafts.get(key);
                if (pendingDraft && isLibraryProgramDraftDirty(pendingDraft)) {
                    expandedLibraryProgramIds.add(key);
                    renderSavedProgramsPane({ anchorProgKey: key });
                    if (typeof showToast === 'function') showToast('Önce Üstüne Yaz, Farklı Kaydet veya Vazgeç seçin.');
                    return;
                }
                const uid = typeof getActiveUserId === 'function' ? getActiveUserId() : null;
                const saved = typeof getUserCustomPrograms === 'function' ? getUserCustomPrograms(uid) : [];
                const found = saved.find(p => p && p.id === progId);
                if (found && typeof openAssignWorkoutCalendarModal === 'function') {
                    openAssignWorkoutCalendarModal(JSON.parse(JSON.stringify(found)), 'current');
                }
            } catch(e) {}
        }

        function deleteSavedProgram(progId) {
            if (confirm("Bu kayıtlı programı silmek istediğinize emin misiniz?")) {
                try {
                    const key = String(progId || '');
                    expandedLibraryProgramIds.delete(key);
                    libraryProgramDrafts.delete(key);
                    const uid = typeof getActiveUserId === 'function' ? getActiveUserId() : null;
                    if (typeof removeUserCustomProgram === 'function') {
                        removeUserCustomProgram(progId, uid);
                    }
                    renderLibrary();
                } catch(e) {}
            }
        }

        function loadOfficialRoutine(routineId) {
            const target = getOfficialLibraryRoutineById(routineId);
            if (!target) return;
            const pendingDraft = libraryProgramDrafts.get(target.id);
            if (pendingDraft && isLibraryProgramDraftDirty(pendingDraft)) {
                expandedLibraryProgramIds.add(target.id);
                renderSavedProgramsPane({ anchorProgKey: target.id });
                if (typeof showToast === 'function') showToast('Önce Farklı Kaydet veya Vazgeç seçin.');
                return;
            }

            const rawExercises = target.exerciseIds.map(id => EXERCISES_DB.find(e => e.id === id)).filter(Boolean);
            const exercises = (typeof sanitizeAndAdaptPresetWorkout === 'function')
                ? sanitizeAndAdaptPresetWorkout(rawExercises, target.style, target.scheme, false)
                : rawExercises;
            const usedIds = exercises.map(e => e.id);
            const usedFamilies = new Set(exercises.map(e => (typeof getExerciseMovementFamily === 'function' ? getExerciseMovementFamily(e) : '')).filter(Boolean));
            const safeFinisher = (typeof resolveSafeWorkoutFinisher === 'function')
                ? resolveSafeWorkoutFinisher(usedIds, usedFamilies)
                : { name: "3 Dk Tabata Finisher", desc: "Patlayıcı kondisyon" };

            currentGeneratedWorkout = {
                id: 'gen_' + Date.now(),
                title: target.title,
                split: target.split,
                splitName: 'Çelik Kodu Klasik',
                style: target.style,
                goal: 'hypertrophy',
                duration: target.duration,
                scheme: target.scheme,
                warmups: [
                    { name: "Eklemsel CARs (Omuz & Kalça Dairesi)", dur: "90 sn", cue: "Tüm eklemleri kontrollü ve geniş dairelerle ısıt." },
                    { name: "World's Greatest Stretch", dur: "60 sn", cue: "Derin lunge ile omurga rotasyonu." }
                ],
                exercises: exercises,
                finisher: safeFinisher,
                createdAt: Date.now()
            };
            window.currentGeneratedWorkout = currentGeneratedWorkout;

            startActiveWorkoutFromGenerated();
        }

        function assignOfficialRoutineToCalendar(routineId) {
            const target = getOfficialLibraryRoutineById(routineId);
            if (!target) return;
            const pendingDraft = libraryProgramDrafts.get(target.id);
            if (pendingDraft && isLibraryProgramDraftDirty(pendingDraft)) {
                expandedLibraryProgramIds.add(target.id);
                renderSavedProgramsPane({ anchorProgKey: target.id });
                if (typeof showToast === 'function') showToast('Önce Farklı Kaydet veya Vazgeç seçin.');
                return;
            }

            const rawExercises = target.exerciseIds.map(id => EXERCISES_DB.find(e => e.id === id)).filter(Boolean);
            const exercises = (typeof sanitizeAndAdaptPresetWorkout === 'function')
                ? sanitizeAndAdaptPresetWorkout(rawExercises, target.style, target.scheme, false)
                : rawExercises;
            const usedIds = exercises.map(e => e.id);
            const usedFamilies = new Set(exercises.map(e => (typeof getExerciseMovementFamily === 'function' ? getExerciseMovementFamily(e) : '')).filter(Boolean));
            const safeFinisher = (typeof resolveSafeWorkoutFinisher === 'function')
                ? resolveSafeWorkoutFinisher(usedIds, usedFamilies)
                : { name: "3 Dk Tabata Finisher", desc: "Patlayıcı kondisyon" };

            const workoutObj = {
                id: target.id,
                title: target.title,
                split: target.split,
                splitName: 'Çelik Kodu Klasik',
                style: target.style,
                goal: 'hypertrophy',
                duration: target.duration,
                scheme: target.scheme,
                warmups: [
                    { name: "Eklemsel CARs (Omuz & Kalça Dairesi)", dur: "90 sn", cue: "Tüm eklemleri kontrollü ve geniş dairelerle ısıt." },
                    { name: "World's Greatest Stretch", dur: "60 sn", cue: "Derin lunge ile omurga rotasyonu." }
                ],
                exercises: exercises,
                finisher: safeFinisher,
                createdAt: Date.now()
            };

            if (typeof openAssignWorkoutCalendarModal === 'function') {
                openAssignWorkoutCalendarModal(JSON.parse(JSON.stringify(workoutObj)), 'current');
            }
        }


        // ==================== EXERCISE DETAIL MODAL LOGIC ====================
        function openExerciseDetailModal(exIdOrObj) {
            let ex = null;
            if (typeof exIdOrObj === 'object' && exIdOrObj !== null) {
                ex = exIdOrObj;
                if (!EXERCISES_DB.some(e => e.id === ex.id) && typeof findBestExerciseMatch === 'function') {
                    const dbMatch = findBestExerciseMatch(ex.name || ex.id);
                    if (dbMatch) {
                        ex = Object.assign({}, dbMatch, ex, { id: dbMatch.id, name: dbMatch.name });
                    }
                }
            } else if (typeof exIdOrObj === 'string' && exIdOrObj.trim() && exIdOrObj !== 'undefined' && exIdOrObj !== 'null') {
                const query = exIdOrObj.trim();
                ex = EXERCISES_DB.find(e => e.id === query);
                if (!ex) ex = EXERCISES_DB.find(e => e.name && e.name.toLowerCase() === query.toLowerCase());
                if (!ex && typeof findBestExerciseMatch === 'function') ex = findBestExerciseMatch(query);
                if (!ex) {
                    const nextSched = typeof getNextWeeklySchedule === 'function' ? getNextWeeklySchedule() : null;
                    if (nextSched) {
                        for (let d = 0; d < 7; d++) {
                            const p = nextSched[d];
                            if (p && Array.isArray(p.exercises)) {
                                const found = p.exercises.find(x => x && (x.id === query || x.name === query || x.originalAiName === query));
                                if (found) {
                                    ex = (typeof findBestExerciseMatch === 'function' ? findBestExerciseMatch(found.name || found.id) : null) || found;
                                    break;
                                }
                            }
                        }
                    }
                }
                if (!ex) {
                    const currSched = typeof getWeeklySchedule === 'function' ? getWeeklySchedule() : null;
                    if (currSched) {
                        for (let d = 0; d < 7; d++) {
                            const p = currSched[d];
                            if (p && Array.isArray(p.exercises)) {
                                const found = p.exercises.find(x => x && (x.id === query || x.name === query || x.originalAiName === query));
                                if (found) {
                                    ex = (typeof findBestExerciseMatch === 'function' ? findBestExerciseMatch(found.name || found.id) : null) || found;
                                    break;
                                }
                            }
                        }
                    }
                }
                if (!ex) {
                    ex = {
                        id: 'ai_' + query.toLowerCase().replace(/[^a-z0-9]+/g, '_'),
                        name: query,
                        muscle: 'Genel Kas Gelişimi & Fonksiyonel Güç',
                        primaryMuscles: ['full_body'],
                        equipment: 'dumbbell',
                        cue: 'Çelik Kodu AI Koçu tarafından sporcuya özel reçete edilen egzersiz.',
                        isCustomAi: true
                    };
                }
            }
            if (!ex) return;

            document.getElementById('exDetailModalTitle').innerText = ex.name;
            const anatomy = getExerciseAnatomy(ex);
            const subTitleEl = document.getElementById('exDetailModalSubtitle');
            if (subTitleEl) {
                const eqDisplay = (typeof formatExerciseEquipmentText === 'function' ? formatExerciseEquipmentText(ex) : '') || (ex.equipment ? ex.equipment.toUpperCase() : '');
                subTitleEl.innerHTML = `<span style="color:var(--gold); font-weight:800;">${CANVA_ICONS.crosshair} Ana: ${escapeHTML(anatomy.primary)}</span>${anatomy.secondary ? ` • <span style="color:var(--cyan); font-weight:700;">Destek: ${escapeHTML(anatomy.secondary)}</span>` : ''} • <span style="color:var(--text-secondary);">${escapeHTML(eqDisplay)}</span>`;
            }

            const photoGuide = (typeof exerciseGuideMap !== 'undefined' && exerciseGuideMap[ex.id]) ? exerciseGuideMap[ex.id] : null;
            const guide = photoGuide;

            const btnReport = document.getElementById('btnExDetailReport');
            if (btnReport) {
                btnReport.onclick = () => openExerciseBugReportModal(ex.id, ex.name, (guide && guide.form) ? guide.form : '', ex.equipment || '', ex.muscle || '', 'Egzersiz Detayı');
            }

            const btnHide = document.getElementById('btnExDetailToggleHide');
            if (btnHide) {
                btnHide.onclick = () => toggleExerciseExclusionAndRefresh(ex.id);
                updateExDetailModalHideButton(ex.id);
            }

            // Muscle breakdown helper with exact biomechanical factors
            const spec = resolveExerciseBiomechanics(ex.name, ex.muscle, ex.category, ex.id);
            let pMuscleLabels = '';
            let sMuscleLabels = '';

            if (spec.type === 'CONDITIONING' || spec.pFactor === 0) {
                pMuscleLabels = `<span style="background:rgba(148,163,184,0.15); color:#94a3b8; border:1px solid rgba(148,163,184,0.3); padding:3px 8px; border-radius:12px; font-size:11px; font-weight:700;">Metabolik Kondisyon (0 Set Hipertrofi)</span>`;
            } else {
                const allPrimaries = [spec.primary, ...(Array.isArray(spec.extraPrimaries) ? spec.extraPrimaries : [])].filter(Boolean);
                pMuscleLabels = allPrimaries.map(pM => `<span style="background:rgba(245,158,11,0.2); color:var(--gold); border:1px solid rgba(245,158,11,0.4); padding:3px 8px; border-radius:12px; font-size:11px; font-weight:800;">${escapeHTML(pM)} (Ana Kas: +${spec.pFactor.toFixed(2)} Set)</span>`).join(' ');
            }

            if (spec.sec && typeof spec.sec === 'object' && Object.keys(spec.sec).length > 0) {
                sMuscleLabels = Object.entries(spec.sec).map(([sM, sF]) => {
                    return `<span style="background:rgba(56,189,248,0.15); color:var(--cyan); border:1px solid rgba(56,189,248,0.35); padding:3px 8px; border-radius:12px; font-size:11px; font-weight:700;">${sM} (+${sF.toFixed(2)} Set / %${Math.round(sF * 100)})</span>`;
                }).join(' ');
            }

            // Steps HTML Generator (shared between Form and Steps tab)
            let stepsHtml = '';
            if (ex.positions && ex.positions.length > 0) {
                const badgeStyles = {
                    setup: { bg: 'rgba(56, 189, 248, 0.2)', border: 'var(--cyan)', text: 'var(--cyan)', icon: '<span style="display:inline-block;width:7px;height:7px;border-radius:50%;background:currentColor;margin-right:6px;vertical-align:middle;"></span>' },
                    action: { bg: 'rgba(245, 158, 11, 0.2)', border: 'var(--gold)', text: 'var(--gold)', icon: '<span style="display:inline-block;width:7px;height:7px;border-radius:50%;background:currentColor;margin-right:6px;vertical-align:middle;"></span>' },
                    finish: { bg: 'rgba(16, 185, 129, 0.2)', border: 'var(--green-success)', text: 'var(--green-success)', icon: '<span style="display:inline-block;width:7px;height:7px;border-radius:50%;background:currentColor;margin-right:6px;vertical-align:middle;"></span>' }
                };
                stepsHtml = ex.positions.map(p => {
                    const style = badgeStyles[p.badge] || badgeStyles.setup;
                    return `
                        <div class="pos-step-card" style="margin-bottom:8px;">
                            <div class="pos-step-header" style="background:${style.bg}; border-color:${style.border}; color:${style.text};">
                                <span>${style.icon}${escapeHTML(p.phase)}</span>
                            </div>
                            <div class="pos-step-desc">
                                ${escapeHTML(p.desc)}
                            </div>
                        </div>
                    `;
                }).join('');
            }

            // Form Tab (OpenGym Canlı Animasyon Öncelikli)
            const formContainer = document.getElementById('exDetailTabContentForm');
            const opengymEx = (typeof OPENGYM_GLOBAL_CATALOG !== 'undefined') ? OPENGYM_GLOBAL_CATALOG[ex.id] : null;
            const photoSrc = (photoGuide && photoGuide.form) ? photoGuide.form : (ex.diagram || ex.formImage || null);
            const isSvgForm = !!(photoSrc && photoSrc.toLowerCase().endsWith('.svg'));

            let visualsHtml = '';
            if (opengymEx) {
                visualsHtml = `
                    <div style="background:#FFFFFF; border-radius:12px; overflow:hidden; border:1.5px solid #BAE6FD; margin-bottom:12px; box-shadow:0 4px 14px rgba(15,23,42,0.06);">
                        <div style="background:#F0F9FF; border-bottom:1px solid #BAE6FD; padding:8px 12px; display:flex; justify-content:space-between; align-items:center;">
                            <span style="font-size:11.5px; font-weight:900; color:#0369A1; letter-spacing:0.5px;">OPENGYM CANLI HAREKET ANİMASYONU</span>
                            <button type="button" class="btn btn-outline" style="font-size:10px; padding:3px 9px; border-radius:4px; color:#0369A1; border-color:#38BDF8; background:#FFFFFF; font-weight:700;" onclick="openImageLightbox(decodeURIComponent('${encodeURIComponent(opengymEx.clip)}'), decodeURIComponent('${encodeURIComponent((ex.name || '') + ' - Canlı Animasyon')}'))">⛶ Tam Ekran Oynat</button>
                        </div>
                        <div style="text-align:center; padding:8px; cursor:pointer; background:#F8FAFC;" onclick="openImageLightbox(decodeURIComponent('${encodeURIComponent(opengymEx.clip)}'), decodeURIComponent('${encodeURIComponent((ex.name || '') + ' - Canlı Animasyon')}'))" title="Tam ekran oynatmak için dokunun">
                            <video src="${opengymEx.clip}" poster="${opengymEx.still}" autoplay loop muted playsinline style="max-width:100%; max-height:46vh; object-fit:contain; display:block; margin:0 auto; border-radius:6px;"></video>
                            <div style="font-size:10.5px; color:#475569; margin-top:6px; font-weight:600;">Dokunarak tam ekranda canlı döngüde izleyebilirsiniz</div>
                        </div>
                    </div>
                    ${photoSrc ? `
                        <div style="margin-bottom:12px; border-radius:8px; border:1px solid #E2E8F0; background:#F8FAFC; overflow:hidden;">
                            <div style="padding:6px 10px; background:#F1F5F9; display:flex; justify-content:space-between; align-items:center; cursor:pointer;" onclick="const el=document.getElementById('ex_detail_legacy_photo'); if(el) el.style.display=el.style.display==='none'?'block':'none';">
                                <span style="font-size:11px; font-weight:700; color:#334155;">${isSvgForm ? 'Vektörel Form Akışı' : 'Statik Fotoğraf & Form Kılavuzu'}</span>
                                <span style="font-size:10px; color:#B45309; font-weight:800;">Gör ▼</span>
                            </div>
                            <div id="ex_detail_legacy_photo" style="display:none; padding:8px; text-align:center;">
                                <img src="${photoSrc}" style="max-width:100%; max-height:38vh; object-fit:contain; border-radius:6px;" alt="${escapeHTML(ex.name)}">
                            </div>
                        </div>
                    ` : ''}
                `;
            } else if (photoSrc) {
                visualsHtml = `
                    <div style="background:#FFFFFF; border-radius:12px; overflow:hidden; border:1.5px solid #FDE68A; margin-bottom:12px; box-shadow:0 4px 14px rgba(15,23,42,0.06);">
                        <div style="background:#FFFBEB; border-bottom:1px solid #FDE68A; padding:8px 12px; display:flex; justify-content:space-between; align-items:center;">
                            <span style="font-size:11.5px; font-weight:900; color:#B45309; letter-spacing:0.5px;">${isSvgForm ? 'FORM VEKTÖR DİYAGRAMI' : 'GERÇEK FORM REHBERİ'}</span>
                            <button type="button" class="btn btn-outline" style="font-size:10px; padding:3px 9px; border-radius:4px; color:#0369A1; border-color:#38BDF8; background:#FFFFFF; font-weight:700;" onclick="openImageLightbox(decodeURIComponent('${encodeURIComponent(photoSrc)}'), decodeURIComponent('${encodeURIComponent((ex.name || '') + ' - ' + (isSvgForm ? 'Form Diyagramı' : 'Form Rehberi'))}'))">⛶ Tam Ekran Büyüt</button>
                        </div>
                        <div style="text-align:center; padding:8px; cursor:pointer; background:#F8FAFC;" onclick="openImageLightbox(decodeURIComponent('${encodeURIComponent(photoSrc)}'), decodeURIComponent('${encodeURIComponent((ex.name || '') + ' - ' + (isSvgForm ? 'Form Diyagramı' : 'Form Rehberi'))}'))" title="Büyütmek için dokunun">
                            <img src="${photoSrc}" style="max-width:100%; max-height:46vh; object-fit:contain; display:block; margin:0 auto; border-radius:6px;" alt="${escapeHTML(ex.name)} Form">
                            <div style="font-size:10.5px; color:#475569; margin-top:6px; font-weight:600;">Dokunarak tam ekran inceleyebilirsiniz</div>
                        </div>
                    </div>
                `;
            }

            if (visualsHtml) {
                formContainer.innerHTML = `
                    ${visualsHtml}
                    <div style="background:#F8FAFC; border:1px solid var(--border); border-radius:8px; padding:10px 12px; margin-bottom:10px;">
                        <div style="font-size:11px; font-weight:800; color:var(--text-secondary); text-transform:uppercase; margin-bottom:6px;">Çalışan Alt Kas Grupları (Primer & Sekonder):</div>
                        <div style="font-size:12px; line-height:1.5; margin-bottom:8px;">
                            <div style="margin-bottom:4px;"><strong style="color:#15803D;">Primer (Ana) Kaslar:</strong> <span style="color:#0F172A; font-weight:700;">${escapeHTML(anatomy.primary || ex.muscle || '')}</span></div>
                            ${anatomy.secondary ? `<div style="margin-bottom:4px;"><strong style="color:#0369A1;">Sekonder (Yardımcı) Kaslar:</strong> <span style="color:#334155; font-weight:600;">${escapeHTML(anatomy.secondary)}</span></div>` : ''}
                            ${anatomy.proof ? `<div style="margin-top:6px; padding-top:6px; border-top:1px dashed var(--border); font-size:11.5px; color:#475569;"><strong>Neden Bu Kaslar?</strong> ${escapeHTML(anatomy.proof)}</div>` : ''}
                        </div>
                        <div style="display:flex; flex-wrap:wrap; gap:6px;">
                            ${pMuscleLabels}
                            ${sMuscleLabels || '<span style="font-size:11px; color:var(--text-secondary);">İzole hareket (saf primer odak)</span>'}
                        </div>
                    </div>
                    ${stepsHtml ? `
                        <div style="margin-bottom:10px;">
                            <div style="font-size:11px; font-weight:800; color:var(--cyan); text-transform:uppercase; margin-bottom:6px;">Uygulama Aşamaları & Form Rehberi:</div>
                            ${stepsHtml}
                        </div>
                    ` : ''}
                    ${ex.cue ? `
                        <div class="cue-box" style="margin-top:6px;">
                            <span class="cue-icon">!</span>
                            <span><strong>Kritik Form & Güvenlik Uyarısı:</strong> ${escapeHTML(ex.cue)}</span>
                        </div>
                    ` : ''}
                `;
            } else {
                formContainer.innerHTML = `
                    <div style="background:#F8FAFC; border:1px solid var(--border); border-radius:8px; padding:10px 12px; margin-bottom:10px;">
                        <div style="font-size:11px; font-weight:800; color:var(--text-secondary); text-transform:uppercase; margin-bottom:6px;">Çalışan Alt Kas Grupları (Primer & Sekonder):</div>
                        <div style="font-size:12px; line-height:1.5; margin-bottom:8px;">
                            <div style="margin-bottom:4px;"><strong style="color:#15803D;">Primer (Ana) Kaslar:</strong> <span style="color:#0F172A; font-weight:700;">${escapeHTML(anatomy.primary || ex.muscle || '')}</span></div>
                            ${anatomy.secondary ? `<div style="margin-bottom:4px;"><strong style="color:#0369A1;">Sekonder (Yardımcı) Kaslar:</strong> <span style="color:#334155; font-weight:600;">${escapeHTML(anatomy.secondary)}</span></div>` : ''}
                            ${anatomy.proof ? `<div style="margin-top:6px; padding-top:6px; border-top:1px dashed var(--border); font-size:11.5px; color:#475569;"><strong>Neden Bu Kaslar?</strong> ${escapeHTML(anatomy.proof)}</div>` : ''}
                        </div>
                        <div style="display:flex; flex-wrap:wrap; gap:6px;">
                            ${pMuscleLabels}
                            ${sMuscleLabels || '<span style="font-size:11px; color:var(--text-secondary);">İzole hareket (saf primer odak)</span>'}
                        </div>
                    </div>
                    ${stepsHtml ? `
                        <div style="margin-bottom:10px;">
                            <div style="font-size:11px; font-weight:800; color:var(--cyan); text-transform:uppercase; margin-bottom:6px;">Uygulama Aşamaları & Form Rehberi:</div>
                            ${stepsHtml}
                        </div>
                    ` : ''}
                    ${ex.cue ? `
                        <div class="cue-box" style="margin-top:6px;">
                            <span class="cue-icon">!</span>
                            <span><strong>Kritik Form & Güvenlik Uyarısı:</strong> ${escapeHTML(ex.cue)}</span>
                        </div>
                    ` : ''}
                `;
            }

            // Anatomy Tab
            const anatomyContainer = document.getElementById('exDetailTabContentAnatomy');
            if (photoGuide && photoGuide.anatomi) {
                anatomyContainer.innerHTML = `
                    <div style="text-align:center; background:#000; border-radius:8px; overflow:hidden; border:1px solid var(--border); min-height:160px; display:flex; align-items:center; justify-content:center; cursor:pointer;" onclick="openImageLightbox(decodeURIComponent('${encodeURIComponent(photoGuide.anatomi)}'), decodeURIComponent('${encodeURIComponent((ex.name || '') + ' - Anatomi')}'))">
                        <img src="${photoGuide.anatomi}" style="max-width:100%; max-height:48vh; object-fit:contain; display:block; margin:0 auto;" alt="${escapeHTML(ex.name)} Anatomi">
                    </div>
                    <div style="background:#F8FAFC; border:1px solid var(--border); border-radius:8px; padding:12px; margin-top:10px;">
                        <div style="font-size:12.5px; line-height:1.55; margin-bottom:10px;">
                            <div style="margin-bottom:6px; padding:8px 10px; background:#F0FDF4; border:1px solid #86EFAC; border-radius:6px;">
                                <strong style="color:#15803D;">Primer (Ana Hedef) Kaslar:</strong><br>
                                <span style="color:#0F172A; font-weight:700;">${escapeHTML(anatomy.primary || ex.muscle || '')}</span>
                            </div>
                            ${anatomy.secondary ? `
                            <div style="margin-bottom:6px; padding:8px 10px; background:#F0F9FF; border:1px solid #7DD3FC; border-radius:6px;">
                                <strong style="color:#0369A1;">Sekonder (Yardımcı & Sabitleyici) Kaslar:</strong><br>
                                <span style="color:#0F172A; font-weight:600;">${escapeHTML(anatomy.secondary)}</span>
                            </div>` : ''}
                            ${anatomy.proof ? `
                            <div style="padding:8px 10px; background:#F8FAFC; border-left:3px solid #0369A1; border-radius:4px; font-size:12px; color:#334155;">
                                <strong>Biyomekanik Açıklama:</strong> ${escapeHTML(anatomy.proof)}
                            </div>` : ''}
                        </div>
                        <div style="font-size:12px; font-weight:800; color:#0F172A; margin-bottom:6px;">1 Çalışma Setinin Kaslara Dağılımı:</div>
                        <div style="font-size:11.5px; color:var(--text-secondary); line-height:1.6;">
                            • <strong>Ana Çalışan Kas:</strong> ${pMuscleLabels}<br>
                            • <strong>Yardımcı Kaslar:</strong> ${sMuscleLabels || '<span style="color:var(--text-secondary);">Yok (Sadece Tek Bölgeye Odaklanır)</span>'}<br>
                            • <strong>Hareket Tipi:</strong> ${ex.mechanic === 'compound' ? 'Birden Fazla Kası Çalıştıran (Genel Hareket)' : 'Tek Bölgeye Odaklanan Hareket'}
                        </div>
                    </div>
                `;
            } else {
                anatomyContainer.innerHTML = `
                    <div style="padding:16px; background:#F8FAFC; border:1px solid var(--border); border-radius:8px; text-align:left;">
                        <div style="font-size:13px; font-weight:800; color:#0F172A; margin-bottom:10px;">Çalışan Alt Kaslar & Biyomekanik Detay:</div>
                        <div style="font-size:12.5px; line-height:1.55; margin-bottom:10px;">
                            <div style="margin-bottom:6px; padding:8px 10px; background:#F0FDF4; border:1px solid #86EFAC; border-radius:6px;">
                                <strong style="color:#15803D;">Primer (Ana Hedef) Kaslar:</strong><br>
                                <span style="color:#0F172A; font-weight:700;">${escapeHTML(anatomy.primary || ex.muscle || '')}</span>
                            </div>
                            ${anatomy.secondary ? `
                            <div style="margin-bottom:6px; padding:8px 10px; background:#F0F9FF; border:1px solid #7DD3FC; border-radius:6px;">
                                <strong style="color:#0369A1;">Sekonder (Yardımcı & Sabitleyici) Kaslar:</strong><br>
                                <span style="color:#0F172A; font-weight:600;">${escapeHTML(anatomy.secondary)}</span>
                            </div>` : ''}
                            ${anatomy.proof ? `
                            <div style="padding:8px 10px; background:#F8FAFC; border-left:3px solid #0369A1; border-radius:4px; font-size:12px; color:#334155;">
                                <strong>Biyomekanik Açıklama:</strong> ${escapeHTML(anatomy.proof)}
                            </div>` : ''}
                        </div>
                        <div style="font-size:11.5px; font-weight:800; color:#475569; margin-bottom:6px;">Haftalık Set Hesabına Katkısı:</div>
                        <div style="display:flex; gap:6px; flex-wrap:wrap;">
                            ${pMuscleLabels}
                            ${sMuscleLabels}
                        </div>
                    </div>
                `;
            }

            // Steps Tab
            const stepsContainer = document.getElementById('exDetailTabContentSteps');
            stepsContainer.innerHTML = stepsHtml + (ex.cue ? `
                <div class="cue-box" style="margin-top:10px;">
                    <span class="cue-icon">•</span>
                    <span><strong>Altın Kural:</strong> ${escapeHTML(ex.cue)}</span>
                </div>
            ` : '');

            const inlineTimingEl = document.getElementById('exDetailInlineTimingBar');
            if (inlineTimingEl) {
                if (typeof getExerciseBiomechTimingProfile === 'function') {
                    const tp = getExerciseBiomechTimingProfile(ex);
                    if (tp && !tp.excludedFromDurationCalc) {
                        inlineTimingEl.style.display = 'block';
                        inlineTimingEl.innerHTML = `
                            <div style="display:flex; align-items:center; justify-content:space-between; gap:8px; margin-bottom:6px;">
                                <span style="font-size:11px; font-weight:800; color:#DDD6FE;">Süre Hesabı Ayarı</span>
                                <span id="exDetailTimingTotalBadge" style="font-size:11.5px; font-weight:800; color:#4ADE80;">1 Set: ${tp.oneSetTotalSec} sn</span>
                            </div>
                            <div style="display:grid; grid-template-columns:repeat(4, minmax(0, 1fr)); gap:6px; align-items:end;">
                                <label style="display:flex; flex-direction:column; gap:2px; font-size:10px; color:#94A3B8; font-weight:700;">
                                    <span>1 Yapış (sn)</span>
                                    <input type="number" class="timing-modal-input" step="0.5" min="0.5" value="${tp.repSec}" ${tp.mode === 'time_sec' ? 'disabled' : ''} onchange="handleInlineTimingEdit(decodeURIComponent('${encodeURIComponent(ex.id)}'), 'repSec', this.value, 'exDetailTimingTotalBadge')">
                                </label>
                                <label style="display:flex; flex-direction:column; gap:2px; font-size:10px; color:#94A3B8; font-weight:700;">
                                    <span>${tp.mode === 'time_sec' ? 'Süre (sn)' : 'Hedef Tekrar'}</span>
                                    <input type="number" class="timing-modal-input" step="1" min="1" value="${tp.defaultReps}" onchange="handleInlineTimingEdit(decodeURIComponent('${encodeURIComponent(ex.id)}'), 'defaultReps', this.value, 'exDetailTimingTotalBadge')">
                                </label>
                                <label style="display:flex; flex-direction:column; gap:2px; font-size:10px; color:#94A3B8; font-weight:700;">
                                    <span>Yön</span>
                                    <select class="timing-modal-select" onchange="handleInlineTimingEdit(decodeURIComponent('${encodeURIComponent(ex.id)}'), 'sideMultiplier', this.value, 'exDetailTimingTotalBadge')">
                                        <option value="1" ${tp.sideMultiplier === 1 ? 'selected' : ''}>×1</option>
                                        <option value="1.5" ${tp.sideMultiplier === 1.5 ? 'selected' : ''}>×1.5</option>
                                        <option value="2" ${tp.sideMultiplier === 2 ? 'selected' : ''}>×2</option>
                                    </select>
                                </label>
                                <label style="display:flex; flex-direction:column; gap:2px; font-size:10px; color:#94A3B8; font-weight:700;">
                                    <span>Hazırlık (sn)</span>
                                    <input type="number" class="timing-modal-input" step="1" min="0" value="${tp.setupSec}" onchange="handleInlineTimingEdit(decodeURIComponent('${encodeURIComponent(ex.id)}'), 'setupSec', this.value, 'exDetailTimingTotalBadge')">
                                </label>
                            </div>
                        `;
                    } else {
                        inlineTimingEl.style.display = 'none';
                        inlineTimingEl.innerHTML = '';
                    }
                } else {
                    inlineTimingEl.style.display = 'none';
                }
            }

            // Check if opened from exercisePickerModal
            const isPickerActive = document.getElementById('exercisePickerModal')?.classList.contains('active');
            const btnAdd = document.getElementById('btnExDetailAdd');
            const btnAlt = document.getElementById('btnExDetailAlt');

            if (isPickerActive) {
                if (btnAlt) btnAlt.style.display = 'none';
                if (btnAdd) {
                    btnAdd.innerText = (pickerContext.mode === 'replace') ? '✓ Bu Alternatifi Seç' : '+ Programa Ekle';
                    btnAdd.onclick = () => {
                        selectExerciseFromPicker(ex.id);
                        closeExerciseDetailModal();
                    };
                }
            } else {
                if (btnAlt) {
                    btnAlt.style.display = 'inline-block';
                    btnAlt.onclick = () => {
                        closeExerciseDetailModal();
                        const schedModalOpen = document.getElementById('scheduleDayModal')?.classList.contains('active');
                        if (schedModalOpen && activeSchedulingDayIdx !== null && activeSchedulingDayIdx !== undefined) {
                            const sched = activePlannerWeek === 'next' ? getNextWeeklySchedule() : getWeeklySchedule();
                            const dPlan = (activeSchedulingDateStr && activePlannerWeek !== 'next' && typeof getPlanForDate === 'function')
                                ? getPlanForDate(new Date(activeSchedulingDateStr + 'T00:00:00'))
                                : (sched && sched[activeSchedulingDayIdx]);
                            const det = dPlan && typeof getWorkoutDetailsForPlan === 'function' ? getWorkoutDetailsForPlan(dPlan) : null;
                            const foundIdx = (det && Array.isArray(det.exercises)) ? det.exercises.findIndex(item => (item.id || item.exId) === ex.id) : 0;
                            openScheduleExerciseAlternativeModal(activeSchedulingDayIdx, ex.id, foundIdx >= 0 ? foundIdx : 0);
                            return;
                        }
                        const isGenTabActive = document.getElementById('generatorTab')?.classList.contains('active');
                        const isActTabActive = document.getElementById('activeWorkoutTab')?.classList.contains('active');
                        if (isActTabActive && activeWorkoutSession && Array.isArray(activeWorkoutSession.exercises) && activeWorkoutSession.exercises.some(e => e.id === ex.id)) {
                            openAlternativeModal(ex.id, 'active');
                            return;
                        }
                        if (isGenTabActive && currentGeneratedWorkout) {
                            const isWeeklyPreview = Boolean(window.pendingAiWeeklyPlan && document.querySelector('#generatedWorkoutOutput .wk-preview-shell'));
                            openAlternativeModal(ex.id, isWeeklyPreview ? 'weekly_preview' : 'generated');
                            return;
                        }
                        if (customRoutineState && Array.isArray(customRoutineState.exercises)) {
                            const stuIdx = customRoutineState.exercises.findIndex(item => item.exId === ex.id);
                            if (stuIdx !== -1) {
                                openStudioExerciseAlternativeModal(stuIdx);
                                return;
                            }
                        }
                        if (currentGeneratedWorkout && Array.isArray(currentGeneratedWorkout.exercises) && currentGeneratedWorkout.exercises.some(e => e.id === ex.id)) {
                            const isWeeklyPreview = Boolean(window.pendingAiWeeklyPlan && document.querySelector('#generatedWorkoutOutput .wk-preview-shell'));
                            openAlternativeModal(ex.id, isWeeklyPreview ? 'weekly_preview' : 'generated');
                            return;
                        }
                        openAlternativeModal(ex.id, pickerContext.scope || 'studio');
                    };
                }
                if (btnAdd) {
                    const inTray = Boolean(typeof customRoutineState !== 'undefined' && customRoutineState && Array.isArray(customRoutineState.exercises) && customRoutineState.exercises.some(item => item.exId === ex.id));
                    btnAdd.innerText = inTray ? '✓ Seçildi (Çıkar)' : '+ Programa Ekle';
                    btnAdd.onclick = () => {
                        toggleLibraryTrayExercise(ex.id);
                        closeExerciseDetailModal();
                    };
                }
            }

            switchExDetailTab('form');
            const detailModal = document.getElementById('exerciseDetailModal');
            if (detailModal) {
                detailModal.classList.add('active');
                const detailBox = detailModal.querySelector('.modal-box');
                if (detailBox) detailBox.scrollTop = 0;
                detailModal.querySelectorAll('video').forEach(v => {
                    v.muted = true;
                    v.defaultMuted = true;
                    v.playsInline = true;
                    v.play().catch(() => {});
                });
            }
        }

        function closeExerciseDetailModal() {
            document.getElementById('exerciseDetailModal').classList.remove('active');
        }

        window.toggleLibraryTrayExercise = toggleLibraryTrayExercise;
        window.syncLibraryProgramTrayUI = syncLibraryProgramTrayUI;
        window.clearLibraryProgramTray = clearLibraryProgramTray;
        window.openLibraryProgramSummaryModal = openLibraryProgramSummaryModal;
        window.syncLibraryTrayTitle = syncLibraryTrayTitle;
        window.updateLibraryTrayExerciseSets = updateLibraryTrayExerciseSets;
        window.updateLibraryTrayExerciseReps = updateLibraryTrayExerciseReps;
        window.removeLibraryTrayExercise = removeLibraryTrayExercise;
        window.finishLibraryTrayAction = finishLibraryTrayAction;
        window.syncLibraryViewModeAccess = syncLibraryViewModeAccess;
        window.switchLibraryViewMode = switchLibraryViewMode;
        window.openLibExerciseEditModal = openLibExerciseEditModal;
        window.closeLibExerciseEditModal = closeLibExerciseEditModal;
        window.toggleLibCardMediaPlay = toggleLibCardMediaPlay;
        window.setLibEditDraftGroup = setLibEditDraftGroup;
        window.toggleLibEditDraftEquipment = toggleLibEditDraftEquipment;
        window.toggleLibEditDraftMuscle = toggleLibEditDraftMuscle;
        window.saveLibEditCard = saveLibEditCard;
        window.resetLibEditCard = resetLibEditCard;
        window.syncPendingLibraryEditsToCloud = syncPendingLibraryEditsToCloud;
        window.setLibraryPage = setLibraryPage;
        window.toggleLibraryProgramDrawer = toggleLibraryProgramDrawer;
        window.updateLibraryProgramExerciseSets = updateLibraryProgramExerciseSets;
        window.updateLibraryProgramExerciseReps = updateLibraryProgramExerciseReps;
        window.moveLibraryProgramExercise = moveLibraryProgramExercise;
        window.removeLibraryProgramExercise = removeLibraryProgramExercise;
        window.openLibProgramPickerModal = openLibProgramPickerModal;
        window.closeLibProgramPickerModal = closeLibProgramPickerModal;
        window.setLibProgramPickerSearch = setLibProgramPickerSearch;
        window.setLibProgramPickerTab = setLibProgramPickerTab;
        window.setLibProgramPickerEquip = setLibProgramPickerEquip;
        window.setLibProgramPickerGroup = setLibProgramPickerGroup;
        window.setLibProgramPickerMuscle = setLibProgramPickerMuscle;
        window.toggleLibProgramPickerPreview = toggleLibProgramPickerPreview;
        window.pickLibProgramExercise = pickLibProgramExercise;
        window.overwriteSavedProgramDraft = overwriteSavedProgramDraft;
        window.openSavedProgramSaveAsInline = openSavedProgramSaveAsInline;
        window.closeSavedProgramSaveAsInline = closeSavedProgramSaveAsInline;
        window.updateSavedProgramSaveAsTitle = updateSavedProgramSaveAsTitle;
        window.confirmSaveAsNewLibraryProgram = confirmSaveAsNewLibraryProgram;
        window.discardLibraryProgramDraft = discardLibraryProgramDraft;
        window.updateLibraryProgramDraftTitle = updateLibraryProgramDraftTitle;
        window.openLibraryProgramRenameFocus = openLibraryProgramRenameFocus;
        window.assignOfficialRoutineToCalendar = assignOfficialRoutineToCalendar;
        window.buildAndPersistLibraryTrayProgram = buildAndPersistLibraryTrayProgram;
        window.clearLibraryTraySelectionSilent = clearLibraryTraySelectionSilent;
        window.openPostAssignSaveToLibraryPrompt = openPostAssignSaveToLibraryPrompt;
        window.confirmPostAssignSaveToLibrary = confirmPostAssignSaveToLibrary;

        function switchExDetailTab(tab) {
            document.getElementById('btnExDetailTabForm').classList.toggle('active', tab === 'form');
            document.getElementById('btnExDetailTabAnatomy').classList.toggle('active', tab === 'anatomy');
            document.getElementById('btnExDetailTabSteps').classList.toggle('active', tab === 'steps');

            const formEl = document.getElementById('exDetailTabContentForm');
            formEl.style.display = (tab === 'form') ? 'block' : 'none';
            document.getElementById('exDetailTabContentAnatomy').style.display = (tab === 'anatomy') ? 'block' : 'none';
            document.getElementById('exDetailTabContentSteps').style.display = (tab === 'steps') ? 'block' : 'none';
            if (tab === 'form' && formEl) {
                formEl.querySelectorAll('video').forEach(v => {
                    v.muted = true;
                    v.defaultMuted = true;
                    v.playsInline = true;
                    v.play().catch(() => {});
                });
            }
        }

