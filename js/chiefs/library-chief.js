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
            if (uid === 'usr_admin' && !localStorage.getItem('celik_excl_seed_sissy_v1')) {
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
                    ex.name = EXERCISE_BILINGUAL_NAME_PATCHES[ex.id];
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
            const eqLabel = (typeof EQUIP_LABELS !== 'undefined' && EQUIP_LABELS[ex.equipment]?.label) || '';
            const syn = EXERCISE_SEARCH_SYNONYMS[ex.id] || '';
            const patchedName = EXERCISE_BILINGUAL_NAME_PATCHES[ex.id] || '';
            ex._cachedSearchHaystack = normalizeSearchTextTR(
                (ex.name || '') + ' ' +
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

        function switchLibraryExerciseMode(mode) {
            currentLibraryExerciseMode = (mode === 'cardio' || mode === 'functional') ? mode : 'fitness';
            updateLibraryModeButtons();
            renderLibraryExerciseCatalog();
        }

        function buildLibraryCatalogDOM(container, excludedIds) {
            const excludedSet = new Set(excludedIds);
            const orderedDb = [...EXERCISES_DB];
            if (currentLibraryExerciseMode === 'cardio') {
                orderedDb.sort((a, b) => (/^cond_/.test(b.id) ? 1 : 0) - (/^cond_/.test(a.id) ? 1 : 0));
            }
            let html = '';
            orderedDb.forEach(ex => {
                const isExcluded = excludedSet.has(ex.id);
                const media = getExerciseVisualMedia(ex.id, ex.category);
                const thumbImg = media.still || '';
                const clipUrl = media.clip || '';
                const eqLabel = (typeof formatExerciseEquipmentText === 'function' && formatExerciseEquipmentText(ex))
                    ? formatExerciseEquipmentText(ex)
                    : ((typeof EQUIP_LABELS !== 'undefined' && EQUIP_LABELS[ex.equipment])
                        ? EQUIP_LABELS[ex.equipment].label
                        : (ex.equipment || 'Serbest'));

                html += `
                    <div class="lib-ex-card" data-lib-ex-id="${ex.id}" style="padding:8px 10px; background:${isExcluded ? '#2A1222' : '#121024'}; border:1px solid ${isExcluded ? 'rgba(248, 113, 113, 0.45)' : 'rgba(167, 139, 250, 0.25)'}; border-radius:10px; content-visibility:auto; contain-intrinsic-size:0 58px;">
                        <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
                            <div style="display:flex; align-items:center; gap:9px; min-width:0; flex:1; cursor:pointer;" onclick="toggleLibExerciseForm('${ex.id}')">
                                <div style="width:40px; height:40px; border-radius:8px; background:#FFFFFF; color:#0F172A; overflow:hidden; flex-shrink:0; border:1px solid rgba(167, 139, 250, 0.25); display:flex; align-items:center; justify-content:center;">
                                    ${thumbImg ? `<img src="${thumbImg}" width="40" height="40" decoding="async" style="width:100%; height:100%; object-fit:contain;" alt="${escapeHTML(ex.name)}" loading="lazy">` : `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#64748B" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M6 7v10M18 7v10M3 9v6M21 9v6M6 12h12"/></svg>`}
                                </div>
                                <div style="min-width:0; flex:1;">
                                    <div style="font-size:13px; font-weight:800; color:#FFFFFF; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">
                                        ${escapeHTML(ex.name)}
                                    </div>
                                    <div style="font-size:10.5px; font-weight:700; color:${isExcluded ? '#FCA5A5' : '#CBD5E1'}; margin-top:1px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">
                                        ${escapeHTML(eqLabel)}${isExcluded ? ' • Gizli' : ''}
                                    </div>
                                </div>
                            </div>

                            <div style="display:flex; align-items:center; gap:6px; flex-shrink:0;">
                                <button type="button" class="wk-ex-i-btn" style="background:#2C2550; color:#F3E8FF; border:1px solid rgba(167, 139, 250, 0.35);" onclick="event.stopPropagation(); openExerciseQuickInfoModal('${ex.id}')" title="Hareket Bilgisi">i</button>
                                ${isExcluded ? `
                                    <button type="button" class="stitch-ex-swap-pill" style="background:#15803D; color:#FFFFFF; border-color:#15803D; padding:6px 11px; font-size:11px; font-weight:800;" onclick="event.stopPropagation(); toggleExerciseExclusionAndRefresh('${ex.id}')">
                                        Geri Al
                                    </button>
                                ` : `
                                    <button type="button" data-lib-add-btn="${ex.id}" style="background:#6D28D9; color:#FFFFFF; border:1px solid rgba(167, 139, 250, 0.45); border-radius:999px; padding:6px 12px; font-size:11.5px; font-weight:800; cursor:pointer; white-space:nowrap;" onclick="event.stopPropagation(); toggleLibraryTrayExercise('${ex.id}')">
                                        + Ekle
                                    </button>
                                `}
                            </div>
                        </div>

                        <div id="lib_form_expand_${ex.id}" data-clip="${escapeHTML(clipUrl)}" data-thumb="${escapeHTML(thumbImg)}" data-name="${escapeHTML(ex.name || '')}" style="display:none; margin-top:8px; padding-top:8px; border-top:1px solid rgba(167, 139, 250, 0.25);"></div>
                    </div>
                `;
            });
            html += `<div id="libCatalogEmptyState" style="display:none; grid-column: 1 / -1; text-align:center; padding:32px 16px; background:#121024; border-radius:12px; border:1px dashed rgba(167, 139, 250, 0.25); color:#F8FAFC;"></div>`;
            container.innerHTML = html;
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
            const p = (ex && Array.isArray(ex.primaryMuscles)) ? ex.primaryMuscles : [];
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
            const excludedIds = getUserExcludedExerciseIds();
            const excludedSet = new Set(excludedIds);

            if (excludedCountEl) {
                excludedCountEl.innerText = excludedIds.length;
            }

            if (clearBtn) {
                clearBtn.style.display = q ? 'block' : 'none';
                clearBtn.style.color = '#CBD5E1';
            }

            const cacheKey = `${currentLibraryExerciseMode}|${EXERCISES_DB.length}|${excludedIds.join(',')}`;
            if (container._libCatalogCacheKey !== cacheKey || !container.querySelector('[data-lib-ex-id]')) {
                buildLibraryCatalogDOM(container, excludedIds);
                container._libCatalogCacheKey = cacheKey;
            }

            const filtered = EXERCISES_DB.filter(ex => {
                const isExcluded = excludedSet.has(ex.id);
                const isStandaloneCardio = /^cond_/.test(String(ex.id || ''));
                const isFuncEx = typeof isFunctionalFitnessExercise === 'function'
                    ? isFunctionalFitnessExercise(ex)
                    : (Array.isArray(ex.tags) && ex.tags.includes('functional_fitness'));
                if (currentLibraryExerciseMode === 'cardio') {
                    if (!isStandaloneCardio) return false;
                } else if (currentLibraryExerciseMode === 'functional') {
                    if (isStandaloneCardio || !isFuncEx) return false;
                } else if (!q) {
                    if (isStandaloneCardio) return false;
                    if (isFuncEx && muscle !== 'functional_fitness') return false;
                }
                // Arama kutusu doluyken (q varsa) gizlenmiş egzersiz de aramayla eşleşiyorsa kullanıcıya gösterilsin (Gizli etiketiyle)
                if (!q && (showExcluded ? !isExcluded : isExcluded)) return false;

                if (equip !== 'all' && !(typeof getExerciseRequiredEquipments === 'function' ? getExerciseRequiredEquipments(ex).includes(equip) : ex.equipment === equip)) return false;

                if (muscle !== 'all') {
                    const p = ex.primaryMuscles || [];
                    const s = ex.secondaryMuscles || [];
                    const allM = [...p, ...s];

                    if (muscle === 'chest') {
                        if (!p.includes('chest')) return false;
                    } else if (muscle === 'back') {
                        if (!p.includes('back') && !p.includes('lats')) return false;
                    } else if (muscle === 'shoulders') {
                        if (!p.includes('shoulders')) return false;
                    } else if (muscle === 'legs') {
                        const legMuscles = ['quads', 'hamstrings', 'glutes', 'calves'];
                        if (!p.some(m => legMuscles.includes(m))) return false;
                    } else if (muscle === 'core') {
                        if (!p.includes('core')) return false;
                    } else if (muscle === 'arms') {
                        if (!p.some(m => ['biceps', 'triceps', 'forearms'].includes(m))) return false;
                    } else if (muscle === 'conditioning') {
                        if (ex.category !== 'conditioning' && !(ex.tags || []).includes('conditioning') && !ex.isComplex) return false;
                    } else if (muscle === 'functional_fitness') {
                        const isFunc = typeof isFunctionalFitnessExercise === 'function'
                            ? isFunctionalFitnessExercise(ex)
                            : ((ex.tags || []).includes('functional_fitness'));
                        if (!isFunc) return false;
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

            const visibleIdSet = new Set(filtered.map(ex => ex.id));
            const cards = container.children;
            for (let i = 0; i < cards.length; i++) {
                const card = cards[i];
                const exId = card.getAttribute('data-lib-ex-id');
                if (!exId) continue;
                const isVis = visibleIdSet.has(exId);
                if (card.style.display !== (isVis ? '' : 'none')) {
                    card.style.display = isVis ? '' : 'none';
                }
            }

            const emptyEl = document.getElementById('libCatalogEmptyState');
            if (emptyEl) {
                if (filtered.length === 0) {
                    emptyEl.style.display = 'block';
                    emptyEl.innerHTML = `
                        <div style="font-size:13.5px; font-weight:800; color:#FFFFFF; margin-bottom:4px;">${showExcluded ? 'Kişisel Havuzunuzdan Gizlenmiş Egzersiz Yok' : 'Aramanıza Uygun Egzersiz Bulunamadı'}</div>
                        <div style="font-size:12px; color:#CBD5E1; margin-bottom:12px;">${showExcluded ? 'Bir hareketi istemediğinizde "Gizle" butonuna basarak bu listeye alabilirsiniz.' : 'Filtreleri veya arama kelimesini değiştirerek tekrar deneyebilirsiniz.'}</div>
                        ${!showExcluded ? `<button type="button" class="btn btn-outline" style="font-size:11px; padding:6px 12px; background:#181530; color:#F3E8FF; border:1px solid rgba(167, 139, 250, 0.35);" onclick="activeLibSmartRecoveryFilter=false; document.getElementById('libExSearchInput').value=''; document.getElementById('libExMuscleFilter').value='all'; document.getElementById('libExEquipFilter').value='all'; renderLibraryExerciseCatalog();">Filtreleri Sıfırla</button>` : ''}
                    `;
                } else {
                    emptyEl.style.display = 'none';
                }
            }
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
                            <div style="width:32px; height:32px; border-radius:7px; background:${thumb ? '#FFFFFF' : '#121024'}; border:1px solid rgba(167,139,250,0.22); overflow:hidden; flex-shrink:0; display:flex; align-items:center; justify-content:center;">
                                ${thumb ? `<img src="${escapeHTML(thumb)}" alt="${escapeHTML(ex.name)}" style="width:100%; height:100%; object-fit:contain; display:block;">` : `<span style="font-size:12px; color:#C4B5FD;">•</span>`}
                            </div>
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
                        <input type="text" id="libTrayTitleInput" class="form-input" value="${escapeHTML(inputValue)}" placeholder="Program adını yazın (örn: Üst Vücut)" autocomplete="off" style="width:100%; padding:9px 12px; font-size:13.5px; font-weight:700; background:#0B0A14; color:#FFFFFF; border:1px solid rgba(167,139,250,0.35); border-radius:10px;" oninput="syncLibraryTrayTitle(this.value)">
                    </div>
                    <div style="max-height:42vh; overflow-y:auto; padding-right:2px;">
                        ${rowsHtml}
                    </div>
                    <div style="padding-top:4px;">
                        <button type="button" onclick="finishLibraryTrayAction('save')" style="width:100%; padding:11px 14px; border-radius:10px; border:1px solid rgba(167,139,250,0.5); background:linear-gradient(135deg, #7C3AED 0%, #5B21B6 100%); background-color:#6D28D9; color:#FFFFFF; font-size:13.5px; font-weight:800; cursor:pointer;">
                            Programı Kaydet
                        </button>
                    </div>
                </div>
            `;

            modal.classList.add('active');
        }

        /**
         * Finalizes the Library summary modal into starting, scheduling, or saving the program.
         */
        function finishLibraryTrayAction(mode) {
            const titleVal = (document.getElementById('libTrayTitleInput')?.value || '').trim() || 'Özel Programım';
            syncLibraryTrayTitle(titleVal);
            closeAddToProgramOptionsModal();

            if (mode === 'start' && typeof startActiveWorkoutFromCustom === 'function') {
                startActiveWorkoutFromCustom();
                return;
            }
            if (mode === 'assign_day' && typeof promptAssignStudioRoutineToDay === 'function') {
                promptAssignStudioRoutineToDay();
                return;
            }
            if (mode === 'save' && typeof saveCustomRoutineToLibrary === 'function') {
                saveCustomRoutineToLibrary();
                syncLibraryTrayTitle('Özel Programım');
                syncLibraryProgramTrayUI();
                if (typeof switchLibrarySubTab === 'function') {
                    switchLibrarySubTab('programs');
                }
            }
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

        function renderSavedProgramsPane() {
            if (typeof updateLibrarySubTabButtons === 'function') updateLibrarySubTabButtons();
            const savedListEl = document.getElementById('savedProgramsList');
            const officialListEl = document.getElementById('officialProgramsList');
            const esc = typeof escapeHTML === 'function' ? escapeHTML : (s => String(s || '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])));

            if (savedListEl) {
                const saved = typeof getUserCustomPrograms === 'function' ? getUserCustomPrograms() : [];
                if (!saved.length) {
                    savedListEl.innerHTML = `<div style="background:#121024; border:1px dashed rgba(167, 139, 250, 0.25); border-radius:10px; padding:14px; text-align:center; color:#CBD5E1; font-size:13px; font-weight:600;">Henüz kayıtlı program yok.</div>`;
                } else {
                    savedListEl.innerHTML = saved.map(prog => {
                        const titleText = esc(prog.title || 'Kayıtlı Program');
                        const exCount = Array.isArray(prog.exercises) ? prog.exercises.length : 0;
                        const dur = Number(prog.duration) > 0 ? Math.round(Number(prog.duration)) : 0;
                        const metaText = dur > 0 ? `${exCount} Hareket • ${dur} Dk` : `${exCount} Hareket`;
                        const encodedId = encodeURIComponent(String(prog.id || ''));
                        return `
                            <div style="background:#121024; border:1px solid rgba(167, 139, 250, 0.25); border-radius:12px; padding:12px 14px; margin-bottom:8px; box-shadow:0 4px 12px rgba(0,0,0,0.25);">
                                <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:8px;">
                                    <div style="min-width:0;">
                                        <div style="font-size:14px; font-weight:800; color:#FFFFFF; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${titleText}</div>
                                        <div style="font-size:12px; font-weight:600; color:#CBD5E1; margin-top:2px;">${esc(metaText)}</div>
                                    </div>
                                </div>
                                <div style="display:flex; gap:6px; flex-wrap:wrap;">
                                    <button type="button" onclick="loadSavedProgram(decodeURIComponent('${encodedId}'))" style="flex:1; min-width:76px; padding:8px 10px; font-size:12px; font-weight:800; border-radius:8px; border:1px solid rgba(167, 139, 250, 0.35); background:linear-gradient(135deg, #7C3AED 0%, #5B21B6 100%); background-color:#6D28D9; color:#FFFFFF; cursor:pointer; white-space:nowrap;">Başlat</button>
                                    <button type="button" onclick="assignSavedProgramToCalendar(decodeURIComponent('${encodedId}'))" style="flex:1; min-width:76px; padding:8px 10px; font-size:12px; font-weight:800; border-radius:8px; border:1px solid rgba(167, 139, 250, 0.35); background:#2C2550; color:#F8FAFC; cursor:pointer; white-space:nowrap;">Planla</button>
                                    <button type="button" onclick="deleteSavedProgram(decodeURIComponent('${encodedId}'))" style="padding:8px 12px; font-size:12px; font-weight:800; border-radius:8px; border:1px solid rgba(248, 113, 113, 0.4); background:#3B1219; color:#FCA5A5; cursor:pointer; white-space:nowrap;">Sil</button>
                                </div>
                            </div>
                        `;
                    }).join('');
                }
            }

            if (officialListEl) {
                const templates = [
                    { id: 'celik_kodu_day1', title: 'Çelik Kodu Gün 1', meta: '45 Dk • 6 Hareket • Omuz & Bacak Ön' },
                    { id: 'celik_kodu_day2', title: 'Çelik Kodu Gün 2', meta: '45 Dk • 6 Hareket • Sırt & Balistik Güç' },
                    { id: 'celik_kodu_day3', title: 'Çelik Kodu Gün 3', meta: '50 Dk • 5 Hareket • Kompleks & Merdiven' }
                ];
                officialListEl.innerHTML = templates.map(tpl => {
                    const encodedId = encodeURIComponent(tpl.id);
                    return `
                        <div style="background:#121024; border:1px solid rgba(167, 139, 250, 0.25); border-radius:12px; padding:12px 14px; margin-bottom:8px; display:flex; justify-content:space-between; align-items:center; gap:10px;">
                            <div style="min-width:0;">
                                <div style="font-size:14px; font-weight:800; color:#FFFFFF; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${esc(tpl.title)}</div>
                                <div style="font-size:12px; font-weight:600; color:#CBD5E1; margin-top:2px;">${esc(tpl.meta)}</div>
                            </div>
                            <button type="button" onclick="loadOfficialRoutine(decodeURIComponent('${encodedId}'))" style="padding:8px 14px; font-size:12px; font-weight:800; border-radius:8px; border:1px solid rgba(167, 139, 250, 0.35); background:linear-gradient(135deg, #7C3AED 0%, #5B21B6 100%); background-color:#6D28D9; color:#FFFFFF; cursor:pointer; white-space:nowrap; flex-shrink:0;">Aç</button>
                        </div>
                    `;
                }).join('');
            }
        }
        const renderLibraryPrograms = renderSavedProgramsPane;
        window.renderLibraryPrograms = renderSavedProgramsPane;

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
                const uid = typeof getActiveUserId === 'function' ? getActiveUserId() : null;
                const saved = typeof getUserCustomPrograms === 'function' ? getUserCustomPrograms(uid) : [];
                const found = saved.find(p => p && p.id === progId);
                if (found) {
                    const cloned = JSON.parse(JSON.stringify(found));
                    let programHealed = false;
                    if (Array.isArray(cloned.exercises) && typeof normalizeExerciseTargetSpec === 'function') {
                        cloned.exercises = cloned.exercises.map(ex => {
                            if (!ex || typeof ex !== 'object') return ex;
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
                    const uid = typeof getActiveUserId === 'function' ? getActiveUserId() : null;
                    if (typeof removeUserCustomProgram === 'function') {
                        removeUserCustomProgram(progId, uid);
                    }
                    renderLibrary();
                } catch(e) {}
            }
        }

        function loadOfficialRoutine(routineId) {
            const routines = {
                celik_kodu_day1: {
                    title: 'Çelik Kodu Gün 1: Omuz & Bacak Ön Zırhı',
                    split: 'upper_push',
                    style: 'superset',
                    duration: 45,
                    scheme: { sets: 4, reps: '8 - 10', rest: 45 },
                    exerciseIds: ['db_overhead_press', 'db_goblet_squat', 'db_reverse_lunge', 'bw_pushup', 'kb_halo', 'bw_hollow_body']
                },
                celik_kodu_day2: {
                    title: 'Çelik Kodu Gün 2: Sırt Çekiş & Balistik Güç',
                    split: 'upper_pull',
                    style: 'superset',
                    duration: 45,
                    scheme: { sets: 4, reps: '8 - 10', rest: 45 },
                    exerciseIds: ['db_saw_row', 'db_rdl', 'db_swing', 'bw_pullup', 'db_farmers_walk', 'db_russian_twist']
                },
                celik_kodu_day3: {
                    title: 'Çelik Kodu Gün 3: Kompleks & Merdiven',
                    split: 'full_body',
                    style: 'superset',
                    duration: 50,
                    scheme: { sets: 4, reps: '8 - 10', rest: 45 },
                    exerciseIds: ['db_snatch', 'db_walking_lunge', 'db_saw_row', 'db_front_squat', 'bw_burpee']
                }
            };

            const resolvedId = (typeof normalizeLegacyBuiltinProgramId === 'function' ? normalizeLegacyBuiltinProgramId(routineId) : null)
                || (typeof routineId === 'string' ? routineId.trim().replace(/^(?!celik_kodu_day)[a-z]+_[a-z]+_day([123])$/, 'celik_kodu_day$1') : routineId);
            const target = routines[resolvedId];
            if (!target) return;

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
                subTitleEl.innerHTML = `<span style="color:var(--gold); font-weight:800;">${CANVA_ICONS.crosshair} Ana: ${escapeHTML(anatomy.primary)}</span>${anatomy.secondary ? ` • <span style="color:var(--cyan); font-weight:700;">Destek: ${escapeHTML(anatomy.secondary)}</span>` : ''} • <span style="color:var(--text-secondary);">${ex.equipment ? ex.equipment.toUpperCase() : ''}</span>`;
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
            const spec = resolveExerciseBiomechanics(ex.name, ex.muscle, ex.category);
            let pMuscleLabels = '';
            let sMuscleLabels = '';

            if (spec.type === 'CONDITIONING' || spec.pFactor === 0) {
                pMuscleLabels = `<span style="background:rgba(148,163,184,0.15); color:#94a3b8; border:1px solid rgba(148,163,184,0.3); padding:3px 8px; border-radius:12px; font-size:11px; font-weight:700;">Metabolik Kondisyon (0 Set Hipertrofi)</span>`;
            } else {
                pMuscleLabels = `<span style="background:rgba(245,158,11,0.2); color:var(--gold); border:1px solid rgba(245,158,11,0.4); padding:3px 8px; border-radius:12px; font-size:11px; font-weight:800;">${spec.primary} (Ana Kas: +${spec.pFactor.toFixed(2)} Set)</span>`;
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
                    <div style="padding:24px 16px; text-align:center; background:#F8FAFC; border-radius:8px; border:1px dashed var(--border);">
                        <div style="font-weight:700; color:#0F172A; font-size:13.5px;">${escapeHTML(ex.name)}</div>
                        <div style="color:var(--text-secondary); font-size:11.5px; margin-top:4px;">Görsel form rehberi optimize ediliyor.</div>
                        <div style="margin-top:10px; display:flex; justify-content:center; gap:6px; flex-wrap:wrap;">
                            ${pMuscleLabels}
                            ${sMuscleLabels}
                        </div>
                        ${stepsHtml ? `
                            <div style="margin-top:12px; text-align:left;">
                                ${stepsHtml}
                            </div>
                        ` : ''}
                        ${ex.cue ? `<div class="cue-box" style="margin-top:12px; text-align:left;"><span class="cue-icon">!</span><span><strong>Güvenlik Uyarısı:</strong> ${escapeHTML(ex.cue)}</span></div>` : ''}
                    </div>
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

