// ==================== ODA 1: PROGRAM ÜRETİCİ ŞEFİ (generator-guard) ====================
        // ==================== WORKOUT GENERATOR ENGINE ====================
        const SPLIT_METAS = {
            full_body: { name: "Tüm Vücut", shortName: "Tüm Vücut", icon: "" },
            upper_push: { name: "Üst İtiş", shortName: "İtiş", icon: "" },
            upper_pull: { name: "Üst Çekiş", shortName: "Çekiş", icon: "" },
            lower: { name: "Alt Vücut", shortName: "Alt Vücut", icon: "" },
            upper: { name: "Tüm Üst Vücut", shortName: "Üst Vücut", icon: "" },
            core: { name: "Karın & Core", shortName: "Core", icon: "" },
            functional: { name: "Fonksiyonel & Kondisyon", shortName: "Fonksiyonel", icon: "" },
            flow_complex: { name: "Çelik Akışı (Flow Kompleks)", shortName: "Çelik Akışı", icon: "" },
            iso_chest: { name: "Göğüs", shortName: "Göğüs", icon: "" },
            iso_back: { name: "Sırt & Kanat", shortName: "Sırt", icon: "" },
            iso_shoulders: { name: "Omuz", shortName: "Omuz", icon: "" },
            iso_arms: { name: "Kol (Biceps & Triceps)", shortName: "Kol", icon: "" },
            iso_legs: { name: "Bacak & Kalça", shortName: "Bacak", icon: "" },
            iso_core: { name: "Karın & Core", shortName: "Karın", icon: "" }
        };

        const UI_DAILY_ALLOWED_SPLITS = new Set([
            'full_body', 'iso_chest', 'iso_back', 'iso_shoulders', 'iso_arms', 'iso_legs', 'iso_core'
        ]);

        function normalizeDailyUiSplits(rawSplits) {
            const arr = Array.isArray(rawSplits) ? rawSplits : (rawSplits ? [rawSplits] : []);
            const out = [];
            const add = (k) => { if (UI_DAILY_ALLOWED_SPLITS.has(k) && !out.includes(k)) out.push(k); };
            arr.forEach(s => {
                if (UI_DAILY_ALLOWED_SPLITS.has(s)) {
                    add(s);
                } else if (s === 'upper_push') {
                    ['iso_chest', 'iso_shoulders', 'iso_arms'].forEach(add);
                } else if (s === 'upper_pull') {
                    ['iso_back', 'iso_arms'].forEach(add);
                } else if (s === 'lower') {
                    ['iso_legs', 'iso_core'].forEach(add);
                } else if (s === 'upper') {
                    ['iso_chest', 'iso_back', 'iso_shoulders', 'iso_arms'].forEach(add);
                } else if (s === 'core') {
                    add('iso_core');
                }
            });
            return out.length > 0 ? out : ['full_body'];
        }
        window.normalizeDailyUiSplits = normalizeDailyUiSplits;

        function updateSelectedSplitLabel() {
            const el = document.getElementById('selectedSplitLabel');
            if (!el) return;
            if (window.aiGeneratorScope === 'flow_complex') {
                el.innerText = 'Çelik Akışı (20 Dk Dambıl Kompleksi)';
                return;
            }
            if (window.aiGeneratorScope === 'weekly') {
                const tplMap = {
                    ai_auto: 'Otomatik Haftalık Denge',
                    auto: 'Otomatik Haftalık Denge',
                    upper_lower_full: '3 Gün • Üst / Alt / Tüm Vücut',
                    fullbody_3day: '3 Gün • Tüm Vücut',
                    full_body_abc: '3 Gün • Tüm Vücut',
                    upper_lower_4day: '4 Gün • Üst / Alt',
                    flow_complex_3day: '3 Gün • Çelik Akışı'
                };
                el.innerText = tplMap[window.selectedAiWeeklyTemplate] || 'Otomatik Haftalık Denge';
                return;
            }
            if (!selectedSplits || selectedSplits.length === 0) {
                el.innerText = 'Seçilmedi';
                return;
            }
            if (selectedSplits.length === 1) {
                const s = selectedSplits[0];
                const meta = SPLIT_METAS[s] || { name: s, icon: "" };
                el.innerText = meta.name;
            } else {
                const names = selectedSplits.map(s => {
                    const m = SPLIT_METAS[s];
                    return m ? (m.shortName || m.name) : s;
                });
                el.innerText = names.join(' + ');
            }
        }

        function updateSelectedEquipLabel() {
            const el = document.getElementById('selectedEquipLabel');
            if (!el) return;
            const names = {
                dumbbell: 'Dambıl',
                bench: 'Sehpa',
                kettlebell: 'Kettlebell',
                barbell: 'Bar',
                plate: 'Plaka',
                pullup_bar: 'Barfiks Barı',
                dips_bar: 'Dips Barı',
                machine: 'Makine',
                mini_band: 'Kısa Bant',
                resistance_band: 'Uzun Bant',
                bodyweight: 'Vücut Ağ.'
            };
            const labels = selectedEquipments.map(e => names[e] || e);
            if (labels.length === ALL_EQUIPMENT_KEYS.length) {
                el.innerText = 'Tüm Ekipmanlar (' + labels.length + ' Seçili)';
            } else if (labels.length === 0) {
                el.innerText = 'Seçilmedi';
            } else if (labels.length === 1) {
                el.innerText = labels[0];
            } else {
                el.innerText = `${labels.join(', ')} (${labels.length} Seçili)`;
            }
            if (typeof syncAiCoachContextUI === 'function') syncAiCoachContextUI();
        }

        function normalizeLegacyWorkoutStyle(rawStyle) {
            const s = String(rawStyle || '').trim();
            if (!s) return 'superset';
            const pacedMatch = s.match(/^[a-z]+_(strength|hypertrophy|conditioning)$/i);
            if (pacedMatch) return 'paced_' + pacedMatch[1].toLowerCase();
            if (s === 'paced' || (/^em/i.test(s) && /om$/i.test(s) && s.length === 4)) return 'paced';
            return s;
        }
        window.normalizeLegacyWorkoutStyle = normalizeLegacyWorkoutStyle;

        const STYLE_DESCRIPTIONS = {
            superset: 'Ana bileşik hareketler düz set, destek hareketler ikişerli süperset (dinlenmesiz peş peşe) kurulur.',
            complex: 'Ekipmanı bırakmadan tüm istasyonları peş peşe uygular, tur sonunda tam dinlenirsin.',
            superset_light: 'Programın çoğu düz set ilerler; yalnızca son iki hareket kapanış süperseti olarak eşleşir.',
            superset_intense: 'Tüm hareketler ikişerli süperset blokları halinde eşleştirilir; süre kısa, tempo yüksektir.',
            straight: 'Her hareketin tüm setleri tam dinlenmeyle bitirilir, sonra sıradaki harekete geçilir.',
            paced_strength: 'Her dakika başı yeni set başlar: yüksek yükle 1–3 patlayıcı tekrar, kalan ~45 sn dinlenme.',
            paced_hypertrophy: 'Her dakika başı yeni set başlar: orta-yüksek yükle 6–10 kontrollü tekrar, kalan ~30 sn dinlenme.',
            paced_conditioning: 'Her dakika başı yeni set başlar: hafif-orta yükle 10–12 hızlı tekrar, kalan ~20–25 sn dinlenme.'
        };

        function updateSelectedParamLabel() {
            const el = document.getElementById('selectedParamLabel');
            const styleEl = document.getElementById('paramStyle');
            const goalEl = document.getElementById('paramGoal');
            const durEl = document.getElementById('paramDuration');
            const styleDescEl = document.getElementById('paramStyleDesc');
            const goalGroup = goalEl ? goalEl.closest('.param-group') : null;
            const normalizedStyle = styleEl ? normalizeLegacyWorkoutStyle(styleEl.value) : '';
            if (styleEl && normalizedStyle && styleEl.value !== normalizedStyle && Array.from(styleEl.options || []).some(o => o.value === normalizedStyle)) {
                styleEl.value = normalizedStyle;
            }
            if (styleDescEl) {
                styleDescEl.textContent = STYLE_DESCRIPTIONS[normalizedStyle] || STYLE_DESCRIPTIONS.superset;
            }
            const pacedGoalMap = {
                paced_strength: 'strength',
                paced_hypertrophy: 'hypertrophy',
                paced_conditioning: 'endurance'
            };
            const isSplitPaced = Boolean(normalizedStyle && pacedGoalMap[normalizedStyle]);
            if (isSplitPaced) {
                if (goalEl) goalEl.value = pacedGoalMap[normalizedStyle];
                if (goalGroup) goalGroup.style.display = 'none';
                if (styleEl && styleEl.dataset) styleEl.dataset.prevWasPaced = '1';
            } else {
                if (styleEl && styleEl.dataset && styleEl.dataset.prevWasPaced === '1') {
                    delete styleEl.dataset.prevWasPaced;
                }
                if (goalGroup) goalGroup.style.display = '';
            }

            if (durEl) {
                document.querySelectorAll('#genDurationQuickGrid .gen-dur-pill').forEach(btn => {
                    const match = btn.getAttribute('data-dur') === String(durEl.value);
                    btn.classList.toggle('active', match);
                    btn.setAttribute('aria-pressed', match ? 'true' : 'false');
                });
            }

            if (!el) return;
            const styleTxt = (styleEl && styleEl.options && styleEl.options[styleEl.selectedIndex])
                ? styleEl.options[styleEl.selectedIndex].text.replace(/^[^\w\sÇĞİÖŞÜçğıöşü]*\s*/, '').split('(')[0].trim()
                : 'Orta Süperset';
            const durTxt = durEl ? (durEl.value === 'unlimited' ? 'Süresiz' : durEl.value + ' Dk') : '45 Dk';

            el.innerText = `${styleTxt} • ${durTxt}`;
        }

        function setGeneratorDurationQuick(val) {
            const cleanDur = String(val || '45');
            const durEl = document.getElementById('paramDuration');
            if (durEl) durEl.value = cleanDur;
            document.querySelectorAll('#genDurationQuickGrid .gen-dur-pill').forEach(btn => {
                const match = btn.getAttribute('data-dur') === cleanDur;
                btn.classList.toggle('active', match);
                btn.setAttribute('aria-pressed', match ? 'true' : 'false');
            });
            if (window.aiGeneratorScope === 'flow_complex' && cleanDur !== '20' && typeof setAiGeneratorScope === 'function') {
                setAiGeneratorScope('single');
            }
            updateSelectedParamLabel();
            if (typeof syncAiCoachContextUI === 'function') syncAiCoachContextUI();
        }
        window.setGeneratorDurationQuick = setGeneratorDurationQuick;

        function openExerciseTimingEditorModal(focusExId = null) {
            const modal = document.getElementById('exerciseTimingEditorModal');
            if (!modal) return;
            const searchEl = document.getElementById('timingEditorSearchInput');
            if (focusExId && searchEl) {
                const found = (typeof EXERCISES_DB !== 'undefined' && Array.isArray(EXERCISES_DB))
                    ? EXERCISES_DB.find(e => e.id === focusExId)
                    : null;
                searchEl.value = found ? found.name : '';
            }
            renderExerciseTimingEditorRows();
            modal.classList.add('active');
            const listEl = document.getElementById('exerciseTimingEditorList');
            if (listEl) listEl.scrollTop = 0;
        }
        window.openExerciseTimingEditorModal = openExerciseTimingEditorModal;

        function closeExerciseTimingEditorModal() {
            const modal = document.getElementById('exerciseTimingEditorModal');
            if (modal) modal.classList.remove('active');
        }
        window.closeExerciseTimingEditorModal = closeExerciseTimingEditorModal;

        function renderExerciseTimingEditorRows() {
            const listEl = document.getElementById('exerciseTimingEditorList');
            const summaryEl = document.getElementById('exerciseTimingEditorSummary');
            if (!listEl || typeof EXERCISES_DB === 'undefined' || !Array.isArray(EXERCISES_DB)) return;
            const q = (document.getElementById('timingEditorSearchInput')?.value || '').trim().toLowerCase();
            const filterVal = document.getElementById('timingEditorFilterSelect')?.value || 'all';
            const exclSet = (typeof DURATION_EXCLUDED_CARDIO_IDS !== 'undefined') ? DURATION_EXCLUDED_CARDIO_IDS : new Set(['cond_indoor_row', 'cond_walking', 'cond_running']);

            const eligible = EXERCISES_DB.filter(ex => ex && !exclSet.has(ex.id));
            let editedTotal = 0;
            const rows = eligible.map(ex => {
                const prof = (typeof getExerciseBiomechTimingProfile === 'function')
                    ? getExerciseBiomechTimingProfile(ex)
                    : { group: '', mode: 'reps', repSec: 3.5, defaultReps: 12, sideMultiplier: 1, setupSec: 9, oneSetTotalSec: 51, isModified: false };
                if (prof.isModified) editedTotal++;
                return { ex, prof };
            });

            if (summaryEl) {
                summaryEl.textContent = `${eligible.length} hareket • ${editedTotal} düzenlenmiş kayıt`;
            }

            const filtered = rows.filter(({ ex, prof }) => {
                if (q) {
                    const hay = `${ex.name || ''} ${ex.muscle || ''} ${ex.equipment || ''} ${prof.group || ''}`.toLowerCase();
                    if (!hay.includes(q)) return false;
                }
                if (filterVal === 'edited') return prof.isModified;
                if (filterVal === 'unilateral') return prof.sideMultiplier > 1;
                if (filterVal === 'complex') return Boolean(ex.isComplex);
                if (filterVal === 'timed') return prof.mode === 'time_sec';
                return true;
            });

            listEl.innerHTML = filtered.map(({ ex, prof }) => {
                const encId = encodeURIComponent(ex.id);
                const badgeId = `timingModalTotal_${ex.id}`;
                return `
                    <div class="timing-row-card ${prof.isModified ? 'is-edited' : ''}" data-timing-ex="${escapeHTML(ex.id)}">
                        <div style="display:flex; align-items:center; justify-content:space-between; gap:8px;">
                            <div style="min-width:0;">
                                <div style="font-size:13px; font-weight:800; color:#FFFFFF; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${escapeHTML(ex.name)}</div>
                                <div style="font-size:11px; color:#94A3B8;">${escapeHTML(ex.muscle || '')} • ${escapeHTML(prof.group || '')}</div>
                            </div>
                            <span id="${escapeHTML(badgeId)}" style="font-size:12px; font-weight:800; color:#DDD6FE; white-space:nowrap;">1 Set: ${prof.oneSetTotalSec} sn</span>
                        </div>
                        <div class="timing-row-grid">
                            <label style="display:flex; flex-direction:column; gap:2px; font-size:10.5px; color:#94A3B8; font-weight:700;">
                                <span>1 Yapış (sn)</span>
                                <input type="number" class="timing-modal-input" step="0.5" min="0.5" value="${prof.repSec}" ${prof.mode === 'time_sec' ? 'disabled' : ''} onchange="handleInlineTimingEdit(decodeURIComponent('${encId}'), 'repSec', this.value, decodeURIComponent('${encodeURIComponent(badgeId)}'))">
                            </label>
                            <label style="display:flex; flex-direction:column; gap:2px; font-size:10.5px; color:#94A3B8; font-weight:700;">
                                <span>${prof.mode === 'time_sec' ? 'Süre (sn)' : 'Tekrar'}</span>
                                <input type="number" class="timing-modal-input" step="1" min="1" value="${prof.defaultReps}" onchange="handleInlineTimingEdit(decodeURIComponent('${encId}'), 'defaultReps', this.value, decodeURIComponent('${encodeURIComponent(badgeId)}'))">
                            </label>
                            <label style="display:flex; flex-direction:column; gap:2px; font-size:10.5px; color:#94A3B8; font-weight:700;">
                                <span>Yön Çarpanı</span>
                                <select class="timing-modal-select" onchange="handleInlineTimingEdit(decodeURIComponent('${encId}'), 'sideMultiplier', this.value, decodeURIComponent('${encodeURIComponent(badgeId)}'))">
                                    <option value="1" ${prof.sideMultiplier === 1 ? 'selected' : ''}>Tek Yön (×1)</option>
                                    <option value="1.5" ${prof.sideMultiplier === 1.5 ? 'selected' : ''}>Sıralı (×1.5)</option>
                                    <option value="2" ${prof.sideMultiplier === 2 ? 'selected' : ''}>Sağ+Sol (×2)</option>
                                </select>
                            </label>
                            <label style="display:flex; flex-direction:column; gap:2px; font-size:10.5px; color:#94A3B8; font-weight:700;">
                                <span>Hazırlık (sn)</span>
                                <input type="number" class="timing-modal-input" step="1" min="0" value="${prof.setupSec}" onchange="handleInlineTimingEdit(decodeURIComponent('${encId}'), 'setupSec', this.value, decodeURIComponent('${encodeURIComponent(badgeId)}'))">
                            </label>
                        </div>
                    </div>
                `;
            }).join('') || '<div style="text-align:center; color:#94A3B8; padding:24px;">Eşleşen hareket bulunamadı.</div>';
        }
        window.renderExerciseTimingEditorRows = renderExerciseTimingEditorRows;

        function handleInlineTimingEdit(exId, field, rawVal, badgeId = null) {
            const num = Number(rawVal);
            if (!Number.isFinite(num) || num < 0 || typeof setUserExerciseTimingOverride !== 'function') return;
            setUserExerciseTimingOverride(exId, { [field]: num });
            const prof = typeof getExerciseBiomechTimingProfile === 'function' ? getExerciseBiomechTimingProfile(exId) : null;
            if (prof && badgeId) {
                const badgeEl = document.getElementById(badgeId);
                if (badgeEl) badgeEl.textContent = `1 Set: ${prof.oneSetTotalSec} sn`;
            }
            const cardEl = document.querySelector(`.timing-row-card[data-timing-ex="${CSS && CSS.escape ? CSS.escape(exId) : exId}"]`);
            if (cardEl && prof) cardEl.classList.toggle('is-edited', Boolean(prof.isModified));

            if (currentGeneratedWorkout && Array.isArray(currentGeneratedWorkout.exercises) && typeof estimateWorkoutMainDurationSec === 'function') {
                const est = estimateWorkoutMainDurationSec(currentGeneratedWorkout.exercises, currentGeneratedWorkout.style || 'superset', currentGeneratedWorkout.scheme);
                currentGeneratedWorkout.estimatedDurationMin = est.totalMinutes;
                currentGeneratedWorkout.estimatedDurationSec = est.totalSec;
                currentGeneratedWorkout.estimatedTotalSets = est.totalSets;
                if (currentGeneratedWorkout.requestedDuration === 'unlimited') {
                    currentGeneratedWorkout.duration = est.totalMinutes;
                }
                if (typeof persistLastGeneratedWorkout === 'function') {
                    try { persistLastGeneratedWorkout(currentGeneratedWorkout); } catch (e) {}
                }
            }
            if (typeof showToast === 'function') showToast('Hareket süresi güncellendi.');
        }
        window.handleInlineTimingEdit = handleInlineTimingEdit;

        function applyGlobalDefaultRepsInModal() {
            const inp = document.getElementById('timingModalGlobalRepsInput');
            const val = Math.max(1, Math.min(50, Math.round(Number(inp ? inp.value : 12) || 12)));
            if (inp) inp.value = String(val);
            if (typeof EXERCISES_DB !== 'undefined' && Array.isArray(EXERCISES_DB) && typeof setUserExerciseTimingOverride === 'function') {
                const exclSet = (typeof DURATION_EXCLUDED_CARDIO_IDS !== 'undefined') ? DURATION_EXCLUDED_CARDIO_IDS : new Set();
                EXERCISES_DB.forEach(ex => {
                    if (!ex || exclSet.has(ex.id)) return;
                    const prof = typeof getExerciseBiomechTimingProfile === 'function' ? getExerciseBiomechTimingProfile(ex) : null;
                    if (prof && prof.mode === 'reps') {
                        setUserExerciseTimingOverride(ex.id, { defaultReps: val });
                    }
                });
            }
            renderExerciseTimingEditorRows();
            if (typeof showToast === 'function') showToast(`Tüm tekrarlı hareketler ${val} tekrar olarak güncellendi.`);
        }
        window.applyGlobalDefaultRepsInModal = applyGlobalDefaultRepsInModal;

        function resetAllExerciseTimingsInModal() {
            if (typeof resetUserExerciseTimingOverrides === 'function') {
                resetUserExerciseTimingOverrides(null);
            }
            const inp = document.getElementById('timingModalGlobalRepsInput');
            if (inp) inp.value = '12';
            renderExerciseTimingEditorRows();
            if (typeof showToast === 'function') showToast('Tüm hareket süreleri varsayılana döndürüldü.');
        }
        window.resetAllExerciseTimingsInModal = resetAllExerciseTimingsInModal;

        function toggleGenAdvancedAccordion(forceOpen) {
            const body = document.getElementById('genAdvancedAccordionBody');
            const arrow = document.getElementById('genAdvancedAccordionArrow');
            const btn = document.getElementById('btnToggleGenAdvanced');
            if (!body) return;
            const isOpen = body.style.display !== 'none';
            const shouldOpen = (typeof forceOpen === 'boolean') ? forceOpen : !isOpen;
            body.style.display = shouldOpen ? 'block' : 'none';
            if (arrow) arrow.textContent = shouldOpen ? '▲ Kapat' : '▼ Aç';
            if (btn) btn.setAttribute('aria-expanded', shouldOpen ? 'true' : 'false');
        }
        window.toggleGenAdvancedAccordion = toggleGenAdvancedAccordion;

        function toggleGenSection(sectionId) {
            const sec = document.getElementById(sectionId);
            const arrow = document.getElementById(sectionId.replace('Section', 'PickerArrow'));
            if (!sec) return;
            const isOpen = sec.classList.contains('mobile-open');
            sec.classList.toggle('mobile-open', !isOpen);
            if (arrow) arrow.classList.toggle('arrow-up', !isOpen);
        }

        function closeGenSection(sectionId) {
            const sec = document.getElementById(sectionId);
            const arrow = document.getElementById(sectionId.replace('Section', 'PickerArrow'));
            if (sec) sec.classList.remove('mobile-open');
            if (arrow) arrow.classList.remove('arrow-up');
        }

        function renderSplitCards() {
            document.querySelectorAll('#splitGrid .split-card').forEach(card => {
                const splitKey = card.getAttribute('data-split-key') || (() => {
                    const onclickVal = card.getAttribute('onclick') || '';
                    const match = onclickVal.match(/'([^']+)'/);
                    return match ? match[1] : '';
                })();
                if (splitKey) {
                    const isSelected = selectedSplits.includes(splitKey);
                    card.classList.toggle('selected', isSelected);
                }
            });
            document.querySelectorAll('#isoMuscleGrid .iso-muscle-chip').forEach(chip => {
                const isoKey = chip.getAttribute('data-iso-key');
                if (isoKey) {
                    const isSelected = selectedSplits.includes(isoKey);
                    chip.classList.toggle('selected', isSelected);
                    chip.classList.toggle('active', isSelected);
                    chip.setAttribute('aria-pressed', isSelected ? 'true' : 'false');
                }
            });
        }

        function toggleSplit(split) {
            // Bölge şablonu seçildiğinde izole kas seçimlerini temizle
            selectedSplits = selectedSplits.filter(s => !String(s).startsWith('iso_'));

            if (split === 'flow_complex') {
                selectedSplits = ['flow_complex'];
                selectedSplit = 'flow_complex';
                const styleEl = document.getElementById('paramStyle');
                const durEl = document.getElementById('paramDuration');
                if (styleEl) styleEl.value = 'complex';
                if (durEl) durEl.value = '20';
                if (typeof updateSelectedParamLabel === 'function') updateSelectedParamLabel();
                renderSplitCards();
                updateSelectedSplitLabel();
                return;
            }

            // Normal bir bölge seçildiğinde flow_complex'i kaldır ve günlük UI yalnızca full_body kabul etsin
            selectedSplits = ['full_body'];
            selectedSplit = 'full_body';
            renderSplitCards();
            updateSelectedSplitLabel();
        }

        function toggleIsolatedMuscle(isoKey) {
            if (!isoKey) return;
            // İzole kas seçildiğinde genel bölge şablonlarını (Tüm Vücut / İtiş / Çekiş / Alt Vücut) devre dışı bırak
            const currentIso = selectedSplits.filter(s => String(s).startsWith('iso_'));
            const idx = currentIso.indexOf(isoKey);
            if (idx > -1) {
                currentIso.splice(idx, 1);
            } else {
                currentIso.push(isoKey);
            }
            selectedSplits = currentIso.length > 0 ? currentIso : ['full_body'];
            selectedSplit = selectedSplits[0] || 'full_body';
            renderSplitCards();
            updateSelectedSplitLabel();
        }
        window.toggleIsolatedMuscle = toggleIsolatedMuscle;

        function selectSplit(split) {
            if (Array.isArray(split)) {
                selectedSplits = split.length > 0 ? split : ['full_body'];
            } else if (typeof split === 'string') {
                selectedSplits = [split];
            }
            selectedSplit = selectedSplits[0] || 'full_body';
            if (selectedSplit === 'flow_complex') {
                const styleEl = document.getElementById('paramStyle');
                const durEl = document.getElementById('paramDuration');
                if (styleEl) styleEl.value = 'complex';
                if (durEl) durEl.value = '20';
                if (typeof updateSelectedParamLabel === 'function') updateSelectedParamLabel();
            }
            renderSplitCards();
            updateSelectedSplitLabel();
        }

        window.toggleGenSection = toggleGenSection;
        window.closeGenSection = closeGenSection;
        window.updateSelectedParamLabel = updateSelectedParamLabel;
        window.toggleSplit = toggleSplit;
        window.selectSplit = selectSplit;
        window.renderSplitCards = renderSplitCards;

        function toggleEquip(eq) {
            const idx = selectedEquipments.indexOf(eq);
            if (idx > -1) {
                if (selectedEquipments.length === 1) {
                    alert("En az bir ekipman seçili olmalıdır!");
                    return;
                }
                selectedEquipments.splice(idx, 1);
            } else {
                selectedEquipments.push(eq);
            }
            renderEquipChips();
            updateSelectedEquipLabel();
            if (typeof renderStudioOwnedEquipChips === 'function') renderStudioOwnedEquipChips();
            if (typeof renderCustomRoutine === 'function') renderCustomRoutine();
            if (typeof renderStudioExerciseCatalog === 'function') renderStudioExerciseCatalog();
        }
        window.toggleEquip = toggleEquip;

        function setQuickEquip(type) {
            if (type === 'all') {
                selectedEquipments = [...ALL_EQUIPMENT_KEYS];
            } else if (type === 'db_only') {
                selectedEquipments = ['dumbbell'];
            } else if (type === 'db_kb_bw') {
                selectedEquipments = ['dumbbell', 'bench', 'kettlebell', 'bodyweight'];
            } else if (type === 'bw_only') {
                selectedEquipments = ['bodyweight'];
            }
            renderEquipChips();
            updateSelectedEquipLabel();
            if (typeof renderStudioOwnedEquipChips === 'function') renderStudioOwnedEquipChips();
            if (typeof renderCustomRoutine === 'function') renderCustomRoutine();
            if (typeof renderStudioExerciseCatalog === 'function') renderStudioExerciseCatalog();
        }
        window.toggleEquip = toggleEquip;

        function renderEquipChips() {
            const chips = document.querySelectorAll('#equipChipsWrap .equip-chip');
            chips.forEach(chip => {
                const match = chip.getAttribute('onclick').match(/'([^']+)'/);
                if (match) {
                    chip.classList.toggle('selected', selectedEquipments.includes(match[1]));
                }
            });
            updateSelectedEquipLabel();
        }

        window.showPacedRoundInfoModal = function(rawStyle) {
            const style = normalizeLegacyWorkoutStyle(rawStyle);
            const infoMap = {
                paced_strength: {
                    title: 'Güç Odaklı',
                    items: [
                        '• Ağırlık: Normalden yüksek (%75–85)',
                        '• Tekrar: 1–3 patlayıcı tekrar (15 sn iş)',
                        '• Dinlenme: Kalan ~45 sn tam dinlenme',
                        '• Amaç: Formu bozmadan maksimum güç üretmek'
                    ]
                },
                paced_hypertrophy: {
                    title: 'Kas Gelişimi',
                    items: [
                        '• Ağırlık: Orta-yüksek (%60–75)',
                        '• Tekrar: 6–10 kontrollü tekrar (30 sn iş)',
                        '• Dinlenme: Kalan ~30 sn aktif toparlanma',
                        '• Amaç: Kas yanmasını ve hacmi yüksek tutmak'
                    ]
                },
                paced_conditioning: {
                    title: 'Nabız ve Kondisyon',
                    items: [
                        '• Ağırlık: Vücut ağırlığı veya hafif-orta yük',
                        '• Tekrar: 10–12 hızlı tekrar (35–40 sn iş)',
                        '• Dinlenme: Kalan ~20–25 sn kısa dinlenme',
                        '• Amaç: Nabzı yüksek tutup kondisyon artırmak'
                    ]
                }
            };
            const data = infoMap[style] || infoMap.paced_conditioning;
            const existing = document.getElementById('pacedRoundInfoModal');
            if (existing) existing.remove();
            const overlay = document.createElement('div');
            overlay.id = 'pacedRoundInfoModal';
            overlay.style.cssText = 'position:fixed;inset:0;background:rgba(2,6,23,0.75);z-index:9999;display:flex;align-items:center;justify-content:center;padding:16px;';
            overlay.onclick = (e) => { if (e.target === overlay) overlay.remove(); };
            overlay.innerHTML = `
                <div style="background:#181530;color:#F8FAFC;border:1px solid rgba(167,139,250,0.35);border-radius:14px;max-width:340px;width:100%;padding:16px;box-shadow:0 16px 40px rgba(0,0,0,0.5);">
                    <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:10px;">
                        <strong style="font-size:15px;color:#DDD6FE;">${data.title}</strong>
                        <button type="button" onclick="document.getElementById('pacedRoundInfoModal').remove()" style="background:transparent;border:none;color:#CBD5E1;font-size:18px;cursor:pointer;line-height:1;">✕</button>
                    </div>
                    <div style="font-size:13px;line-height:1.6;color:#E2E8F0;">
                        ${data.items.map(line => `<div>${line}</div>`).join('')}
                    </div>
                </div>`;
            document.body.appendChild(overlay);
        };

        function getRepAndRestScheme(goal, rawStyle) {
            const style = normalizeLegacyWorkoutStyle(rawStyle);
            if (style === 'paced_strength') {
                return { sets: 4, reps: '1 - 3', rest: 45, straightRest: 45, supersetRest: 45 };
            } else if (style === 'paced_hypertrophy') {
                return { sets: 4, reps: '6 - 10', rest: 30, straightRest: 30, supersetRest: 30 };
            } else if (style === 'paced_conditioning' || style === 'paced') {
                return { sets: 4, reps: '10 - 12', rest: 25, straightRest: 25, supersetRest: 25 };
            }
            if (goal === 'strength') {
                return { sets: 4, reps: '4 - 6', rest: 90, straightRest: 90, supersetRest: 60 };
            } else if (goal === 'endurance') {
                return { sets: 3, reps: '12 - 15', rest: 30, straightRest: 45, supersetRest: 30 };
            } else {
                if (style === 'superset') {
                    return { sets: 3, reps: '12', rest: 60, straightRest: 90, supersetRest: 45 };
                } else if (style === 'superset_light') {
                    return { sets: 3, reps: '12', rest: 75, straightRest: 90, supersetRest: 45 };
                } else if (style === 'superset_intense') {
                    return { sets: 3, reps: '12', rest: 45, straightRest: 60, supersetRest: 45 };
                } else if (style === 'paced') {
                    return { sets: 4, reps: '10 - 12', rest: 30, straightRest: 30, supersetRest: 30 };
                } else if (style === 'complex' || style === 'flow') {
                    return { sets: 4, reps: '6 - 8', rest: 90, straightRest: 90, supersetRest: 0 };
                }
                return { sets: 3, reps: '12', rest: 75, straightRest: 75, supersetRest: 60 };
            }
        }

                // ==================== OPENGYM MEDYA KATALOĞU (95 ONAYLI HAREKET) ====================
        
        // ==================== EVRENSEL GÖRSEL MEDYA ÇÖZÜMLEYİCİ ====================
        function getExerciseVisualMedia(exId, category) {
            const opengym = (typeof OPENGYM_GLOBAL_CATALOG !== 'undefined' && OPENGYM_GLOBAL_CATALOG) ? OPENGYM_GLOBAL_CATALOG[exId] : null;
            const guide = (typeof exerciseGuideMap !== 'undefined' && exerciseGuideMap[exId]) || 
                          (typeof window !== 'undefined' && window.exerciseGuideMap && window.exerciseGuideMap[exId]) || null;
            let diagram = null;
            if (typeof EXERCISES_DB !== 'undefined' && Array.isArray(EXERCISES_DB)) {
                const ex = EXERCISES_DB.find(e => e.id === exId);
                if (ex && ex.diagram) diagram = ex.diagram;
            }
            const fallbackVisual = (guide && guide.form) ? guide.form : (diagram || null);
            return {
                clip: opengym ? opengym.clip : null,
                still: opengym ? opengym.still : fallbackVisual,
                form: fallbackVisual || (opengym ? opengym.still : null),
                anatomi: (guide && guide.anatomi) ? guide.anatomi : null,
                hasVideo: !!opengym
            };
        }
    
        window.OPENGYM_GLOBAL_CATALOG = {
            'db_bench_press': { id: '0289', name: "Dambıl Bench Press", clip: 'assets/opengym/clips/0289.mp4', still: 'assets/opengym/stills/0289.webp' },
            'db_incline_press': { id: '0314', name: "Incline Dambıl Press", clip: 'assets/opengym/clips/0314.mp4', still: 'assets/opengym/stills/0314.webp' },
            'db_floor_press': { id: '3668', name: "Dambıl Floor Press", clip: 'assets/opengym/clips/3668.mp4', still: 'assets/opengym/stills/3668.webp' },
            'db_overhead_press': { id: '0405', name: "Oturarak Dambıl Omuz Presi (Seated)", clip: 'assets/opengym/clips/0405.mp4', still: 'assets/opengym/stills/0405.webp' },
            'db_standing_overhead_press': { id: '0426', name: "Ayakta Dambıl Omuz Presi (Standing)", clip: 'assets/opengym/clips/0426.mp4', still: 'assets/opengym/stills/0426.webp' },
            'db_arnold_press': { id: '2137', name: "Arnold Press", clip: 'assets/opengym/clips/2137.mp4', still: 'assets/opengym/stills/2137.webp' },
            'db_lateral_raise': { id: '0334', name: "Dambıl Lateral Raise", clip: 'assets/opengym/clips/0334.mp4', still: 'assets/opengym/stills/0334.webp' },
            'db_triceps_overhead': { id: '2188', name: "Dambıl Başüstü Triceps", clip: 'assets/opengym/clips/2188.mp4', still: 'assets/opengym/stills/2188.webp' },
            'db_skullcrusher': { id: '2589', name: "Dambıl Skullcrusher", clip: 'assets/opengym/clips/2589.mp4', still: 'assets/opengym/stills/2589.webp' },
            'db_goblet_squat': { id: '4816', name: "Dambıl Goblet Squat", clip: 'assets/opengym/clips/4816.mp4', still: 'assets/opengym/stills/4816.webp' },
            'db_front_squat': { id: '1760', name: "Çift Dambıl Ön Squat (Front Squat)", clip: 'assets/opengym/clips/1760.mp4', still: 'assets/opengym/stills/1760.webp' },
            'db_bulgarian_squat': { id: '7590', name: "Bulgar Split Squat", clip: 'assets/opengym/clips/7590.mp4', still: 'assets/opengym/stills/7590.webp' },
            'db_walking_lunge': { id: '4295', name: "Walking Lunge", clip: 'assets/opengym/clips/4295.mp4', still: 'assets/opengym/stills/4295.webp' },
            'db_reverse_lunge': { id: '0381', name: "Reverse Lunge", clip: 'assets/opengym/clips/0381.mp4', still: 'assets/opengym/stills/0381.webp' },
            'db_rdl': { id: '1459', name: "Dambıl RDL", clip: 'assets/opengym/clips/1459.mp4', still: 'assets/opengym/stills/1459.webp' },
            'db_single_leg_rdl': { id: '1757', name: "Tek Bacak RDL", clip: 'assets/opengym/clips/1757.mp4', still: 'assets/opengym/stills/1757.webp' },
            'db_saw_row': { id: '0292', name: "Dambıl Saw Row", clip: 'assets/opengym/clips/0292.mp4', still: 'assets/opengym/stills/0292.webp' },
            'db_chest_supported_row': { id: '0293', name: "Eğilerek Dambıl Row", clip: 'assets/opengym/clips/0293.mp4', still: 'assets/opengym/stills/0293.webp' },
            'db_renegade_row': { id: '2980', name: "Renegade Row", clip: 'assets/opengym/clips/2980.mp4', still: 'assets/opengym/stills/2980.webp' },
            'db_pullover': { id: '0375', name: "Dambıl Pullover", clip: 'assets/opengym/clips/0375.mp4', still: 'assets/opengym/stills/0375.webp' },
            'db_hammer_curl': { id: '0313', name: "Dambıl Hammer Curl", clip: 'assets/opengym/clips/0313.mp4', still: 'assets/opengym/stills/0313.webp' },
            'db_incline_curl': { id: '0317', name: "Incline Dambıl Curl", clip: 'assets/opengym/clips/0317.mp4', still: 'assets/opengym/stills/0317.webp' },
            'db_farmers_walk': { id: '2917', name: "Dambıl Çiftçi Yürüyüşü (Farmer's Walk)", clip: 'assets/opengym/clips/2917.mp4', still: 'assets/opengym/stills/2917.webp' },
            'db_russian_twist': { id: '3449', name: "Dambıl Russian Twist", clip: 'assets/opengym/clips/3449.mp4', still: 'assets/opengym/stills/3449.webp' },
            'db_snatch': { id: '3888', name: "Dambıl Snatch", clip: 'assets/opengym/clips/3888.mp4', still: 'assets/opengym/stills/3888.webp' },
            'db_swing': { id: '3368', name: "Dambıl Swing", clip: 'assets/opengym/clips/3368.mp4', still: 'assets/opengym/stills/3368.webp' },
            'db_alt_dumbbell_swing': { id: 'db_alt_dumbbell_swing', name: "El Değiştirmeli Tek Kol Dambıl Swing", clip: 'assets/opengym/clips/db_alt_dumbbell_swing.mp4', still: 'assets/opengym/stills/db_alt_dumbbell_swing.webp' },
            'db_front_squat_knee_drive': { id: 'db_front_squat_knee_drive', name: "Dambıl Ön Squat & Diz Çekiş", clip: 'assets/opengym/clips/db_front_squat_knee_drive.mp4', still: 'assets/opengym/stills/db_front_squat_knee_drive.webp' },
            'db_reverse_lunge_overhead_arc': { id: 'db_reverse_lunge_overhead_arc', name: "Dambıl Reverse Lunge & Başüstü Açış", clip: 'assets/opengym/clips/db_reverse_lunge_overhead_arc.mp4', still: 'assets/opengym/stills/db_reverse_lunge_overhead_arc.webp' },
            'db_hang_clean_to_squat': { id: 'db_hang_clean_to_squat', name: "Dambıl Hang Squat Clean", clip: 'assets/opengym/clips/db_hang_clean_to_squat.mp4', still: 'assets/opengym/stills/db_hang_clean_to_squat.webp' },
            'db_reverse_lunge_bicep_curl': { id: 'db_reverse_lunge_bicep_curl', name: "Dambıl Reverse Lunge & Biceps Curl", clip: 'assets/opengym/clips/db_reverse_lunge_bicep_curl.mp4', still: 'assets/opengym/stills/db_reverse_lunge_bicep_curl.webp' },
            'db_split_clean_push_press': { id: 'db_split_clean_push_press', name: "Dambıl Split Lunge Clean & Pres", clip: 'assets/opengym/clips/db_split_clean_push_press.mp4', still: 'assets/opengym/stills/db_split_clean_push_press.webp' },
            'kb_swing': { id: '0549', name: "Kettlebell Swing", clip: 'assets/opengym/clips/0549.mp4', still: 'assets/opengym/stills/0549.webp' },
            'kb_clean': { id: '4543', name: "Kettlebell Clean", clip: 'assets/opengym/clips/4543.mp4', still: 'assets/opengym/stills/4543.webp' },
            'kb_press': { id: '0538', name: "Kettlebell Press", clip: 'assets/opengym/clips/0538.mp4', still: 'assets/opengym/stills/0538.webp' },
            'kb_half_snatch': { id: '0529', name: "Kettlebell Half Snatch", clip: 'assets/opengym/clips/0529.mp4', still: 'assets/opengym/stills/0529.webp' },
            'kb_goblet_squat': { id: '2993', name: "Kettlebell Goblet Squat", clip: 'assets/opengym/clips/2993.mp4', still: 'assets/opengym/stills/2993.webp' },
            'kb_gorilla_row': { id: '0522', name: "Kettlebell Gorilla Row", clip: 'assets/opengym/clips/0522.mp4', still: 'assets/opengym/stills/0522.webp' },
            'kb_windmill': { id: '0554', name: "Kettlebell Windmill", clip: 'assets/opengym/clips/0554.mp4', still: 'assets/opengym/stills/0554.webp' },
            'kb_turkish_getup': { id: 'kb_turkish_getup', name: "Kettlebell Turkish Get-Up", clip: 'assets/opengym/clips/kb_turkish_getup.mp4?v=3', still: 'assets/opengym/stills/kb_turkish_getup.webp?v=3' },
            'kb_halo': { id: '6077', name: "Kettlebell Halo", clip: 'assets/opengym/clips/6077.mp4', still: 'assets/opengym/stills/6077.webp' },
            'kb_thruster': { id: '0538', name: "Kettlebell Thruster", clip: 'assets/opengym/clips/0538.mp4', still: 'assets/opengym/stills/0538.webp' },
            'bb_bench_press': { id: '0025', name: "Barbell Bench Press", clip: 'assets/opengym/clips/0025.mp4', still: 'assets/opengym/stills/0025.webp' },
            'bb_incline_bench': { id: '0047', name: "Incline Barbell Bench Press", clip: 'assets/opengym/clips/0047.mp4', still: 'assets/opengym/stills/0047.webp' },
            'bb_overhead_press': { id: '0091', name: "Overhead Press (Askeri Pres)", clip: 'assets/opengym/clips/0091.mp4', still: 'assets/opengym/stills/0091.webp' },
            'bb_back_squat': { id: 'bb_back_squat', name: "Barbell Back Squat", clip: 'assets/opengym/clips/bb_back_squat.mp4', still: 'assets/opengym/stills/bb_back_squat.webp' },
            'bb_front_squat': { id: '0042', name: "Barbell Front Squat", clip: 'assets/opengym/clips/0042.mp4', still: 'assets/opengym/stills/0042.webp' },
            'bb_deadlift': { id: '1543', name: "Geleneksel Deadlift (Conventional)", clip: 'assets/opengym/clips/1543.mp4', still: 'assets/opengym/stills/1543.webp' },
            'bb_rdl': { id: '0085', name: "Barbell RDL", clip: 'assets/opengym/clips/0085.mp4', still: 'assets/opengym/stills/0085.webp' },
            'bb_bent_over_row': { id: '0027', name: "Bent-Over Barbell Row", clip: 'assets/opengym/clips/0027.mp4', still: 'assets/opengym/stills/0027.webp' },
            'bb_pendlay_row': { id: '3017', name: "Pendlay Row", clip: 'assets/opengym/clips/3017.mp4', still: 'assets/opengym/stills/3017.webp' },
            'bb_biceps_curl': { id: '0031', name: "Barbell Biceps Curl", clip: 'assets/opengym/clips/0031.mp4', still: 'assets/opengym/stills/0031.webp' },
            'bb_close_grip_bench': { id: '0030', name: "Close Grip Bench Press", clip: 'assets/opengym/clips/0030.mp4', still: 'assets/opengym/stills/0030.webp' },
            'mach_lat_pulldown': { id: '0150', name: "Lat Pulldown", clip: 'assets/opengym/clips/0150.mp4', still: 'assets/opengym/stills/0150.webp' },
            'mach_cable_row': { id: '0861', name: "Seated Cable Row", clip: 'assets/opengym/clips/0861.mp4', still: 'assets/opengym/stills/0861.webp' },
            'mach_face_pull': { id: '5656', name: "Kablo Face Pull", clip: 'assets/opengym/clips/5656.mp4', still: 'assets/opengym/stills/5656.webp' },
            'mach_cable_crossover': { id: '8141', name: "Cable Crossover", clip: 'assets/opengym/clips/8141.mp4', still: 'assets/opengym/stills/8141.webp' },
            'mach_pec_deck': { id: '1030', name: "Pec Deck Fly", clip: 'assets/opengym/clips/1030.mp4', still: 'assets/opengym/stills/1030.webp' },
            'mach_triceps_pushdown': { id: '0241', name: "Kablo Triceps Pushdown", clip: 'assets/opengym/clips/0241.mp4', still: 'assets/opengym/stills/0241.webp' },
            'mach_cable_biceps': { id: '1607', name: "Kablo Biceps Curl", clip: 'assets/opengym/clips/1607.mp4', still: 'assets/opengym/stills/1607.webp' },
            'mach_cable_lateral': { id: '0178', name: "Kablo Lateral Raise", clip: 'assets/opengym/clips/0178.mp4', still: 'assets/opengym/stills/0178.webp' },
            'mach_leg_extension': { id: '0585', name: "Leg Extension", clip: 'assets/opengym/clips/0585.mp4', still: 'assets/opengym/stills/0585.webp' },
            'mach_leg_curl': { id: '3195', name: "Lying Leg Curl", clip: 'assets/opengym/clips/3195.mp4', still: 'assets/opengym/stills/3195.webp' },
            'mach_calf_raise': { id: '3018', name: "Standing Calf Raise", clip: 'assets/opengym/clips/3018.mp4', still: 'assets/opengym/stills/3018.webp' },
            'mach_cable_woodchopper': { id: '11251', name: "Cable Woodchopper", clip: 'assets/opengym/clips/11251.mp4', still: 'assets/opengym/stills/11251.webp' },
            'bw_classic_pushup': { id: '0662', name: "Klasik Şınav (Push-Up)", clip: 'assets/opengym/clips/0662.mp4', still: 'assets/opengym/stills/0662.webp' },
            'bw_pushup': { id: '0662', name: "Klasik Şınav (Push-Up)", clip: 'assets/opengym/clips/0662.mp4', still: 'assets/opengym/stills/0662.webp' },
            'bw_diamond_pushup': { id: '0283', name: "Elmas Şınav (Diamond Push-Up)", clip: 'assets/opengym/clips/0283.mp4', still: 'assets/opengym/stills/0283.webp' },
            'bw_hip_bridge': { id: '3013', name: "Kalça Köprüsü", clip: 'assets/opengym/clips/3013.mp4', still: 'assets/opengym/stills/3013.webp' },
            'bw_dips': { id: '0251', name: "Dips", clip: 'assets/opengym/clips/0251.mp4', still: 'assets/opengym/stills/0251.webp' },
            'bw_bench_dips': { id: '1399', name: "Sehpada Dips (Bench Dips)", clip: 'assets/opengym/clips/1399.mp4', still: 'assets/opengym/stills/1399.webp' },
            'bw_pullup': { id: '0652', name: "Barfiks (Pull-Up)", clip: 'assets/opengym/clips/0652.mp4', still: 'assets/opengym/stills/0652.webp' },
            'bw_chinup': { id: '0670', name: "Ters Tutuş Barfiks (Chin-Up)", clip: 'assets/opengym/clips/0670.mp4', still: 'assets/opengym/stills/0670.webp' },
            'bw_inverted_row': { id: '0498', name: "Inverted Row", clip: 'assets/opengym/clips/0498.mp4', still: 'assets/opengym/stills/0498.webp' },
            'bw_air_squat': { id: '3948', name: "Vücut Ağırlığı Squat", clip: 'assets/opengym/clips/3948.mp4', still: 'assets/opengym/stills/3948.webp' },
            'bw_jump_squat': { id: '3222', name: "Zıplayan Squat (Jump Squat)", clip: 'assets/opengym/clips/3222.mp4', still: 'assets/opengym/stills/3222.webp' },
            'bw_glute_bridge': { id: '3013', name: "Glute Bridge", clip: 'assets/opengym/clips/3013.mp4', still: 'assets/opengym/stills/3013.webp' },
            'bw_hanging_knee_raise': { id: '9819', name: "Asılarak Diz Çekme", clip: 'assets/opengym/clips/9819.mp4', still: 'assets/opengym/stills/9819.webp' },
            'bw_hollow_body': { id: '1246', name: "Hollow Body Hold", clip: 'assets/opengym/clips/1246.mp4', still: 'assets/opengym/stills/1246.webp' },
            'bw_burpee': { id: '1160', name: "Burpee", clip: 'assets/opengym/clips/1160.mp4', still: 'assets/opengym/stills/1160.webp' },
            'bw_mountain_climber': { id: '0630', name: "Dağ Tırmanışı (Mountain Climber)", clip: 'assets/opengym/clips/0630.mp4', still: 'assets/opengym/stills/0630.webp' },
            'kneeling_plate_front_raise': { id: '0310', name: "Dambıl Ön Omuz Kaldırış", clip: 'assets/opengym/clips/0310.mp4', still: 'assets/opengym/stills/0310.webp' },
            'half_kneeling_plate_chop': { id: '4572', name: "Diz Üstü Dambıl Oduncu", clip: 'assets/opengym/clips/4572.mp4', still: 'assets/opengym/stills/4572.webp' },
            'db_thruster': { id: '2968', name: "Dambıl Thruster", clip: 'assets/opengym/clips/2968.mp4', still: 'assets/opengym/stills/2968.webp' },
            'db_push_press': { id: '0426', name: "Dambıl Push Press", clip: 'assets/opengym/clips/0426.mp4', still: 'assets/opengym/stills/0426.webp' },
            'db_renegade_pushup': { id: '4736', name: "Renegade Row + Push-Up", clip: 'assets/opengym/clips/4736.mp4', still: 'assets/opengym/stills/4736.webp' },
            'bear_crawl_pull_through': { id: '3360', name: "Bear Crawl Dumbbell Pull-Through", clip: 'assets/opengym/clips/3360.mp4', still: 'assets/opengym/stills/3360.webp' },
            'db_clean_and_press': { id: '3400', name: "Tek Kol Dambıl Clean & Press", clip: 'assets/opengym/clips/3400.mp4', still: 'assets/opengym/stills/3400.webp' },
            'db_manmaker': { id: '3886', name: "Dambıl Manmaker", clip: 'assets/opengym/clips/3886.mp4', still: 'assets/opengym/stills/3886.webp' },
            'waiters_carry': { id: '9697', name: "Tek Kol Waiter's Walk", clip: 'assets/opengym/clips/9697.mp4', still: 'assets/opengym/stills/9697.webp' },
            'cross_body_carry': { id: '2911', name: "Cross-Body Carry", clip: 'assets/opengym/clips/2911.mp4', still: 'assets/opengym/stills/2911.webp' },
            'lunge_with_twist': { id: '5069', name: "Kettlebell Lunge & Rotasyon", clip: 'assets/opengym/clips/5069.mp4', still: 'assets/opengym/stills/5069.webp' },
            'step_up_press': { id: '4185', name: "Plaka Step-Up & Omuz Presi", clip: 'assets/opengym/clips/4185.mp4', still: 'assets/opengym/stills/4185.webp' },
            'bb_thruster': { id: '1540', name: "Barbell Thruster", clip: 'assets/opengym/clips/1540.mp4', still: 'assets/opengym/stills/1540.webp' },
            'bb_hang_power_clean': { id: '5704', name: "Barbell Hang Power Clean", clip: 'assets/opengym/clips/5704.mp4', still: 'assets/opengym/stills/5704.webp' },
            'bb_push_press': { id: '1540', name: "Barbell Push Press", clip: 'assets/opengym/clips/1540.mp4', still: 'assets/opengym/stills/1540.webp' },
            'bb_zercher_squat': { id: '5670', name: "Zercher Squat", clip: 'assets/opengym/clips/5670.mp4', still: 'assets/opengym/stills/5670.webp' },
            'db_standing_calf_raise': { id: '0417', name: "Ayakta Dambıl Calf Raise", clip: 'assets/opengym/clips/0417.mp4', still: 'assets/opengym/stills/0417.webp' },
            'db_lying_leg_curl': { id: '6161', name: "Dambıl ile Yatarak Bacak Bükme", clip: 'assets/opengym/clips/6161.mp4', still: 'assets/opengym/stills/6161.webp' },
            'bw_plank': { id: '0463', name: "Klasik Plank", clip: 'assets/opengym/clips/0463.mp4', still: 'assets/opengym/stills/0463.webp' },
            'bw_sissy_squat': { id: '4723', name: "Sissy Squat (Quad İzolasyonu)", clip: 'assets/opengym/clips/4723.mp4', still: 'assets/opengym/stills/4723.webp' },
            'db_clean_squat_press': { id: 'db_clean_squat_press', name: "Dambıl Clean to Front Squat to Push Press", clip: 'assets/opengym/clips/db_clean_squat_press.mp4', still: 'assets/opengym/stills/db_clean_squat_press.webp' },
            'db_swing_to_goblet_squat': { id: 'db_swing_to_goblet_squat', name: "Dambıl Swing to Goblet Squat", clip: 'assets/opengym/clips/db_swing_to_goblet_squat.mp4', still: 'assets/opengym/stills/db_swing_to_goblet_squat.webp' },
            'db_rdl_to_high_pull': { id: 'db_rdl_to_high_pull', name: "Dambıl RDL to High Pull", clip: 'assets/opengym/clips/db_rdl_to_high_pull.mp4', still: 'assets/opengym/stills/db_rdl_to_high_pull.webp' },
            'db_lunge_to_curl_press': { id: 'db_lunge_to_curl_press', name: "Dambıl Lunge to Biceps Curl to Overhead Press", clip: 'assets/opengym/clips/db_lunge_to_curl_press.mp4', still: 'assets/opengym/stills/db_lunge_to_curl_press.webp' },
            'bw_inchworm_to_pushup': { id: 'bw_inchworm_to_pushup', name: "Vücut Ağırlığı Inchworm to Şınav", clip: 'assets/opengym/clips/bw_inchworm_to_pushup.mp4', still: 'assets/opengym/stills/bw_inchworm_to_pushup.webp' },
            'db_gorilla_row_to_clean': { id: 'db_gorilla_row_to_clean', name: "Dambıl Goril Row to Clean", clip: 'assets/opengym/clips/db_gorilla_row_to_clean.mp4', still: 'assets/opengym/stills/db_gorilla_row_to_clean.webp' },
            'db_floor_press_to_bridge': { id: 'db_floor_press_to_bridge', name: "Dambıl Floor Press to Glute Bridge", clip: 'assets/opengym/clips/db_floor_press_to_bridge.mp4', still: 'assets/opengym/stills/db_floor_press_to_bridge.webp' },
            'db_step_back_lunge_to_knee_drive': { id: 'db_step_back_lunge_to_knee_drive', name: "Dambıl Step Back Lunge to Knee Drive Press", clip: 'assets/opengym/clips/db_step_back_lunge_to_knee_drive.mp4', still: 'assets/opengym/stills/db_step_back_lunge_to_knee_drive.webp' },
            'db_pullover_to_halo': { id: 'db_pullover_to_halo', name: "Dambıl Pullover to Halo", clip: 'assets/opengym/clips/db_pullover_to_halo.mp4', still: 'assets/opengym/stills/db_pullover_to_halo.webp' },
            'db_seesaw_lunge': { id: 'db_seesaw_lunge', name: "Dambıl Seesaw Lunge", clip: 'assets/opengym/clips/db_seesaw_lunge.mp4', still: 'assets/opengym/stills/db_seesaw_lunge.webp' },
            'db_rotational_lunge_chop': { id: 'db_rotational_lunge_chop', name: "Rotasyonel Lunge & Dambıl Savuruş", clip: 'assets/opengym/clips/db_rotational_lunge_chop.mp4', still: 'assets/opengym/stills/db_rotational_lunge_chop.webp' },
            'db_rotational_gorilla_row': { id: 'db_rotational_gorilla_row', name: "Rotasyonel Gorilla Row", clip: 'assets/opengym/clips/db_rotational_gorilla_row.mp4', still: 'assets/opengym/stills/db_rotational_gorilla_row.webp' },
            'db_single_arm_rear_delt_row': { id: 'db_single_arm_rear_delt_row', name: "Eğilerek Tek Kol Arka Omuz Çekişi (Parabolik Sweep)", clip: 'assets/opengym/clips/db_single_arm_rear_delt_row.mp4?v=285', still: 'assets/opengym/stills/db_single_arm_rear_delt_row.webp?v=285' },
            'db_rear_delt_fly': { id: 'db_rear_delt_fly', name: "Dambıl Rear Delt Fly (Eğilerek Ters Açış)", clip: 'assets/opengym/clips/db_rear_delt_fly.mp4', still: 'assets/opengym/stills/db_rear_delt_fly.webp' },
            'db_high_pull_cuban_rotation': { id: 'db_high_pull_cuban_rotation', name: "Eğilerek Row & High Pull + Cuban Rotasyon", clip: 'assets/opengym/clips/db_high_pull_cuban_rotation.mp4?v=284', still: 'assets/opengym/stills/db_high_pull_cuban_rotation.webp?v=284' },
            'db_dumbbell_shrug_burnout': { id: 'db_dumbbell_shrug_burnout', name: "Dambıl Trapez Silkme (Burnout)", clip: 'assets/opengym/clips/db_dumbbell_shrug_burnout.mp4', still: 'assets/opengym/stills/db_dumbbell_shrug_burnout.webp' },
            'db_quadruped_external_rotation': { id: 'db_quadruped_external_rotation', name: "Dört Ayak Pozisyonunda Yatay Arka Omuz Uçuşu", clip: 'assets/opengym/clips/db_quadruped_external_rotation.mp4', still: 'assets/opengym/stills/db_quadruped_external_rotation.webp' },
            'bw_jumping_jack': { id: 'bw_jumping_jack', name: "Jumping Jack", clip: 'assets/opengym/clips/bw_jumping_jack.mp4', still: 'assets/opengym/stills/bw_jumping_jack.webp' },
            'bw_high_knees': { id: '3556', name: "Diz Çekerek Koşu", clip: 'assets/opengym/clips/bw_high_knees.mp4', still: 'assets/opengym/stills/bw_high_knees.webp' },
            'bw_jump_rope': { id: '3676', name: "İp Atlama", clip: 'assets/opengym/clips/bw_jump_rope.mp4', still: 'assets/opengym/stills/bw_jump_rope.webp' },
            'bw_skater_jumps': { id: '3361', name: "Skater Jumps (Paten Sıçraması)", clip: 'assets/opengym/clips/bw_skater_jumps.mp4', still: 'assets/opengym/stills/bw_skater_jumps.webp' },
            'bw_plank_jacks': { id: '1478', name: "Plank Jacks (Plank Bacak Aç-Kapa)", clip: 'assets/opengym/clips/bw_plank_jacks.mp4', still: 'assets/opengym/stills/bw_plank_jacks.webp' },
            'bw_squat_thrust': { id: '3705', name: "Squat Thrust (Yarım Burpee)", clip: 'assets/opengym/clips/bw_squat_thrust.mp4', still: 'assets/opengym/stills/bw_squat_thrust.webp' },
            'bw_lateral_shuffle': { id: '4241', name: "Lateral Shuffle (Kısa Bantlı Yanal Adımlama)", clip: 'assets/opengym/clips/bw_lateral_shuffle.mp4', still: 'assets/opengym/stills/bw_lateral_shuffle.webp' },
            'bw_dead_bug': { id: '0276', name: "Dead Bug", clip: 'assets/opengym/clips/0276.mp4', still: 'assets/opengym/stills/0276.webp' },
            'bw_bicycle_crunch': { id: '0443', name: "Bicycle Crunch (Bisiklet Mekik)", clip: 'assets/opengym/clips/0443.mp4', still: 'assets/opengym/stills/0443.webp' },
            'bw_reverse_crunch': { id: '0872', name: "Reverse Crunch (Ters Mekik)", clip: 'assets/opengym/clips/0872.mp4', still: 'assets/opengym/stills/0872.webp' },
            'bw_crunch': { id: '0274', name: "Abdominal Crunch (Klasik Mekik)", clip: 'assets/opengym/clips/0274.mp4', still: 'assets/opengym/stills/0274.webp' },
            'bw_heel_touches': { id: '0006', name: "Heel Touches (Topuk Dokunuşu)", clip: 'assets/opengym/clips/0006.mp4', still: 'assets/opengym/stills/0006.webp' },
            'bw_side_plank': { id: '0705', name: "Side Plank (Yan Plank)", clip: 'assets/opengym/clips/0705.mp4', still: 'assets/opengym/stills/0705.webp' },
            'bw_v_up': { id: '0507', name: "V-Up (Çakı)", clip: 'assets/opengym/clips/0507.mp4', still: 'assets/opengym/stills/0507.webp' },
            'bw_knee_touch_crunch': { id: '3640', name: "Knee Touch Crunch (Dize Dokunarak Mekik)", clip: 'assets/opengym/clips/3640.mp4', still: 'assets/opengym/stills/3640.webp' },
            'bw_tuck_crunch': { id: '0871', name: "Tuck Crunch (Dizler Havada Mekik)", clip: 'assets/opengym/clips/0871.mp4', still: 'assets/opengym/stills/0871.webp' },
            'bw_cross_body_crunch': { id: '0262', name: "Cross-Body Crunch (Çapraz Mekik)", clip: 'assets/opengym/clips/0262.mp4', still: 'assets/opengym/stills/0262.webp' },
            'bw_seated_leg_overs': { id: 'bw_seated_leg_overs', name: "Seated Leg Overs (Oturarak Bacak Aşırma)", clip: 'assets/opengym/clips/bw_seated_leg_overs.mp4', still: 'assets/opengym/stills/bw_seated_leg_overs.webp' },
            'bw_seated_oblique_knee_tucks': { id: 'bw_seated_oblique_knee_tucks', name: "Seated Oblique Knee Tucks (Oturarak Yana Diz Çekme)", clip: 'assets/opengym/clips/bw_seated_oblique_knee_tucks.mp4', still: 'assets/opengym/stills/bw_seated_oblique_knee_tucks.webp' },
            'db_dead_bug': { id: 'db_dead_bug', name: "Dumbbell Dead Bug (Dambıl Dead Bug)", clip: 'assets/opengym/clips/db_dead_bug.mp4', still: 'assets/opengym/stills/db_dead_bug.webp' },
            'db_alternating_twist_situp': { id: '4251', name: "Alternating Twist Sit-Up (Dambıllı Döner Mekik)", clip: 'assets/opengym/clips/4251.mp4', still: 'assets/opengym/stills/4251.webp' },
            'db_bear_plank_pull_walkout': { id: 'db_bear_plank_pull_walkout', name: "Bear Plank DB Pull-Through Walk-Out (Ayı Duruşu Dambıl Çekiş & Adımlama)", clip: 'assets/opengym/clips/db_bear_plank_pull_walkout.mp4', still: 'assets/opengym/stills/db_bear_plank_pull_walkout.webp' },
            'db_single_arm_straight_leg_toe_touch': { id: 'db_single_arm_straight_leg_toe_touch', name: "Single-Arm Dumbbell Straight-Leg Toe Touch (Tek Kol Dambıl Tek Düz Bacak Uzanış)", clip: 'assets/opengym/clips/db_single_arm_straight_leg_toe_touch.mp4', still: 'assets/opengym/stills/db_single_arm_straight_leg_toe_touch.webp' },
            'db_cross_toe_touch': { id: 'db_cross_toe_touch', name: "Cross Toe Touch (Tek El Dambıl Çapraz Ayak Ucu Uzanış)", clip: 'assets/opengym/clips/db_cross_toe_touch.mp4', still: 'assets/opengym/stills/db_cross_toe_touch.webp' },
            'db_toe_touch_crunch': { id: 'db_toe_touch_crunch', name: "Dumbbell Toe Touch Crunch (Dambıllar Havada Sabit Bacak İndirme)", clip: 'assets/opengym/clips/db_toe_touch_crunch.mp4', still: 'assets/opengym/stills/db_toe_touch_crunch.webp' },
            'db_plank_pass_through': { id: '5497', name: "Dumbbell Plank Pass-Through (Plank Altından Dambıl Geçişi)", clip: 'assets/opengym/clips/5497.mp4', still: 'assets/opengym/stills/5497.webp' },
            'db_jackknife_toe_reach': { id: 'db_jackknife_toe_reach', name: "Dumbbell Jackknife Toe Reach (Dambıl Jackknife / Dinamik Ayak Ucu Crunch)", clip: 'assets/opengym/clips/db_jackknife_toe_reach.mp4', still: 'assets/opengym/stills/db_jackknife_toe_reach.webp' },
            'half_kneeling_plate_press': { id: 'half_kneeling_plate_press', name: "Dizden Adımlı Plaka Pres", clip: 'assets/opengym/clips/half_kneeling_plate_press.mp4?v=8', still: 'assets/opengym/stills/half_kneeling_plate_press.webp?v=8' },
            'kneeling_plate_twist': { id: 'kneeling_plate_twist', name: "Dizden Çömelmeli Plaka Dönüş", clip: 'assets/opengym/clips/kneeling_plate_twist.mp4?v=8', still: 'assets/opengym/stills/kneeling_plate_twist.webp?v=8' },
            'db_plate_squat_halo': { id: 'db_plate_squat_halo', name: "Plaka Squat & Halo", clip: 'assets/opengym/clips/db_plate_squat_halo.mp4', still: 'assets/opengym/stills/db_plate_squat_halo.jpg' },
            'bw_decline_pushup': { id: '0279', name: "Ayaklar Yüksekte Şınav", clip: 'assets/opengym/clips/0279.mp4', still: 'assets/opengym/stills/0279.webp' },
            'bb_landmine_squat_press': { id: '2976', name: "Landmine Squat & Pres", clip: 'assets/opengym/clips/2976.mp4', still: 'assets/opengym/stills/2976.webp' },
            'cond_indoor_row': { id: '1161', name: "Kürek Çekme", clip: 'assets/opengym/clips/1161.mp4', still: 'assets/opengym/stills/1161.webp' },
            'cond_walking': { id: '2258', name: "Tempolu Yürüyüş", clip: 'assets/opengym/clips/2258.mp4', still: 'assets/opengym/stills/2258.webp' },
            'cond_running': { id: '0685', name: "Koşu", clip: 'assets/opengym/clips/0685.mp4', still: 'assets/opengym/stills/0685.webp' },
            'mb_monster_walk': { id: 'mb_monster_walk', name: "Kısa Bant Yan Yürüyüş", clip: 'assets/opengym/clips/mb_monster_walk.mp4', still: 'assets/opengym/stills/mb_monster_walk.jpg' },
            'mb_banded_squat': { id: '1004', name: "Kısa Bantlı Squat", clip: 'assets/opengym/clips/1004.mp4', still: 'assets/opengym/stills/1004.webp' },
            'mb_external_rotation': { id: '2151', name: "Kısa Bant Dış Rotasyon", clip: 'assets/opengym/clips/2151.mp4', still: 'assets/opengym/stills/2151.webp' },
            'mb_clamshell': { id: '2150', name: "Kısa Bant Clamshell", clip: 'assets/opengym/clips/2150.mp4', still: 'assets/opengym/stills/2150.webp' },
            'rb_seated_row': { id: '3896', name: "Uzun Bant Oturarak Çekiş", clip: 'assets/opengym/clips/3896.mp4', still: 'assets/opengym/stills/3896.webp' },
            'db_glute_bridge_chest_press': { id: '7994', name: "Kalça Köprüsü Dambıl Presi", clip: 'assets/opengym/clips/7994.mp4', still: 'assets/opengym/stills/7994.webp' },
            'mach_decline_chest_press': { id: '1300', name: "Makine Alt Göğüs Presi", clip: 'assets/opengym/clips/1300.mp4', still: 'assets/opengym/stills/1300.webp' },
            'bw_incline_pushup': { id: '5637', name: "Eğimli Şınav", clip: 'assets/opengym/clips/5637.mp4', still: 'assets/opengym/stills/5637.webp' },
            'bw_superman_pull': { id: '4939', name: "Yüzüstü Sırt Çekiş", clip: 'assets/opengym/clips/4939.mp4', still: 'assets/opengym/stills/4939.webp' },
            'bw_prone_y_raise': { id: '8546', name: "Yüzüstü Y-T Omuz Açış", clip: 'assets/opengym/clips/8546.mp4', still: 'assets/opengym/stills/8546.webp' },
            'rb_chest_press': { id: '3780', name: "Uzun Bant Göğüs Presi", clip: 'assets/opengym/clips/3780.mp4', still: 'assets/opengym/stills/3780.webp' },
            'rb_face_pull': { id: '5607', name: "Uzun Bant Face Pull", clip: 'assets/opengym/clips/5607.mp4', still: 'assets/opengym/stills/5607.webp' },
            'rb_biceps_curl': { id: '4063', name: "Uzun Bant Pazu Büküş", clip: 'assets/opengym/clips/4063.mp4', still: 'assets/opengym/stills/4063.webp' },
            'db_biceps_curl': { id: '0294', name: "Dambıl Pazu Büküş", clip: 'assets/opengym/clips/0294.mp4', still: 'assets/opengym/stills/0294.webp' },
            'db_triceps_kickback': { id: '0333', name: "Dambıl Arka Kol İtişi", clip: 'assets/opengym/clips/0333.mp4', still: 'assets/opengym/stills/0333.webp' }
        };


        // ==================== PROGRAM DENGESİ & HAZIRLIK ÖZETİ MOTORU ====================
        let currentSelectedDoctrine = 'bb_hybrid';
        const AI_DOCTRINES = {
            bb_pure: {
                id: 'bb_pure',
                name: 'Saf Kas',
                shortTag: '%90 Kas / %10 Kond.',
                badgeColor: '#B45309',
                summary: 'Maksimum mekanik gerilim, bölgesel kas gelişimi ve simetri odaklı çalışma.',
                academicRatio: { bb: 0.90, func: 0.10 }
            },
            bb_hybrid: {
                id: 'bb_hybrid',
                name: 'Kas Odaklı',
                shortTag: '%70 Kas / %30 Kond.',
                badgeColor: '#7E22CE',
                summary: 'Ana bölümde kas geliştirme hareketleri; eklemleri destekleyen dengeli kondisyon ekleri.',
                academicRatio: { bb: 0.70, func: 0.30 }
            },
            balanced_hybrid: {
                id: 'balanced_hybrid',
                name: 'Dengeli',
                shortTag: '%50 / %50 Eşit',
                badgeColor: '#0369A1',
                summary: 'Kuvvet ve kas gelişimi ile atletik kondisyon hareketlerinin eşit dağılımı.',
                academicRatio: { bb: 0.50, func: 0.50 }
            },
            func_hybrid: {
                id: 'func_hybrid',
                name: 'Kondisyon Odaklı',
                shortTag: '%70 Kond. / %30 Kas',
                badgeColor: '#B45309',
                summary: 'Atletik güç ve dayanıklılık ağırlıklı akış; eksik bölgelere destekleyici kas hareketleri.',
                academicRatio: { bb: 0.30, func: 0.70 }
            },
            func_pure: {
                id: 'func_pure',
                name: 'Saf Kondisyon',
                shortTag: '%90 Kondisyon',
                badgeColor: '#15803D',
                summary: 'Çok yönlü hareket kalıpları, dinamik setler ve yüksek kardiyovasküler dayanıklılık.',
                academicRatio: { bb: 0.10, func: 0.90 }
            }
        };
        Object.defineProperties(AI_DOCTRINES, {
            power_hypertrophy: { get() { return this.bb_pure; }, enumerable: false },
            metcon_athletic: { get() { return this.func_pure; }, enumerable: false }
        });

        function isExerciseFunctionalCategory(ex) {
            if (!ex) return false;
            if (typeof isFunctionalFitnessExercise === 'function' && isFunctionalFitnessExercise(ex)) return true;
            const eq = (ex.equipment || '').toLowerCase();
            const cat = (ex.category || '').toLowerCase();
            const name = (ex.name || '').toLowerCase();
            const tags = Array.isArray(ex.tags) ? ex.tags.map(t => String(t).toLowerCase()) : [];

            if (eq === 'kettlebell') return true;
            if (cat === 'conditioning') return true;
            if (tags.includes('conditioning') || tags.includes('power') || tags.includes('mobility')) return true;
            if (name.includes('swing') || name.includes('snatch') || name.includes('clean') || 
                name.includes('turkish') || name.includes('carry') || name.includes('crawl') || 
                name.includes('manmaker') || name.includes('burpee') || name.includes('thruster') ||
                name.includes('woodchopper') || name.includes('renegade') || name.includes('twist')) {
                return true;
            }
            return false;
        }

        function getAiDoctrineTelemetry() {
            const logs = typeof getWorkoutLogs === 'function' ? getWorkoutLogs() : [];
            const scaleLogs = typeof getScaleLogs === 'function' ? getScaleLogs() : [];
            const measLogs = typeof getMeasurementsLogs === 'function' ? getMeasurementsLogs() : [];

            const totalLogsCount = logs.length;
            const recentLogs = logs.slice(0, 15);
            let totalExercisesCount = 0;
            let functionalCount = 0;
            let isolationCount = 0;
            let compoundBbCount = 0;
            let totalRpeSum = 0;
            let rpeLogsCount = 0;

            recentLogs.forEach(l => {
                if (l.rpe) {
                    const rMatch = String(l.rpe).match(/(\d+(?:\.\d+)?)/);
                    const rVal = rMatch ? parseFloat(rMatch[1]) : NaN;
                    if (!isNaN(rVal) && rVal > 0) {
                        totalRpeSum += rVal;
                        rpeLogsCount++;
                    }
                }
                if (Array.isArray(l.exercises)) {
                    l.exercises.forEach(ex => {
                        totalExercisesCount++;
                        if (isExerciseFunctionalCategory(ex)) {
                            functionalCount++;
                        } else if (ex.mechanic === 'isolation' || ex.category === 'core') {
                            isolationCount++;
                        } else {
                            compoundBbCount++;
                        }
                    });
                }
            });

            const hasExerciseHistory = totalExercisesCount > 0;
            const bbCount = isolationCount + compoundBbCount;
            const bbRatio = hasExerciseHistory ? (bbCount / totalExercisesCount) : null;
            const funcRatio = hasExerciseHistory ? (functionalCount / totalExercisesCount) : null;
            const hasRpeHistory = rpeLogsCount > 0;
            const avgRpe = hasRpeHistory ? (totalRpeSum / rpeLogsCount).toFixed(1) : null;

            // Kilo Özeti (Tarih sınırlaması olmadan en güncel tartı kaydı esas alınır)
            const sortedScaleLogs = Array.isArray(scaleLogs)
                ? [...scaleLogs].filter(s => s && parseFloat(s.weight) > 30).sort((a, b) => {
                    const ta = new Date(a.date || a.timestamp || 0).getTime() || 0;
                    const tb = new Date(b.date || b.timestamp || 0).getTime() || 0;
                    return tb !== ta ? (tb - ta) : ((Number(b.timestamp) || 0) - (Number(a.timestamp) || 0));
                })
                : [];
            let currentWeight = null;
            let weightTrend = 'Sabit';
            let weightDelta = 0;
            if (sortedScaleLogs.length > 0) {
                currentWeight = parseFloat(sortedScaleLogs[0].weight) || null;
                if (sortedScaleLogs.length >= 2) {
                    const prev = parseFloat(sortedScaleLogs[1].weight);
                    if (currentWeight && prev) {
                        const rawDelta = Math.round((currentWeight - prev) * 10) / 10;
                        weightDelta = rawDelta.toFixed(1);
                        if (rawDelta > 0.4) weightTrend = `+${weightDelta} kg (Artış)`;
                        else if (rawDelta < -0.4) weightTrend = `${weightDelta} kg (Azalış)`;
                        else weightTrend = 'Dengeli / Sabit';
                    }
                }
            }

            // Ölçü Özeti (Tarih sınırlaması olmadan en güncel mezura ölçümü esas alınır)
            const sortedMeasLogs = Array.isArray(measLogs)
                ? [...measLogs].filter(Boolean).sort((a, b) => {
                    const ta = new Date(a.date || a.timestamp || 0).getTime() || 0;
                    const tb = new Date(b.date || b.timestamp || 0).getTime() || 0;
                    return tb !== ta ? (tb - ta) : ((Number(b.timestamp) || 0) - (Number(a.timestamp) || 0));
                })
                : [];
            let currentWaist = null;
            let currentChest = null;
            let currentArms = null;
            if (sortedMeasLogs.length > 0) {
                currentWaist = parseFloat(sortedMeasLogs[0].waist) || null;
                currentChest = parseFloat(sortedMeasLogs[0].chest) || null;
                currentArms = parseFloat(sortedMeasLogs[0].arms) || null;
            }

            // Özet ve Öneri Mantığı
            let recommendedDoctrine = 'bb_hybrid';
            let headline = '';
            let summary = '';
            let academicBadge = 'Dengeli Program Planlayıcı';

            if (totalLogsCount === 0) {
                recommendedDoctrine = 'bb_hybrid';
                headline = 'Antrenman Özeti: Yeni Program Başlangıcı';
                summary = 'Henüz kayıtlı antrenman geçmişin oluşmadığı için kas geliştirme ve kondisyonu birlikte destekleyen <strong>Kas Odaklı (%70 Kas + %30 Kondisyon)</strong> dengeyle başlamanı öneriyorum. Bu yaklaşım kas kütlesi inşa ederken eklemlerini korur ve dayanıklılığını artırır.';
            } else if (hasExerciseHistory && bbRatio >= 0.65) {
                recommendedDoctrine = 'bb_hybrid';
                headline = 'Antrenman Özeti: Kas Geliştirme Ağırlıklı Geçmiş';
                summary = `Son antrenmanlarının <strong>%${Math.round(bbRatio * 100)}</strong> kadarı kas geliştirme odaklı. Eklemleri tek yönlü yüklenmeden korumak ve toparlanma hızını artırmak için <strong>Kas Odaklı (%70 Kas + %30 Kondisyon)</strong> dengeye geçmeni öneriyorum.`;
            } else if (hasExerciseHistory && funcRatio >= 0.55) {
                recommendedDoctrine = 'func_hybrid';
                headline = 'Antrenman Özeti: Yoğun Kondisyon & Hareketlilik';
                summary = `Son antrenmanlarının <strong>%${Math.round(funcRatio * 100)}</strong> kadarı dinamik ve kondisyon odaklı. Kas hacmini ve eklem desteğini güçlendirmek için <strong>Kondisyon Odaklı (%70 Kondisyon + %30 Kas)</strong> dengeyi öneriyorum.`;
            } else if (hasExerciseHistory) {
                recommendedDoctrine = 'balanced_hybrid';
                headline = 'Antrenman Özeti: Dengeli Temel';
                summary = `Antrenman geçmişin dengeli ilerliyor (%${Math.round(bbRatio * 100)} Kas / %${Math.round(funcRatio * 100)} Kondisyon). Hem güç hem kondisyon için <strong>Dengeli (%50 / %50)</strong> dağılımı korumanı öneriyorum.`;
            } else {
                recommendedDoctrine = 'bb_hybrid';
                headline = 'Antrenman Özeti: Yeni Başlangıç';
                summary = 'Kayıtlı antrenmanlarında henüz detaylı egzersiz dağılımı oluşmadığı için <strong>Kas Odaklı (%70 Kas + %30 Kondisyon)</strong> denge önerildi.';
            }

            if (hasRpeHistory && parseFloat(avgRpe) >= 9.0) {
                recommendedDoctrine = 'balanced_hybrid';
                summary += ` <br><br><em>Son antrenmanlarında ortalama zorlanma düzeyin (${avgRpe}/10) yüksek; toparlanma için dengeli yüklenme önerildi.</em>`;
            }

            if (currentWaist && currentWaist > 90) {
                summary += ` <br><br><em>Bel çevren (${currentWaist} cm) yağ yakımına uygun bir tempo öneriyor; seans sonu kondisyon ekleri verimi artıracaktır.</em>`;
            }

            return {
                totalLogsCount,
                recentLogsCount: recentLogs.length,
                totalExercisesCount,
                hasExerciseHistory,
                hasRpeHistory,
                bbCount,
                funcCount: functionalCount,
                bbRatio,
                funcRatio,
                avgRpe,
                currentWeight,
                weightTrend,
                currentWaist,
                currentChest,
                currentArms,
                recommendedDoctrine,
                headline,
                summary,
                academicBadge
            };
        }

        function toLocalYmdString(dateInput = new Date()) {
            const d = (dateInput instanceof Date) ? dateInput : new Date(dateInput);
            if (isNaN(d.getTime())) return '';
            const y = d.getFullYear();
            const m = String(d.getMonth() + 1).padStart(2, '0');
            const day = String(d.getDate()).padStart(2, '0');
            return `${y}-${m}-${day}`;
        }
        window.toLocalYmdString = toLocalYmdString;

        function parseWorkoutLogDateLocal(lg) {
            if (!lg) return null;
            const rawD = String(lg.date || '').trim();
            const isoDayMatch = rawD.match(/^(\d{4})-(\d{2})-(\d{2})$/);

            let candidateTs = null;
            if (lg.timestamp && !isNaN(Number(lg.timestamp)) && Number(lg.timestamp) > 0) {
                const tsDate = new Date(Number(lg.timestamp));
                if (!isNaN(tsDate.getTime())) candidateTs = tsDate;
            }
            if (!candidateTs && lg.completedAt && !isNaN(new Date(lg.completedAt).getTime())) {
                candidateTs = new Date(lg.completedAt);
            }
            if (!candidateTs && Array.isArray(lg.exercises)) {
                let latestSetMs = 0;
                lg.exercises.forEach(ex => {
                    if (!ex || !Array.isArray(ex.sets)) return;
                    ex.sets.forEach(st => {
                        const rawSt = st && (st.completedAt || st.watchStartTime);
                        if (!rawSt) return;
                        const d = new Date(rawSt);
                        if (!isNaN(d.getTime()) && d.getTime() > latestSetMs) {
                            latestSetMs = d.getTime();
                        }
                    });
                });
                if (latestSetMs > 0) candidateTs = new Date(latestSetMs);
            }

            if (isoDayMatch) {
                const y = parseInt(isoDayMatch[1], 10);
                const m = parseInt(isoDayMatch[2], 10) - 1;
                const d = parseInt(isoDayMatch[3], 10);
                const dayNoon = new Date(y, m, d, 12, 0, 0, 0);
                // Eğer timestamp aynı takvim gününe (±36 saat penceresine) aitse tam dakika/saniye bilgisini koru;
                // eski bir yedeğin içe aktarım anındaki Date.now() damgasıysa tarihi bozmasına izin verme!
                if (candidateTs && Math.abs(candidateTs.getTime() - dayNoon.getTime()) <= 36 * 60 * 60 * 1000) {
                    return candidateTs;
                }
                const fmtMatch = String(lg.dateFormatted || '').match(/(\d{1,2}):(\d{2})/);
                if (fmtMatch) {
                    const hh = Math.min(23, parseInt(fmtMatch[1], 10));
                    const mm = Math.min(59, parseInt(fmtMatch[2], 10));
                    return new Date(y, m, d, hh, mm, 0, 0);
                }
                const now = new Date();
                if (now.getFullYear() === y && now.getMonth() === m && now.getDate() === d) {
                    return new Date(now.getTime() - 60 * 60 * 1000);
                }
                return new Date(y, m, d, 18, 0, 0, 0);
            }

            if (candidateTs) return candidateTs;
            if (!rawD) return null;
            const parsed = new Date(rawD);
            return isNaN(parsed.getTime()) ? null : parsed;
        }
        window.parseWorkoutLogDateLocal = parseWorkoutLogDateLocal;

        function getWorkoutLogTimestampMs(lg) {
            const d = parseWorkoutLogDateLocal(lg);
            return d && !isNaN(d.getTime()) ? d.getTime() : 0;
        }
        window.getWorkoutLogTimestampMs = getWorkoutLogTimestampMs;

        function sortWorkoutLogsDesc(logs) {
            if (!Array.isArray(logs)) return [];
            return logs.sort((a, b) => {
                const tb = getWorkoutLogTimestampMs(b);
                const ta = getWorkoutLogTimestampMs(a);
                if (tb !== ta) return tb - ta;
                return (Number(b && b.timestamp) || 0) - (Number(a && a.timestamp) || 0);
            });
        }
        window.sortWorkoutLogsDesc = sortWorkoutLogsDesc;

        function getPlannedSlotReferenceDate(dayIdx, isNextWeek = false, preferredHour = 19, preferredMinute = 30) {
            const baseDate = (typeof getDateForScheduleDay === 'function')
                ? new Date(getDateForScheduleDay(dayIdx, isNextWeek).getTime())
                : new Date();
            baseDate.setHours(preferredHour, preferredMinute, 0, 0);
            const now = new Date();
            if (
                baseDate.getFullYear() === now.getFullYear() &&
                baseDate.getMonth() === now.getMonth() &&
                baseDate.getDate() === now.getDate() &&
                baseDate.getTime() < now.getTime()
            ) {
                return new Date(now.getTime());
            }
            return baseDate;
        }
        window.getPlannedSlotReferenceDate = getPlannedSlotReferenceDate;

        function getWeeklyTrainingStatus() {
            const logs = typeof getWorkoutLogs === 'function' ? getWorkoutLogs() : [];
            const now = new Date();
            const todayIdx = now.getDay(); // 0=Paz, 1=Pzt ... 5=Cum, 6=Cmt
            const diffToMonday = todayIdx === 0 ? -6 : 1 - todayIdx;
            const monday = new Date(now);
            monday.setHours(0, 0, 0, 0);
            monday.setDate(now.getDate() + diffToMonday);

            const sunday = new Date(monday);
            sunday.setDate(monday.getDate() + 6);
            sunday.setHours(23, 59, 59, 999);

            const completedLogsThisWeek = [];
            const completedDaysSet = new Set();
            let completedToday = false;

            logs.forEach(lg => {
                const dObj = parseWorkoutLogDateLocal(lg);
                if (!dObj) return;
                if (dObj >= monday && dObj <= sunday) {
                    completedLogsThisWeek.push({ log: lg, dateObj: dObj });
                    completedDaysSet.add(dObj.getDay());
                    if (
                        dObj.getFullYear() === now.getFullYear() &&
                        dObj.getMonth() === now.getMonth() &&
                        dObj.getDate() === now.getDate()
                    ) {
                        completedToday = true;
                    }
                }
            });

            completedLogsThisWeek.sort((a, b) => b.dateObj.getTime() - a.dateObj.getTime());
            const sortedThisWeekRawLogs = completedLogsThisWeek.map(item => item.log);
            const lastCompletedDayIdx = completedLogsThisWeek.length > 0 ? completedLogsThisWeek[0].dateObj.getDay() : null;

            const completedThisWeekCount = Math.max(sortedThisWeekRawLogs.length, completedDaysSet.size);
            // Cuma günü antrenman tamamlanmışsa, veya bu hafta >=3 antrenman bittiyse, veya Cumartesi/Pazar ise bu haftanın ana döngüsü tamamlanmıştır -> Gelecek Hafta hedeflenir
            const isThisWeekComplete =
                completedThisWeekCount >= 3 ||
                (todayIdx === 5 && completedToday) ||
                todayIdx === 6 ||
                todayIdx === 0;

            const splitLabelMap = {
                full_body: 'Tüm Vücut',
                upper: 'Üst Vücut',
                lower: 'Alt Vücut & Bacak',
                upper_push: 'İtiş (Göğüs • Omuz • Triceps)',
                upper_pull: 'Çekiş (Sırt • Kanat • Biceps)',
                arms_shoulders: 'Kol & Omuz Zırhı',
                core_cond: 'Karın & Kondisyon'
            };

            const activeSplit = (Array.isArray(selectedSplits) && selectedSplits.length > 0) ? selectedSplits[0] : 'full_body';
            const activeSplitLabel = splitLabelMap[activeSplit] || 'Tüm Vücut';

            return {
                completedThisWeekCount,
                completedDays: Array.from(completedDaysSet),
                completedLogsThisWeek: sortedThisWeekRawLogs,
                lastCompletedLogThisWeek: sortedThisWeekRawLogs[0] || null,
                lastCompletedDayIdx,
                completedToday,
                todayIdx,
                todayName: (typeof DAY_NAMES_TR !== 'undefined' && DAY_NAMES_TR[todayIdx]) ? DAY_NAMES_TR[todayIdx] : 'Bugün',
                isThisWeekComplete,
                recommendedTargetWeek: isThisWeekComplete ? 'next' : 'current',
                activeSplit,
                activeSplitLabel
            };
        }
        window.getWeeklyTrainingStatus = getWeeklyTrainingStatus;

        function renderAiHybridHeroBanner() {
            const telemetry = getAiDoctrineTelemetry();
            const wkStatus = getWeeklyTrainingStatus();
            const badge = document.getElementById('aiDoctrineCurrentBadge');
            const teaser = document.getElementById('aiDoctrineHeroQuickTeaser');
            const stats = document.getElementById('aiDoctrineHeroQuickStats');

            const activeDoc = AI_DOCTRINES[currentSelectedDoctrine] || AI_DOCTRINES.bb_hybrid;

            if (badge) {
                badge.textContent = `${activeDoc.name} • ${wkStatus.activeSplitLabel}`;
            }

            if (teaser) {
                const note = '<div style="margin-top:4px; font-size:13px; color:var(--text-muted); font-weight:600;">Kas Gelişimi ve Kondisyon Dengeli Planlama</div>';
                if (telemetry.totalLogsCount > 0 && telemetry.hasExerciseHistory) {
                    teaser.innerHTML = `<strong>Antrenman Özeti:</strong> Son ${telemetry.recentLogsCount} antrenmanın <strong>%${Math.round(telemetry.bbRatio * 100)}</strong> Kas, <strong>%${Math.round(telemetry.funcRatio * 100)}</strong> Kondisyon. Önerilen: <strong>${(AI_DOCTRINES[telemetry.recommendedDoctrine] || {}).name}</strong>.${note}`;
                } else {
                    teaser.innerHTML = `Antrenman geçmişini, kilo değişimini ve vücut ölçülerini dikkate alarak sana özel <strong>Kas + Kondisyon</strong> dengesini program öncesinde kurgular.${note}`;
                }
            }

            if (stats) {
                const pills = [];
                pills.push(`<span class="ai-rec-pill">${telemetry.totalLogsCount || 0} seans</span>`);
                pills.push(`<span class="ai-rec-pill">Kas ve fonksiyonel gelişim</span>`);
                if (wkStatus.completedThisWeekCount > 0) {
                    if (wkStatus.isThisWeekComplete) {
                        pills.push(`<span class="ai-rec-pill" style="border-color:rgba(74,222,128,0.45); color:#86EFAC;">Bu hafta ${wkStatus.completedThisWeekCount} seans bitti • Hedef: Gelecek Hafta</span>`);
                    } else {
                        pills.push(`<span class="ai-rec-pill">Bu hafta ${wkStatus.completedThisWeekCount}/3 tamamlandı</span>`);
                    }
                }
                stats.innerHTML = pills.join('');
            }
            if (typeof renderInlineReadinessSummary === 'function') {
                renderInlineReadinessSummary(telemetry);
            }
        }

        window.aiGeneratorScope = 'single';
        window.selectedAiWeeklyTemplate = 'ai_auto';

        const AI_WEEKLY_TPL_LABELS = {
            ai_auto: 'Otomatik Haftalık Denge',
            auto: 'Otomatik Haftalık Denge',
            upper_lower_full: '3 Gün • Üst / Alt / Tüm Vücut',
            fullbody_3day: '3 Gün • Tüm Vücut',
            full_body_abc: '3 Gün • Tüm Vücut',
            upper_lower_4day: '4 Gün • Üst / Alt',
            flow_complex_3day: '3 Gün • Çelik Akışı'
        };

        function resolveAutoWeeklyTemplateKey() {
            const ctx = (typeof getRecentAndScheduledMuscleContext === 'function') ? getRecentAndScheduledMuscleContext() : null;
            if (ctx) {
                if (ctx.totalSessionsLastWeek >= 4) {
                    return 'upper_lower_4day';
                }
                const lastMap = ctx.lastSessionMuscleSets || {};
                const lastLeg = Number(lastMap['Bacak']) || 0;
                const lastUpper = (Number(lastMap['Göğüs']) || 0) + (Number(lastMap['Sırt']) || 0) + (Number(lastMap['Omuz']) || 0);
                if (lastLeg >= 3 && lastUpper >= 6) {
                    return 'fullbody_3day';
                }
                if (ctx.totalSessionsMonth < 5) {
                    return 'fullbody_3day';
                }
                const topDef = Array.isArray(ctx.deficitFocusKeys) && ctx.deficitFocusKeys.length > 0 ? ctx.deficitFocusKeys[0] : '';
                if (topDef === 'back' || topDef === 'chest' || topDef === 'shoulders') {
                    return 'upper_lower_full';
                }
                if (topDef === 'legs') {
                    return 'upper_lower_full';
                }
            }
            return 'upper_lower_full';
        }

        function setAiGeneratorScope(scope) {
            window.aiGeneratorScope = (scope === 'weekly') ? 'weekly' : (scope === 'flow_complex' ? 'flow_complex' : 'single');
            const btnW = document.getElementById('aiScopeBtnWeekly');
            const btnS = document.getElementById('aiScopeBtnSingle');
            const btnF = document.getElementById('aiScopeBtnFlow');
            const gridW = document.getElementById('aiWeeklyTemplateGrid');
            const splitPanel = document.getElementById('genStepPanelSplit');
            const durPanel = document.getElementById('genStepPanelDuration');
            const flowSec = document.getElementById('flowConceptSection');
            const flowNotice = document.getElementById('flowParamNotice');
            const equipWrap = document.getElementById('equipChipsWrap');
            const paramGrid = document.querySelector('#paramSection .param-grid');
            const ctaBtn = document.getElementById('btnUnifiedAiGenerate');
            const hintEl = document.getElementById('aiQuickPreviewHint');
            const lblSplit = document.getElementById('selectedSplitLabel');

            if (btnW) btnW.classList.toggle('active', window.aiGeneratorScope === 'weekly');
            if (btnS) btnS.classList.toggle('active', window.aiGeneratorScope === 'single');
            if (btnF) btnF.classList.toggle('active', window.aiGeneratorScope === 'flow_complex');

            if (gridW) {
                gridW.style.display = (window.aiGeneratorScope === 'weekly') ? '' : 'none';
                gridW.classList.toggle('is-hidden-grid', window.aiGeneratorScope !== 'weekly');
            }
            if (splitPanel) {
                splitPanel.style.opacity = (window.aiGeneratorScope === 'single') ? '1' : '0.48';
                splitPanel.style.pointerEvents = (window.aiGeneratorScope === 'single') ? 'auto' : 'none';
            }
            if (durPanel) {
                durPanel.style.opacity = (window.aiGeneratorScope === 'flow_complex') ? '0.48' : '1';
                durPanel.style.pointerEvents = (window.aiGeneratorScope === 'flow_complex') ? 'none' : 'auto';
            }
            if (flowSec) {
                flowSec.style.display = (window.aiGeneratorScope === 'flow_complex') ? 'block' : 'none';
            }

            if (window.aiGeneratorScope === 'flow_complex') {
                if (!window._preFlowGeneratorSnapshot) {
                    const sEl = document.getElementById('paramStyle');
                    const gEl = document.getElementById('paramGoal');
                    const dEl = document.getElementById('paramDuration');
                    window._preFlowGeneratorSnapshot = {
                        equipments: Array.isArray(selectedEquipments) ? [...selectedEquipments] : ['dumbbell', 'bodyweight'],
                        style: sEl ? sEl.value : 'superset',
                        goal: gEl ? gEl.value : 'hypertrophy',
                        duration: dEl ? dEl.value : '45'
                    };
                }
                if (lblSplit) lblSplit.innerText = 'Çelik Akışı (20 Dk Dambıl Kompleksi)';

                if (equipWrap) equipWrap.classList.add('is-flow-locked');
                if (paramGrid) paramGrid.classList.add('is-flow-locked');
                if (flowNotice) flowNotice.style.display = 'block';

                selectedEquipments = ['dumbbell'];
                if (typeof renderEquipChips === 'function') renderEquipChips();
                const equipLbl = document.getElementById('selectedEquipLabel');
                if (equipLbl) equipLbl.innerText = 'Dambıl (Çelik Akışı için Sabit)';

                const styleEl = document.getElementById('paramStyle');
                const goalEl = document.getElementById('paramGoal');
                const durEl = document.getElementById('paramDuration');
                if (styleEl) styleEl.value = 'complex';
                if (goalEl) goalEl.value = 'endurance';
                if (durEl) durEl.value = '20';
                updateSelectedParamLabel();

                if (ctaBtn) ctaBtn.innerHTML = `${CANVA_ICONS.bolt} Çelik Akışını Oluştur`;
                if (hintEl) hintEl.textContent = '20 dk kesintisiz akış taslağı hazırlanır • Onaylamadan takvime eklenmez';
            } else {
                if (window._preFlowGeneratorSnapshot) {
                    const snap = window._preFlowGeneratorSnapshot;
                    window._preFlowGeneratorSnapshot = null;
                    if (Array.isArray(snap.equipments) && snap.equipments.length > 0) {
                        selectedEquipments = [...snap.equipments];
                    }
                    const styleEl = document.getElementById('paramStyle');
                    const goalEl = document.getElementById('paramGoal');
                    const durEl = document.getElementById('paramDuration');
                    if (styleEl && snap.style) styleEl.value = snap.style;
                    if (goalEl && snap.goal) goalEl.value = snap.goal;
                    if (durEl && snap.duration) durEl.value = snap.duration;
                }
                if (equipWrap) equipWrap.classList.remove('is-flow-locked');
                if (paramGrid) paramGrid.classList.remove('is-flow-locked');
                if (flowNotice) flowNotice.style.display = 'none';

                if (typeof renderEquipChips === 'function') renderEquipChips();
                if (typeof updateSelectedEquipLabel === 'function') updateSelectedEquipLabel();
                if (typeof updateSelectedParamLabel === 'function') updateSelectedParamLabel();

                if (window.aiGeneratorScope === 'weekly') {
                    if (lblSplit) {
                        lblSplit.innerText = AI_WEEKLY_TPL_LABELS[window.selectedAiWeeklyTemplate] || 'Otomatik Haftalık Denge';
                    }
                    if (ctaBtn) ctaBtn.innerHTML = `${CANVA_ICONS.bolt} Haftalık Program Oluştur`;
                    if (hintEl) hintEl.textContent = 'Onaylamadan takvime eklenmez';
                } else {
                    if (Array.isArray(selectedSplits) && selectedSplits.some(s => !UI_DAILY_ALLOWED_SPLITS.has(s))) {
                        selectedSplits = normalizeDailyUiSplits(selectedSplits);
                        selectedSplit = selectedSplits[0] || 'full_body';
                    }
                    if (typeof renderSplitCards === 'function') renderSplitCards();
                    if (typeof updateSelectedSplitLabel === 'function') updateSelectedSplitLabel();
                    if (ctaBtn) ctaBtn.innerHTML = `${CANVA_ICONS.bolt} Program Oluştur`;
                    if (hintEl) hintEl.textContent = 'Onaylamadan takvime eklenmez';
                }
            }
        }
        window.setAiGeneratorScope = setAiGeneratorScope;

        function selectAiWeeklyTemplateCard(tplKey) {
            const normalizedKey = (tplKey === 'full_body_abc') ? 'fullbody_3day' : ((tplKey === 'ppl_3day') ? 'upper_lower_full' : (tplKey || 'ai_auto'));
            window.selectedAiWeeklyTemplate = normalizedKey;
            document.querySelectorAll('#aiWeeklyTemplateGrid .split-card').forEach(card => {
                const key = card.getAttribute('data-wk-tpl');
                card.classList.toggle('selected', key === window.selectedAiWeeklyTemplate);
            });
            const lblEl = document.getElementById('selectedSplitLabel');
            if (lblEl && window.aiGeneratorScope === 'weekly') {
                lblEl.innerText = AI_WEEKLY_TPL_LABELS[window.selectedAiWeeklyTemplate] || 'Haftalık • AI Otomatik Teşhis';
            }
            const wkTplSelect = document.getElementById('aiModalWeeklyTemplateSelect');
            if (wkTplSelect && (AI_WEEKLY_TEMPLATES[window.selectedAiWeeklyTemplate] || window.selectedAiWeeklyTemplate === 'ai_auto')) {
                wkTplSelect.value = window.selectedAiWeeklyTemplate;
            }
        }
        window.selectAiWeeklyTemplateCard = selectAiWeeklyTemplateCard;

        const SPLIT_MUSCLE_INFO_MAP = {
            full_body: {
                title: 'Tüm Vücut (Full Body)',
                muscles: ['Göğüs', 'Sırt & Kanat', 'Omuz', 'Bacak & Kalça', 'Ön & Arka Kol', 'Karın & Core']
            },
            upper_push: {
                title: 'Üst İtiş (Push)',
                muscles: ['Göğüs (Üst • Orta • Alt)', 'Omuz (Ön & Yan Deltoid)', 'Triceps (Arka Kol)']
            },
            upper_pull: {
                title: 'Üst Çekiş (Pull)',
                muscles: ['Sırt & Kanat (Latissimus)', 'Orta Sırt & Trapez', 'Arka Omuz (Rear Deltoid)', 'Biceps (Ön Kol)']
            },
            lower: {
                title: 'Alt Vücut & Bacak',
                muscles: ['Ön Bacak (Quadriceps)', 'Arka Bacak (Hamstring)', 'Kalça (Gluteus)', 'Baldır (Calves)']
            },
            upper: {
                title: 'Tüm Üst Vücut',
                muscles: ['Göğüs', 'Sırt & Kanat', 'Omuz (Ön • Yan • Arka)', 'Biceps (Ön Kol)', 'Triceps (Arka Kol)']
            },
            core: {
                title: 'Karın & Core',
                muscles: ['Üst & Alt Karın', 'Yan Karın (Obliques)', 'Derin Merkez & Bel (Core)']
            },
            functional: {
                title: 'Fonksiyonel & Kondisyon',
                muscles: ['Tüm Vücut Kas Zinciri', 'Kalça & Arka Zincir', 'Omuz & Merkez Stabilizasyon']
            },
            flow_complex: {
                title: 'Çelik Akışı (Flow Kompleks)',
                muscles: ['Çok Fazlı Birleşik Hareketler', 'Kalça-Bacak-Omuz Hibrit İtiş', 'Arka Zincir & Torasik Mobilite']
            },
            flow_complex_3day: {
                title: 'Çelik Akışı — Kompleks (3 Gün)',
                muscles: ['1. Gün: Kuvvet & İtiş Akışı', '2. Gün: Arka Zincir & Omuz Akışı', '3. Gün: Tam Vücut Metcon Akışı']
            },
            ai_auto: {
                title: 'AI Otomatik Teşhis',
                muscles: ['Haftalık Eksik Kalan Kaslar', 'Göğüs • Sırt • Omuz • Kol', 'Bacak • Kalça • Core']
            },
            upper_lower_full: {
                title: 'Üst • Alt • Tüm Vücut (3 Gün)',
                muscles: ['1. Gün: Göğüs • Sırt • Omuz • Kol', '2. Gün: Bacak • Kalça • Core', '3. Gün: Tüm Vücut']
            },
            fullbody_3day: {
                title: '3 Gün Tüm Vücut (A / B / C)',
                muscles: ['Her Gün: Göğüs • Sırt • Omuz', 'Her Gün: Bacak • Kalça • Kol • Core']
            },
            full_body_abc: {
                title: '3 Gün Tüm Vücut (A / B / C)',
                muscles: ['Her Gün: Göğüs • Sırt • Omuz', 'Her Gün: Bacak • Kalça • Kol • Core']
            },
            upper_lower_4day: {
                title: '4 Gün Üst / Alt Vücut',
                muscles: ['Pzt & Per: Göğüs • Sırt • Omuz • Kol', 'Sal & Cum: Bacak • Kalça • Core']
            }
        };

        let activeSplitPopoverKey = null;

        function closeSplitMusclePopover() {
            const existing = document.getElementById('splitMusclePopover');
            if (existing) existing.remove();
            document.querySelectorAll('.split-info-btn.active').forEach(b => b.classList.remove('active'));
            activeSplitPopoverKey = null;
        }
        window.closeSplitMusclePopover = closeSplitMusclePopover;

        function toggleSplitMusclePopover(event, key) {
            if (event) {
                event.stopPropagation();
                event.preventDefault();
            }
            const info = SPLIT_MUSCLE_INFO_MAP[key];
            if (!info) return;

            if (activeSplitPopoverKey === key && document.getElementById('splitMusclePopover')) {
                closeSplitMusclePopover();
                return;
            }

            closeSplitMusclePopover();
            activeSplitPopoverKey = key;

            const btn = event && event.currentTarget ? event.currentTarget : null;
            if (btn) btn.classList.add('active');

            const pop = document.createElement('div');
            pop.id = 'splitMusclePopover';
            pop.className = 'split-muscle-popover';
            pop.setAttribute('role', 'dialog');
            pop.setAttribute('aria-label', info.title);
            pop.onclick = (e) => e.stopPropagation();

            const pillsHtml = info.muscles.map(m => `
                <span class="split-pop-muscle-pill">
                    <span class="cv-muscle-dot"></span>${escapeHTML(m)}
                </span>
            `).join('');

            pop.innerHTML = `
                <div class="split-pop-header">
                    <span class="split-pop-title">${escapeHTML(info.title)}</span>
                    <button type="button" class="split-pop-close" onclick="closeSplitMusclePopover()" aria-label="Kapat">✕</button>
                </div>
                <div class="split-pop-sub">HEDEF KAS GRUPLARI</div>
                <div class="split-pop-pills">${pillsHtml}</div>
            `;

            document.body.appendChild(pop);

            if (btn) {
                const rect = btn.getBoundingClientRect();
                const popRect = pop.getBoundingClientRect();
                const vw = window.innerWidth;
                const vh = window.innerHeight;

                let top = rect.bottom + 8;
                if (top + popRect.height > vh - 12) {
                    top = Math.max(12, rect.top - popRect.height - 8);
                }
                let left = rect.right - popRect.width;
                if (left < 12) left = 12;
                if (left + popRect.width > vw - 12) left = vw - popRect.width - 12;

                pop.style.top = `${Math.round(top)}px`;
                pop.style.left = `${Math.round(left)}px`;
            }
        }
        window.toggleSplitMusclePopover = toggleSplitMusclePopover;

        document.addEventListener('click', (e) => {
            if (activeSplitPopoverKey && !e.target.closest('#splitMusclePopover') && !e.target.closest('.split-info-btn')) {
                closeSplitMusclePopover();
            }
        });
        window.addEventListener('scroll', () => {
            if (activeSplitPopoverKey) closeSplitMusclePopover();
        }, { passive: true });

        window.activePrecheckState = {
            scope: 'single',
            fatigue: 'none',
            scaleTrend: 'stable',
            isScaleFresh: false,
            scaleAgeDays: null
        };
        window._pendingPrecheckTplKey = null;
        window._pendingPrecheckSwitchToGenerator = false;

        function evaluateScaleFreshness30Days() {
            const logs = typeof getScaleLogs === 'function' ? getScaleLogs() : [];
            if (!Array.isArray(logs) || logs.length === 0 || !logs[0] || !logs[0].date) {
                return { isFresh: false, ageDays: null, latest: null };
            }
            const dObj = new Date(logs[0].date);
            if (isNaN(dObj.getTime())) {
                return { isFresh: false, ageDays: null, latest: null };
            }
            const ageDays = Math.floor((Date.now() - dObj.getTime()) / (24 * 60 * 60 * 1000));
            return {
                isFresh: ageDays <= 30,
                ageDays,
                latest: logs[0]
            };
        }
        window.evaluateScaleFreshness30Days = evaluateScaleFreshness30Days;

        function applyQuickPrecheckGroupStyle(groupId, selectedVal) {
            const grp = document.getElementById(groupId);
            if (!grp) return;
            grp.querySelectorAll('button[data-val]').forEach(btn => {
                const isSel = btn.getAttribute('data-val') === selectedVal;
                if (btn.classList && typeof btn.classList.toggle === 'function') {
                    btn.classList.toggle('is-selected', isSel);
                }
                btn.style.background = isSel ? 'linear-gradient(135deg, #8B5CF6 0%, #6D28D9 100%)' : '#121024';
                btn.style.backgroundColor = isSel ? '#7C3AED' : '#121024';
                btn.style.color = isSel ? '#FFFFFF' : '#94A3B8';
                btn.style.borderColor = isSel ? '#A78BFA' : 'rgba(167, 139, 250, 0.2)';
                btn.style.fontWeight = isSel ? '800' : '700';
            });
        }

        function selectQuickPrecheckScope(val) {
            window.activePrecheckState.scope = (val === 'weekly') ? 'weekly' : 'single';
            applyQuickPrecheckGroupStyle('aiPrecheckScopeGroup', window.activePrecheckState.scope);
            const noteEl = document.getElementById('aiPrecheckWeekProgressNote');
            if (noteEl) {
                const wkStatus = typeof getWeeklyTrainingStatus === 'function' ? getWeeklyTrainingStatus() : { completedThisWeekCount: 0, isThisWeekComplete: false };
                if (window.activePrecheckState.scope === 'weekly') {
                    noteEl.style.display = 'block';
                    if (wkStatus.completedThisWeekCount > 0 && !wkStatus.isThisWeekComplete) {
                        const rem = Math.max(1, 3 - wkStatus.completedThisWeekCount);
                        noteEl.textContent = `Bu hafta ${wkStatus.completedThisWeekCount} gün tamamlandı; kalan ${rem} gün eksiklere göre kurulur.`;
                    } else if (wkStatus.completedThisWeekCount >= 3) {
                        noteEl.textContent = `Bu hafta ${wkStatus.completedThisWeekCount} gün tamamlandı; gelecek hafta planı hazırlanır.`;
                    } else {
                        noteEl.textContent = `Geçmiş eksikleri kapatan haftalık plan hazırlanır.`;
                    }
                } else {
                    if (wkStatus.completedThisWeekCount > 0) {
                        noteEl.style.display = 'block';
                        noteEl.textContent = `Bu haftaki ${wkStatus.completedThisWeekCount} seans ve geçmiş eksikler baz alınır.`;
                    } else {
                        noteEl.style.display = 'none';
                    }
                }
            }
        }
        window.selectQuickPrecheckScope = selectQuickPrecheckScope;

        function selectQuickPrecheckFatigue(val) {
            window.activePrecheckState.fatigue = val || 'none';
            applyQuickPrecheckGroupStyle('aiPrecheckFatigueGroup', window.activePrecheckState.fatigue);
        }
        window.selectQuickPrecheckFatigue = selectQuickPrecheckFatigue;

        function selectQuickPrecheckScale(val) {
            window.activePrecheckState.scaleTrend = val || 'stable';
            applyQuickPrecheckGroupStyle('aiPrecheckScaleGroup', window.activePrecheckState.scaleTrend);
        }
        window.selectQuickPrecheckScale = selectQuickPrecheckScale;

        function openQuickAiPrecheckModal(preferredTplKey = null, switchToGen = false) {
            window._pendingPrecheckTplKey = preferredTplKey;
            window._pendingPrecheckSwitchToGenerator = Boolean(switchToGen);

            const scaleCheck = evaluateScaleFreshness30Days();
            window.activePrecheckState.isScaleFresh = scaleCheck.isFresh;
            window.activePrecheckState.scaleAgeDays = scaleCheck.ageDays;

            selectQuickPrecheckScope(window.activePrecheckState.scope || 'single');
            selectQuickPrecheckFatigue(window.activePrecheckState.fatigue || 'none');
            selectQuickPrecheckScale(window.activePrecheckState.scaleTrend || 'stable');

            const freshEl = document.getElementById('aiPrecheckScaleFreshNotice');
            const staleRow = document.getElementById('aiPrecheckScaleStaleRow');
            const staleBadge = document.getElementById('aiPrecheckScaleStaleBadge');

            if (scaleCheck.isFresh) {
                if (freshEl) freshEl.style.display = 'block';
                if (staleRow) staleRow.style.display = 'none';
            } else {
                if (freshEl) freshEl.style.display = 'none';
                if (staleRow) staleRow.style.display = 'block';
                if (staleBadge) {
                    staleBadge.textContent = scaleCheck.ageDays !== null
                        ? `Tartı Eski (${scaleCheck.ageDays} Gün)`
                        : 'Tartı Kaydı Yok';
                }
            }

            const modal = document.getElementById('aiQuickPrecheckModal');
            if (modal) modal.classList.add('active');
        }
        window.openQuickAiPrecheckModal = openQuickAiPrecheckModal;

        function closeQuickAiPrecheckModal() {
            const modal = document.getElementById('aiQuickPrecheckModal');
            if (modal) modal.classList.remove('active');
        }
        window.closeQuickAiPrecheckModal = closeQuickAiPrecheckModal;

        async function confirmQuickAiPrecheckAndGenerate() {
            closeQuickAiPrecheckModal();
            if (window._pendingPrecheckSwitchToGenerator && typeof switchTab === 'function') {
                switchTab('generatorTab');
            }
            await handleQuickAiGenerate(window._pendingPrecheckTplKey, true);
        }
        window.confirmQuickAiPrecheckAndGenerate = confirmQuickAiPrecheckAndGenerate;

        function getLatestCompletedStrengthSessionContext() {
            const logs = (typeof getWorkoutLogs === 'function') ? getWorkoutLogs() : [];
            if (!Array.isArray(logs) || logs.length === 0) return null;
            const nowMs = (typeof window !== 'undefined' && typeof window.__celikNowMs === 'function')
                ? window.__celikNowMs()
                : Date.now();
            const db = (typeof EXERCISES_DB !== 'undefined' && Array.isArray(EXERCISES_DB)) ? EXERCISES_DB : [];
            const resolveEx = (exItem) => {
                if (!exItem || db.length === 0) return exItem;
                const rawId = String(exItem.id || exItem.exId || '').trim();
                if (rawId) {
                    const byId = db.find(e => e.id === rawId);
                    if (byId) return byId;
                }
                const cleanName = (typeof normSearchText === 'function') ? normSearchText(exItem.name || rawId) : String(exItem.name || rawId).toLowerCase();
                if (!cleanName) return exItem;
                return db.find(e => {
                    const en = (typeof normSearchText === 'function') ? normSearchText(e.name) : String(e.name || '').toLowerCase();
                    return en === cleanName;
                }) || exItem;
            };

            const parsed = logs
                .filter(lg => lg && lg.deleted !== true && !lg.isVirtualPlanned && !lg.isCardioActivity && Array.isArray(lg.exercises) && lg.exercises.length > 0)
                .map(lg => ({ log: lg, dateObj: (typeof parseWorkoutLogDateLocal === 'function') ? parseWorkoutLogDateLocal(lg) : new Date(lg.date || lg.createdAt || 0) }))
                .filter(item => item.dateObj && !isNaN(item.dateObj.getTime()) && item.dateObj.getTime() <= nowMs + 60000)
                .sort((a, b) => b.dateObj.getTime() - a.dateObj.getTime());

            for (const item of parsed) {
                const lg = item.log;
                const hasAnyExplicitCompleted = lg.exercises.some(e =>
                    (e && e.completedSetsCount !== undefined && Number(e.completedSetsCount) > 0) ||
                    (e && Array.isArray(e.sets) && e.sets.some(s => s && s.completed))
                );
                const exerciseIds = new Set();
                const exerciseNames = [];
                const workedBroadSubKeys = new Set();
                let strengthCount = 0;

                lg.exercises.forEach(ex => {
                    if (!ex || ex.isInterSetExtra) return;
                    if (hasAnyExplicitCompleted) {
                        const explicitZero = (ex.completedSetsCount !== undefined && ex.completedSetsCount !== null && Number(ex.completedSetsCount) === 0) ||
                            (Array.isArray(ex.sets) && ex.sets.length > 0 && ex.sets.every(s => s && s.completed === false));
                        if (explicitZero) return;
                    }
                    const dbEx = resolveEx(ex);
                    const exMode = (typeof getExerciseMetricMode === 'function') ? getExerciseMetricMode(dbEx || ex) : 'reps';
                    const isCardioOnly = (dbEx && (dbEx.category === 'cardio' || dbEx.id === 'bw_jump_rope')) || exMode === 'cardio_min';
                    if (isCardioOnly) return;

                    strengthCount++;
                    const cid = (dbEx && dbEx.id) ? String(dbEx.id) : '';
                    const rid = String(ex.id || ex.exId || '').trim();
                    if (cid) exerciseIds.add(cid);
                    if (rid) exerciseIds.add(rid);
                    const nm = (dbEx && dbEx.name) || ex.name || cid || rid;
                    if (nm && !exerciseNames.includes(nm)) exerciseNames.push(nm);

                    const pKeys = (typeof getExercisePrimaryMuscleKeys === 'function') ? getExercisePrimaryMuscleKeys(dbEx || ex) : [];
                    pKeys.forEach(pk => { if (pk) workedBroadSubKeys.add(pk); });
                });

                if (strengthCount === 0 || exerciseIds.size === 0) continue;

                const MAIN_GROUPS = [
                    { key: 'chest_mid', label: 'Orta Göğüs', subKeys: ['chest_mid', 'chest_lower'], focusToken: 'göğüs' },
                    { key: 'chest_upper', label: 'Üst Göğüs', subKeys: ['chest_upper'], focusToken: 'göğüs' },
                    { key: 'back', label: 'Sırt & Kanat', subKeys: ['back_lats', 'back_mid'], focusToken: 'sırt' },
                    { key: 'shoulders', label: 'Omuz', subKeys: ['shoulders_front', 'shoulders_side', 'shoulders_rear'], focusToken: 'omuz' },
                    { key: 'quads', label: 'Ön Bacak', subKeys: ['legs_quad'], focusToken: 'bacak' },
                    { key: 'posterior_legs', label: 'Arka Bacak & Kalça', subKeys: ['legs_hamstrings', 'legs_glutes'], focusToken: 'bacak' },
                    { key: 'biceps', label: 'Ön Kol (Biceps)', subKeys: ['biceps'], focusToken: 'kol' },
                    { key: 'triceps', label: 'Arka Kol (Triceps)', subKeys: ['triceps_long', 'triceps_lateral'], focusToken: 'kol' },
                    { key: 'core', label: 'Karın / Core', subKeys: ['core_front', 'core_obliques'], focusToken: 'core' }
                ];

                const workedMuscleLabels = [];
                const unworkedMuscleLabels = [];
                const unworkedBroadSubKeys = [];
                MAIN_GROUPS.forEach(g => {
                    const isWorked = g.subKeys.some(sk => workedBroadSubKeys.has(sk));
                    if (isWorked) {
                        workedMuscleLabels.push(g.label);
                    } else {
                        unworkedMuscleLabels.push(g.label);
                        g.subKeys.forEach(sk => {
                            if (!unworkedBroadSubKeys.includes(sk)) unworkedBroadSubKeys.push(sk);
                        });
                    }
                });

                return {
                    title: lg.program || lg.title || lg.workoutName || 'Son Antrenman',
                    hoursAgo: Math.max(0, Math.round((nowMs - item.dateObj.getTime()) / 3600000)),
                    exerciseIds,
                    exerciseNames,
                    workedBroadSubKeys,
                    workedMuscleLabels,
                    unworkedMuscleLabels,
                    unworkedBroadSubKeys
                };
            }
            return null;
        }
        window.getLatestCompletedStrengthSessionContext = getLatestCompletedStrengthSessionContext;

        if (typeof window !== 'undefined' && typeof window.generatorFunctionalOnly !== 'boolean') {
            window.generatorFunctionalOnly = false;
        }
        function toggleGeneratorFunctionalOnly(forceVal = null) {
            const next = (forceVal === null || forceVal === undefined)
                ? !Boolean(typeof window !== 'undefined' && window.generatorFunctionalOnly)
                : Boolean(forceVal);
            if (typeof window !== 'undefined') window.generatorFunctionalOnly = next;
            const btn = document.getElementById('btnToggleFunctionalOnly');
            if (btn) {
                btn.classList.toggle('active', next);
                btn.setAttribute('aria-pressed', next ? 'true' : 'false');
            }
            return next;
        }
        window.toggleGeneratorFunctionalOnly = toggleGeneratorFunctionalOnly;

        function doesExerciseHitSoftenGroup(ex, softenGroups) {
            if (!ex || !(softenGroups instanceof Set) || softenGroups.size === 0) return false;
            const pMuscles = Array.isArray(ex.primaryMuscles) && ex.primaryMuscles.length > 0
                ? ex.primaryMuscles
                : (typeof getExercisePrimaryMuscleKeys === 'function' ? getExercisePrimaryMuscleKeys(ex) : []);
            return pMuscles.some(pm => {
                const s = String(pm || '').toLowerCase();
                if (s.startsWith('chest')) return softenGroups.has('chest');
                if (s.startsWith('back') || s === 'traps') return softenGroups.has('back');
                if (s.startsWith('shoulder')) return softenGroups.has('shoulders');
                if (s === 'biceps' || s.startsWith('triceps') || s === 'forearms' || s === 'brachialis') return softenGroups.has('arms');
                if (s.startsWith('legs') || s === 'quads' || s === 'hamstrings' || s === 'glutes' || s === 'calves') return softenGroups.has('legs');
                if (s.startsWith('core') || s === 'abs' || s === 'obliques') return softenGroups.has('core');
                return false;
            });
        }

        function buildCompactCatalogForAiPrompt(wishParsed = null, maxItems = 180, opts = {}) {
            if (typeof EXERCISES_DB === 'undefined' || !Array.isArray(EXERCISES_DB)) return [];
            const excludedIds = (wishParsed && wishParsed.excludedIds) ? wishParsed.excludedIds : new Set();
            const excludedKws = (wishParsed && Array.isArray(wishParsed.excludedKeywords)) ? wishParsed.excludedKeywords : [];
            const bannedPrevIds = (opts && opts.bannedExerciseIds instanceof Set) ? opts.bannedExerciseIds : new Set();
            const blockedSubKeys31 = (opts && opts.blockedSubKeys31 instanceof Set) ? opts.blockedSubKeys31 : new Set();
            const explicitTokensForCat = (wishParsed && Array.isArray(wishParsed.explicitFocusMuscles)) ? wishParsed.explicitFocusMuscles : [];
            const allowExplicitCardio = Boolean(wishParsed && wishParsed.wantsExplicitCardio);
            const functionalOnly = Boolean(typeof window !== 'undefined' && window.generatorFunctionalOnly === true);
            const loadRecovery = (typeof getRecentLoadRecoveryProfile === 'function') ? getRecentLoadRecoveryProfile() : { isFreshStart: true, softenMuscleGroups: new Set() };
            const baseFilter = (ex) => {
                if (!ex || !ex.id) return false;
                if (!allowExplicitCardio && typeof DURATION_EXCLUDED_CARDIO_IDS !== 'undefined' && DURATION_EXCLUDED_CARDIO_IDS.has(ex.id)) return false;
                if (bannedPrevIds.has(ex.id)) return false;
                if (functionalOnly && !(typeof isFunctionalFitnessExercise === 'function' && isFunctionalFitnessExercise(ex))) return false;
                if (!loadRecovery.isFreshStart && loadRecovery.softenMuscleGroups.size > 0 && typeof getExerciseFatigueLoad === 'function' && getExerciseFatigueLoad(ex) === 'high' && doesExerciseHitSoftenGroup(ex, loadRecovery.softenMuscleGroups)) return false;
                if (typeof isExerciseExcludedByUser === 'function' && isExerciseExcludedByUser(ex.id)) return false;
                if (typeof isExerciseEquipmentAvailable === 'function' && !isExerciseEquipmentAvailable(ex)) return false;
                if (excludedIds.has(ex.id)) return false;
                if (excludedKws.length > 0 && typeof normSearchText === 'function') {
                    const nName = normSearchText(ex.name || '');
                    const nId = normSearchText(ex.id || '');
                    if (excludedKws.some(kw => {
                        const nkw = normSearchText(kw);
                        return nkw.length >= 2 && (nName.includes(nkw) || nId.includes(nkw));
                    })) return false;
                }
                return true;
            };
            let eligible = EXERCISES_DB.filter(baseFilter);
            if (blockedSubKeys31.size > 0) {
                const unblocked = eligible.filter(ex => {
                    if (explicitTokensForCat.length > 0 && explicitTokensForCat.some(t => doesExerciseMatchFocusToken(ex, t))) return true;
                    const anat = (typeof getExerciseAnatomy === 'function') ? getExerciseAnatomy(ex) : null;
                    const p31 = (anat && Array.isArray(anat.primarySubKeys) && anat.primarySubKeys.length > 0)
                        ? anat.primarySubKeys
                        : ((typeof getExercisePrimaryMuscleKeys === 'function') ? getExercisePrimaryMuscleKeys(ex) : []);
                    return !p31.some(pk => blockedSubKeys31.has(pk));
                });
                if (unblocked.length >= 4) eligible = unblocked;
            }
            if (eligible.length <= maxItems) return eligible;
            // Kategori dengeli kırpma
            const buckets = {};
            eligible.forEach(ex => {
                const effCat = (typeof getEffectiveExerciseCategory === 'function') ? getEffectiveExerciseCategory(ex) : ex.category;
                const kind = (effCat === 'core' || ex.category === 'core')
                    ? 'core'
                    : ((typeof isExerciseFunctionalCategory === 'function' && isExerciseFunctionalCategory(ex))
                        ? 'functional'
                        : (ex.mechanic === 'isolation' ? 'isolation' : String(effCat || ex.category || 'other')));
                if (!buckets[kind]) buckets[kind] = [];
                buckets[kind].push(ex);
            });
            const picked = [];
            const keys = Object.keys(buckets);
            let idx = 0;
            while (picked.length < maxItems && keys.length > 0) {
                const k = keys[idx % keys.length];
                if (buckets[k].length > 0) {
                    picked.push(buckets[k].shift());
                } else {
                    keys.splice(idx % keys.length, 1);
                    continue;
                }
                idx++;
            }
            return picked;
        }

        function doesExerciseMatchFocusToken(ex, focusToken) {
            if (!ex || !focusToken) return false;
            const pk = (typeof getExercisePrimaryMuscleKeys === 'function') ? getExercisePrimaryMuscleKeys(ex) : [];
            const effCat = (typeof getEffectiveExerciseCategory === 'function') ? getEffectiveExerciseCategory(ex) : ex.category;
            switch (focusToken) {
                case 'core':
                    return effCat === 'core' || ex.category === 'core' || pk.some(k => k.startsWith('core_'));
                case 'göğüs':
                    return pk.some(k => k.startsWith('chest_'));
                case 'sırt':
                    return pk.some(k => k.startsWith('back_')) && !(pk.length > 0 && pk.every(k => k === 'traps'));
                case 'omuz':
                    return pk.some(k => k.startsWith('shoulders_'));
                case 'kol':
                    return pk.some(k => k === 'biceps' || k.startsWith('triceps_'));
                case 'bacak':
                    return pk.some(k => k.startsWith('legs_'));
                default:
                    return false;
            }
        }

        function buildValidatedAiWorkoutFromSelection(aiResult, context = {}) {
            if (!aiResult || typeof aiResult !== 'object') return null;
            const db = Array.isArray(context.catalog)
                ? context.catalog
                : (typeof EXERCISES_DB !== 'undefined' && Array.isArray(EXERCISES_DB) ? EXERCISES_DB : []);
            if (db.length === 0) return null;

            const byId = new Map();
            db.forEach(ex => {
                if (ex && ex.id) byId.set(String(ex.id), ex);
            });

            const rawList = Array.isArray(aiResult.exercises)
                ? aiResult.exercises
                : (Array.isArray(aiResult.exerciseIds) ? aiResult.exerciseIds.map(id => ({ id })) : []);
            if (rawList.length === 0) return null;

            const isRevision = Boolean(context.isRevision);
            const wishParsed = context.wishParsed || { excludedIds: new Set(), excludedKeywords: [], appliedFilters: [], explicitFocusMuscles: [] };
            const allowRepeatPrev = Boolean(wishParsed && wishParsed.wantsRepeatPrevWorkout);
            const lastCompleted = (!isRevision && !allowRepeatPrev && typeof getLatestCompletedStrengthSessionContext === 'function')
                ? getLatestCompletedStrengthSessionContext()
                : null;
            const bannedPrevIds = (!isRevision && !allowRepeatPrev && lastCompleted && lastCompleted.exerciseIds instanceof Set)
                ? lastCompleted.exerciseIds
                : new Set();
            const recentHistCtx = (!isRevision && !allowRepeatPrev)
                ? ((context.activeWeeklyCtx && context.activeWeeklyCtx.adjacentPrevDaySubKeys31 instanceof Set)
                    ? context.activeWeeklyCtx
                    : ((typeof getRecentAndScheduledMuscleContext === 'function') ? getRecentAndScheduledMuscleContext() : {}))
                : (context.activeWeeklyCtx || {});
            const recentBlocked31 = (!isRevision && !allowRepeatPrev && recentHistCtx && recentHistCtx.adjacentPrevDaySubKeys31 instanceof Set)
                ? new Set(recentHistCtx.adjacentPrevDaySubKeys31)
                : new Set();
            let autoAvoidedFatiguedCount = 0;

            const style = normalizeLegacyWorkoutStyle(context.style || 'superset');
            const goal = context.goal || 'hypertrophy';
            const scheme = context.scheme || getRepAndRestScheme(goal, style);
            const usedIds = new Set();
            const chosenExercises = [];

            for (const item of rawList) {
                const rawId = typeof item === 'string' ? item : (item && (item.id || item.exerciseId));
                if (!rawId) continue;
                const cleanId = String(rawId).trim();
                const origEx = byId.get(cleanId);
                if (!origEx) continue;
                if (typeof window !== 'undefined' && window.generatorFunctionalOnly === true && !(typeof isFunctionalFitnessExercise === 'function' && isFunctionalFitnessExercise(origEx))) continue;
                if (!(wishParsed && wishParsed.wantsExplicitCardio) && typeof DURATION_EXCLUDED_CARDIO_IDS !== 'undefined' && DURATION_EXCLUDED_CARDIO_IDS.has(origEx.id)) continue;
                if (bannedPrevIds.has(origEx.id)) continue;
                if (usedIds.has(origEx.id)) continue;
                if (typeof isExerciseExcludedByUser === 'function' && isExerciseExcludedByUser(origEx.id)) continue;
                if (typeof isExerciseEquipmentAvailable === 'function' && !isExerciseEquipmentAvailable(origEx)) continue;
                if (wishParsed.excludedIds && wishParsed.excludedIds.has(origEx.id)) continue;
                if (Array.isArray(wishParsed.excludedKeywords) && wishParsed.excludedKeywords.length > 0 && typeof normSearchText === 'function') {
                    const exNameNorm = normSearchText(origEx.name || '');
                    const exIdNorm = normSearchText(origEx.id || '');
                    const famNorm = normSearchText((typeof getExerciseMovementFamily === 'function' ? getExerciseMovementFamily(origEx) : '') || '');
                    const hitsExcluded = wishParsed.excludedKeywords.some(kw => {
                        const nkw = normSearchText(kw);
                        return nkw.length >= 2 && (exNameNorm.includes(nkw) || exIdNorm.includes(nkw) || famNorm.includes(nkw));
                    });
                    if (hitsExcluded) continue;
                }

                usedIds.add(origEx.id);
                const clone = Object.assign({}, origEx);
                const reqSets = Number(item && (item.targetSets || item.sets));
                if (Number.isFinite(reqSets) && reqSets >= 1 && reqSets <= 6) {
                    clone.targetSets = Math.round(reqSets);
                } else {
                    clone.targetSets = Number((scheme && scheme.sets) || 3);
                }
                const reqReps = item && (item.targetReps || item.reps);
                clone.targetReps = (reqReps !== undefined && reqReps !== null && String(reqReps).trim() !== '')
                    ? String(reqReps).trim().slice(0, 24)
                    : String((scheme && scheme.reps) || '10');
                const reqRest = Number(item && (item.restSec || item.rest));
                clone.restSec = (Number.isFinite(reqRest) && reqRest >= 15 && reqRest <= 240)
                    ? Math.round(reqRest)
                    : Number((scheme && scheme.rest) || 60);
                if (item && item.note) {
                    clone.aiCoachReason = String(item.note).trim().slice(0, 120);
                }
                chosenExercises.push(clone);
            }

            if (!isRevision) {
                const isUnlimitedDur = Boolean(context.isUnlimitedDuration);
                const reqDur = Number(context.requestedDurationMin || 45);
                const minCount = isUnlimitedDur ? 7 : (reqDur >= 60 ? 6 : (reqDur >= 45 ? 5 : (reqDur >= 30 ? 4 : 3)));
                const maxCount = isUnlimitedDur ? 12 : (reqDur >= 60 ? 10 : (reqDur >= 45 ? 8 : (reqDur >= 30 ? 7 : 5)));
                const preferNonFunc = Boolean(wishParsed && wishParsed.wantsMissingMuscles && wishParsed.preferredDoctrine !== 'func_pure' && wishParsed.preferredDoctrine !== 'func_hybrid');

                const isEligibleReplacement = (cand) => {
                    if (!cand || !cand.id) return false;
                    if (usedIds.has(cand.id) || bannedPrevIds.has(cand.id)) return false;
                    if (typeof window !== 'undefined' && window.generatorFunctionalOnly === true && !(typeof isFunctionalFitnessExercise === 'function' && isFunctionalFitnessExercise(cand))) return false;
                    if (!(wishParsed && wishParsed.wantsExplicitCardio) && typeof DURATION_EXCLUDED_CARDIO_IDS !== 'undefined' && DURATION_EXCLUDED_CARDIO_IDS.has(cand.id)) return false;
                    if (!(wishParsed && wishParsed.wantsExplicitCardio) && /jumping_jack|high_knees|running|walking|jump_rope|skater|shuffle|squat_thrust/i.test(cand.id || '')) return false;
                    if (typeof isExerciseExcludedByUser === 'function' && isExerciseExcludedByUser(cand.id)) return false;
                    if (typeof isExerciseEquipmentAvailable === 'function' && !isExerciseEquipmentAvailable(cand)) return false;
                    if (cand.id === 'db_floor_press' && typeof selectedEquipments !== 'undefined' && Array.isArray(selectedEquipments) && selectedEquipments.includes('bench')) return false;
                    if (wishParsed.excludedIds && wishParsed.excludedIds.has(cand.id)) return false;
                    if (Array.isArray(wishParsed.excludedKeywords) && wishParsed.excludedKeywords.length > 0 && typeof normSearchText === 'function') {
                        const cName = normSearchText(cand.name || '');
                        const cId = normSearchText(cand.id || '');
                        const cFam = normSearchText((typeof getExerciseMovementFamily === 'function' ? getExerciseMovementFamily(cand) : '') || '');
                        if (wishParsed.excludedKeywords.some(kw => {
                            const nkw = normSearchText(kw);
                            return nkw.length >= 2 && (cName.includes(nkw) || cId.includes(nkw) || cFam.includes(nkw));
                        })) return false;
                    }
                    return true;
                };

                const stampClone = (cand) => {
                    const c = Object.assign({}, cand);
                    c.targetSets = Number((scheme && scheme.sets) || 3);
                    c.targetReps = String((scheme && scheme.reps) || '10-12');
                    c.restSec = Number((scheme && scheme.rest) || 60);
                    return c;
                };

                const explicitTokens = Array.isArray(wishParsed.explicitFocusMuscles) ? wishParsed.explicitFocusMuscles : [];
                const matchesAnyExplicit = (ex) => explicitTokens.some(t => doesExerciseMatchFocusToken(ex, t));
                const hitsRecentBlocked31 = (ex) => {
                    if (recentBlocked31.size === 0 || !ex) return false;
                    const anat = (typeof getExerciseAnatomy === 'function') ? getExerciseAnatomy(ex) : null;
                    const p31 = (anat && Array.isArray(anat.primarySubKeys) && anat.primarySubKeys.length > 0)
                        ? anat.primarySubKeys
                        : ((typeof getExercisePrimaryMuscleKeys === 'function') ? getExercisePrimaryMuscleKeys(ex) : []);
                    return p31.some(pk => recentBlocked31.has(pk));
                };

                // VARSAYILAN YAKIN ZAMAN KAS KORUMASI: Kullanıcı "eksik kasları çalıştır" demese bile
                // bugün/dün birincil olarak çalışmış alt kasları otomatik dışla ve taze alternatiflerle değiştir.
                if (recentBlocked31.size > 0) {
                    const freshCovered31 = new Set();
                    chosenExercises.forEach(ex => {
                        if (!hitsRecentBlocked31(ex)) {
                            const anat = (typeof getExerciseAnatomy === 'function') ? getExerciseAnatomy(ex) : null;
                            (anat && Array.isArray(anat.primarySubKeys) ? anat.primarySubKeys : []).forEach(k => freshCovered31.add(k));
                        }
                    });
                    const pickFreshNonBlockedCandidate = () => {
                        let pool = db.filter(c => isEligibleReplacement(c) && !hitsRecentBlocked31(c));
                        if (preferNonFunc) {
                            const nonFunc = pool.filter(c => !(typeof isExerciseFunctionalCategory === 'function' && isExerciseFunctionalCategory(c)) && !c.isComplex);
                            if (nonFunc.length > 0) pool = nonFunc;
                        }
                        if (pool.length === 0) return null;
                        pool.sort((a, b) => {
                            const aAnat = (typeof getExerciseAnatomy === 'function') ? getExerciseAnatomy(a) : null;
                            const bAnat = (typeof getExerciseAnatomy === 'function') ? getExerciseAnatomy(b) : null;
                            const aP = (aAnat && Array.isArray(aAnat.primarySubKeys)) ? aAnat.primarySubKeys : [];
                            const bP = (bAnat && Array.isArray(bAnat.primarySubKeys)) ? bAnat.primarySubKeys : [];
                            const aNov = aP.filter(k => !freshCovered31.has(k)).length;
                            const bNov = bP.filter(k => !freshCovered31.has(k)).length;
                            if (bNov !== aNov) return bNov - aNov;
                            const aComp = a.mechanic === 'compound' ? 0 : 1;
                            const bComp = b.mechanic === 'compound' ? 0 : 1;
                            return aComp - bComp;
                        });
                        const picked = pool[0];
                        usedIds.add(picked.id);
                        const pAnat = (typeof getExerciseAnatomy === 'function') ? getExerciseAnatomy(picked) : null;
                        (pAnat && Array.isArray(pAnat.primarySubKeys) ? pAnat.primarySubKeys : []).forEach(k => freshCovered31.add(k));
                        return stampClone(picked);
                    };

                    const nextChosen = [];
                    for (let i = 0; i < chosenExercises.length; i++) {
                        const ex = chosenExercises[i];
                        if (!matchesAnyExplicit(ex) && hitsRecentBlocked31(ex)) {
                            const rep = pickFreshNonBlockedCandidate();
                            usedIds.delete(ex.id);
                            autoAvoidedFatiguedCount++;
                            if (rep) nextChosen.push(rep);
                        } else {
                            nextChosen.push(ex);
                        }
                    }
                    chosenExercises.length = 0;
                    nextChosen.forEach(x => chosenExercises.push(x));
                    while (chosenExercises.length < minCount) {
                        const extraFresh = pickFreshNonBlockedCandidate();
                        if (!extraFresh) break;
                        chosenExercises.push(extraFresh);
                    }
                }

                if (wishParsed && wishParsed.wantsMissingMuscles && lastCompleted && Array.isArray(lastCompleted.unworkedBroadSubKeys) && lastCompleted.unworkedBroadSubKeys.length > 0) {
                    const unworkedSet = new Set(lastCompleted.unworkedBroadSubKeys);
                    const hitsUnworkedPrimary = (ex) => {
                        const pk = (typeof getExercisePrimaryMuscleKeys === 'function') ? getExercisePrimaryMuscleKeys(ex) : [];
                        return pk.some(k => unworkedSet.has(k));
                    };
                    const coveredUnworkedSubKeys = new Set();
                    chosenExercises.forEach(ex => {
                        const pk = (typeof getExercisePrimaryMuscleKeys === 'function') ? getExercisePrimaryMuscleKeys(ex) : [];
                        pk.forEach(k => { if (unworkedSet.has(k)) coveredUnworkedSubKeys.add(k); });
                    });

                    const pickBestUnworkedCandidate = () => {
                        let pool = db.filter(c => isEligibleReplacement(c) && !hitsRecentBlocked31(c) && hitsUnworkedPrimary(c));
                        if (pool.length === 0) pool = db.filter(c => isEligibleReplacement(c) && hitsUnworkedPrimary(c));
                        if (preferNonFunc) {
                            const nonFunc = pool.filter(c => {
                                const isFunc = typeof isExerciseFunctionalCategory === 'function' && isExerciseFunctionalCategory(c);
                                return !isFunc && !c.isComplex;
                            });
                            if (nonFunc.length > 0) pool = nonFunc;
                        }
                        if (pool.length === 0) return null;
                        pool.sort((a, b) => {
                            const aPk = (typeof getExercisePrimaryMuscleKeys === 'function') ? getExercisePrimaryMuscleKeys(a) : [];
                            const bPk = (typeof getExercisePrimaryMuscleKeys === 'function') ? getExercisePrimaryMuscleKeys(b) : [];
                            const aNovel = aPk.filter(k => unworkedSet.has(k) && !coveredUnworkedSubKeys.has(k)).length;
                            const bNovel = bPk.filter(k => unworkedSet.has(k) && !coveredUnworkedSubKeys.has(k)).length;
                            if (bNovel !== aNovel) return bNovel - aNovel;
                            const aIso = a.mechanic === 'compound' ? 0 : 1;
                            const bIso = b.mechanic === 'compound' ? 0 : 1;
                            return aIso - bIso;
                        });
                        const chosen = pool[0];
                        usedIds.add(chosen.id);
                        const pk = (typeof getExercisePrimaryMuscleKeys === 'function') ? getExercisePrimaryMuscleKeys(chosen) : [];
                        pk.forEach(k => { if (unworkedSet.has(k)) coveredUnworkedSubKeys.add(k); });
                        return stampClone(chosen);
                    };

                    for (let i = 0; i < chosenExercises.length; i++) {
                        if (!matchesAnyExplicit(chosenExercises[i]) && !hitsUnworkedPrimary(chosenExercises[i])) {
                            const rep = pickBestUnworkedCandidate();
                            if (rep) {
                                usedIds.delete(chosenExercises[i].id);
                                chosenExercises[i] = rep;
                            }
                        }
                    }
                    while (chosenExercises.length < minCount) {
                        const extra = pickBestUnworkedCandidate();
                        if (!extra) break;
                        chosenExercises.push(extra);
                    }
                }

                if (explicitTokens.length > 0) {
                    for (const fm of explicitTokens) {
                        const needed = (fm === 'core' && (wishParsed.mandatoryFocus || wishParsed.wantsMissingMuscles) && maxCount >= 5) ? 2 : 1;
                        let curCount = chosenExercises.filter(e => doesExerciseMatchFocusToken(e, fm)).length;
                        while (curCount < needed) {
                            let pool = db.filter(c => isEligibleReplacement(c) && doesExerciseMatchFocusToken(c, fm));
                            if (pool.length === 0) break;
                            if (fm === 'core') {
                                const hasFront = chosenExercises.some(e => (getExercisePrimaryMuscleKeys(e) || []).includes('core_front'));
                                const hasObl = chosenExercises.some(e => (getExercisePrimaryMuscleKeys(e) || []).includes('core_obliques'));
                                const desiredKey = !hasFront ? 'core_front' : (!hasObl ? 'core_obliques' : '');
                                if (desiredKey) {
                                    const subPool = pool.filter(c => (getExercisePrimaryMuscleKeys(c) || []).includes(desiredKey));
                                    if (subPool.length > 0) pool = subPool;
                                }
                            }
                            const cand = pool[0];
                            usedIds.add(cand.id);
                            const cloned = stampClone(cand);
                            if (chosenExercises.length < maxCount) {
                                chosenExercises.push(cloned);
                            } else {
                                let repIdx = -1;
                                for (let j = chosenExercises.length - 1; j >= 0; j--) {
                                    if (!matchesAnyExplicit(chosenExercises[j])) {
                                        repIdx = j;
                                        break;
                                    }
                                }
                                if (repIdx === -1) break;
                                usedIds.delete(chosenExercises[repIdx].id);
                                chosenExercises[repIdx] = cloned;
                            }
                            curCount++;
                        }
                    }
                }
            }

            if (chosenExercises.length < 2) return null;

            // Mükerrer hareket ailesini buda (en az 2 hareket kalacak şekilde)
            const dedupedFamilies = new Set();
            const dedupedAiExercises = [];
            for (const ex of chosenExercises) {
                const fam = (typeof getExerciseMovementFamily === 'function') ? getExerciseMovementFamily(ex) : '';
                if (fam && dedupedFamilies.has(fam) && (chosenExercises.length - (dedupedAiExercises.length + 1) + dedupedAiExercises.length) >= 2) {
                    if (dedupedAiExercises.length >= 2) continue;
                }
                if (fam) dedupedFamilies.add(fam);
                dedupedAiExercises.push(ex);
            }
            const orderedAiExercises = (typeof enforceUniversalBiomechanicalOrder === 'function')
                ? enforceUniversalBiomechanicalOrder(dedupedAiExercises, style)
                : dedupedAiExercises;

            let structuredExercises = (typeof assignAcademicBlockStructure === 'function')
                ? assignAcademicBlockStructure(orderedAiExercises, style, scheme)
                : orderedAiExercises;
            let estDurationResult = (typeof estimateWorkoutMainDurationSec === 'function')
                ? estimateWorkoutMainDurationSec(structuredExercises, style, scheme)
                : { totalSec: structuredExercises.length * 320, totalMinutes: Math.max(1, Math.round((structuredExercises.length * 320) / 60)), totalSets: structuredExercises.length * 3 };

            const isUnlimitedDuration = Boolean(context.isUnlimitedDuration);
            const requestedDurationMin = Number(context.requestedDurationMin || 45);
            if (!isUnlimitedDuration && requestedDurationMin > 0 && estDurationResult.totalMinutes > Math.round(requestedDurationMin * 1.35)) {
                while (structuredExercises.length > 3 && estDurationResult.totalMinutes > Math.round(requestedDurationMin * 1.35)) {
                    structuredExercises.pop();
                    estDurationResult = (typeof estimateWorkoutMainDurationSec === 'function')
                        ? estimateWorkoutMainDurationSec(structuredExercises, style, scheme)
                        : { totalSec: structuredExercises.length * 320, totalMinutes: Math.max(1, Math.round((structuredExercises.length * 320) / 60)), totalSets: structuredExercises.length * 3 };
                }
                if (estDurationResult.totalMinutes > Math.round(requestedDurationMin * 1.35)) {
                    structuredExercises = structuredExercises.map(ex => Object.assign({}, ex, { sets: Math.max(2, (Number(ex.sets) || 3) - 1) }));
                    estDurationResult = (typeof estimateWorkoutMainDurationSec === 'function')
                        ? estimateWorkoutMainDurationSec(structuredExercises, style, scheme)
                        : estDurationResult;
                }
            }
            const finalWorkoutDurationMin = isUnlimitedDuration ? estDurationResult.totalMinutes : requestedDurationMin;

            const usedFamilies = new Set();
            structuredExercises.forEach(ex => {
                if (typeof getExerciseMovementFamily === 'function') {
                    const fam = getExerciseMovementFamily(ex);
                    if (fam) usedFamilies.add(fam);
                }
            });

            const aiUserLevel = (typeof getActiveUserExperienceLevel === 'function') ? getActiveUserExperienceLevel(wishParsed) : 'intermediate';
            const selectedFinisher = (typeof resolveSafeWorkoutFinisher === 'function')
                ? resolveSafeWorkoutFinisher(Array.from(usedIds), usedFamilies, wishParsed, new Set(), aiUserLevel)
                : null;

            const warmups = [
                { name: "Eklemsel CARs (Omuz & Kalça Dairesi)", dur: "90 sn", cue: "Tüm eklemleri kontrollü ve geniş dairelerle ısıt." },
                { name: "World's Greatest Stretch (Kalça & Torasik Açış)", dur: "60 sn", cue: "Derin lunge pozisyonunda göğsü tavana doğru çevir." },
                { name: "Kedi - Deve & Kuş Köpeği (Omurga Aktivasyonu)", dur: "60 sn", cue: "Nefes alarak beli çukurlaştır, nefes vererek sırtı kabart." }
            ];

            const activeDocKey = context.activeDoctrineKey || 'bb_hybrid';
            const activeDoc = context.activeDoc || (typeof AI_DOCTRINES !== 'undefined' ? (AI_DOCTRINES[activeDocKey] || AI_DOCTRINES.bb_hybrid) : { name: 'Hibrit', shortTag: 'Hibrit', badgeColor: '#8B5CF6' });
            const activeSplits = Array.isArray(context.splits) && context.splits.length > 0 ? [...context.splits] : ['full_body'];
            const aiTitle = String(aiResult.title || '').trim().slice(0, 60);
            const nowIdTs = (typeof window !== 'undefined' && typeof window.__celikNowMs === 'function') ? window.__celikNowMs() : Date.now();
            const ctxHist = recentHistCtx || context.activeWeeklyCtx || {};

            return {
                id: 'gen_' + nowIdTs,
                title: aiTitle || context.defaultTitle || 'Kişisel Yapay Zekâ Antrenmanı',
                equipmentWarning: '',
                fatigueWarning: autoAvoidedFatiguedCount > 0 ? 'Yakın zamanda çalışan kaslar otomatik korundu' : '',
                durationCalibrationNote: '',
                isHighIntensityOverload: false,
                highIntensityWarning: '',
                userConfirmedFatiguedSplit: false,
                split: activeSplits.length === 1 ? activeSplits[0] : 'custom',
                splits: activeSplits,
                splitName: aiTitle || context.defaultTitle || 'Kişisel Antrenman',
                doctrine: activeDocKey,
                doctrineName: activeDoc.name,
                doctrineShort: activeDoc.shortTag,
                doctrineBadgeColor: activeDoc.badgeColor,
                customWish: context.userWish || '',
                wishAppliedFilters: Array.isArray(wishParsed.appliedFilters) ? wishParsed.appliedFilters : [],
                style,
                goal,
                duration: finalWorkoutDurationMin,
                requestedDuration: isUnlimitedDuration ? 'unlimited' : requestedDurationMin,
                estimatedDurationMin: estDurationResult.totalMinutes,
                estimatedDurationSec: estDurationResult.totalSec,
                estimatedTotalSets: estDurationResult.totalSets,
                scheme,
                warmups,
                exercises: structuredExercises,
                isBlockedEmpty: false,
                finisher: selectedFinisher,
                generationSource: 'gemini_ai',
                aiCoachNote: String(aiResult.coachNote || aiResult.summary || '').trim().slice(0, 260),
                aiUnavailableNotice: '',
                historyContext: {
                    fatiguedMuscles48h: Array.isArray(ctxHist.fatiguedMuscles48h) ? ctxHist.fatiguedMuscles48h : [],
                    hadSpinalHinge48h: Boolean(ctxHist.hadSpinalHinge48h),
                    prevDayMuscles: [],
                    adjacentBlockedSubKeys31: Array.from(recentBlocked31),
                    isConsecutiveDay: recentBlocked31.size > 0,
                    neglectedMuscles7d: Array.isArray(ctxHist.neglectedMuscles7d) ? ctxHist.neglectedMuscles7d : [],
                    neglectedMuscles30d: Array.isArray(ctxHist.neglectedMuscles30d) ? ctxHist.neglectedMuscles30d : [],
                    saturatedMuscles7d: Array.isArray(ctxHist.saturatedMuscles7d) ? ctxHist.saturatedMuscles7d : []
                },
                createdAt: nowIdTs
            };
        }
        window.buildValidatedAiWorkoutFromSelection = buildValidatedAiWorkoutFromSelection;

        async function generateWorkoutWithRealGeminiAI(userWish) {
            const cleanWish = String(userWish || '').trim();
            if (!cleanWish) return { ok: false, reason: 'empty_wish' };

            const personalKey = typeof getGeminiApiKey === 'function' ? getGeminiApiKey() : '';
            if (!personalKey) {
                const bridgeOk = (typeof window !== 'undefined' && window._centralAiBridgeAvailable === true)
                    ? true
                    : await checkCentralAiBridgeStatus(false);
                if (!bridgeOk) {
                    return { ok: false, reason: 'no_ai_connection' };
                }
            }

            if (typeof beginExcludedExercisesCacheScope === 'function') beginExcludedExercisesCacheScope();
            try {
                const wishParsed = parseUserWishConstraints(cleanWish, (typeof EXERCISES_DB !== 'undefined' ? EXERCISES_DB : null), null);
                const activeWeeklyCtx = (typeof getRecentAndScheduledMuscleContext === 'function') ? getRecentAndScheduledMuscleContext() : {};
                const lastCompleted = (!wishParsed.wantsRepeatPrevWorkout && typeof getLatestCompletedStrengthSessionContext === 'function') ? getLatestCompletedStrengthSessionContext() : null;
                const blockedSubKeys31 = (!wishParsed.wantsRepeatPrevWorkout && activeWeeklyCtx && activeWeeklyCtx.adjacentPrevDaySubKeys31 instanceof Set)
                    ? activeWeeklyCtx.adjacentPrevDaySubKeys31
                    : new Set();
                const catalog = buildCompactCatalogForAiPrompt(wishParsed, 180, {
                    bannedExerciseIds: lastCompleted ? lastCompleted.exerciseIds : null,
                    blockedSubKeys31
                });
                if (catalog.length < 2) return { ok: false, reason: 'empty_catalog' };

                const styleEl = document.getElementById('paramStyle');
                const goalEl = document.getElementById('paramGoal');
                const durEl = document.getElementById('paramDuration');
                const style = normalizeLegacyWorkoutStyle((styleEl && styleEl.value) ? styleEl.value : 'superset');
                const goal = (goalEl && goalEl.value) ? goalEl.value : 'hypertrophy';
                const rawDurVal = durEl ? String(durEl.value || '45').trim() : '45';
                const isUnlimitedDuration = (rawDurVal === 'unlimited' || rawDurVal === '0');
                const requestedDurationMin = isUnlimitedDuration ? 0 : (parseInt(rawDurVal, 10) > 0 ? parseInt(rawDurVal, 10) : 45);
                const scheme = getRepAndRestScheme(goal, style);
                const activeDocKey = currentSelectedDoctrine || 'bb_hybrid';
                const activeDoc = AI_DOCTRINES[activeDocKey] || AI_DOCTRINES.bb_hybrid;
                const splitsList = (typeof selectedSplits !== 'undefined' && Array.isArray(selectedSplits) && selectedSplits.length > 0)
                    ? [...selectedSplits]
                    : [selectedSplit || 'full_body'];

                const catalogLines = catalog.map(ex => {
                    const kind = (typeof isExerciseFunctionalCategory === 'function' && isExerciseFunctionalCategory(ex))
                        ? 'fonksiyonel'
                        : (ex.mechanic === 'isolation' ? 'izole' : 'bileşik');
                    const reqStr = (typeof getExerciseRequiredEquipments === 'function')
                        ? getExerciseRequiredEquipments(ex).join('+')
                        : (ex.equipment || 'bodyweight');
                    return `${ex.id}|${ex.name}|${ex.muscle || ex.category}|${kind}|${reqStr}`;
                }).join('\n');

                const fatiguedInfo = Array.isArray(activeWeeklyCtx.fatiguedMuscles48h) && activeWeeklyCtx.fatiguedMuscles48h.length > 0
                    ? activeWeeklyCtx.fatiguedMuscles48h.join(', ')
                    : 'Yok';
                const durationHint = isUnlimitedDuration ? 'Sınırsız (~50-65 dk ideal)' : `${requestedDurationMin} dakika`;

                const prevSessionBlock = lastCompleted
                    ? `\nÖNCEKİ TAMAMLANAN ANTRENMAN (${lastCompleted.title}, ${lastCompleted.hoursAgo} saat önce):
- Çalışan Kaslar: ${lastCompleted.workedMuscleLabels.join(', ') || 'Yok'}
- ÇALIŞMAYAN / EKSİK KALAN KASLAR: ${lastCompleted.unworkedMuscleLabels.join(', ') || 'Yok'}
- YASAKLI HAREKETLER (Kesinlikle tekrar seçme): ${lastCompleted.exerciseNames.slice(0, 12).join(', ')}\n`
                    : '';

                const prompt = `Aşağıdaki egzersiz kataloğundan kullanıcının isteğine ve antrenman parametrelerine TAM uyan antrenmanı oluştur.
KULLANICI NOTU: "${cleanWish}"
HEDEF BÖLGE: ${splitsList.join(', ')}
SET DÜZENİ: ${style}
HEDEF SÜRE: ${durationHint}
SON 48 SAATTE YORGUN KASLAR: ${fatiguedInfo}${prevSessionBlock}

KATALOG (id|ad|kas|tür|ekipman):
${catalogLines}

KURALLAR:
1. YALNIZCA yukarıdaki katalogda yer alan gerçek "id" değerlerini seç. Katalog dışı hareket uydurma.
2. Kullanıcının notunda belirttiği sayı, oran, kas odağı, ekipman, sakatlık veya hareket türü (fonksiyonel / izole / bileşik) kısıtlarına birebir uy.
3. Kullanıcı aksini veya tekrarı açıkça istemediği sürece yakın zamanda (bugün/dün) çalışan kasları ve önceki tamamlanan antrenmandaki hareketleri KESİNLİKLE seçme; programın ana gövdesini dinlenmiş kaslardan kur. Açıkça istenen bölgeye (ör. karın/core) mutlaka en az 2 hareket ayır.
4. Toplam hareket sayısı hedef süreye uygun olsun (genelde 4–9 hareket; kullanıcı net sayı verdiyse örn. "2 fonksiyonel 1 izole" ise o sayı/oranı koru).
4. Sadece aşağıdaki JSON biçiminde yanıt ver:
\`\`\`json
{
  "title": "Kısa Antrenman Başlığı",
  "coachNote": "Kullanıcı notunun programa nasıl yansıtıldığını 1-2 sade Türkçe cümleyle açıkla.",
  "exercises": [
    { "id": "katalogdan_id", "targetSets": 3, "targetReps": "10-12", "restSec": 60 }
  ]
}
\`\`\``;

                const sysPrompt = "Sen Çelik Kodu spor koçusun. Yalnızca verilen katalog kimliklerini kullanarak güvenli, biyomekanik açıdan mantıklı antrenman JSON'ı üretirsin.";
                const responseText = await callGeminiAPI(prompt, sysPrompt, '', 2500);
                if (!responseText) return { ok: false, reason: 'empty_ai_response' };

                let parsed = null;
                const jsonMatch = responseText.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
                if (jsonMatch) {
                    parsed = JSON.parse(jsonMatch[1]);
                } else {
                    const rawMatch = responseText.match(/\{[\s\S]*\}/);
                    if (rawMatch) parsed = JSON.parse(rawMatch[0]);
                }

                const workout = buildValidatedAiWorkoutFromSelection(parsed, {
                    userWish: cleanWish,
                    style,
                    goal,
                    requestedDurationMin,
                    isUnlimitedDuration,
                    scheme,
                    activeDoctrineKey: activeDocKey,
                    activeDoc,
                    splits: splitsList,
                    wishParsed,
                    activeWeeklyCtx,
                    catalog: EXERCISES_DB,
                    isRevision: false
                });

                if (!workout) return { ok: false, reason: 'invalid_ai_selection' };

                currentGeneratedWorkout = workout;
                window.currentGeneratedWorkout = workout;
                try {
                    if (typeof persistLastGeneratedWorkout === 'function') {
                        const persisted = persistLastGeneratedWorkout(workout);
                        if (persisted && typeof persisted === 'object') {
                            currentGeneratedWorkout = persisted;
                            window.currentGeneratedWorkout = persisted;
                        }
                    } else {
                        const _uid = typeof getActiveUserId === 'function' ? getActiveUserId() : '';
                        if (_uid) workout.userId = _uid;
                        localStorage.setItem('celik_kodu_last_generated_workout', JSON.stringify(workout));
                    }
                } catch {}

                window.expandedGeneratedExIndex = null;
                window.generatedWorkoutViewMode = 'list';
                window.generatedWorkoutNeedsPreview = true;
                renderGeneratedWorkout();
                if (typeof playAlertSound === 'function') playAlertSound();
                return { ok: true, workout };
            } catch (err) {
                console.warn('Gerçek AI antrenman üretimi başarısız:', err);
                const msg = String(err && err.message || '');
                if (/anahtar|key|401|403/i.test(msg)) {
                    return { ok: false, reason: 'no_ai_connection' };
                }
                return { ok: false, reason: 'ai_error' };
            } finally {
                if (typeof endExcludedExercisesCacheScope === 'function') endExcludedExercisesCacheScope();
            }
        }
        window.generateWorkoutWithRealGeminiAI = generateWorkoutWithRealGeminiAI;

        if (typeof window !== 'undefined' && !window.aiCoachState) {
            window.aiCoachState = {
                uiMode: 'ai',
                status: 'idle',
                messages: [],
                questionCount: 0,
                maxQuestions: 5,
                pendingOptions: [],
                busy: false
            };
        }

        function setGeneratorUiMode(mode = 'ai') {
            const nextMode = mode === 'classic' ? 'classic' : 'ai';
            if (typeof window !== 'undefined' && window.aiCoachState) {
                window.aiCoachState.uiMode = nextMode;
            }
            const aiPanel = document.getElementById('genAiCoachPanel');
            const classicPanel = document.getElementById('genClassicPanel');
            const tabAi = document.getElementById('genModeTabAi');
            const tabClassic = document.getElementById('genModeTabClassic');
            if (aiPanel) aiPanel.style.display = nextMode === 'ai' ? '' : 'none';
            if (classicPanel) classicPanel.style.display = nextMode === 'classic' ? '' : 'none';
            if (tabAi) {
                tabAi.classList.toggle('active', nextMode === 'ai');
                tabAi.setAttribute('aria-selected', nextMode === 'ai' ? 'true' : 'false');
            }
            if (tabClassic) {
                tabClassic.classList.toggle('active', nextMode === 'classic');
                tabClassic.setAttribute('aria-selected', nextMode === 'classic' ? 'true' : 'false');
            }
            syncAiCoachContextUI();
        }
        window.setGeneratorUiMode = setGeneratorUiMode;

        function autoResizeAiWishInput(el) {
            const target = el || document.getElementById('aiUnifiedWishInput');
            if (!target) return;
            target.style.height = 'auto';
            const nextH = Math.min(150, Math.max(62, target.scrollHeight || 62));
            target.style.height = `${nextH}px`;
        }
        window.autoResizeAiWishInput = autoResizeAiWishInput;

        function cycleAiCoachDuration() {
            const order = ['20', '30', '45', '60', 'unlimited'];
            const durEl = document.getElementById('paramDuration');
            const cur = durEl ? String(durEl.value || '45') : '45';
            const idx = order.indexOf(cur);
            const next = order[(idx + 1) % order.length];
            setGeneratorDurationQuick(next);
        }
        window.cycleAiCoachDuration = cycleAiCoachDuration;

        function toggleAiCoachInlineEquip() {
            const el = document.getElementById('aiCoachInlineEquipDrawer');
            const cardioEl = document.getElementById('aiCoachInlineCardioDrawer');
            if (cardioEl) cardioEl.style.display = 'none';
            if (!el) return;
            const willShow = el.style.display === 'none';
            el.style.display = willShow ? 'flex' : 'none';
            if (willShow) syncAiCoachContextUI();
        }
        window.toggleAiCoachInlineEquip = toggleAiCoachInlineEquip;

        function toggleAiCoachInlineCardio() {
            const el = document.getElementById('aiCoachInlineCardioDrawer');
            const eqEl = document.getElementById('aiCoachInlineEquipDrawer');
            if (eqEl) eqEl.style.display = 'none';
            if (!el) return;
            el.style.display = el.style.display === 'none' ? 'flex' : 'none';
        }
        window.toggleAiCoachInlineCardio = toggleAiCoachInlineCardio;

        function pickAiCoachScenario(text) {
            const input = document.getElementById('aiUnifiedWishInput');
            if (!input) return;
            input.value = String(text || '');
            autoResizeAiWishInput(input);
            input.focus();
        }
        window.pickAiCoachScenario = pickAiCoachScenario;

        function syncAiCoachContextUI() {
            const st = (typeof window !== 'undefined' && window.aiCoachState)
                ? window.aiCoachState
                : { uiMode: 'ai', status: 'idle', messages: [], questionCount: 0, maxQuestions: 5, busy: false };
            const hasKey = Boolean(typeof getGeminiApiKey === 'function' && getGeminiApiKey());
            const bridgeKnown = (typeof window !== 'undefined') ? window._centralAiBridgeAvailable : null;
            const hasAi = Boolean(hasKey || bridgeKnown === true);

            const dot = document.getElementById('aiCoachStatusDot');
            const txt = document.getElementById('aiCoachStatusText');
            const addKeyBtn = document.getElementById('aiCoachAddKeyBtn');
            const offlineStrip = document.getElementById('aiCoachOfflineStrip');

            if (!hasKey && bridgeKnown === null && typeof fetch === 'function' && typeof checkCentralAiBridgeStatus === 'function') {
                checkCentralAiBridgeStatus(false);
            }

            if (dot) dot.classList.toggle('is-offline', !hasAi);
            if (txt) {
                txt.textContent = hasAi ? 'Yapay Zekâ Aktif' : 'Bağlantı Kapalı';
                txt.classList.toggle('is-offline', !hasAi);
            }
            if (addKeyBtn) addKeyBtn.style.display = hasAi ? 'none' : 'inline-block';
            if (offlineStrip) offlineStrip.style.display = (!hasAi && st.uiMode === 'ai') ? 'flex' : 'none';

            const durEl = document.getElementById('paramDuration');
            const rawDur = durEl ? String(durEl.value || '45') : '45';
            const durBtn = document.getElementById('aiCoachDurBtn');
            if (durBtn) {
                durBtn.textContent = rawDur === 'unlimited' ? 'Süresiz' : `${rawDur} dk`;
            }

            const eqList = (typeof selectedEquipments !== 'undefined' && Array.isArray(selectedEquipments)) ? selectedEquipments : [];
            const eqBtn = document.getElementById('aiCoachEquipBtn');
            if (eqBtn) {
                eqBtn.textContent = `${eqList.length} ekipman`;
            }

            const eqDrawer = document.getElementById('aiCoachInlineEquipDrawer');
            if (eqDrawer && typeof ALL_EQUIPMENT_KEYS !== 'undefined' && Array.isArray(ALL_EQUIPMENT_KEYS)) {
                const eqNames = {
                    dumbbell: 'Dambıl',
                    bench: 'Sehpa',
                    kettlebell: 'Kettlebell',
                    barbell: 'Bar',
                    plate: 'Plaka',
                    pullup_bar: 'Barfiks Barı',
                    dips_bar: 'Dips Barı',
                    machine: 'Makine',
                    mini_band: 'Kısa Bant',
                    resistance_band: 'Uzun Bant',
                    bodyweight: 'Vücut Ağırlığı'
                };
                eqDrawer.innerHTML = ALL_EQUIPMENT_KEYS.map(key => {
                    const active = eqList.includes(key);
                    const label = eqNames[key] || key;
                    return `<button type="button" class="ai-coach-chip ${active ? 'active' : ''}" onclick="toggleEquip(decodeURIComponent('${encodeURIComponent(key)}'))">${escapeHTML(label)}</button>`;
                }).join('');
            }

            const readinessEl = document.getElementById('aiCoachReadinessLine');
            if (readinessEl && typeof getRecentAndScheduledMuscleContext === 'function') {
                try {
                    const histCtx = getRecentAndScheduledMuscleContext();
                    const fatigued = (histCtx && Array.isArray(histCtx.fatiguedMuscles48h)) ? histCtx.fatiguedMuscles48h : [];
                    readinessEl.textContent = fatigued.length > 0
                        ? `Son 48s yorgun: ${fatigued.slice(0, 3).join(', ')}`
                        : 'Son 48s yorgunluk: Yok';
                } catch {}
            }

            const resetBtn = document.getElementById('btnResetAiCoachThread');
            if (resetBtn) {
                resetBtn.style.display = (Array.isArray(st.messages) && st.messages.length > 0) ? 'inline-block' : 'none';
            }

            const ctaBtn = document.getElementById('btnUnifiedAiGenerate');
            if (ctaBtn && !ctaBtn.disabled) {
                let ctaLabel = 'Program Oluştur';
                if (st.uiMode === 'ai') {
                    if (st.status === 'asking') ctaLabel = 'Yanıtla / Oluştur';
                    else if (st.status === 'error') ctaLabel = 'Tekrar Dene';
                    else if (st.status === 'generated') ctaLabel = 'Programı Güncelle';
                    else ctaLabel = 'Koçla Program Oluştur';
                } else {
                    if (window.aiGeneratorScope === 'weekly') ctaLabel = 'Haftalık Program Oluştur';
                    else if (window.aiGeneratorScope === 'flow_complex') ctaLabel = 'Çelik Akışını Oluştur';
                    else ctaLabel = 'Program Oluştur';
                }
                ctaBtn.innerHTML = `<svg class="cv-ico" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M9 1.5L3 9h4.5L6.8 14.5L13 7H8.5L9 1.5Z"/></svg> ${escapeHTML(ctaLabel)}`;
            }
        }
        window.syncAiCoachContextUI = syncAiCoachContextUI;

        function resetAiCoachThread() {
            if (typeof window !== 'undefined' && window._activeAiCoachCancelToken) {
                try { window._activeAiCoachCancelToken.abort(); } catch {}
                window._activeAiCoachCancelToken = null;
            }
            if (typeof window !== 'undefined') {
                window.aiCoachState = {
                    uiMode: (window.aiCoachState && window.aiCoachState.uiMode) || 'ai',
                    status: 'idle',
                    messages: [],
                    questionCount: 0,
                    maxQuestions: 5,
                    pendingOptions: [],
                    busy: false
                };
            }
            const input = document.getElementById('aiUnifiedWishInput');
            if (input) {
                input.value = '';
                autoResizeAiWishInput(input);
            }
            const btnEl = document.getElementById('btnUnifiedAiGenerate');
            if (btnEl) btnEl.disabled = false;
            const hintEl = document.getElementById('aiQuickPreviewHint');
            if (hintEl) {
                hintEl.textContent = 'Onaylamadan takvime eklenmez';
                hintEl.style.color = '';
            }
            renderAiCoachThread();
            syncAiCoachContextUI();
        }
        window.resetAiCoachThread = resetAiCoachThread;

        function cancelAiCoachRequest() {
            const st = window.aiCoachState || (window.aiCoachState = { uiMode: 'ai', status: 'idle', messages: [], questionCount: 0, maxQuestions: 5, busy: false });
            if (typeof window !== 'undefined' && window._activeAiCoachCancelToken) {
                try { window._activeAiCoachCancelToken.abort(); } catch {}
                window._activeAiCoachCancelToken = null;
            }
            st.busy = false;
            if (Array.isArray(st.messages) && st.messages.length > 0 && st.messages[st.messages.length - 1].role === 'user') {
                const popped = st.messages.pop();
                const inputEl = document.getElementById('aiUnifiedWishInput');
                if (inputEl && popped && popped.text && popped.text !== 'Yeterli, mevcut bilgilerle programı oluştur.' && !String(inputEl.value || '').trim()) {
                    inputEl.value = popped.text;
                    autoResizeAiWishInput(inputEl);
                }
            }
            const hasGenerated = Boolean(typeof currentGeneratedWorkout !== 'undefined' && currentGeneratedWorkout && st.messages.some(m => m.kind === 'generated'));
            const hasQuestion = st.messages.some(m => m.kind === 'question');
            st.status = hasGenerated ? 'generated' : (hasQuestion ? 'asking' : 'idle');

            const btnEl = document.getElementById('btnUnifiedAiGenerate');
            if (btnEl) btnEl.disabled = false;
            const hintEl = document.getElementById('aiQuickPreviewHint');
            if (hintEl) {
                hintEl.textContent = 'İstek durduruldu';
                hintEl.style.color = '#94A3B8';
            }
            renderAiCoachThread();
            syncAiCoachContextUI();
        }
        window.cancelAiCoachRequest = cancelAiCoachRequest;

        function stripCoachEmojis(str) {
            return String(str || '').replace(/\p{Extended_Pictographic}/gu, '').replace(/\s{2,}/g, ' ').trim();
        }

        function parseAiCoachTurnResponse(rawText, opts = {}) {
            const forceGenerate = Boolean(opts && opts.forceGenerate);
            const questionCount = Number((opts && opts.questionCount) || 0);
            const maxQuestions = Number((opts && opts.maxQuestions) || 5);
            if (!rawText || typeof rawText !== 'string') return null;

            let parsed = null;
            try {
                const jsonMatch = rawText.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
                if (jsonMatch) {
                    parsed = JSON.parse(jsonMatch[1]);
                } else {
                    const rawMatch = rawText.match(/\{[\s\S]*\}/);
                    if (rawMatch) parsed = JSON.parse(rawMatch[0]);
                }
            } catch {
                return null;
            }
            if (!parsed || typeof parsed !== 'object') return null;

            const actionRaw = String(parsed.action || '').trim().toLowerCase();
            if (actionRaw === 'decline') {
                return {
                    action: 'decline',
                    message: stripCoachEmojis(parsed.message || '') || 'Ben sadece program hareketleri konusunda destek verebiliyorum.'
                };
            }
            const cleanQ = stripCoachEmojis(parsed.question || '');
            if (actionRaw === 'ask' && !forceGenerate && questionCount < maxQuestions && cleanQ) {
                const rawOpts = Array.isArray(parsed.quickOptions)
                    ? parsed.quickOptions
                    : (Array.isArray(parsed.options) ? parsed.options : []);
                const quickOptions = rawOpts
                    .map(o => stripCoachEmojis(o).slice(0, 44))
                    .filter(Boolean)
                    .slice(0, 4);
                return {
                    action: 'ask',
                    question: cleanQ.slice(0, 240),
                    quickOptions
                };
            }

            return {
                action: 'generate',
                title: stripCoachEmojis(parsed.title || '').slice(0, 60),
                coachNote: stripCoachEmojis(parsed.coachNote || parsed.summary || '').slice(0, 260),
                exercises: Array.isArray(parsed.exercises) ? parsed.exercises : [],
                exerciseIds: Array.isArray(parsed.exerciseIds) ? parsed.exerciseIds : []
            };
        }
        window.parseAiCoachTurnResponse = parseAiCoachTurnResponse;

        function renderAiCoachThread() {
            const st = (typeof window !== 'undefined' && window.aiCoachState) ? window.aiCoachState : null;
            const introEl = document.getElementById('aiCoachIntroStage');
            const listEl = document.getElementById('aiCoachMessagesList');
            if (!introEl || !listEl || !st) return;

            const msgs = Array.isArray(st.messages) ? st.messages : [];
            if (msgs.length === 0 && !st.busy) {
                introEl.style.display = '';
                listEl.style.display = 'none';
                listEl.innerHTML = '';
                syncAiCoachContextUI();
                return;
            }

            introEl.style.display = 'none';
            listEl.style.display = 'flex';

            let lastCoachIdx = -1;
            for (let i = msgs.length - 1; i >= 0; i--) {
                if (msgs[i].role === 'coach') {
                    lastCoachIdx = i;
                    break;
                }
            }

            const revOptions = ['Biraz hafiflet', 'Daha kısa olsun', 'Eklem dostu yap', 'Hareket çeşitlendir'];

            const msgHtml = msgs.map((m, idx) => {
                if (m.role === 'user') {
                    return `<div class="ai-coach-msg-user">${escapeHTML(m.text)}</div>`;
                }
                const isLastCoach = idx === lastCoachIdx;
                let extrasHtml = '';
                let metaHtml = '';
                if (m.kind === 'question') {
                    const turnNum = Number(m.turnNumber || st.questionCount || 1);
                    metaHtml = `<div class="ai-coach-turn-meta">NETLEŞTİRME • ${turnNum}/${st.maxQuestions}</div>`;
                    if (isLastCoach && st.status === 'asking') {
                        const opts = Array.isArray(m.quickOptions) ? m.quickOptions : [];
                        const optBtns = opts.map(opt =>
                            `<button type="button" class="ai-coach-opt-btn" onclick="sendAiCoachMessage(decodeURIComponent('${encodeURIComponent(opt)}'))">${escapeHTML(opt)}</button>`
                        ).join('');
                        extrasHtml = `
                            ${optBtns ? `<div class="ai-coach-options-wrap" id="aiCoachQuickOptions">${optBtns}</div>` : ''}
                            <button type="button" id="btnAiCoachForceGenerate" class="ai-coach-force-btn" onclick="sendAiCoachMessage('', { forceGenerate: true })">Yeterli, Şimdi Oluştur</button>
                        `;
                    }
                } else if (m.kind === 'error') {
                    metaHtml = `<div class="ai-coach-turn-meta">YANIT ALINAMADI</div>`;
                    if (isLastCoach && st.status === 'error') {
                        const authBtn = m.isAuthError
                            ? `<button type="button" class="ai-coach-opt-btn" onclick="openProfileAiKeySettings()">Anahtar Ayarı</button>`
                            : '';
                        extrasHtml = `
                            <div class="ai-coach-options-wrap" id="aiCoachErrorOptions">
                                <button type="button" id="btnRetryAiCoachTurn" class="ai-coach-opt-btn" onclick="retryLastAiCoachTurn()">Tekrar Dene</button>
                                <button type="button" id="btnFallbackAiCoachStandard" class="ai-coach-opt-btn" onclick="fallbackAiCoachToStandardEngine()">Standart Program Kur</button>
                                ${authBtn}
                            </div>
                        `;
                    }
                } else if (m.kind === 'generated' && isLastCoach && st.status === 'generated') {
                    const w = typeof currentGeneratedWorkout !== 'undefined' ? currentGeneratedWorkout : null;
                    const wInfo = (w && Array.isArray(w.exercises))
                        ? `<div class="ai-coach-turn-meta">AKTİF PROGRAM • ${escapeHTML(w.title || 'Antrenman')} (${w.exercises.length} hareket • ${w.duration || 45} dk)</div>`
                        : `<div class="ai-coach-turn-meta">PROGRAM HAZIR</div>`;
                    metaHtml = wInfo;
                    const revBtns = revOptions.map(opt =>
                        `<button type="button" class="ai-coach-opt-btn" onclick="sendAiCoachMessage(decodeURIComponent('${encodeURIComponent(opt)}'))">${escapeHTML(opt)}</button>`
                    ).join('');
                    extrasHtml = `<div class="ai-coach-rev-bar" id="aiCoachRevisionBar">${revBtns}</div>`;
                } else if (m.kind === 'decline') {
                    metaHtml = `<div class="ai-coach-turn-meta">KOÇ KAPSAMI</div>`;
                }

                return `<div class="ai-coach-msg-coach">${metaHtml}<div>${escapeHTML(m.text)}</div>${extrasHtml}</div>`;
            }).join('');

            const thinkingHtml = st.busy ? `
                <div class="ai-coach-msg-coach" id="aiCoachThinkingBubble">
                    <div class="ai-coach-turn-meta">KOÇ DÜŞÜNÜYOR</div>
                    <div>İsteğin değerlendiriliyor...</div>
                    <div class="ai-coach-options-wrap">
                        <button type="button" id="btnCancelAiCoachRequest" class="ai-coach-opt-btn" onclick="cancelAiCoachRequest()">Vazgeç</button>
                    </div>
                </div>
            ` : '';

            listEl.innerHTML = msgHtml + thinkingHtml;

            listEl.scrollTop = listEl.scrollHeight;
            syncAiCoachContextUI();
        }
        window.renderAiCoachThread = renderAiCoachThread;

        function buildAiCoachDialoguePrompt(contextData) {
            const {
                combinedUserWish,
                style,
                durationHint,
                equipNames,
                fatiguedInfo,
                catalogLines,
                messages,
                questionCount,
                maxQuestions,
                forceGenerate,
                liveWorkout,
                lastCompleted,
                neglected7d
            } = contextData;

            const transcriptLines = messages.map(m => {
                const who = m.role === 'user' ? 'Kullanıcı' : 'Koç';
                return `${who}: ${m.text}`;
            }).join('\n');

            const isRevision = Boolean(liveWorkout && Array.isArray(liveWorkout.exercises) && liveWorkout.exercises.length > 0);
            const liveLines = isRevision
                ? liveWorkout.exercises.map((ex, i) => `${i + 1}. ${ex.id}|${ex.name}|${ex.targetSets || 3}x${ex.targetReps || '10'}`).join('\n')
                : '';

            const modeRule = forceGenerate || questionCount >= maxQuestions
                ? `ZORUNLU KARAR: Kullanıcı veya tur sınırı (${questionCount}/${maxQuestions}) üretimi istedi. ARTIK SORU SORMA; KESİNLİKLE "action": "generate" döndür.`
                : (isRevision
                    ? `REVİZYON MODU: Kullanıcı mevcut programı güncellemek istiyor. Ne istediği netse doğrudan güncellenmiş programı ("action": "generate") döndür; belirsizlik varsa en fazla 1 kısa netleştirme sorusu ("action": "ask") sor.`
                    : `KONUŞMA KURALI:
- Kendini soru sormaya şartlama. Kullanıcının isteği zaten net ve yeterliyse 0 soruyla doğrudan "action": "generate" döndür.
- Yalnızca gerçekten kritik bir belirsizlik (ör. odak/ağrı belirsizliği, son 48 saatte yorgun kasla çelişki, netleştirilecek eksik nokta) varsa "action": "ask" döndürüp TEK kısa Türkçe soru + 2-4 kısa dokunmatik seçenek sun.
- Süre (${durationHint}), seçili ekipman (${equipNames}) ve son 48s yorgunluk bilgilerini ZATEN biliyorsun; kullanıcıya ekipmanını veya süresini gereksiz yere tekrar sorma.
- Şu ana dek sorulan soru sayısı: ${questionCount} / ${maxQuestions}. Tek cevap bile yetebilir; yettiğinde hemen "action": "generate" döndür.`);

            const prevCompletedBlock = (!isRevision && lastCompleted)
                ? `\n- Son Tamamlanan Antrenman: ${lastCompleted.title} (${lastCompleted.hoursAgo} saat önce)
- Önceki Antrenmanda Çalışan Kaslar: ${lastCompleted.workedMuscleLabels.join(', ') || 'Yok'}
- Önceki Antrenmanda Çalışmayan / Eksik Kalan Kaslar: ${lastCompleted.unworkedMuscleLabels.join(', ') || 'Yok'}
- Önceki Antrenmandaki YASAKLI Hareketler (Kesinlikle Tekrar Seçme): ${lastCompleted.exerciseNames.slice(0, 12).join(', ')}
- Son 7 Gün Eksik Kaslar: ${(Array.isArray(neglected7d) && neglected7d.length > 0) ? neglected7d.join(', ') : 'Yok'}`
                : '';

            const loadRecForPrompt = (typeof getRecentLoadRecoveryProfile === 'function') ? getRecentLoadRecoveryProfile() : { isFreshStart: true, softenMuscleGroups: new Set() };
            const loadRecLabel = loadRecForPrompt.isFreshStart
                ? 'Taze başlangıç (son antrenman yok veya 7+ gün önce — ana hareketlerde zor/yüksek yüklü hareketlerden başla)'
                : (loadRecForPrompt.softenMuscleGroups.size > 0
                    ? `Son antrenmanda ağır yüklenen kasları (${Array.from(loadRecForPrompt.softenMuscleGroups).join(', ')}) bu seansta daha hafif/eklem dostu hareketlerle yumuşat`
                    : 'Normal toparlanma dengesi');
            const funcOnlyPromptNote = (typeof window !== 'undefined' && window.generatorFunctionalOnly === true)
                ? `\n- ÖNCELİK KİLİDİ (KESİN): Kullanıcı "Fonksiyonel Fitness Önceliklendir" seçeneğini açtı; YALNIZCA fonksiyonel hareketleri seç.`
                : '';

            const missingCatalogNote = (contextData && Array.isArray(contextData.missingCatalogRequests) && contextData.missingCatalogRequests.length > 0)
                ? `\n- Katalog Dışı İstek Uyarısı: Kullanıcının istediği şu hareketler katalogda yok (${contextData.missingCatalogRequests.join(', ')}); coachNote içinde bunu dürüstçe belirtip aynı kas için katalogdan en iyi alternatifi seç.`
                : '';

            return `${modeRule}

KAPSAM KISITI (KESİN):
- Sen yalnızca antrenman programı ve egzersiz hareketleri konusunda destek verirsin. Beslenme, takviye, kalori, sohbet veya program dışı bir soru gelirse KESİNLİKLE soru sorma ve program üretme; yalnızca {"action":"decline","message":"Ben sadece program hareketleri konusunda destek verebiliyorum."} döndür.

HAZIR KULLANICI BAĞLAMI:
- Geçmiş Yük Durumu: ${loadRecLabel}
- Hedef Süre: ${durationHint}
- Set Düzeni: ${style}
- Mevcut Ekipmanlar: ${equipNames}
- Son 48 Saat Yorgun Kaslar: ${fatiguedInfo}${prevCompletedBlock}${funcOnlyPromptNote}${missingCatalogNote}
${isRevision ? `\nMEVCUT PROGRAM HAREKETLERİ (Revizyonda değişmeyenleri koru):\n${liveLines}\n` : ''}
KONUŞMA GEÇMİŞİ:
${transcriptLines}

KATALOG (id|ad|kas|tür|ekipman):
${catalogLines}

ÇIKTI KURALLARI:
1. "generate" durumunda YALNIZCA katalogdaki gerçek "id" değerlerini seç; kesinlikle hareket uydurma.
2. Kullanıcının ilk notundan son mesajına kadar belirttiği tüm kısıt, oran (ör. "2 fonksiyonel 1 izole") ve hassasiyetlere uy.
3. Sadece aşağıdaki iki JSON biçiminden BİRİNİ döndür:
4. Kullanıcı aksini veya tekrarı açıkça istemediği sürece yakın zamanda (bugün/dün) çalışan kasları ve önceki tamamlanan antrenmandaki hareketleri KESİNLİKLE seçme; programın ana gövdesini dinlenmiş kaslardan kur. Açıkça istenen bölgeye (ör. karın/core) mutlaka en az 2 hareket ayır.

SORU İÇİN:
\`\`\`json
{
  "action": "ask",
  "question": "Tek kısa ve net soru cümlesi?",
  "quickOptions": ["Seçenek 1", "Seçenek 2", "Seçenek 3"]
}
\`\`\`

PROGRAM ÜRETİMİ İÇİN:
\`\`\`json
{
  "action": "generate",
  "title": "Kısa Antrenman Başlığı",
  "coachNote": "Kullanıcıyla konuşulan tercihlerin programa nasıl yansıdığını 1-2 sade Türkçe cümleyle açıkla.",
  "exercises": [
    { "id": "katalogdan_id", "targetSets": 3, "targetReps": "10-12", "restSec": 60 }
  ]
}
\`\`\``;
        }

        async function sendAiCoachMessage(overrideText = null, opts = {}) {
            const st = window.aiCoachState || (window.aiCoachState = { uiMode: 'ai', status: 'idle', messages: [], questionCount: 0, maxQuestions: 5, busy: false });
            if (st.busy) return;

            const forceGenerate = Boolean(opts && opts.forceGenerate);
            const skipAppendUser = Boolean(opts && opts.skipAppendUser);
            const inputEl = document.getElementById('aiUnifiedWishInput');
            const rawText = overrideText !== null && overrideText !== undefined
                ? String(overrideText).trim()
                : (inputEl ? String(inputEl.value || '').trim() : '');

            if (!rawText && !forceGenerate) {
                if (inputEl) inputEl.focus();
                return;
            }

            const userTurnText = rawText || 'Yeterli, mevcut bilgilerle programı oluştur.';
            const normTurn = (typeof normSearchText === 'function') ? normSearchText(userTurnText) : userTurnText.toLowerCase();
            const isNewProgramIntent = /(yeni\s+(?:bir\s+)?(?:antrenman|antreman|program)|onceki\s+(?:antrenman|antreman|idman|seans)|eksik\s*(?:kalan\s*)?kas|calismayan\s*kas|siradaki\s+(?:antrenman|antreman)|bastan\s+(?:kur|olustur)|antrenman\s+programi\s+olustur|antreman\s+programi\s+olustur)/.test(normTurn);
            if (!skipAppendUser && st.status === 'generated' && isNewProgramIntent) {
                st.messages = [];
                st.questionCount = 0;
                st.status = 'idle';
                st.pendingOptions = [];
            }

            const wasGeneratedRevision = Boolean(!isNewProgramIntent && st.status === 'generated' && currentGeneratedWorkout && Array.isArray(currentGeneratedWorkout.exercises) && currentGeneratedWorkout.exercises.length > 0);
            if (!skipAppendUser) {
                st.messages.push({ role: 'user', text: userTurnText });
                if (inputEl && (overrideText === null || String(inputEl.value || '').trim() === rawText)) {
                    inputEl.value = '';
                    autoResizeAiWishInput(inputEl);
                }
            }

            // Erken Yerel Kapılar (Sohbet Kısıtı, Mobilite Sınırı, Haftalık Plan Yönlendirmesi)
            const turnWishCheck = parseUserWishConstraints(userTurnText, (typeof EXERCISES_DB !== 'undefined' ? EXERCISES_DB : null), null);
            if (!wasGeneratedRevision && !forceGenerate && turnWishCheck.isOffTopicQuery) {
                st.status = 'idle';
                st.busy = false;
                st.messages.push({
                    role: 'coach',
                    kind: 'decline',
                    text: 'Ben sadece program hareketleri konusunda destek verebiliyorum.'
                });
                renderAiCoachThread();
                syncAiCoachContextUI();
                return;
            }
            if (!wasGeneratedRevision && !forceGenerate && turnWishCheck.wantsMobilityOnly) {
                st.status = 'idle';
                st.busy = false;
                st.messages.push({
                    role: 'coach',
                    kind: 'decline',
                    text: 'Ben sadece program hareketleri konusunda destek verebiliyorum. Esneme ve mobilite blokları her programın ısınma bölümünde otomatik yer alır.'
                });
                renderAiCoachThread();
                syncAiCoachContextUI();
                return;
            }
            if (!wasGeneratedRevision && turnWishCheck.wantsWeeklyPlan) {
                const combinedWeeklyWish = st.messages.filter(m => m.role === 'user').map(m => m.text).join(' | ');
                const tplKey = turnWishCheck.requestedWeeklyTemplateKey || 'upper_lower_full';
                applyAiWeeklySchedule(tplKey, {
                    customDayIndices: turnWishCheck.requestedWeeklyDayIndices,
                    wishOverride: combinedWeeklyWish
                });
                const tplObj = (typeof AI_WEEKLY_TEMPLATES !== 'undefined' && AI_WEEKLY_TEMPLATES[tplKey]) ? AI_WEEKLY_TEMPLATES[tplKey] : null;
                const tplLabel = tplObj ? tplObj.name : 'Haftalık Program';
                st.status = 'generated';
                st.busy = false;
                st.pendingOptions = [];
                st.messages.push({
                    role: 'coach',
                    kind: 'generated',
                    text: `${tplLabel} haftalık taslağın hazırlandı, aşağıdan gün gün inceleyip onaylayabilirsin.`
                });
                renderAiCoachThread();
                syncAiCoachContextUI();
                return;
            }

            const personalKey = typeof getGeminiApiKey === 'function' ? getGeminiApiKey() : '';
            if (!personalKey) {
                const bridgeOk = (typeof window !== 'undefined' && window._centralAiBridgeAvailable === true)
                    ? true
                    : await checkCentralAiBridgeStatus(false);
                if (!bridgeOk) {
                    if (typeof handleQuickAiGenerate === 'function') {
                        await handleQuickAiGenerate();
                    }
                    syncAiCoachContextUI();
                    return;
                }
            }

            while (st.messages.length > 0 && st.messages[st.messages.length - 1].role === 'coach' && st.messages[st.messages.length - 1].kind === 'error') {
                st.messages.pop();
            }

            const cancelToken = createAiCancelToken();
            if (typeof window !== 'undefined') window._activeAiCoachCancelToken = cancelToken;

            st.busy = true;
            renderAiCoachThread();

            const btnEl = document.getElementById('btnUnifiedAiGenerate');
            const hintEl = document.getElementById('aiQuickPreviewHint');
            if (btnEl) {
                btnEl.disabled = true;
                btnEl.innerHTML = `<span style="display:inline-flex; align-items:center; gap:8px;">Koç Düşünüyor...</span>`;
            }
            if (hintEl) {
                hintEl.textContent = 'Yapay zekâ koçu mesajını değerlendiriyor...';
                hintEl.style.color = '#7DD3FC';
            }

            if (typeof beginExcludedExercisesCacheScope === 'function') beginExcludedExercisesCacheScope();
            try {
                const combinedUserWish = st.messages
                    .filter(m => m.role === 'user')
                    .map(m => m.text)
                    .join(' | ');
                const wishParsed = parseUserWishConstraints(combinedUserWish, (typeof EXERCISES_DB !== 'undefined' ? EXERCISES_DB : null), null);
                const activeWeeklyCtx = (typeof getRecentAndScheduledMuscleContext === 'function') ? getRecentAndScheduledMuscleContext() : {};
                const lastCompleted = (!wasGeneratedRevision && !wishParsed.wantsRepeatPrevWorkout && typeof getLatestCompletedStrengthSessionContext === 'function')
                    ? getLatestCompletedStrengthSessionContext()
                    : null;
                const blockedSubKeys31 = (!wasGeneratedRevision && !wishParsed.wantsRepeatPrevWorkout && activeWeeklyCtx && activeWeeklyCtx.adjacentPrevDaySubKeys31 instanceof Set)
                    ? activeWeeklyCtx.adjacentPrevDaySubKeys31
                    : new Set();
                const catalog = buildCompactCatalogForAiPrompt(wishParsed, 180, {
                    bannedExerciseIds: lastCompleted ? lastCompleted.exerciseIds : null,
                    blockedSubKeys31
                });
                if (catalog.length < 2) throw new Error('empty_catalog');

                const styleEl = document.getElementById('paramStyle');
                const goalEl = document.getElementById('paramGoal');
                const durEl = document.getElementById('paramDuration');
                const style = normalizeLegacyWorkoutStyle((styleEl && styleEl.value) ? styleEl.value : 'superset');
                const goal = (goalEl && goalEl.value) ? goalEl.value : 'hypertrophy';
                const rawDurVal = durEl ? String(durEl.value || '45').trim() : '45';
                const isUnlimitedDuration = (rawDurVal === 'unlimited' || rawDurVal === '0');
                const requestedDurationMin = isUnlimitedDuration ? 0 : (parseInt(rawDurVal, 10) > 0 ? parseInt(rawDurVal, 10) : 45);
                const scheme = getRepAndRestScheme(goal, style);
                const activeDocKey = currentSelectedDoctrine || 'bb_hybrid';
                const activeDoc = AI_DOCTRINES[activeDocKey] || AI_DOCTRINES.bb_hybrid;
                const splitsList = (typeof selectedSplits !== 'undefined' && Array.isArray(selectedSplits) && selectedSplits.length > 0)
                    ? [...selectedSplits]
                    : [selectedSplit || 'full_body'];

                const eqNames = {
                    dumbbell: 'Dambıl', bench: 'Sehpa', kettlebell: 'Kettlebell', barbell: 'Bar', plate: 'Plaka',
                    pullup_bar: 'Barfiks Barı', dips_bar: 'Dips Barı', machine: 'Makine',
                    mini_band: 'Kısa Bant', resistance_band: 'Uzun Bant', bodyweight: 'Vücut Ağırlığı'
                };
                const equipNames = (typeof selectedEquipments !== 'undefined' && Array.isArray(selectedEquipments) && selectedEquipments.length > 0)
                    ? selectedEquipments.map(k => eqNames[k] || k).join(', ')
                    : 'Vücut Ağırlığı';
                const fatiguedInfo = (Array.isArray(activeWeeklyCtx.fatiguedMuscles48h) && activeWeeklyCtx.fatiguedMuscles48h.length > 0)
                    ? activeWeeklyCtx.fatiguedMuscles48h.join(', ')
                    : 'Yok';
                const durationHint = isUnlimitedDuration ? 'Sınırsız (~50-65 dk)' : `${requestedDurationMin} dk`;

                const catalogLines = catalog.map(ex => {
                    const kind = (typeof isExerciseFunctionalCategory === 'function' && isExerciseFunctionalCategory(ex))
                        ? 'fonksiyonel'
                        : (ex.mechanic === 'isolation' ? 'izole' : 'bileşik');
                    const reqStr = (typeof getExerciseRequiredEquipments === 'function')
                        ? getExerciseRequiredEquipments(ex).join('+')
                        : (ex.equipment || 'bodyweight');
                    return `${ex.id}|${ex.name}|${ex.muscle || ex.category}|${kind}|${reqStr}`;
                }).join('\n');

                const prompt = buildAiCoachDialoguePrompt({
                    combinedUserWish,
                    style,
                    durationHint,
                    equipNames,
                    fatiguedInfo,
                    catalogLines,
                    messages: st.messages,
                    questionCount: st.questionCount,
                    maxQuestions: st.maxQuestions,
                    forceGenerate: forceGenerate || st.questionCount >= st.maxQuestions,
                    liveWorkout: wasGeneratedRevision ? currentGeneratedWorkout : null,
                    lastCompleted,
                    neglected7d: Array.isArray(activeWeeklyCtx.neglectedMuscles7d) ? activeWeeklyCtx.neglectedMuscles7d : [],
                    missingCatalogRequests: Array.isArray(wishParsed.missingCatalogRequests) ? wishParsed.missingCatalogRequests : []
                });

                const sysPrompt = "Sen Çelik Kodu spor koçusun. Gereksiz soru sormadan, yalnızca gerçek belirsizlikte en fazla 5 tura kadar kısa teyit alıp hazır katalogdan güvenli JSON antrenman üretirsin.";
                const responseText = await callGeminiAPI(prompt, sysPrompt, '', 2600, { timeoutMs: 12000, cancelToken });
                const turnRes = parseAiCoachTurnResponse(responseText, {
                    forceGenerate: forceGenerate || st.questionCount >= st.maxQuestions,
                    questionCount: st.questionCount,
                    maxQuestions: st.maxQuestions
                });

                if (!turnRes) throw new Error('parse_failed');

                if (turnRes.action === 'decline') {
                    st.status = 'idle';
                    st.pendingOptions = [];
                    st.messages.push({
                        role: 'coach',
                        kind: 'decline',
                        text: turnRes.message || 'Ben sadece program hareketleri konusunda destek verebiliyorum.'
                    });
                    renderAiCoachThread();
                    if (hintEl) {
                        hintEl.textContent = 'Koç yalnızca program hareketleri konusunda destek verir';
                        hintEl.style.color = '#94A3B8';
                    }
                    return;
                }

                if (turnRes.action === 'ask') {
                    st.questionCount = Math.min(st.maxQuestions, st.questionCount + 1);
                    st.status = 'asking';
                    st.pendingOptions = turnRes.quickOptions || [];
                    st.messages.push({
                        role: 'coach',
                        kind: 'question',
                        turnNumber: st.questionCount,
                        text: turnRes.question,
                        quickOptions: turnRes.quickOptions || []
                    });
                    renderAiCoachThread();
                    if (hintEl) {
                        hintEl.textContent = 'Koç kısa bir teyit bekliyor';
                        hintEl.style.color = '#DDD6FE';
                    }
                    if (inputEl) inputEl.focus();
                    return;
                }

                const workout = buildValidatedAiWorkoutFromSelection(turnRes, {
                    userWish: combinedUserWish,
                    style,
                    goal,
                    requestedDurationMin,
                    isUnlimitedDuration,
                    scheme,
                    activeDoctrineKey: activeDocKey,
                    activeDoc,
                    splits: splitsList,
                    wishParsed,
                    activeWeeklyCtx,
                    catalog: EXERCISES_DB,
                    isRevision: wasGeneratedRevision
                });
                if (!workout) throw new Error('invalid_ai_selection');

                workout.coachConversationTurns = st.questionCount;
                st.status = 'generated';
                st.pendingOptions = [];
                st.messages.push({
                    role: 'coach',
                    kind: 'generated',
                    text: workout.aiCoachNote || `${workout.title} hazırlandı.`
                });

                currentGeneratedWorkout = workout;
                window.currentGeneratedWorkout = workout;
                try {
                    if (typeof persistLastGeneratedWorkout === 'function') {
                        const persisted = persistLastGeneratedWorkout(workout);
                        if (persisted && typeof persisted === 'object') {
                            currentGeneratedWorkout = persisted;
                            window.currentGeneratedWorkout = persisted;
                        }
                    } else {
                        const _uid = typeof getActiveUserId === 'function' ? getActiveUserId() : '';
                        if (_uid) workout.userId = _uid;
                        localStorage.setItem('celik_kodu_last_generated_workout', JSON.stringify(workout));
                    }
                } catch {}

                window.expandedGeneratedExIndex = null;
                window.generatedWorkoutViewMode = 'list';
                window.generatedWorkoutNeedsPreview = true;
                renderAiCoachThread();
                renderGeneratedWorkout();
                if (typeof playAlertSound === 'function') playAlertSound();
                if (hintEl) {
                    hintEl.textContent = 'Yapay zekâ antrenmanı hazırladı';
                    hintEl.style.color = '#4ADE80';
                }
                const outEl = document.getElementById('generatedWorkoutOutput');
                if (outEl) outEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
            } catch (err) {
                if ((err && err.isCancelled) || cancelToken.aborted) {
                    return;
                }
                console.warn('Konuşmalı AI koç yanıt veremedi:', err);
                const msg = String((err && err.message) || '');
                const isNoKey = /anahtar|key|401|403|permission_denied|unauthenticated/i.test(msg);
                const isQuota = /429|quota|resource_exhausted/i.test(msg);
                const isTimeout = Boolean((err && err.isTimeout) || /ai_timeout|zaman aşımı/i.test(msg));
                let errText = 'Google Gemini yanıtı alınamadı. Tekrar deneyebilir veya standart program kurabilirsin.';
                if (isNoKey) {
                    errText = 'Bu adreste geçerli bağlantı anahtarı bulunamadı. Anahtar Ayarı ile anahtarını girebilir veya standart program kurabilirsin.';
                } else if (isQuota) {
                    errText = 'Google Gemini anlık kullanım kotası doldu. Biraz bekleyip tekrar deneyebilir veya standart program kurabilirsin.';
                } else if (isTimeout) {
                    errText = 'Google Gemini 12 saniye içinde yanıt vermedi. Tekrar deneyebilir veya standart program kurabilirsin.';
                }
                st.status = 'error';
                st.messages.push({
                    role: 'coach',
                    kind: 'error',
                    isAuthError: isNoKey,
                    retryForceGenerate: forceGenerate,
                    text: errText
                });
                if (hintEl) {
                    hintEl.textContent = 'Yanıt alınamadı • Tekrar deneyebilirsin';
                    hintEl.style.color = '#FDE68A';
                }
            } finally {
                if (typeof endExcludedExercisesCacheScope === 'function') endExcludedExercisesCacheScope();
                if (typeof window !== 'undefined' && window._activeAiCoachCancelToken === cancelToken) {
                    window._activeAiCoachCancelToken = null;
                }
                st.busy = false;
                if (btnEl) {
                    btnEl.disabled = false;
                }
                renderAiCoachThread();
                syncAiCoachContextUI();
            }
        }
        window.sendAiCoachMessage = sendAiCoachMessage;

        async function retryLastAiCoachTurn() {
            const st = window.aiCoachState || (window.aiCoachState = { uiMode: 'ai', status: 'idle', messages: [], questionCount: 0, maxQuestions: 5, busy: false });
            if (st.busy) return;
            let retryForce = false;
            while (st.messages.length > 0 && st.messages[st.messages.length - 1].role === 'coach' && st.messages[st.messages.length - 1].kind === 'error') {
                const popped = st.messages.pop();
                if (popped && popped.retryForceGenerate) retryForce = true;
            }
            let lastUserMsg = null;
            for (let i = st.messages.length - 1; i >= 0; i--) {
                if (st.messages[i].role === 'user') {
                    lastUserMsg = st.messages[i];
                    break;
                }
            }
            if (!lastUserMsg) {
                renderAiCoachThread();
                syncAiCoachContextUI();
                return;
            }
            await sendAiCoachMessage(lastUserMsg.text, { forceGenerate: retryForce, skipAppendUser: true });
        }
        window.retryLastAiCoachTurn = retryLastAiCoachTurn;

        function fallbackAiCoachToStandardEngine() {
            const st = window.aiCoachState || (window.aiCoachState = { uiMode: 'ai', status: 'idle', messages: [], questionCount: 0, maxQuestions: 5, busy: false });
            if (st.busy) return;
            let isAuthError = false;
            while (st.messages.length > 0 && st.messages[st.messages.length - 1].role === 'coach' && st.messages[st.messages.length - 1].kind === 'error') {
                const popped = st.messages.pop();
                if (popped && popped.isAuthError) isAuthError = true;
            }
            const fallbackWish = st.messages.filter(m => m.role === 'user').map(m => m.text).join(' | ');
            handleGenerateWorkout(currentSelectedDoctrine, fallbackWish);
            const hintEl = document.getElementById('aiQuickPreviewHint');
            if (currentGeneratedWorkout) {
                currentGeneratedWorkout.generationSource = isAuthError ? 'rule_fallback_no_ai' : 'rule_fallback_ai_error';
                currentGeneratedWorkout.aiUnavailableNotice = isAuthError
                    ? 'Yapay zekâ bağlantısı kapalı. Standart kural motoru kullanıldı.'
                    : 'Yapay zekâ yanıt vermedi. Standart kural motoru kullanıldı.';
                try {
                    if (typeof persistLastGeneratedWorkout === 'function') persistLastGeneratedWorkout(currentGeneratedWorkout);
                } catch {}
                st.status = 'generated';
                st.messages.push({
                    role: 'coach',
                    kind: 'generated',
                    text: 'Standart kural motoru ile antrenmanın hazırlandı.'
                });
                window.generatedWorkoutViewMode = 'list';
                window.generatedWorkoutNeedsPreview = true;
                renderAiCoachThread();
                renderGeneratedWorkout();
            } else {
                renderAiCoachThread();
            }
            if (hintEl) {
                hintEl.textContent = 'Standart kural motoru ile hazırlandı';
                hintEl.style.color = '#FDE68A';
            }
            syncAiCoachContextUI();
        }
        window.fallbackAiCoachToStandardEngine = fallbackAiCoachToStandardEngine;

        async function handleUnifiedGeneratorCta() {
            const st = (typeof window !== 'undefined' && window.aiCoachState) ? window.aiCoachState : { uiMode: 'ai', status: 'idle', messages: [] };
            if (st.uiMode === 'classic') {
                await handleQuickAiGenerate();
                return;
            }
            const inputEl = document.getElementById('aiUnifiedWishInput');
            const text = inputEl ? String(inputEl.value || '').trim() : '';
            if (text) {
                await sendAiCoachMessage(text);
                return;
            }
            if (st.status === 'asking') {
                await sendAiCoachMessage('', { forceGenerate: true });
                return;
            }
            if (st.status === 'error') {
                await retryLastAiCoachTurn();
                return;
            }
            if (st.status === 'generated' && st.messages.length > 0) {
                if (inputEl) inputEl.focus();
                return;
            }
            await handleQuickAiGenerate();
        }
        window.handleUnifiedGeneratorCta = handleUnifiedGeneratorCta;

        function openAiCoachRevisionFromWorkout() {
            const st = window.aiCoachState || (window.aiCoachState = { uiMode: 'ai', status: 'idle', messages: [], questionCount: 0, maxQuestions: 5, busy: false });
            const w = currentGeneratedWorkout;
            if (w) {
                st.status = 'generated';
                if (!Array.isArray(st.messages) || st.messages.length === 0) {
                    st.messages = [{
                        role: 'coach',
                        kind: 'generated',
                        text: w.aiCoachNote || `${w.title || 'Antrenman'} (${(w.exercises || []).length} hareket) üzerinde değişiklik yapmaya hazırım. Ne değiştirelim?`
                    }];
                }
            }
            window.generatedWorkoutNeedsPreview = false;
            const container = document.getElementById('generatedWorkoutOutput');
            if (container) container.innerHTML = '';
            const heroBanner = document.getElementById('aiHybridHeroBanner');
            if (heroBanner) heroBanner.style.display = '';
            setGeneratorUiMode('ai');
            renderAiCoachThread();
            if (heroBanner && typeof heroBanner.scrollIntoView === 'function') {
                try { heroBanner.scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch {}
            }
            const inputEl = document.getElementById('aiUnifiedWishInput');
            if (inputEl) inputEl.focus();
        }
        window.openAiCoachRevisionFromWorkout = openAiCoachRevisionFromWorkout;

        async function handleQuickAiGenerate(preferredTplKey = null, skipPrecheck = false) {
            const isDirectSingle = (window.aiGeneratorScope === 'single' && !preferredTplKey);
            const isDirectFlow = (window.aiGeneratorScope === 'flow_complex' && !preferredTplKey);
            if (!skipPrecheck && !isDirectSingle && !isDirectFlow) {
                openQuickAiPrecheckModal(preferredTplKey, false);
                return;
            }
            const goalEl = document.getElementById('paramGoal');
            const goalVal = goalEl ? goalEl.value : 'hypertrophy';
            const telemetry = getAiDoctrineTelemetry();
            const scaleCheck = evaluateScaleFreshness30Days();
            const precheck = window.activePrecheckState || { fatigue: 'none', scaleTrend: 'stable' };

            if (!window._userPinnedDoctrine) {
                if (!isDirectSingle && !isDirectFlow) {
                    if (!scaleCheck.isFresh && precheck.scaleTrend === 'gained') {
                        currentSelectedDoctrine = 'func_hybrid';
                    } else if (!scaleCheck.isFresh && precheck.scaleTrend === 'lost') {
                        currentSelectedDoctrine = 'bb_hybrid';
                    } else if (goalVal === 'strength') {
                        currentSelectedDoctrine = 'bb_pure';
                    } else if (goalVal === 'endurance') {
                        currentSelectedDoctrine = 'func_hybrid';
                    } else if (telemetry && telemetry.recommendedDoctrine && AI_DOCTRINES[telemetry.recommendedDoctrine]) {
                        currentSelectedDoctrine = telemetry.recommendedDoctrine;
                    } else {
                        currentSelectedDoctrine = 'bb_hybrid';
                    }
                } else {
                    if (goalVal === 'strength') currentSelectedDoctrine = 'bb_pure';
                    else if (goalVal === 'endurance') currentSelectedDoctrine = 'func_hybrid';
                    else if (telemetry && telemetry.recommendedDoctrine && AI_DOCTRINES[telemetry.recommendedDoctrine]) {
                        currentSelectedDoctrine = telemetry.recommendedDoctrine;
                    } else {
                        currentSelectedDoctrine = 'bb_hybrid';
                    }
                }
            }

            const isAiTabActive = Boolean(typeof window !== 'undefined' && window.aiCoachState && window.aiCoachState.uiMode === 'ai');
            const unifiedWishEl = document.getElementById('aiUnifiedWishInput');
            const modalWishEl = document.getElementById('aiModalUserWishInput');
            const userWish = (isAiTabActive && unifiedWishEl && unifiedWishEl.value.trim())
                ? unifiedWishEl.value.trim()
                : (modalWishEl ? modalWishEl.value.trim() : '');

            const btnEl = document.getElementById('btnUnifiedAiGenerate');
            const originalBtnHtml = btnEl ? btnEl.innerHTML : '';
            const hintEl = document.getElementById('aiQuickPreviewHint');
            const wantsSingleRealAi = Boolean(userWish && window.aiGeneratorScope === 'single' && !preferredTplKey && selectedSplit !== 'flow_complex' && window.selectedAiWeeklyTemplate !== 'flow_complex_3day');

            if (wantsSingleRealAi) {
                if (btnEl) {
                    btnEl.disabled = true;
                    btnEl.innerHTML = `<span style="display:inline-flex; align-items:center; gap:8px;">Yapay Zekâ Programı Hazırlıyor...</span>`;
                }
                if (hintEl) {
                    hintEl.textContent = 'Yapay zekâ isteğinizi değerlendiriyor...';
                    hintEl.style.color = '#7DD3FC';
                }
                let aiGenRes = { ok: false, reason: 'ai_error' };
                try {
                    aiGenRes = await generateWorkoutWithRealGeminiAI(userWish);
                } finally {
                    if (btnEl) {
                        btnEl.disabled = false;
                        btnEl.innerHTML = originalBtnHtml;
                    }
                }
                if (aiGenRes && aiGenRes.ok) {
                    if (hintEl) {
                        hintEl.textContent = 'Yapay zekâ antrenmanı hazırladı';
                        hintEl.style.color = '#4ADE80';
                    }
                    const outEl = document.getElementById('generatedWorkoutOutput');
                    if (outEl) outEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
                    return;
                }
                window._pendingAiFallbackReason = (aiGenRes && aiGenRes.reason === 'no_ai_connection')
                    ? 'no_ai_connection'
                    : 'ai_error';
            } else if (userWish && typeof parseUserWishWithGemini === 'function') {
                if (btnEl) {
                    btnEl.disabled = true;
                    btnEl.innerHTML = `<span style="display:inline-flex; align-items:center; gap:8px;">İsteğiniz İnceleniyor...</span>`;
                }
                if (hintEl) {
                    hintEl.textContent = 'Tercihleriniz analiz ediliyor...';
                    hintEl.style.color = '#7DD3FC';
                }

                try {
                    await parseUserWishWithGemini(userWish);
                } catch (e) {
                    console.warn("Gemini analizi hatası, yerel kurallar devreye girdi:", e);
                } finally {
                    if (btnEl) {
                        btnEl.disabled = false;
                        btnEl.innerHTML = originalBtnHtml;
                    }
                }
            }

            if (window.aiGeneratorScope === 'flow_complex') {
                window.pendingAiWeeklyPlan = null;
                loadCelikAkisiWorkout(false);
                return;
            }

            const isComplexRequested = /birleşik|kompleks|akış|flow|chain|zincir|hibrit|kombinasyon/.test(userWish.toLocaleLowerCase('tr-TR')) ||
                                       selectedSplit === 'flow_complex' ||
                                       window.selectedAiWeeklyTemplate === 'flow_complex_3day' ||
                                       (document.getElementById('paramStyle') && document.getElementById('paramStyle').value === 'complex');

            if (isComplexRequested) {
                const styleEl = document.getElementById('paramStyle');
                if (styleEl && styleEl.value !== 'complex') styleEl.value = 'complex';
            }

            if (isComplexRequested && window.selectedAiWeeklyTemplate !== 'flow_complex_3day' && !preferredTplKey) {
                window.aiGeneratorScope = 'single';
            } else if (!preferredTplKey && !isDirectSingle && precheck.scope) {
                window.aiGeneratorScope = precheck.scope;
            }

            if (window.aiGeneratorScope === 'single' && !preferredTplKey) {
                window.pendingAiWeeklyPlan = null;
                if (isDirectSingle && !skipPrecheck) {
                    if (!Array.isArray(selectedSplits) || selectedSplits.length === 0) {
                        selectedSplits = ['full_body'];
                        selectedSplit = 'full_body';
                        renderSplitCards();
                        updateSelectedSplitLabel();
                    }
                } else {
                    const histCtx = typeof getRecentAndScheduledMuscleContext === 'function' ? getRecentAndScheduledMuscleContext() : null;
                    const hoursAgo = (histCtx && histCtx.lastSessionHoursAgo !== null && histCtx.lastSessionHoursAgo !== undefined)
                        ? Number(histCtx.lastSessionHoursAgo)
                        : 999;
                    const lastMap = (histCtx && histCtx.lastSessionMuscleSets) ? histCtx.lastSessionMuscleSets : {};
                    const lastWasBalancedFullBody = (Number(lastMap['Bacak']) || 0) >= 3 &&
                        ((Number(lastMap['Göğüs']) || 0) + (Number(lastMap['Sırt']) || 0) + (Number(lastMap['Omuz']) || 0)) >= 6;
                    if (precheck.fatigue === 'legs') {
                        selectSplit(['iso_chest', 'iso_back', 'iso_shoulders', 'iso_arms']);
                    } else if (precheck.fatigue === 'upper') {
                        selectSplit(['iso_legs', 'iso_core']);
                    } else if (precheck.fatigue === 'back') {
                        selectSplit(['iso_chest', 'iso_shoulders', 'iso_arms']);
                    } else if (hoursAgo >= 40 && lastWasBalancedFullBody) {
                        selectSplit('full_body');
                    } else if (histCtx && Array.isArray(histCtx.fatiguedMuscles48h)) {
                        if (histCtx.fatiguedMuscles48h.includes('Bacak') && !histCtx.fatiguedMuscles48h.includes('Göğüs')) {
                            selectSplit(['iso_chest', 'iso_back', 'iso_shoulders', 'iso_arms']);
                        } else if ((histCtx.fatiguedMuscles48h.includes('Göğüs') || histCtx.fatiguedMuscles48h.includes('Sırt')) && !histCtx.fatiguedMuscles48h.includes('Bacak')) {
                            selectSplit(['iso_legs', 'iso_core']);
                        } else {
                            selectSplit('full_body');
                        }
                    } else {
                        selectSplit('full_body');
                    }
                }
                handleGenerateWorkout(currentSelectedDoctrine, userWish);
                if (userWish && window._pendingAiFallbackReason && currentGeneratedWorkout) {
                    const reason = window._pendingAiFallbackReason;
                    window._pendingAiFallbackReason = null;
                    currentGeneratedWorkout.generationSource = (reason === 'no_ai_connection')
                        ? 'rule_fallback_no_ai'
                        : 'rule_fallback_ai_error';
                    currentGeneratedWorkout.aiUnavailableNotice = (reason === 'no_ai_connection')
                        ? 'Yapay zekâ bağlantısı kapalı. Standart kural motoru kullanıldı.'
                        : 'Yapay zekâ yanıt vermedi. Standart kural motoru kullanıldı.';
                    try {
                        if (typeof persistLastGeneratedWorkout === 'function') persistLastGeneratedWorkout(currentGeneratedWorkout);
                    } catch {}
                    renderGeneratedWorkout({ preserveScroll: true });
                } else {
                    window._pendingAiFallbackReason = null;
                }
                if (hintEl) {
                    hintEl.textContent = (currentGeneratedWorkout && currentGeneratedWorkout.aiUnavailableNotice)
                        ? 'Standart kural motoru ile hazırlandı'
                        : 'Antrenman hazırlandı';
                    hintEl.style.color = (currentGeneratedWorkout && currentGeneratedWorkout.aiUnavailableNotice) ? '#FDE68A' : '#4ADE80';
                }
                const outEl = document.getElementById('generatedWorkoutOutput');
                if (outEl) {
                    outEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }
                return;
            }

            let targetTplKey = preferredTplKey;
            if (!targetTplKey) {
                targetTplKey = (window.selectedAiWeeklyTemplate && window.selectedAiWeeklyTemplate !== 'ai_auto')
                    ? window.selectedAiWeeklyTemplate
                    : resolveAutoWeeklyTemplateKey();
            } else {
                selectAiWeeklyTemplateCard(targetTplKey);
            }

            applyAiWeeklySchedule(targetTplKey);
            if (hintEl) {
                hintEl.textContent = 'Haftalık program hazırlandı';
                hintEl.style.color = '#4ADE80';
            }
        }
        window.handleQuickAiGenerate = handleQuickAiGenerate;

        async function switchQuickAiToSingleDay() {
            setAiGeneratorScope('single');
            window.pendingAiWeeklyPlan = null;
            const isAiTabActive = Boolean(typeof window !== 'undefined' && window.aiCoachState && window.aiCoachState.uiMode === 'ai');
            const unifiedWishEl = document.getElementById('aiUnifiedWishInput');
            const modalWishEl = document.getElementById('aiModalUserWishInput');
            const userWish = (isAiTabActive && unifiedWishEl && unifiedWishEl.value.trim())
                ? unifiedWishEl.value.trim()
                : (modalWishEl ? modalWishEl.value.trim() : '');

            if (userWish && !window.lastGeminiWishAnalysis && typeof parseUserWishWithGemini === 'function') {
                await parseUserWishWithGemini(userWish);
            }
            handleGenerateWorkout(currentSelectedDoctrine, userWish);
            const outEl = document.getElementById('generatedWorkoutOutput');
            if (outEl) {
                outEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }
        }
        window.switchQuickAiToSingleDay = switchQuickAiToSingleDay;

        function toggleAiDoctrineTeaser() {
            const el = document.getElementById('aiDoctrineHeroQuickTeaser');
            const btn = document.getElementById('aiDoctrineInfoBtn');
            if (!el) return;
            const isHidden = window.getComputedStyle(el).display === 'none';
            el.style.display = isHidden ? 'block' : 'none';
            if (btn) {
                btn.classList.toggle('active', isHidden);
                btn.setAttribute('aria-expanded', isHidden ? 'true' : 'false');
            }
        }
        window.toggleAiDoctrineTeaser = toggleAiDoctrineTeaser;

        function renderInlineReadinessSummary(telemetryOverride = null) {
            const telemetry = telemetryOverride || getAiDoctrineTelemetry();
            const teleGrid = document.getElementById('aiTelemetryGrid');
            if (teleGrid) {
                teleGrid.innerHTML = `
                    <div class="telemetry-pill">
                        <span class="telemetry-pill-label">Tamamlanan Seans</span>
                        <span class="telemetry-pill-val">${telemetry.totalLogsCount} Antrenman</span>
                    </div>
                    <div class="telemetry-pill">
                        <span class="telemetry-pill-label">Kas Gelişimi</span>
                        <span class="telemetry-pill-val" style="color:${telemetry.hasExerciseHistory ? '#FCD34D' : '#94A3B8'};">${telemetry.hasExerciseHistory ? ('%' + Math.round(telemetry.bbRatio * 100)) : 'Veri yok'}</span>
                    </div>
                    <div class="telemetry-pill">
                        <span class="telemetry-pill-label">Kondisyon Payı</span>
                        <span class="telemetry-pill-val" style="color:${telemetry.hasExerciseHistory ? '#86EFAC' : '#94A3B8'};">${telemetry.hasExerciseHistory ? ('%' + Math.round(telemetry.funcRatio * 100)) : 'Veri yok'}</span>
                    </div>
                    <div class="telemetry-pill">
                        <span class="telemetry-pill-label">Son Kilo</span>
                        <span class="telemetry-pill-val" style="color:#7DD3FC;">${telemetry.currentWeight ? telemetry.currentWeight + ' kg' : 'Girilmedi'}</span>
                    </div>
                    <div class="telemetry-pill">
                        <span class="telemetry-pill-label">Bel Çevresi</span>
                        <span class="telemetry-pill-val" style="color:#DDD6FE;">${telemetry.currentWaist ? telemetry.currentWaist + ' cm' : 'Girilmedi'}</span>
                    </div>
                    <div class="telemetry-pill">
                        <span class="telemetry-pill-label">Ortalama Zorluk</span>
                        <span class="telemetry-pill-val" style="color:${telemetry.hasRpeHistory ? '#F8FAFC' : '#94A3B8'};">${telemetry.hasRpeHistory ? (telemetry.avgRpe + ' / 10') : 'Veri yok'}</span>
                    </div>
                `;
            }

            const contentEl = document.getElementById('aiDiagnosticContent');
            if (contentEl) {
                contentEl.innerHTML = `
                    <div style="font-weight:800; color:#F8FAFC; margin-bottom:4px;">${escapeHTML(telemetry.headline || 'Antrenman Özeti')}</div>
                    <div>${telemetry.summary || ''}</div>
                `;
            }

            if (!window._userPinnedDoctrine) {
                selectAiDoctrine(telemetry.recommendedDoctrine, false);
            }
        }
        window.renderInlineReadinessSummary = renderInlineReadinessSummary;

        function openAiHybridArchitectModal() {
            renderInlineReadinessSummary();
            if (typeof toggleGenAdvancedAccordion === 'function') {
                toggleGenAdvancedAccordion(true);
            }
            const acc = document.getElementById('genAdvancedAccordion');
            if (acc && typeof acc.scrollIntoView === 'function') {
                try { acc.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); } catch (e) {}
            }
        }

        function closeAiHybridArchitectModal() {
            // Inline unified accordion replaces the legacy modal
        }

        function selectAiDoctrine(docKey, updateHero = true) {
            if (!AI_DOCTRINES[docKey]) docKey = 'bb_hybrid';
            currentSelectedDoctrine = docKey;
            if (updateHero) {
                window._userPinnedDoctrine = true;
            }
            const visualDocKey = (docKey === 'func_pure' && !document.getElementById('docCard_func_pure'))
                ? 'func_hybrid'
                : docKey;

            document.querySelectorAll('#doctrineSelectionGrid .doctrine-card').forEach(card => {
                const isTarget = card.id === `docCard_${visualDocKey}`;
                card.classList.toggle('selected', isTarget);
            });

            if (updateHero) {
                renderAiHybridHeroBanner();
            }
        }

        async function requestGeminiDeepHybridReport() {
            const btn = document.getElementById('btnTriggerGeminiLiveReport');
            const container = document.getElementById('aiGeminiExtraReportContainer');
            if (!container) return;

            const telemetry = getAiDoctrineTelemetry();
            const activeDoc = AI_DOCTRINES[currentSelectedDoctrine] || AI_DOCTRINES.bb_hybrid;

            if (btn) {
                btn.disabled = true;
                btn.innerHTML = 'Analiz Ediliyor...';
            }

            container.style.display = 'block';
            container.innerHTML = `
                <div style="display:flex; align-items:center; gap:8px; color:var(--gold);">
                    <span class="loading-spinner" style="display:inline-block; width:14px; height:14px; border:2px solid var(--gold); border-top-color:transparent; border-radius:50%; animation:spin 0.8s linear infinite;"></span>
                    <span>Antrenman geçmişin ve hazırlık durumun inceleniyor...</span>
                </div>
            `;

            const historyLine = (telemetry.totalLogsCount > 0 && telemetry.hasExerciseHistory)
                ? `${telemetry.totalLogsCount} (Son 15 antrenmanda %${Math.round(telemetry.bbRatio * 100)} Kas Odaklı, %${Math.round(telemetry.funcRatio * 100)} Kondisyon Odaklı)`
                : `${telemetry.totalLogsCount} (Yeni sporcu — henüz tamamlanmış antrenman kaydı yok)`;
            const rpeLine = telemetry.hasRpeHistory ? telemetry.avgRpe : 'Henüz kayıt yok';
            const prompt = `Sen elit bir spor antrenörüsün.
Aşağıdaki sporcu özet verilerini incele:
- Toplam Antrenman: ${historyLine}
- Son Kilo: ${telemetry.currentWeight ? telemetry.currentWeight + ' kg' : 'Belirtilmedi'} (${telemetry.weightTrend})
- Bel Çevresi: ${telemetry.currentWaist ? telemetry.currentWaist + ' cm' : 'Belirtilmedi'}
- Ortalama Zorluk: ${rpeLine}
- Seçilen Program Dengesi: ${activeDoc.name} (${activeDoc.shortTag})

Lütfen sporcuya hitaben:
1. Bu program dengesinin neden kendisine en yüksek verimi sağlayacağını 2-3 kısa paragrafta sade dille açıkla.
2. Kas geliştirme hareketleri ile fonksiyonel kondisyon hareketlerinin nasıl birlikte gelişim sağlayacağını anlat.
3. Seans için 1 net koç tavsiyesi ver.
Türkçe, sade, motive edici ve net yaz.`;

            const sysPrompt = 'Sen Çelik Kodu platformunun Baş Antrenör yapay zekasısın. Doğrudan ve sade bir dille sporcuya konuşursun.';

            try {
                if (typeof callGeminiAPI === 'function') {
                    const reply = await callGeminiAPI(prompt, sysPrompt);
                    container.innerHTML = `
                        <div style="background:rgba(168,85,247,0.12); border:1px solid rgba(168,85,247,0.4); border-radius:10px; padding:12px; margin-top:4px;">
                            <div style="display:flex; align-items:center; gap:6px; margin-bottom:8px;">
                                <strong style="color:#DDD6FE; font-size:13px;">Canlı Antrenman Özeti</strong>
                            </div>
                            <div style="font-size:12.5px; color:#E2E8F0; line-height:1.6; white-space:pre-line;">${reply}</div>
                        </div>
                    `;
                } else {
                    throw new Error("Gemini API fonksiyonu tanımlı değil.");
                }
            } catch (err) {
                console.warn("Gemini rapor hatası, yerel analiz gösteriliyor:", err);
                container.innerHTML = `
                    <div style="background:rgba(245,158,11,0.1); border:1px solid rgba(245,158,11,0.3); border-radius:10px; padding:12px; margin-top:4px;">
                        <strong style="color:var(--gold); font-size:12.5px;">Program Dengesi Notu:</strong>
                        <p style="margin:6px 0 0 0; font-size:12px; color:#CBD5E1; line-height:1.5;">
                            Seçilen <strong>${activeDoc.name}</strong> dengesi; kas hacmi çalışmalarını desteklerken, fonksiyonel hareketlerle eklem sağlığını ve dayanıklılığı artırır.
                        </p>
                    </div>
                `;
            } finally {
                if (btn) {
                    btn.disabled = false;
                    btn.innerHTML = 'Raporu Yenile';
                }
            }
        }

        function applyAiHybridProgram(startImmediately = false) {
            const splitSelect = document.getElementById('aiModalSplitSelect');
            const durSelect = document.getElementById('aiModalDurationSelect');
            const styleSelect = document.getElementById('aiModalStyleSelect');
            const wishInput = document.getElementById('aiModalUserWishInput');

            const chosenSplit = splitSelect ? splitSelect.value : 'full_body';
            const chosenDur = durSelect ? parseInt(durSelect.value, 10) : 45;
            const chosenStyle = styleSelect ? styleSelect.value : 'superset';
            const userWish = wishInput ? wishInput.value.trim() : '';

            window.pendingAiWeeklyPlan = null;

            // Split, süre ve süperset yoğunluğu seçimlerini ana ekrana yansıt
            selectSplit(chosenSplit);
            const paramDurEl = document.getElementById('paramDuration');
            if (paramDurEl) paramDurEl.value = String(chosenDur);
            const paramStyleEl = document.getElementById('paramStyle');
            if (paramStyleEl && chosenStyle) paramStyleEl.value = chosenStyle;
            if (typeof updateSelectedParamLabel === 'function') updateSelectedParamLabel();

            // Doktrini hero banner'a yansıt
            renderAiHybridHeroBanner();

            // Programı üret (Takvime otomatik yazmaz, önizleme kartı açar)
            handleGenerateWorkout(currentSelectedDoctrine, userWish);

            closeAiHybridArchitectModal();

            if (startImmediately && currentGeneratedWorkout) {
                setTimeout(() => {
                    startActiveWorkoutSession(currentGeneratedWorkout);
                }, 150);
            } else {
                // Program Oluşturucu sekmesinde oluşturulan program kutusuna kaydır
                switchTab('generatorTab');
                const outEl = document.getElementById('generatedWorkoutOutput');
                if (outEl) {
                    outEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }
            }
        }

        const AI_WEEKLY_TEMPLATES = {
            upper_lower_full: {
                name: 'Üst • Alt • Tüm Vücut (3 Gün)',
                days: [
                    { dayIdx: 1, split: 'upper',     label: 'Pzt: Üst Vücut' },
                    { dayIdx: 3, split: 'lower',     label: 'Çar: Alt Vücut & Core' },
                    { dayIdx: 5, split: 'full_body', label: 'Cum: Tüm Vücut' }
                ]
            },
            fullbody_3day: {
                name: '3 Gün Tüm Vücut',
                days: [
                    { dayIdx: 1, split: 'full_body', label: 'Pzt: Tüm Vücut (1. Seans)' },
                    { dayIdx: 3, split: 'full_body', label: 'Çar: Tüm Vücut (2. Seans)' },
                    { dayIdx: 5, split: 'full_body', label: 'Cum: Tüm Vücut (3. Seans)' }
                ]
            },
            upper_lower_4day: {
                name: '4 Gün Üst / Alt',
                days: [
                    { dayIdx: 1, split: 'upper', label: 'Pzt: Üst Vücut (1. Seans)' },
                    { dayIdx: 2, split: 'lower', label: 'Sal: Alt Vücut (1. Seans)' },
                    { dayIdx: 4, split: 'upper', label: 'Per: Üst Vücut (2. Seans)' },
                    { dayIdx: 5, split: 'lower', label: 'Cum: Alt Vücut (2. Seans)' }
                ]
            },
            flow_complex_3day: {
                name: '3 Gün Çelik Akışı',
                days: [
                    { dayIdx: 1, split: 'flow_complex', label: 'Pzt: Çelik Akışı (Kuvvet)' },
                    { dayIdx: 3, split: 'flow_complex', label: 'Çar: Çelik Akışı (Arka Zincir)' },
                    { dayIdx: 5, split: 'flow_complex', label: 'Cum: Çelik Akışı (Metabolik)' }
                ]
            }
        };
        Object.defineProperty(AI_WEEKLY_TEMPLATES, 'full_body_abc', {
            get() { return this.fullbody_3day; },
            enumerable: false
        });
        window.AI_WEEKLY_TEMPLATES = AI_WEEKLY_TEMPLATES;

        function applyAiWeeklySchedule(overrideTplKey = null, scheduleOpts = null) {
            const paramDurEl = document.getElementById('paramDuration');
            const paramStyleEl = document.getElementById('paramStyle');
            const durSelect = document.getElementById('aiModalDurationSelect');
            const styleSelect = document.getElementById('aiModalStyleSelect');
            const wkTplSelect = document.getElementById('aiModalWeeklyTemplateSelect');
            const unifiedWishEl = document.getElementById('aiUnifiedWishInput');
            const modalWishEl = document.getElementById('aiModalUserWishInput');

            const prevSplitsSnapshot = Array.isArray(selectedSplits) && selectedSplits.length > 0 ? [...selectedSplits] : ['full_body'];
            const rawDurVal = paramDurEl ? String(paramDurEl.value || '').trim() : (durSelect ? String(durSelect.value || '').trim() : '45');
            const isUnlimitedDur = rawDurVal === 'unlimited';
            let chosenDur = isUnlimitedDur ? 45 : (parseInt(rawDurVal, 10) || 45);
            let chosenStyle = paramStyleEl ? paramStyleEl.value : (styleSelect ? styleSelect.value : 'superset');
            const rawTplCandidate = overrideTplKey
                || ((window.selectedAiWeeklyTemplate && window.selectedAiWeeklyTemplate !== 'ai_auto') ? window.selectedAiWeeklyTemplate : '')
                || resolveAutoWeeklyTemplateKey();
            const normalizedTplKey = (rawTplCandidate === 'full_body_abc') ? 'fullbody_3day' : ((rawTplCandidate === 'ppl_3day') ? 'upper_lower_full' : rawTplCandidate);
            const chosenTplKey = AI_WEEKLY_TEMPLATES[normalizedTplKey] ? normalizedTplKey : 'upper_lower_full';
            if (chosenTplKey === 'flow_complex_3day') {
                chosenStyle = 'complex';
                if (paramStyleEl) paramStyleEl.value = 'complex';
                if (styleSelect) styleSelect.value = 'complex';
                if (isUnlimitedDur || chosenDur > 25) {
                    chosenDur = 25;
                    if (paramDurEl) paramDurEl.value = '30';
                }
            }
            if (wkTplSelect && wkTplSelect.value !== chosenTplKey) {
                wkTplSelect.value = chosenTplKey;
            }
            const isAiTabActiveForWeekly = Boolean(typeof window !== 'undefined' && window.aiCoachState && window.aiCoachState.uiMode === 'ai');
            const wishOverride = (scheduleOpts && typeof scheduleOpts.wishOverride === 'string') ? scheduleOpts.wishOverride.trim() : '';
            const userWish = wishOverride
                ? wishOverride
                : ((isAiTabActiveForWeekly && unifiedWishEl && unifiedWishEl.value.trim())
                    ? unifiedWishEl.value.trim()
                    : (modalWishEl ? modalWishEl.value.trim() : ''));

            if (durSelect) durSelect.value = (isUnlimitedDur && chosenTplKey !== 'flow_complex_3day') ? 'unlimited' : String(chosenDur);
            if (styleSelect && chosenStyle) styleSelect.value = chosenStyle;
            if (typeof updateSelectedParamLabel === 'function') updateSelectedParamLabel();

            renderAiHybridHeroBanner();

            if (typeof beginExcludedExercisesCacheScope === 'function') beginExcludedExercisesCacheScope();
            try {
            const tpl = AI_WEEKLY_TEMPLATES[chosenTplKey];
            const baseHistoryCtx = (typeof getRecentAndScheduledMuscleContext === 'function')
                ? getRecentAndScheduledMuscleContext()
                : { usedExerciseIds: new Set(), subKeyVolume: {}, usedFinishers: new Set(), fatiguedMuscles48h: [] };
            const wkStatus = getWeeklyTrainingStatus();
            const isTargetNextWeek = Boolean(wkStatus.isThisWeekComplete);

            const lastMuscleMap = baseHistoryCtx.lastSessionMuscleSets || {};
            const weekMuscleMap = baseHistoryCtx.thisWeekMuscleSets || {};
            const lastLegSets = Number(lastMuscleMap['Bacak']) || 0;
            const lastChestSets = Number(lastMuscleMap['Göğüs']) || 0;
            const lastBackSets = Number(lastMuscleMap['Sırt']) || 0;
            const lastPushSets = lastChestSets + ((Number(lastMuscleMap['Omuz']) || 0) * 0.4) + ((Number(lastMuscleMap['Arka Kol/Triceps']) || 0) * 0.35);
            const lastPullSets = lastBackSets + ((Number(lastMuscleMap['Ön Kol/Biceps']) || 0) * 0.4);
            const lastUpperSets = (Number(lastMuscleMap['Göğüs']) || 0) + (Number(lastMuscleMap['Omuz']) || 0) + (Number(lastMuscleMap['Sırt']) || 0) + (Number(lastMuscleMap['Arka Kol/Triceps']) || 0) + (Number(lastMuscleMap['Ön Kol/Biceps']) || 0);
            const lastWasFullBody = lastLegSets >= 3 && lastUpperSets >= 6;

            const precheck = window.activePrecheckState || { fatigue: 'none' };
            const hasThisWeekCompleted = wkStatus.completedThisWeekCount > 0 && !wkStatus.isThisWeekComplete;

            // ADIM 1: Önce kalan antrenman sayısını ve takvim günlerini (en az 1 dinlenme günü bırakarak) yerleştir
            let weeklyDays = tpl.days.map(d => Object.assign({}, d));
            const remCount = (hasThisWeekCompleted && weeklyDays.length > 1)
                ? Math.max(1, weeklyDays.length - Math.min(wkStatus.completedThisWeekCount, weeklyDays.length - 1))
                : weeklyDays.length;
            if (hasThisWeekCompleted && weeklyDays.length > remCount) {
                weeklyDays = weeklyDays.slice(weeklyDays.length - remCount);
            }

            const isoMap = (d) => (d === 0 ? 7 : d);
            if (!wkStatus.isThisWeekComplete) {
                const todayIdx = new Date().getDay();
                const todayIso = isoMap(todayIdx);
                const lastDoneIso = (wkStatus.lastCompletedDayIdx !== null && wkStatus.lastCompletedDayIdx !== undefined)
                    ? isoMap(wkStatus.lastCompletedDayIdx)
                    : 0;

                const allRemainingDays = [];
                for (let iso = todayIso; iso <= 7; iso++) {
                    const realDay = (iso === 7) ? 0 : iso;
                    if (!wkStatus.completedDays.includes(realDay)) {
                        allRemainingDays.push(realDay);
                    }
                }

                // Eğer dün veya bugün antrenman yapıldıysa ve haftada yeterli gün varsa araya 1 dinlenme günü koy (Örn: Pzt yapıldıysa Salı yerine Çarşamba'dan başlat)
                const minRestStartIso = lastDoneIso > 0 ? Math.max(todayIso, lastDoneIso + 2) : todayIso;
                const restedAvailableDays = allRemainingDays.filter(d => isoMap(d) >= minRestStartIso);
                const wCountTarget = Math.min(weeklyDays.length, Math.max(1, allRemainingDays.length));
                const availableDays = (restedAvailableDays.length >= wCountTarget) ? restedAvailableDays : allRemainingDays;

                if (availableDays.length > 0) {
                    const customDayIndices = (scheduleOpts && Array.isArray(scheduleOpts.customDayIndices) && scheduleOpts.customDayIndices.length >= 2)
                        ? scheduleOpts.customDayIndices
                        : null;
                    if (customDayIndices) {
                        while (weeklyDays.length < customDayIndices.length) {
                            weeklyDays.push(Object.assign({}, tpl.days[weeklyDays.length % tpl.days.length]));
                        }
                        if (weeklyDays.length > customDayIndices.length) {
                            weeklyDays = weeklyDays.slice(0, customDayIndices.length);
                        }
                        weeklyDays.forEach((slot, i) => {
                            slot.dayIdx = customDayIndices[i];
                        });
                    } else {
                        if (weeklyDays.length > availableDays.length) {
                            weeklyDays = weeklyDays.slice(0, availableDays.length);
                        }
                        const wCount = weeklyDays.length;
                        const assignedDays = [];
                        if (wCount === 1) {
                            assignedDays.push(availableDays[0]);
                        } else if (wCount === 2) {
                            const firstDay = availableDays[0];
                            const firstIso = isoMap(firstDay);
                            const idealSecond = availableDays.find(d => isoMap(d) === firstIso + 2)
                                || availableDays.find(d => isoMap(d) > firstIso + 1)
                                || availableDays[availableDays.length - 1];
                            assignedDays.push(firstDay);
                            if (idealSecond !== undefined && idealSecond !== firstDay) {
                                assignedDays.push(idealSecond);
                            } else if (availableDays[1] !== undefined) {
                                assignedDays.push(availableDays[1]);
                            }
                        } else if (wCount === 3 && availableDays.length >= 5) {
                            assignedDays.push(availableDays[0], availableDays[2], availableDays[4]);
                        } else if (wCount === 3 && availableDays.length === 4) {
                            assignedDays.push(availableDays[0], availableDays[2], availableDays[3]);
                        } else {
                            const step = (availableDays.length - 1) / Math.max(1, wCount - 1);
                            for (let i = 0; i < wCount; i++) {
                                const idx = Math.min(Math.round(i * step), availableDays.length - 1);
                                if (!assignedDays.includes(availableDays[idx])) {
                                    assignedDays.push(availableDays[idx]);
                                } else {
                                    const fallbackDay = availableDays.find(d => !assignedDays.includes(d));
                                    if (fallbackDay !== undefined) assignedDays.push(fallbackDay);
                                }
                            }
                        }
                        weeklyDays.forEach((slot, i) => {
                            if (assignedDays[i] !== undefined) {
                                slot.dayIdx = assignedDays[i];
                            }
                        });
                    }
                }
            }

            // ADIM 2: İlk planlanan günün gerçek saatine (firstSlotRefDate) göre kasların o gün hala yorgun olup olmadığını hesapla!
            const firstSlotDayIdx = weeklyDays.length > 0 ? weeklyDays[0].dayIdx : 1;
            const firstSlotRefDate = getPlannedSlotReferenceDate(firstSlotDayIdx, isTargetNextWeek);
            const includeFirstPrecheck = (firstSlotRefDate.getTime() - Date.now()) <= 36 * 60 * 60 * 1000;
            const firstSlotCtx = (typeof getRecentAndScheduledMuscleContext === 'function')
                ? getRecentAndScheduledMuscleContext({ referenceTimeMs: firstSlotRefDate.getTime(), includePrecheck: includeFirstPrecheck })
                : baseHistoryCtx;
            const hoursSinceLastAtFirstSlot = (firstSlotCtx && firstSlotCtx.lastSessionHoursAgo !== null && firstSlotCtx.lastSessionHoursAgo !== undefined)
                ? Number(firstSlotCtx.lastSessionHoursAgo)
                : null;
            const isRecentLastSessionAtFirstSlot = (hoursSinceLastAtFirstSlot !== null && hoursSinceLastAtFirstSlot < 38);

            const legsWorkedRecently = hasThisWeekCompleted && isRecentLastSessionAtFirstSlot && lastLegSets >= 3 && !lastWasFullBody;
            const upperOnlyRecently = hasThisWeekCompleted && isRecentLastSessionAtFirstSlot && lastLegSets < 2 && lastUpperSets >= 4;

            const legsFatiguedNow = (includeFirstPrecheck && precheck.fatigue === 'legs')
                || (Array.isArray(firstSlotCtx.fatiguedMuscles48h) && firstSlotCtx.fatiguedMuscles48h.includes('Bacak') && !lastWasFullBody)
                || legsWorkedRecently;
            const upperFatiguedNow = (includeFirstPrecheck && precheck.fatigue === 'upper')
                || (Array.isArray(firstSlotCtx.fatiguedMuscles48h) && (firstSlotCtx.fatiguedMuscles48h.includes('Göğüs') && firstSlotCtx.fatiguedMuscles48h.includes('Sırt')) && !legsFatiguedNow && !lastWasFullBody)
                || upperOnlyRecently;
            const backFatiguedNow = (includeFirstPrecheck && precheck.fatigue === 'back');

            // ADIM 3: Kalan günlerin bölgesel dağılımını (split) ilk günün gerçek toparlanma durumuna ve haftalık hacme göre kur
            if (hasThisWeekCompleted && chosenTplKey !== 'flow_complex_3day') {
                if (weeklyDays.length === 2) {
                    if (legsFatiguedNow) {
                        weeklyDays[0].split = 'upper';
                        weeklyDays[0].customRestNote = 'Bacak Korumalı';
                        weeklyDays[1].split = 'full_body';
                    } else if (upperFatiguedNow) {
                        weeklyDays[0].split = 'lower';
                        weeklyDays[0].customRestNote = 'Üst Vücut Korumalı';
                        weeklyDays[1].split = 'full_body';
                    }
                } else if (weeklyDays.length === 1) {
                    const wkLegs = Number(weekMuscleMap['Bacak']) || 0;
                    const wkUpper = (Number(weekMuscleMap['Göğüs']) || 0) + (Number(weekMuscleMap['Sırt']) || 0) + (Number(weekMuscleMap['Omuz']) || 0);
                    let finalSplit = 'full_body';
                    if (legsFatiguedNow || (wkLegs >= 8 && wkUpper < 8)) {
                        finalSplit = 'upper';
                    } else if (upperFatiguedNow || (wkUpper >= 12 && wkLegs < 4)) {
                        finalSplit = 'lower';
                    }
                    weeklyDays[0].split = finalSplit;
                }
            }

            const splitTitleForLabel = {
                upper: 'Üst Vücut',
                lower: 'Alt Vücut',
                full_body: 'Tüm Vücut',
                upper_push: 'Üst İtiş',
                upper_pull: 'Üst Çekiş',
                flow_complex: 'Çelik Akışı'
            };

            // 1. KURAL: Yorgun bölgeyi SADECE İLK GÜN (idx === 0) için koru; 2. güne (48+ saat sonra) dinlenmiş olarak yerleştir
            if (weeklyDays.length >= 1) {
                if (legsFatiguedNow && (weeklyDays[0].split === 'lower' || (weeklyDays[0].split === 'full_body' && chosenTplKey !== 'fullbody_3day'))) {
                    weeklyDays[0].split = 'upper';
                    weeklyDays[0].customRestNote = 'Bacak Korumalı';
                    if (weeklyDays.length >= 2 && weeklyDays[1].split === 'upper') {
                        weeklyDays[1].split = hasThisWeekCompleted ? 'full_body' : 'lower';
                    }
                } else if (upperFatiguedNow && (weeklyDays[0].split === 'upper' || weeklyDays[0].split === 'upper_push' || weeklyDays[0].split === 'upper_pull' || (weeklyDays[0].split === 'full_body' && chosenTplKey !== 'fullbody_3day'))) {
                    weeklyDays[0].split = 'lower';
                    weeklyDays[0].customRestNote = 'Üst Vücut Korumalı';
                    if (weeklyDays.length >= 2 && weeklyDays[1].split === 'lower') {
                        weeklyDays[1].split = hasThisWeekCompleted ? 'full_body' : 'upper';
                    }
                } else if (backFatiguedNow && (weeklyDays[0].split === 'upper_pull' || weeklyDays[0].split === 'lower' || weeklyDays[0].split === 'full_body')) {
                    weeklyDays[0].split = 'upper_push';
                    weeklyDays[0].customRestNote = 'Sırt/Bel Korumalı';
                    if (weeklyDays.length >= 2 && weeklyDays[1].split === 'upper_push') {
                        weeklyDays[1].split = 'lower';
                    }
                }
            }

            // 2. KURAL: Ardışık günler (örn. Cmt-Paz veya Per-Cum) varsa aynı kasa yük bindirme; zıt kas gruplarına (Üst / Alt veya İtiş / Çekiş) ayır
            for (let i = 1; i < weeklyDays.length; i++) {
                const prevSlot = weeklyDays[i - 1];
                const curSlot = weeklyDays[i];
                const isConsecutive = (isoMap(curSlot.dayIdx) - isoMap(prevSlot.dayIdx)) === 1;
                curSlot.isConsecutive = isConsecutive;
                if (isConsecutive) {
                    if (prevSlot.split === 'full_body' && curSlot.split === 'full_body') {
                        prevSlot.split = 'upper';
                        curSlot.split = 'lower';
                        curSlot.customRestNote = 'Ardışık Gün Dengeli';
                    } else if (prevSlot.split === curSlot.split || curSlot.split === 'full_body') {
                        if (prevSlot.split === 'lower') {
                            curSlot.split = 'upper';
                        } else if (prevSlot.split === 'upper' || prevSlot.split === 'upper_push') {
                            curSlot.split = 'lower';
                        } else if (prevSlot.split === 'upper_pull') {
                            curSlot.split = 'lower';
                        }
                        curSlot.customRestNote = 'Ardışık Gün Dengeli';
                    }
                }
            }

            const hasAnyPullEquip = (typeof EXERCISES_DB !== 'undefined' && Array.isArray(EXERCISES_DB))
                ? EXERCISES_DB.some(e => e.category === 'pull' && !isExerciseExcludedByUser(e.id) && isExerciseEquipmentAvailable(e))
                : true;
            if (!hasAnyPullEquip) {
                weeklyDays.forEach(slot => {
                    if (slot.split === 'upper_pull') {
                        slot.split = 'full_body';
                    }
                });
            }

            weeklyDays.forEach((slot) => {
                const dName = DAY_NAMES_TR[slot.dayIdx] || 'Gün';
                const sTitle = splitTitleForLabel[slot.split] || 'Antrenman';
                slot.label = `${dName}: ${sTitle}`;
            });

            // Taslak takvim objesi (DOĞRUDAN TAKVİME YAZILMAZ — Kullanıcı onaylayana kadar önizlemede bekler!)
            const draftSchedule = {};
            for (let d = 0; d <= 6; d++) {
                draftSchedule[d] = {
                    id: 'rest',
                    title: 'Dinlenme & Aktif Toparlanma',
                    type: 'rest',
                    desc: 'Hafif yürüyüş, mobilite veya tam istirahat',
                    rest: true
                };
            }

            // KATMAN 5: HER PLANLI GÜNÜN KENDİ SAATİNE GÖRE DİNLENME HESABI (referenceTimeMs) + ÖNCEKİ TASLAK GÜNLERİN HAFIZASI (virtualLogs)
            const priorDraftVirtualLogs = [];
            const cumulativeUsedIds = new Set(baseHistoryCtx.usedExerciseIds ? Array.from(baseHistoryCtx.usedExerciseIds) : []);
            const cumulativeThisWeekIds = new Set(baseHistoryCtx.thisWeekExerciseIds ? Array.from(baseHistoryCtx.thisWeekExerciseIds) : []);
            const cumulativeUsedFinishers = new Set(baseHistoryCtx.usedFinishers ? Array.from(baseHistoryCtx.usedFinishers) : []);
            let prevGeneratedDayMuscles = [];
            let prevGeneratedDaySubKeys = new Set();
            let prevGeneratedDaySubKeys31 = new Set();
            let prevGeneratedDayFamilies = new Set();
            let prevGeneratedDayHadSpinalHinge = false;

            const generatedDaysList = [];
            weeklyDays.forEach((slot, idx) => {
                const slotRefDate = getPlannedSlotReferenceDate(slot.dayIdx, isTargetNextWeek);
                const includeSlotPrecheck = idx === 0 && ((slotRefDate.getTime() - Date.now()) <= 36 * 60 * 60 * 1000);
                const slotHistoryCtx = (typeof getRecentAndScheduledMuscleContext === 'function')
                    ? getRecentAndScheduledMuscleContext({
                        referenceTimeMs: slotRefDate.getTime(),
                        virtualLogs: priorDraftVirtualLogs,
                        includePrecheck: includeSlotPrecheck
                    })
                    : baseHistoryCtx;

                cumulativeUsedIds.forEach(id => slotHistoryCtx.usedExerciseIds.add(id));
                cumulativeThisWeekIds.forEach(id => slotHistoryCtx.thisWeekExerciseIds.add(id));
                cumulativeUsedFinishers.forEach(fid => slotHistoryCtx.usedFinishers.add(fid));

                const dayContext = Object.assign({}, slotHistoryCtx, {
                    hasTimeTravelContext: true,
                    dayOrderIndex: idx,
                    isConsecutiveWithPrevDay: Boolean(slot.isConsecutive),
                    prevGeneratedDayMuscles: [...prevGeneratedDayMuscles],
                    prevGeneratedDaySubKeys: new Set(prevGeneratedDaySubKeys),
                    prevGeneratedDaySubKeys31: new Set(prevGeneratedDaySubKeys31),
                    prevGeneratedDayFamilies: new Set(prevGeneratedDayFamilies),
                    prevGeneratedDayHadSpinalHinge: Boolean(prevGeneratedDayHadSpinalHinge)
                });

                selectSplit(slot.split);
                const dayDoctrine = (chosenTplKey === 'flow_complex_3day' || slot.split === 'flow_complex') ? 'func_pure' : currentSelectedDoctrine;
                handleGenerateWorkout(dayDoctrine, userWish, dayContext);
                if (currentGeneratedWorkout) {
                    const wClone = JSON.parse(JSON.stringify(currentGeneratedWorkout));
                    wClone.id = 'ai_wk_' + slot.dayIdx + '_' + (Date.now() + idx);
                    wClone.title = slot.label;
                    wClone.weeklyTemplate = chosenTplKey;
                    wClone.plannedDate = toLocalYmdString(slotRefDate);

                    const dayMuscles = new Set();
                    const daySubKeys = new Set();
                    const daySubKeys31 = new Set();
                    const dayFamilies = new Set();
                    let dayHasSpinal = false;

                    (wClone.exercises || []).forEach(ex => {
                        if (ex && ex.id) {
                            cumulativeUsedIds.add(ex.id);
                            cumulativeThisWeekIds.add(ex.id);
                        }
                        const anat = typeof getExerciseAnatomy === 'function' ? getExerciseAnatomy(ex) : null;
                        const pName = anat && anat.primary ? anat.primary.split('(')[0].trim() : (ex.muscle || '');
                        if (pName) dayMuscles.add(pName);
                        const fam = typeof getExerciseMovementFamily === 'function' ? getExerciseMovementFamily(ex) : '';
                        if (fam) dayFamilies.add(fam);
                        if (anat && Array.isArray(anat.primarySubKeys) && anat.primarySubKeys.length > 0) {
                            anat.primarySubKeys.forEach(pk => daySubKeys31.add(pk));
                        } else if (typeof getExercisePrimaryMuscleKeys === 'function') {
                            getExercisePrimaryMuscleKeys(ex).forEach(pk => daySubKeys31.add(pk));
                        }
                        if (typeof getExercisePrimaryMuscleKeys === 'function') {
                            getExercisePrimaryMuscleKeys(ex).forEach(sk => daySubKeys.add(sk));
                        }
                        if (typeof isSpinalAxialLoadedExercise === 'function' && isSpinalAxialLoadedExercise(ex)) {
                            dayHasSpinal = true;
                        }
                    });
                    if (wClone.finisher && wClone.finisher.exId) {
                        cumulativeUsedFinishers.add(wClone.finisher.exId);
                    }

                    prevGeneratedDayMuscles = Array.from(dayMuscles);
                    prevGeneratedDaySubKeys = daySubKeys;
                    prevGeneratedDaySubKeys31 = daySubKeys31;
                    prevGeneratedDayFamilies = dayFamilies;
                    prevGeneratedDayHadSpinalHinge = dayHasSpinal;

                    // Bu günün planlanan antrenmanını sanal geçmişe (virtualLogs) ekle ki Cuma günü Çarşamba'da yapılan tüm setleri ve yorgunluğu bilsin!
                    const defaultSets = Number(wClone.scheme && wClone.scheme.sets) || 3;
                    priorDraftVirtualLogs.push({
                        id: wClone.id,
                        date: toLocalYmdString(slotRefDate),
                        timestamp: slotRefDate.getTime(),
                        title: wClone.title,
                        program: wClone.title,
                        isVirtualPlanned: true,
                        rpe: 8,
                        exercises: (wClone.exercises || []).map(ex => ({
                            id: ex.id,
                            name: ex.name,
                            muscle: ex.muscle,
                            category: ex.category,
                            completedSetsCount: Number(ex.sets) || defaultSets
                        }))
                    });

                    draftSchedule[slot.dayIdx] = {
                        id: wClone.id,
                        title: wClone.title,
                        type: 'custom_generated',
                        desc: `${wClone.exercises.length} Hareket • ${wClone.duration} Dk${userWish ? ' • Özel Odak' : ''}`,
                        rest: false,
                        customWorkout: wClone
                    };
                    generatedDaysList.push({
                        dayIdx: slot.dayIdx,
                        dayName: DAY_NAMES_TR[slot.dayIdx] || '',
                        label: slot.label,
                        workout: wClone
                    });
                }
            });

            // Kullanıcının önceki split seçimini koru
            selectedSplits = prevSplitsSnapshot;
            selectedSplit = prevSplitsSnapshot[0] || 'full_body';
            if (typeof renderSplitCards === 'function') renderSplitCards();
            if (typeof updateSelectedSplitLabel === 'function') updateSelectedSplitLabel();

            window.pendingAiWeeklyPlan = {
                templateKey: chosenTplKey,
                templateName: tpl.name,
                userWish,
                aiAnalysis: window.lastGeminiWishAnalysis || null,
                targetWeek: wkStatus.recommendedTargetWeek,
                wkStatus,
                days: generatedDaysList,
                draftSchedule
            };

            window.activeWeeklyPreviewDayIdx = 0;
            closeAiHybridArchitectModal();
            switchTab('generatorTab');
            renderPendingWeeklyPlanPreview();

            const outEl = document.getElementById('generatedWorkoutOutput');
            if (outEl) {
                setTimeout(() => {
                    outEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }, 100);
            }
            if (typeof showToast === 'function') {
                showToast(`AI Haftalık Program taslağı hazırlandı! Gün sekmelerinden inceleyip onaylayabilirsiniz.`);
            }
            } finally {
                if (typeof endExcludedExercisesCacheScope === 'function') endExcludedExercisesCacheScope();
            }
        }
        window.applyAiWeeklySchedule = applyAiWeeklySchedule;

        window.activeWeeklyPreviewDayIdx = 0;
        window.expandedWeeklyExIndex = null;

        function selectWeeklyPreviewDay(dayIdx) {
            window.activeWeeklyPreviewDayIdx = Number(dayIdx) || 0;
            window.expandedWeeklyExIndex = null;
            renderPendingWeeklyPlanPreview();
        }
        window.selectWeeklyPreviewDay = selectWeeklyPreviewDay;

        function centerOpenedExerciseAnimation(container, exIdx) {
            if (!container || exIdx === null || exIdx === undefined) return;
            const listView = container.querySelector('.wk-list-view');
            const rows = listView ? listView.querySelectorAll('.wk-ex-item-wrap') : null;
            const row = rows && rows[exIdx] ? rows[exIdx] : null;
            const stage = row ? row.querySelector('.pos-animation-stage') : null;
            if (!listView || !stage) return;
            const listRect = listView.getBoundingClientRect();
            const stageRect = stage.getBoundingClientRect();
            const targetTop = stageRect.top - listRect.top - ((listRect.height - stageRect.height) / 2);
            listView.scrollTop += targetTop;
        }

        function toggleWeeklyPreviewExDetail(exIdx) {
            const idx = Number(exIdx);
            const container = document.getElementById('generatedWorkoutOutput');
            const oldListView = container ? container.querySelector('.wk-list-view') : null;
            const oldRows = oldListView ? oldListView.querySelectorAll('.wk-ex-item-wrap') : null;
            const anchorOffsetTop = (oldRows && oldRows[idx]) ? oldRows[idx].getBoundingClientRect().top : null;
            const savedScrollTop = oldListView ? oldListView.scrollTop : null;
            const wasExpanded = window.expandedWeeklyExIndex === idx;
            if (wasExpanded) {
                window.expandedWeeklyExIndex = null;
            } else {
                window.expandedWeeklyExIndex = idx;
            }
            renderPendingWeeklyPlanPreview({ preserveScroll: true });
            const newListView = container ? container.querySelector('.wk-list-view') : null;
            if (newListView && savedScrollTop !== null) {
                newListView.scrollTop = savedScrollTop;
            }
            if (anchorOffsetTop !== null && newListView) {
                const newRows = newListView.querySelectorAll('.wk-ex-item-wrap');
                if (newRows[idx]) {
                    const delta = newRows[idx].getBoundingClientRect().top - anchorOffsetTop;
                    if (Math.abs(delta) > 1) {
                        newListView.scrollTop += delta;
                    }
                }
            }
            if (!wasExpanded) centerOpenedExerciseAnimation(container, idx);
        }
        window.toggleWeeklyPreviewExDetail = toggleWeeklyPreviewExDetail;

        function resolveGenDisplayTarget(ex, scheme) {
            if (typeof resolveExerciseDisplayTarget === 'function') {
                return resolveExerciseDisplayTarget(ex, scheme);
            }
            const fbSets = (scheme && scheme.sets) || 3;
            const fbReps = (scheme && scheme.reps) || '8-12';
            const fbRest = (scheme && scheme.rest) || 60;
            const normT = normalizeExerciseTargetByMetricMode(ex, fbSets, fbReps);
            const rs = String(normT.reps || fbReps);
            return {
                sets: normT.sets || ex.targetSets || fbSets,
                reps: rs,
                repsLabel: `${rs}${/sn|dk|metre|tur|ad[ıi]m|tekrar/i.test(rs) ? '' : ' Tekrar'}`,
                rest: (ex && ex.customRest !== undefined && ex.customRest !== null) ? ex.customRest : fbRest
            };
        }

        function buildTimelineStationsHtml(structuredList, baseScheme, weights, mode) {
            const list = Array.isArray(structuredList) ? structuredList : [];
            const toggleFn = mode === 'weekly_preview' ? 'toggleWeeklyPreviewExDetail' : 'toggleGeneratedExDetail';
            const expandedIdx = mode === 'weekly_preview' ? window.expandedWeeklyExIndex : window.expandedGeneratedExIndex;

            const renderCleanExItem = (ex, idx) => {
                const label = ex.blockLabel || String(idx + 1);
                const disp = resolveGenDisplayTarget(ex, baseScheme);
                const exScheme = Object.assign({}, baseScheme || { sets: 3, reps: '8-12', rest: 60 }, {
                    rest: disp.rest,
                    sets: disp.sets,
                    reps: disp.reps
                });
                const targetW = typeof getExerciseRememberedWeight === 'function' ? getExerciseRememberedWeight(ex) : '';
                const isExpanded = expandedIdx === idx;
                const detailCardHtml = isExpanded
                    ? `<div class="wk-ex-detail-drawer" onclick="event.stopPropagation();">${renderSingleExerciseCard(ex, String(label), exScheme, weights, mode)}</div>`
                    : '';

                return `
                    <div class="wk-ex-item-wrap ${isExpanded ? 'is-expanded' : ''}">
                        <div class="wk-ex-row-clean" onclick="${toggleFn}(${idx})" title="Detaylı hareket kartını ${isExpanded ? 'kapatmak' : 'açmak'} için dokunun">
                            <div style="display:flex; align-items:center; justify-content:space-between; gap:8px;">
                                <span class="wk-ex-row-title">${escapeHTML(ex.name)}</span>
                                <span class="wk-ex-expand-hint ${isExpanded ? 'is-open' : ''}" aria-hidden="true"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"></polyline></svg></span>
                            </div>
                            <div class="wk-ex-row-submeta">
                                <span>${exScheme.sets} Set × ${escapeHTML(disp.repsLabel)}</span>
                                ${targetW ? `<span style="color:#CBD5E1; font-weight:600;"> • Son: ${targetW} kg</span>` : ''}
                            </div>
                        </div>
                        ${detailCardHtml}
                    </div>
                `;
            };

            let stationsHtml = '';
            let i = 0;
            let stationNum = 1;
            while (i < list.length) {
                const ex = list[i];
                const pair = getSupersetPairInfo(list, i);
                const isSupersetStart = Boolean(pair && pair.firstIdx === i && list[i + 1]);
                const stationNumStr = String(stationNum).padStart(2, '0');
                stationNum++;

                if (isSupersetStart) {
                    const secondEx = list[i + 1];
                    const roundRest = pair.roundRest || secondEx.customRest || (baseScheme ? baseScheme.rest : 60);
                    stationsHtml += `
                        <div class="timeline-station-item">
                            <div style="display:flex; flex-direction:column; align-items:center;">
                                <div class="timeline-station-num">${stationNumStr}</div>
                                <div class="timeline-station-line"></div>
                            </div>
                            <div class="timeline-station-card is-superset">
                                ${renderCleanExItem(ex, i)}
                                <div class="timeline-transition-divider">
                                    <div class="timeline-transition-line"></div>
                                    <span class="timeline-transition-label">Süperset • Ara yok</span>
                                    <div class="timeline-transition-line"></div>
                                </div>
                                ${renderCleanExItem(secondEx, i + 1)}
                                <div class="timeline-rest-row">
                                    <span class="timeline-rest-text">${roundRest} sn dinlenme</span>
                                </div>
                            </div>
                        </div>
                    `;
                    i += 2;
                } else {
                    const exRest = ex.customRest || (baseScheme ? baseScheme.rest : 60);
                    stationsHtml += `
                        <div class="timeline-station-item">
                            <div style="display:flex; flex-direction:column; align-items:center;">
                                <div class="timeline-station-num">${stationNumStr}</div>
                                <div class="timeline-station-line"></div>
                            </div>
                            <div class="timeline-station-card">
                                ${renderCleanExItem(ex, i)}
                                <div class="timeline-rest-row">
                                    <span class="timeline-rest-text">${exRest} sn dinlenme</span>
                                </div>
                            </div>
                        </div>
                    `;
                    i += 1;
                }
            }

            return `<div class="timeline-container">${stationsHtml}</div>`;
        }
        window.buildTimelineStationsHtml = buildTimelineStationsHtml;

        // ==================== WORKOUT CARDS CAROUSEL ENGINE (HORIZONTAL SWIPEABLE CARDS) ====================
        window.activeWorkoutCarouselIndex = 0;
        window.generatedWorkoutViewMode = 'list';

        function toggleGeneratedWorkoutViewMode() {
            window.generatedWorkoutViewMode = window.generatedWorkoutViewMode === 'list' ? 'cards' : 'list';
            renderGeneratedWorkout({ preserveScroll: true, preserveCardIndex: true });
        }
        window.toggleGeneratedWorkoutViewMode = toggleGeneratedWorkoutViewMode;

        function stepWorkoutCarousel(delta) {
            const track = document.getElementById('wkCarouselTrack');
            if (!track) return;
            const total = track.children.length;
            let newIdx = (window.activeWorkoutCarouselIndex || 0) + delta;
            if (newIdx < 0) newIdx = 0;
            if (newIdx >= total) newIdx = total - 1;
            goToWorkoutCarouselCard(newIdx);
        }
        window.stepWorkoutCarousel = stepWorkoutCarousel;

        function goToWorkoutCarouselCard(idx, options = {}) {
            const track = document.getElementById('wkCarouselTrack');
            if (!track) return;
            const total = track.children.length;
            const safeIdx = Math.min(Math.max(0, Number(idx) || 0), Math.max(0, total - 1));
            window.activeWorkoutCarouselIndex = safeIdx;

            const targetLeft = safeIdx * track.clientWidth;
            track.scrollTo({
                left: targetLeft,
                behavior: options.instant ? 'instant' : 'smooth'
            });
            updateWorkoutCarouselIndicators(safeIdx, total);
        }
        window.goToWorkoutCarouselCard = goToWorkoutCarouselCard;

        let _carouselScrollRaf = null;
        function handleWorkoutCarouselScroll() {
            if (_carouselScrollRaf) cancelAnimationFrame(_carouselScrollRaf);
            _carouselScrollRaf = requestAnimationFrame(() => {
                const track = document.getElementById('wkCarouselTrack');
                if (!track || track.clientWidth === 0) return;
                const total = track.children.length;
                const idx = Math.min(Math.max(0, Math.round(track.scrollLeft / track.clientWidth)), Math.max(0, total - 1));
                if (idx !== window.activeWorkoutCarouselIndex) {
                    window.activeWorkoutCarouselIndex = idx;
                    updateWorkoutCarouselIndicators(idx, total);
                }
            });
        }
        window.handleWorkoutCarouselScroll = handleWorkoutCarouselScroll;

        function updateWorkoutCarouselIndicators(activeIdx, total) {
            const counterEl = document.getElementById('wkCarouselCounter');
            if (counterEl) {
                counterEl.textContent = (activeIdx < total - 1 || total <= 1)
                    ? `Hareket ${activeIdx + 1} / ${total}`
                    : `Bitiş • ${total} / ${total}`;
            }

            const barsWrap = document.getElementById('wkStoryBarsWrap');
            if (barsWrap) {
                const bars = barsWrap.querySelectorAll('.wk-story-bar');
                bars.forEach((b, i) => {
                    b.classList.remove('is-active', 'is-passed');
                    if (i < activeIdx) b.classList.add('is-passed');
                    else if (i === activeIdx) b.classList.add('is-active');
                });
            }

            const prevBtn = document.getElementById('wkDockPrevBtn');
            if (prevBtn) {
                if (activeIdx <= 0) prevBtn.classList.add('is-disabled');
                else prevBtn.classList.remove('is-disabled');
            }

            const nextBtn = document.getElementById('wkDockNextBtn');
            if (nextBtn) {
                if (activeIdx >= total - 1) nextBtn.classList.add('is-disabled');
                else nextBtn.classList.remove('is-disabled');
            }
        }
        window.updateWorkoutCarouselIndicators = updateWorkoutCarouselIndicators;

        function buildWorkoutCardsCarouselHtml(w, mode = 'generated') {
            if (!w) return '';
            const list = Array.isArray(w.exercises) ? w.exercises : [];
            const user = getActiveUser();
            const weights = user ? (user.weights || {}) : {};
            const hasFinisher = !!(w.finisher && w.finisher.name);
            const totalCards = list.length + (hasFinisher ? 1 : 0);
            const currentIdx = Math.min(Math.max(0, window.activeWorkoutCarouselIndex || 0), Math.max(0, totalCards - 1));
            window.activeWorkoutCarouselIndex = currentIdx;

            const cleanWorkoutTitle = String(w.title || 'Antrenman')
                .replace(/^(?:\p{Extended_Pictographic}[\uFE0F\u200D]*\s*)?(?:BB-Dominant Hibrit|Saf Bodybuilding|Dengeli Hibrit Atlet|Fonksiyonel-Dominant|Saf Fonksiyonel & Kondisyon|Saf Kas|Kas Odaklı|Dengeli|Kondisyon Odaklı|Saf Kondisyon)\s*•\s*/iu, '')
                .replace(/\s*\((?:Full Body|Push|Pull|İzole|Biceps & Triceps|%\d+[^)]*|AI Hibrit|Bacak Korumalı|Üst Vücut Korumalı|Sırt\/Bel Korumalı|Ardışık Gün Dengeli)\)/gi, '')
                .trim() || 'Tüm Vücut Antrenmanı';

            // Story progress bars
            const storyBarsHtml = Array.from({ length: totalCards }).map((_, i) => {
                let cls = 'wk-story-bar';
                if (i < currentIdx) cls += ' is-passed';
                else if (i === currentIdx) cls += ' is-active';
                return `<div class="${cls}" data-story-idx="${i}" onclick="goToWorkoutCarouselCard(${i})" title="${i + 1}. Kart"></div>`;
            }).join('');

            // Cards for each exercise
            const cardsHtml = list.map((ex, idx) => {
                const label = ex.blockLabel || String(idx + 1);
                const disp = resolveGenDisplayTarget(ex, w.scheme);
                const exScheme = Object.assign({}, w.scheme || { sets: 3, reps: '8-12', rest: 60 }, {
                    rest: disp.rest,
                    sets: disp.sets,
                    reps: disp.reps
                });
                const targetW = typeof getExerciseRememberedWeight === 'function' ? getExerciseRememberedWeight(ex) : '';

                // Get visual media
                let mediaHtml = '';
                const daylightMedia = (typeof getDaylightExerciseMedia === 'function')
                    ? getDaylightExerciseMedia(ex)
                    : null;
                const visualMedia = (daylightMedia && (daylightMedia.clip || daylightMedia.still))
                    ? daylightMedia
                    : ((typeof getExerciseVisualMedia === 'function') ? getExerciseVisualMedia(ex.id, ex.category) : null);

                if (visualMedia && visualMedia.clip) {
                    mediaHtml = `<video src="${escapeHTML(visualMedia.clip)}" poster="${escapeHTML(visualMedia.still || '')}" autoplay loop muted playsinline class="wk-card-media-el"></video>`;
                } else if (visualMedia && visualMedia.still) {
                    mediaHtml = `<img src="${escapeHTML(visualMedia.still)}" alt="${escapeHTML(ex.name)}" class="wk-card-media-el" loading="lazy">`;
                } else if (ex.diagram) {
                    mediaHtml = `<img src="${escapeHTML(ex.diagram)}" alt="${escapeHTML(ex.name)}" class="wk-card-media-el" loading="lazy">`;
                }

                const blockBadgeText = ex.blockLabel
                    ? `${escapeHTML(ex.blockLabel)} • ${ex.blockType === 'superset' ? 'SÜPERSET' : (ex.blockType === 'paced' ? 'SÜRELİ TUR' : (ex.blockType === 'complex' ? 'AKIŞ' : 'DÜZ SET'))}`
                    : `${idx + 1}. İSTASYON`;
                const muscleText = ex.primarySubMuscles || ex.muscle || 'Hedef Kas';

                return `
                    <div class="wk-carousel-card" id="wkCard_${idx}" data-card-index="${idx}">
                        <div>
                            <div class="wk-card-meta-row">
                                <span class="wk-card-block-badge">${blockBadgeText}</span>
                                <span class="wk-card-muscle-badge">${escapeHTML(muscleText)}</span>
                            </div>

                            <div class="wk-card-title-row">
                                <h3 class="wk-card-exercise-name">${escapeHTML(ex.name)}</h3>
                            </div>

                            <div class="wk-card-submeta">
                                ${exScheme.sets} Set × ${escapeHTML(disp.repsLabel)} • ${exScheme.rest} sn dinlenme${targetW ? ` • Son: ${targetW} kg` : ''}
                            </div>

                            ${mediaHtml ? `<div class="wk-card-media-box">${mediaHtml}</div>` : ''}
                        </div>

                        <div class="wk-card-actions-row">
                            <button type="button" class="wk-card-btn-action" onclick="openAlternativeModal(decodeURIComponent('${encodeURIComponent(ex.id)}'), '${mode}')">
                                Değiştir
                            </button>
                            <button type="button" class="wk-card-btn-action" onclick="openExerciseDetailModal(decodeURIComponent('${encodeURIComponent(ex.id)}'))">
                                Form
                            </button>
                            <button type="button" class="wk-card-btn-action text-danger" onclick="removeExerciseFromWorkout(decodeURIComponent('${encodeURIComponent(ex.id)}'), '${mode}')">
                                Kaldır
                            </button>
                        </div>
                    </div>
                `;
            }).join('');

            // Finisher Card (Final Card)
            let finisherCardHtml = '';
            if (hasFinisher) {
                const fIdx = list.length;
                const fName = (w.finisher && w.finisher.name) ? w.finisher.name : 'Balistik Bitiş';
                const fDesc = (w.finisher && w.finisher.desc) ? w.finisher.desc : '';
                const fNameLower = fName.toLowerCase();
                const resolvedId = (w.finisher && w.finisher.exId && EXERCISES_DB.some(e => e.id === w.finisher.exId))
                    ? w.finisher.exId
                    : (fNameLower.includes('tabata') || fNameLower.includes('swing')
                        ? 'db_swing'
                        : (fNameLower.includes('plank') || fNameLower.includes('hollow') || fNameLower.includes('core')
                            ? 'bw_plank'
                            : (fNameLower.includes('burpee') || fNameLower.includes('süreli') || /\btur\b/.test(fNameLower)
                                ? 'bw_burpee'
                                : (fNameLower.includes('farmer') || fNameLower.includes('yürüyüş') || fNameLower.includes('taşıma') || fNameLower.includes('carry')
                                    ? 'db_farmers_walk'
                                    : null))));

                finisherCardHtml = `
                    <div class="wk-carousel-card wk-finisher-card" id="wkCard_${fIdx}" data-card-index="${fIdx}">
                        <div>
                            <div class="wk-card-meta-row">
                                <span class="wk-card-block-badge wk-finisher-badge">BİTİŞ BLOĞU</span>
                                <span class="wk-card-muscle-badge">Tüm Vücut / Core</span>
                            </div>

                            <div class="wk-card-title-row">
                                <h3 class="wk-card-exercise-name">${escapeHTML(fName)}</h3>
                                ${resolvedId ? `<button type="button" class="wk-card-btn-action" style="padding:4px 10px; font-size:11px; flex:0 0 auto;" onclick="openExerciseDetailModal(decodeURIComponent('${encodeURIComponent(resolvedId)}'))">Form</button>` : ''}
                            </div>

                            <div class="wk-card-submeta">
                                ~${w.duration || 45} Dk • ${list.length} İstasyon • ${w.style === 'superset' ? 'Süperset' : (w.style === 'complex' ? 'Kompleks' : 'Düz Set')}
                            </div>

                            <div class="wk-finisher-desc-box">
                                ${escapeHTML(fDesc)}
                            </div>

                            <div class="wk-finisher-calendar-grid">
                                <button type="button" class="wk-card-btn-action" onclick="assignGeneratedToToday()">
                                    Bugüne Ata
                                </button>
                                <button type="button" class="wk-card-btn-action" onclick="scheduleTomorrowFromGenerated()">
                                    Yarına Ata
                                </button>
                                <button type="button" class="wk-card-btn-action" onclick="promptAssignGeneratedToAnyDay()">
                                    Gün Seç
                                </button>
                            </div>
                        </div>

                        <div style="text-align:center; padding-top:8px; border-top:1px solid rgba(255,255,255,0.06);">
                            <button type="button" class="btn btn-outline" style="border:1px solid rgba(167, 139, 250, 0.3); color:#CBD5E1; background:#121024; font-size:12px; padding:8px 14px; border-radius:10px; font-weight:700;" onclick="openAddExerciseModal('${mode}')">
                                Listeye Hareket Ekle
                            </button>
                        </div>
                    </div>
                `;
            }

            const counterLabel = currentIdx < list.length
                ? `Hareket ${currentIdx + 1} / ${totalCards}`
                : `Bitiş • ${totalCards} / ${totalCards}`;

            const backToWeeklyBtn = window.pendingAiWeeklyPlan ? `
                <button type="button" class="btn-action-secondary" style="padding:4px 9px; font-size:11px; border-color:rgba(167,139,250,0.28); color:#CBD5E1; background:transparent; font-weight:700;" onclick="renderPendingWeeklyPlanPreview()">
                    Haftalık Plan
                </button>
            ` : '';

            const hasRunningSession = Boolean(typeof activeWorkoutSession !== 'undefined' && activeWorkoutSession && Array.isArray(activeWorkoutSession.exercises) && activeWorkoutSession.exercises.length > 0);
            const runningIds = hasRunningSession ? activeWorkoutSession.exercises.map(e => e && e.id).join(',') : '';
            const currentIds = list.map(e => e && e.id).join(',');
            const isSameRunning = hasRunningSession && runningIds.length > 0 && runningIds === currentIds;
            const startLabel = isSameRunning ? 'Seansa Devam Et' : 'Seansı Başlat';
            const startAction = isSameRunning ? 'resumeActiveWorkoutSession()' : 'startActiveWorkoutFromGenerated()';

            const listModeActive = mode === 'generated' && window.generatedWorkoutViewMode === 'list';
            const viewToggleLabel = listModeActive ? 'Kart' : 'Liste';
            const viewToggleTitle = listModeActive ? 'Kart görünümüne geç' : 'Liste görünümüne geç';
            const viewToggleBtn = mode === 'generated' ? `
                <button type="button" class="wk-view-toggle-btn" onclick="toggleGeneratedWorkoutViewMode()" title="${viewToggleTitle}" aria-label="${viewToggleTitle}">
                    ${viewToggleLabel}
                </button>
            ` : '';
            const bodyHtml = listModeActive
                ? `<div class="wk-list-view" id="wkListView">${buildTimelineStationsHtml(list, w.scheme, weights, 'generated')}</div>`
                : `<div class="wk-carousel-track" id="wkCarouselTrack" onscroll="handleWorkoutCarouselScroll()">
                        ${cardsHtml}
                        ${finisherCardHtml}
                    </div>`;
            const dockHtml = listModeActive
                ? `<div class="wk-carousel-dock wk-dock-dual">
                        <button type="button" class="wk-dock-assign-btn" onclick="saveGeneratedToLibrary()">
                            Programlarıma Kaydet
                        </button>
                        <button type="button" class="wk-dock-assign-btn" onclick="promptAssignGeneratedToAnyDay()">
                            Takvime Ata
                        </button>
                        <button type="button" class="wk-dock-start-btn" onclick="${startAction}">
                            <span>${startLabel}</span>
                        </button>
                    </div>`
                : `<div class="wk-carousel-dock wk-dock-cards-stack">
                        <div class="wk-dock-cards-actions">
                            <button type="button" class="wk-dock-assign-btn" onclick="saveGeneratedToLibrary()">
                                Programlarıma Kaydet
                            </button>
                            <button type="button" class="wk-dock-assign-btn" onclick="promptAssignGeneratedToAnyDay()">
                                Takvime Ata
                            </button>
                        </div>
                        <div class="wk-dock-cards-row">
                            <button type="button" class="wk-dock-nav-btn ${currentIdx === 0 ? 'is-disabled' : ''}" id="wkDockPrevBtn" onclick="stepWorkoutCarousel(-1)" aria-label="Önceki Hareket">
                                ‹
                            </button>
                            <button type="button" class="wk-dock-start-btn" onclick="${startAction}">
                                <span>${startLabel}</span>
                            </button>
                            <button type="button" class="wk-dock-nav-btn ${currentIdx >= totalCards - 1 ? 'is-disabled' : ''}" id="wkDockNextBtn" onclick="stepWorkoutCarousel(1)" aria-label="Sonraki Hareket">
                                ›
                            </button>
                        </div>
                    </div>`;

            const headerInfoIconSvg = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>`;
            const isGenFullscreen = (mode !== 'active') && (window.generatedWorkoutFullscreen !== false);
            const fullscreenRestoreSvg = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 14h6v6"/><path d="M20 10h-6V4"/><path d="M14 10l7-7"/><path d="M3 21l7-7"/></svg>`;
            const fullscreenExpandSvg = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 3h6v6"/><path d="M9 21H3v-6"/><path d="M21 3l-7 7"/><path d="M3 21l7-7"/></svg>`;
            const fullscreenToggleBtn = (mode === 'active')
                ? ''
                : `<button type="button" class="wk-carousel-close-btn" id="wkFullscreenToggleBtn" onclick="toggleGeneratedWorkoutFullscreen()" title="${isGenFullscreen ? 'Mevcut Boyuta Dön' : 'Tam Ekran Yap'}" aria-label="${isGenFullscreen ? 'Mevcut Boyuta Dön' : 'Tam Ekran Yap'}">${isGenFullscreen ? fullscreenRestoreSvg : fullscreenExpandSvg}</button>`;

            return `
                <div class="wk-carousel-wrap ${listModeActive ? 'is-list-mode' : ''}" id="wkCarouselWrap">
                    <!-- TOP STORY BAR & CONTROLS -->
                    <div class="wk-carousel-topbar">
                        ${listModeActive ? '' : `<div class="wk-story-bars-wrap" id="wkStoryBarsWrap">${storyBarsHtml}</div>`}
                        <div class="wk-carousel-header-row">
                            <button type="button" class="wk-carousel-close-btn" onclick="dismissGeneratedWorkoutView()" title="Ayarlara dön" aria-label="Önceki ekrana dön" style="margin-right:4px;">
                                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="15 18 9 12 15 6"/></svg>
                            </button>
                            ${listModeActive ? '' : `<span class="wk-carousel-counter-badge" id="wkCarouselCounter">${counterLabel}</span>`}
                            <span class="wk-carousel-title-strip" style="${listModeActive ? 'text-align:left;' : ''}" title="${escapeHTML(cleanWorkoutTitle)}">${escapeHTML(cleanWorkoutTitle)}</span>
                            <div class="wk-carousel-top-actions">
                                ${backToWeeklyBtn}
                                ${viewToggleBtn}
                                <button type="button" class="wk-header-info-btn" onclick="openWorkoutInfoModal('coach')" title="Koç Özeti ve Isınma" aria-label="Koç Özeti ve Isınma">${headerInfoIconSvg}</button>
                                ${fullscreenToggleBtn}
                                <button type="button" class="wk-carousel-close-btn" onclick="dismissGeneratedWorkoutView()" title="Kapat" aria-label="Kapat">✕</button>
                            </div>
                        </div>
                    </div>

                    ${bodyHtml}
                    ${dockHtml}

                    ${buildWorkoutInfoModalsHtml(w, mode)}
                </div>
            `;
        }
        window.buildWorkoutCardsCarouselHtml = buildWorkoutCardsCarouselHtml;

        function syncGeneratedWorkoutFullscreenClass() {
            const genTab = document.getElementById('generatorTab');
            const isGenActive = Boolean(genTab && genTab.classList.contains('active'));
            const hasOutExercises = Boolean(
                typeof currentGeneratedWorkout !== 'undefined' &&
                currentGeneratedWorkout &&
                Array.isArray(currentGeneratedWorkout.exercises) &&
                currentGeneratedWorkout.exercises.length > 0 &&
                document.getElementById('wkCarouselWrap')
            );
            const shouldFs = isGenActive && hasOutExercises && (window.generatedWorkoutFullscreen !== false) && !window.pendingAiWeeklyPlan;
            document.body.classList.toggle('gen-workout-fullscreen', shouldFs);
            const btn = document.getElementById('wkFullscreenToggleBtn');
            if (btn) {
                btn.title = shouldFs ? 'Mevcut Boyuta Dön' : 'Tam Ekran Yap';
                btn.setAttribute('aria-label', btn.title);
                btn.innerHTML = shouldFs
                    ? '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 14h6v6"/><path d="M20 10h-6V4"/><path d="M14 10l7-7"/><path d="M3 21l7-7"/></svg>'
                    : '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 3h6v6"/><path d="M9 21H3v-6"/><path d="M21 3l-7 7"/><path d="M3 21l7-7"/></svg>';
            }
        }
        window.syncGeneratedWorkoutFullscreenClass = syncGeneratedWorkoutFullscreenClass;

        function toggleGeneratedWorkoutFullscreen() {
            window.generatedWorkoutFullscreen = (window.generatedWorkoutFullscreen === false);
            syncGeneratedWorkoutFullscreenClass();
        }
        window.toggleGeneratedWorkoutFullscreen = toggleGeneratedWorkoutFullscreen;

        function dismissGeneratedWorkoutView() {
            if (window.pendingAiWeeklyPlan && window._editingPendingWeeklyDayIdx !== null && window._editingPendingWeeklyDayIdx !== undefined) {
                renderPendingWeeklyPlanPreview();
                return;
            }
            window.generatedWorkoutFullscreen = undefined;
            window.expandedGeneratedExIndex = null;
            window.activeWorkoutCarouselIndex = 0;
            window.generatedWorkoutNeedsPreview = false;
            const container = document.getElementById('generatedWorkoutOutput');
            if (container) container.innerHTML = '';
            syncGeneratedWorkoutFullscreenClass();
            const heroBanner = document.getElementById('aiHybridHeroBanner');
            if (heroBanner) {
                heroBanner.style.display = '';
                try {
                    heroBanner.scrollIntoView({ behavior: 'smooth', block: 'start' });
                } catch(e) {}
            }
            if (typeof syncAiCoachContextUI === 'function') syncAiCoachContextUI();
            if (typeof renderAiCoachThread === 'function') renderAiCoachThread();
        }
        window.dismissGeneratedWorkoutView = dismissGeneratedWorkoutView;

        function openWorkoutInfoModal(type) {
            const id = type === 'warmup' ? 'wkWarmupModalOverlay' : 'wkCoachSummaryModalOverlay';
            const el = document.getElementById(id);
            if (el) {
                el.style.display = 'flex';
                const box = el.querySelector('.wk-info-modal-box');
                if (box) box.scrollTop = 0;
            }
        }
        window.openWorkoutInfoModal = openWorkoutInfoModal;

        function closeWorkoutInfoModal(type) {
            const id = type === 'warmup' ? 'wkWarmupModalOverlay' : 'wkCoachSummaryModalOverlay';
            const el = document.getElementById(id);
            if (el) el.style.display = 'none';
        }
        window.closeWorkoutInfoModal = closeWorkoutInfoModal;

        function buildWorkoutInfoModalsHtml(workout, scope) {
            const auditContainerId = scope === 'weekly_preview' ? 'aiAcademicWeeklyAuditContainer' : 'aiAcademicAuditContainer';
            const warmupsList = (workout && Array.isArray(workout.warmups)) ? workout.warmups : [];
            const warmupsBodyHtml = warmupsList.length > 0
                ? warmupsList.map((wm, wmIdx) => `
                    <div style="padding:10px 0; ${wmIdx > 0 ? 'border-top:1px solid rgba(255,255,255,0.06);' : ''}">
                        <div style="display:flex; align-items:center; justify-content:space-between; gap:8px; margin-bottom:3px;">
                            <strong style="color:#F8FAFC; font-size:13px;">${escapeHTML(wm.name)}</strong>
                            <span style="font-size:11px; font-weight:700; color:#94A3B8;">${escapeHTML(wm.dur || '')}</span>
                        </div>
                        <div style="font-size:12px; color:#94A3B8; line-height:1.45;">${escapeHTML(wm.cue || '')}</div>
                    </div>
                `).join('')
                : `<div style="font-size:12.5px; color:#94A3B8;">5 dakika eklem mobilizasyonu ve hafif dinamik ısınma uygulayın.</div>`;
            const smallInfoSvg = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#94A3B8" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>`;

            return `
                <div id="wkCoachSummaryModalOverlay" class="wk-info-modal-overlay" style="display:none;" onclick="if(event.target===this)closeWorkoutInfoModal('coach')">
                    <div class="wk-info-modal-box">
                        <div class="wk-info-modal-header">
                            <div style="display:flex; align-items:center; gap:7px;">
                                ${smallInfoSvg}
                                <strong style="font-size:14px; font-weight:800; color:#FFFFFF;">Koç Özeti & Eksik Telafisi</strong>
                            </div>
                            <button type="button" class="wk-info-modal-close" onclick="closeWorkoutInfoModal('coach')" aria-label="Kapat">✕</button>
                        </div>
                        <div class="wk-info-modal-body">
                            <div id="${auditContainerId}" style="display:block;">
                                ${typeof buildAutoCoachThreeLineSummaryHtml === 'function' ? buildAutoCoachThreeLineSummaryHtml(workout, scope) : ''}
                            </div>
                        </div>
                    </div>
                </div>

                <div id="wkWarmupModalOverlay" class="wk-info-modal-overlay" style="display:none;" onclick="if(event.target===this)closeWorkoutInfoModal('warmup')">
                    <div class="wk-info-modal-box">
                        <div class="wk-info-modal-header">
                            <div style="display:flex; align-items:center; gap:7px;">
                                ${smallInfoSvg}
                                <strong style="font-size:14px; font-weight:800; color:#FFFFFF;">Dinamik Isınma & Mobilite (5 Dk)</strong>
                            </div>
                            <button type="button" class="wk-info-modal-close" onclick="closeWorkoutInfoModal('warmup')" aria-label="Kapat">✕</button>
                        </div>
                        <div class="wk-info-modal-body">
                            ${warmupsBodyHtml}
                        </div>
                    </div>
                </div>
            `;
        }
        window.buildWorkoutInfoModalsHtml = buildWorkoutInfoModalsHtml;

        function dismissPendingWeeklyPlan() {
            window.pendingAiWeeklyPlan = null;
            window.expandedWeeklyExIndex = null;
            const container = document.getElementById('generatedWorkoutOutput');
            if (container) container.innerHTML = '';
        }
        window.dismissPendingWeeklyPlan = dismissPendingWeeklyPlan;

        function renderPendingWeeklyPlanPreview(options = {}) {
            const plan = window.pendingAiWeeklyPlan;
            const container = document.getElementById('generatedWorkoutOutput');
            if (!plan || !container || !Array.isArray(plan.days) || plan.days.length === 0) return;
            window._editingPendingWeeklyDayIdx = null;
            const savedScrollY = window.scrollY;

            let activeIdx = Number(window.activeWeeklyPreviewDayIdx) || 0;
            if (activeIdx < 0 || activeIdx >= plan.days.length) {
                activeIdx = 0;
                window.activeWeeklyPreviewDayIdx = 0;
            }

            const wkStatus = getWeeklyTrainingStatus();
            const isNextWeekRecommended = wkStatus.isThisWeekComplete;

            const nextMonDate = typeof getDateForScheduleDay === 'function' ? getDateForScheduleDay(1, true) : null;
            const nextFriDate = typeof getDateForScheduleDay === 'function' ? getDateForScheduleDay(5, true) : null;
            const fmtShort = (d) => d ? `${d.getDate()}.${String(d.getMonth() + 1).padStart(2, '0')}` : '';
            const nextRangeStr = (nextMonDate && nextFriDate) ? ` (${fmtShort(nextMonDate)} - ${fmtShort(nextFriDate)})` : '';

            const timingBannerHtml = isNextWeekRecommended ? `
                <div class="wk-timing-banner" style="padding:0 2px; margin-bottom:12px; background:transparent; border:none;">
                    <span style="font-size:11.5px; color:#94A3B8; font-weight:500;">Gelecek Hafta${escapeHTML(nextRangeStr)} • Bu hafta ${wkStatus.completedThisWeekCount} antrenman tamamlandı</span>
                </div>
            ` : `
                <div class="wk-timing-banner" style="padding:0 2px; margin-bottom:12px; background:transparent; border:none;">
                    <span style="font-size:11.5px; color:#94A3B8; font-weight:500;">Taslak hazır • Günleri inceleyip takvime ekleyin</span>
                </div>
            `;

            const tplOptionsHtml = Object.keys(AI_WEEKLY_TEMPLATES).map(k => {
                const t = AI_WEEKLY_TEMPLATES[k];
                const sel = k === plan.templateKey ? 'selected' : '';
                return `<option value="${k}" ${sel}>${escapeHTML(t.name)}</option>`;
            }).join('');

            // 1. Gün, 2. Gün, 3. Gün sekme çubuğu (Tek satırda eşit aralıklı)
            const dayTabsHtml = plan.days.map((dItem, dIdx) => {
                const isActive = dIdx === activeIdx;
                return `
                    <button type="button" class="wk-day-tab-btn ${isActive ? 'active' : ''}" onclick="selectWeeklyPreviewDay(${dIdx})">
                        ${dIdx + 1}. Gün
                    </button>
                `;
            }).join('');

            // Sadece seçili olan günün programını tam genişlikte oluştur
            const activeDayItem = plan.days[activeIdx];
            const activeW = activeDayItem.workout;
            currentGeneratedWorkout = activeW;
            const activeCleanTitle = activeDayItem.label.replace(/^(Pzt|Sal|Çar|Per|Cum|Cmt|Paz):\s*/i, '');
            const weights = {};

            const hasUnupgradedPair = (activeW.exercises || []).some(ex => ex.blockType === 'superset' && ex.supersetRole === undefined);
            const structuredList = (activeW.exercises && activeW.exercises.length > 0 && activeW.exercises[0].blockLabel && !hasUnupgradedPair)
                ? activeW.exercises
                : assignAcademicBlockStructure(activeW.exercises || [], activeW.style || 'superset', activeW.scheme);
            activeW.exercises = structuredList;

            const timelineStationsHtml = buildTimelineStationsHtml(structuredList, activeW.scheme, weights, 'weekly_preview');

            const singleDayCardHtml = `
                <div class="wk-day-card wk-single-active-card" style="padding:14px;">
                    <div>
                        <div class="wk-day-card-header" style="margin-bottom:14px;">
                            <div>
                                <div class="wk-day-badge-row" style="margin-bottom:4px;">
                                    <span class="wk-day-num-pill">${activeIdx + 1}. GÜN • ${escapeHTML(activeDayItem.dayName.toUpperCase())}</span>
                                    <span class="wk-day-meta-pill">${structuredList.length} Hrk • ${activeW.duration || 45} Dk</span>
                                </div>
                                <h3 class="wk-day-title">${escapeHTML(activeCleanTitle)}</h3>
                            </div>
                            <div style="display:flex; align-items:center; gap:8px;">
                                <button type="button" class="btn-action-secondary" style="padding:7px 11px; font-size:12px; border-color:rgba(167,139,250,0.28); color:#CBD5E1; background:#121024;" onclick="inspectDayFromPendingWeeklyPlan(${activeIdx})">
                                    Düzenle
                                </button>
                            </div>
                        </div>

                        ${timelineStationsHtml}

                        <div style="display:flex; align-items:center; gap:10px; margin-top:14px; padding-top:12px; border-top:1px solid rgba(255,255,255,0.06);">
                            <button type="button" class="btn-action-secondary" style="padding:12px 20px; font-size:13.5px; font-weight:700; color:#E2E8F0; background:#121024; border:1px solid rgba(167,139,250,0.24); border-radius:14px; justify-content:center;" onclick="dismissPendingWeeklyPlan()">
                                Vazgeç
                            </button>
                            <button type="button" class="btn-start-workout" style="flex:1; padding:12px 20px; font-size:14px; font-weight:800; background:linear-gradient(135deg, #8B5CF6 0%, #6D28D9 100%); color:#FFFFFF; border:none; border-radius:14px; display:inline-flex; align-items:center; justify-content:center; gap:8px; box-shadow:none;" onclick="startSingleDayFromPendingWeeklyPlan(${activeIdx})">
                                <span>Seansı Başlat</span>
                            </button>
                        </div>
                    </div>
                </div>
            `;

            const wishNoticeHtml = plan.userWish ? `
                <div style="display:flex; flex-direction:column; gap:6px; margin-top:6px;">
                    <div style="font-size:11.5px; font-weight:600; color:#94A3B8;">
                        İsteğiniz: "${escapeHTML(plan.userWish)}"
                    </div>
                    ${(plan.aiAnalysis && plan.aiAnalysis.summary) ? `
                    <div style="font-size:11.5px; font-weight:500; color:#CBD5E1; line-height:1.4;">
                        <strong>AI Uyarlaması:</strong> ${escapeHTML(plan.aiAnalysis.summary)}
                    </div>` : ''}
                </div>
            ` : '';

            const smallInfoSvgWeekly = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>`;

            container.innerHTML = `
                <div class="wk-preview-shell">
                    <div class="wk-preview-top-bar">
                        <div>
                            <div class="wk-preview-pill">HAFTALIK PROGRAM</div>
                            <h2 class="wk-preview-title">${escapeHTML(plan.templateName)}</h2>
                            ${wishNoticeHtml}
                        </div>
                        <div class="wk-preview-controls">
                            <select class="wk-tpl-select" onchange="handleQuickAiGenerate(this.value)" aria-label="Haftalık Şablon Seç">
                                ${tplOptionsHtml}
                            </select>
                            <button type="button" class="btn-action-secondary" style="padding:7px 11px; font-size:12px; border-color:rgba(167,139,250,0.24); color:#CBD5E1; background:#121024;" onclick="handleQuickAiGenerate('${plan.templateKey}')" title="Farklı hareketlerle yeniden üret">
                                Yenile
                            </button>
                            <button type="button" class="btn-action-secondary" style="padding:7px 11px; font-size:12px; border-color:rgba(167,139,250,0.24); color:#94A3B8; background:#121024;" onclick="switchQuickAiToSingleDay()" title="Tek günlük antrenman üret">
                                Tek Gün
                            </button>
                        </div>
                    </div>

                    ${timingBannerHtml}

                    <div class="wk-day-tabs-bar" role="tablist" aria-label="Haftalık Gün Seçimi">
                        ${dayTabsHtml}
                    </div>

                    <div class="wk-info-triggers-row" style="margin:10px 0 12px 0;">
                        <button type="button" class="wk-info-i-btn" onclick="openWorkoutInfoModal('coach')" title="Koç Özeti ve Eksik Telafisi">
                            ${smallInfoSvgWeekly}
                            <span>Koç Özeti</span>
                        </button>
                        <button type="button" class="wk-info-i-btn" onclick="openWorkoutInfoModal('warmup')" title="Dinamik Isınma ve Mobilite">
                            ${smallInfoSvgWeekly}
                            <span>Dinamik Isınma</span>
                        </button>
                    </div>

                    ${singleDayCardHtml}

                    ${buildWorkoutInfoModalsHtml(activeW, 'weekly_preview')}

                    <div class="wk-confirm-bar" style="flex-wrap:wrap; gap:8px;">
                        <button type="button" class="btn-ai-create-primary" style="flex:1; min-width:170px;" onclick="confirmPendingAiWeeklyPlan('next')">
                            Gelecek Haftaya Ekle
                        </button>
                        <button type="button" class="btn-action-secondary" style="flex:1; min-width:160px; padding:12px 14px; font-size:13px; border-color:rgba(167,139,250,0.28); color:#E2E8F0; background:#121024; font-weight:700; justify-content:center;" onclick="confirmPendingAiWeeklyPlan('current_safe')">
                            Bu Haftaya Ekle
                        </button>
                    </div>
                </div>
            `;

            if (activeW && !activeW._aiAutoAudited && !activeW.manualOrderLocked) {
                const hasPersonalKey = typeof getGeminiApiKey === 'function' && Boolean(getGeminiApiKey());
                const bridgeKnownReady = (typeof window !== 'undefined' && window._centralAiBridgeAvailable === true);
                const bridgeUnknown = (typeof window !== 'undefined' && window._centralAiBridgeAvailable === null && typeof checkCentralAiBridgeStatus === 'function');
                if (hasPersonalKey || bridgeKnownReady) {
                    activeW._aiAutoAudited = true;
                    setTimeout(() => {
                        if (typeof validateWorkoutWithAcademicAI === 'function') {
                            validateWorkoutWithAcademicAI('weekly_preview', { silentAuto: true });
                        }
                    }, 80);
                } else if (bridgeUnknown) {
                    activeW._aiAutoAudited = true;
                    checkCentralAiBridgeStatus(false).then(ok => {
                        if (ok && typeof validateWorkoutWithAcademicAI === 'function') {
                            validateWorkoutWithAcademicAI('weekly_preview', { silentAuto: true });
                        }
                    }).catch(() => {});
                }
            }

            if (options && options.scrollToTop) {
                if (container.scrollIntoView) container.scrollIntoView({ behavior: 'smooth', block: 'start' });
            } else if (Math.abs(window.scrollY - savedScrollY) > 1) {
                window.scrollTo({ top: savedScrollY, left: 0, behavior: 'instant' });
            }
        }
        window.renderPendingWeeklyPlanPreview = renderPendingWeeklyPlanPreview;

        function startSingleDayFromPendingWeeklyPlan(dayIndexInList) {
            const plan = window.pendingAiWeeklyPlan;
            if (!plan || !plan.days || !plan.days[dayIndexInList]) return;
            currentGeneratedWorkout = plan.days[dayIndexInList].workout;
            startActiveWorkoutFromGenerated();
        }
        window.startSingleDayFromPendingWeeklyPlan = startSingleDayFromPendingWeeklyPlan;

        function inspectDayFromPendingWeeklyPlan(dayIndexInList) {
            const plan = window.pendingAiWeeklyPlan;
            if (!plan || !plan.days || !plan.days[dayIndexInList]) return;
            const activeIdx = Number(dayIndexInList) || 0;
            window.activeWeeklyPreviewDayIdx = activeIdx;
            window._editingPendingWeeklyDayIdx = activeIdx;
            currentGeneratedWorkout = plan.days[activeIdx].workout;
            window.currentGeneratedWorkout = currentGeneratedWorkout;
            if (currentGeneratedWorkout && currentGeneratedWorkout.split && UI_DAILY_ALLOWED_SPLITS.has(currentGeneratedWorkout.split)) {
                selectSplit(currentGeneratedWorkout.split);
            }
            window.expandedGeneratedExIndex = null;
            window.generatedWorkoutViewMode = 'list';
            window.generatedWorkoutNeedsPreview = true;
            renderGeneratedWorkout();
        }
        window.inspectDayFromPendingWeeklyPlan = inspectDayFromPendingWeeklyPlan;

        async function auditAndRestructureConsecutiveDaysWithAI(currentSched, consecutivePairs) {
            if (!Array.isArray(consecutivePairs) || consecutivePairs.length === 0) return;

            for (const pair of consecutivePairs) {
                const itemA = currentSched[pair.d1];
                const itemB = currentSched[pair.d2];
                if (!itemA || !itemB || itemA.rest || itemB.rest) continue;

                const wA = itemA.customWorkout;
                const wB = itemB.customWorkout;
                if (!wA || !wB || !Array.isArray(wA.exercises) || !Array.isArray(wB.exercises)) continue;

                const dayNameA = DAY_NAMES_TR[pair.d1] || '1. Gün';
                const dayNameB = DAY_NAMES_TR[pair.d2] || '2. Gün';

                // Kas ve omurga yükü çakışmasını kontrol et
                const musclesA = wA.exercises.map(e => `${e.category || ''} ${e.muscle || ''} ${e.name || ''}`.toLocaleLowerCase('tr-TR'));
                const musclesB = wB.exercises.map(e => `${e.category || ''} ${e.muscle || ''} ${e.name || ''}`.toLocaleLowerCase('tr-TR'));

                const hasUpperOverlap = musclesA.some(m => /göğüs|omuz|triceps|push/.test(m)) && musclesB.some(m => /göğüs|omuz|triceps|push/.test(m));
                const hasLowerOverlap = musclesA.some(m => /bacak|quad|squat|lunge/.test(m)) && musclesB.some(m => /bacak|quad|squat|lunge/.test(m));
                const hasSpineOverlap = musclesA.some(m => /deadlift|rdl|barbell row|good morning/.test(m)) && musclesB.some(m => /deadlift|rdl|barbell row|squat/.test(m));

                if (!hasUpperOverlap && !hasLowerOverlap && !hasSpineOverlap) {
                    continue; // Zaten çakışma yok (zıt kas grupları)
                }

                try {
                    const prompt = `Kullanıcı takviminde ARD ARDA 2 GÜN antrenman yapacak:
1. GÜN (${dayNameA}): ${wA.title}
Hareketler: ${wA.exercises.map(e => e.name + ' (' + e.muscle + ')').join(', ')}

2. GÜN (${dayNameB}): ${wB.title}
Hareketler: ${wB.exercises.map(e => e.name + ' (' + e.muscle + ')').join(', ')}

BİYOMEKANİK KURALLAR:
1. Ard arda gelen günlerde AYNI KAS GRUBUNA (örn. iki gün üst üste göğüs/itiş veya iki gün üst üste bacak/squat) ağır yük binemez (en az 48 saat toparlanma zorunludur).
2. İki gün üst üste omurgaya ağır eksenel/makaslama yükü (Squat, Deadlift, Barbell Row) bindirilemez.
3. 2. Günün hareketleri 1. Gün ile zıt veya tamamlayıcı olmalıdır (örn: 1. Gün Üst Vücut İtiş ise 2. Gün Alt Vücut veya Çekiş olmalı).

GÖREV:
2. Gün (${dayNameB}) programında 1. Gün (${dayNameA}) ile çakışan hareketleri tespit et ve 2. Gün için antagonist (zıt) ikame hareketler öner.

Aşağıdaki JSON şemasında çıktı ver:
\`\`\`json
{
  "hasConflict": true,
  "explanation": "Ardışık günlerde kas çakışmasını önlemek için 2. gün zıt kas grubuyla dengelendi.",
  "suggestedReplacements": [
    { "from": "Mevcut Hareket", "to": "Önerilen Zıt Hareket", "reason": "İtiş yerine çekişe geçildi" }
  ]
}
\`\`\``;

                    const sysPrompt = "Sen Çelik Kodu platformunun Baş Biyomekanik Uzmanı Yapay Zekasısın. Ard arda antrenman günlerinde kas çakışmasını sıfırlayarak sadece JSON çıktısı verirsin.";

                    if (typeof callGeminiAPI === 'function') {
                        const aiResp = await callGeminiAPI(prompt, sysPrompt, '', 1000);
                        if (aiResp) {
                            const jsonMatch = aiResp.match(/```(?:json)?\s*([\s\S]*?)\s*```/) || aiResp.match(/\{[\s\S]*\}/);
                            if (jsonMatch) {
                                const parsed = JSON.parse(jsonMatch[1] || jsonMatch[0]);
                                if (parsed && Array.isArray(parsed.suggestedReplacements)) {
                                    parsed.suggestedReplacements.forEach(rep => {
                                        const fromLow = String(rep.from || '').toLocaleLowerCase('tr-TR');
                                        const exIdx = wB.exercises.findIndex(e => (e.name || '').toLocaleLowerCase('tr-TR').includes(fromLow));
                                        if (exIdx > -1) {
                                            const toLow = String(rep.to || '').toLocaleLowerCase('tr-TR');
                                            const matchNew = (typeof EXERCISES_DB !== 'undefined' ? EXERCISES_DB : []).find(e =>
                                                (e.name || '').toLocaleLowerCase('tr-TR').includes(toLow) || toLow.includes((e.name || '').toLocaleLowerCase('tr-TR'))
                                            );
                                            if (matchNew) {
                                                wB.exercises[exIdx] = Object.assign({}, matchNew, { isAiConsecutiveBalanced: true });
                                            }
                                        }
                                    });
                                    wB.consecutiveNote = parsed.explanation || 'AI: Ardışık gün çakışması önlendi.';
                                    itemB.desc += ` • ${wB.consecutiveNote}`;
                                }
                            }
                        }
                    }
                } catch (err) {
                    console.warn("Ard arda gün AI optimizasyon hatası:", err);
                    wB.consecutiveNote = `${dayNameA} ile ${dayNameB} ard arda olduğu için kas toparlanma dengesi uygulandı.`;
                }
            }
        }
        window.auditAndRestructureConsecutiveDaysWithAI = auditAndRestructureConsecutiveDaysWithAI;

        async function confirmPendingAiWeeklyPlan(mode = 'next') {
            const plan = window.pendingAiWeeklyPlan;
            if (!plan || !plan.draftSchedule) {
                if (typeof showToast === 'function') showToast("Onaylanacak haftalık taslak bulunamadı.");
                return;
            }
            const user = getActiveUser();
            const uid = user ? user.id : 'default';

            // Onay öncesi her günün workout objesiyle draftSchedule referanslarını son kez senkronize et
            if (Array.isArray(plan.days)) {
                plan.days.forEach(dItem => {
                    if (dItem && dItem.workout && plan.draftSchedule[dItem.dayIdx]) {
                        const wObj = dItem.workout;
                        plan.draftSchedule[dItem.dayIdx].customWorkout = wObj;
                        delete plan.draftSchedule[dItem.dayIdx].exercises;
                        plan.draftSchedule[dItem.dayIdx].desc = `${(wObj.exercises || []).length} Hareket • ${wObj.duration || 45} Dk`;
                        plan.draftSchedule[dItem.dayIdx].updatedAt = Date.now();
                    }
                });
            }

            if (mode === 'next') {
                const nextDraft = JSON.parse(JSON.stringify(plan.draftSchedule));
                saveNextWeeklySchedule(nextDraft, uid);
                if (typeof getWeekDaysMapForDateStr === 'function' && typeof saveDateScheduleOverride === 'function') {
                    try {
                        const { map } = getWeekDaysMapForDateStr(null, 1);
                        [0, 1, 2, 3, 4, 5, 6].forEach(d => {
                            const dYMD = map && map[d] ? map[d].dateYMD : null;
                            if (dYMD && nextDraft && nextDraft[d]) {
                                saveDateScheduleOverride(dYMD, nextDraft[d], uid);
                            }
                        });
                    } catch (_) {}
                }
                activePlannerWeek = 'next';
                switchTab('activeWorkoutTab');
                renderActiveWorkout();
                if (typeof renderCalendarScreen === 'function') renderCalendarScreen();
                if (typeof showToast === 'function') {
                    showToast(`"${plan.templateName}" Gelecek Hafta takvimine işlendi! Bu haftaki tamamlanan antrenmanlarınız korundu.`);
                }
            } else {
                // 'current_safe': Haftanın kalan günlerine esnek ve eşit aralıklı dağıtım (Hiçbir antrenman ezilmez!)
                const wkStatus = getWeeklyTrainingStatus();
                const currentSched = getWeeklySchedule(uid);
                const todayDate = new Date();
                const todayIdx = todayDate.getDay();
                const todayYMD = typeof formatDateYMD === 'function' ? formatDateYMD(todayDate) : '';
                const isoMap = (d) => (d === 0 ? 7 : d);
                const todayIso = isoMap(todayIdx);

                const templateWorkouts = (plan.days || []).map(d => d.workout).filter(Boolean);
                const workoutCount = templateWorkouts.length;

                // Haftanın bugünden itibaren kalan ve henüz tamamlanmamış günlerini bul (ISO sırasıyla)
                const availableDays = [];
                for (let iso = todayIso; iso <= 7; iso++) {
                    const realDay = (iso === 7) ? 0 : iso;
                    if (!wkStatus.completedDays.includes(realDay)) {
                        availableDays.push(realDay);
                    }
                }

                if (availableDays.length === 0) {
                    if (typeof showToast === 'function') showToast("Bu hafta için uygun gün kalmadı; Gelecek Haftaya ekleyebilirsiniz.");
                    return;
                }

                // Kalan günlere antrenmanları en dengeli (maksimum dinlenme aralıklı) şekilde dağıt
                const assignedDays = [];
                if (workoutCount === 1) {
                    assignedDays.push(availableDays[0]);
                } else if (workoutCount === 3 && availableDays.length >= 5) {
                    // Örn: Çarşamba (3), Cuma (5), Pazar (0)
                    assignedDays.push(availableDays[0], availableDays[2], availableDays[4]);
                } else if (workoutCount === 3 && availableDays.length === 4) {
                    // Örn: Perşembe (4), Cumartesi (6), Pazar (0)
                    assignedDays.push(availableDays[0], availableDays[2], availableDays[3]);
                } else {
                    const step = (availableDays.length - 1) / Math.max(1, workoutCount - 1);
                    for (let i = 0; i < workoutCount; i++) {
                        const idx = Math.min(Math.round(i * step), availableDays.length - 1);
                        if (!assignedDays.includes(availableDays[idx])) {
                            assignedDays.push(availableDays[idx]);
                        }
                    }
                }

                const nowTs = Date.now();
                // Önce kalan günleri temizle (dinlenmeye çek), sadece geçmiş veya tamamlanmış günleri koru
                availableDays.forEach(d => {
                    currentSched[d] = {
                        id: 'rest',
                        title: 'Dinlenme & Aktif Toparlanma',
                        type: 'rest',
                        desc: 'Hafif yürüyüş, mobilite veya tam istirahat',
                        rest: true,
                        updatedAt: nowTs
                    };
                });

                // Antrenmanları seçilen günlere ata
                templateWorkouts.forEach((wk, i) => {
                    const targetDay = assignedDays[i];
                    if (targetDay !== undefined) {
                        const wkClone = JSON.parse(JSON.stringify(wk));
                        wkClone.id = 'ai_dyn_' + targetDay + '_' + nowTs + '_' + i;
                        wkClone.updatedAt = nowTs;
                        const cleanSub = wkClone.title ? wkClone.title.replace(/^(?:\p{Extended_Pictographic}[\uFE0F\u200D]*\s*)?(Pzt|Sal|Çar|Per|Cum|Cmt|Paz):\s*/iu, '') : 'Antrenman';
                        wkClone.title = `${DAY_NAMES_TR[targetDay]}: ${cleanSub}`;
                        currentSched[targetDay] = {
                            id: wkClone.id,
                            title: wkClone.title,
                            type: 'custom_generated',
                            desc: `${wkClone.exercises ? wkClone.exercises.length : 0} Hareket • ${wkClone.duration || 45} Dk`,
                            rest: false,
                            customWorkout: wkClone,
                            updatedAt: nowTs
                        };
                    }
                });

                // ARD ARDA GÜN KONTROLÜ & AI YENİDEN DÜZENLEME:
                const sortedAssigned = assignedDays.slice().sort((a, b) => isoMap(a) - isoMap(b));
                const consecutivePairs = [];
                for (let i = 0; i < sortedAssigned.length - 1; i++) {
                    const d1 = sortedAssigned[i];
                    const d2 = sortedAssigned[i + 1];
                    if (isoMap(d2) === isoMap(d1) + 1) {
                        consecutivePairs.push({ d1, d2 });
                    }
                }

                let hasConsecutiveFix = false;
                if (consecutivePairs.length > 0) {
                    hasConsecutiveFix = true;
                    const prevSplitsBackup = Array.isArray(selectedSplits) ? [...selectedSplits] : ['full_body'];
                    await auditAndRestructureConsecutiveDaysWithAI(currentSched, consecutivePairs);
                    // Çevrimdışı / AI anahtarı yokken de deterministik 31 alt kas çakışma temizliğini uygula
                    try {
                    consecutivePairs.forEach(({ d1, d2 }) => {
                        const prevDay = currentSched[d1];
                        const curDay = currentSched[d2];
                        if (!prevDay || !curDay || prevDay.rest || curDay.rest) return;
                        const prevExs = (prevDay.customWorkout && Array.isArray(prevDay.customWorkout.exercises)) ? prevDay.customWorkout.exercises : (Array.isArray(prevDay.exercises) ? prevDay.exercises : []);
                        const curWorkout = curDay.customWorkout;
                        const curExs = (curWorkout && Array.isArray(curWorkout.exercises)) ? curWorkout.exercises : (Array.isArray(curDay.exercises) ? curDay.exercises : []);
                        if (prevExs.length === 0 || curExs.length === 0) return;

                        const blocked31 = new Set();
                        prevExs.forEach(e => {
                            const anat = (typeof getExerciseAnatomy === 'function') ? getExerciseAnatomy(e) : null;
                            if (anat && Array.isArray(anat.primarySubKeys) && anat.primarySubKeys.length > 0) anat.primarySubKeys.forEach(k => blocked31.add(k));
                            else if (typeof getExercisePrimaryMuscleKeys === 'function') getExercisePrimaryMuscleKeys(e).forEach(k => blocked31.add(k));
                        });
                        const hasOverlap = curExs.some(e => {
                            const anat = (typeof getExerciseAnatomy === 'function') ? getExerciseAnatomy(e) : null;
                            const keys = (anat && Array.isArray(anat.primarySubKeys) && anat.primarySubKeys.length > 0)
                                ? anat.primarySubKeys
                                : (typeof getExercisePrimaryMuscleKeys === 'function' ? getExercisePrimaryMuscleKeys(e) : []);
                            return keys.some(k => blocked31.has(k));
                        });
                        if (hasOverlap) {
                            const prevDate = (typeof getDateForScheduleDay === 'function') ? getDateForScheduleDay(d1, false) : new Date(nowTs - 24 * 3600 * 1000);
                            const curDate = (typeof getDateForScheduleDay === 'function') ? getDateForScheduleDay(d2, false) : new Date(nowTs);
                            const vLogs = [{
                                id: prevDay.id || ('sched_prev_' + d1),
                                date: toLocalYmdString(prevDate),
                                timestamp: prevDate.getTime(),
                                isVirtualPlanned: true,
                                exercises: prevExs.map(e => ({ id: e.id, name: e.name, muscle: e.muscle, category: e.category, completedSetsCount: Number(e.targetSets || e.sets) || 3 }))
                            }];
                            const reCtx = (typeof getRecentAndScheduledMuscleContext === 'function')
                                ? getRecentAndScheduledMuscleContext({ referenceTimeMs: curDate.getTime(), virtualLogs: vLogs, includePrecheck: false })
                                : null;
                            if (reCtx) {
                                blocked31.forEach(k => reCtx.adjacentPrevDaySubKeys31.add(k));
                                const reSplit = (curWorkout && curWorkout.split && curWorkout.split !== 'custom') ? [curWorkout.split] : ['full_body'];
                                selectSplit(reSplit[0]);
                                handleGenerateWorkout((curWorkout && curWorkout.doctrine) || currentSelectedDoctrine, (curWorkout && curWorkout.customWish) || '', Object.assign({}, reCtx, { hasTimeTravelContext: true, dayOrderIndex: 1, isConsecutiveWithPrevDay: true, prevGeneratedDaySubKeys31: blocked31 }));
                                if (currentGeneratedWorkout && Array.isArray(currentGeneratedWorkout.exercises) && currentGeneratedWorkout.exercises.length > 0) {
                                    const regen = JSON.parse(JSON.stringify(currentGeneratedWorkout));
                                    regen.id = (curWorkout && curWorkout.id) || ('ai_dyn_' + d2 + '_' + nowTs);
                                    regen.title = curDay.title;
                                    currentSched[d2].customWorkout = regen;
                                    delete currentSched[d2].exercises;
                                    currentSched[d2].desc = `${regen.exercises.length} Hareket • ${regen.duration || 45} Dk`;
                                }
                            }
                        }
                    });
                    } finally {
                        selectSplit(normalizeDailyUiSplits(prevSplitsBackup));
                    }
                }

                saveWeeklySchedule(currentSched, uid);
                if (typeof saveDateScheduleOverride === 'function') {
                    availableDays.forEach(d => {
                        const dDate = (typeof getDateForScheduleDay === 'function') ? getDateForScheduleDay(d, false) : null;
                        const dYMD = (dDate && typeof formatDateYMD === 'function') ? formatDateYMD(dDate) : (d === todayIdx ? todayYMD : '');
                        if (dYMD && currentSched[d]) {
                            saveDateScheduleOverride(dYMD, currentSched[d], uid);
                        }
                    });
                }

                activePlannerWeek = 'current';
                switchTab('activeWorkoutTab');
                renderActiveWorkout();
                if (typeof renderCalendarScreen === 'function') renderCalendarScreen();

                if (typeof showToast === 'function') {
                    if (hasConsecutiveFix) {
                        showToast(`3 antrenman haftaya dağıtıldı (${assignedDays.map(d => DAY_NAMES_TR[d]).join(' • ')}). Ard arda gelen günler için kas çakışmasını önleyen düzenleme uygulandı!`);
                    } else {
                        showToast(`3 antrenmanın tamamı haftaya (${assignedDays.map(d => DAY_NAMES_TR[d]).join(' • ')}) eşit aralıklarla yerleştirildi! Hiçbir antrenman ezilmedi.`);
                    }
                }
            }
        }
        window.confirmPendingAiWeeklyPlan = confirmPendingAiWeeklyPlan;

        function startActiveWorkoutSession(workout) {
            if (workout) {
                currentGeneratedWorkout = workout;
            }
            startActiveWorkoutFromGenerated();
        }
        window.startActiveWorkoutSession = startActiveWorkoutSession;

        function getRecentGeneratedIds(targetUid) {
            try {
                const uid = targetUid || (typeof getActiveUserId === 'function' ? getActiveUserId() : null) || 'default';
                const raw = localStorage.getItem(`celik_recent_generated_ids_${uid}`)
                    || (uid === 'usr_admin' ? localStorage.getItem('celik_recent_generated_ids') : null);
                const arr = raw ? JSON.parse(raw) : [];
                return Array.isArray(arr) ? arr : [];
            } catch (e) { return []; }
        }
        function recordRecentGeneratedIds(ids, targetUid) {
            try {
                if (!Array.isArray(ids) || ids.length === 0) return;
                const uid = targetUid || (typeof getActiveUserId === 'function' ? getActiveUserId() : null) || 'default';
                const prev = getRecentGeneratedIds(uid).filter(id => !ids.includes(id));
                const next = [...ids, ...prev].slice(0, 24);
                localStorage.setItem(`celik_recent_generated_ids_${uid}`, JSON.stringify(next));
            } catch (e) {}
        }
        function getLastDoneMapFromHistory() {
            const map = {};
            try {
                const hist = (typeof getWorkoutLogs === 'function')
                    ? getWorkoutLogs()
                    : ((typeof history !== 'undefined' && Array.isArray(history)) ? history : []);
                hist.forEach(h => {
                    const ts = new Date(h.date || h.timestamp || 0).getTime() || 0;
                    (h.exercises || []).forEach(ex => {
                        const id = ex.id || ex.exId;
                        if (id && (!map[id] || ts > map[id])) map[id] = ts;
                    });
                });
            } catch (e) {}
            return map;
        }
        function pickRandom(arr) {
            if (!arr || arr.length === 0) return null;
            const r = (typeof window !== 'undefined' && typeof window.__seededRandFn === 'function')
                ? window.__seededRandFn()
                : Math.random();
            const idx = Math.min(arr.length - 1, Math.max(0, Math.floor(r * arr.length)));
            return arr[idx];
        }

        // ==================== KATMAN 1: BİYOMEKANİK HAREKET KALIBI HARİTASI (VEKTÖR & KAS ÇAKIŞMA ENGELLEYİCİ) ====================
        // Aynı biyomekanik vektörü ve aynı birincil kas kombinasyonunu çalıştıran hareketler AYNI AİLEYİ paylaşır.
        // Böylece aynı antrenmana 2 Squat, 2 Dikey Omuz Pres, 2 Squat-to-Press (Thruster + Landmine Squat to Press),
        // 2 RDL/Deadlift, 2 Lunge veya 2 Loaded Carry ASLA atanamaz.
        const EXERCISE_MOVEMENT_FAMILY_MAP = {
            // 1. Yatay Orta Göğüs İtiş (Horizontal Mid-Chest Press)
            db_bench_press: 'horiz_chest_press',
            bb_bench_press: 'horiz_chest_press',
            db_floor_press: 'horiz_chest_press',
            bw_pushup: 'horiz_chest_press',
            // 2. Üst Göğüs (Incline) İtiş
            db_incline_press: 'incline_chest_press',
            bb_incline_bench: 'incline_chest_press',
            bw_decline_pushup: 'incline_chest_press',
            // 3. Alt Göğüs & Göğüs İzolasyon (Fly / Dips)
            bw_dips: 'lower_chest_dips',
            mach_cable_crossover: 'chest_fly_iso',
            mach_pec_deck: 'pec_deck_iso',
            // 4. Dikey Omuz Pres & Ön Omuz (Strict / Seated / Standing / Arnold / Push Press / Front Raise)
            db_overhead_press: 'vertical_shoulder_press',
            db_standing_overhead_press: 'vertical_shoulder_press',
            db_arnold_press: 'vertical_shoulder_press',
            bb_overhead_press: 'vertical_shoulder_press',
            kb_press: 'vertical_shoulder_press',
            db_push_press: 'vertical_shoulder_press',
            bb_push_press: 'vertical_shoulder_press',
            kneeling_plate_front_raise: 'front_raise_iso',
            // 5. Squat-to-Press & Clean-to-Press Hibrit Kompleksler (Bacak + Omuz + Triceps + Core)
            // Thruster, Landmine Squat to Press, Step-up to Press, Clean & Press, Turkish Get-Up aynı seansta ÇAKIŞMAZ!
            db_thruster: 'squat_or_clean_press_complex',
            kb_thruster: 'squat_or_clean_press_complex',
            bb_thruster: 'squat_or_clean_press_complex',
            bb_landmine_squat_press: 'squat_or_clean_press_complex',
            step_up_press: 'squat_or_clean_press_complex',
            db_clean_and_press: 'squat_or_clean_press_complex',
            db_clean_squat_press: 'squat_or_clean_press_complex',
            kb_turkish_getup: 'squat_or_clean_press_complex',
            // 6. Yan Omuz İzolasyon
            db_lateral_raise: 'lateral_raise_iso',
            mach_cable_lateral: 'lateral_raise_iso',
            // 7. Arka Omuz & Omuz Mobilite
            mach_face_pull: 'rear_delt_pull',
            kb_halo: 'shoulder_halo_mobility',
            db_pullover_to_halo: 'shoulder_halo_mobility',
            // 8. Triceps (Uzun Baş Overhead / Skullcrusher / Yan Baş Pushdown & Dar İtiş)
            db_triceps_overhead: 'triceps_long_overhead',
            db_skullcrusher: 'triceps_skullcrusher_iso',
            mach_triceps_pushdown: 'triceps_lateral_push',
            bb_close_grip_bench: 'triceps_close_grip_press',
            bw_diamond_pushup: 'triceps_close_grip_press',
            bw_bench_dips: 'triceps_lateral_push',
            rb_triceps_pushdown: 'triceps_lateral_push',
            rb_bicep_curl: 'biceps_straight_curl',
            rb_chest_press: 'horiz_chest_press',
            rb_lat_pulldown: 'vertical_lat_pull',
            rb_seated_row: 'supported_midback_row',
            rb_pull_apart: 'rear_delt_pull',
            rb_good_morning: 'hip_hinge_rdl_deadlift',
            mb_banded_squat: 'bilateral_squat',
            mb_glute_bridge_abduction: 'glute_bridge_thrust',
            mb_monster_walk: 'glute_abduction_walk',
            mb_clamshell: 'glute_abduction_clamshell',
            mb_external_rotation: 'rotator_cuff_external_rotation',
            // 9. Dikey Kanat Çekiş (Vertical Pull)
            bw_pullup: 'vertical_lat_pull',
            bw_chinup: 'vertical_chinup_pull',
            mach_lat_pulldown: 'vertical_lat_pull',
            // 10. Tek Kol Kanat & Pullover
            db_saw_row: 'unilateral_lat_row',
            db_pullover: 'lat_pullover',
            mach_straight_arm_pulldown: 'lat_pullover',
            // 11. Yatay Orta Sırt Çekiş (Horizontal Row)
            db_chest_supported_row: 'supported_midback_row',
            mach_cable_row: 'supported_midback_row',
            bw_inverted_row: 'inverted_body_row',
            bb_bent_over_row: 'barbell_hinge_row',
            bb_pendlay_row: 'barbell_hinge_row',
            kb_gorilla_row: 'plank_or_hinge_renegade_row',
            db_renegade_row: 'plank_or_hinge_renegade_row',
            db_renegade_pushup: 'plank_or_hinge_renegade_row',
            // 12. Biceps (Supinated / Incline / Hammer)
            db_biceps_curl: 'biceps_supinated_curl',
            bb_biceps_curl: 'biceps_supinated_curl',
            mach_cable_biceps: 'biceps_supinated_curl',
            db_incline_curl: 'biceps_long_incline_curl',
            db_hammer_curl: 'biceps_hammer_brachialis',
            // 13. Bilateral Squat & Leg Press (Çift Bacak Diz Baskın Çömelme)
            db_goblet_squat: 'bilateral_squat',
            kb_goblet_squat: 'bilateral_squat',
            db_front_squat: 'bilateral_squat',
            bb_back_squat: 'bilateral_squat',
            bb_front_squat: 'bilateral_squat',
            bb_zercher_squat: 'bilateral_squat',
            mach_leg_press: 'bilateral_squat',
            bw_air_squat: 'bilateral_squat',
            bw_jump_squat: 'bilateral_squat',
            // 14. Unilateral Bacak (Lunge / Split Squat)
            db_bulgarian_squat: 'unilateral_lunge_split',
            db_walking_lunge: 'unilateral_lunge_split',
            db_reverse_lunge: 'unilateral_lunge_split',
            lunge_with_twist: 'unilateral_lunge_split',
            db_seesaw_lunge: 'unilateral_lunge_split',
            // 15. Quad İzolasyon
            mach_leg_extension: 'quad_extension_iso',
            bw_sissy_squat: 'quad_extension_iso',
            // 16. Kalça Menteşesi (RDL / Deadlift)
            db_rdl: 'hip_hinge_rdl_deadlift',
            bb_rdl: 'hip_hinge_rdl_deadlift',
            db_single_leg_rdl: 'hip_hinge_rdl_deadlift',
            bb_deadlift: 'hip_hinge_rdl_deadlift',
            bw_hyperextension: 'posterior_hyperextension',
            // 17. Hamstring İzolasyon (Leg Curl)
            mach_leg_curl: 'hamstring_curl_iso',
            db_lying_leg_curl: 'hamstring_curl_iso',
            // 18. Kalça (Glute Thrust / Bridge)
            bb_hip_thrust: 'glute_bridge_thrust',
            bw_glute_bridge: 'glute_bridge_thrust',
            // 19. Kalf
            mach_calf_raise: 'calf_raise_iso',
            db_standing_calf_raise: 'calf_raise_iso',
            // 20. Balistik Patlayıcı Kalça Menteşesi (Swing / Clean / Snatch)
            db_swing: 'ballistic_hip_hinge',
            kb_swing: 'ballistic_hip_hinge',
            kb_clean: 'ballistic_hip_hinge',
            bb_hang_power_clean: 'ballistic_hip_hinge',
            db_snatch: 'ballistic_hip_hinge',
            kb_half_snatch: 'ballistic_hip_hinge',
            // 21. Yük Taşımaları (Loaded Carries)
            db_farmers_walk: 'loaded_carry',
            db_suitcase_carry: 'loaded_carry',
            waiters_carry: 'loaded_carry',
            cross_body_carry: 'loaded_carry',
            // 22. Core Rotasyon (Oblik Twist / Woodchopper / Windmill)
            db_russian_twist: 'core_rotation',
            mach_cable_woodchopper: 'core_rotation',
            half_kneeling_plate_chop: 'core_rotation',
            kb_windmill: 'core_rotation',
            // 23. Core Ön Karın & Anti-Ekstansiyon
            bw_plank: 'core_anterior_plank',
            bw_hollow_body: 'core_anterior_hollow',
            bw_hanging_knee_raise: 'core_hanging_raise',
            bw_mountain_climber: 'core_dynamic_climber',
            bear_crawl_pull_through: 'core_bear_crawl',
            // 24. Birleşik Kompleks & Metcon Akışları (Akademik Javorek & McGill)
            db_rdl_to_high_pull: 'rdl_high_pull_complex',
            db_swing_to_goblet_squat: 'swing_goblet_complex',
            db_lunge_to_curl_press: 'lunge_curl_press_complex',
            db_gorilla_row_to_clean: 'gorilla_clean_complex',
            db_floor_press_to_bridge: 'bridge_press_complex',
            db_step_back_lunge_to_knee_drive: 'lunge_knee_drive_complex',
            bw_inchworm_to_pushup: 'inchworm_pushup_complex',
            db_rotational_lunge_chop: 'lunge_chop_rotational',
            db_rotational_gorilla_row: 'gorilla_row_rotational',
            db_single_arm_rear_delt_row: 'rear_delt_sweep_parabolic',
            db_rear_delt_fly: 'rear_delt_reverse_fly',
            db_high_pull_cuban_rotation: 'row_high_pull_cuban',
            db_dumbbell_shrug_burnout: 'shrug_burnout',
            db_quadruped_external_rotation: 'quadruped_horizontal_fly',
            db_manmaker: 'fullbody_metcon_burpee',
            bw_burpee: 'fullbody_metcon_burpee',
            bw_squat_thrust: 'fullbody_metcon_burpee',
            bw_jumping_jack: 'cardio_plyo_rebound',
            bw_jump_rope: 'cardio_plyo_rebound',
            bw_high_knees: 'cardio_running_drill',
            bw_skater_jumps: 'cardio_lateral_agility',
            bw_lateral_shuffle: 'cardio_lateral_agility',
            bw_plank_jacks: 'core_dynamic_climber'
        };

        function getExerciseMovementFamily(ex) {
            if (!ex) return '';
            const id = ex.id || ex.exId || '';
            if (EXERCISE_MOVEMENT_FAMILY_MAP[id]) return EXERCISE_MOVEMENT_FAMILY_MAP[id];
            return id;
        }
        function getExerciseMediaId(ex) {
            if (!ex) return '';
            const id = ex.id || ex.exId || '';
            const catalog = (typeof window !== 'undefined' && window.OPENGYM_GLOBAL_CATALOG) ? window.OPENGYM_GLOBAL_CATALOG : null;
            const entry = catalog ? catalog[id] : null;
            return entry && entry.id ? String(entry.id) : '';
        }
        function getExerciseCoveredSubKeys(ex) {
            const anat = getExerciseAnatomy(ex);
            if (!anat) return [];
            if (Array.isArray(anat.allSubKeys) && anat.allSubKeys.length > 0) return anat.allSubKeys;
            return anat.subKey ? [anat.subKey] : [];
        }
        window.EXERCISE_MOVEMENT_FAMILY_MAP = EXERCISE_MOVEMENT_FAMILY_MAP;
        window.getExerciseMovementFamily = getExerciseMovementFamily;
        window.getExerciseMediaId = getExerciseMediaId;
        window.getExerciseCoveredSubKeys = getExerciseCoveredSubKeys;

        // ==================== AÇI VEKTÖRÜ + %70 KAS ÖRTÜŞME MOTORU ====================
        // Eğilerek yapılan her hareketi toptan yasaklamak yerine:
        // 1. Hareketin çekiş/itiş açısını ve duruş desteğini (Angle Vector) belirler.
        // 2. İki hareketin birincil çalışan kaslarının örtüşme oranını (%70 sınırı) hesaplar.
        // Böylece eğilerek yapılan Arka Omuz (Rear Delt Row) veya Arka Bacak (RDL) hareketleri kısıtlanmazken,
        // aynı sırt kaslarını aynı eğik yatay açıyla vuran Barbell Row + Rotasyonel Gorilla Row gibi ikizler engellenir.
        const EXERCISE_ANGLE_VECTOR_MAP = {
            // Desteksiz Eğik Yatay Sırt/Kanat Çekişleri (Aynı seansta en fazla 1 adet!)
            bb_bent_over_row: 'pull_hinge_unsupported_back',
            bb_pendlay_row: 'pull_hinge_unsupported_back',
            kb_gorilla_row: 'pull_hinge_unsupported_back',
            db_rotational_gorilla_row: 'pull_hinge_unsupported_back',
            db_gorilla_row_to_clean: 'pull_hinge_unsupported_back',
            db_renegade_row: 'pull_hinge_unsupported_back',
            // Göğüs veya Diz Destekli Yatay Sırt/Kanat Çekişleri
            db_chest_supported_row: 'pull_horiz_supported_back',
            mach_cable_row: 'pull_horiz_supported_back',
            bw_inverted_row: 'pull_horiz_supported_back',
            db_saw_row: 'pull_horiz_supported_back',
            // Dikey Kanat Çekişleri & Üstten Pullover
            bw_pullup: 'pull_vertical_back',
            bw_chinup: 'pull_vertical_back',
            mach_lat_pulldown: 'pull_vertical_back',
            db_pullover: 'pull_overhead_lat_extension',
            db_pullover_to_halo: 'pull_overhead_lat_extension',
            mach_straight_arm_pulldown: 'pull_overhead_lat_extension',
            // Arka Omuz & Skapular Dış Rotasyon (Eğik yapılsa bile hedef kası Arka Omuzdur; sırt row ile çakışmaz)
            mach_face_pull: 'pull_high_face_cuban',
            db_single_arm_rear_delt_row: 'pull_rear_delt_external',
            db_rear_delt_fly: 'pull_rear_delt_external',
            db_high_pull_cuban_rotation: 'pull_high_face_cuban',
            db_quadruped_external_rotation: 'pull_quadruped_rear_fly',
            kb_halo: 'shoulder_halo_mobility',
            // Yatay Düz Göğüs İtiş
            db_bench_press: 'push_horiz_flat_chest',
            bb_bench_press: 'push_horiz_flat_chest',
            db_floor_press: 'push_horiz_flat_chest',
            bw_pushup: 'push_horiz_flat_chest',
            db_floor_press_to_bridge: 'push_horiz_flat_chest',
            // Üst Göğüs Eğimli İtiş
            db_incline_press: 'push_incline_upper_chest',
            bb_incline_bench: 'push_incline_upper_chest',
            bw_decline_pushup: 'push_incline_upper_chest',
            // Göğüs Açış (Fly) & Alt Göğüs Dips
            mach_cable_crossover: 'push_chest_fly_adduction',
            mach_pec_deck: 'push_pec_deck_iso',
            bw_dips: 'push_dip_lower_chest',
            // Dikey Omuz İtiş & Ön Omuz Kaldırış
            db_overhead_press: 'push_vertical_shoulder',
            db_standing_overhead_press: 'push_vertical_shoulder',
            db_arnold_press: 'push_vertical_shoulder',
            bb_overhead_press: 'push_vertical_shoulder',
            kb_press: 'push_vertical_shoulder',
            db_push_press: 'push_vertical_shoulder',
            bb_push_press: 'push_vertical_shoulder',
            kneeling_plate_front_raise: 'push_front_raise_shoulder',
            // Yan Omuz Açış
            db_lateral_raise: 'push_lateral_shoulder',
            mach_cable_lateral: 'push_lateral_shoulder',
            // Lunge + Omuz Pres Hibrit Kompleksleri (Aynı seansta en fazla 1 adet!)
            db_step_back_lunge_to_knee_drive: 'lunge_overhead_press_complex',
            db_lunge_to_curl_press: 'lunge_overhead_press_complex',
            // Balistik Swing & Swing-Squat Akışları (Aynı seansta en fazla 1 adet!)
            db_swing: 'ballistic_swing_hinge',
            kb_swing: 'ballistic_swing_hinge',
            db_swing_to_goblet_squat: 'ballistic_swing_hinge'
        };

        function getExerciseAngleVector(ex) {
            if (!ex) return '';
            const id = ex.id || ex.exId || '';
            if (EXERCISE_ANGLE_VECTOR_MAP[id]) return EXERCISE_ANGLE_VECTOR_MAP[id];
            return getExerciseMovementFamily(ex) || id;
        }

        const SUB31_BROAD_LOOKUP = {"chest_upper":"chest_upper","chest_mid":"chest_mid","chest_lower":"chest_lower","shoulders_front":"shoulders_front","shoulders_side":"shoulders_side","shoulders_rear":"shoulders_rear","back_lats":"back_lats","back_mid":"back_mid","traps":"traps","back_lower":"back_lower","legs_quad_outer":"legs_quad","legs_quad_inner":"legs_quad","legs_quad_mid":"legs_quad","legs_ham_curl":"legs_hamstrings","legs_ham_hinge":"legs_hamstrings","legs_ham_chain":"legs_hamstrings","legs_glutes_max":"legs_glutes","legs_glutes_med":"legs_glutes","legs_glutes_min":"legs_glutes","biceps_long":"biceps","biceps_short":"biceps","brachialis":"biceps","triceps_long":"triceps_long","triceps_lateral":"triceps_lateral","triceps_medial":"triceps_lateral","core_front":"core_front","core_obliques":"core_obliques","core_deep":"core_front","calves_gastroc":"legs_calves","calves_soleus":"legs_calves","calves_tibialis":"legs_calves"};
        function getExercisePrimaryMuscleKeys(ex) {
            if (!ex) return [];
            const anat = getExerciseAnatomy(ex);
            if (anat && Array.isArray(anat.primarySubKeys) && anat.primarySubKeys.length > 0) {
                const mapped = new Set();
                anat.primarySubKeys.forEach(k => {
                    if (k === 'traps') mapped.add('traps');
                    if (SUB31_BROAD_LOOKUP[k]) mapped.add(SUB31_BROAD_LOOKUP[k]);
                    else mapped.add(k);
                });
                return Array.from(mapped);
            }
            const rawPrimaryText = (Number(ex && ex.adminEditedAt) > 0)
                ? ((anat && anat.primary) ? anat.primary : (ex.muscle || ''))
                : `${ex.muscle || ''} ${(anat && anat.primary) ? anat.primary : ''}`;
            const pText = rawPrimaryText.toLocaleLowerCase('tr-TR');
            const keys = new Set();
            if (/kanat|latissimus|sırt geniş/.test(pText)) keys.add('back_lats');
            if (/orta sırt|kürek|rhomboid|sırt kalın/.test(pText)) keys.add('back_mid');
            if (/trapez|üst sırt|boyun kökü/.test(pText)) keys.add('traps');
            if (/arka omuz|posterior deltoid/.test(pText)) keys.add('shoulders_rear');
            if (/yan omuz|lateral deltoid/.test(pText)) keys.add('shoulders_side');
            if (/ön omuz|anterior deltoid/.test(pText)) keys.add('shoulders_front');
            if (/orta göğüs|iç göğüs/.test(pText)) keys.add('chest_mid');
            if (/üst göğüs/.test(pText)) keys.add('chest_upper');
            if (/alt göğüs/.test(pText)) keys.add('chest_lower');
            if (/biceps|pazı|dış kol/.test(pText)) keys.add('biceps');
            if (/(?:triceps|arka kol)[^,.;]*(?:iç|uzun)|(?:iç|uzun)[^,.;]*(?:triceps|arka kol)/.test(pText)) keys.add('triceps_long');
            if (/triceps dış|triceps alt|yan baş/.test(pText) || (/triceps|arka kol/.test(pText) && !/iç|uzun/.test(pText))) keys.add('triceps_lateral');
            if (/ön bacak|quad/.test(pText)) keys.add('legs_quad');
            if (/arka bacak|hamstring/.test(pText)) keys.add('legs_hamstrings');
            if (/kalça|glute/.test(pText)) keys.add('legs_glutes');
            if (/kalf|baldır/.test(pText)) keys.add('legs_calves');
            if (/ön karın|alt karın|derin iç karın|korse/.test(pText)) keys.add('core_front');
            if (/yan karın|oblik|simit|dönüş/.test(pText)) keys.add('core_obliques');
            if (!Array.from(keys).some(k => k.startsWith('chest_')) && /\bgöğüs\b|chest|pectoral/.test(pText)) keys.add('chest_mid');
            if (!Array.from(keys).some(k => k.startsWith('shoulders_')) && /\bomuz\b|deltoid/.test(pText)) keys.add('shoulders_front');
            if (!Array.from(keys).some(k => k.startsWith('back_')) && /\bsırt\b/.test(pText)) keys.add('back_mid');
            if (!Array.from(keys).some(k => k.startsWith('core_')) && /\bkarın\b|\bcore\b|merkez/.test(pText)) keys.add('core_front');
            if (keys.size === 0 && anat && anat.subKey) {
                keys.add(anat.subKey);
            }
            return Array.from(keys);
        }

        function calculateExerciseMuscleOverlap(exA, exB) {
            if (!exA || !exB) return { primaryOverlap: 0, totalOverlap: 0, sameAngle: false, bothUnsupportedBackRow: false };
            const primA = getExercisePrimaryMuscleKeys(exA);
            const primB = getExercisePrimaryMuscleKeys(exB);
            let primInter = 0;
            primA.forEach(k => { if (primB.includes(k)) primInter++; });
            const minPrimLen = Math.min(primA.length, primB.length);
            const maxPrimLen = Math.max(primA.length, primB.length);
            // En küçük küme kapsama ve Dice ortalaması ile gerçek birincil kas örtüşme oranı
            const containment = minPrimLen > 0 ? (primInter / minPrimLen) : 0;
            const jaccard = (primA.length + primB.length - primInter) > 0 ? (primInter / (primA.length + primB.length - primInter)) : 0;
            const primaryOverlap = maxPrimLen > 0 ? ((containment * 0.6) + (jaccard * 0.4)) : 0;

            const allA = getExerciseCoveredSubKeys(exA);
            const allB = getExerciseCoveredSubKeys(exB);
            let allInter = 0;
            allA.forEach(k => { if (allB.includes(k)) allInter++; });
            const totalUnion = new Set([...allA, ...allB]).size;
            const totalOverlap = totalUnion > 0 ? (allInter / totalUnion) : 0;

            const vecA = getExerciseAngleVector(exA);
            const vecB = getExerciseAngleVector(exB);
            const sameAngle = Boolean(vecA && vecB && vecA === vecB);
            const bothUnsupportedBackRow = (vecA === 'pull_hinge_unsupported_back' && vecB === 'pull_hinge_unsupported_back');

            return {
                primaryOverlap,
                totalOverlap,
                sameAngle,
                angleVector: sameAngle ? vecA : '',
                bothUnsupportedBackRow
            };
        }

        function hasBiomechAngleAndMuscleConflict(candidateEx, existingList) {
            if (!candidateEx || !Array.isArray(existingList) || existingList.length === 0) return false;
            const SINGLE_PER_SESSION_ANGLES = new Set([
                'pull_hinge_unsupported_back',
                'pull_horiz_supported_back',
                'pull_vertical_back',
                'pull_overhead_lat_extension',
                'lunge_overhead_press_complex',
                'ballistic_swing_hinge',
                'push_horiz_flat_chest',
                'push_incline_upper_chest',
                'push_vertical_shoulder',
                'push_lateral_shoulder'
            ]);
            for (let i = 0; i < existingList.length; i++) {
                const other = existingList[i];
                if (!other || other.id === candidateEx.id) continue;
                const ov = calculateExerciseMuscleOverlap(candidateEx, other);
                // 1. İki desteksiz eğik sırt çekişi (örn. Barbell Row + Rotasyonel Gorilla Row / Gorilla Row) aynı seansta ASLA bulunamaz
                if (ov.bothUnsupportedBackRow) return true;
                // 2. Aynı açı vektörü seans başına tekil tanımlanmışsa (örn. iki destekli yatay row veya iki Lunge+Press kompleksi veya iki Swing) engelle
                if (ov.sameAngle && SINGLE_PER_SESSION_ANGLES.has(ov.angleVector)) return true;
                // 3. Aynı açı vektöründe olup birincil kas örtüşmesi >= %70 olan hareketler aynı seansta bulunamaz
                if (ov.sameAngle && ov.primaryOverlap >= 0.70) return true;
            }
            return false;
        }
        window.getExerciseAngleVector = getExerciseAngleVector;
        window.calculateExerciseMuscleOverlap = calculateExerciseMuscleOverlap;
        window.hasBiomechAngleAndMuscleConflict = hasBiomechAngleAndMuscleConflict;

        // ==================== KATMAN 4: EVRENSEL BİYOMEKANİK PROFİL, SÜPERSET EŞLEŞTİRME & AKADEMİK BLOK MOTORU ====================
        function getExerciseBiomechOrderProfile(ex) {
            if (!ex) {
                return {
                    tier: 3, subPriority: 40, majorGroup: 'other', axialLoad: 0, gripLoad: 0,
                    posture: 'standing', stationGroup: 'free_db_kb', metricMode: 'reps',
                    isCardioLike: false, isBurnout: false, isUnilateral: false, isPower: false
                };
            }
            const idLow = String(ex.id || ex.exId || '').toLowerCase();
            const nameLow = String(ex.name || '').toLowerCase();
            const eq = String(ex.equipment || 'bodyweight').toLowerCase();
            const fam = (typeof getExerciseMovementFamily === 'function') ? getExerciseMovementFamily(ex) : '';
            const effCat = (typeof getEffectiveExerciseCategory === 'function') ? getEffectiveExerciseCategory(ex) : (ex.category || '');
            const pk = (typeof getExercisePrimaryMuscleKeys === 'function') ? getExercisePrimaryMuscleKeys(ex) : [];
            const metricMode = (typeof getExerciseMetricMode === 'function')
                ? getExerciseMetricMode(ex)
                : (ex.isCardioMinutes ? 'cardio_min' : (ex.isTimeBased ? 'time_sec' : 'reps'));

            const isBurnout = Boolean(ex.isBurnout || /burnout|t[üu]keni[şs]|shrug_burnout/i.test(`${idLow} ${nameLow}`));
            const isStrengthMovementName = /lunge|squat|press|row|deadlift|rdl|curl|raise|fly|bridge|thrust|extension|pullup|chinup|pulldown|dips|pushup/.test(idLow);
            const isCardioLike = (
                effCat === 'conditioning' || effCat === 'cardio' ||
                ex.category === 'conditioning' || ex.category === 'cardio' ||
                /^cond_|jumping_jack|high_knees|mountain_climber|skater_hops|skater_jumps|lateral_shuffle|squat_thrust|burpee|jump_rope|plank_jacks/.test(idLow) ||
                (!isStrengthMovementName && /\b(walking|running)\b/.test(idLow.replace(/_/g, ' ')))
            );
            const isCore = !isCardioLike && (
                effCat === 'core' || ex.category === 'core' || fam === 'loaded_carry' ||
                /plank|hollow_body|dead_bug|crunch|leg_overs|knee_tucks|heel_touches|russian_twist|woodchopper|plate_chop|plate_twist|toe_touch|toe_reach|twist_situp|bear_plank|windmill|turkish_getup|hanging_knee|hanging_leg/.test(idLow) ||
                (pk.length > 0 && pk.every(k => k.startsWith('core_')))
            );
            const isUnilateral = /single_arm|single_leg|one_arm|unilateral|bulgarian|lunge|split_squat|saw_row|suitcase|step_up|windmill|turkish|seesaw/.test(idLow);
            const isPower = /hang_power_clean|power_clean|clean_and_press|split_clean_push_press|hang_clean_to_squat|snatch|push_press|bb_thruster|kb_thruster|db_thruster/.test(idLow);
            const isChestBridgePress = idLow === 'db_glute_bridge_chest_press';
            const isPulloverIso = idLow === 'db_pullover';
            const isFacePull = idLow === 'mach_face_pull' || idLow === 'rb_face_pull';

            let majorGroup = 'other';
            if (isCardioLike) majorGroup = 'cardio';
            else if (isChestBridgePress) majorGroup = 'chest';
            else if (isCore && fam !== 'loaded_carry') majorGroup = 'core';
            else if (fam === 'loaded_carry') majorGroup = 'carry';
            else if (pk.some(k => k.startsWith('chest_'))) majorGroup = 'chest';
            else if (pk.some(k => k === 'back_lats' || k === 'back_mid')) majorGroup = 'back';
            else if (pk.some(k => k.startsWith('legs_quad'))) majorGroup = 'legs_quad';
            else if (pk.some(k => k.startsWith('legs_ham'))) majorGroup = 'legs_hinge';
            else if (pk.some(k => k.startsWith('legs_glute'))) majorGroup = 'legs_glute';
            else if (pk.some(k => k.startsWith('calves') || k.startsWith('legs_calv'))) majorGroup = 'calves';
            else if (pk.some(k => k.startsWith('shoulders_'))) majorGroup = 'shoulders';
            else if (pk.some(k => k === 'biceps' || k.startsWith('biceps') || k === 'brachialis')) majorGroup = 'biceps';
            else if (pk.some(k => k.startsWith('triceps_'))) majorGroup = 'triceps';
            else if (pk.some(k => k === 'traps')) majorGroup = 'traps';
            else if (effCat === 'push') majorGroup = 'chest';
            else if (effCat === 'pull') majorGroup = 'back';
            else if (effCat === 'legs_quad') majorGroup = 'legs_quad';
            else if (effCat === 'legs_hinge') majorGroup = 'legs_hinge';
            else if (effCat === 'core') majorGroup = 'core';

            let axialLoad = 0;
            if (idLow === 'db_chest_supported_row' || idLow === 'mach_cable_row' || idLow === 'rb_seated_row' || idLow === 'bw_hip_bridge' || idLow === 'bw_glute_bridge' || idLow === 'bb_hip_thrust' || isChestBridgePress || isPulloverIso) {
                axialLoad = 0;
            } else if (/deadlift|rdl|bent_over_row|pendlay_row|gorilla_row|zercher_squat|back_squat|good_morning|bb_overhead_press|bb_push_press|bb_thruster|kb_turkish_getup|kb_windmill|swing|snatch|hang_power_clean/.test(idLow) || fam === 'barbell_hinge_row' || fam === 'hip_hinge_rdl_deadlift' || fam === 'ballistic_hip_hinge') {
                axialLoad = (idLow === 'db_single_leg_rdl') ? 1 : 2;
            } else if (/front_squat|goblet_squat|bulgarian_squat|db_overhead_press|db_standing_overhead_press|db_push_press|db_thruster|kb_thruster|db_clean_and_press|db_split_clean_push_press|db_hang_clean_to_squat|db_arnold_press|kb_press|bb_landmine_squat_press|mb_banded_squat|db_plate_squat_halo|kb_clean/.test(idLow) || fam === 'loaded_carry') {
                axialLoad = 1;
            }

            let gripLoad = 0;
            if (eq === 'bodyweight' && !/pullup|chinup|hanging|inverted_row/.test(idLow)) {
                gripLoad = 0;
            } else if (eq === 'machine' && /leg_press|leg_extension|leg_curl|pec_deck|calf|abductor|adductor|decline_chest_press/.test(idLow)) {
                gripLoad = 0;
            } else if (/farmers_walk|suitcase_carry|waiters_carry|cross_body_carry|deadlift|rdl|pullup|chinup|hanging_knee|hanging_leg|bent_over_row|pendlay_row|gorilla_row|saw_row|shrug|clean|snatch|swing|manmaker|renegade/.test(idLow)) {
                gripLoad = 2;
            } else if (/row|lat_pulldown|pulldown|lunge|bulgarian|split_squat|curl|carry|face_pull/.test(idLow) && eq !== 'bodyweight') {
                gripLoad = 1;
            }

            let posture = 'standing';
            if (/bench_press|incline_bench|incline_press|close_grip_bench|skullcrusher|pec_deck|pullover|floor_press|glute_bridge|hip_bridge|hip_thrust|dead_bug|hollow_body|crunch|leg_raise|toe_touch|russian_twist|heel_touches|leg_overs|knee_tucks|twist_situp|toe_reach|incline_curl/.test(idLow) || isChestBridgePress) {
                posture = 'floor_supine';
            } else if (/pushup|plank|mountain_climber|renegade|bear_plank|bear_crawl|inchworm|burpee|hyperextension|superman|quadruped|bird_dog|prone_y/.test(idLow)) {
                posture = 'floor_prone';
            } else if (/half_kneeling|kneeling|clamshell/.test(idLow)) {
                posture = 'kneeling';
            } else if (/chest_supported|cable_row|seated_row|lat_pulldown|leg_extension|leg_curl|leg_press|bench_dips/.test(idLow)) {
                posture = 'seated_or_supported';
            }

            const reqList = typeof getExerciseRequiredEquipments === 'function' ? getExerciseRequiredEquipments(ex) : [eq];
            let stationGroup = 'free_db_kb';
            if (eq === 'machine') stationGroup = 'machine';
            else if (eq === 'barbell' || reqList.includes('barbell')) stationGroup = 'barbell';
            else if (/pullup|chinup|hanging_knee|hanging_leg|bw_dips/.test(idLow)) stationGroup = 'rack_bar';
            else if (eq === 'resistance_band' || eq === 'mini_band') stationGroup = 'band';
            else if (eq === 'bodyweight') stationGroup = 'floor_bw';

            let tier = 3;
            if (isBurnout) {
                tier = 5;
            } else if (isCardioLike || isCore || fam === 'loaded_carry') {
                tier = 4;
            } else if (isPower) {
                tier = 1;
            } else if (isChestBridgePress) {
                tier = 2;
            } else if (isFacePull || isPulloverIso || idLow === 'bw_prone_y_raise' || idLow === 'bw_superman_pull') {
                tier = 3;
            } else if (ex.isComplex) {
                tier = 2;
            } else if (ex.mechanic === 'isolation' || /curl|extension|skullcrusher|kickback|pushdown|crossover|pec_deck|lateral_raise|front_raise|rear_delt_fly|external_rotation|shrug|clamshell|monster_walk|calf|tibialis|sissy_squat|halo|heel_touches/.test(idLow)) {
                tier = 3;
            } else if (ex.mechanic === 'compound' && !isUnilateral && (
                eq === 'barbell' ||
                axialLoad >= 2 ||
                /bench_press|incline_bench|overhead_press|back_squat|front_squat|deadlift|rdl|hip_thrust|pullup|chinup|lat_pulldown|bent_over_row|pendlay_row|t_bar_row|leg_press/.test(idLow)
            )) {
                tier = 1;
            } else if (ex.mechanic === 'compound' && isUnilateral && /rdl|deadlift/.test(idLow) && axialLoad >= 1) {
                tier = 2;
            } else if (ex.mechanic === 'compound') {
                tier = 2;
            } else {
                tier = 3;
            }

            let subPriority = 50;
            if (tier === 1) {
                if (isPower) subPriority = 190;
                else if (/back_squat|front_squat|zercher_squat|deadlift/.test(idLow)) subPriority = 175;
                else if (/bb_bench_press|bb_incline_bench|bb_overhead_press|bw_pullup|bw_chinup/.test(idLow)) subPriority = 160;
                else if (/rdl|bent_over_row|pendlay_row|swing/.test(idLow)) subPriority = 150;
                else if (eq === 'barbell') subPriority = 145;
                else subPriority = 135;
            } else if (tier === 2) {
                if (/goblet_squat|banded_squat|bench_press|incline_press|close_grip_bench|decline_chest_press|glute_bridge_chest_press|saw_row|chest_supported_row|cable_row|seated_row|dips|classic_pushup/.test(idLow) && !isUnilateral) subPriority = 115;
                else if (ex.isComplex) subPriority = 105;
                else if (isUnilateral) subPriority = 95;
                else subPriority = 100;
            } else if (tier === 3) {
                if (majorGroup === 'traps') subPriority = 10;
                else if (majorGroup === 'calves') subPriority = 20;
                else if (idLow === 'mb_external_rotation' || idLow === 'kb_halo' || idLow === 'bw_prone_y_raise') subPriority = 32;
                else if (isFacePull || idLow === 'db_rear_delt_fly') subPriority = 38;
                else if (majorGroup === 'biceps' || majorGroup === 'triceps') subPriority = 48;
                else if (idLow === 'db_lateral_raise' || idLow === 'kneeling_plate_front_raise' || idLow === 'mach_cable_lateral') subPriority = 55;
                else subPriority = 65;
            } else if (tier === 4) {
                if (idLow === 'kb_turkish_getup' || idLow === 'kb_windmill') subPriority = 35;
                else if (fam === 'loaded_carry') subPriority = 30;
                else if (isCore && !isCardioLike && metricMode !== 'time_sec') subPriority = 22;
                else if (isCore && !isCardioLike && metricMode === 'time_sec') subPriority = 16;
                else subPriority = 8;
            } else {
                subPriority = 1;
            }

            return {
                tier, subPriority, majorGroup, axialLoad, gripLoad, posture,
                stationGroup, metricMode, isCardioLike, isBurnout, isUnilateral, isPower
            };
        }

        function isSpinalAxialLoadedExercise(ex) {
            return getExerciseBiomechOrderProfile(ex).axialLoad >= 2;
        }

        function isBurnoutOrFinisherExercise(ex) {
            if (!ex) return false;
            const idName = `${ex.id || ''} ${ex.name || ''}`;
            return Boolean(ex.isBurnout || /burnout|t[üu]keni[şs]|shrug_burnout/i.test(idName));
        }

        function isRealBackPullExercise(ex) {
            if (!ex) return false;
            if (ex.id === 'db_dumbbell_shrug_burnout' || ex.id === 'db_farmers_walk') return false;
            if (isBurnoutOrFinisherExercise(ex)) return false;
            const effCat = (typeof getEffectiveExerciseCategory === 'function') ? getEffectiveExerciseCategory(ex) : ex.category;
            if (effCat !== 'pull' && ex.category !== 'pull') return false;
            const anat = (typeof getExerciseAnatomy === 'function') ? getExerciseAnatomy(ex) : null;
            const p31 = (anat && Array.isArray(anat.primarySubKeys) && anat.primarySubKeys.length > 0)
                ? anat.primarySubKeys
                : (typeof getExercisePrimaryMuscleKeys === 'function' ? getExercisePrimaryMuscleKeys(ex) : []);
            if (!Array.isArray(p31) || p31.length === 0) return false;
            return p31.some(k => k === 'back_lats' || k === 'back_mid');
        }

        function getExerciseOrderTier(ex, rawStyle = 'superset') {
            const style = normalizeLegacyWorkoutStyle(rawStyle);
            const prof = getExerciseBiomechOrderProfile(ex);
            if (!ex) return 3;
            if (prof.isBurnout) return 5;
            const isFlowOrCondMode = style === 'complex' || style === 'flow';
            if (isFlowOrCondMode && prof.isCardioLike) return 2;
            return prof.tier;
        }

        function hasSynergistPreExhaustionViolation(earlierEx, laterEx, style = 'superset') {
            if (!earlierEx || !laterEx) return false;
            const normStyle = normalizeLegacyWorkoutStyle(style);
            const t1 = getExerciseOrderTier(earlierEx, normStyle);
            const t2 = getExerciseOrderTier(laterEx, normStyle);
            if (t1 >= 3 && t2 <= 2) return true;
            if (isBurnoutOrFinisherExercise(earlierEx) && t2 <= 4) return true;
            if (t1 > t2 && t1 >= 4) return true;

            const getPk = (e) => {
                const anat = (typeof getExerciseAnatomy === 'function') ? getExerciseAnatomy(e) : null;
                const a = (anat && Array.isArray(anat.primarySubKeys)) ? anat.primarySubKeys : [];
                const b = (typeof getExercisePrimaryMuscleKeys === 'function') ? getExercisePrimaryMuscleKeys(e) : [];
                return Array.from(new Set([...a, ...b]));
            };
            const pk1 = getPk(earlierEx);
            const pk2 = getPk(laterEx);
            const fam1 = getExerciseMovementFamily(earlierEx);
            const prof1 = getExerciseBiomechOrderProfile(earlierEx);
            const prof2 = getExerciseBiomechOrderProfile(laterEx);

            if (t1 >= 3 && pk1.some(k => k === 'traps') && t2 <= 3 && !pk2.includes('traps')) {
                return true;
            }
            if (prof1.majorGroup === 'calves' && t2 <= 3 && prof2.majorGroup !== 'calves' && prof2.majorGroup !== 'traps') {
                return true;
            }
            if (t1 >= 3 && pk1.some(k => k.startsWith('triceps_'))) {
                if (t2 <= 2 && pk2.some(k => k.startsWith('chest_') || k === 'shoulders_front')) return true;
            }
            if (t1 >= 3 && pk1.some(k => k === 'shoulders_front' || k === 'shoulders_side')) {
                if (t2 <= 2 && pk2.some(k => k.startsWith('chest_') || k === 'shoulders_front')) return true;
            }
            if (t1 >= 3 && pk1.some(k => k.startsWith('chest_'))) {
                if (t2 <= 2 && pk2.some(k => k.startsWith('chest_') || k === 'shoulders_front')) return true;
            }
            if (t1 >= 3 && pk1.some(k => k === 'shoulders_rear')) {
                if (t2 <= 2) return true;
            }
            if ((t1 >= 3 && pk1.some(k => k === 'biceps' || k.startsWith('biceps') || k === 'brachialis')) || fam1 === 'loaded_carry') {
                if (t2 <= 2 && pk2.some(k => k === 'back_lats' || k === 'back_mid' || k.startsWith('legs_ham'))) return true;
            }
            if (pk1.some(k => k.startsWith('core_') || k === 'back_lower')) {
                if ((prof2.tier <= 2 && prof2.axialLoad >= 2) || ((t1 >= 3 || pk1.some(k => k.startsWith('core_'))) && t2 <= 2 && pk2.some(k => k === 'shoulders_front'))) return true;
            }
            if (t1 >= 3 && pk1.some(k => k.startsWith('legs_quad') || k.startsWith('legs_glute') || k.startsWith('legs_ham') || k.startsWith('calves'))) {
                if (t2 <= 2 && pk2.some(k => k.startsWith('legs_'))) return true;
            }
            return false;
        }

        function getCompoundBiomechanicalPriority(ex) {
            return getExerciseBiomechOrderProfile(ex).subPriority;
        }

        function _isFloorPosture(posture) {
            return posture === 'floor_supine' || posture === 'floor_prone';
        }

        function _sequencePhaseWithSpacing(phaseItems) {
            if (!Array.isArray(phaseItems) || phaseItems.length <= 1) return Array.isArray(phaseItems) ? [...phaseItems] : [];
            const sorted = [...phaseItems].sort((a, b) => {
                const pa = getExerciseBiomechOrderProfile(a);
                const pb = getExerciseBiomechOrderProfile(b);
                if (pa.tier !== pb.tier) return pa.tier - pb.tier;
                if (pa.tier === 2 && pa.isUnilateral !== pb.isUnilateral) return pa.isUnilateral ? 1 : -1;
                return pb.subPriority - pa.subPriority;
            });
            // Within same tier, stagger axialLoad>=2, gripLoad>=2, and reduce floor/stand switches.
            const remaining = sorted;
            const out = [];
            while (remaining.length > 0) {
                if (out.length === 0) {
                    out.push(remaining.shift());
                    continue;
                }
                const prev = out[out.length - 1];
                const prevProf = getExerciseBiomechOrderProfile(prev);
                const curTier = getExerciseBiomechOrderProfile(remaining[0]).tier;
                const sameTierLimit = remaining.findIndex(x => {
                    const xp = getExerciseBiomechOrderProfile(x);
                    if (xp.tier !== curTier) return true;
                    if (curTier === 2 && xp.isUnilateral !== getExerciseBiomechOrderProfile(remaining[0]).isUnilateral) return true;
                    return false;
                });
                const candidateEnd = sameTierLimit === -1 ? remaining.length : sameTierLimit;
                if (candidateEnd <= 1) {
                    out.push(remaining.shift());
                    continue;
                }
                let bestIdx = 0;
                let bestPen = Infinity;
                for (let i = 0; i < candidateEnd; i++) {
                    const cand = remaining[i];
                    const cp = getExerciseBiomechOrderProfile(cand);
                    let pen = i * 3;
                    if (prevProf.axialLoad >= 2 && cp.axialLoad >= 2) pen += 60;
                    if (prevProf.gripLoad >= 2 && cp.gripLoad >= 2) pen += 45;
                    if (_isFloorPosture(prevProf.posture) !== _isFloorPosture(cp.posture)) pen += 12;
                    if (prevProf.majorGroup === cp.majorGroup && prevProf.majorGroup !== 'core') pen += 20;
                    if (curTier === 3 && (cp.majorGroup === 'calves' || cp.majorGroup === 'traps') && i > 0) pen += 80;
                    // Never allow putting a synergist pre-exhaustion violation ahead
                    if (remaining.slice(0, candidateEnd).some((o, oi) => oi !== i && hasSynergistPreExhaustionViolation(cand, o))) {
                        pen += 500;
                    }
                    if (pen < bestPen) {
                        bestPen = pen;
                        bestIdx = i;
                    }
                }
                out.push(remaining.splice(bestIdx, 1)[0]);
            }
            return out;
        }

        function enforceUniversalBiomechanicalOrder(exercises, rawStyle = 'superset') {
            const style = normalizeLegacyWorkoutStyle(rawStyle);
            if (!Array.isArray(exercises) || exercises.length <= 1) return Array.isArray(exercises) ? [...exercises] : [];
            if (style === 'complex' || style === 'flow') {
                const nonBurnout = exercises.filter(e => !isBurnoutOrFinisherExercise(e));
                const burnouts = exercises.filter(e => isBurnoutOrFinisherExercise(e));
                return [...nonBurnout, ...burnouts];
            }
            const phase1 = [];
            const phase2 = [];
            const phase3 = [];
            const phase4 = [];
            exercises.forEach(ex => {
                if (!ex) return;
                const tier = getExerciseOrderTier(ex, style);
                if (tier <= 2) phase1.push(ex);
                else if (tier === 3) phase2.push(ex);
                else if (tier === 4) phase3.push(ex);
                else phase4.push(ex);
            });

            const orderedP1 = _sequencePhaseWithSpacing(phase1);
            const orderedP2 = [...phase2].sort((a, b) => getExerciseBiomechOrderProfile(b).subPriority - getExerciseBiomechOrderProfile(a).subPriority);
            const orderedP3 = [...phase3].sort((a, b) => getExerciseBiomechOrderProfile(b).subPriority - getExerciseBiomechOrderProfile(a).subPriority);

            for (let pass = 0; pass < orderedP1.length; pass++) {
                let changed = false;
                for (let i = 0; i < orderedP1.length; i++) {
                    for (let j = i + 1; j < orderedP1.length; j++) {
                        if (hasSynergistPreExhaustionViolation(orderedP1[i], orderedP1[j], style)
                            && !hasSynergistPreExhaustionViolation(orderedP1[j], orderedP1[i], style)) {
                            const [moved] = orderedP1.splice(j, 1);
                            orderedP1.splice(i, 0, moved);
                            changed = true;
                            break;
                        }
                    }
                    if (changed) break;
                }
                if (!changed) break;
            }
            return [...orderedP1, ...orderedP2, ...orderedP3, ...phase4];
        }

        // Katı 12 Kurallı Biyomekanik Süperset Geçerlilik Kapısı (Kullanıcı Kararı A1)
        function isSupersetPairValid(exA, exB) {
            if (!exA || !exB) return false;
            if (exA.id && exB.id && exA.id === exB.id) return false;
            if (isBurnoutOrFinisherExercise(exA) || isBurnoutOrFinisherExercise(exB)) return false;

            const famA = getExerciseMovementFamily(exA);
            const famB = getExerciseMovementFamily(exB);
            // 1. Aynı hareket ailesi yasak
            if (famA && famB && famA === famB) return false;

            const pA = getExerciseBiomechOrderProfile(exA);
            const pB = getExerciseBiomechOrderProfile(exB);

            // 2. Çift yüksek omurga/aksiyel yük yasak
            if (pA.axialLoad >= 2 && pB.axialLoad >= 2) return false;

            // 3. Çift ağır kavrama yasak
            if (pA.gripLoad >= 2 && pB.gripLoad >= 2) return false;

            // 4. Çift barbell istasyon çatışması yasak
            if (pA.stationGroup === 'barbell' && pB.stationGroup === 'barbell') return false;

            // 5. Makine + serbest ağırlık/barbell/kettlebell/bant çatışması yasak (makine+makine ve makine+vücut serbest)
            const conflictsMachine = (m, other) => (m === 'machine' && (other === 'barbell' || other === 'free_db_kb' || other === 'band'));
            if (conflictsMachine(pA.stationGroup, pB.stationGroup) || conflictsMachine(pB.stationGroup, pA.stationGroup)) return false;

            // 6. Süre / tekrar / dakika modu uyuşmazlığı yasak
            if (pA.metricMode !== pB.metricMode) return false;

            // 7. Kardiyo benzeri + kuvvet karışımı yasak
            if (pA.isCardioLike !== pB.isCardioLike) return false;

            const anatA = getExerciseAnatomy(exA);
            const anatB = getExerciseAnatomy(exB);
            const subA31 = (anatA && Array.isArray(anatA.primarySubKeys) && anatA.primarySubKeys.length > 0)
                ? anatA.primarySubKeys
                : (typeof getExercisePrimaryMuscleKeys === 'function' ? getExercisePrimaryMuscleKeys(exA) : []);
            const subB31 = (anatB && Array.isArray(anatB.primarySubKeys) && anatB.primarySubKeys.length > 0)
                ? anatB.primarySubKeys
                : (typeof getExercisePrimaryMuscleKeys === 'function' ? getExercisePrimaryMuscleKeys(exB) : []);

            // 8. Aynı birincil alt kas kesişimi yasak (örn. iki göğüs açışı, iki arka bacak/kalça hareketi)
            if (subA31.length > 0 && subB31.length > 0 && subA31.some(k => subB31.includes(k))) return false;

            // 9. Aynı ana kas grubu yasak (istisna: çakışmayan karın alt bölgeleri zaten kural 8'i geçer)
            if (pA.majorGroup === pB.majorGroup && pA.majorGroup !== 'core' && pA.majorGroup !== 'other' && pA.majorGroup !== 'cardio') {
                return false;
            }

            // 10. Çift ağır bileşik bacak, çift ağır bileşik itiş veya çift ağır bileşik çekiş yasak
            const isLegGroup = (g) => g === 'legs_quad' || g === 'legs_hinge' || g === 'legs_glute';
            if (isLegGroup(pA.majorGroup) && isLegGroup(pB.majorGroup) && pA.tier <= 2 && pB.tier <= 2) return false;

            const catA = getEffectiveExerciseCategory(exA);
            const catB = getEffectiveExerciseCategory(exB);
            const isHeavyCompoundPull = (e, c) => (c === 'pull' || /back|lat|row|pull/.test(e.category || '')) && e.mechanic === 'compound' && getExerciseBiomechOrderProfile(e).tier <= 2;
            const isHeavyCompoundPush = (e, c) => (c === 'push' || /push|press|chest/.test(e.category || '')) && e.mechanic === 'compound' && getExerciseBiomechOrderProfile(e).tier <= 2;
            if (isHeavyCompoundPull(exA, catA) && isHeavyCompoundPull(exB, catB)) return false;
            if (isHeavyCompoundPush(exA, catA) && isHeavyCompoundPush(exB, catB)) return false;

            // 11. Sinerjist ön-yorgunluk ve Core + Ağır Bileşik (T1/T2) yasak
            if ((pA.majorGroup === 'core' || pA.majorGroup === 'carry') && pB.tier <= 2) return false;
            if ((pB.majorGroup === 'core' || pB.majorGroup === 'carry') && pA.tier <= 2) return false;
            if (Math.abs(pA.tier - pB.tier) >= 2 && (pA.tier <= 2 || pB.tier <= 2)) return false;
            if ((pA.tier <= 2 && pB.tier >= 3 && hasSynergistPreExhaustionViolation(exB, exA))
                || (pB.tier <= 2 && pA.tier >= 3 && hasSynergistPreExhaustionViolation(exA, exB))) {
                return false;
            }

            // 12. Yatarak/sehpa ile ayakta yüklenen ağır hareket çifti yasak
            if ((pA.posture === 'floor_supine' && pB.posture === 'standing' && pB.axialLoad >= 1)
                || (pB.posture === 'floor_supine' && pA.posture === 'standing' && pA.axialLoad >= 1)) {
                return false;
            }

            return true;
        }

        // Biyomekanik ve Nöromüsküler Süperset Uyumluluk Skoru
        function getSupersetCompatibilityScore(exA, exB) {
            if (!isSupersetPairValid(exA, exB)) return -1000;

            let score = 10;
            const catA = getEffectiveExerciseCategory(exA);
            const catB = getEffectiveExerciseCategory(exB);
            const pA = getExerciseBiomechOrderProfile(exA);
            const pB = getExerciseBiomechOrderProfile(exB);
            const anatA = getExerciseAnatomy(exA);
            const anatB = getExerciseAnatomy(exB);
            const subA = anatA ? anatA.subKey : '';
            const subB = anatB ? anatB.subKey : '';

            // 1. Antagonistik İtiş - Çekiş (Altın Standart)
            const isPushPull = (catA === 'push' && catB === 'pull') || (catA === 'pull' && catB === 'push');
            if (isPushPull) {
                score += 65;
                if ((pA.majorGroup === 'biceps' && pB.majorGroup === 'triceps') || (pB.majorGroup === 'biceps' && pA.majorGroup === 'triceps')) {
                    score += 25;
                }
            }

            // 2. Alt Vücut - Üst Vücut (PHA)
            const isLegGroup = (g) => g === 'legs_quad' || g === 'legs_hinge' || g === 'legs_glute';
            if ((isLegGroup(pA.majorGroup) && (catB === 'push' || catB === 'pull'))
                || (isLegGroup(pB.majorGroup) && (catA === 'push' || catA === 'pull'))) {
                score += 45;
            }

            // 3. Alt Vücut Antagonist İzolasyon (Quad + Hamstring)
            if ((pA.majorGroup === 'legs_quad' && pB.majorGroup === 'legs_hinge') || (pA.majorGroup === 'legs_hinge' && pB.majorGroup === 'legs_quad')) {
                if (pA.tier >= 3 && pB.tier >= 3) score += 45;
            }

            // 4. İtiş + Arka Omuz / Rotator Cuff
            if ((catA === 'push' && subB === 'shoulders_rear') || (catB === 'push' && subA === 'shoulders_rear')) {
                score += 30;
            }

            // 5. Core + Core zıt bölge uyumu
            if (pA.majorGroup === 'core' && pB.majorGroup === 'core') {
                score += 28;
            }

            // 6. İstasyon ve duruş uyumu (salon akışı)
            if (pA.stationGroup === pB.stationGroup) score += 12;
            if (pA.posture === pB.posture) score += 10;
            if (_isFloorPosture(pA.posture) !== _isFloorPosture(pB.posture)) score -= 18;
            if (pA.axialLoad >= 1 && pB.axialLoad >= 1) score -= 12;
            if (pA.tier === pB.tier) score += 8;

            return score;
        }

        function _orientSupersetPair(exA, exB) {
            const pA = getExerciseBiomechOrderProfile(exA);
            const pB = getExerciseBiomechOrderProfile(exB);
            if (pA.tier !== pB.tier) return pA.tier < pB.tier ? [exA, exB] : [exB, exA];
            if (pA.subPriority !== pB.subPriority) return pA.subPriority >= pB.subPriority ? [exA, exB] : [exB, exA];
            return [exA, exB];
        }

        function _findOptimalDisjointPairs(poolArr) {
            const n = poolArr.length;
            if (n < 2) return { pairs: [], singles: [...poolArr], totalScore: 0 };
            const scoreMat = Array.from({ length: n }, () => new Array(n).fill(-1));
            for (let i = 0; i < n; i++) {
                for (let j = i + 1; j < n; j++) {
                    if (isSupersetPairValid(poolArr[i], poolArr[j])) {
                        scoreMat[i][j] = scoreMat[j][i] = getSupersetCompatibilityScore(poolArr[i], poolArr[j]);
                    }
                }
            }
            const memo = new Map();
            const solve = (mask) => {
                if (memo.has(mask)) return memo.get(mask);
                let first = -1;
                for (let i = 0; i < n; i++) {
                    if ((mask & (1 << i)) === 0) { first = i; break; }
                }
                if (first === -1) return { count: 0, score: 0, pairs: [] };

                // Option 1: leave `first` unpaired
                let best = solve(mask | (1 << first));
                // Option 2: pair `first` with any valid available `j`
                for (let j = first + 1; j < n; j++) {
                    if ((mask & (1 << j)) !== 0 || scoreMat[first][j] < 0) continue;
                    const sub = solve(mask | (1 << first) | (1 << j));
                    const candCount = sub.count + 1;
                    const candScore = sub.score + scoreMat[first][j];
                    if (candCount > best.count || (candCount === best.count && candScore > best.score)) {
                        best = { count: candCount, score: candScore, pairs: [[first, j], ...sub.pairs] };
                    }
                }
                memo.set(mask, best);
                return best;
            };
            // Fallback greedy when a phase ever exceeds 14 items
            if (n > 14) {
                const used = new Set();
                const pairs = [];
                let totalScore = 0;
                while (true) {
                    let bi = -1, bj = -1, bs = -1;
                    for (let i = 0; i < n; i++) {
                        if (used.has(i)) continue;
                        for (let j = i + 1; j < n; j++) {
                            if (used.has(j) || scoreMat[i][j] < 0) continue;
                            if (scoreMat[i][j] > bs) { bs = scoreMat[i][j]; bi = i; bj = j; }
                        }
                    }
                    if (bi === -1) break;
                    used.add(bi); used.add(bj);
                    pairs.push(_orientSupersetPair(poolArr[bi], poolArr[bj]));
                    totalScore += bs;
                }
                const singles = poolArr.filter((_, i) => !used.has(i));
                return { pairs, singles, totalScore };
            }
            const best = solve(0);
            const used = new Set();
            const pairs = best.pairs.map(([i, j]) => {
                used.add(i); used.add(j);
                return _orientSupersetPair(poolArr[i], poolArr[j]);
            });
            pairs.sort((pa, pb) => {
                const ta = getExerciseBiomechOrderProfile(pa[0]);
                const tb = getExerciseBiomechOrderProfile(pb[0]);
                if (ta.tier !== tb.tier) return ta.tier - tb.tier;
                return tb.subPriority - ta.subPriority;
            });
            const singles = poolArr.filter((_, i) => !used.has(i));
            return { pairs, singles, totalScore: best.score };
        }

        function _spaceAndOrientUnits(units, prevTailEx = null) {
            if (!Array.isArray(units) || units.length === 0) return [];
            const remaining = [...units].sort((a, b) => {
                if (a.subPriority !== b.subPriority) return b.subPriority - a.subPriority;
                if (a.isPair !== b.isPair) return a.isPair ? -1 : 1;
                return 0;
            });
            const out = [];
            let lastEx = prevTailEx;

            const orientPairForPrev = (items, prevEx) => {
                if (!prevEx || items.length !== 2) return items;
                const pA = getExerciseBiomechOrderProfile(items[0]);
                const pB = getExerciseBiomechOrderProfile(items[1]);
                if (pA.tier !== pB.tier) return pA.tier < pB.tier ? items : [items[1], items[0]];
                const pp = getExerciseBiomechOrderProfile(prevEx);
                const cost = (first) => {
                    const pf = getExerciseBiomechOrderProfile(first);
                    let c = 0;
                    if (pp.axialLoad >= 2 && pf.axialLoad >= 2) c += 60;
                    if (pp.gripLoad >= 2 && pf.gripLoad >= 2) c += 45;
                    if (_isFloorPosture(pp.posture) !== _isFloorPosture(pf.posture)) c += 12;
                    if (pp.majorGroup === pf.majorGroup && pp.majorGroup !== 'core') c += 18;
                    return c;
                };
                return cost(items[1]) + 1 < cost(items[0]) ? [items[1], items[0]] : items;
            };

            while (remaining.length > 0) {
                if (!lastEx) {
                    const picked = remaining.shift();
                    out.push(picked);
                    lastEx = picked.items[picked.items.length - 1];
                    continue;
                }
                const pp = getExerciseBiomechOrderProfile(lastEx);
                let bestIdx = 0;
                let bestPen = Infinity;
                for (let i = 0; i < remaining.length; i++) {
                    const u = remaining[i];
                    const oriented = u.isPair ? orientPairForPrev(u.items, lastEx) : u.items;
                    const fp = getExerciseBiomechOrderProfile(oriented[0]);
                    let pen = i * 4;
                    if (pp.axialLoad >= 2 && fp.axialLoad >= 2) pen += 60;
                    if (pp.gripLoad >= 2 && fp.gripLoad >= 2) pen += 45;
                    if (_isFloorPosture(pp.posture) !== _isFloorPosture(fp.posture)) pen += 14;
                    if (pp.majorGroup === fp.majorGroup && pp.majorGroup !== 'core') pen += 20;
                    if (pen < bestPen) {
                        bestPen = pen;
                        bestIdx = i;
                    }
                }
                const chosen = remaining.splice(bestIdx, 1)[0];
                if (chosen.isPair) chosen.items = orientPairForPrev(chosen.items, lastEx);
                out.push(chosen);
                lastEx = chosen.items[chosen.items.length - 1];
            }
            return out;
        }

        function _orderPhaseBlocksWithPairs(poolArr, prevTailEx = null) {
            const match = _findOptimalDisjointPairs(poolArr);
            const units = [
                ...match.pairs.map(pair => ({
                    items: pair,
                    isPair: true,
                    tier: Math.min(getExerciseBiomechOrderProfile(pair[0]).tier, getExerciseBiomechOrderProfile(pair[1]).tier),
                    subPriority: Math.max(getExerciseBiomechOrderProfile(pair[0]).subPriority, getExerciseBiomechOrderProfile(pair[1]).subPriority)
                })),
                ...match.singles.map(ex => {
                    const p = getExerciseBiomechOrderProfile(ex);
                    return { items: [ex], isPair: false, tier: p.tier, subPriority: p.subPriority };
                })
            ];
            const orderedUnits = _spaceAndOrientUnits(units, prevTailEx);
            return { units: orderedUnits, totalPairs: match.pairs.length, totalScore: match.totalScore };
        }

        function _buildSubTierSupersetSequence(subArr, maxPairs, prevTailEx, plannedKeys, allowAnchorFirst = false) {
            if (!Array.isArray(subArr) || subArr.length === 0) return [];
            let anchorFirst = null;
            let workArr = subArr;
            if (allowAnchorFirst && subArr.length >= 3) {
                const tailCheck = _findOptimalDisjointPairs(subArr.slice(1));
                if (tailCheck.pairs.length >= 1) {
                    anchorFirst = subArr[0];
                    workArr = subArr.slice(1);
                }
            }
            const match = _findOptimalDisjointPairs(workArr);
            const chosenPairs = match.pairs.slice(0, Math.max(0, maxPairs));
            const leftoverSingles = match.pairs.slice(chosenPairs.length).flat().concat(match.singles);
            const units = [
                ...chosenPairs.map(pair => ({
                    items: pair,
                    isPair: true,
                    subPriority: Math.max(getExerciseBiomechOrderProfile(pair[0]).subPriority, getExerciseBiomechOrderProfile(pair[1]).subPriority)
                })),
                ...leftoverSingles.map(ex => ({
                    items: [ex],
                    isPair: false,
                    subPriority: getExerciseBiomechOrderProfile(ex).subPriority
                }))
            ];
            const head = anchorFirst ? [anchorFirst] : [];
            const spaced = _spaceAndOrientUnits(units, anchorFirst || prevTailEx);
            spaced.forEach(u => {
                if (u.isPair && plannedKeys) {
                    plannedKeys.add(`${u.items[0].id}__${u.items[1].id}`);
                }
            });
            return [...head, ...spaced.flatMap(u => u.items)];
        }

        // Seans içi egzersizleri akademik blok ve süperset kurallarına göre akıllıca sıralar
        function optimizeWorkoutExerciseOrderForSupersets(exercises, style) {
            const normStyle = normalizeLegacyWorkoutStyle(style);
            if (!Array.isArray(exercises) || exercises.length <= 1) return Array.isArray(exercises) ? [...exercises] : [];
            if (normStyle !== 'superset' && normStyle !== 'superset_light' && normStyle !== 'superset_intense') {
                return enforceUniversalBiomechanicalOrder(exercises, normStyle);
            }

            const baseOrdered = enforceUniversalBiomechanicalOrder(exercises, normStyle);
            const t1 = [];
            const t2Bi = [];
            const t2Uni = [];
            const p2Main = [];
            const p2Tail = [];
            const phase3 = [];
            const phase4 = [];
            baseOrdered.forEach(ex => {
                const p = getExerciseBiomechOrderProfile(ex);
                const t = getExerciseOrderTier(ex, normStyle);
                if (t === 1) t1.push(ex);
                else if (t === 2) {
                    if (p.isUnilateral) t2Uni.push(ex);
                    else t2Bi.push(ex);
                } else if (t === 3) {
                    if (p.majorGroup === 'calves' || p.majorGroup === 'traps') p2Tail.push(ex);
                    else p2Main.push(ex);
                } else if (t === 4) {
                    phase3.push(ex);
                } else {
                    phase4.push(ex);
                }
            });
            const phase1All = [...t1, ...t2Bi, ...t2Uni];

            if (normStyle === 'superset_intense') {
                const plannedKeys = new Set();
                const seqT1 = _buildSubTierSupersetSequence(t1, 99, null, plannedKeys, false);
                const seqT2Bi = _buildSubTierSupersetSequence(t2Bi, 99, seqT1[seqT1.length - 1] || null, plannedKeys, false);
                const seqT2Uni = _buildSubTierSupersetSequence(t2Uni, 99, seqT2Bi[seqT2Bi.length - 1] || seqT1[seqT1.length - 1] || null, plannedKeys, false);
                const seqP2Main = _buildSubTierSupersetSequence(p2Main, 99, seqT2Uni[seqT2Uni.length - 1] || seqT2Bi[seqT2Bi.length - 1] || seqT1[seqT1.length - 1] || null, plannedKeys, false);
                const seqP2Tail = _buildSubTierSupersetSequence(p2Tail, 99, seqP2Main[seqP2Main.length - 1] || null, plannedKeys, false);
                const seqP3 = _buildSubTierSupersetSequence(phase3, 99, seqP2Tail[seqP2Tail.length - 1] || seqP2Main[seqP2Main.length - 1] || null, plannedKeys, false);
                const res = [...seqT1, ...seqT2Bi, ...seqT2Uni, ...seqP2Main, ...seqP2Tail, ...seqP3, ...phase4];
                res._plannedPairKeys = plannedKeys;
                return res;
            }

            if (normStyle === 'superset') {
                const plannedKeys = new Set();
                // Strict tier ordering: T1 finishes before T2 begins; T2 bilateral finishes before unilateral; calves/traps stay at tail of Phase 2
                const t1Match = _findOptimalDisjointPairs(t1);
                const t2BiMatch = _findOptimalDisjointPairs(t2Bi);
                const t2UniMatch = _findOptimalDisjointPairs(t2Uni);
                const p2Match = _findOptimalDisjointPairs(p2Main);
                const p3Match = _findOptimalDisjointPairs(phase3);
                const totalSubPairs = t1Match.pairs.length + t2BiMatch.pairs.length + t2UniMatch.pairs.length + p2Match.pairs.length + p3Match.pairs.length;

                // Keep slot 0 straight only when either >= 1 pair exists without it
                const seqT1 = _buildSubTierSupersetSequence(t1, t1.length >= 4 ? 2 : 1, null, plannedKeys, totalSubPairs >= 1 && t1.length >= 3);
                const maxP1PairsLeft = Math.max(0, 2 - plannedKeys.size);
                const seqT2Bi = _buildSubTierSupersetSequence(t2Bi, maxP1PairsLeft, seqT1[seqT1.length - 1] || null, plannedKeys, false);
                const maxP1UniLeft = Math.max(0, 2 - plannedKeys.size);
                const seqT2Uni = _buildSubTierSupersetSequence(t2Uni, maxP1UniLeft, seqT2Bi[seqT2Bi.length - 1] || seqT1[seqT1.length - 1] || null, plannedKeys, false);

                // If strict sub-tiers formed 0 pairs in Phase 1 (e.g. 1 T1 + 1 T2), fall back to checking [t1+t2Bi] or [t2Bi+t2Uni] only when T1 count <= 1
                let phase1Out = [...seqT1, ...seqT2Bi, ...seqT2Uni];
                if (plannedKeys.size === 0 && t1.length <= 1 && (t1.length + t2Bi.length) >= 2) {
                    const merged = [...t1, ...t2Bi];
                    const mm = _findOptimalDisjointPairs(merged);
                    if (mm.pairs.length >= 1) {
                        phase1Out = [
                            ..._buildSubTierSupersetSequence(merged, 1, null, plannedKeys, false),
                            ...seqT2Uni
                        ];
                    }
                }
                if (plannedKeys.size === 0 && t2Bi.length <= 1 && t2Uni.length >= 1 && (t2Bi.length + t2Uni.length) >= 2) {
                    const merged2 = [...t2Bi, ...t2Uni];
                    const mm2 = _findOptimalDisjointPairs(merged2);
                    if (mm2.pairs.length >= 1) {
                        phase1Out = [
                            ...seqT1,
                            ..._buildSubTierSupersetSequence(merged2, 1, seqT1[seqT1.length - 1] || null, plannedKeys, false)
                        ];
                    }
                }
                // Cross-tier last resort: if STILL 0 pairs total (e.g., 1 T1 + 1 T2Uni + no iso/core pairs), allow Phase 1 cross-pair when t1.length <= 1
                if (plannedKeys.size === 0 && p2Match.pairs.length === 0 && p3Match.pairs.length === 0 && t1.length <= 1 && phase1All.length >= 2) {
                    const mmAll = _findOptimalDisjointPairs(phase1All);
                    if (mmAll.pairs.length >= 1) {
                        phase1Out = _buildSubTierSupersetSequence(phase1All, 1, null, plannedKeys, false);
                    }
                }

                const maxP2Pairs = plannedKeys.size < 2 ? 1 : 0;
                const seqP2Main = _buildSubTierSupersetSequence(p2Main, maxP2Pairs, phase1Out[phase1Out.length - 1] || null, plannedKeys, false);
                const maxP2Tail = plannedKeys.size < 2 ? 1 : 0;
                const seqP2Tail = _buildSubTierSupersetSequence(p2Tail, maxP2Tail, seqP2Main[seqP2Main.length - 1] || phase1Out[phase1Out.length - 1] || null, plannedKeys, false);
                const maxP3Pairs = plannedKeys.size < 2 ? 1 : 0;
                const seqP3 = _buildSubTierSupersetSequence(phase3, maxP3Pairs, seqP2Tail[seqP2Tail.length - 1] || seqP2Main[seqP2Main.length - 1] || phase1Out[phase1Out.length - 1] || null, plannedKeys, false);

                const res = [...phase1Out, ...seqP2Main, ...seqP2Tail, ...seqP3, ...phase4];
                res._plannedPairKeys = plannedKeys;
                return res;
            }

            if (normStyle === 'superset_light') {
                // Closing superset: prefer latest sub-phase (Phase 3 -> p2Tail -> p2Main -> t2Uni -> t2Bi -> t1)
                const pickClosing = (arr) => {
                    const m = _findOptimalDisjointPairs(arr);
                    if (m.pairs.length === 0) return null;
                    const pair = m.pairs[m.pairs.length - 1];
                    const rest = arr.filter(x => x !== pair[0] && x !== pair[1]);
                    return { pair, rest };
                };
                const plannedKeys = new Set();
                let res = [...phase1All, ...p2Main, ...p2Tail, ...phase3, ...phase4];
                const tryStages = [
                    { list: phase3, build: (c) => [...phase1All, ...p2Main, ...p2Tail, ...c.rest, c.pair[0], c.pair[1], ...phase4] },
                    { list: p2Tail, build: (c) => [...phase1All, ...p2Main, ...c.rest, c.pair[0], c.pair[1], ...phase3, ...phase4] },
                    { list: p2Main, build: (c) => [...phase1All, ...c.rest, c.pair[0], c.pair[1], ...p2Tail, ...phase3, ...phase4] },
                    { list: t2Uni, build: (c) => [...t1, ...t2Bi, ...c.rest, c.pair[0], c.pair[1], ...p2Main, ...p2Tail, ...phase3, ...phase4] },
                    { list: t2Bi, build: (c) => [...t1, ...c.rest, c.pair[0], c.pair[1], ...t2Uni, ...p2Main, ...p2Tail, ...phase3, ...phase4] },
                    { list: t1.length >= 3 ? t1.slice(1) : t1, build: (c) => [...(t1.length >= 3 ? [t1[0]] : []), ...c.rest, c.pair[0], c.pair[1], ...t2Bi, ...t2Uni, ...p2Main, ...p2Tail, ...phase3, ...phase4] }
                ];
                let found = false;
                for (const st of tryStages) {
                    const c = pickClosing(st.list);
                    if (c) {
                        plannedKeys.add(`${c.pair[0].id}__${c.pair[1].id}`);
                        res = st.build(c);
                        found = true;
                        break;
                    }
                }
                if (!found && t1.length <= 1 && (t1.length + t2Bi.length) >= 2) {
                    const c = pickClosing([...t1, ...t2Bi]);
                    if (c) {
                        plannedKeys.add(`${c.pair[0].id}__${c.pair[1].id}`);
                        res = [...c.rest, c.pair[0], c.pair[1], ...t2Uni, ...p2Main, ...p2Tail, ...phase3, ...phase4];
                    }
                }
                res._plannedPairKeys = plannedKeys;
                return res;
            }

            return baseOrdered;
        }

        function evaluateWorkoutOrderMetrics(exercises, rawStyle = 'superset') {
            const list = Array.isArray(exercises) ? exercises.filter(Boolean) : [];
            const style = normalizeLegacyWorkoutStyle(rawStyle);
            const metrics = {
                tierInversions: 0, b2Violations: 0, coreCardioBeforeLift: 0, calfBeforeOther: 0,
                invalidPairs: 0, consecutiveAxial: 0, consecutiveHeavyGrip: 0,
                postureSwitches: 0, pairScoreTotal: 0, totalPairs: 0
            };
            const isFlow = style === 'complex' || style === 'flow';
            let seenCoreCardio = false;
            for (let i = 0; i < list.length; i++) {
                const pi = getExerciseBiomechOrderProfile(list[i]);
                if (!isFlow && (pi.majorGroup === 'core' || pi.isCardioLike)) seenCoreCardio = true;
                if (!isFlow && seenCoreCardio && pi.majorGroup !== 'core' && !pi.isCardioLike && pi.majorGroup !== 'carry' && !pi.isBurnout) {
                    metrics.coreCardioBeforeLift++;
                }
                if (i < list.length - 1) {
                    const pj = getExerciseBiomechOrderProfile(list[i + 1]);
                    if (!isFlow && getExerciseOrderTier(list[i], style) > getExerciseOrderTier(list[i + 1], style)) metrics.tierInversions++;
                    if (!isFlow && pi.majorGroup === 'calves' && pj.tier <= 3 && pj.majorGroup !== 'calves' && pj.majorGroup !== 'traps') metrics.calfBeforeOther++;
                    if (pi.axialLoad >= 2 && pj.axialLoad >= 2) metrics.consecutiveAxial++;
                    if (pi.gripLoad >= 2 && pj.gripLoad >= 2) metrics.consecutiveHeavyGrip++;
                    if (_isFloorPosture(pi.posture) !== _isFloorPosture(pj.posture)) metrics.postureSwitches++;
                }
                if (!isFlow) {
                    for (let j = i + 1; j < list.length; j++) {
                        if (hasSynergistPreExhaustionViolation(list[i], list[j], style)) metrics.b2Violations++;
                    }
                }
                if (list[i].blockType === 'superset' && list[i].supersetRole === 1 && list[i + 1]) {
                    metrics.totalPairs++;
                    if (!isSupersetPairValid(list[i], list[i + 1])) metrics.invalidPairs++;
                    else metrics.pairScoreTotal += getSupersetCompatibilityScore(list[i], list[i + 1]);
                }
            }
            return metrics;
        }
        window.evaluateWorkoutOrderMetrics = evaluateWorkoutOrderMetrics;

        function validateAiOrderingProposal(baseExercises, rawStyle, proposedOrderIds, proposedPairs = null) {
            const base = Array.isArray(baseExercises) ? baseExercises.filter(Boolean) : [];
            const style = normalizeLegacyWorkoutStyle(rawStyle || 'superset');
            if (base.length < 2) return { ok: false, reason: 'insufficient_exercises' };

            const byId = new Map();
            base.forEach(ex => { if (ex && ex.id) byId.set(String(ex.id), ex); });

            let candidateList = base;
            if (Array.isArray(proposedOrderIds) && proposedOrderIds.length > 0) {
                if (proposedOrderIds.length !== base.length) return { ok: false, reason: 'id_count_mismatch' };
                const seen = new Set();
                const built = [];
                for (const rawId of proposedOrderIds) {
                    const key = String(rawId || '').trim();
                    if (!byId.has(key) || seen.has(key)) return { ok: false, reason: 'invalid_or_duplicate_id' };
                    seen.add(key);
                    built.push(byId.get(key));
                }
                candidateList = built;
            }

            let explicitPairs = null;
            if (Array.isArray(proposedPairs)) {
                explicitPairs = [];
                const idxById = new Map();
                candidateList.forEach((ex, i) => idxById.set(String(ex.id), i));
                const usedInPair = new Set();
                for (const pair of proposedPairs) {
                    if (!Array.isArray(pair) || pair.length !== 2) return { ok: false, reason: 'malformed_pair' };
                    const aId = String(pair[0] || '').trim();
                    const bId = String(pair[1] || '').trim();
                    if (!idxById.has(aId) || !idxById.has(bId) || usedInPair.has(aId) || usedInPair.has(bId)) {
                        return { ok: false, reason: 'invalid_pair_ids' };
                    }
                    const ia = idxById.get(aId);
                    const ib = idxById.get(bId);
                    if (Math.abs(ia - ib) !== 1) return { ok: false, reason: 'non_adjacent_pair' };
                    const first = ia < ib ? candidateList[ia] : candidateList[ib];
                    const second = ia < ib ? candidateList[ib] : candidateList[ia];
                    if (!isSupersetPairValid(first, second)) return { ok: false, reason: 'biomech_invalid_pair' };
                    usedInPair.add(aId);
                    usedInPair.add(bId);
                    explicitPairs.push([first.id, second.id]);
                }
            }

            const baseStructured = assignAcademicBlockStructure(base, style, null, { preserveOrder: true });
            const candStructured = assignAcademicBlockStructure(candidateList, style, null, {
                preserveOrder: true,
                explicitPairs: explicitPairs !== null ? explicitPairs : undefined
            });
            const bm = evaluateWorkoutOrderMetrics(baseStructured, style);
            const cm = evaluateWorkoutOrderMetrics(candStructured, style);

            if (cm.tierInversions > bm.tierInversions) return { ok: false, reason: 'new_tier_inversion' };
            if (cm.b2Violations > bm.b2Violations) return { ok: false, reason: 'new_b2_violation' };
            if (cm.coreCardioBeforeLift > bm.coreCardioBeforeLift) return { ok: false, reason: 'new_core_cardio_before_lift' };
            if (cm.calfBeforeOther > bm.calfBeforeOther) return { ok: false, reason: 'new_calf_before_other' };
            if (cm.invalidPairs > 0) return { ok: false, reason: 'invalid_pair_remaining' };
            if (cm.consecutiveAxial > bm.consecutiveAxial) return { ok: false, reason: 'more_consecutive_axial' };
            if (cm.consecutiveHeavyGrip > bm.consecutiveHeavyGrip) return { ok: false, reason: 'more_consecutive_grip' };

            const baseScore = bm.pairScoreTotal - (bm.postureSwitches * 14) - (bm.consecutiveAxial * 40) - (bm.consecutiveHeavyGrip * 30);
            const candScore = cm.pairScoreTotal - (cm.postureSwitches * 14) - (cm.consecutiveAxial * 40) - (cm.consecutiveHeavyGrip * 30);
            if (candScore < baseScore) return { ok: false, reason: 'worse_total_score' };

            return { ok: true, exercises: candidateList, explicitPairs, reason: 'accepted', scoreDelta: candScore - baseScore };
        }
        window.validateAiOrderingProposal = validateAiOrderingProposal;
        window.getExerciseBiomechOrderProfile = getExerciseBiomechOrderProfile;

        function normalizeExerciseTargetByMetricMode(ex, fallbackSets = 3, fallbackReps = '8-12') {
            if (typeof normalizeExerciseTargetSpec === 'function') {
                return normalizeExerciseTargetSpec(ex, fallbackSets, fallbackReps);
            }
            if (!ex) return { sets: fallbackSets || 3, reps: fallbackReps || '8-12', metricMode: 'reps', isCardioMinutes: false, isTimeBased: false, isBodyweight: false };
            const exMode = (typeof getExerciseMetricMode === 'function') ? getExerciseMetricMode(ex) : 'reps';
            let sets = Number(ex.targetSets || ex.sets || fallbackSets) || 3;
            let reps = String(ex.targetReps !== undefined && ex.targetReps !== null && ex.targetReps !== '' ? ex.targetReps : (ex.reps || fallbackReps || '8-12')).trim();
            if (exMode === 'cardio_min') {
                const defMin = (typeof resolveDefaultExerciseSetTarget === 'function') ? resolveDefaultExerciseSetTarget(ex, '') : 20;
                sets = 1;
                const numM = parseFloat(reps);
                if (!/\b(dk|dak|min)\b/i.test(reps) || isNaN(numM) || numM < 3) {
                    reps = `${defMin || 20} dk`;
                }
            } else if (exMode === 'time_sec') {
                const defSec = (typeof resolveDefaultExerciseSetTarget === 'function') ? resolveDefaultExerciseSetTarget(ex, '') : 30;
                const numS = parseFloat(reps);
                if (/^\d+\s*[-–—]\s*\d+$/.test(reps) || /\b(dk|dak|min|maks|max|tk|tekrar|rep)\b/i.test(reps) || (!/\b(sn|saniye|sec)\b/i.test(reps) && (isNaN(numS) || numS < 15))) {
                    reps = `${defSec || 30} sn`;
                }
            } else {
                if (/\b(sn|saniye|sec|dk|dak|min)\b/i.test(reps)) {
                    reps = (fallbackReps && !/\b(sn|saniye|sec|dk|dak|min)\b/i.test(String(fallbackReps))) ? String(fallbackReps) : '8-12';
                }
            }
            return {
                sets,
                reps,
                metricMode: exMode,
                isCardioMinutes: exMode === 'cardio_min',
                isTimeBased: exMode === 'time_sec',
                isBodyweight: typeof isExerciseBodyweight === 'function' ? isExerciseBodyweight(ex) : Boolean(ex.isBodyweight)
            };
        }
        window.normalizeExerciseTargetByMetricMode = normalizeExerciseTargetByMetricMode;

        function resolveSafeWorkoutFinisher(usedIds = [], usedFamilies = new Set(), wishParsed = null, weeklyUsedFinishers = new Set(), userLevel = 'intermediate') {
            const uSet = new Set(Array.isArray(usedIds) ? usedIds : []);
            const fSet = (usedFamilies instanceof Set) ? usedFamilies : new Set(Array.isArray(usedFamilies) ? usedFamilies : []);
            const wkFinSet = (weeklyUsedFinishers instanceof Set) ? weeklyUsedFinishers : new Set();
            const wp = wishParsed || { excludedIds: new Set(), excludedKeywords: [] };
            const exIdsSet = (wp.excludedIds instanceof Set) ? wp.excludedIds : new Set();
            const exKwList = Array.isArray(wp.excludedKeywords) ? wp.excludedKeywords : [];
            const _norm = (s) => ((typeof normSearchText === 'function') ? normSearchText(s) : String(s || '').toLowerCase())
                .replace(/ğ/g, 'g').replace(/ş/g, 's').replace(/ç/g, 'c').replace(/ü/g, 'u').replace(/ö/g, 'o');

            const finisherCandidates = [
                { exId: "db_swing", family: "ballistic_hip_hinge", name: "3 Dk Tabata Balistik Bitiş", desc: "20 sn Maksimum Tempolu Swing / Snatch + 10 sn Dinlenme (4 Tur)" },
                { exId: "db_farmers_walk", family: "loaded_carry", name: "Çiftçi Yürüyüşü (Farmer's Walk / Carry Burnout)", desc: "Mümkün olan en ağır dambıllarla 3 tur 40 metre kesintisiz yürüyüş." },
                { exId: "bw_burpee", family: "fullbody_metcon_burpee", name: "3 Dk Süreli Tur Kondisyon Zırhı (Burpee / Mountain Climber)", desc: "Her dakika başında 10 Burpee veya 30 sn Mountain Climber, kalan sürede aktif dinlenme." },
                { exId: "bw_plank", family: "core_anterior_plank", name: "2 Dk İzometrik Core & Hollow Hold Burnout", desc: "40 sn RKC Plank + 20 sn Dinlenme × 2 Tur maksimum karın duvarı sıkışı." },
                { exId: "bw_mountain_climber", family: "core_dynamic_climber", name: "2 Dk Dağ Tırmanışı (Mountain Climber Burnout)", desc: "30 sn maksimum tempo + 15 sn dinlenme × 3 tur." },
                { exId: "bw_hollow_body", family: "core_isometric_hollow", name: "2 Dk Hollow Body Zırh Tutuşu", desc: "30 sn Hollow Body Hold + 15 sn dinlenme × 3 tur." },
                { exId: "bw_hip_bridge", family: "glute_bridge_thrust", name: "2 Dk İzometrik Kalça & Arka Zincir Bitişi", desc: "40 sn Glute Bridge Hold + 20 sn dinlenme × 2 tur." },
                { exId: "kb_swing", family: "ballistic_hip_hinge", name: "3 Dk Kettlebell Balistik Bitiş", desc: "20 sn Kettlebell Swing + 10 sn dinlenme (6 Tur)." },
                { exId: "mach_face_pull", family: "rear_delt_face_pull", name: "2 Dk Postür & Arka Omuz Yanma Bitişi", desc: "2×20 yüksek tekrar kontrollü sıkış." }
            ];
            const pureBreathingFallback = {
                exId: null,
                family: "recovery",
                name: "2 Dk Diyafram Nefesi & Eklem Soğuma",
                desc: "Sırtüstü uzanıp 4 sn nefes al, 4 sn tut, 6 sn ver; parasempatik toparlanmayı tetikle."
            };

            const validCandidates = finisherCandidates.filter(f => {
                if (!f.exId) return false;
                if (userLevel === 'beginner' && (f.exId === 'db_swing' || f.exId === 'kb_swing' || f.exId === 'bw_burpee')) return false;
                if (typeof isExerciseExcludedByUser === 'function' && isExerciseExcludedByUser(f.exId)) return false;
                const dbEx = (typeof EXERCISES_DB !== 'undefined' && Array.isArray(EXERCISES_DB))
                    ? EXERCISES_DB.find(e => e.id === f.exId)
                    : null;
                if (!dbEx) return false;
                if (typeof isExerciseEquipmentAvailable === 'function' && !isExerciseEquipmentAvailable(dbEx)) return false;
                if (uSet.has(f.exId) || fSet.has(f.family)) return false;
                const dbFam = (typeof getExerciseMovementFamily === 'function') ? getExerciseMovementFamily(dbEx) : '';
                if (dbFam && fSet.has(dbFam)) return false;
                if (exIdsSet.has(f.exId)) return false;
                const fNameLow = _norm(f.name || '');
                const fIdLow = _norm(f.exId || '');
                if (exKwList.some(kw => {
                    const nkw = _norm(kw);
                    return nkw.length >= 2 && (fNameLow.includes(nkw) || fIdLow.includes(nkw));
                })) return false;
                return true;
            });

            const weeklyFresh = validCandidates.filter(f => !wkFinSet.has(f.exId));
            const picked = pickRandom(weeklyFresh.length > 0 ? weeklyFresh : validCandidates) || pureBreathingFallback;
            if (picked && picked.exId) {
                wkFinSet.add(picked.exId);
            }
            return Object.assign({}, picked);
        }
        window.resolveSafeWorkoutFinisher = resolveSafeWorkoutFinisher;

        function sanitizeAndAdaptPresetWorkout(rawExercises, style = 'superset', scheme = null, preferComplex = false) {
            const db = (typeof EXERCISES_DB !== 'undefined' && Array.isArray(EXERCISES_DB)) ? EXERCISES_DB : [];
            const accepted = [];
            const usedIds = new Set();
            const usedFamilies = new Set();
            let adaptedCount = 0;

            const histCtx = (typeof getRecentAndScheduledMuscleContext === 'function') ? getRecentAndScheduledMuscleContext() : null;
            const adjacent31 = (histCtx && histCtx.adjacentPrevDaySubKeys31 instanceof Set) ? histCtx.adjacentPrevDaySubKeys31 : new Set();

            const hitsAdjacent31 = (cand) => {
                if (adjacent31.size === 0 || !cand) return false;
                const anat = (typeof getExerciseAnatomy === 'function') ? getExerciseAnatomy(cand) : null;
                const p31 = (anat && Array.isArray(anat.primarySubKeys)) ? anat.primarySubKeys : [];
                return p31.some(pk => adjacent31.has(pk));
            };

            const isCandValid = (cand, enforceAdjacent = true) => {
                if (!cand || !cand.id) return false;
                if (usedIds.has(cand.id)) return false;
                if (typeof isExerciseExcludedByUser === 'function' && isExerciseExcludedByUser(cand.id)) return false;
                if (typeof isExerciseEquipmentAvailable === 'function' && !isExerciseEquipmentAvailable(cand)) return false;
                if (enforceAdjacent && hitsAdjacent31(cand)) return false;
                const fam = (typeof getExerciseMovementFamily === 'function') ? getExerciseMovementFamily(cand) : '';
                if (fam && usedFamilies.has(fam)) return false;
                if (typeof hasBiomechAngleAndMuscleConflict === 'function' && hasBiomechAngleAndMuscleConflict(cand, accepted)) return false;
                return true;
            };

            (Array.isArray(rawExercises) ? rawExercises : []).forEach(item => {
                const baseEx = (item && item.id && db.find(e => e.id === item.id)) || item;
                if (!baseEx) return;
                let chosen = isCandValid(baseEx, true) ? Object.assign({}, baseEx, item, { id: baseEx.id, name: baseEx.name, equipment: baseEx.equipment, category: baseEx.category, muscle: baseEx.muscle, primaryMuscles: baseEx.primaryMuscles, secondaryMuscles: baseEx.secondaryMuscles }) : null;

                if (!chosen) {
                    const targetCat = (typeof getEffectiveExerciseCategory === 'function') ? getEffectiveExerciseCategory(baseEx) : baseEx.category;
                    const targetSubKey = (typeof getExerciseAnatomy === 'function' && getExerciseAnatomy(baseEx)) ? getExerciseAnatomy(baseEx).subKey : '';
                    let pool = db.filter(c => isCandValid(c, true) && (typeof getExerciseMetricMode === 'function' ? getExerciseMetricMode(c) !== 'cardio_min' : true));
                    if (pool.length === 0) {
                        pool = db.filter(c => isCandValid(c, false) && (typeof getExerciseMetricMode === 'function' ? getExerciseMetricMode(c) !== 'cardio_min' : true));
                    }
                    if (preferComplex) {
                        const compMatches = pool.filter(c => c.isComplex || (c.tags && (c.tags.includes('complex') || c.tags.includes('flow'))));
                        if (compMatches.length > 0) pool = compMatches;
                    }
                    const sameSub = targetSubKey ? pool.filter(c => (typeof getExerciseAnatomy === 'function' && getExerciseAnatomy(c)?.subKey === targetSubKey)) : [];
                    const sameCat = pool.filter(c => ((typeof getEffectiveExerciseCategory === 'function') ? getEffectiveExerciseCategory(c) : c.category) === targetCat);
                    const pickedAlt = (sameSub.length > 0 ? sameSub[0] : (sameCat.length > 0 ? sameCat[0] : pool[0])) || null;
                    if (pickedAlt) {
                        adaptedCount++;
                        chosen = Object.assign({}, pickedAlt, {
                            targetSets: item.targetSets || (scheme && scheme.sets) || 4,
                            targetReps: item.targetReps || (scheme && scheme.reps) || '8 - 10',
                            _adaptedFromPreset: true
                        });
                    }
                }

                if (chosen) {
                    usedIds.add(chosen.id);
                    const fam = (typeof getExerciseMovementFamily === 'function') ? getExerciseMovementFamily(chosen) : '';
                    if (fam) usedFamilies.add(fam);
                    accepted.push(chosen);
                }
            });

            const structured = assignAcademicBlockStructure(accepted, style, scheme || { sets: 4, reps: '8 - 10', rest: 45 });
            if (adaptedCount > 0) {
                structured._adaptedCount = adaptedCount;
                structured._adaptedEquipmentWarning = 'Ekipmana göre uyarlandı';
            }
            return structured;
        }
        window.sanitizeAndAdaptPresetWorkout = sanitizeAndAdaptPresetWorkout;

        function assignAcademicBlockStructure(exercises, rawStyle, baseScheme, opts = {}) {
            if (!Array.isArray(exercises)) return [];
            const style = normalizeLegacyWorkoutStyle(rawStyle);
            const preserveOrder = Boolean(opts && opts.preserveOrder);
            const explicitPairs = (opts && Array.isArray(opts.explicitPairs)) ? opts.explicitPairs : null;
            const straightRest = (baseScheme && baseScheme.straightRest) || 90;
            const supersetRest = (baseScheme && baseScheme.supersetRest) || 45;
            const midRest = 60;

            const optimized = preserveOrder
                ? exercises.filter(Boolean).map(e => Object.assign({}, e))
                : optimizeWorkoutExerciseOrderForSupersets(exercises, style);
            const plannedPairKeys = (!preserveOrder && optimized._plannedPairKeys instanceof Set)
                ? optimized._plannedPairKeys
                : new Set();
            const total = optimized.length;

            // Resolve adjacent pair slots cleanly (no stale metadata!)
            const pairSlots = [];
            const pairedIndices = new Set();
            const tryClaimPair = (i, j) => {
                if (i < 0 || j !== i + 1 || j >= total) return false;
                if (pairedIndices.has(i) || pairedIndices.has(j)) return false;
                if (!isSupersetPairValid(optimized[i], optimized[j])) return false;
                pairedIndices.add(i);
                pairedIndices.add(j);
                pairSlots.push([i, j]);
                return true;
            };

            if (explicitPairs !== null) {
                for (const pair of explicitPairs) {
                    if (!Array.isArray(pair) || pair.length !== 2) continue;
                    const aId = String(pair[0] || '');
                    const bId = String(pair[1] || '');
                    for (let i = 0; i < total - 1; i++) {
                        if ((optimized[i].id === aId && optimized[i + 1].id === bId) || (optimized[i].id === bId && optimized[i + 1].id === aId)) {
                            tryClaimPair(i, i + 1);
                            break;
                        }
                    }
                }
            } else if (preserveOrder) {
                if (style === 'superset' || style === 'superset_light' || style === 'superset_intense') {
                    for (let i = 0; i < total - 1; i++) {
                        if (pairedIndices.has(i)) continue;
                        const cur = optimized[i];
                        const nxt = optimized[i + 1];
                        const wasSamePair = cur.blockType === 'superset' && nxt.blockType === 'superset'
                            && (!cur.supersetGroupId || !nxt.supersetGroupId || cur.supersetGroupId === nxt.supersetGroupId);
                        if (wasSamePair) tryClaimPair(i, i + 1);
                    }
                }
            } else if (plannedPairKeys.size > 0) {
                for (let i = 0; i < total - 1; i++) {
                    if (pairedIndices.has(i)) continue;
                    const key = `${optimized[i].id}__${optimized[i + 1].id}`;
                    const rev = `${optimized[i + 1].id}__${optimized[i].id}`;
                    if (plannedPairKeys.has(key) || plannedPairKeys.has(rev)) {
                        tryClaimPair(i, i + 1);
                    }
                }
            }

            const pairByFirstIdx = new Map();
            const pairBySecondIdx = new Map();
            pairSlots.sort((a, b) => a[0] - b[0]).forEach(([fi, si], pNo) => {
                const letter = String.fromCharCode(65 + pNo);
                const roundRest = (pNo === 0 && style === 'superset') ? midRest : supersetRest;
                const info = { fi, si, letter, roundRest };
                pairByFirstIdx.set(fi, info);
                pairBySecondIdx.set(si, info);
            });

            let straightSeq = 0;
            const structured = optimized.map((rawEx, idx) => {
                const ex = Object.assign({}, rawEx);
                // Clear stale superset metadata first so straight items stay spotless
                delete ex.supersetGroupId;
                delete ex.supersetRole;
                delete ex.supersetPartnerIdx;
                delete ex.supersetPartnerName;
                delete ex.transitionRest;
                delete ex.roundRest;
                delete ex.pacedInfoStyle;

                const normTarget = normalizeExerciseTargetByMetricMode(
                    ex,
                    (baseScheme && baseScheme.sets) || 3,
                    (baseScheme && baseScheme.reps) || '8-12'
                );
                ex.metricMode = normTarget.metricMode;
                ex.isCardioMinutes = Boolean(normTarget.isCardioMinutes);
                ex.isTimeBased = Boolean(normTarget.isTimeBased);
                if (normTarget.isBodyweight !== undefined) {
                    ex.isBodyweight = Boolean(normTarget.isBodyweight);
                }
                ex.targetSets = normTarget.sets;
                if (normTarget.metricMode === 'cardio_min') ex.sets = 1;
                ex.targetReps = normTarget.reps;

                if (pairByFirstIdx.has(idx)) {
                    const info = pairByFirstIdx.get(idx);
                    ex.blockType = 'superset';
                    ex.blockLabel = `${info.letter}1`;
                    ex.blockHeader = style === 'superset_light'
                        ? `KAPANIŞ SÜPERSETİ BLOK ${info.letter} (${info.letter}1 + ${info.letter}2 Peş Peşe • Tur Sonu ${info.roundRest} sn Dinlenme)`
                        : `SÜPERSET BLOK ${info.letter} (${info.letter}1 + ${info.letter}2 Dinlenmeden Peş Peşe • Tur Sonu ${info.roundRest} sn Dinlenme)`;
                    ex.customRest = 0;
                } else if (pairBySecondIdx.has(idx)) {
                    const info = pairBySecondIdx.get(idx);
                    ex.blockType = 'superset';
                    ex.blockLabel = `${info.letter}2`;
                    ex.blockHeader = null;
                    ex.customRest = info.roundRest;
                } else if (style === 'paced_strength' || style === 'paced_hypertrophy' || style === 'paced_conditioning' || style === 'paced') {
                    ex.blockType = 'paced';
                    ex.blockLabel = `DK ${idx + 1}`;
                    const pacedTitleMap = {
                        paced_strength: 'SÜRELİ TUR: GÜÇ',
                        paced_hypertrophy: 'SÜRELİ TUR: KAS GELİŞİMİ',
                        paced_conditioning: 'SÜRELİ TUR: KONDİSYON',
                        paced: 'SÜRELİ TUR'
                    };
                    ex.blockHeader = idx === 0 ? (pacedTitleMap[style] || 'SÜRELİ TUR') : null;
                    ex.pacedInfoStyle = idx === 0 ? style : null;
                    ex.customRest = (baseScheme && baseScheme.rest) || 30;
                } else if (style === 'complex' || style === 'flow') {
                    ex.blockType = 'complex';
                    ex.blockLabel = `İstasyon ${idx + 1}`;
                    ex.blockHeader = idx === 0 ? `ÇELİK AKIŞI • KESİNTİSİZ KOMPLEKS (4 Tur • Tur Sonu ${(baseScheme && baseScheme.rest) || 90} sn Dinlenme)` : null;
                    ex.customRest = (idx === total - 1) ? ((baseScheme && baseScheme.rest) || 90) : 0;
                } else {
                    straightSeq++;
                    ex.blockType = 'straight';
                    ex.blockLabel = String(straightSeq);
                    if (style === 'superset') {
                        const rSec = straightSeq === 1 ? straightRest : (straightSeq <= 2 ? 75 : supersetRest);
                        ex.blockHeader = straightSeq === 1
                            ? `BLOK 1: ANA BİLEŞİK DÜZ SET (${rSec} sn Tam Dinlenme)`
                            : `BLOK ${straightSeq}: TAMAMLAYICI DÜZ SET (${rSec} sn Dinlenme)`;
                        ex.customRest = rSec;
                    } else if (style === 'superset_intense') {
                        ex.blockHeader = `GÜVENLİ DÜZ SET ${straightSeq} (${straightRest} sn Dinlenme)`;
                        ex.customRest = straightRest;
                    } else if (style === 'superset_light') {
                        ex.blockHeader = straightSeq === 1 ? `DÜZ SET BLOKLARI (75-${straightRest} sn Tam Toparlanma)` : null;
                        ex.customRest = idx === 0 ? straightRest : 75;
                    } else {
                        ex.blockHeader = idx === 0 ? `KLASİK DÜZ SET BLOKLARI (Set Arası ${(baseScheme && baseScheme.rest) || 75} sn Dinlenme)` : null;
                        ex.customRest = (baseScheme && baseScheme.rest) || 75;
                    }
                }
                return ex;
            });

            // Stamp explicit pair metadata and equalize targetSets inside every valid superset pair
            pairSlots.forEach(([fi, si], pNo) => {
                const exA = structured[fi];
                const exB = structured[si];
                if (!exA || !exB) return;
                const letter = String.fromCharCode(65 + pNo);
                const roundRest = (pNo === 0 && style === 'superset') ? midRest : supersetRest;
                const eqSets = Math.max(Number(exA.targetSets || 3), Number(exB.targetSets || 3));
                exA.targetSets = exB.targetSets = eqSets;
                if (exA.metricMode !== 'cardio_min') exA.sets = eqSets;
                if (exB.metricMode !== 'cardio_min') exB.sets = eqSets;
                exA.supersetGroupId = exB.supersetGroupId = letter;
                exA.supersetRole = 1;
                exB.supersetRole = 2;
                exA.supersetPartnerIdx = si;
                exB.supersetPartnerIdx = fi;
                exA.supersetPartnerName = exB.name;
                exB.supersetPartnerName = exA.name;
                exA.transitionRest = exB.transitionRest = 0;
                exA.roundRest = exB.roundRest = roundRest;
                exA.customRest = 0;
                exB.customRest = roundRest;
            });
            return structured;
        }
        function getSupersetPairInfo(exercises, exIndex) {
            if (!Array.isArray(exercises)) return null;
            const ex = exercises[exIndex];
            if (!ex || ex.blockType !== 'superset') return null;
            let firstIdx = ex.supersetRole === 1 ? exIndex : ex.supersetRole === 2 ? ex.supersetPartnerIdx : -1;
            if (!Number.isInteger(firstIdx) || firstIdx < 0 || firstIdx >= exercises.length) {
                firstIdx = ex.blockLabel && /1$/.test(ex.blockLabel) ? exIndex : exIndex - 1;
            }
            const firstEx = exercises[firstIdx];
            const secondEx = exercises[firstIdx + 1];
            if (!firstEx || !secondEx || firstEx.blockType !== 'superset' || secondEx.blockType !== 'superset') return null;
            if (firstEx.supersetGroupId && secondEx.supersetGroupId && firstEx.supersetGroupId !== secondEx.supersetGroupId) return null;
            return { firstEx, secondEx, firstIdx, secondIdx: firstIdx + 1, groupId: firstEx.supersetGroupId || (firstEx.blockLabel || 'A1').slice(0, -1), roundRest: secondEx.roundRest || secondEx.customRest || 60 };
        }
        window.getSupersetPairInfo = getSupersetPairInfo;
        window.isSpinalAxialLoadedExercise = isSpinalAxialLoadedExercise;
        window.isSupersetPairValid = isSupersetPairValid;
        window.getSupersetCompatibilityScore = getSupersetCompatibilityScore;
        window.optimizeWorkoutExerciseOrderForSupersets = optimizeWorkoutExerciseOrderForSupersets;
        window.assignAcademicBlockStructure = assignAcademicBlockStructure;
        window.isBurnoutOrFinisherExercise = isBurnoutOrFinisherExercise;
        window.isRealBackPullExercise = isRealBackPullExercise;
        window.getExerciseOrderTier = getExerciseOrderTier;
        window.hasSynergistPreExhaustionViolation = hasSynergistPreExhaustionViolation;
        window.enforceUniversalBiomechanicalOrder = enforceUniversalBiomechanicalOrder;

        // KATMAN 5: 3 KATMANLI GEÇMİŞ HAFIZA + 31 ALT KAS HARİTASI + SAAT/YORGUNLUK EĞRİSİ + 7 GÜN DOYGUNLUK FRENİ
        function getRecentAndScheduledMuscleContext(options = {}) {
            const defaultNowMs = (typeof window !== 'undefined' && typeof window.__celikNowMs === 'function')
                ? window.__celikNowMs()
                : Date.now();
            const refMs = (options && options.referenceTimeMs && !isNaN(Number(options.referenceTimeMs)))
                ? Number(options.referenceTimeMs)
                : defaultNowMs;
            const nowObj = new Date(refMs);
            const nowMs = nowObj.getTime();
            const virtualLogs = (options && Array.isArray(options.virtualLogs)) ? options.virtualLogs : [];
            const includePrecheck = (options && options.includePrecheck !== undefined)
                ? Boolean(options.includePrecheck)
                : ((nowMs - defaultNowMs) <= 36 * 60 * 60 * 1000);

            const usedExerciseIds = new Set();
            const cooldown3dIds = new Set();
            const thisWeekExerciseIds = new Set();
            const recent14dExerciseIds = new Set();
            const lastSessionExerciseIds = new Set();
            const lastSessionFamilies = new Set();
            const overusedExerciseIds30d = new Set();
            const subKeyVolume = {};
            const usedFinishers = new Set();
            const fatiguedSubKeys48h = new Set();
            const lastSessionSubKeys = new Set();
            const deficitSubKeys = new Set();
            const exFreq30d = {};

            // 31 Alt Kas Bölmesi Takip Tabloları (1.0x Birincil / 0.35x İkincil)
            const subKey31Sets7d = {};
            const subKey31Sets30d = {};
            const subKey31Fatigue = {};
            const thisWeekSubKey31Sets = {};
            const lastSessionSubKey31Sets = {};
            const lastSessionSubKeys31 = new Set();
            const adjacentPrevDaySubKeys31 = new Set();
            const prev48hPrimarySubKeys31 = new Set();
            const deficitSubKeys31 = new Set();
            const saturatedSubKeys31 = new Set();
            const refYmd = toLocalYmdString(nowObj);
            const yesterdayRefObj = new Date(nowObj.getFullYear(), nowObj.getMonth(), nowObj.getDate() - 1, 12, 0, 0, 0);
            const yesterdayYmd = toLocalYmdString(yesterdayRefObj);

            const muscleSets48h = {};
            const muscleSets7d = {};
            const muscleSets14d = {};
            const muscleSets30d = {};
            const lastSessionMuscleSets = {};
            const thisWeekMuscleSets = {};
            const granularSets48h = {};
            const granularSets7d = {};
            const granularSets30d = {};
            const granularLastSessionSets = {};
            const directPrimaryMuscleSets7d = {};

            let calvesSets48h = 0;
            let calvesSets7d = 0;
            let calvesSets30d = 0;

            let hadSpinalHinge48h = false;
            let lastSessionHadSpinalHinge = false;
            let lastSessionTitle = '';
            let lastSessionHoursAgo = null;
            let totalSessionsLastWeek = 0;
            let totalStrengthSessionsLastWeek = 0;
            let totalSessionsMonth = 0;

            const mapAcademicToContextMuscle = (mName) => {
                if (!mName) return 'Genel';
                const s = String(mName).trim();
                if (s === 'Ön Bacak' || s === 'Arka Bacak' || s === 'Glute' || s === 'Kalf' || s === 'Bacak' || s === 'Kalça') return 'Bacak';
                if (s === 'Biceps' || s === 'Ön Kol/Biceps' || s === 'Ön Kol') return 'Ön Kol/Biceps';
                if (s === 'Triceps' || s === 'Arka Kol/Triceps' || s === 'Arka Kol') return 'Arka Kol/Triceps';
                if (s === 'Karın' || s === 'Core' || s === 'Karın/Core') return 'Karın/Core';
                if (s === 'Göğüs' || s === 'Sırt' || s === 'Omuz') return s;
                const low = normSearchText(s);
                if (low.includes('bacak') || low.includes('quad') || low.includes('hamstring') || low.includes('glute') || low.includes('kalca') || low.includes('kalf')) return 'Bacak';
                if (low.includes('biceps') || low.includes('on kol') || low.includes('pazu')) return 'Ön Kol/Biceps';
                if (low.includes('triceps') || low.includes('arka kol')) return 'Arka Kol/Triceps';
                if (low.includes('gogus') || low.includes('chest') || low.includes('pectoral')) return 'Göğüs';
                if (low.includes('sirt') || low.includes('kanat') || low.includes('lat') || low.includes('trapez') || low.includes('rhomboid')) return 'Sırt';
                if (low.includes('omuz') || low.includes('deltoid')) return 'Omuz';
                if (low.includes('karin') || low.includes('core') || low.includes('oblik') || low.includes('abs')) return 'Karın/Core';
                return s;
            };

            const mapAcademicToGranularMuscle = (mName) => {
                if (!mName) return 'Genel';
                const s = String(mName).trim();
                if (s === 'Ön Bacak') return 'Ön Bacak';
                if (s === 'Arka Bacak') return 'Arka Bacak';
                if (s === 'Glute' || s === 'Kalça') return 'Kalça';
                if (s === 'Kalf') return 'Kalf';
                if (s === 'Biceps' || s === 'Ön Kol/Biceps' || s === 'Ön Kol') return 'Ön Kol/Biceps';
                if (s === 'Triceps' || s === 'Arka Kol/Triceps' || s === 'Arka Kol') return 'Arka Kol/Triceps';
                if (s === 'Karın' || s === 'Core' || s === 'Karın/Core') return 'Karın/Core';
                if (s === 'Göğüs' || s === 'Sırt' || s === 'Omuz') return s;
                const low = normSearchText(s);
                if (low.includes('on bacak') || low.includes('quad')) return 'Ön Bacak';
                if (low.includes('arka bacak') || low.includes('hamstring')) return 'Arka Bacak';
                if (low.includes('glute') || low.includes('kalca')) return 'Kalça';
                if (low.includes('kalf') || low.includes('calves') || low.includes('baldir')) return 'Kalf';
                if (low.includes('biceps') || low.includes('on kol') || low.includes('pazu')) return 'Ön Kol/Biceps';
                if (low.includes('triceps') || low.includes('arka kol')) return 'Arka Kol/Triceps';
                if (low.includes('gogus') || low.includes('chest') || low.includes('pectoral')) return 'Göğüs';
                if (low.includes('sirt') || low.includes('kanat') || low.includes('lat') || low.includes('trapez') || low.includes('rhomboid')) return 'Sırt';
                if (low.includes('omuz') || low.includes('deltoid')) return 'Omuz';
                if (low.includes('karin') || low.includes('core') || low.includes('oblik') || low.includes('abs')) return 'Karın/Core';
                return s;
            };

            const resolveDbExercise = (exItem) => {
                if (!exItem) return null;
                if (typeof EXERCISES_DB === 'undefined' || !Array.isArray(EXERCISES_DB)) return exItem;
                const rawId = String(exItem.id || exItem.exId || '').trim();
                if (rawId) {
                    const byId = EXERCISES_DB.find(e => e.id === rawId);
                    if (byId) return byId;
                }
                const cleanName = normSearchText(exItem.name || rawId);
                if (!cleanName) return exItem;
                const cleanBase = cleanName.split('(')[0].trim();
                return EXERCISES_DB.find(e => normSearchText(e.id) === cleanName || normSearchText(e.name) === cleanName)
                    || EXERCISES_DB.find(e => {
                        const en = normSearchText(e.name);
                        const eb = en.split('(')[0].trim();
                        return cleanBase.length >= 4 && (en.includes(cleanBase) || (eb.length >= 4 && cleanName.includes(eb)));
                    })
                    || exItem;
            };

            const recordExObj = (exItem, weightFactor = 1, is48h = false, isThisWeek = false, isLatest = false) => {
                if (!exItem) return;
                const dbEx = resolveDbExercise(exItem);
                const canonicalId = (dbEx && dbEx.id) ? dbEx.id : (exItem.id || exItem.exId || '');
                if (canonicalId && !exItem.isInterSetExtra) {
                    if (isThisWeek || is48h || weightFactor >= 2) {
                        usedExerciseIds.add(canonicalId);
                    } else {
                        recent14dExerciseIds.add(canonicalId);
                    }
                    if (isThisWeek) thisWeekExerciseIds.add(canonicalId);
                    if (isLatest) lastSessionExerciseIds.add(canonicalId);
                }
                if (exItem.id && !exItem.isInterSetExtra && (isThisWeek || is48h || weightFactor >= 2)) {
                    usedExerciseIds.add(exItem.id);
                }
                const fam = (typeof getExerciseMovementFamily === 'function') ? getExerciseMovementFamily(dbEx) : '';
                if (fam && isLatest && !exItem.isInterSetExtra) {
                    lastSessionFamilies.add(fam);
                }
                const primaryBroad = new Set(typeof getExercisePrimaryMuscleKeys === 'function' ? getExercisePrimaryMuscleKeys(dbEx) : []);
                const covered = typeof getExerciseCoveredSubKeys === 'function' ? getExerciseCoveredSubKeys(dbEx) : [];
                covered.forEach(sk => {
                    const isPrim = primaryBroad.size === 0 || primaryBroad.has(sk);
                    const effW = isPrim ? weightFactor : Math.round(weightFactor * 0.35 * 10) / 10;
                    subKeyVolume[sk] = (subKeyVolume[sk] || 0) + effW;
                    if (is48h && isPrim) fatiguedSubKeys48h.add(sk);
                    if (isLatest && isPrim) lastSessionSubKeys.add(sk);
                });
                if (typeof isSpinalAxialLoadedExercise === 'function' && isSpinalAxialLoadedExercise(dbEx)) {
                    if (is48h) hadSpinalHinge48h = true;
                    if (isLatest) lastSessionHadSpinalHinge = true;
                }
            };

            try {
                // 1. Gerçek antrenman geçmişini + aynı taslak haftanın önceki planlı günlerini (virtualLogs) hedef günün saatine (nowMs) göre tara
                const realLogs = (typeof getWorkoutLogs === 'function') ? getWorkoutLogs() : [];
                const combinedLogs = virtualLogs.length > 0 ? [...realLogs, ...virtualLogs] : realLogs;

                const todayDayIdx = nowObj.getDay();
                const diffToMonday = todayDayIdx === 0 ? -6 : 1 - todayDayIdx;
                const mondayOfThisWeek = new Date(nowObj);
                mondayOfThisWeek.setHours(0, 0, 0, 0);
                mondayOfThisWeek.setDate(nowObj.getDate() + diffToMonday);

                const ms7d  = 7 * 24 * 60 * 60 * 1000;
                const ms14d = 14 * 24 * 60 * 60 * 1000;
                const ms30d = 30 * 24 * 60 * 60 * 1000;

                const parsedLogs = combinedLogs
                    .map(lg => ({ log: lg, dateObj: parseWorkoutLogDateLocal(lg) }))
                    .filter(item => item.log && item.dateObj && !isNaN(item.dateObj.getTime()) && item.dateObj.getTime() <= nowMs + 60000)
                    .sort((a, b) => b.dateObj.getTime() - a.dateObj.getTime());

                if (parsedLogs.length > 0) {
                    const latestItem = parsedLogs[0];
                    const diffH = Math.max(0, (nowMs - latestItem.dateObj.getTime()) / (1000 * 60 * 60));
                    lastSessionHoursAgo = Math.round(diffH);
                    lastSessionTitle = latestItem.log.program || latestItem.log.title || latestItem.log.workoutName || 'Son Antrenman';
                }

                parsedLogs.forEach((item, logIdx) => {
                    const log = item.log;
                    const dObj = item.dateObj;
                    const logTs = dObj.getTime();
                    const ageMs = Math.max(0, nowMs - logTs);
                    if (ageMs > ms30d) return;

                    const isLatestLog = (logIdx === 0);
                    const isThisCalendarWeek = (dObj >= mondayOfThisWeek);
                    const isWithin14d = ageMs <= ms14d;
                    const isWithin7d  = ageMs <= ms7d || isThisCalendarWeek;
                    if (!log.isVirtualPlanned) {
                        totalSessionsMonth++;
                        if (isWithin7d) totalSessionsLastWeek++;
                    }

                    if (!Array.isArray(log.exercises)) return;

                    const rpeMatch = (log.rpe !== undefined && log.rpe !== null) ? String(log.rpe).match(/(\d+(?:\.\d+)?)/) : null;
                    const sessionRpe = rpeMatch ? parseFloat(rpeMatch[1]) : null;
                    const logDurMin = Number(log.estimatedDurationMin || log.duration) || (Number(log.durationSecs) ? Math.round(Number(log.durationSecs) / 60) : 0);
                    const totalLogSets = Number(log.totalSetsCompleted) || log.exercises.reduce((sum, item) => sum + (Number(item && item.completedSetsCount) || (Array.isArray(item && item.sets) ? item.sets.length : 0)), 0);
                    const isLogHighIntensityOverload = Boolean(!log.isCardioActivity && (log.isHighIntensityOverload || logDurMin >= 65 || totalLogSets >= 24));
                    const sessionPrimarySetsByPk = {};
                    const sessionOverloadPks = new Set();
                    let logHasStrengthExercise = false;

                    // Log içinde en az 1 hareketin seti tamamlanmışsa, tamamlanan set sayısı 0 olan (atlanmış) hareketleri hariç tut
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

                        const dbEx = resolveDbExercise(ex);
                        const exId = (dbEx && dbEx.id) ? dbEx.id : (ex.id || ex.exId || ex.name || '');
                        const ageHours = ageMs / (1000 * 60 * 60);
                        if (exId && !ex.isInterSetExtra && (logIdx < 3 || ageHours <= 72)) {
                            cooldown3dIds.add(exId);
                        }
                        if (exId && !log.isVirtualPlanned && !ex.isInterSetExtra) {
                            exFreq30d[exId] = (exFreq30d[exId] || 0) + 1;
                            if (exFreq30d[exId] >= 3) overusedExerciseIds30d.add(exId);
                        }

                        const exMode = (typeof getExerciseMetricMode === 'function') ? getExerciseMetricMode(dbEx || ex) : 'reps';
                        const isCardioOnlyEx = (dbEx && (dbEx.category === 'cardio' || dbEx.id === 'bw_jump_rope')) || exMode === 'cardio_min';
                        if (!isCardioOnlyEx) logHasStrengthExercise = true;

                        const spec = (typeof resolveExerciseBiomechanics === 'function')
                            ? resolveExerciseBiomechanics(
                                ex.name || (dbEx && dbEx.name),
                                ex.muscle || (dbEx && dbEx.muscle),
                                ex.category || (dbEx && dbEx.category),
                                (dbEx && dbEx.id) || ex.id || ''
                            )
                            : null;
                        const rawPrimName = (spec && spec.primary) ? spec.primary : (ex.muscle || (dbEx && dbEx.muscle) || 'Genel');
                        const primName = mapAcademicToContextMuscle(rawPrimName);
                        const granPrimName = mapAcademicToGranularMuscle(rawPrimName);

                        const cSets = (ex.completedSetsCount !== undefined && ex.completedSetsCount !== null)
                            ? Number(ex.completedSetsCount)
                            : (Array.isArray(ex.sets) ? ex.sets.filter(s => s && s.completed).length : (Number(ex.sets) || 3));
                        const setsCount = cSets > 0 ? cSets : 3;

                        // SAAT VE GEÇMİŞ TOPARLANMA EĞRİSİ:
                        const isSpinalEx = typeof isSpinalAxialLoadedExercise === 'function' && isSpinalAxialLoadedExercise(dbEx);
                        if (isSpinalEx && ageHours <= 60 && !ex.isInterSetExtra) {
                            hadSpinalHinge48h = true;
                        }

                        // Seans içi ağırlık, süre veya tekrar düşüşü (tükeniş / drop-off) tespiti (artan ağırlıklı piramitler muaf!):
                        let hadSetDropOff = false;
                        if (Array.isArray(ex.sets) && ex.sets.length >= 2) {
                            const compSets = ex.sets.filter(st => st && (st.completed !== false) && (Number(st.reps) > 0 || Number(st.weight) > 0 || Number(st.durationSec) > 0 || Number(st.duration) > 0));
                            if (compSets.length >= 2) {
                                if (exMode === 'time_sec') {
                                    const firstSec = Number(compSets[0].durationSec || compSets[0].duration || compSets[0].reps) || 0;
                                    const lastSec = Number(compSets[compSets.length - 1].durationSec || compSets[compSets.length - 1].duration || compSets[compSets.length - 1].reps) || 0;
                                    if (firstSec > 0 && lastSec > 0 && (firstSec - lastSec >= 10) && lastSec <= firstSec * 0.75) {
                                        hadSetDropOff = true;
                                    }
                                } else {
                                    const firstW = Number(compSets[0].weight) || 0;
                                    const lastW  = Number(compSets[compSets.length - 1].weight) || 0;
                                    const firstR = Number(compSets[0].reps) || 0;
                                    const lastR  = Number(compSets[compSets.length - 1].reps) || 0;
                                    if ((firstW > 0 && lastW > 0 && lastW < firstW) || (lastW <= firstW && firstR > 0 && lastR > 0 && lastR <= firstR - 2)) {
                                        hadSetDropOff = true;
                                    }
                                }
                            }
                        }

                        let baseRecoveryHours = 42;
                        if (primName === 'Karın/Core' || primName === 'Ön Kol/Biceps' || rawPrimName === 'Kalf') {
                            baseRecoveryHours = 34;
                        } else if (primName === 'Bacak') {
                            baseRecoveryHours = 44;
                        }
                        if (isSpinalEx) {
                            baseRecoveryHours += 4;
                        }
                        if (spec && spec.lengthened) {
                            baseRecoveryHours += 4;
                        }
                        if (hadSetDropOff) {
                            baseRecoveryHours += 6;
                        }

                        // Saatten gelen gerçek yük altında geçen süre (TUT), nabız/zirve nabız, HRR ve seans zorluk (RPE) etkisi:
                        let setTutSec = 0;
                        if (Array.isArray(ex.sets) && ex.sets.some(st => st && (st.durationSec || st.duration || (exMode === 'time_sec' && st.reps)))) {
                            setTutSec = ex.sets.reduce((s, st) => s + Math.min(90, Number(st && (st.durationSec || st.duration || (exMode === 'time_sec' ? st.reps : 0))) || 0), 0);
                        }
                        let telemetryTutSec = 0;
                        if (ex.healthTelemetry) {
                            const rawTut = Number(ex.healthTelemetry.totalTimeUnderTensionSec || ex.healthTelemetry.timeUnderTensionSec || 0);
                            telemetryTutSec = Math.min(setsCount * 75, rawTut);
                        }
                        const tutSec = Math.max(setTutSec, telemetryTutSec);
                        if (!ex.isInterSetExtra) {
                            if (tutSec >= 200) baseRecoveryHours += 4;
                            else if (tutSec >= 120) baseRecoveryHours += 2;
                        }

                        const exPeakHr = Number(
                            (ex.healthTelemetry && (ex.healthTelemetry.peakHeartrate || ex.healthTelemetry.maxHeartrate)) ||
                            (log.healthSummary && log.healthSummary.heartrateMax) || 0
                        );
                        const exAvgHr = Number(
                            (ex.healthTelemetry && ex.healthTelemetry.avgHeartrate) ||
                            (log.healthSummary && log.healthSummary.heartrateAvg) || 0
                        );
                        const exHrr = Number((ex.healthTelemetry && ex.healthTelemetry.heartrateRecovery) || 0);
                        if (exPeakHr >= 165 || exAvgHr >= 145) baseRecoveryHours += 4;
                        else if (exPeakHr >= 150 || exAvgHr >= 135) baseRecoveryHours += 2;
                        if (exHrr > 0 && exHrr < 15) baseRecoveryHours += 2;

                        if (sessionRpe !== null) {
                            if (sessionRpe >= 9.5) baseRecoveryHours += 6;
                            else if (sessionRpe >= 8.5) baseRecoveryHours += 4;
                            else if (sessionRpe <= 6.5) baseRecoveryHours -= 4;
                        }
                        if (setsCount >= 5) baseRecoveryHours += 4;
                        else if (setsCount === 4) baseRecoveryHours += 2;
                        if (isLogHighIntensityOverload) baseRecoveryHours += 8;

                        if (ex.isInterSetExtra || setsCount <= 1) {
                            baseRecoveryHours = Math.round(baseRecoveryHours * 0.55);
                        }
                        baseRecoveryHours = Math.max(24, Math.min(isLogHighIntensityOverload ? 68 : 62, baseRecoveryHours));

                        // Saatlik kademeli yorgunluk katsayısı (0 ile 1 arası): Toparlanma penceresi içinde yüksek, pencere dolunca 0!
                        const fatigueDecay = ageHours < baseRecoveryHours
                            ? Math.max(0, 1 - Math.pow(ageHours / baseRecoveryHours, 1.35))
                            : 0;
                        const isCurrentlyFatiguedByEx = fatigueDecay >= 0.25 || (isLatestLog && ageHours <= 60 && hadSetDropOff);

                        const subKeyWeight = isCurrentlyFatiguedByEx
                            ? Math.round((8 + (fatigueDecay * 8)) * 10) / 10
                            : (isWithin7d ? (isThisCalendarWeek ? 5 : 2.5) : (isWithin14d ? 0.6 : 0));

                        if (subKeyWeight > 0) {
                            recordExObj(ex, subKeyWeight, isCurrentlyFatiguedByEx, isThisCalendarWeek, isLatestLog);
                        }

                        // 31 Alt Kas Bölmesi Hacim ve Yorgunluk İşlemesi (Birincil 1.0x / İkincil 0.35x)
                        const anat = (typeof getExerciseAnatomy === 'function') ? getExerciseAnatomy(dbEx) : null;
                        const p31 = (anat && Array.isArray(anat.primarySubKeys) && anat.primarySubKeys.length > 0)
                            ? anat.primarySubKeys
                            : (typeof getExercisePrimaryMuscleKeys === 'function' ? getExercisePrimaryMuscleKeys(dbEx) : []);
                        const s31 = (anat && Array.isArray(anat.secondarySubKeys)) ? anat.secondarySubKeys : [];
                        const p31Set = new Set(p31);
                        const isExTrueOverload = (sessionRpe !== null && sessionRpe >= 9) || setsCount >= 5 || hadSetDropOff === true || isLogHighIntensityOverload;

                        p31.forEach(pk => {
                            subKey31Sets30d[pk] = (subKey31Sets30d[pk] || 0) + setsCount;
                            if (isWithin7d) subKey31Sets7d[pk] = (subKey31Sets7d[pk] || 0) + setsCount;
                            if (isThisCalendarWeek) thisWeekSubKey31Sets[pk] = (thisWeekSubKey31Sets[pk] || 0) + setsCount;
                            if (fatigueDecay > 0) subKey31Fatigue[pk] = (subKey31Fatigue[pk] || 0) + (setsCount * fatigueDecay);
                            if (isLatestLog && ageHours <= 60 && hadSetDropOff) {
                                subKey31Fatigue[pk] = (subKey31Fatigue[pk] || 0) + 1.4;
                                fatiguedSubKeys48h.add((typeof SUB31_BROAD_LOOKUP === 'object' && SUB31_BROAD_LOOKUP[pk]) || pk);
                            }
                            if (!ex.isInterSetExtra) {
                                sessionPrimarySetsByPk[pk] = (sessionPrimarySetsByPk[pk] || 0) + setsCount;
                                const dYmd = toLocalYmdString(dObj);
                                const isAdjacentDay = dYmd === yesterdayYmd || dYmd === refYmd || (ageHours >= 0 && ageHours <= 34);
                                if (isAdjacentDay) {
                                    adjacentPrevDaySubKeys31.add(pk);
                                } else if (ageHours > 34 && ageHours < 46) {
                                    if (isExTrueOverload || sessionPrimarySetsByPk[pk] >= 5) {
                                        adjacentPrevDaySubKeys31.add(pk);
                                        sessionOverloadPks.add(pk);
                                    }
                                    prev48hPrimarySubKeys31.add(pk);
                                } else if (ageHours >= 46 && ageHours <= 60) {
                                    prev48hPrimarySubKeys31.add(pk);
                                }
                            }
                            if (isLatestLog && !ex.isInterSetExtra) {
                                lastSessionSubKeys31.add(pk);
                                lastSessionSubKey31Sets[pk] = (lastSessionSubKey31Sets[pk] || 0) + setsCount;
                            }
                        });
                        s31.forEach(sk => {
                            if (p31Set.has(sk)) return;
                            const secVal = Math.round(setsCount * 0.35 * 100) / 100;
                            subKey31Sets30d[sk] = (subKey31Sets30d[sk] || 0) + secVal;
                            if (isWithin7d) subKey31Sets7d[sk] = (subKey31Sets7d[sk] || 0) + secVal;
                            if (isThisCalendarWeek) thisWeekSubKey31Sets[sk] = (thisWeekSubKey31Sets[sk] || 0) + secVal;
                            if (fatigueDecay > 0) subKey31Fatigue[sk] = (subKey31Fatigue[sk] || 0) + (secVal * fatigueDecay * 0.65);
                            if (isLatestLog && !ex.isInterSetExtra) {
                                lastSessionSubKey31Sets[sk] = (lastSessionSubKey31Sets[sk] || 0) + secVal;
                            }
                        });

                        // Baldır (Kalf) hacmini genel Bacak toplamının içinde kaybolmaması için ayrıca takip et (kardiyo-özel ip atlama hariç)
                        const hitsCalvesPrimary = !isCardioOnlyEx && (rawPrimName === 'Kalf' || p31.some(k => k === 'calves_gastroc' || k === 'calves_soleus'));
                        const hitsCalvesSecondary = !isCardioOnlyEx && !hitsCalvesPrimary && s31.some(k => k === 'calves_gastroc' || k === 'calves_soleus');
                        if (hitsCalvesPrimary || hitsCalvesSecondary) {
                            const cVal = hitsCalvesPrimary ? setsCount : Math.round(setsCount * 0.35 * 10) / 10;
                            calvesSets30d += cVal;
                            if (isWithin7d) calvesSets7d += cVal;
                            if (fatigueDecay > 0) calvesSets48h += cVal * (hitsCalvesPrimary ? fatigueDecay : fatigueDecay * 0.6);
                        }

                        const addMuscleVolume = (mKey, val, mFatigueDecay, gKey = null, isDirectPrimary = false) => {
                            if (mKey && val > 0) {
                                muscleSets30d[mKey] = (muscleSets30d[mKey] || 0) + val;
                                if (isWithin14d) muscleSets14d[mKey] = (muscleSets14d[mKey] || 0) + val;
                                if (isWithin7d)  muscleSets7d[mKey]  = (muscleSets7d[mKey] || 0) + val;
                                if (mFatigueDecay > 0) {
                                    muscleSets48h[mKey] = (muscleSets48h[mKey] || 0) + (val * mFatigueDecay);
                                }
                                if (isLatestLog) lastSessionMuscleSets[mKey] = (lastSessionMuscleSets[mKey] || 0) + val;
                                if (isThisCalendarWeek) thisWeekMuscleSets[mKey] = (thisWeekMuscleSets[mKey] || 0) + val;
                            }
                            if (gKey && val > 0 && !(gKey === 'Kalf' && isCardioOnlyEx)) {
                                granularSets30d[gKey] = (granularSets30d[gKey] || 0) + val;
                                if (isWithin7d) {
                                    granularSets7d[gKey] = (granularSets7d[gKey] || 0) + val;
                                    if (isDirectPrimary) {
                                        directPrimaryMuscleSets7d[gKey] = (directPrimaryMuscleSets7d[gKey] || 0) + val;
                                    }
                                }
                                if (mFatigueDecay > 0) granularSets48h[gKey] = (granularSets48h[gKey] || 0) + (val * mFatigueDecay);
                                if (isLatestLog) granularLastSessionSets[gKey] = (granularLastSessionSets[gKey] || 0) + val;
                            }
                        };

                        addMuscleVolume(primName, setsCount, fatigueDecay, granPrimName, true);

                        const countedContextPrimaries = new Set([primName]);
                        const countedGranularPrimaries = new Set([granPrimName]);
                        if (spec && Array.isArray(spec.extraPrimaries)) {
                            spec.extraPrimaries.forEach(extraRaw => {
                                const extraMapped = mapAcademicToContextMuscle(extraRaw);
                                const extraGran = mapAcademicToGranularMuscle(extraRaw);
                                const mTarget = (extraMapped && !countedContextPrimaries.has(extraMapped)) ? extraMapped : null;
                                const gTarget = (extraGran && !countedGranularPrimaries.has(extraGran)) ? extraGran : null;
                                if (mTarget) countedContextPrimaries.add(mTarget);
                                if (gTarget) countedGranularPrimaries.add(gTarget);
                                if (mTarget || gTarget) {
                                    addMuscleVolume(mTarget, setsCount, fatigueDecay, gTarget, true);
                                }
                            });
                        }

                        // Bileşik hareketlerin ikincil kas katkılarını da hesaba kat
                        if (spec && spec.sec && typeof spec.sec === 'object') {
                            Object.entries(spec.sec).forEach(([secRaw, factor]) => {
                                const secMapped = mapAcademicToContextMuscle(secRaw);
                                const secGranMapped = mapAcademicToGranularMuscle(secRaw);
                                const secSets = Math.round(setsCount * (Number(factor) || 0.35) * 10) / 10;
                                const mTarget = (secMapped && !countedContextPrimaries.has(secMapped)) ? secMapped : null;
                                const gTarget = (secGranMapped && !countedGranularPrimaries.has(secGranMapped)) ? secGranMapped : null;
                                if (mTarget || gTarget) {
                                    addMuscleVolume(mTarget, secSets, fatigueDecay * 0.65, gTarget, false);
                                }
                            });
                        }
                    });
                    if (!log.isVirtualPlanned && isWithin7d && logHasStrengthExercise) {
                        totalStrengthSessionsLastWeek++;
                    }
                });
            } catch (e) {}

            // 2. Pop-up üzerinden bildirilen kayıtsız yorgunluk (yalnızca yakın zamanlı ilk seans için geçerli)
            if (includePrecheck) {
                const precheck = window.activePrecheckState || { fatigue: 'none' };
                if (precheck.fatigue === 'legs') {
                    muscleSets48h['Bacak'] = Math.max(muscleSets48h['Bacak'] || 0, 6);
                    ['legs_quad', 'legs_hamstrings', 'legs_glutes', 'legs_calves'].forEach(sk => fatiguedSubKeys48h.add(sk));
                    ['legs_quad_outer', 'legs_quad_inner', 'legs_quad_mid', 'legs_ham_curl', 'legs_ham_hinge', 'legs_ham_chain', 'legs_glutes_max', 'legs_glutes_med', 'legs_glutes_min'].forEach(k31 => {
                        subKey31Fatigue[k31] = Math.max(subKey31Fatigue[k31] || 0, 3);
                    });
                    hadSpinalHinge48h = true;
                } else if (precheck.fatigue === 'upper') {
                    muscleSets48h['Göğüs'] = Math.max(muscleSets48h['Göğüs'] || 0, 6);
                    muscleSets48h['Sırt'] = Math.max(muscleSets48h['Sırt'] || 0, 6);
                    muscleSets48h['Omuz'] = Math.max(muscleSets48h['Omuz'] || 0, 6);
                    ['chest_mid', 'chest_upper', 'back_lats', 'back_mid', 'shoulders_side', 'shoulders_rear', 'shoulders_front'].forEach(sk => fatiguedSubKeys48h.add(sk));
                    ['chest_upper', 'chest_mid', 'chest_lower', 'back_lats', 'back_mid', 'traps', 'shoulders_front', 'shoulders_side', 'shoulders_rear'].forEach(k31 => {
                        subKey31Fatigue[k31] = Math.max(subKey31Fatigue[k31] || 0, 3);
                    });
                } else if (precheck.fatigue === 'back') {
                    muscleSets48h['Sırt'] = Math.max(muscleSets48h['Sırt'] || 0, 6);
                    ['back_lats', 'back_mid'].forEach(sk => fatiguedSubKeys48h.add(sk));
                    ['back_lats', 'back_mid', 'back_lower'].forEach(k31 => {
                        subKey31Fatigue[k31] = Math.max(subKey31Fatigue[k31] || 0, 3);
                    });
                    hadSpinalHinge48h = true;
                }
            }

            // 3. 31 Alt Bölge Eksik & Doygunluk Tespiti (kardiyo-özel calves_tibialis güç açığı sayılmaz)
            if (typeof SUB31_BROAD_LOOKUP === 'object' && SUB31_BROAD_LOOKUP) {
                Object.keys(SUB31_BROAD_LOOKUP).forEach(k31 => {
                    const lastSubSets = lastSessionSubKey31Sets[k31] || 0;
                    if (lastSessionHoursAgo !== null && lastSessionHoursAgo <= 60 && lastSubSets >= 3.3) {
                        subKey31Fatigue[k31] = Math.max(subKey31Fatigue[k31] || 0, 2.2);
                        fatiguedSubKeys48h.add(SUB31_BROAD_LOOKUP[k31] || k31);
                    }
                    const v7 = subKey31Sets7d[k31] || 0;
                    const f48 = subKey31Fatigue[k31] || 0;
                    if (v7 >= 6.5) {
                        saturatedSubKeys31.add(k31);
                    }
                    if (f48 >= 1.8) {
                        fatiguedSubKeys48h.add(SUB31_BROAD_LOOKUP[k31] || k31);
                    } else if (f48 < 1.2 && v7 < 1.5 && k31 !== 'calves_tibialis') {
                        deficitSubKeys31.add(k31);
                    }
                });
            }

            // 4. 10 Ana Kas Grubu Yorgunluk, Doğrudan Birincil Eksik ve 7 Günlük Doygunluk Freni
            const standardMuscleDefs = [
                { name: 'Sırt', aggName: 'Sırt', focusKey: 'back', subKeys: ['back_lats', 'back_mid'], min7d: 8, max7d: 16, min30d: 20 },
                { name: 'Ön Bacak', aggName: 'Bacak', focusKey: 'quads', subKeys: ['legs_quad'], min7d: 5, max7d: 11, min30d: 14 },
                { name: 'Arka Bacak', aggName: 'Bacak', focusKey: 'hamstrings', subKeys: ['legs_hamstrings'], min7d: 4, max7d: 10, min30d: 12 },
                { name: 'Kalça', aggName: 'Bacak', focusKey: 'glutes', subKeys: ['legs_glutes'], min7d: 4, max7d: 10, min30d: 12 },
                { name: 'Omuz', aggName: 'Omuz', focusKey: 'shoulders', subKeys: ['shoulders_side', 'shoulders_rear', 'shoulders_front'], min7d: 6, max7d: 13, min30d: 16 },
                { name: 'Göğüs', aggName: 'Göğüs', focusKey: 'chest', subKeys: ['chest_mid', 'chest_upper'], min7d: 8, max7d: 15, min30d: 20 },
                { name: 'Ön Kol/Biceps', aggName: 'Ön Kol/Biceps', focusKey: 'biceps', subKeys: ['biceps'], min7d: 4, max7d: 11, min30d: 12 },
                { name: 'Arka Kol/Triceps', aggName: 'Arka Kol/Triceps', focusKey: 'triceps', subKeys: ['triceps_long', 'triceps_lateral'], min7d: 4, max7d: 11, min30d: 12 },
                { name: 'Karın/Core', aggName: 'Karın/Core', focusKey: 'core', subKeys: ['core_front', 'core_obliques'], min7d: 4, max7d: 12, min30d: 12 },
                { name: 'Kalf', aggName: 'Kalf', focusKey: 'calves', subKeys: ['calves_gastroc', 'calves_soleus'], min7d: 2, max7d: 8, min30d: 6, isAccessory: true }
            ];

            const fatiguedMuscles48h = [];
            const neglectedMuscles7d = [];
            const neglectedMuscles30d = [];
            const saturatedMuscles7d = [];
            const saturatedFocusKeys = [];
            const deficitFocusKeys = [];

            // Toplu Bacak yorgunluk/doygunluk kontrolü (mevcut UI ve precheck uyumu için)
            const aggLeg48 = Math.round((muscleSets48h['Bacak'] || 0) * 10) / 10;
            const aggLeg7 = Math.round((muscleSets7d['Bacak'] || 0) * 10) / 10;
            const aggLegTaxed = lastSessionHoursAgo !== null && lastSessionHoursAgo <= 60 && (Number(lastSessionMuscleSets['Bacak']) || 0) >= 7;
            if ((aggLeg48 >= 3.0 && (lastSessionHoursAgo === null || lastSessionHoursAgo < 40 || aggLeg48 >= 5.2)) || aggLegTaxed) {
                fatiguedMuscles48h.push('Bacak');
            }
            if (aggLeg7 >= 15 && !saturatedFocusKeys.includes('legs')) {
                saturatedFocusKeys.push('legs');
            }

            const scoredDefs = standardMuscleDefs.map(def => {
                const s48 = Math.round((granularSets48h[def.name] || 0) * 10) / 10;
                const s7  = Math.round((granularSets7d[def.name] || 0) * 10) / 10;
                const direct7 = Math.round((directPrimaryMuscleSets7d[def.name] || 0) * 10) / 10;
                const s30 = Math.round((granularSets30d[def.name] || 0) * 10) / 10;
                const singleSessionOverloadCap = Math.max(4.5, Math.round(def.min7d * 0.9));
                const taxedInLastSession = lastSessionHoursAgo !== null && lastSessionHoursAgo <= 60 && (Number(granularLastSessionSets[def.name]) || 0) >= singleSessionOverloadCap;
                const isFatigued = (s48 >= 3.0 && (lastSessionHoursAgo === null || lastSessionHoursAgo < 40 || s48 >= 5.2)) || taxedInLastSession;
                const isSaturated = s7 >= def.max7d;
                if (isFatigued) {
                    if (!fatiguedMuscles48h.includes(def.name)) fatiguedMuscles48h.push(def.name);
                    if (def.aggName && !fatiguedMuscles48h.includes(def.aggName)) fatiguedMuscles48h.push(def.aggName);
                }
                if (isSaturated) {
                    saturatedMuscles7d.push(`${def.name} (${Math.round(s7)} set)`);
                    if (!saturatedFocusKeys.includes(def.focusKey)) {
                        saturatedFocusKeys.push(def.focusKey);
                    }
                    if ((def.focusKey === 'quads' || def.focusKey === 'hamstrings' || def.focusKey === 'glutes') && !saturatedFocusKeys.includes('legs')) {
                        saturatedFocusKeys.push('legs');
                    }
                    if ((def.focusKey === 'biceps' || def.focusKey === 'triceps') && !saturatedFocusKeys.includes('arms')) {
                        saturatedFocusKeys.push('arms');
                    }
                }
                if (!isFatigued && (!def.isAccessory || totalStrengthSessionsLastWeek >= 1)) {
                    if (direct7 === 0 && s7 === 0) {
                        neglectedMuscles7d.push(`${def.name} (0 set)`);
                    } else if (direct7 === 0) {
                        neglectedMuscles7d.push(`${def.name} (0 doğrudan set)`);
                    } else if (s7 < def.min7d) {
                        const dispS7 = Math.round(s7) >= def.min7d ? Math.floor(s7) : Math.round(s7);
                        neglectedMuscles7d.push(`${def.name} (${dispS7} set)`);
                    }
                }
                if (s30 < def.min30d && s7 < def.min7d * 1.15 && (!def.isAccessory || totalStrengthSessionsLastWeek >= 1)) {
                    neglectedMuscles30d.push(`${def.name} (${Math.round(s30)} set/ay)`);
                }
                const ratio7d = s7 / def.min7d;
                const ratio30d = s30 / def.min30d;
                // Doğrudan 0 birincil set alan büyük kaslar en yüksek önceliği alır
                const directPenalty = (direct7 === 0 && !def.isAccessory) ? -2 : (def.isAccessory ? 1.5 : 0);
                return Object.assign({}, def, { s48, s7, direct7, s30, isFatigued, isSaturated, deficitScore: directPenalty + (ratio7d * 0.65) + (ratio30d * 0.35) });
            }).sort((a, b) => a.deficitScore - b.deficitScore);

            scoredDefs.forEach(item => {
                if (item.isAccessory && totalStrengthSessionsLastWeek === 0) return;
                if (item.isAccessory && totalStrengthSessionsLastWeek >= 1 && saturatedMuscles7d.length === 0 && item.s30 >= 6) return;
                const needsVolume = item.direct7 === 0 || item.s7 < item.min7d || (item.s7 < item.min7d * 1.15 && item.s30 < item.min30d);
                if (!item.isFatigued && !item.isSaturated && needsVolume) {
                    if (!deficitFocusKeys.includes(item.focusKey)) {
                        deficitFocusKeys.push(item.focusKey);
                    }
                    item.subKeys.forEach(sk => {
                        if (!fatiguedSubKeys48h.has(sk)) {
                            deficitSubKeys.add(sk);
                        }
                    });
                }
            });

            // 5. Kas İçi Alt Bölge Boşlukları (Örn: Ön/Yan Omuz çalıştı ama Arka Omuz 0 set; Orta Göğüs çalıştı ama Üst Göğüs 0 set; Bacak çok çalıştı ama Baldır 0 set!)
            const rearDelt7d = subKey31Sets7d['shoulders_rear'] || 0;
            const frontSideDelt7d = (subKey31Sets7d['shoulders_front'] || 0) + (subKey31Sets7d['shoulders_side'] || 0);
            if (rearDelt7d < 1.5 && (subKey31Fatigue['shoulders_rear'] || 0) < 1.2) {
                deficitSubKeys.add('shoulders_rear');
                if (frontSideDelt7d >= 3 || totalStrengthSessionsLastWeek >= 1) {
                    if (!neglectedMuscles7d.some(x => x.startsWith('Arka Omuz'))) {
                        neglectedMuscles7d.push(`Arka Omuz (${Math.round(rearDelt7d)} set)`);
                    }
                    if (!deficitFocusKeys.includes('rear_delt')) deficitFocusKeys.push('rear_delt');
                }
            }

            const upperChest7d = subKey31Sets7d['chest_upper'] || 0;
            const midChest7d = subKey31Sets7d['chest_mid'] || 0;
            if (upperChest7d < 1.5 && (subKey31Fatigue['chest_upper'] || 0) < 1.2) {
                deficitSubKeys.add('chest_upper');
                if (midChest7d >= 3 && !deficitFocusKeys.includes('upper_chest')) {
                    if (!neglectedMuscles7d.some(x => x.startsWith('Üst Göğüs'))) {
                        neglectedMuscles7d.push(`Üst Göğüs (${Math.round(upperChest7d)} set)`);
                    }
                    deficitFocusKeys.push('upper_chest');
                }
            }

            if (calvesSets7d < 2 && calvesSets48h < 1.5 && totalStrengthSessionsLastWeek >= 1) {
                deficitSubKeys.add('legs_calves');
                if (calvesSets7d === 0 && !neglectedMuscles7d.some(x => x.startsWith('Kalf') || x.startsWith('Baldır'))) {
                    neglectedMuscles7d.push('Baldır (0 set)');
                }
                if ((saturatedMuscles7d.length > 0 || calvesSets30d < 6) && !deficitFocusKeys.includes('calves')) {
                    deficitFocusKeys.push('calves');
                }
            }

            try {
                const uidForSched = typeof getActiveUserId === 'function' ? getActiveUserId() : null;
                if (uidForSched && yesterdayYmd) {
                    let hadYesterdayDateEntry = false;
                    const rawSched = localStorage.getItem(`celik_kodu_date_schedule_${uidForSched}`);
                    const dateSched = rawSched ? JSON.parse(rawSched) : null;
                    const yEntry = dateSched && dateSched[yesterdayYmd];
                    if (yEntry) {
                        hadYesterdayDateEntry = true;
                        if (!yEntry.rest) {
                            if (Array.isArray(yEntry.primarySubKeys)) {
                                yEntry.primarySubKeys.forEach(pk => { if (pk) adjacentPrevDaySubKeys31.add(String(pk)); });
                            }
                            const yExList = Array.isArray(yEntry.exercises)
                                ? yEntry.exercises
                                : (yEntry.customWorkout && Array.isArray(yEntry.customWorkout.exercises) ? yEntry.customWorkout.exercises : []);
                            yExList.forEach(ex => {
                                const dbEx = resolveDbExercise(ex);
                                const anat = (typeof getExerciseAnatomy === 'function') ? getExerciseAnatomy(dbEx) : null;
                                if (anat && Array.isArray(anat.primarySubKeys) && anat.primarySubKeys.length > 0) {
                                    anat.primarySubKeys.forEach(pk => adjacentPrevDaySubKeys31.add(pk));
                                } else if (typeof getExercisePrimaryMuscleKeys === 'function') {
                                    getExercisePrimaryMuscleKeys(dbEx).forEach(pk => adjacentPrevDaySubKeys31.add(pk));
                                }
                            });
                        }
                    }
                    if (!hadYesterdayDateEntry) {
                        const rawWk = localStorage.getItem(`celik_kodu_weekly_schedule_${uidForSched}`);
                        const wkSched = rawWk ? JSON.parse(rawWk) : null;
                        const yDayIdx = yesterdayRefObj.getDay();
                        const wkEntry = wkSched && wkSched[yDayIdx];
                        if (wkEntry && !wkEntry.rest) {
                            if (Array.isArray(wkEntry.primarySubKeys)) {
                                wkEntry.primarySubKeys.forEach(pk => { if (pk) adjacentPrevDaySubKeys31.add(String(pk)); });
                            }
                            const wkExList = Array.isArray(wkEntry.exercises)
                                ? wkEntry.exercises
                                : (wkEntry.customWorkout && Array.isArray(wkEntry.customWorkout.exercises) ? wkEntry.customWorkout.exercises : []);
                            wkExList.forEach(ex => {
                                const dbEx = resolveDbExercise(ex);
                                const anat = (typeof getExerciseAnatomy === 'function') ? getExerciseAnatomy(dbEx) : null;
                                if (anat && Array.isArray(anat.primarySubKeys) && anat.primarySubKeys.length > 0) {
                                    anat.primarySubKeys.forEach(pk => adjacentPrevDaySubKeys31.add(pk));
                                } else if (typeof getExercisePrimaryMuscleKeys === 'function') {
                                    getExercisePrimaryMuscleKeys(dbEx).forEach(pk => adjacentPrevDaySubKeys31.add(pk));
                                }
                            });
                        }
                    }
                }
            } catch (e) {}

            return {
                referenceTimeMs: nowMs,
                usedExerciseIds,
                cooldown3dIds,
                thisWeekExerciseIds,
                recent14dExerciseIds,
                lastSessionExerciseIds,
                lastSessionFamilies,
                lastSessionSubKeys,
                lastSessionSubKeys31,
                adjacentPrevDaySubKeys31,
                prev48hPrimarySubKeys31,
                lastSessionMuscleSets,
                thisWeekMuscleSets,
                thisWeekSubKey31Sets,
                granularSets7d,
                directPrimaryMuscleSets7d,
                lastSessionHadSpinalHinge,
                overusedExerciseIds30d,
                subKeyVolume,
                subKey31Sets7d,
                subKey31Sets30d,
                subKey31Fatigue,
                deficitSubKeys31,
                saturatedSubKeys31,
                usedFinishers,
                fatiguedSubKeys48h,
                fatiguedMuscles48h,
                hadSpinalHinge48h,
                lastSessionTitle,
                lastSessionHoursAgo,
                neglectedMuscles7d,
                neglectedMuscles30d,
                saturatedMuscles7d,
                saturatedFocusKeys,
                deficitFocusKeys,
                deficitSubKeys,
                totalSessionsLastWeek,
                totalStrengthSessionsLastWeek,
                totalSessionsMonth
            };
        }
        window.getRecentAndScheduledMuscleContext = getRecentAndScheduledMuscleContext;

        async function parseUserWishWithGemini(userWish) {
            if (!userWish || !userWish.trim()) return null;

            const trimmed = userWish.trim();
            if (window._cachedGeminiWishAnalysis && window._cachedGeminiWishText === trimmed) {
                return window._cachedGeminiWishAnalysis;
            }

            const prompt = `Sen profesyonel bir fitness ve biyomekanik uzmanı yapay zekasın.
Kullanıcının antrenman oluştururken girdiği özel istek ve kısıtlama notunu analiz et.

KULLANICI NOTU:
"${trimmed}"

GÖREVLER:
1. Kullanıcının KESİNLİKLE İSTEMEDİĞİ, yapamadığı, ağrı/sakatlık veya salon uygunsuzluğu (alan darlığı, yürüyüş koridoru olmaması vb.) nedeniyle PROGRAMDAN ÇIKARILMASI GEREKEN egzersiz isimlerini (excludedExerciseNames) ve anahtar kelimelerini (excludedKeywords) çıkar. Hem Türkçe hem İngilizce eşanlamlılarını (ör. pullup, chinup, barfiks, farmer walk, walking lunge, carry vb.) dahil et.
2. Kullanıcının özellikle ODAKLANMAK istediği kas gruplarını (focusMuscles: 'göğüs', 'omuz', 'bacak', 'kol', 'sırt', 'core') tespit et. (DİKKAT: Kullanıcı bir hareketi veya kası İSTEMİYORSA, onu asla focusMuscles listesine EKLEME!).
3. Kullanıcı antrenman tarzı belirttiyse preferredDoctrine alanını seç (belirtmediyse null):
   - "func_hybrid": fonksiyonel fitness ağırlıklı, atletik, crossfit, kettlebell ağırlıklı, kondisyon ağırlıklı
   - "func_pure": tamamen/saf fonksiyonel veya saf kondisyon
   - "balanced_hybrid": dengeli, yarı yarıya kas ve fonksiyonel
   - "bb_pure": saf kas, bodybuilding, izole hipertrofi odaklı
   - null: özel tarz tercihi yoksa
4. Kullanıcı sayısal hareket dağılımı veya oranı belirttiyse (ör. "2 fonksiyonel fitness 1 izole hareket olsun", "3 sırt 2 kol", "2 bileşik 1 izole") exerciseMix dizisini çıkar:
   - Her öğe: { "count": <pozitif tamsayı 1-12>, "bucket": "functional"|"isolation"|"compound"|"conditioning"|"chest"|"back"|"shoulders"|"arms"|"biceps"|"triceps"|"legs"|"core" }
   - Sayısal dağılım yoksa [] döndür.
5. Kullanıcıya hitaben 1-2 cümlelik net, zeki ve profesyonel bir antrenör özeti (summary) yaz.

Aşağıdaki JSON şemasında çıktı ver (kod bloğu içinde):
\`\`\`json
{
  "excludedExerciseNames": ["Barfiks", "Pull-Up", "Chin-Up", "Farmer's Walk", "Walking Lunge"],
  "excludedKeywords": ["barfiks", "pullup", "chinup", "farmer", "walk", "carry", "yürüyüş"],
  "focusMuscles": [],
  "preferredDoctrine": null,
  "exerciseMix": [],
  "summary": "Barfiks varyasyonları ve yürüyüş mesafesi gerektiren Farmer's Walk türevleri programdan tamamen çıkarıldı."
}
\`\`\``;

            const sysPrompt = "Sen Çelik Kodu fitness platformunun Baş Biyomekanik Mimarı Yapay Zekasısın. Kullanıcı isteklerini derinlemesine anlayıp katı kısıtlamaları belirleyerek sadece JSON döndürürsün.";

            try {
                if (typeof callGeminiAPI !== 'function') return null;
                const responseText = await callGeminiAPI(prompt, sysPrompt, '', 1000);
                if (!responseText) return null;

                let parsed = null;
                const jsonMatch = responseText.match(/```(?:json)?\s*([\s\S]*?)\s*```/);
                if (jsonMatch) {
                    parsed = JSON.parse(jsonMatch[1]);
                } else {
                    const rawMatch = responseText.match(/\{[\s\S]*\}/);
                    if (rawMatch) parsed = JSON.parse(rawMatch[0]);
                }

                if (parsed && typeof parsed === 'object') {
                    const validBuckets = new Set(['functional', 'isolation', 'compound', 'conditioning', 'chest', 'back', 'shoulders', 'arms', 'biceps', 'triceps', 'legs', 'core']);
                    const prefDoc = (typeof parsed.preferredDoctrine === 'string' && AI_DOCTRINES[parsed.preferredDoctrine])
                        ? parsed.preferredDoctrine
                        : null;
                    const parsedMix = Array.isArray(parsed.exerciseMix)
                        ? parsed.exerciseMix
                            .filter(m => m && validBuckets.has(String(m.bucket || '').trim()) && parseInt(m.count, 10) >= 1 && parseInt(m.count, 10) <= 12)
                            .map(m => ({ bucket: String(m.bucket).trim(), count: parseInt(m.count, 10) }))
                        : [];
                    const result = {
                        excludedExerciseNames: Array.isArray(parsed.excludedExerciseNames) ? parsed.excludedExerciseNames : [],
                        excludedKeywords: Array.isArray(parsed.excludedKeywords) ? parsed.excludedKeywords.map(k => String(k).toLocaleLowerCase('tr-TR').trim()).filter(Boolean) : [],
                        focusMuscles: Array.isArray(parsed.focusMuscles) ? parsed.focusMuscles.map(m => String(m).toLocaleLowerCase('tr-TR').trim()).filter(Boolean) : [],
                        preferredDoctrine: prefDoc,
                        exerciseMix: parsedMix,
                        summary: parsed.summary || 'Özel istekleriniz yapay zeka tarafından analiz edilerek programa yansıtıldı.'
                    };
                    window._cachedGeminiWishText = trimmed;
                    window._cachedGeminiWishAnalysis = result;
                    window.lastGeminiWishAnalysis = result;
                    return result;
                }
            } catch (err) {
                console.warn('Gemini istek analizi çağrısında hata oluştu, yerel kurallara geçiliyor:', err);
            }
            return null;
        }
        window.parseUserWishWithGemini = parseUserWishWithGemini;

        function parseUserWishConstraints(wishText, catalog = null, aiAnalysis = null) {
            if (!wishText || !wishText.trim()) {
                return { excludedIds: new Set(), excludedKeywords: [], focusMuscles: [], appliedFilters: [], preferredDoctrine: null, preferredLevel: null, preferredGoal: null, exerciseMix: [], referencesPrevWorkout: false, wantsMissingMuscles: false, explicitFocusMuscles: [], mandatoryFocus: false, isOffTopicQuery: false, wantsMobilityOnly: false, wantsWeeklyPlan: false, requestedWeeklyDays: 0, requestedWeeklyTemplateKey: null, requestedWeeklyDayIndices: [], wantsExplicitCardio: false, wantsRepeatPrevWorkout: false, missingCatalogRequests: [] };
            }

            const trimmed = wishText.trim();
            const activeAi = aiAnalysis || (window.lastGeminiWishAnalysis && window._cachedGeminiWishText === trimmed ? window.lastGeminiWishAnalysis : null);

            const foldTrAscii = (s) => ((typeof normSearchText === 'function') ? normSearchText(s) : String(s || '').toLowerCase())
                .replace(/ğ/g, 'g').replace(/ş/g, 's').replace(/ç/g, 'c').replace(/ü/g, 'u').replace(/ö/g, 'o');
            const raw = trimmed.toLocaleLowerCase('tr-TR');
            const normRaw = foldTrAscii(trimmed);
            const wantsRepeatPrevWorkout = /(dunku|onceki|son)\s+(?:antrenman\w*|antreman\w*|seans\w*|program\w*).*(ayni|tekrar|birebir|yeniden)|(ayni|birebir)\s+(?:hareket\w*|program\w*).*tekrar/.test(normRaw);
            const referencesPrevWorkout = !wantsRepeatPrevWorkout && /(onceki|dunku|gecen|son|evvelki)\s+(?:yaptigim\s+)?(?:antrenman\w*|antreman\w*|idman\w*|seans\w*|program\w*)/.test(normRaw);
            const wantsMissingMuscles = /(eksik\s*(?:kalan\s*)?(?:kas\w*|bolge\w*)|calismayan\s*(?:kas\w*|bolge\w*)|kalan\s*(?:kas\w*|bolge\w*)|tamamlayici)/.test(normRaw) ||
                (referencesPrevWorkout && /(baz\s+alarak|dikkate\s+alarak|gore|farkli|diger)/.test(normRaw));
            const hasProgramActionVerb = /(hazirla|kur|olustur|ekle|cikar|degistir|guncelle|superset|devre|haftalik\s*(?:program|plan)|(?:program|antrenman|antreman|seans)\s*(?:yap|yaz|ver|oner))/.test(normRaw);
            const isNutritionOrChatTopic = /(ne\s*yemeliyim|beslen|yemek|kalori|protein|kreatin|takviye|supplement|uyku|kac\s*kilo\s*(dambil|agirlik).*basla|normal\s*mi|merhaba|nasilsin|selam)/.test(normRaw);
            const isOffTopicQuery = Boolean(isNutritionOrChatTopic && !hasProgramActionVerb);
            const hasStrengthMuscleWord = /(gogus|sirt|kanat|omuz|kol|biceps|triceps|bacak|kalca|karin|tum\s*vucut)/.test(normRaw);
            const wantsMobilityOnly = Boolean(/(sadece|yalnizca).*(mobilite|esneme|germe|yoga|pilates|stretching)|\b(mobilite|esneme|yoga)\s*(programi|antrenmani|seansi)\b/.test(normRaw) && !hasStrengthMuscleWord);

            const dayNameToIdx = { pazartesi: 1, sali: 2, carsamba: 3, persembe: 4, cuma: 5, cumartesi: 6, pazar: 0 };
            const requestedWeeklyDayIndices = [];
            const dayMatches = normRaw.match(/\b(pazartesi|sali|carsamba|persembe|cuma|cumartesi|pazar)\b/g) || [];
            dayMatches.forEach(dn => {
                const idx = dayNameToIdx[dn];
                if (idx !== undefined && !requestedWeeklyDayIndices.includes(idx)) requestedWeeklyDayIndices.push(idx);
            });
            const weeklyDayNumMatch = normRaw.match(/(\d)\s*gunluk/);
            const requestedWeeklyDays = requestedWeeklyDayIndices.length >= 2
                ? requestedWeeklyDayIndices.length
                : (weeklyDayNumMatch ? parseInt(weeklyDayNumMatch[1], 10) : (/\bhaftalik\b/.test(normRaw) ? 3 : 0));
            const wantsWeeklyPlan = Boolean(
                /(haftalik\s*(program|plan|antrenman|antreman)|(\d)\s*gunluk\s*(haftalik\s*)?(program|plan|antrenman|antreman))/.test(normRaw) ||
                requestedWeeklyDayIndices.length >= 2
            );
            let requestedWeeklyTemplateKey = null;
            if (wantsWeeklyPlan) {
                if (requestedWeeklyDays >= 4) requestedWeeklyTemplateKey = 'upper_lower_4day';
                else if (/tum\s*vucut/.test(normRaw)) requestedWeeklyTemplateKey = 'fullbody_3day';
                else if (/akis|kompleks/.test(normRaw)) requestedWeeklyTemplateKey = 'flow_complex_3day';
                else requestedWeeklyTemplateKey = 'upper_lower_full';
            }
            const wantsExplicitCardio = Boolean(/\b(kosu|yuruyus|kurek|kardiyo|cardio)\b/.test(normRaw) && !/(kosu|yuruyus|kurek|kardiyo|cardio).*(istemiyorum|olmasin|haric)/.test(normRaw));
            const currentIntentRaw = raw
                .replace(/[^.,;\n]*?(?:^|\s)(?:önceki|onceki|dünkü|dunku|geçen|gecen|son|evvelki)\s+(?:yapt[ıi][ğg][ıi]m\s+)?(?:antrenman|antreman|idman|seans|program)[^\s.,;\n]*(?:\s+[^.,;\n]*?)?(?:baz\s+alarak|dikkate\s+alarak|göre|gore|sonra|ardından|ardindan|üstüne|ustune)\s*/gi, ' ')
                .trim() || raw;
            const normIntentRaw = foldTrAscii(currentIntentRaw);
            const mandatoryFocus = /mutlaka|kesinlikle|sart|ozellikle|en\s+az\s+iki/i.test(normIntentRaw);
            const excludedIds = new Set();
            const excludedKeywords = [];
            const focusMuscles = [];
            const appliedFilters = [];
            let preferredLevel = null;
            let preferredGoal = null;
            let preferredDoctrine = (activeAi && typeof activeAi.preferredDoctrine === 'string' && AI_DOCTRINES[activeAi.preferredDoctrine])
                ? activeAi.preferredDoctrine
                : null;
            const validMixBuckets = new Set(['functional', 'isolation', 'compound', 'conditioning', 'chest', 'back', 'shoulders', 'arms', 'biceps', 'triceps', 'legs', 'core']);
            const mixBucketLabels = {
                functional: 'Fonksiyonel',
                isolation: 'İzole',
                compound: 'Bileşik',
                conditioning: 'Kondisyon',
                chest: 'Göğüs',
                back: 'Sırt',
                shoulders: 'Omuz',
                arms: 'Kol',
                biceps: 'Biceps',
                triceps: 'Triceps',
                legs: 'Bacak',
                core: 'Karın'
            };
            let exerciseMix = (activeAi && Array.isArray(activeAi.exerciseMix))
                ? activeAi.exerciseMix
                    .filter(m => m && validMixBuckets.has(String(m.bucket || '').trim()) && parseInt(m.count, 10) >= 1 && parseInt(m.count, 10) <= 12)
                    .map(m => ({ bucket: String(m.bucket).trim(), count: parseInt(m.count, 10), label: mixBucketLabels[String(m.bucket).trim()] || String(m.bucket).trim() }))
                : [];
            const db = Array.isArray(catalog) && catalog.length > 0 ? catalog : (typeof EXERCISES_DB !== 'undefined' ? EXERCISES_DB : []);

            // 0. Doğrudan Gemini AI Analizini Entegre Et
            if (activeAi) {
                if (Array.isArray(activeAi.excludedKeywords)) {
                    activeAi.excludedKeywords.forEach(kw => {
                        const cleanKw = String(kw).toLocaleLowerCase('tr-TR').trim();
                        if (cleanKw && cleanKw.length >= 2) excludedKeywords.push(cleanKw);
                    });
                }
                if (Array.isArray(activeAi.focusMuscles)) {
                    activeAi.focusMuscles.forEach(m => {
                        const cleanM = String(m).toLocaleLowerCase('tr-TR').trim();
                        if (cleanM && !excludedKeywords.includes(cleanM)) focusMuscles.push(cleanM);
                    });
                }
                if (activeAi.summary) {
                    appliedFilters.push(`AI: ${activeAi.summary}`);
                }
                if (Array.isArray(activeAi.excludedExerciseNames)) {
                    activeAi.excludedExerciseNames.forEach(exName => {
                        const targetNameLow = String(exName).toLocaleLowerCase('tr-TR').trim();
                        if (!targetNameLow || targetNameLow.length < 3) return;
                        db.forEach(ex => {
                            const exNameLow = (ex.name || '').toLocaleLowerCase('tr-TR');
                            const exIdLow = (ex.id || '').toLocaleLowerCase('tr-TR');
                            if (exNameLow.includes(targetNameLow) || targetNameLow.includes(exNameLow) || exIdLow.includes(targetNameLow.replace(/\s+/g, '_'))) {
                                excludedIds.add(ex.id);
                                appliedFilters.push(`"${ex.name}" elendi (AI)`);
                            }
                        });
                    });
                }
            }

            // 1. Negasyon ve Kısıtlama Kalıpları ("ve" ile birleşen çoklu ağrılar için cümle düzeyinde yayılım)
            const negationRegex = /(istemiyorum|yapamiyorum|yapamam|olmasin|onerme|koyma|cikar|kaldir|sevmiyorum|uygun\s*degil|yasak|agritiyor|zorluyor|cekemiyorum|yapmiyorum|haric|disinda|yok)/i;
            const painRegex = /(agri|agriy|agrit|sakat|fiti[gk]|hassas|incin|problem|meniskus|zorla|dostu|yormadan|yorma|koru|koruyucu|baski\s*olmadan|yuk\s*bindirmeden|zarar\s*vermeden|hamile|gebe|tansiyon|hipertansiyon|skolyoz|asimetrik|denge)/i;
            const spatialRegex = /(dar|alan\s*yok|yer\s*yok|salon\s*uygun\s*degil|kucuk\s*salon|yuruyus|yurume|yurumeli|yer\s*dar|yurumeye\s*yer\s*yok|koridor\s*yok)/i;

            const sentences = normRaw.split(/[,.;\n]|\s+ama\s+|\s+fakat\s+|\s+ayrica\s+/).map(s => s.trim()).filter(Boolean);
            const clauseEntries = [];
            sentences.forEach(sent => {
                const sentNegated = negationRegex.test(sent);
                const sentPain = painRegex.test(sent);
                const parts = sent.split(/\s+ve\s+|\s+veya\s+/).map(p => p.trim()).filter(Boolean);
                parts.forEach(p => {
                    clauseEntries.push({
                        clause: p,
                        isNegated: negationRegex.test(p) || sentNegated,
                        hasPain: painRegex.test(p) || sentPain,
                        hasSpatial: spatialRegex.test(p)
                    });
                });
            });

            clauseEntries.forEach(({ clause, isNegated, hasPain, hasSpatial }) => {

                // Seviye / Hedef sinyalleri
                if (/(yeni\s*basla|baslangic|acemi|kolay\s*hareket|hafif\s*hareket|ilk\s*kez)/.test(clause)) {
                    preferredLevel = 'beginner';
                    appliedFilters.push('Başlangıç seviyesine uygun hareketler seçildi');
                } else if (/(ileri\s*seviye|zorlayici|profesyonel)/.test(clause)) {
                    preferredLevel = 'advanced';
                }
                if (/(yag\s*yak|kilo\s*ver|kondisyon|dayaniklilik)/.test(clause)) {
                    preferredGoal = 'endurance';
                } else if (/(saf\s*kuvvet|maksimal\s*guc|agir\s*kaldir)/.test(clause)) {
                    preferredGoal = 'strength';
                }

                // Mekan / Salon Kısıtlaması (Farmer's Walk, Walking Lunge, Carry)
                if (hasSpatial || (isNegated && /farmer|yuruyus|yurume|carry|tasima/.test(clause))) {
                    excludedKeywords.push('farmer', 'farmers_walk', 'walking_lunge', 'carry', 'suitcase_carry', 'yuruyus', 'yurume');
                    excludedIds.add('db_farmers_walk');
                    excludedIds.add('db_walking_lunge');
                    excludedIds.add('db_suitcase_carry');
                    appliedFilters.push("Yürüyüş/mesafe hareketleri (Farmer's Walk vb.) elendi");
                }

                // Hareket Bazlı Negasyon / Yapamama Kontrolleri
                if (isNegated || hasPain) {
                    if (/deadlift|rdl|romanian/.test(clause)) {
                        excludedKeywords.push('deadlift', 'rdl');
                        excludedIds.add('bb_deadlift');
                        excludedIds.add('db_rdl');
                        excludedIds.add('db_romanian_deadlift');
                        appliedFilters.push("Deadlift varyasyonları elendi");
                    }
                    if (/farmer|ciftci/.test(clause)) {
                        excludedKeywords.push('farmer', 'carry');
                        excludedIds.add('db_farmers_walk');
                        appliedFilters.push("Farmer's Walk elendi");
                    }
                    if (/burpee/.test(clause)) {
                        excludedKeywords.push('burpee');
                        excludedIds.add('bw_burpee');
                        appliedFilters.push("Burpee elendi");
                    }
                    if (/sinav|pushup|push up|push-up/.test(clause)) {
                        excludedKeywords.push('pushup', 'push_up', 'sinav');
                        excludedIds.add('bw_pushup');
                        excludedIds.add('bw_classic_pushup');
                        excludedIds.add('bw_incline_pushup');
                        excludedIds.add('bw_diamond_pushup');
                        appliedFilters.push("Şınav varyasyonları elendi");
                    }
                    if (/barfiks|pullup|pull up|chinup|chin up/.test(clause)) {
                        excludedKeywords.push('pullup', 'chinup', 'barfiks');
                        excludedIds.add('bw_pullup');
                        excludedIds.add('bw_chinup');
                        excludedIds.add('bw_inverted_row');
                        appliedFilters.push("Barfiks varyasyonları elendi");
                    }
                    if (/overhead|omuz pres|ohp|askeri pres/.test(clause)) {
                        excludedKeywords.push('overhead', 'standing_overhead', 'push_press');
                        excludedIds.add('db_overhead_press');
                        excludedIds.add('db_standing_overhead_press');
                        appliedFilters.push("Baş üstü omuz presleri elendi");
                    }
                    if (/lunge|adim/.test(clause)) {
                        excludedKeywords.push('lunge');
                        excludedIds.add('db_walking_lunge');
                        appliedFilters.push("Lunge varyasyonları elendi");
                    }
                    if (/squat|cokme|comelme/.test(clause)) {
                        excludedKeywords.push('squat');
                        appliedFilters.push("Squat varyasyonları elendi");
                    }
                    if (/dips|dip\b/.test(clause)) {
                        excludedKeywords.push('dips');
                        excludedIds.add('bw_dips');
                        appliedFilters.push("Dips elendi");
                    }
                    if (/swing/.test(clause)) {
                        excludedKeywords.push('swing');
                        excludedIds.add('db_swing');
                        excludedIds.add('kb_swing');
                        appliedFilters.push("Swing elendi");
                    }
                    if (/row|kurek/.test(clause) && /barbell/.test(clause)) {
                        excludedKeywords.push('bb_bent_over_row', 'bb_pendlay_row');
                        excludedIds.add('bb_bent_over_row');
                        excludedIds.add('bb_pendlay_row');
                        appliedFilters.push("Barbell Bent-Over Row elendi");
                    }
                    if (isNegated && /\b(bar|barbell|halter)\b/.test(clause) && !/barfiks|pullup|chinup|dips/.test(clause)) {
                        db.forEach(ex => {
                            const reqs = typeof getExerciseRequiredEquipments === 'function' ? getExerciseRequiredEquipments(ex) : [ex.equipment];
                            if (reqs.includes('barbell')) excludedIds.add(ex.id);
                        });
                        appliedFilters.push("Bar gerektiren hareketler elendi");
                    }
                    if (isNegated && /\b(plaka|plate)\b/.test(clause)) {
                        db.forEach(ex => {
                            const reqs = typeof getExerciseRequiredEquipments === 'function' ? getExerciseRequiredEquipments(ex) : [ex.equipment];
                            if (reqs.includes('plate')) excludedIds.add(ex.id);
                        });
                        appliedFilters.push("Plaka gerektiren hareketler elendi");
                    }

                    // Bölgesel ağrı ve sakatlık kuralları (10 bölge/durum)
                    if (/bel|omurga|fiti[gk]/.test(clause)) {
                        excludedKeywords.push('deadlift', 'rdl', 'romanian', 'swing', 'snatch', 'good morning', 'bent over', 'bent_over', 'pendlay', 'clean', 't-bar', 'hyperextension', 'mountain_climber', 'burpee', 'thruster');
                        appliedFilters.push("Omurga makaslama yükü olan hareketler elendi");
                    }
                    if (/diz|meniskus/.test(clause)) {
                        excludedKeywords.push('jump', 'sicra', 'pistol', 'thruster', 'burpee', 'high knees', 'high_knees', 'skater', 'squat thrust', 'squat_thrust', 'lunge');
                        appliedFilters.push("Dize patlayıcı yük bindiren hareketler elendi");
                    }
                    if (/(omuz|omz)/.test(clause) && hasPain) {
                        excludedKeywords.push('overhead', 'arnold', 'snatch', 'push press', 'push_press', 'thruster', 'upright row', 'upright_row', 'omuz pres', 'handstand', 'dips');
                        appliedFilters.push("Omuz sıkışması yaratabilecek dikey presler elendi");
                    }
                    if (/(?:^|\s)(sirt\w*|kanat\w*|kurek\w*)/.test(clause) && (hasPain || isNegated)) {
                        excludedKeywords.push('sirt', 'row', 'pullup', 'chinup', 'pulldown', 'inverted_row', 'shrug', 'superman', 'back_extension');
                        db.forEach(ex => {
                            const an = (typeof getExerciseAnatomy === 'function') ? getExerciseAnatomy(ex) : null;
                            const pk = (an && Array.isArray(an.primarySubKeys) && an.primarySubKeys.length > 0)
                                ? an.primarySubKeys
                                : (typeof getExercisePrimaryMuscleKeys === 'function' ? getExercisePrimaryMuscleKeys(ex) : []);
                            if ((Array.isArray(pk) && pk.some(k => k === 'back_lats' || k === 'back_mid' || k === 'back_lower'))
                                || (typeof isRealBackPullExercise === 'function' && isRealBackPullExercise(ex))) {
                                excludedIds.add(ex.id);
                            }
                        });
                        appliedFilters.push("Sırt ve çekiş hareketleri elendi");
                    }
                    if (/bilek|bileg/.test(clause)) {
                        excludedKeywords.push('pushup', 'push_up', 'sinav', 'plank', 'mountain_climber', 'burpee', 'handstand', 'front_squat', 'clean', 'snatch', 'curl', 'dips');
                        appliedFilters.push("Bileğe aşırı baskı bindiren hareketler elendi");
                    }
                    if (/dirsek|dirseg|tenisci/.test(clause)) {
                        excludedKeywords.push('skullcrusher', 'triceps', 'curl', 'pullup', 'chinup', 'dips', 'pushup', 'push_up', 'sinav');
                        appliedFilters.push("Dirseğe yüksek yük bindiren hareketler elendi");
                    }
                    if (/boyun|boyn|servikal/.test(clause)) {
                        excludedKeywords.push('shrug', 'overhead', 'arnold', 'crunch', 'situp', 'upright_row', 'handstand');
                        appliedFilters.push("Boyun ve üst trapezi zorlayan hareketler elendi");
                    }
                    if (/ayak\s*bileg|topuk|asil/.test(clause)) {
                        excludedKeywords.push('jump', 'sicra', 'burpee', 'high_knees', 'lunge', 'squat', 'calf', 'running', 'rope');
                        appliedFilters.push("Ayak bileğine darbe bindiren hareketler elendi");
                    }
                    if (/kalca|kasik/.test(clause)) {
                        excludedKeywords.push('squat', 'lunge', 'bulgarian', 'deadlift', 'rdl', 'swing', 'thruster', 'pistol');
                        appliedFilters.push("Kalça ve kasığa derin yük bindiren hareketler elendi");
                    }
                    if (/hamile|gebe/.test(clause)) {
                        preferredLevel = 'beginner';
                        excludedKeywords.push('burpee', 'jump', 'sicra', 'crunch', 'situp', 'plank', 'mountain_climber', 'hollow', 'snatch', 'clean', 'deadlift', 'thruster', 'running');
                        appliedFilters.push("Hamilelik güvenliği için yüksek darbeli ve yüzüstü/mekik hareketler elendi");
                    }
                    if (/zipla|sicra/.test(clause) || /sessiz|otel|komsu|apartman/.test(normRaw)) {
                        excludedKeywords.push('jump', 'sicra', 'zipla', 'burpee', 'high_knees', 'jumping_jack', 'rope', 'skater', 'squat_thrust', 'mountain_climber', 'running');
                        appliedFilters.push("Sessiz ve zıplamasız hareketler seçildi");
                    }
                    if (/denge|tek\s*bacak|yasli|65\s*yas|dusme/.test(clause)) {
                        preferredLevel = 'beginner';
                        excludedKeywords.push('single_leg', 'tek bacak', 'bulgarian', 'pistol', 'lunge', 'windmill', 'turkish_getup', 'skater');
                        appliedFilters.push("Denge güvenliği için tek bacaklı hareketler elendi");
                    }
                    if (/tansiyon|hipertansiyon|bas\s*don|ikinma/.test(clause)) {
                        preferredLevel = 'beginner';
                        excludedKeywords.push('bb_deadlift', 'bb_back_squat', 'snatch', 'clean', 'burpee', 'thruster', 'handstand', 'decline', 'overhead');
                        appliedFilters.push("Tansiyon güvenliği için aşırı ıkınma/baş üstü hareketler elendi");
                    }
                    if (/skolyoz|asimetrik/.test(clause)) {
                        excludedKeywords.push('single_arm', 'tek kol', 'suitcase', 'windmill', 'side_plank', 'renegade', 'gorilla', 'bb_deadlift', 'bb_back_squat', 'overhead');
                        appliedFilters.push("Skolyoz güvenliği için asimetrik omurga yükleri elendi");
                    }

                    // Veritabanındaki özel egzersiz isimlerini dinamik tarama
                    db.forEach(ex => {
                        const nameNorm = foldTrAscii(ex.name || '');
                        const idClean = (ex.id || '').replace(/^(db|bb|bw|kb|mach|rb)_/, '').replace(/_/g, ' ');
                        if (nameNorm.length > 5 && clause.includes(nameNorm)) {
                            excludedIds.add(ex.id);
                            excludedKeywords.push(ex.id);
                            appliedFilters.push(`"${ex.name}" elendi`);
                        } else if (idClean.length > 5 && clause.includes(idClean)) {
                            excludedIds.add(ex.id);
                            excludedKeywords.push(idClean);
                            appliedFilters.push(`"${ex.name}" elendi`);
                        }
                    });
                }
            });

            // 2. Dışlanan anahtar kelimelerle eşleşen tüm egzersizleri veritabanından excludedIds içine dahil et
            if (excludedKeywords.length > 0) {
                db.forEach(ex => {
                    const nameNorm = foldTrAscii(ex.name || '');
                    const idNorm = foldTrAscii(ex.id || '');
                    const famNorm = foldTrAscii(String(typeof getExerciseMovementFamily === 'function' ? getExerciseMovementFamily(ex) : ''));
                    if (excludedKeywords.some(kw => {
                        const nkw = foldTrAscii(kw);
                        return nkw.length >= 3 && (nameNorm.includes(nkw) || idNorm.includes(nkw) || famNorm.includes(nkw));
                    })) {
                        excludedIds.add(ex.id);
                    }
                });
            }

            // 3. Pozitif Odak Kas Grupları & Tarz Tercihi (Önceki antrenman tarifi temizlenmiş normIntentRaw üzerinden)
            const isExcludedOrNegated = (term) => {
                const nTerm = foldTrAscii(term);
                if (excludedKeywords.includes(nTerm) || excludedKeywords.includes(term)) return true;
                const guardPat = new RegExp(`${nTerm}\\w*(?:\\s+\\w+){0,3}\\s*(?:istemiyorum|agri|yapamiyorum|olmasin|onerme|dostu|yormadan|yorma|koru|hassas|fiti[gk]|sakat)`);
                return guardPat.test(normRaw);
            };
            if (!focusMuscles.includes('sırt') && /sirt|kanat|cekis/.test(normIntentRaw) && !isExcludedOrNegated('sirt')) focusMuscles.push('sırt');
            if (!focusMuscles.includes('kol') && /\bkol\b|biceps|triceps|pazu/.test(normIntentRaw) && !isExcludedOrNegated('kol')) focusMuscles.push('kol');
            if (!focusMuscles.includes('göğüs') && /gogus|chest/.test(normIntentRaw) && !isExcludedOrNegated('gogus')) focusMuscles.push('göğüs');
            if (!focusMuscles.includes('omuz') && /omuz|deltoid/.test(normIntentRaw) && !isExcludedOrNegated('omuz')) focusMuscles.push('omuz');
            if (!focusMuscles.includes('bacak') && /bacak|kalca|quad|glute/.test(normIntentRaw) && !isExcludedOrNegated('bacak')) focusMuscles.push('bacak');
            if (!focusMuscles.includes('core') && /karin|core|abs/.test(normIntentRaw) && !isExcludedOrNegated('karin')) focusMuscles.push('core');

            const funcWishNegated = /(fonksiyonel|functional|atletik|crossfit).*(istemiyorum|olmasın|önerme)/.test(raw);
            if (!funcWishNegated && /fonksiyonel|functional|atletik|crossfit|metcon|kettlebell\s+a[ğg][ıi]rl[ıi]kl[ıi]/i.test(currentIntentRaw)) {
                preferredDoctrine = /(sadece|tamamen|saf)\s+(fonksiyonel|functional)/i.test(currentIntentRaw) ? 'func_pure' : 'func_hybrid';
                appliedFilters.push('Fonksiyonel fitness ağırlıklı hareket seçimi uygulandı');
            } else if (!preferredDoctrine && /kondisyon\s*(a[ğg][ıi]rl[ıi]kl[ıi]|odakl[ıi])|hiit|nab[ıi]z\s*y[üu]ksek|metabolik/i.test(currentIntentRaw) && !/(kondisyon|hiit).*(istemiyorum|olmasın|önerme)/.test(raw)) {
                preferredDoctrine = 'func_hybrid';
                appliedFilters.push('Kondisyon ağırlıklı hareket seçimi uygulandı');
            } else if (!preferredDoctrine && /dengeli|yar[ıi]\s*yar[ıi]ya|hem\s*kas\s*hem\s*(kondisyon|fonksiyonel)/i.test(currentIntentRaw)) {
                preferredDoctrine = 'balanced_hybrid';
                appliedFilters.push('Dengeli kas ve fonksiyonel dağılım uygulandı');
            } else if (!preferredDoctrine && /saf\s*kas|bodybuilding|v[üu]cut\s*geli[şs]tirme|hipertrofi\s*odakl[ıi]/i.test(currentIntentRaw)) {
                preferredDoctrine = 'bb_pure';
                appliedFilters.push('Saf kas geliştirme hareket seçimi uygulandı');
            }

            if (wantsMissingMuscles && preferredDoctrine && !/fonksiyonel|functional|atletik|crossfit|metcon|hiit|saf\s*kas/i.test(currentIntentRaw)) {
                preferredDoctrine = null;
            }

            // 4. Sayısal Oran / Hareket Dağılımı Ayrıştırma ("2 fonksiyonel fitness 1 izole hareket olsun", "2 sırt 1 kol")
            const wordNumMap = { bir: '1', iki: '2', 'üç': '3', uc: '3', 'dört': '4', dort: '4', 'beş': '5', bes: '5', 'altı': '6', alti: '6' };
            const mixBucketSpecs = [
                { bucket: 'functional', label: 'Fonksiyonel', pat: 'fonksiyonel(?:\\s+fitness)?|functional(?:\\s+fitness)?|atletik|crossfit|metcon' },
                { bucket: 'isolation', label: 'İzole', pat: 'izole|izolasyon|isolation' },
                { bucket: 'compound', label: 'Bileşik', pat: 'bileşik|bilesik|compound|temel\\s+hareket|ana\\s+hareket' },
                { bucket: 'conditioning', label: 'Kondisyon', pat: 'kondisyon|kardiyo|hiit|metabolik' },
                { bucket: 'chest', label: 'Göğüs', pat: 'göğüs|gogus|chest' },
                { bucket: 'back', label: 'Sırt', pat: 'sırt|sirt|kanat|back' },
                { bucket: 'shoulders', label: 'Omuz', pat: 'omuz|deltoid|shoulder' },
                { bucket: 'biceps', label: 'Biceps', pat: 'biceps|pazu|ön\\s*kol' },
                { bucket: 'triceps', label: 'Triceps', pat: 'triceps|arka\\s*kol' },
                { bucket: 'arms', label: 'Kol', pat: 'kol|arms?' },
                { bucket: 'legs', label: 'Bacak', pat: 'bacak|kalça|kalca|quad|hamstring|glute|legs?' },
                { bucket: 'core', label: 'Karın', pat: 'karın|karin|core|abs' }
            ];
            const allMixPat = mixBucketSpecs.map(s => s.pat).join('|');
            const normMixText = currentIntentRaw.replace(
                new RegExp(`\\b(bir|iki|üç|uc|dört|dort|beş|bes|altı|alti)\\b(?=\\s+(?:tane\\s+|adet\\s+)?(?:${allMixPat})\\b)`, 'gi'),
                m => wordNumMap[m.toLowerCase()] || m
            );
            const localMixMap = new Map();
            const mixRegex = new RegExp(`(\\d+)\\s*(?:tane|adet)?\\s+(${allMixPat})(?:\\s+hareket(?:i|leri)?)?(?=\\s|$|[,.;+])`, 'gi');
            let mixMatch;
            while ((mixMatch = mixRegex.exec(normMixText)) !== null) {
                const cnt = parseInt(mixMatch[1], 10);
                if (!Number.isFinite(cnt) || cnt < 1 || cnt > 12) continue;
                const token = String(mixMatch[2] || '').trim();
                const afterSnippet = normMixText.slice(mixMatch.index, Math.min(normMixText.length, mixMatch.index + mixMatch[0].length + 24));
                if (/(olmasın|istemiyorum|hariç|çıkar|kaldır)/.test(afterSnippet)) continue;
                const matchedSpec = mixBucketSpecs.find(sp => new RegExp(`^(?:${sp.pat})$`, 'i').test(token));
                if (matchedSpec) {
                    const prev = localMixMap.get(matchedSpec.bucket);
                    if (prev) prev.count = Math.min(12, prev.count + cnt);
                    else localMixMap.set(matchedSpec.bucket, { bucket: matchedSpec.bucket, count: cnt, label: matchedSpec.label });
                }
            }
            if (localMixMap.size > 0) {
                exerciseMix = Array.from(localMixMap.values());
            }
            if (exerciseMix.length > 0) {
                appliedFilters.push(`Özel oran: ${exerciseMix.map(m => `${m.count} ${m.label}`).join(' + ')}`);
            }

            // 5. Katalog dışı popüler hareket isteklerini tespit et
            const missingCatalogRequests = [];
            const popularMissingSpecs = [
                { pat: /\bhip\s*thrust\b/, label: 'Hip Thrust' },
                { pat: /\bleg\s*press\b/, label: 'Leg Press' },
                { pat: /\bcable\s*fly\b/, label: 'Cable Fly' },
                { pat: /\bhack\s*squat\b/, label: 'Hack Squat' },
                { pat: /\bpreacher\s*curl\b/, label: 'Preacher Curl' },
                { pat: /\bsmith\s*machine\b/, label: 'Smith Machine' },
                { pat: /\bt-?bar\s*row\b/, label: 'T-Bar Row' }
            ];
            popularMissingSpecs.forEach(sp => {
                if (sp.pat.test(normRaw)) {
                    const existsInDb = db.some(ex => foldTrAscii(ex.name || '').includes(sp.label.toLowerCase()) || foldTrAscii(ex.id || '').includes(sp.label.toLowerCase().replace(/[\s-]+/g, '_')));
                    if (!existsInDb) {
                        missingCatalogRequests.push(sp.label);
                        appliedFilters.push(`${sp.label} havuzda bulunmadığı için aynı kas grubundan alternatif seçildi`);
                    }
                }
            });

            const explicitFocusMuscles = [...new Set(focusMuscles)];
            return {
                excludedIds,
                excludedKeywords: [...new Set(excludedKeywords)],
                focusMuscles,
                appliedFilters: Array.from(new Set(appliedFilters)),
                preferredDoctrine,
                preferredLevel,
                preferredGoal,
                exerciseMix,
                referencesPrevWorkout,
                wantsMissingMuscles,
                explicitFocusMuscles,
                mandatoryFocus,
                isOffTopicQuery,
                wantsMobilityOnly,
                wantsWeeklyPlan,
                requestedWeeklyDays,
                requestedWeeklyTemplateKey,
                requestedWeeklyDayIndices,
                wantsExplicitCardio,
                wantsRepeatPrevWorkout,
                missingCatalogRequests
            };
        }
        window.parseUserWishConstraints = parseUserWishConstraints;

        function handleGenerateWorkout(doctrineOverride = null, customWish = null, weeklyContext = null) {
            if (typeof beginExcludedExercisesCacheScope === 'function') beginExcludedExercisesCacheScope();
            try {
            if (customWish === null && !weeklyContext) {
                const isAiTabActive = Boolean(typeof window !== 'undefined' && window.aiCoachState && window.aiCoachState.uiMode === 'ai');
                const unifiedWishEl = document.getElementById('aiUnifiedWishInput');
                const modalWishEl = document.getElementById('aiModalUserWishInput');
                customWish = (isAiTabActive && unifiedWishEl && unifiedWishEl.value.trim())
                    ? unifiedWishEl.value.trim()
                    : ((modalWishEl && modalWishEl.value.trim())
                        ? modalWishEl.value.trim()
                        : ((currentGeneratedWorkout && currentGeneratedWorkout.customWish) || ''));
            }
            customWish = customWish || '';

            const wishParsed = parseUserWishConstraints(customWish, (typeof EXERCISES_DB !== 'undefined' ? EXERCISES_DB : null), window.lastGeminiWishAnalysis);
            const userLevel = (typeof getActiveUserExperienceLevel === 'function') ? getActiveUserExperienceLevel(wishParsed) : 'intermediate';
            const userExplicitExcludedIds = new Set(wishParsed.excludedIds);
            const prevSessionBannedIds = new Set();
            let ignorePrevSessionBanInSlot = false;
            const isNarrowEquipFullBody = Boolean(selectedSplits.includes('full_body') && Array.isArray(selectedEquipments) && selectedEquipments.length <= 2);

            const lastCompletedForSingle = (!weeklyContext && !wishParsed.wantsRepeatPrevWorkout && typeof getLatestCompletedStrengthSessionContext === 'function')
                ? getLatestCompletedStrengthSessionContext()
                : null;
            if (lastCompletedForSingle && lastCompletedForSingle.exerciseIds instanceof Set) {
                const normWishFull = (typeof normSearchText === 'function') ? normSearchText(customWish) : String(customWish || '').toLowerCase();
                const dbListForBan = (typeof EXERCISES_DB !== 'undefined' && Array.isArray(EXERCISES_DB)) ? EXERCISES_DB : [];
                lastCompletedForSingle.exerciseIds.forEach(prevId => {
                    const dbMatch = dbListForBan.find(e => e.id === prevId);
                    const prevNameNorm = dbMatch && dbMatch.name
                        ? ((typeof normSearchText === 'function') ? normSearchText(dbMatch.name) : String(dbMatch.name).toLowerCase())
                        : '';
                    const explicitlyRequestedByName = Boolean(prevNameNorm && prevNameNorm.length >= 4 && normWishFull.includes(prevNameNorm));
                    if (!explicitlyRequestedByName) {
                        wishParsed.excludedIds.add(prevId);
                        prevSessionBannedIds.add(prevId);
                    }
                });
            }

            const isFunctionalOnlyActive = Boolean(typeof window !== 'undefined' && window.generatorFunctionalOnly === true);
            const loadRecovery = (typeof getRecentLoadRecoveryProfile === 'function') ? getRecentLoadRecoveryProfile() : { isFreshStart: true, softenMuscleGroups: new Set() };
            const activeDoctrineKey = isFunctionalOnlyActive
                ? 'func_pure'
                : ((wishParsed && wishParsed.preferredDoctrine && AI_DOCTRINES[wishParsed.preferredDoctrine])
                    ? wishParsed.preferredDoctrine
                    : (doctrineOverride || currentSelectedDoctrine || 'bb_hybrid'));
            const activeDoc = AI_DOCTRINES[activeDoctrineKey] || AI_DOCTRINES.bb_hybrid;

            const styleEl = document.getElementById('paramStyle');
            const goalEl = document.getElementById('paramGoal');
            const durEl = document.getElementById('paramDuration');

            const style = normalizeLegacyWorkoutStyle((styleEl && styleEl.value) ? styleEl.value : 'superset');
            const goal = (wishParsed && wishParsed.preferredGoal)
                ? wishParsed.preferredGoal
                : ((goalEl && goalEl.value) ? goalEl.value : 'hypertrophy');
            const rawDurVal = durEl ? String(durEl.value || '45').trim() : '45';
            const isUnlimitedDuration = (rawDurVal === 'unlimited' || rawDurVal === '0');
            const requestedDurationMin = isUnlimitedDuration ? 0 : (parseInt(rawDurVal, 10) > 0 ? parseInt(rawDurVal, 10) : 45);
            const duration = isUnlimitedDuration ? 90 : requestedDurationMin;
            const targetDurationSec = isUnlimitedDuration ? 0 : (requestedDurationMin * 60);
            const scheme = getRepAndRestScheme(goal, style);

            const chosenExercises = [];
            const usedIds = [];
            const usedFamilies = new Set();
            const usedMediaIds = new Set();
            const subKeyCounts = {};
            const sessionSubKey31Counts = {};
            let usedCooldownRepeat = false;
            let failedPullSlotsCount = 0;
            const missingReasons = new Set();

            // Haftalık kurulumdaysa o günün saatine göre hesaplanmış weeklyContext'i kullan; günlük üretimdeyse 3 katmanlı geçmiş hafızasını baz al
            const activeWeeklyCtx = weeklyContext || getRecentAndScheduledMuscleContext();
            const hasTimeTravel = Boolean(weeklyContext && weeklyContext.hasTimeTravelContext);
            const isFirstOrSingleDay = !weeklyContext || weeklyContext.dayOrderIndex === 0;
            const isConsecutiveDay = Boolean(weeklyContext && weeklyContext.isConsecutiveWithPrevDay);

            // Ardışık günse toparlanmayı gözeterek dinlenme süresini +15 sn dengele
            if (isConsecutiveDay && scheme) {
                scheme.rest = (Number(scheme.rest) || 60) + 15;
                if (scheme.straightRest) scheme.straightRest = Number(scheme.straightRest) + 15;
                if (scheme.supersetRest) scheme.supersetRest = Number(scheme.supersetRest) + 15;
            }

            const weeklyUsedIds = (activeWeeklyCtx && activeWeeklyCtx.usedExerciseIds) ? activeWeeklyCtx.usedExerciseIds : new Set();
            const cooldown3dIds = (activeWeeklyCtx && activeWeeklyCtx.cooldown3dIds) ? activeWeeklyCtx.cooldown3dIds : new Set();
            const thisWeekUsedIds = (activeWeeklyCtx && activeWeeklyCtx.thisWeekExerciseIds) ? activeWeeklyCtx.thisWeekExerciseIds : new Set();
            const recent14dIds = (activeWeeklyCtx && activeWeeklyCtx.recent14dExerciseIds) ? activeWeeklyCtx.recent14dExerciseIds : new Set();
            const overusedIds30d = (activeWeeklyCtx && activeWeeklyCtx.overusedExerciseIds30d) ? activeWeeklyCtx.overusedExerciseIds30d : new Set();
            const prev48hPrimarySubKeys31 = (activeWeeklyCtx && activeWeeklyCtx.prev48hPrimarySubKeys31) ? activeWeeklyCtx.prev48hPrimarySubKeys31 : new Set();
            const directPrimaryMuscleSets7d = (activeWeeklyCtx && activeWeeklyCtx.directPrimaryMuscleSets7d) ? activeWeeklyCtx.directPrimaryMuscleSets7d : {};
            const granularSets7d = (activeWeeklyCtx && activeWeeklyCtx.granularSets7d) ? activeWeeklyCtx.granularSets7d : {};
            const prevSessionFamilies = hasTimeTravel
                ? new Set([
                    ...(activeWeeklyCtx.lastSessionFamilies || []),
                    ...((weeklyContext && weeklyContext.prevGeneratedDayFamilies) || [])
                ])
                : (isFirstOrSingleDay
                    ? ((activeWeeklyCtx && activeWeeklyCtx.lastSessionFamilies) ? activeWeeklyCtx.lastSessionFamilies : new Set())
                    : ((weeklyContext && weeklyContext.prevGeneratedDayFamilies) ? weeklyContext.prevGeneratedDayFamilies : new Set()));

            const fatiguedSubKeys48h = hasTimeTravel
                ? new Set([
                    ...(activeWeeklyCtx.fatiguedSubKeys48h || []),
                    ...(isConsecutiveDay && weeklyContext && weeklyContext.prevGeneratedDaySubKeys ? weeklyContext.prevGeneratedDaySubKeys : [])
                ])
                : (isFirstOrSingleDay
                    ? ((activeWeeklyCtx && activeWeeklyCtx.fatiguedSubKeys48h && activeWeeklyCtx.fatiguedSubKeys48h.size > 0)
                        ? activeWeeklyCtx.fatiguedSubKeys48h
                        : ((activeWeeklyCtx && activeWeeklyCtx.lastSessionSubKeys) ? activeWeeklyCtx.lastSessionSubKeys : new Set()))
                    : (isConsecutiveDay && weeklyContext && weeklyContext.prevGeneratedDaySubKeys ? weeklyContext.prevGeneratedDaySubKeys : new Set()));
            const deficitSubKeys = (activeWeeklyCtx && activeWeeklyCtx.deficitSubKeys) ? activeWeeklyCtx.deficitSubKeys : new Set();
            const adjacentDayWorkedSubKeys31 = new Set([
                ...((activeWeeklyCtx && activeWeeklyCtx.adjacentPrevDaySubKeys31) ? activeWeeklyCtx.adjacentPrevDaySubKeys31 : []),
                ...((isConsecutiveDay && weeklyContext && weeklyContext.prevGeneratedDaySubKeys31) ? weeklyContext.prevGeneratedDaySubKeys31 : [])
            ]);
            const hasAdjacentDaySubMuscleRule = adjacentDayWorkedSubKeys31.size > 0;
            const weeklySubKeyVolume = (activeWeeklyCtx && activeWeeklyCtx.subKeyVolume) ? activeWeeklyCtx.subKeyVolume : {};
            const weeklySubKey31Sets7d = Object.assign({}, (activeWeeklyCtx && activeWeeklyCtx.subKey31Sets7d) ? activeWeeklyCtx.subKey31Sets7d : {});
            const activeSubKey31Fatigue = (activeWeeklyCtx && activeWeeklyCtx.subKey31Fatigue) ? activeWeeklyCtx.subKey31Fatigue : {};
            const deficitSubKeys31 = (activeWeeklyCtx && activeWeeklyCtx.deficitSubKeys31) ? activeWeeklyCtx.deficitSubKeys31 : new Set();
            const saturatedSubKeys31 = (activeWeeklyCtx && activeWeeklyCtx.saturatedSubKeys31) ? activeWeeklyCtx.saturatedSubKeys31 : new Set();
            const saturatedFocusKeys = (activeWeeklyCtx && Array.isArray(activeWeeklyCtx.saturatedFocusKeys)) ? activeWeeklyCtx.saturatedFocusKeys : [];
            const weeklyUsedFinishers = (activeWeeklyCtx && activeWeeklyCtx.usedFinishers) ? activeWeeklyCtx.usedFinishers : new Set();
            const avoidSpinalHingeToday = hasTimeTravel
                ? Boolean(
                    activeWeeklyCtx.hadSpinalHinge48h ||
                    (isConsecutiveDay && weeklyContext && weeklyContext.prevGeneratedDayHadSpinalHinge)
                )
                : Boolean(
                    (isFirstOrSingleDay && activeWeeklyCtx && (activeWeeklyCtx.hadSpinalHinge48h || activeWeeklyCtx.lastSessionHadSpinalHinge)) ||
                    (weeklyContext && weeklyContext.prevGeneratedDayHadSpinalHinge)
                );

            // Saf Üst Vücut veya Saf Core seçiliyse Bacak+Omuz hibrit komplekslerini (Thruster, Landmine Squat to Press, Man Maker vb.) dışla
            const hasComplexWish = Boolean(customWish && /birleşik|kompleks|akış|flow|chain|zincir|hibrit|kombinasyon/i.test(customWish));
            const isFlowSplit = selectedSplits.includes('flow_complex') || selectedSplit === 'flow_complex';
            const isComplexFlow = style === 'complex' || style === 'flow' || isFlowSplit || hasComplexWish;
            const hasLowerOrFullOrFuncSplit = isComplexFlow || selectedSplits.some(s =>
                s === 'full_body' || s === 'lower' || s === 'iso_legs' || s === 'functional'
            );
            const isSingleIsoSplit = selectedSplits.length === 1 && String(selectedSplits[0] || '').startsWith('iso_');
            const maxCandidateCap = isComplexFlow
                ? (isUnlimitedDuration ? 7 : (requestedDurationMin >= 45 ? 6 : (requestedDurationMin >= 25 ? 5 : 4)))
                : (isUnlimitedDuration ? 13 : (requestedDurationMin >= 60 ? 11 : (requestedDurationMin >= 45 ? 9 : (requestedDurationMin >= 30 ? 7 : 5))));
            const rawMinTarget = isComplexFlow
                ? 4
                : (isUnlimitedDuration ? 8 : (requestedDurationMin >= 60 ? 6 : (requestedDurationMin >= 45 ? 5 : (requestedDurationMin >= 30 ? 4 : 3))));
            const minTargetCount = isSingleIsoSplit ? Math.min(rawMinTarget, 4) : rawMinTarget;
            const targetCount = maxCandidateCap;
            const getLiveEstSec = (list = chosenExercises) => {
                if (!Array.isArray(list) || list.length === 0) return 0;
                if (typeof estimateWorkoutMainDurationSec === 'function') {
                    return estimateWorkoutMainDurationSec(list, style, scheme).totalSec;
                }
                return list.length * 320;
            };
            const shouldAddMoreExercises = () => {
                if (chosenExercises.length >= maxCandidateCap) return false;
                if (isUnlimitedDuration) return true;
                const curSec = getLiveEstSec();
                if (chosenExercises.length < minTargetCount && curSec < targetDurationSec * 1.12) return true;
                return curSec < targetDurationSec * 0.90;
            };

            const getSessionPushPullCounts = (list = chosenExercises) => {
                let pushC = 0;
                let pullC = 0;
                let realBackC = 0;
                list.forEach(item => {
                    if (!item) return;
                    const pk = (typeof getExercisePrimaryMuscleKeys === 'function') ? getExercisePrimaryMuscleKeys(item) : [];
                    const ec = (typeof getEffectiveExerciseCategory === 'function') ? getEffectiveExerciseCategory(item) : item.category;
                    if (typeof isRealBackPullExercise === 'function' && isRealBackPullExercise(item)) realBackC++;
                    const isTrapsOnly = pk.length > 0 && pk.every(k => k === 'traps');
                    if (ec === 'push' || pk.some(k => k.startsWith('chest_') || k === 'shoulders_front' || k === 'shoulders_side' || k.startsWith('triceps_'))) {
                        pushC++;
                    } else if (!isTrapsOnly && (ec === 'pull' || pk.some(k => k.startsWith('back_') || k === 'shoulders_rear' || k === 'biceps'))) {
                        pullC++;
                    }
                });
                return { pushC, pullC, realBackC };
            };

            const isCandidatePushEx = (ex) => {
                if (!ex) return false;
                const pk = (typeof getExercisePrimaryMuscleKeys === 'function') ? getExercisePrimaryMuscleKeys(ex) : [];
                const ec = (typeof getEffectiveExerciseCategory === 'function') ? getEffectiveExerciseCategory(ex) : ex.category;
                return ec === 'push' || pk.some(k => k.startsWith('chest_') || k === 'shoulders_front' || k === 'shoulders_side' || k.startsWith('triceps_'));
            };

            function isAllowedBySelectedSplits(ex) {
                if (!ex) return false;
                if (typeof DURATION_EXCLUDED_CARDIO_IDS !== 'undefined' && DURATION_EXCLUDED_CARDIO_IDS.has(ex.id)) return false;
                if (isComplexFlow) return true;
                if (!Array.isArray(selectedSplits) || selectedSplits.length === 0) return true;
                if (selectedSplits.some(s => s === 'full_body' || s === 'flow_complex' || s === 'functional')) return true;

                const pk = (typeof getExercisePrimaryMuscleKeys === 'function') ? getExercisePrimaryMuscleKeys(ex) : [];
                const effCat = (typeof getEffectiveExerciseCategory === 'function') ? getEffectiveExerciseCategory(ex) : ex.category;
                const isCondAllowed = style === 'paced_conditioning' && (effCat === 'cardio' || ex.isComplex || /burpee|swing|thruster|mountain|jack|rope|skater|thrust|high_knees|shuffle/i.test(ex.id || ''));
                if (isCondAllowed) return true;

                const isCardioJunk = effCat === 'cardio' || /jumping_jack|high_knees|running|walking|jump_rope|skater|shuffle|squat_thrust/i.test(ex.id || '');
                if (isCardioJunk) return false;

                const chosenCoreCount = chosenExercises.filter(c => {
                    const ck = (typeof getExercisePrimaryMuscleKeys === 'function') ? getExercisePrimaryMuscleKeys(c) : [];
                    return c.category === 'core' || ck.some(k => k.startsWith('core_'));
                }).length;

                const hasIsoChest = selectedSplits.includes('iso_chest');
                const hasIsoBack = selectedSplits.includes('iso_back');
                const hasIsoShoulders = selectedSplits.includes('iso_shoulders');
                const hasIsoArms = selectedSplits.includes('iso_arms');
                const hasIsoLegs = selectedSplits.includes('iso_legs');
                const hasIsoCore = selectedSplits.includes('iso_core');

                return selectedSplits.some(sp => {
                    if (sp === 'iso_chest') {
                        return pk.some(k => k.startsWith('chest_')) &&
                            (hasIsoLegs || !pk.some(k => k.startsWith('legs_'))) &&
                            (hasIsoBack || !pk.some(k => k.startsWith('back_')));
                    }
                    if (sp === 'iso_back') {
                        return pk.some(k => k.startsWith('back_')) &&
                            (hasIsoLegs || !pk.some(k => k.startsWith('legs_'))) &&
                            (hasIsoChest || !pk.some(k => k.startsWith('chest_')));
                    }
                    if (sp === 'iso_shoulders') {
                        return pk.some(k => k.startsWith('shoulders_')) &&
                            (hasIsoLegs || !pk.some(k => k.startsWith('legs_'))) &&
                            (hasIsoChest || !pk.some(k => k.startsWith('chest_')));
                    }
                    if (sp === 'iso_arms') {
                        return pk.some(k => k === 'biceps' || k.startsWith('triceps_') || k === 'brachialis') &&
                            (hasIsoChest || !pk.some(k => k.startsWith('chest_'))) &&
                            (hasIsoBack || !pk.some(k => k.startsWith('back_') || k === 'traps')) &&
                            (hasIsoLegs || !pk.some(k => k.startsWith('legs_'))) &&
                            (hasIsoCore || !pk.some(k => k.startsWith('core_')));
                    }
                    if (sp === 'iso_legs') {
                        return (pk.some(k => k.startsWith('legs_')) || effCat === 'legs_quad' || effCat === 'legs_hinge') &&
                            (hasIsoShoulders || !pk.some(k => k.startsWith('shoulders_'))) &&
                            (hasIsoArms || !pk.includes('biceps')) &&
                            (hasIsoChest || !pk.some(k => k.startsWith('chest_')));
                    }
                    if (sp === 'lower') {
                        if (effCat === 'core' && !pk.some(k => k.startsWith('legs_'))) return chosenCoreCount < 1 && style !== 'paced_conditioning';
                        return pk.some(k => k.startsWith('legs_')) || effCat === 'legs_quad' || effCat === 'legs_hinge';
                    }
                    if (sp === 'iso_core') {
                        return (pk.some(k => k.startsWith('core_')) || effCat === 'core') &&
                            (hasIsoLegs || !pk.some(k => k.startsWith('legs_'))) &&
                            (hasIsoChest || !pk.some(k => k.startsWith('chest_'))) &&
                            (hasIsoArms || !pk.includes('biceps')) &&
                            (hasIsoBack || !pk.includes('traps'));
                    }
                    if (sp === 'core' || sp === 'core_functional') return pk.some(k => k.startsWith('core_')) || effCat === 'core';
                    if (sp === 'upper_push') {
                        if (effCat === 'core' && !pk.some(k => k.startsWith('chest_') || k.startsWith('shoulders_') || k.startsWith('triceps_'))) return chosenCoreCount < 1 && style !== 'paced_conditioning';
                        return effCat === 'push' || pk.some(k => k.startsWith('chest_') || k === 'shoulders_front' || k === 'shoulders_side' || k.startsWith('triceps_'));
                    }
                    if (sp === 'upper_pull') {
                        if (effCat === 'core' && !pk.some(k => k.startsWith('back_') || k === 'biceps' || k === 'shoulders_rear')) return chosenCoreCount < 1 && style !== 'paced_conditioning';
                        return effCat === 'pull' || pk.some(k => k.startsWith('back_') || k === 'shoulders_rear' || k === 'biceps' || k === 'traps');
                    }
                    if (sp === 'upper') return effCat === 'push' || effCat === 'pull' || (effCat === 'core' && chosenCoreCount < 1);
                    return true;
                });
            }

            function isCandidateBiochemicallyCompatible(ex, allowLowerUpperComplexInSlot = false) {
                if (!ex || isExerciseExcludedByUser(ex.id)) return false;
                if (!isExerciseEquipmentAvailable(ex)) return false;
                if (ex.id === 'db_floor_press' && typeof selectedEquipments !== 'undefined' && selectedEquipments.includes('bench')) return false;
                if (usedIds.includes(ex.id)) return false;
                if (!isAllowedBySelectedSplits(ex)) return false;

                // Evrensel Küçük Kas & Mekanik Kotası (Yalnızca tek başına Kol veya Omuz seçiliyse serbest)
                const isArmsOrShouldersDay = selectedSplits.length === 1 && (selectedSplits[0] === 'iso_arms' || selectedSplits[0] === 'iso_shoulders');
                if (!isArmsOrShouldersDay) {
                    const exPKeys = (typeof getExercisePrimaryMuscleKeys === 'function') ? getExercisePrimaryMuscleKeys(ex) : [];
                    const isTri = exPKeys.some(k => k.includes('triceps')) || ex.id === 'bw_diamond_pushup';
                    const isBic = exPKeys.some(k => k.includes('biceps'));
                    const isCalf = exPKeys.some(k => k.includes('calves'));

                    const chosenTriCount = chosenExercises.filter(c => {
                        const ck = (typeof getExercisePrimaryMuscleKeys === 'function') ? getExercisePrimaryMuscleKeys(c) : [];
                        return ck.some(k => k.includes('triceps')) || c.id === 'bw_diamond_pushup';
                    }).length;
                    const chosenBicCount = chosenExercises.filter(c => {
                        const ck = (typeof getExercisePrimaryMuscleKeys === 'function') ? getExercisePrimaryMuscleKeys(c) : [];
                        return ck.some(k => k.includes('biceps'));
                    }).length;
                    const chosenCalfCount = chosenExercises.filter(c => {
                        const ck = (typeof getExercisePrimaryMuscleKeys === 'function') ? getExercisePrimaryMuscleKeys(c) : [];
                        return ck.some(k => k.includes('calves'));
                    }).length;
                    const chosenChestCount = chosenExercises.filter(c => {
                        const ck = (typeof getExercisePrimaryMuscleKeys === 'function') ? getExercisePrimaryMuscleKeys(c) : [];
                        return ck.some(k => k.startsWith('chest_'));
                    }).length;
                    const chosenBackCount = chosenExercises.filter(c => {
                        const ck = (typeof getExercisePrimaryMuscleKeys === 'function') ? getExercisePrimaryMuscleKeys(c) : [];
                        return ck.some(k => k.startsWith('back_'));
                    }).length;

                    if (isTri) {
                        if (chosenTriCount >= 2) return false;
                        if (selectedSplits.includes('upper_push') && chosenTriCount >= Math.max(1, chosenChestCount)) return false;
                        const hasLongHeadIso = chosenExercises.some(c => c.id === 'db_skullcrusher' || c.id === 'db_triceps_overhead');
                        if (hasLongHeadIso && (ex.id === 'db_skullcrusher' || ex.id === 'db_triceps_overhead')) return false;
                    }
                    if (isBic) {
                        if (chosenBicCount >= 2) return false;
                        if (selectedSplits.includes('upper_pull') && chosenBicCount >= Math.max(1, chosenBackCount)) return false;
                    }
                    if (isCalf && chosenCalfCount >= 1) return false;
                }

                // İtiş/Çekiş Oran Tavanı (Upper & Full Body): Çekiş yoksa veya azsa itiş yığılmasını önle (Tier 3)
                if (selectedSplits.length === 1 && (selectedSplits[0] === 'upper' || selectedSplits[0] === 'full_body') && isCandidatePushEx(ex)) {
                    const { pushC, pullC } = getSessionPushPullCounts();
                    const isUpperMode = selectedSplits[0] === 'upper';
                    const maxPushAllowed = isUpperMode
                        ? (targetCount >= 8 ? 4 : (targetCount >= 6 ? 3 : 2))
                        : (targetCount >= 8 ? 3 : 2);
                    if (pushC >= maxPushAllowed) return false;
                    if (failedPullSlotsCount > 0 && pullC === 0 && pushC >= 2) return false;
                }

                // Kullanıcı Özel Notu / Kısıtlama Filtresi (normSearchText ile TR/EN güvenli eşleşme)
                if (isFunctionalOnlyActive && !(typeof isFunctionalFitnessExercise === 'function' && isFunctionalFitnessExercise(ex))) return false;
                if (ignorePrevSessionBanInSlot ? userExplicitExcludedIds.has(ex.id) : wishParsed.excludedIds.has(ex.id)) return false;
                if (!ignorePrevSessionBanInSlot && !loadRecovery.isFreshStart && loadRecovery.softenMuscleGroups.size > 0 && typeof getExerciseFatigueLoad === 'function' && getExerciseFatigueLoad(ex) === 'high' && doesExerciseHitSoftenGroup(ex, loadRecovery.softenMuscleGroups)) return false;
                if (userLevel === 'beginner' && typeof getExerciseDifficultyLevel === 'function' && getExerciseDifficultyLevel(ex) === 'advanced') return false;
                const exNameNorm = normSearchText(ex.name || '');
                const exIdNorm = normSearchText(ex.id || '');
                const famNorm = normSearchText(getExerciseMovementFamily(ex) || '');
                if (wishParsed.excludedKeywords.some(kw => {
                    const nkw = normSearchText(kw);
                    return nkw.length >= 2 && (exNameNorm.includes(nkw) || exIdNorm.includes(nkw) || famNorm.includes(nkw));
                })) {
                    return false;
                }

                const fam = getExerciseMovementFamily(ex);
                if (fam && usedFamilies.has(fam)) return false;

                // Squat-to-Press / Hinge-Squat / RDL-HighPull kompleksleri ile ana bileşenleri aynı seansta çakışmasın
                if (fam === 'squat_or_clean_press_complex' && (usedFamilies.has('vertical_shoulder_press') || usedFamilies.has('bilateral_squat'))) return false;
                if ((fam === 'vertical_shoulder_press' || fam === 'bilateral_squat') && usedFamilies.has('squat_or_clean_press_complex')) return false;
                if (fam === 'swing_goblet_complex' && (usedFamilies.has('bilateral_squat') || usedFamilies.has('ballistic_hip_hinge') || usedFamilies.has('hip_hinge_rdl_deadlift'))) return false;
                if ((fam === 'bilateral_squat' || fam === 'ballistic_hip_hinge' || fam === 'hip_hinge_rdl_deadlift') && usedFamilies.has('swing_goblet_complex')) return false;
                if (fam === 'rdl_high_pull_complex' && (usedFamilies.has('hip_hinge_rdl_deadlift') || usedFamilies.has('row_high_pull_cuban'))) return false;
                if ((fam === 'hip_hinge_rdl_deadlift' || fam === 'row_high_pull_cuban') && usedFamilies.has('rdl_high_pull_complex')) return false;
                if ((fam === 'lunge_curl_press_complex' || fam === 'lunge_knee_drive_complex' || fam === 'lunge_chop_rotational') && usedFamilies.has('unilateral_lunge_split')) return false;
                if (fam === 'unilateral_lunge_split' && (usedFamilies.has('lunge_curl_press_complex') || usedFamilies.has('lunge_knee_drive_complex') || usedFamilies.has('lunge_chop_rotational'))) return false;

                // Aynı OpenGym video/görsel ID'sine sahip hareketler (örn. 1540, 0426, 0538) aynı seansta yan yana gelmesin
                const mediaId = getExerciseMediaId(ex);
                if (mediaId && usedMediaIds.has(mediaId)) return false;

                // AÇI VEKTÖRÜ + %70 KAS ÖRTÜŞME KALKANI:
                // Eğilerek yapılan farklı kas hareketlerini (Arka Omuz, Arka Bacak) kısıtlama;
                // ancak aynı kas grubunu aynı açıyla vuran (%70+ birincil kas örtüşmeli veya çift eğik sırt çekişi) hareketleri engelle!
                if (hasBiomechAngleAndMuscleConflict(ex, chosenExercises)) return false;

                const anat = getExerciseAnatomy(ex);
                if (!isComplexFlow && !isFunctionalOnlyActive && (!hasLowerOrFullOrFuncSplit || !allowLowerUpperComplexInSlot)) {
                    if (ex.isComplex || (anat && (anat.isComplex || anat.isLowerUpperComplex || anat.isFullBodyMetcon))) return false;
                }

                // SPLIT KORUMASI: Saf Üst Vücut'a bacak, Saf Alt Vücut'a üst vücut sızmasını engelle
                const isOnlyUpperSplit = !hasLowerOrFullOrFuncSplit;
                const isOnlyLowerSplit = !isComplexFlow && selectedSplits.every(s => s === 'lower' || s === 'iso_legs');
                const effCat = getEffectiveExerciseCategory(ex);
                if (isOnlyUpperSplit && (effCat === 'legs_quad' || effCat === 'legs_hinge' || effCat === 'legs_calves') && ex.id !== 'bw_hyperextension') {
                    return false;
                }
                if (isOnlyLowerSplit && (effCat === 'push' || effCat === 'pull')) {
                    return false;
                }

                // ARDIŞIK GÜN 31 ALT KAS KORUMASI (A3 Kuralı):
                // Dünkü/önceki günkü seansta doğrudan çalışmış birincil 31 alt kası vuran hareketleri hariç tut
                if (hasAdjacentDaySubMuscleRule && hasAdjacentDayPrimarySubMuscleOverlap(ex)) {
                    return false;
                }

                return true;
            }

            function getCandidatePrimary31SubKeys(ex) {
                if (!ex) return [];
                const anat = getExerciseAnatomy(ex);
                if (anat && Array.isArray(anat.primarySubKeys) && anat.primarySubKeys.length > 0) {
                    return anat.primarySubKeys;
                }
                return getExercisePrimaryMuscleKeys(ex);
            }

            function hasAdjacentDayPrimarySubMuscleOverlap(ex) {
                if (!ex || !hasAdjacentDaySubMuscleRule) return false;
                const p31 = getCandidatePrimary31SubKeys(ex);
                return p31.some(pk => adjacentDayWorkedSubKeys31.has(pk));
            }

            function filterToUnworkedAdjacentSubMuscles(pool, strictEmptyIfBlocked = false) {
                if (!Array.isArray(pool) || pool.length === 0 || !hasAdjacentDaySubMuscleRule) return pool;
                const zeroOverlap = pool.filter(ex => !hasAdjacentDayPrimarySubMuscleOverlap(ex));
                if (zeroOverlap.length > 0) {
                    const strictlyZero7d = zeroOverlap.filter(ex => {
                        const p31 = getCandidatePrimary31SubKeys(ex);
                        return p31.length > 0 && p31.some(pk => (weeklySubKey31Sets7d[pk] || 0) === 0 && !sessionSubKey31Counts[pk]);
                    });
                    return strictlyZero7d.length > 0 ? strictlyZero7d : zeroOverlap;
                }
                return strictEmptyIfBlocked ? [] : pool;
            }

            function scoreCandidateBy31SubMuscles(ex) {
                if (!ex) return 999;
                const anat = getExerciseAnatomy(ex);
                const p31 = (anat && Array.isArray(anat.primarySubKeys) && anat.primarySubKeys.length > 0)
                    ? anat.primarySubKeys
                    : getExercisePrimaryMuscleKeys(ex);
                const s31 = (anat && Array.isArray(anat.secondarySubKeys)) ? anat.secondarySubKeys : [];
                const candSpec = (typeof resolveExerciseBiomechanics === 'function')
                    ? resolveExerciseBiomechanics(ex.name, ex.muscle, ex.category, ex.id)
                    : null;
                const isCandLengthened = Boolean(candSpec && candSpec.lengthened);
                let totalScore = 0;

                const evalSubKey31 = (k31, roleWeight, denom) => {
                    const sessCnt = sessionSubKey31Counts[k31] || 0;
                    const wkSets = weeklySubKey31Sets7d[k31] || 0;
                    const fatSets = activeSubKey31Fatigue[k31] || 0;
                    const broad = (typeof SUB31_BROAD_LOOKUP === 'object' && SUB31_BROAD_LOOKUP && SUB31_BROAD_LOOKUP[k31]) || k31;
                    const isBroadFatigued = fatiguedSubKeys48h.has(broad);
                    const isAdjacentWorked = hasAdjacentDaySubMuscleRule && adjacentDayWorkedSubKeys31.has(k31);
                    const is31Fatigued = isAdjacentWorked || fatSets >= 1.2 || isBroadFatigued;
                    const is31Saturated = saturatedSubKeys31.has(k31) || wkSets >= 6.5;
                    const is31Deficit = (deficitSubKeys31.has(k31) || deficitSubKeys.has(broad) || wkSets === 0) && !is31Fatigued;

                    let kScore = (sessCnt * 10) + (wkSets * 1.6) + ((subKeyCounts[broad] || 0) * 5);
                    if (isAdjacentWorked && roleWeight >= 1.0) {
                        kScore += 120;
                    }
                    if (fatSets > 0) {
                        kScore += Math.min(34, fatSets * 10);
                        if (isCandLengthened && roleWeight >= 1.0 && fatSets >= 0.85) {
                            kScore += 8;
                        }
                    } else if (isBroadFatigued) {
                        kScore += 18;
                    }
                    if (is31Saturated) kScore += 12;
                    if (is31Deficit) kScore -= (wkSets === 0 && sessCnt === 0 ? 18 : (wkSets === 0 ? 12 : 7));

                    totalScore += (kScore * roleWeight) / Math.max(1, denom);
                };

                p31.forEach(k => evalSubKey31(k, 1.0, p31.length));
                s31.forEach(k => evalSubKey31(k, 0.30, s31.length));
                if (loadRecovery.isFreshStart && typeof getExerciseFatigueLoad === 'function' && getExerciseFatigueLoad(ex) === 'high') {
                    totalScore -= 6;
                }
                return Math.round(totalScore * 100) / 100;
            }

            function recordChosenExercise(chosen) {
                if (!chosen) return false;
                const clone = Object.assign({}, chosen);
                if (cooldown3dIds.has(clone.id)) {
                    usedCooldownRepeat = true;
                }
                usedIds.push(clone.id);
                weeklyUsedIds.add(clone.id);
                thisWeekUsedIds.add(clone.id);
                const fam = getExerciseMovementFamily(clone);
                if (fam) usedFamilies.add(fam);
                const mediaId = getExerciseMediaId(clone);
                if (mediaId) usedMediaIds.add(mediaId);
                const pBroad = new Set(getExercisePrimaryMuscleKeys(clone));
                const coveredKeys = getExerciseCoveredSubKeys(clone);
                coveredKeys.forEach(sk => {
                    const isPrim = pBroad.size === 0 || pBroad.has(sk);
                    const delta = isPrim ? 1 : 0.35;
                    subKeyCounts[sk] = (subKeyCounts[sk] || 0) + delta;
                    weeklySubKeyVolume[sk] = (weeklySubKeyVolume[sk] || 0) + delta;
                });
                const anat = getExerciseAnatomy(clone);
                const estSets = Number(scheme && scheme.sets) || 3;
                if (anat && Array.isArray(anat.primarySubKeys)) {
                    anat.primarySubKeys.forEach(pk => {
                        sessionSubKey31Counts[pk] = (sessionSubKey31Counts[pk] || 0) + 1;
                        weeklySubKey31Sets7d[pk] = (weeklySubKey31Sets7d[pk] || 0) + estSets;
                    });
                }
                if (anat && Array.isArray(anat.secondarySubKeys)) {
                    anat.secondarySubKeys.forEach(sk => {
                        sessionSubKey31Counts[sk] = (sessionSubKey31Counts[sk] || 0) + 0.35;
                        weeklySubKey31Sets7d[sk] = (weeklySubKey31Sets7d[sk] || 0) + Math.round(estSets * 0.35 * 10) / 10;
                    });
                }
                chosenExercises.push(clone);
                return true;
            }

            function applyDoctrineModeFilter(pool, filterMode, strictCompoundOnly = false) {
                if (!Array.isArray(pool) || pool.length === 0) return [];
                let base = pool;
                if (avoidSpinalHingeToday && typeof isSpinalAxialLoadedExercise === 'function' && base.length > 1) {
                    const spineSafe = base.filter(e => !isSpinalAxialLoadedExercise(e));
                    if (spineSafe.length > 0) base = spineSafe;
                }
                if (filterMode === 'functional') {
                    const funcPool = base.filter(e => isExerciseFunctionalCategory(e));
                    if (funcPool.length > 0) return funcPool;
                } else if (filterMode === 'bb_isolation') {
                    const isoPool = base.filter(e => !isExerciseFunctionalCategory(e) && (e.mechanic === 'isolation' || e.category === 'core'));
                    if (isoPool.length > 0) return isoPool;
                } else if (filterMode === 'bb_compound') {
                    const compPool = base.filter(e => !isExerciseFunctionalCategory(e) && e.mechanic === 'compound');
                    if (compPool.length > 0) {
                        const loadedComp = compPool.filter(e => e.equipment !== 'bodyweight' || e.id === 'bw_pullup' || e.id === 'bw_chinup' || e.id === 'bw_dips' || (avoidSpinalHingeToday && e.id === 'bw_glute_bridge'));
                        return loadedComp.length > 0 ? loadedComp : compPool;
                    }
                    if (strictCompoundOnly) {
                        return base.filter(e => e.mechanic === 'compound' || e.isComplex);
                    }
                } else if (filterMode === 'bb_only') {
                    const bbPool = base.filter(e => !isExerciseFunctionalCategory(e));
                    if (bbPool.length > 0) return bbPool;
                }
                return strictCompoundOnly ? base.filter(e => e.mechanic === 'compound' || e.isComplex) : base;
            }

            // Kayan 72 saat / 3 seans hareket soğuması + haftalık tazelik + 48s alt kas koruması
            function preferWeeklyFreshExercises(pool) {
                if (!Array.isArray(pool) || pool.length === 0) return pool;
                let working = pool;

                // 1. Kayan 72 saat / 3 seans soğuma + bu haftanın diğer günleri (Tier 2b)
                const strictlyFreshAll = working.filter(e => !cooldown3dIds.has(e.id) && !thisWeekUsedIds.has(e.id) && !weeklyUsedIds.has(e.id));
                if (strictlyFreshAll.length > 0) {
                    working = strictlyFreshAll;
                } else {
                    const notInCooldown = working.filter(e => !cooldown3dIds.has(e.id));
                    if (notInCooldown.length > 0) {
                        working = notInCooldown;
                    } else {
                        const notInStrictThisWeek = working.filter(e => !thisWeekUsedIds.has(e.id));
                        if (notInStrictThisWeek.length > 0) working = notInStrictThisWeek;
                    }
                }

                // 2. 48 saat önce (2. gün) çalışmış alt kasları 3. günde taze alternatif varsa atla
                if (prev48hPrimarySubKeys31.size > 0 && working.length > 1) {
                    const notHit48h = working.filter(e => {
                        const p31 = getCandidatePrimary31SubKeys(e);
                        return !p31.some(pk => prev48hPrimarySubKeys31.has(pk));
                    });
                    if (notHit48h.length > 0) working = notHit48h;
                }

                // 3. Bir önceki seansta kullanılan hareket ailesini (örn. RDL -> Tek Bacak RDL) üst üste tekrar etme
                if (prevSessionFamilies && prevSessionFamilies.size > 0 && working.length > 1) {
                    const diffFamilyPool = working.filter(e => !prevSessionFamilies.has(getExerciseMovementFamily(e)));
                    if (diffFamilyPool.length > 0) working = diffFamilyPool;
                }

                // 4. Eğer son 48 saatte ağır omurga yükü yapıldıysa omurga dostu olanları tercih et
                if (avoidSpinalHingeToday && typeof isSpinalAxialLoadedExercise === 'function' && working.length > 1) {
                    const spineSafe = working.filter(e => !isSpinalAxialLoadedExercise(e));
                    if (spineSafe.length > 0) working = spineSafe;
                }

                // 5. Son 14 gün ve son 30 gün aşırı tekrar koruması
                if (working.length > 1) {
                    const fresh14d = working.filter(e => !recent14dIds.has(e.id));
                    const baseFresh = fresh14d.length > 0 ? fresh14d : working;
                    const notOverusedInMonth = baseFresh.filter(e => !overusedIds30d.has(e.id) && !overusedIds30d.has(e.name));
                    return notOverusedInMonth.length > 0 ? notOverusedInMonth : baseFresh;
                }
                return working;
            }

            // KATMAN 2: Önce Anatomik Alt Kas Grubu (subKey) -> Sonra Haftalık Eksik Açı & Doktrin Modu -> Sonra Günler Arası Taze Hareket Seçici
            function addSlotEx(slotSpec) {
                const cat = slotSpec.cat || 'push';
                const filterMode = slotSpec.mode || 'any';
                const allowComplex = Boolean(slotSpec.allowComplex);
                const strictIso = Boolean(slotSpec.strictIso);
                const requireRealBack = Boolean(slotSpec.requireRealBack);
                const requireCompound = Boolean(slotSpec.requireCompound);
                const preferredSubKeys = Array.isArray(slotSpec.subKeys) ? slotSpec.subKeys : (slotSpec.subKeys ? [slotSpec.subKeys] : []);

                const isPureTrapOrCarryOnBackSlot = (ex) => {
                    if (!ex) return true;
                    const anat = getExerciseAnatomy(ex);
                    if (anat && Array.isArray(anat.primarySubKeys) && anat.primarySubKeys.length > 1) {
                        const hitsUnrequestedFatiguedMuscle = anat.primarySubKeys.some(pk => {
                            const broad = (typeof SUB31_BROAD_LOOKUP === 'object' && SUB31_BROAD_LOOKUP && SUB31_BROAD_LOOKUP[pk]) || pk;
                            return !preferredSubKeys.includes(broad) && !preferredSubKeys.includes(pk) && fatiguedSubKeys48h.has(broad);
                        });
                        if (hitsUnrequestedFatiguedMuscle) return true;
                    }
                    if (requireRealBack) {
                        return !(typeof isRealBackPullExercise === 'function' && isRealBackPullExercise(ex));
                    }
                    if (preferredSubKeys.includes('traps')) return false;
                    const wantsLatOrMidBack = preferredSubKeys.includes('back_lats') || preferredSubKeys.includes('back_mid') || cat === 'pull';
                    if (!wantsLatOrMidBack) return false;
                    if (ex.id === 'db_dumbbell_shrug_burnout' || ex.id === 'db_farmers_walk') return true;
                    if (anat && anat.subKey === 'traps') return true;
                    if (anat && Array.isArray(anat.primarySubKeys) && anat.primarySubKeys.length > 0 && anat.primarySubKeys.every(k => k === 'traps')) return true;
                    return false;
                };

                const slotPoolGuard = (ex) => {
                    if (!ex) return false;
                    if (isPureTrapOrCarryOnBackSlot(ex)) return false;
                    if (requireCompound && getExerciseOrderTier(ex, style) > 2) return false;
                    if (isBurnoutOrFinisherExercise(ex) && chosenExercises.length < Math.max(3, targetCount - 1)) return false;
                    return true;
                };

                // EĞER BİRLEŞİK AKIŞ / KOMPLEKS MODU AKTİFSE (100% Multi-Joint Kompleks ve Akış):
                if (isComplexFlow) {
                    let complexPool = EXERCISES_DB.filter(ex =>
                        (ex.isComplex || (ex.tags && (ex.tags.includes('complex') || ex.tags.includes('flow')))) &&
                        isCandidateBiochemicallyCompatible(ex, true)
                    );

                    const catFiltered = complexPool.filter(ex => {
                        const effCat = getEffectiveExerciseCategory(ex);
                        return Array.isArray(cat) ? cat.includes(effCat) : (cat === 'any' || effCat === cat);
                    });
                    if (catFiltered.length > 0) complexPool = catFiltered;

                    if (preferredSubKeys.length > 0) {
                        const subMatches = complexPool.filter(ex => {
                            const covered = getExerciseCoveredSubKeys(ex);
                            return covered.some(k => preferredSubKeys.includes(k));
                        });
                        if (subMatches.length > 0) complexPool = subMatches;
                    }

                    const freshPool = preferWeeklyFreshExercises(filterToUnworkedAdjacentSubMuscles(complexPool, hasAdjacentDaySubMuscleRule));
                    let chosen = pickRandom(freshPool);

                    if (!chosen) {
                        const anyFreshComplex = preferWeeklyFreshExercises(
                            filterToUnworkedAdjacentSubMuscles(
                                EXERCISES_DB.filter(ex =>
                                    (ex.isComplex || (ex.tags && (ex.tags.includes('complex') || ex.tags.includes('flow')))) &&
                                    isCandidateBiochemicallyCompatible(ex, true)
                                ),
                                hasAdjacentDaySubMuscleRule
                            )
                        );
                        chosen = pickRandom(anyFreshComplex);
                    }
                    if (chosen) {
                        recordChosenExercise(chosen);
                        return;
                    }
                }

                // KURAL 1: Aday havuzu KESİN OLARAK hem ID hem Biyomekanik Aile hem Medya açısından seansta benzersiz olmak zorundadır!
                let basePool = filterExercises(cat, usedIds).filter(e => isCandidateBiochemicallyCompatible(e, allowComplex) && slotPoolGuard(e));
                if (basePool.length === 0 && (isNarrowEquipFullBody || userLevel === 'beginner')) {
                    ignorePrevSessionBanInSlot = true;
                    basePool = filterExercises(cat, usedIds).filter(e => isCandidateBiochemicallyCompatible(e, allowComplex) && slotPoolGuard(e));
                    ignorePrevSessionBanInSlot = false;
                }

                let finalPool = [];
                if (preferredSubKeys.length > 0) {
                    const untouchedToday = preferredSubKeys.filter(sk => !subKeyCounts[sk]);
                    const rawCandidateSubKeys = untouchedToday.length > 0 ? untouchedToday : preferredSubKeys;
                    const nonFatiguedCandidates = rawCandidateSubKeys.filter(sk => !fatiguedSubKeys48h.has(sk));
                    const candidateSubKeys = nonFatiguedCandidates.length > 0 ? nonFatiguedCandidates : rawCandidateSubKeys;

                    let minWeeklyVol = Infinity;
                    candidateSubKeys.forEach(sk => {
                        const wVol = weeklySubKeyVolume[sk] || 0;
                        if (wVol < minWeeklyVol) minWeeklyVol = wVol;
                    });
                    const lowestWeeklySubKeys = candidateSubKeys.filter(sk => (weeklySubKeyVolume[sk] || 0) === minWeeklyVol);
                    const targetKeys = lowestWeeklySubKeys.length > 0 ? lowestWeeklySubKeys : candidateSubKeys;

                    const matchesPrimaryFor = (keys) => (ex) => {
                        if (!slotPoolGuard(ex)) return false;
                        if (strictIso) {
                            const fam = getExerciseMovementFamily(ex);
                            if (fam === 'plank_or_hinge_renegade_row' || fam === 'ballistic_hip_hinge') return false;
                            if (selectedSplit === 'iso_shoulders' && getExerciseAngleVector(ex) === 'pull_hinge_unsupported_back') return false;
                        }
                        const anat = getExerciseAnatomy(ex);
                        if (!anat) return false;
                        if (keys.includes(anat.subKey)) return true;
                        if (Array.isArray(anat.primarySubKeys)) {
                            return anat.primarySubKeys.some(pk => keys.includes(pk) || (SUB31_BROAD_LOOKUP[pk] && keys.includes(SUB31_BROAD_LOOKUP[pk])));
                        }
                        return false;
                    };
                    const matchesPrimaryMuscleKeysFor = (keys) => (ex) => {
                        if (!slotPoolGuard(ex)) return false;
                        if (strictIso) {
                            if (getEffectiveExerciseCategory(ex) === 'conditioning') return false;
                            const fam = getExerciseMovementFamily(ex);
                            if (fam === 'ballistic_hip_hinge' || fam === 'plank_or_hinge_renegade_row' || fam === 'gorilla_clean_complex' || fam === 'rdl_high_pull_complex') return false;
                            if (selectedSplit === 'iso_shoulders' && getExerciseAngleVector(ex) === 'pull_hinge_unsupported_back') return false;
                        }
                        const pList = getExercisePrimaryMuscleKeys(ex);
                        return keys.some(k => pList.includes(k));
                    };
                    const matchesAnyCoveredFor = (keys) => (ex) => {
                        if (!slotPoolGuard(ex)) return false;
                        if (strictIso && getEffectiveExerciseCategory(ex) === 'conditioning') return false;
                        const allKeys = getExerciseCoveredSubKeys(ex);
                        return allKeys.some(k => keys.includes(k));
                    };

                    const freshBasePool = basePool.filter(e => !cooldown3dIds.has(e.id) && !thisWeekUsedIds.has(e.id) && !weeklyUsedIds.has(e.id));
                    const findSubMatchesIn = (poolToSearch) => {
                        let m = poolToSearch.filter(matchesPrimaryFor(targetKeys));
                        if (m.length === 0) m = poolToSearch.filter(matchesPrimaryFor(candidateSubKeys));
                        if (m.length === 0) m = poolToSearch.filter(matchesPrimaryMuscleKeysFor(targetKeys));
                        if (m.length === 0) m = poolToSearch.filter(matchesPrimaryMuscleKeysFor(candidateSubKeys));
                        if (m.length === 0 && !strictIso) m = poolToSearch.filter(matchesAnyCoveredFor(targetKeys));
                        if (m.length === 0 && !strictIso) m = poolToSearch.filter(matchesAnyCoveredFor(candidateSubKeys));
                        return m;
                    };

                    let subKeyMatches = freshBasePool.length > 0 ? findSubMatchesIn(freshBasePool) : [];
                    if (subKeyMatches.length === 0) {
                        subKeyMatches = findSubMatchesIn(basePool);
                    }
                    if (subKeyMatches.length === 0) {
                        subKeyMatches = EXERCISES_DB.filter(ex =>
                            isCandidateBiochemicallyCompatible(ex, allowComplex) &&
                            slotPoolGuard(ex) &&
                            (Array.isArray(cat) ? cat.includes(getEffectiveExerciseCategory(ex)) : (cat === 'any' || getEffectiveExerciseCategory(ex) === cat)) &&
                            (matchesPrimaryFor(candidateSubKeys)(ex) || matchesPrimaryMuscleKeysFor(candidateSubKeys)(ex) || (!strictIso && matchesAnyCoveredFor(candidateSubKeys)(ex)))
                        );
                    }
                    if (subKeyMatches.length === 0 && strictIso) {
                        subKeyMatches = EXERCISES_DB.filter(ex =>
                            isCandidateBiochemicallyCompatible(ex, allowComplex) &&
                            slotPoolGuard(ex) &&
                            (Array.isArray(cat) ? cat.includes(getEffectiveExerciseCategory(ex)) : getEffectiveExerciseCategory(ex) === cat) &&
                            (matchesPrimaryFor(preferredSubKeys)(ex) || matchesPrimaryMuscleKeysFor(preferredSubKeys)(ex))
                        );
                    }

                    // ADIM 2: Doktrin modu (requireCompound aktifse bileşik dışına taşmaz)
                    subKeyMatches = applyDoctrineModeFilter(subKeyMatches, filterMode, requireCompound);

                    // ADIM 3: Kayan 72s soğuma + haftalık tazelik
                    subKeyMatches = preferWeeklyFreshExercises(subKeyMatches);

                    // ADIM 3.2 (ARDIŞIK GÜN DOĞRUDAN ÇALIŞMAYAN ALT KAS KURALI — A3):
                    if (hasAdjacentDaySubMuscleRule) {
                        subKeyMatches = filterToUnworkedAdjacentSubMuscles(subKeyMatches, true);
                        if (subKeyMatches.length === 0 && !strictIso) {
                            subKeyMatches = filterToUnworkedAdjacentSubMuscles(
                                preferWeeklyFreshExercises(applyDoctrineModeFilter(basePool, filterMode, requireCompound)),
                                true
                            );
                        }
                    }

                    // ADIM 3.5 (SİNERJİST / SEKONDER ODAK)
                    if (customWish && customWish.trim() && subKeyMatches.length > 1) {
                        const wLow = customWish.toLocaleLowerCase('tr-TR');
                        const getSynergyTags = (ex) => {
                            const anat = getExerciseAnatomy(ex);
                            const secText = `${anat.secondary || ''} ${(ex.secondaryMuscles || []).join(' ')} ${ex.cue || ''} ${ex.name || ''}`.toLocaleLowerCase('tr-TR');
                            const idStr = String(ex.id || '');
                            const tags = [];
                            if (/sırt|kanat|row|çekiş|lat|trapez/.test(wLow)) {
                                const hitsBackSec = /sırt|kanat|trapez|rhomboid|arka omuz|alt bel|torasik/.test(secText) ||
                                    /front_squat|goblet_squat|zercher_squat|deadlift|rdl|swing|clean|snatch|farmers_walk|suitcase_carry|renegade|pull_through/.test(idStr);
                                if (hitsBackSec) tags.push('Sırt');
                            }
                            if (/kol|biceps|triceps|pazu|arka kol|ön kol/.test(wLow)) {
                                const hitsArmSec = /triceps|biceps|ön kol|kavrama|kol/.test(secText) ||
                                    /pushup|bench|incline_press|floor_press|dips|overhead_press|arnold_press|push_press|thruster|clean|row|pullup|chinup|pulldown|farmers_walk|suitcase_carry|deadlift|rdl|swing|goblet_squat|front_squat|hanging/.test(idStr);
                                if (hitsArmSec) tags.push('Kol');
                            }
                            if (/omuz|deltoid/.test(wLow)) {
                                if (/omuz|deltoid|trapez/.test(secText)) tags.push('Omuz');
                            }
                            if (/göğüs|chest|şınav|bench/.test(wLow)) {
                                if (/göğüs|pectoral/.test(secText)) tags.push('Göğüs');
                            }
                            if (/karın|core|abs|plank/.test(wLow)) {
                                if (/core|karın|oblik/.test(secText)) tags.push('Core');
                            }
                            return tags;
                        };
                        const withSynergy = subKeyMatches.filter(ex => getSynergyTags(ex).length > 0);
                        if (withSynergy.length > 0) {
                            subKeyMatches = withSynergy;
                        }
                    }

                    // ADIM 4: 31 Alt Kas Bölmesi Puanlaması
                    if (subKeyMatches.length > 1) {
                        let minOverlapScore = Infinity;
                        const scored = subKeyMatches.map(ex => {
                            const overlapScore = scoreCandidateBy31SubMuscles(ex);
                            if (overlapScore < minOverlapScore) minOverlapScore = overlapScore;
                            return { ex, overlapScore };
                        });
                        const freshest = scored.filter(item => item.overlapScore <= minOverlapScore + 2.5).map(item => item.ex);
                        if (freshest.length > 0) subKeyMatches = freshest;
                    }

                    finalPool = subKeyMatches;
                } else {
                    finalPool = filterToUnworkedAdjacentSubMuscles(
                        preferWeeklyFreshExercises(applyDoctrineModeFilter(basePool, filterMode, requireCompound)),
                        hasAdjacentDaySubMuscleRule
                    );
                }

                if (isComplexFlow && Array.isArray(finalPool)) {
                    const complexPreferred = finalPool.filter(e => e.isComplex || (e.tags && (e.tags.includes('complex') || e.tags.includes('flow'))));
                    if (complexPreferred.length > 0) finalPool = complexPreferred;
                }

                const isConditioningMovementExercise = (ex) => {
                    if (!ex) return false;
                    const effCat = getEffectiveExerciseCategory(ex);
                    return effCat === 'conditioning' || ex.category === 'conditioning' || effCat === 'cardio' || ex.category === 'cardio';
                };
                const hasConditioningNeed = style === 'paced_conditioning'
                    || goal === 'endurance'
                    || /kondisyon|kardiyo|cardio|hiit|yağ yak|nabız|metabolik|dayanıklılık/.test(String(customWish || '').toLocaleLowerCase('tr-TR'));

                if (hasConditioningNeed && Array.isArray(finalPool)) {
                    const isoExcludeRegex = /curl|extension|fly|raise|kickback|shrug|calf|wrist|face_pull|pullover|concentration|preacher|hammer/i;
                    const isCondCandidate = (e) => isConditioningMovementExercise(e) || (!isoExcludeRegex.test(e.id || '') && !isoExcludeRegex.test(e.name || '') && (
                        e.equipment === 'bodyweight' || e.isComplex ||
                        /burpee|swing|thruster|snatch|clean|man_maker|manmaker|jump|mountain|jack|rope|row|carry|walk|skater|thrust|lunge|squat|pushup|push_up|plank|twist|bear|step|cardio|conditioning|high_knee/i.test((e.id || '') + ' ' + (e.name || ''))
                    ));
                    let pureCond = finalPool.filter(isConditioningMovementExercise);
                    if (pureCond.length === 0 && typeof EXERCISES_DB !== 'undefined') {
                        pureCond = EXERCISES_DB.filter(e => isCandidateBiochemicallyCompatible(e, true) && slotPoolGuard(e) && isConditioningMovementExercise(e));
                    }
                    if (pureCond.length > 0) {
                        finalPool = pureCond;
                    } else {
                        let condPreferred = finalPool.filter(isCondCandidate);
                        if (condPreferred.length === 0 && typeof EXERCISES_DB !== 'undefined') {
                            condPreferred = EXERCISES_DB.filter(e => isCandidateBiochemicallyCompatible(e, true) && slotPoolGuard(e) && isCondCandidate(e));
                        }
                        if (condPreferred.length > 0) finalPool = condPreferred;
                    }
                } else {
                    if (Array.isArray(finalPool) && finalPool.length > 0) {
                        const nonCondPool = finalPool.filter(e => !isConditioningMovementExercise(e));
                        if (nonCondPool.length > 0) finalPool = nonCondPool;
                    }
                    if ((style === 'paced_strength' || goal === 'strength') && Array.isArray(finalPool)) {
                        const compOnly = finalPool.filter(e => e.mechanic === 'compound' || e.isComplex);
                        if (compOnly.length > 0) finalPool = compOnly;
                        if (style === 'paced_strength') {
                            const strRegex = /squat|deadlift|rdl|bench|press|row|pullup|chinup|pulldown|clean|thruster/i;
                            const strPreferred = finalPool.filter(e => strRegex.test(e.id || '') || strRegex.test(e.name || ''));
                            if (strPreferred.length > 0) finalPool = strPreferred;
                        }
                    }
                }

                if (Array.isArray(finalPool) && finalPool.length > 1) {
                    if (!weeklyContext) {
                        const recentGenIds = getRecentGeneratedIds();
                        if (recentGenIds.length > 0) {
                            const recentGenSet = new Set(recentGenIds);
                            const notJustGen = finalPool.filter(e => !recentGenSet.has(e.id));
                            if (notJustGen.length > 0) finalPool = notJustGen;
                        }
                    }
                    if (finalPool.length > 2) {
                        const lastDoneMap = getLastDoneMapFromHistory();
                        const sortedByStale = [...finalPool].sort((a, b) => (lastDoneMap[a.id] || 0) - (lastDoneMap[b.id] || 0));
                        const topCount = Math.max(2, Math.ceil(sortedByStale.length * 0.6));
                        finalPool = sortedByStale.slice(0, topCount);
                    }
                }

                const isFuncDoctrine = (activeDoctrineKey === 'func_hybrid' || activeDoctrineKey === 'func_pure');
                if (isFuncDoctrine && Array.isArray(finalPool) && finalPool.length > 1) {
                    const funcPreferred = finalPool.filter(e => isExerciseFunctionalCategory(e));
                    if (funcPreferred.length > 0) finalPool = funcPreferred;
                }

                if (!isUnlimitedDuration && chosenExercises.length >= 2 && Array.isArray(finalPool) && finalPool.length > 1) {
                    const withinBudget = finalPool.filter(cand => getLiveEstSec([...chosenExercises, cand]) <= targetDurationSec * 1.18);
                    if (withinBudget.length > 0) finalPool = withinBudget;
                }
                let chosen = pickRandom(finalPool);
                if (!chosen && !strictIso) {
                    let modeBase = filterToUnworkedAdjacentSubMuscles(
                        preferWeeklyFreshExercises(applyDoctrineModeFilter(basePool, filterMode, requireCompound)),
                        hasAdjacentDaySubMuscleRule
                    );
                    if (isFuncDoctrine) {
                        const funcModeBase = modeBase.filter(e => isExerciseFunctionalCategory(e));
                        if (funcModeBase.length > 0) modeBase = funcModeBase;
                    }
                    if (!hasConditioningNeed) {
                        const nonCondMode = modeBase.filter(e => !isConditioningMovementExercise(e));
                        if (nonCondMode.length > 0) modeBase = nonCondMode;
                    }
                    if (goal === 'strength' || style === 'paced_strength') {
                        const modeComp = modeBase.filter(e => e.mechanic === 'compound' || e.isComplex);
                        if (modeComp.length > 0) modeBase = modeComp;
                    }
                    chosen = pickRandom(modeBase);
                }
                if (!chosen && !strictIso && !requireRealBack) {
                    // Katı kural: pull veya push slotuna asla core/diğer kategori sızdırılmaz
                    let relatedCat = cat;
                    if (cat === 'legs_quad' || cat === 'legs_hinge') {
                        relatedCat = ['legs_quad', 'legs_hinge'];
                    }
                    let fallbackPool = filterToUnworkedAdjacentSubMuscles(
                        preferWeeklyFreshExercises(EXERCISES_DB.filter(ex => {
                            if (!isCandidateBiochemicallyCompatible(ex, allowComplex) || !slotPoolGuard(ex)) return false;
                            const effCat = getEffectiveExerciseCategory(ex);
                            return Array.isArray(relatedCat) ? relatedCat.includes(effCat) : effCat === relatedCat;
                        })),
                        hasAdjacentDaySubMuscleRule
                    );
                    if (!hasConditioningNeed) {
                        const nonCondFb = fallbackPool.filter(e => !isConditioningMovementExercise(e));
                        if (nonCondFb.length > 0) fallbackPool = nonCondFb;
                    }
                    if (goal === 'strength' || style === 'paced_strength') {
                        const fbComp = fallbackPool.filter(e => e.mechanic === 'compound' || e.isComplex);
                        if (fbComp.length > 0) fallbackPool = fbComp;
                    }
                    chosen = pickRandom(fallbackPool);
                }
                if (!chosen && (isComplexFlow || style === 'paced_conditioning')) {
                    let nonTwinAnyCatPool = filterToUnworkedAdjacentSubMuscles(
                        preferWeeklyFreshExercises(
                            EXERCISES_DB.filter(ex => isCandidateBiochemicallyCompatible(ex, hasLowerOrFullOrFuncSplit) && slotPoolGuard(ex))
                        ),
                        hasAdjacentDaySubMuscleRule
                    );
                    chosen = pickRandom(nonTwinAnyCatPool);
                }
                if (chosen) {
                    recordChosenExercise(chosen);
                } else {
                    const isPullSlot = cat === 'pull' || (Array.isArray(cat) && cat.includes('pull')) || requireRealBack;
                    if (isPullSlot) failedPullSlotsCount++;
                    missingReasons.add(hasAdjacentDaySubMuscleRule ? 'fatigue_or_equip' : 'equip_limit');
                }
            }

            // ==================== ANATOMİK ALT BÖLGE SLOT ŞABLONLARI (ANATOMICAL SLOT BLUEPRINTS) ====================
            function getAnatomicalSlotsForSplit(splitKey, doctrineKey) {
                const isPureBb = doctrineKey === 'bb_pure';
                const isFuncDom = doctrineKey === 'func_hybrid' || doctrineKey === 'func_pure';
                const isBalanced = doctrineKey === 'balanced_hybrid';

                if (isComplexFlow) {
                    // AKADEMİK BİRLEŞİK AKIŞ & KOMPLEKS MOTORU (Javorek, McGill & Myers Ekolü)
                    return [
                        { subKeys: ['shoulders_front', 'legs_quad'], cat: ['push', 'legs_quad', 'conditioning'], mode: 'any', allowComplex: true },
                        { subKeys: ['legs_quad', 'legs_glutes'], cat: 'legs_quad', mode: 'any', allowComplex: true },
                        { subKeys: ['legs_hamstrings', 'back_mid'], cat: ['pull', 'legs_hinge'], mode: 'any', allowComplex: true },
                        { subKeys: ['back_lats', 'shoulders_rear', 'core_front'], cat: ['pull', 'core'], mode: 'any', allowComplex: true },
                        { subKeys: ['legs_quad', 'legs_hamstrings'], cat: ['legs_quad', 'legs_hinge', 'conditioning'], mode: 'any', allowComplex: true }
                    ];
                }

                if (splitKey === 'iso_chest') {
                    // SAF GÖĞÜS: Yalnızca Orta / Üst / Alt Göğüs hareketleri (kol/core sızması yok)
                    return [
                        { subKeys: ['chest_mid'], cat: 'push', mode: 'bb_compound', strictIso: true, requireCompound: true },
                        { subKeys: ['chest_upper'], cat: 'push', mode: 'bb_compound', strictIso: true, requireCompound: true },
                        { subKeys: ['chest_lower', 'chest_mid'], cat: 'push', mode: 'bb_compound', strictIso: true, requireCompound: true },
                        { subKeys: ['chest_mid', 'chest_upper'], cat: 'push', mode: 'bb_compound', strictIso: true },
                        { subKeys: ['chest_mid', 'chest_upper'], cat: 'push', mode: 'bb_isolation', strictIso: true },
                        { subKeys: ['chest_upper', 'chest_mid'], cat: 'push', mode: 'bb_isolation', strictIso: true },
                        { subKeys: ['chest_lower', 'chest_mid'], cat: 'push', mode: 'bb_isolation', strictIso: true },
                        { subKeys: ['chest_mid', 'chest_lower'], cat: 'push', mode: 'any', strictIso: true }
                    ];
                } else if (splitKey === 'iso_back') {
                    // SAF SIRT & KANAT: Yalnızca Kanat ve Orta Sırt çekişleri (biceps ve saf trapez/taşıma sızması yok)
                    return [
                        { subKeys: ['back_lats'], cat: 'pull', mode: 'bb_compound', strictIso: true, requireRealBack: true, requireCompound: true },
                        { subKeys: ['back_mid'], cat: 'pull', mode: isFuncDom ? 'functional' : 'bb_compound', strictIso: true, requireRealBack: true, requireCompound: true },
                        { subKeys: ['back_lats', 'back_mid'], cat: 'pull', mode: 'bb_compound', strictIso: true, requireRealBack: true },
                        { subKeys: ['back_mid', 'back_lats'], cat: 'pull', mode: 'any', strictIso: true, requireRealBack: true },
                        { subKeys: ['back_mid', 'back_lats'], cat: 'pull', mode: 'bb_isolation', strictIso: true, requireRealBack: true },
                        { subKeys: ['back_lats', 'back_mid'], cat: 'pull', mode: 'any', strictIso: true },
                        { subKeys: ['back_mid'], cat: 'pull', mode: 'any', strictIso: true },
                        { subKeys: ['back_lats'], cat: 'pull', mode: 'any', strictIso: true }
                    ];
                } else if (splitKey === 'iso_shoulders') {
                    // İZOLE OMUZ (3D DELTOİD): Tüm Pres Bileşikleri Önce → Yan/Ön İzolasyon → Arka Omuz
                    return [
                        { subKeys: ['shoulders_front'], cat: 'push', mode: 'bb_compound', strictIso: true, requireCompound: true },
                        { subKeys: ['shoulders_front', 'shoulders_side'], cat: 'push', mode: 'bb_compound', strictIso: true },
                        { subKeys: ['shoulders_side'], cat: 'push', mode: 'bb_isolation', strictIso: true },
                        { subKeys: ['shoulders_rear'], cat: 'pull', mode: 'bb_isolation', strictIso: true },
                        { subKeys: ['shoulders_front', 'shoulders_side'], cat: 'push', mode: 'bb_isolation', strictIso: true },
                        { subKeys: ['shoulders_rear'], cat: 'pull', mode: 'any', strictIso: true },
                        { subKeys: ['shoulders_side', 'shoulders_rear'], cat: ['push', 'pull'], mode: 'bb_isolation', strictIso: true },
                        { subKeys: ['shoulders_side', 'shoulders_rear'], cat: ['push', 'pull'], mode: 'any', strictIso: true }
                    ];
                } else if (splitKey === 'iso_arms') {
                    // İZOLE KOL (BICEPS & TRICEPS ANTAGONİST)
                    return [
                        { subKeys: ['biceps'], cat: 'pull', mode: 'bb_isolation', strictIso: true },
                        { subKeys: ['triceps_long'], cat: 'push', mode: 'bb_isolation', strictIso: true },
                        { subKeys: ['biceps'], cat: 'pull', mode: 'any', strictIso: true },
                        { subKeys: ['triceps_lateral'], cat: 'push', mode: 'any', strictIso: true },
                        { subKeys: ['biceps'], cat: 'pull', mode: 'any', strictIso: true },
                        { subKeys: ['triceps_long', 'triceps_lateral'], cat: 'push', mode: 'any', strictIso: true },
                        { subKeys: ['biceps'], cat: 'pull', mode: 'any', strictIso: true },
                        { subKeys: ['triceps_lateral', 'triceps_long'], cat: 'push', mode: 'any', strictIso: true }
                    ];
                } else if (splitKey === 'iso_legs' || splitKey === 'lower') {
                    // ALT VÜCUT / İZOLE BACAK: Tüm Bileşik Squat/Hinge/Lunge Önce → İzolasyonlar (Curl/Ext/Kalf) → Core (Sadece lower)
                    const isPureIsoLegs = splitKey === 'iso_legs';
                    return [
                        { subKeys: ['legs_quad'], cat: 'legs_quad', mode: 'bb_compound', strictIso: isPureIsoLegs, requireCompound: true },
                        { subKeys: ['legs_hamstrings', 'legs_glutes'], cat: 'legs_hinge', mode: isFuncDom ? 'functional' : 'bb_compound', strictIso: isPureIsoLegs, requireCompound: true },
                        { subKeys: ['legs_quad'], cat: 'legs_quad', mode: isFuncDom ? 'functional' : 'bb_compound', strictIso: isPureIsoLegs },
                        { subKeys: ['legs_glutes', 'legs_hamstrings'], cat: 'legs_hinge', mode: 'bb_compound', strictIso: isPureIsoLegs },
                        { subKeys: ['legs_hamstrings'], cat: 'legs_hinge', mode: 'bb_isolation', strictIso: isPureIsoLegs },
                        { subKeys: ['legs_quad', 'legs_glutes'], cat: ['legs_quad', 'legs_hinge'], mode: 'bb_isolation', strictIso: isPureIsoLegs },
                        { subKeys: ['legs_calves', 'legs_glutes'], cat: ['legs_quad', 'legs_hinge'], mode: 'bb_isolation', strictIso: isPureIsoLegs },
                        isPureIsoLegs
                            ? { subKeys: ['legs_glutes', 'legs_calves'], cat: ['legs_hinge', 'legs_quad'], mode: 'bb_isolation', strictIso: true }
                            : { subKeys: ['core_front', 'core_obliques'], cat: 'core', mode: isPureBb ? 'any' : 'functional' }
                    ];
                } else if (splitKey === 'iso_core' || splitKey === 'core') {
                    return [
                        { subKeys: ['core_front'], cat: 'core', mode: 'any', strictIso: true },
                        { subKeys: ['core_obliques'], cat: 'core', mode: isPureBb ? 'any' : 'functional', strictIso: true },
                        { subKeys: ['core_front'], cat: 'core', mode: 'any', strictIso: true },
                        { subKeys: ['core_obliques'], cat: 'core', mode: 'functional', strictIso: true },
                        { subKeys: ['core_front'], cat: 'core', mode: 'any', strictIso: true },
                        { subKeys: ['core_obliques'], cat: 'core', mode: 'any', strictIso: true },
                        { subKeys: ['core_front'], cat: 'core', mode: 'any', strictIso: true },
                        { subKeys: ['core_obliques'], cat: 'core', mode: 'any', strictIso: true }
                    ];
                } else if (splitKey === 'upper_push') {
                    // İTİŞ: Tüm Bileşik Göğüs/Omuz Presleri Önce (0..3) → İzolasyonlar (4..6) → Core (7)
                    return [
                        { subKeys: ['chest_mid'], cat: 'push', mode: isFuncDom ? 'functional' : 'bb_compound', requireCompound: true },
                        { subKeys: ['chest_upper'], cat: 'push', mode: 'bb_compound', requireCompound: true },
                        { subKeys: ['shoulders_front'], cat: 'push', mode: (isPureBb ? 'bb_compound' : (isFuncDom || isBalanced ? 'functional' : 'bb_compound')), requireCompound: true },
                        { subKeys: ['chest_lower', 'chest_mid'], cat: 'push', mode: 'bb_compound' },
                        { subKeys: ['shoulders_side'], cat: 'push', mode: 'bb_isolation' },
                        { subKeys: ['triceps_long'], cat: 'push', mode: 'bb_isolation' },
                        { subKeys: ['triceps_lateral'], cat: 'push', mode: 'bb_isolation' },
                        { subKeys: ['core_front', 'core_obliques'], cat: 'core', mode: isPureBb ? 'any' : 'functional' }
                    ];
                } else if (splitKey === 'upper_pull') {
                    // ÇEKİŞ: Tüm Bileşik Sırt/Kanat Çekişleri Önce (0..2) → Arka Omuz & Biceps İzolasyonları (3..5) → Core (6..7)
                    return [
                        { subKeys: ['back_lats'], cat: 'pull', mode: 'bb_compound', requireRealBack: true, requireCompound: true },
                        { subKeys: ['back_mid'], cat: 'pull', mode: isFuncDom ? 'functional' : 'bb_compound', requireRealBack: true, requireCompound: true },
                        { subKeys: ['back_lats', 'back_mid'], cat: 'pull', mode: 'bb_compound', requireRealBack: true },
                        { subKeys: ['shoulders_rear'], cat: 'pull', mode: 'bb_isolation' },
                        { subKeys: ['biceps'], cat: 'pull', mode: 'bb_isolation' },
                        { subKeys: ['biceps'], cat: 'pull', mode: 'bb_isolation' },
                        { subKeys: ['core_obliques', 'core_front'], cat: 'core', mode: isPureBb ? 'any' : 'functional' },
                        { subKeys: ['core_front', 'core_obliques'], cat: 'core', mode: isPureBb ? 'any' : 'functional' }
                    ];
                } else if (splitKey === 'upper') {
                    // ÜST VÜCUT: Tüm Bileşikler Önce (0..4: Göğüs + Kanat + Omuz Pres + Orta Sırt + İkincil Göğüs) → İzolasyonlar (5..7: Arka Omuz + Biceps + Triceps)
                    const shouldersTaxedInUpper = fatiguedSubKeys48h.has('shoulders_front') ||
                        fatiguedSubKeys48h.has('shoulders_side') ||
                        Boolean(activeWeeklyCtx && activeWeeklyCtx.lastSessionMuscleSets && Number(activeWeeklyCtx.lastSessionMuscleSets['Omuz']) >= 6 && (activeWeeklyCtx.lastSessionHoursAgo === null || activeWeeklyCtx.lastSessionHoursAgo <= 60));
                    return [
                        { subKeys: ['chest_upper', 'chest_mid'], cat: 'push', mode: 'bb_compound', requireCompound: true },
                        { subKeys: ['back_lats'], cat: 'pull', mode: 'bb_compound', requireRealBack: true, requireCompound: true },
                        shouldersTaxedInUpper
                            ? { subKeys: ['chest_mid', 'chest_lower'], cat: 'push', mode: 'bb_compound', requireCompound: true }
                            : { subKeys: ['shoulders_front', 'shoulders_side'], cat: 'push', mode: 'bb_compound', requireCompound: true },
                        { subKeys: ['back_mid'], cat: 'pull', mode: (isFuncDom && !avoidSpinalHingeToday) ? 'functional' : 'bb_compound', requireRealBack: true, requireCompound: true },
                        { subKeys: ['chest_mid', 'chest_upper', 'chest_lower'], cat: 'push', mode: 'bb_compound', requireCompound: true },
                        { subKeys: ['shoulders_rear'], cat: 'pull', mode: 'bb_isolation' },
                        { subKeys: ['biceps'], cat: 'pull', mode: 'bb_isolation' },
                        { subKeys: ['triceps_long', 'triceps_lateral'], cat: 'push', mode: 'bb_isolation' }
                    ];
                } else if (splitKey === 'functional') {
                    // FONKSİYONEL FITNESS & KONDİSYON (Kuvvet Bileşikleri & Kompleksler Önce → Taşıma/Core/Kondisyon Sonra)
                    return [
                        { subKeys: ['shoulders_front', 'legs_quad'], cat: ['push', 'legs_quad', 'conditioning'], mode: 'functional', allowComplex: true, requireCompound: true },
                        { subKeys: ['legs_hamstrings', 'legs_glutes'], cat: ['legs_hinge'], mode: 'functional', allowComplex: true, requireCompound: true },
                        { subKeys: ['back_mid', 'back_lats'], cat: 'pull', mode: 'functional', allowComplex: true, requireRealBack: true, requireCompound: true },
                        { subKeys: ['legs_quad'], cat: 'legs_quad', mode: 'functional', allowComplex: true, requireCompound: true },
                        { subKeys: ['chest_mid', 'triceps_lateral'], cat: ['push'], mode: 'functional', allowComplex: true },
                        { subKeys: ['shoulders_rear'], cat: 'pull', mode: 'functional', allowComplex: true },
                        { subKeys: ['core_obliques'], cat: 'core', mode: 'functional', allowComplex: true },
                        { subKeys: ['core_front'], cat: ['core', 'conditioning'], mode: 'functional', allowComplex: true }
                    ];
                } else {
                    // FULL BODY (TÜM VÜCUT): Fonksiyonel baskınsa doğrudan fonksiyonel akış şablonunu kullan
                    if (isFuncDom) {
                        return getAnatomicalSlotsForSplit('functional', doctrineKey);
                    }
                    // Dengeli Push:Pull (<= 1.50) & Doğrudan Kol Set Eşitliği
                    const shouldersTaxedInFull = fatiguedSubKeys48h.has('shoulders_front') ||
                        fatiguedSubKeys48h.has('shoulders_side') ||
                        Boolean(activeWeeklyCtx && activeWeeklyCtx.lastSessionMuscleSets && Number(activeWeeklyCtx.lastSessionMuscleSets['Omuz']) >= 6 && (activeWeeklyCtx.lastSessionHoursAgo === null || activeWeeklyCtx.lastSessionHoursAgo <= 60));
                    const bicepsWeeklyDirect = Number(granularSets7d['Ön Kol/Biceps'] || 0);
                    const tricepsWeeklyDirect = Number(granularSets7d['Arka Kol/Triceps'] || 0);
                    const preferBicepsArmSlot = bicepsWeeklyDirect <= tricepsWeeklyDirect;
                    return [
                        { subKeys: ['legs_quad'], cat: 'legs_quad', mode: isFuncDom ? 'functional' : 'bb_compound', allowComplex: false, requireCompound: true },
                        { subKeys: ['chest_upper', 'chest_mid'], cat: 'push', mode: isFuncDom ? 'functional' : 'bb_compound', allowComplex: false, requireCompound: true },
                        { subKeys: ['back_lats', 'back_mid'], cat: 'pull', mode: (isFuncDom && !avoidSpinalHingeToday) ? 'functional' : 'bb_compound', allowComplex: false, requireRealBack: true, requireCompound: true },
                        { subKeys: ['legs_glutes', 'legs_hamstrings'], cat: 'legs_hinge', mode: avoidSpinalHingeToday ? 'any' : (isPureBb ? 'bb_compound' : (isFuncDom || isBalanced ? 'functional' : 'bb_compound')), allowComplex: false, requireCompound: true },
                        shouldersTaxedInFull
                            ? { subKeys: ['back_mid', 'shoulders_rear'], cat: 'pull', mode: 'any', allowComplex: false }
                            : { subKeys: ['shoulders_rear', 'back_mid'], cat: 'pull', mode: (isPureBb ? 'bb_isolation' : (isFuncDom ? 'functional' : 'any')), allowComplex: false },
                        { subKeys: ['core_front', 'core_obliques'], cat: 'core', mode: isPureBb ? 'any' : 'functional', allowComplex: false },
                        shouldersTaxedInFull
                            ? { subKeys: ['biceps', 'triceps_long'], cat: preferBicepsArmSlot ? 'pull' : 'push', mode: 'bb_isolation', allowComplex: false }
                            : { subKeys: ['shoulders_side', 'shoulders_front'], cat: 'push', mode: (isPureBb ? 'bb_isolation' : 'any'), allowComplex: false },
                        preferBicepsArmSlot
                            ? { subKeys: ['biceps'], cat: 'pull', mode: 'bb_isolation', allowComplex: false }
                            : { subKeys: ['triceps_long', 'triceps_lateral'], cat: 'push', mode: 'bb_isolation', allowComplex: false }
                    ];
                }
            }

            const wishMix = (wishParsed && Array.isArray(wishParsed.exerciseMix) && wishParsed.exerciseMix.length > 0) ? wishParsed.exerciseMix : [];
            const hasExplicitWishMix = wishMix.length > 0;

            const matchesWishBucket = (ex, bucket) => {
                if (!ex || !bucket) return false;
                const pk = (typeof getExercisePrimaryMuscleKeys === 'function') ? getExercisePrimaryMuscleKeys(ex) : [];
                const effCat = (typeof getEffectiveExerciseCategory === 'function') ? getEffectiveExerciseCategory(ex) : ex.category;
                switch (bucket) {
                    case 'functional':
                        return isExerciseFunctionalCategory(ex);
                    case 'isolation':
                        return ex.mechanic === 'isolation' && !isExerciseFunctionalCategory(ex);
                    case 'compound':
                        return ex.mechanic === 'compound' && !isExerciseFunctionalCategory(ex);
                    case 'conditioning':
                        return effCat === 'conditioning' || ex.category === 'conditioning';
                    case 'chest':
                        return pk.some(k => k.startsWith('chest_'));
                    case 'back':
                        return pk.some(k => k.startsWith('back_')) && !(pk.length > 0 && pk.every(k => k === 'traps'));
                    case 'shoulders':
                        return pk.some(k => k.startsWith('shoulders_'));
                    case 'biceps':
                        return pk.includes('biceps');
                    case 'triceps':
                        return pk.some(k => k.startsWith('triceps_'));
                    case 'arms':
                        return pk.some(k => k === 'biceps' || k.startsWith('triceps_'));
                    case 'legs':
                        return pk.some(k => k.startsWith('legs_'));
                    case 'core':
                        return pk.some(k => k.startsWith('core_'));
                    default:
                        return false;
                }
            };

            const isBucketCandidateSafe = (ex, bucket, strictMode = true) => {
                if (!ex || !matchesWishBucket(ex, bucket)) return false;
                if (isExerciseExcludedByUser(ex.id) || !isExerciseEquipmentAvailable(ex)) return false;
                if (ex.id === 'db_floor_press' && typeof selectedEquipments !== 'undefined' && selectedEquipments.includes('bench')) return false;
                if (usedIds.includes(ex.id)) return false;
                if (wishParsed.excludedIds.has(ex.id)) return false;
                const exNameNorm = normSearchText(ex.name || '');
                const exIdNorm = normSearchText(ex.id || '');
                const famNorm = normSearchText(getExerciseMovementFamily(ex) || '');
                if (wishParsed.excludedKeywords.some(kw => {
                    const nkw = normSearchText(kw);
                    return nkw.length >= 2 && (exNameNorm.includes(nkw) || exIdNorm.includes(nkw) || famNorm.includes(nkw));
                })) return false;
                const fam = getExerciseMovementFamily(ex);
                if (fam && usedFamilies.has(fam)) return false;
                const mediaId = getExerciseMediaId(ex);
                if (mediaId && usedMediaIds.has(mediaId)) return false;
                if (hasBiomechAngleAndMuscleConflict(ex, chosenExercises)) return false;
                if (hasAdjacentDaySubMuscleRule && hasAdjacentDayPrimarySubMuscleOverlap(ex)) return false;
                if (strictMode) {
                    const allowComplex = (bucket === 'functional' || bucket === 'conditioning' || hasLowerOrFullOrFuncSplit);
                    if (!isCandidateBiochemicallyCompatible(ex, allowComplex)) return false;
                }
                return true;
            };

            const pickForWishBucket = (bucket) => {
                if (typeof EXERCISES_DB === 'undefined' || !Array.isArray(EXERCISES_DB)) return null;
                let pool = preferWeeklyFreshExercises(EXERCISES_DB.filter(ex => isBucketCandidateSafe(ex, bucket, true)));
                if (pool.length === 0) {
                    pool = preferWeeklyFreshExercises(EXERCISES_DB.filter(ex => isBucketCandidateSafe(ex, bucket, false)));
                }
                if (pool.length === 0) return null;
                const usedMusclesInSess = new Set(chosenExercises.map(ce => String(ce.muscle || '').toLowerCase().split(',')[0].trim()).filter(Boolean));
                pool.sort((a, b) => {
                    const aMusc = String(a.muscle || '').toLowerCase().split(',')[0].trim();
                    const bMusc = String(b.muscle || '').toLowerCase().split(',')[0].trim();
                    const aNovel = usedMusclesInSess.has(aMusc) ? 1 : 0;
                    const bNovel = usedMusclesInSess.has(bMusc) ? 1 : 0;
                    if (aNovel !== bNovel) return aNovel - bNovel;
                    return scoreCandidateBy31SubMuscles(a) - scoreCandidateBy31SubMuscles(b);
                });
                const topSlice = pool.slice(0, Math.min(2, pool.length));
                const picked = pickRandom(topSlice) || pool[0];
                if (!picked) return null;
                const clone = Object.assign({}, picked, {
                    isWishFocus: true,
                    _wishBucket: bucket
                });
                const alreadyInWeekly = weeklyUsedIds.has(clone.id);
                const alreadyInThisWeek = thisWeekUsedIds.has(clone.id);
                recordChosenExercise(clone);
                return { id: clone.id, alreadyInWeekly, alreadyInThisWeek };
            };

            if (hasExplicitWishMix) {
                const baseUnitCount = wishMix.reduce((acc, item) => acc + item.count, 0);
                const maxMixCap = Math.max(maxCandidateCap, baseUnitCount);
                for (let round = 1; round <= 4; round++) {
                    if (round > 1) {
                        if (!isUnlimitedDuration && getLiveEstSec() >= targetDurationSec * 0.85) break;
                        if (chosenExercises.length + baseUnitCount > maxMixCap) break;
                    }
                    const prevEstSec = getLiveEstSec();
                    const snap = {
                        chosenLen: chosenExercises.length,
                        usedIdsLen: usedIds.length,
                        usedCooldownRepeat,
                        usedFamilies: new Set(usedFamilies),
                        usedMediaIds: new Set(usedMediaIds),
                        subKeyCounts: Object.assign({}, subKeyCounts),
                        sessionSubKey31Counts: Object.assign({}, sessionSubKey31Counts),
                        addedMeta: []
                    };
                    let roundComplete = true;
                    for (const item of wishMix) {
                        for (let c = 0; c < item.count; c++) {
                            const res = pickForWishBucket(item.bucket);
                            if (!res) {
                                roundComplete = false;
                                break;
                            }
                            snap.addedMeta.push(res);
                        }
                        if (!roundComplete) break;
                    }
                    if (round === 1) continue;
                    const newEstSec = getLiveEstSec();
                    const closerToTarget = !isUnlimitedDuration && targetDurationSec > 0
                        && (newEstSec <= targetDurationSec * 1.25 || Math.abs(newEstSec - targetDurationSec) < Math.abs(prevEstSec - targetDurationSec));
                    const keepRound = roundComplete && (isUnlimitedDuration || closerToTarget);
                    if (!keepRound) {
                        chosenExercises.length = snap.chosenLen;
                        usedIds.length = snap.usedIdsLen;
                        usedCooldownRepeat = snap.usedCooldownRepeat;
                        usedFamilies.clear();
                        snap.usedFamilies.forEach(x => usedFamilies.add(x));
                        usedMediaIds.clear();
                        snap.usedMediaIds.forEach(x => usedMediaIds.add(x));
                        Object.keys(subKeyCounts).forEach(k => delete subKeyCounts[k]);
                        Object.assign(subKeyCounts, snap.subKeyCounts);
                        Object.keys(sessionSubKey31Counts).forEach(k => delete sessionSubKey31Counts[k]);
                        Object.assign(sessionSubKey31Counts, snap.sessionSubKey31Counts);
                        snap.addedMeta.forEach(m => {
                            if (!m.alreadyInWeekly) weeklyUsedIds.delete(m.id);
                            if (!m.alreadyInThisWeek) thisWeekUsedIds.delete(m.id);
                        });
                        break;
                    }
                }
            } else if (selectedSplits.length > 1) {
                // ÇOKLU BÖLGE SEÇİMİ: Seçilen bölgelerin anatomik slot şablonlarından sırayla (Round-Robin) çek
                const splitBlueprints = selectedSplits.map(sk => getAnatomicalSlotsForSplit(sk, activeDoctrineKey));
                let roundIndex = 0;
                while (shouldAddMoreExercises() && roundIndex < 8) {
                    const beforeLen = chosenExercises.length;
                    for (let sIdx = 0; sIdx < splitBlueprints.length && shouldAddMoreExercises(); sIdx++) {
                        const bp = splitBlueprints[sIdx];
                        const slotSpec = bp[roundIndex % bp.length];
                        addSlotEx(slotSpec);
                    }
                    roundIndex++;
                    if (chosenExercises.length === beforeLen && roundIndex >= 2) break;
                }
            } else {
                const effectiveSplit = selectedSplits[0] || 'full_body';
                let blueprint = getAnatomicalSlotsForSplit(effectiveSplit, activeDoctrineKey).map(s => Object.assign({}, s));

                // Yorgun bölge zorunlu kutu kilidini kır: Yalnızca son 38 saatte ağır bacak yapılmışsa veya kullanıcı açıkça bacak yorgunluğu seçtiyse kutuyu değiştir
                const precheckNow = window.activePrecheckState || { fatigue: 'none' };
                const legsAcute38h = Array.isArray(activeWeeklyCtx.fatiguedMuscles48h) &&
                    activeWeeklyCtx.fatiguedMuscles48h.includes('Bacak') &&
                    (activeWeeklyCtx.lastSessionHoursAgo !== null && activeWeeklyCtx.lastSessionHoursAgo < 38);
                const legsFatiguedToday = hasTimeTravel
                    ? legsAcute38h
                    : (isFirstOrSingleDay && (precheckNow.fatigue === 'legs' || legsAcute38h));
                const upperFatiguedToday = hasTimeTravel
                    ? (Array.isArray(activeWeeklyCtx.fatiguedMuscles48h) && activeWeeklyCtx.fatiguedMuscles48h.includes('Göğüs') && activeWeeklyCtx.fatiguedMuscles48h.includes('Sırt') && !legsFatiguedToday)
                    : (isFirstOrSingleDay && precheckNow.fatigue === 'upper');

                if (legsFatiguedToday && (effectiveSplit === 'full_body' || effectiveSplit === 'functional')) {
                    blueprint = blueprint.map(slot => {
                        const isLegSlot = slot.cat === 'legs_quad' || slot.cat === 'legs_hinge' || (Array.isArray(slot.subKeys) && slot.subKeys.some(sk => sk.startsWith('legs_')));
                        if (isLegSlot) {
                            return { subKeys: ['chest_upper', 'chest_mid', 'back_lats', 'biceps'], cat: ['push', 'pull'], mode: 'any', allowComplex: false };
                        }
                        return slot;
                    });
                } else if (upperFatiguedToday && (effectiveSplit === 'full_body' || effectiveSplit === 'functional')) {
                    blueprint = blueprint.map(slot => {
                        const isUpperSlot = slot.cat === 'push' || slot.cat === 'pull';
                        if (isUpperSlot) {
                            return { subKeys: ['legs_quad', 'legs_hamstrings', 'legs_glutes', 'core_front'], cat: ['legs_quad', 'legs_hinge', 'core'], mode: 'any', allowComplex: false };
                        }
                        return slot;
                    });
                }

                if (!weeklyContext && wishParsed && wishParsed.wantsMissingMuscles && lastCompletedForSingle && Array.isArray(lastCompletedForSingle.unworkedBroadSubKeys) && lastCompletedForSingle.unworkedBroadSubKeys.length > 0) {
                    const workedPrevSet = new Set(lastCompletedForSingle.workedBroadSubKeys);
                    blueprint = blueprint.map(slot => {
                        const sKeys = Array.isArray(slot.subKeys) ? slot.subKeys : [];
                        if (sKeys.length > 0 && sKeys.every(sk => workedPrevSet.has(sk))) {
                            return {
                                subKeys: [...lastCompletedForSingle.unworkedBroadSubKeys],
                                cat: ['push', 'pull', 'legs_quad', 'legs_hinge', 'core'],
                                mode: wishParsed.preferredDoctrine ? 'any' : 'bb_compound',
                                allowComplex: false
                            };
                        }
                        return slot;
                    });
                }

                for (let i = 0; i < blueprint.length && shouldAddMoreExercises(); i++) {
                    addSlotEx(blueprint[i]);
                }
            }

            // KATMAN 2.5: EKSİK SLOT TAMAMLAMA & KATI KURAL ÖNCELİĞİ (Tier 0-3 Korunur)
            let userConfirmedFatiguedSplit = false;
            let fatigueWarning = '';
            const isStrictCandidateValid = (cand, allowAdjacentFatigued = false, allowComplexFallback = false, allowSameFamilyVariation = false, allowPrevSessionRepeat = false) => {
                if (!cand || isExerciseExcludedByUser(cand.id)) return false;
                if (!isExerciseEquipmentAvailable(cand)) return false;
                if (cand.id === 'db_floor_press' && typeof selectedEquipments !== 'undefined' && selectedEquipments.includes('bench')) return false;
                if (usedIds.includes(cand.id)) return false;
                if (!isAllowedBySelectedSplits(cand)) return false;
                if (isFunctionalOnlyActive && !(typeof isFunctionalFitnessExercise === 'function' && isFunctionalFitnessExercise(cand))) return false;
                if (allowPrevSessionRepeat ? userExplicitExcludedIds.has(cand.id) : wishParsed.excludedIds.has(cand.id)) return false;
                if (!allowPrevSessionRepeat && !loadRecovery.isFreshStart && loadRecovery.softenMuscleGroups.size > 0 && typeof getExerciseFatigueLoad === 'function' && getExerciseFatigueLoad(cand) === 'high' && doesExerciseHitSoftenGroup(cand, loadRecovery.softenMuscleGroups)) return false;
                if (!allowPrevSessionRepeat && userLevel === 'beginner' && typeof getExerciseDifficultyLevel === 'function' && getExerciseDifficultyLevel(cand) === 'advanced') return false;
                const cNameNorm = normSearchText(cand.name || '');
                const cIdNorm = normSearchText(cand.id || '');
                const cFamNorm = normSearchText(getExerciseMovementFamily(cand) || '');
                if (wishParsed.excludedKeywords.some(kw => {
                    const nkw = normSearchText(kw);
                    return nkw.length >= 2 && (cNameNorm.includes(nkw) || cIdNorm.includes(nkw) || cFamNorm.includes(nkw));
                })) return false;
                const fam = getExerciseMovementFamily(cand);
                if (!allowSameFamilyVariation && fam && usedFamilies.has(fam)) return false;
                if (!allowSameFamilyVariation) {
                    if (fam === 'squat_or_clean_press_complex' && (usedFamilies.has('vertical_shoulder_press') || usedFamilies.has('bilateral_squat'))) return false;
                    if ((fam === 'vertical_shoulder_press' || fam === 'bilateral_squat') && usedFamilies.has('squat_or_clean_press_complex')) return false;
                    if (fam === 'swing_goblet_complex' && (usedFamilies.has('bilateral_squat') || usedFamilies.has('ballistic_hip_hinge') || usedFamilies.has('hip_hinge_rdl_deadlift'))) return false;
                    if ((fam === 'bilateral_squat' || fam === 'ballistic_hip_hinge' || fam === 'hip_hinge_rdl_deadlift') && usedFamilies.has('swing_goblet_complex')) return false;
                    if (fam === 'rdl_high_pull_complex' && (usedFamilies.has('hip_hinge_rdl_deadlift') || usedFamilies.has('row_high_pull_cuban'))) return false;
                    if ((fam === 'hip_hinge_rdl_deadlift' || fam === 'row_high_pull_cuban') && usedFamilies.has('rdl_high_pull_complex')) return false;
                    if ((fam === 'lunge_curl_press_complex' || fam === 'lunge_knee_drive_complex' || fam === 'lunge_chop_rotational') && usedFamilies.has('unilateral_lunge_split')) return false;
                    if (fam === 'unilateral_lunge_split' && (usedFamilies.has('lunge_curl_press_complex') || usedFamilies.has('lunge_knee_drive_complex') || usedFamilies.has('lunge_chop_rotational'))) return false;
                }
                const mediaId = getExerciseMediaId(cand);
                if (mediaId && usedMediaIds.has(mediaId)) return false;
                if (!allowSameFamilyVariation && hasBiomechAngleAndMuscleConflict(cand, chosenExercises)) return false;
                const anat = getExerciseAnatomy(cand);
                if (!isComplexFlow && !isFunctionalOnlyActive && !allowComplexFallback && (cand.isComplex || (anat && (anat.isComplex || anat.isLowerUpperComplex || anat.isFullBodyMetcon)))) return false;
                const isOnlyUpperSplit = !hasLowerOrFullOrFuncSplit && !allowComplexFallback;
                const isOnlyLowerSplit = !isComplexFlow && !allowComplexFallback && selectedSplits.every(s => s === 'lower' || s === 'iso_legs');
                const effCat = getEffectiveExerciseCategory(cand);
                if (isOnlyUpperSplit && (effCat === 'legs_quad' || effCat === 'legs_hinge' || effCat === 'legs_calves') && cand.id !== 'bw_hyperextension') return false;
                if (isOnlyLowerSplit && (effCat === 'push' || effCat === 'pull')) return false;
                if (!allowAdjacentFatigued && hasAdjacentDaySubMuscleRule && hasAdjacentDayPrimarySubMuscleOverlap(cand)) return false;

                // Tier 1-3 Koruyucuları: Küçük kas kotası, tükeniş son-slot, traps-sırt yasağı ve itiş/çekiş dengesi
                const candPKeys = (typeof getExercisePrimaryMuscleKeys === 'function') ? getExercisePrimaryMuscleKeys(cand) : [];
                const isArmsOrShouldersOnly = selectedSplits.some(s => s === 'iso_arms' || s === 'iso_shoulders');
                if (!isArmsOrShouldersOnly) {
                    const chosenTriCount = chosenExercises.filter(c => (getExercisePrimaryMuscleKeys(c) || []).some(k => k.includes('triceps')) || c.id === 'bw_diamond_pushup').length;
                    const chosenBicCount = chosenExercises.filter(c => (getExercisePrimaryMuscleKeys(c) || []).some(k => k.includes('biceps'))).length;
                    const chosenCalfCount = chosenExercises.filter(c => (getExercisePrimaryMuscleKeys(c) || []).some(k => k.includes('calves'))).length;
                    if ((candPKeys.some(k => k.includes('triceps')) || cand.id === 'bw_diamond_pushup') && chosenTriCount >= 2) return false;
                    if (candPKeys.some(k => k.includes('biceps')) && chosenBicCount >= 2) return false;
                    if (candPKeys.some(k => k.includes('calves')) && chosenCalfCount >= 1) return false;
                }
                if (isBurnoutOrFinisherExercise(cand) && chosenExercises.length < Math.max(3, minTargetCount - 1)) return false;
                if ((selectedSplits.includes('upper') || selectedSplits.includes('upper_pull') || selectedSplits.includes('iso_back')) && !selectedSplits.includes('iso_shoulders')) {
                    if (cand.id === 'db_dumbbell_shrug_burnout' || cand.id === 'db_farmers_walk' || (candPKeys.length > 0 && candPKeys.every(k => k === 'traps'))) {
                        if (selectedSplits.includes('upper')) return false;
                    }
                }
                if (selectedSplits.length === 1 && (selectedSplits[0] === 'upper' || selectedSplits[0] === 'full_body') && isCandidatePushEx(cand)) {
                    const { pushC, pullC } = getSessionPushPullCounts();
                    const isUpperMode = selectedSplits[0] === 'upper';
                    const maxPushCap = isUpperMode ? (maxCandidateCap >= 8 ? 4 : (maxCandidateCap >= 6 ? 3 : 2)) : (maxCandidateCap >= 8 ? 3 : 2);
                    const ratioLimit = isUpperMode ? 1.34 : 1.50;
                    if (pushC >= maxPushCap) return false;
                    if (pullC === 0 && pushC >= 2) return false;
                    if (pullC > 0 && (pushC + 1) > Math.floor(pullC * ratioLimit + 0.001) && pushC >= 1) return false;
                }
                if (selectedSplits.includes('upper') && effCat === 'core') return false;
                return true;
            };

            const runTopUpAndFatigueRelaxation = () => {
                if (!shouldAddMoreExercises() || typeof EXERCISES_DB === 'undefined' || !Array.isArray(EXERCISES_DB)) return true;

                // Aşama 1: Dün çalışmamış (0 çakışmalı) uygun hareketlerle süre dolana kadar tamamla
                const canUseComplexFallback = hasLowerOrFullOrFuncSplit || style === 'paced_conditioning';
                const isPureIsoSelectionNow = selectedSplits.length > 0 && selectedSplits.every(s => String(s).startsWith('iso_'));
                while (shouldAddMoreExercises()) {
                    let strictPool = preferWeeklyFreshExercises(EXERCISES_DB.filter(c => isStrictCandidateValid(c, false, false, false)));
                    if (strictPool.length === 0 && canUseComplexFallback) {
                        strictPool = preferWeeklyFreshExercises(EXERCISES_DB.filter(c => isStrictCandidateValid(c, false, true, false)));
                    }
                    if (strictPool.length === 0 && isPureIsoSelectionNow && chosenExercises.length < minTargetCount) {
                        strictPool = preferWeeklyFreshExercises(EXERCISES_DB.filter(c => isStrictCandidateValid(c, false, false, true)));
                    }
                    if (strictPool.length === 0) break;
                    if (!isUnlimitedDuration && chosenExercises.length >= 2 && strictPool.length > 1) {
                        const underCeiling = strictPool.filter(c => getLiveEstSec([...chosenExercises, c]) <= targetDurationSec * 1.18);
                        if (underCeiling.length > 0) strictPool = underCeiling;
                    }
                    strictPool.sort((a, b) => scoreCandidateBy31SubMuscles(a) - scoreCandidateBy31SubMuscles(b));
                    recordChosenExercise(strictPool[0]);
                }

                // Aşama 2 (Seçenek-A): YALNIZCA tekil etkileşimli izole split'lerde (iso_*) açık kullanıcı onayı varsa esnet; asla return null yapma!
                const isPureInteractiveIso = !weeklyContext && !isConsecutiveDay && selectedSplits.length > 0 && selectedSplits.every(s => String(s).startsWith('iso_'));
                if (shouldAddMoreExercises() && hasAdjacentDaySubMuscleRule && isPureInteractiveIso) {
                    let relaxedCheckPool = EXERCISES_DB.filter(c => isStrictCandidateValid(c, true, false, false, false) || (canUseComplexFallback && isStrictCandidateValid(c, true, true, false, false)));
                    if (relaxedCheckPool.length === 0) {
                        relaxedCheckPool = EXERCISES_DB.filter(c => isStrictCandidateValid(c, true, false, true, true));
                    }
                    if (relaxedCheckPool.length > 0) {
                        if (!userConfirmedFatiguedSplit) {
                            let confirmedFatigue = false;
                            if (typeof window !== 'undefined' && typeof window._interactiveFatigueOverrideConfirmed === 'boolean') {
                                confirmedFatigue = window._interactiveFatigueOverrideConfirmed;
                            } else if (typeof confirm === 'function') {
                                confirmedFatigue = confirm("Seçtiğiniz bölge dün yapılan antrenmanda çalıştı. Yorgun kasları bugün tekrar çalıştırmak istiyor musunuz?");
                            }
                            if (confirmedFatigue) {
                                userConfirmedFatiguedSplit = true;
                                fatigueWarning = 'Seçilen bölge dün çalıştığı için onayınızla en az yorulan alt başlardan tamamlandı.';
                            } else {
                                fatigueWarning = 'Dinlenme kilidi: yorgun kaslar korundu';
                            }
                        }
                        if (userConfirmedFatiguedSplit) {
                            while (shouldAddMoreExercises()) {
                                let relPool = preferWeeklyFreshExercises(EXERCISES_DB.filter(c => isStrictCandidateValid(c, true, false, false, false)));
                                if (relPool.length === 0 && canUseComplexFallback) {
                                    relPool = preferWeeklyFreshExercises(EXERCISES_DB.filter(c => isStrictCandidateValid(c, true, true, false, false)));
                                }
                                if (relPool.length === 0) {
                                    relPool = preferWeeklyFreshExercises(EXERCISES_DB.filter(c => isStrictCandidateValid(c, true, false, true, true)));
                                }
                                if (relPool.length === 0) break;
                                relPool.sort((a, b) => scoreCandidateBy31SubMuscles(a) - scoreCandidateBy31SubMuscles(b));
                                recordChosenExercise(relPool[0]);
                            }
                        }
                    }
                }
                return true;
            };

            if (!hasExplicitWishMix) {
                runTopUpAndFatigueRelaxation();
                if (isNarrowEquipFullBody && shouldAddMoreExercises()) {
                    while (shouldAddMoreExercises()) {
                        const narrowPool = preferWeeklyFreshExercises(EXERCISES_DB.filter(c => isStrictCandidateValid(c, false, false, false, true)));
                        if (narrowPool.length === 0) break;
                        narrowPool.sort((a, b) => scoreCandidateBy31SubMuscles(a) - scoreCandidateBy31SubMuscles(b));
                        recordChosenExercise(narrowPool[0]);
                    }
                }
            }

            // Özel İstek + Geçmiş Haftalık/Aylık Eksik Bölge Telafisi & Eklem Hassasiyeti Uyarlaması
            const wishLower = (customWish || '').toLocaleLowerCase('tr-TR');
            const hasWorkoutHistory = (typeof getWorkoutLogs === 'function') && getWorkoutLogs().length > 0;
            const autoDeficitKeys = (hasWorkoutHistory && activeWeeklyCtx && Array.isArray(activeWeeklyCtx.deficitFocusKeys))
                ? activeWeeklyCtx.deficitFocusKeys.slice(0, 6)
                : [];
            if ((customWish && customWish.trim()) || autoDeficitKeys.length > 0) {
                const hasPainWord = /ağrı|ağrıy|ağrıt|hassas|sakat|zorla|incin|problem|fıtık/.test(wishLower);

                // 1. Eklem hassasiyeti varsa zorlayıcı hareketleri güvenli ve ikiz olmayan alternatiflerle filtrele
                if (hasPainWord) {
                    for (let idx = chosenExercises.length - 1; idx >= 0; idx--) {
                        const ex = chosenExercises[idx];
                        const nameCue = `${ex.name || ''} ${ex.muscle || ''} ${ex.cue || ''}`.toLocaleLowerCase('tr-TR');
                        const kneeStress = /diz/.test(wishLower) && /jump|sıçra|pistol|snatch|thruster|derin squat|burpee|high knees|skater|lunge/.test(nameCue);
                        const backStress = /bel|fıtık|omurga/.test(wishLower) && /deadlift|rdl|swing|snatch|clean|good morning|bent over|pendlay/.test(nameCue);
                        const shoulderStress = /(omuz|omz)/.test(wishLower) && /overhead|arnold|snatch|strict press|push press|thruster|handstand|dips/.test(nameCue);
                        if (kneeStress || backStress || shoulderStress) {
                            const safeReplacement = filterToUnworkedAdjacentSubMuscles(
                                EXERCISES_DB.filter(c =>
                                    isCandidateBiochemicallyCompatible(c, hasLowerOrFullOrFuncSplit) &&
                                    getEffectiveExerciseCategory(c) === getEffectiveExerciseCategory(ex) &&
                                    !/jump|snatch|thruster|burpee|deadlift/.test((c.name || '').toLocaleLowerCase('tr-TR'))
                                ),
                                false
                            )[0];
                            if (safeReplacement) {
                                const repClone = Object.assign({}, safeReplacement);
                                usedIds.push(repClone.id);
                                usedFamilies.add(getExerciseMovementFamily(repClone));
                                const mId = getExerciseMediaId(repClone);
                                if (mId) usedMediaIds.add(mId);
                                chosenExercises[idx] = repClone;
                            }
                        }
                    }
                }

                // 2. Zayıf bölge / özel kas odaklarını ve geçmiş haftalarda eksik kalan 10 ana kası seans bölgesiyle uyumlu şekilde önceliklendir
                if (!hasExplicitWishMix) {
                const currentSplitPrimary = selectedSplits[0] || 'full_body';
                const isPureIsoSelection = selectedSplits.length > 0 && selectedSplits.every(s => String(s).startsWith('iso_'));
                const isUpperCompatibleSplit = selectedSplits.some(sp => ['full_body', 'upper', 'upper_push', 'upper_pull', 'functional', 'iso_back', 'iso_chest', 'iso_shoulders', 'iso_arms'].includes(sp));
                const isLowerCompatibleSplit = selectedSplits.some(sp => ['full_body', 'lower', 'functional', 'iso_legs'].includes(sp));
                const shouldersTaxedForFocus = fatiguedSubKeys48h.has('shoulders_front') ||
                    fatiguedSubKeys48h.has('shoulders_side') ||
                    Boolean(activeWeeklyCtx && activeWeeklyCtx.lastSessionMuscleSets && Number(activeWeeklyCtx.lastSessionMuscleSets['Omuz']) >= 6 && (activeWeeklyCtx.lastSessionHoursAgo === null || activeWeeklyCtx.lastSessionHoursAgo <= 60));

                const focusMatchers = [
                    { key: 'back', label: 'Sırt', isGranular: false, allow: isPureIsoSelection ? selectedSplits.includes('iso_back') : (isUpperCompatibleSplit && !selectedSplits.every(s => s === 'upper_push' || s === 'iso_chest' || s === 'iso_shoulders' || s === 'iso_arms')), targetMin: selectedSplits.includes('upper') ? 2 : 1, regex: /(?:^|\s)(?:sırt|kanat|kürek|çekiş|lat|latissimus)(?:$|\s|[.,])/i, testEx: e => { const pk = getExercisePrimaryMuscleKeys(e); if (avoidSpinalHingeToday && typeof isSpinalAxialLoadedExercise === 'function' && isSpinalAxialLoadedExercise(e)) return false; return (pk.includes('back_lats') || pk.includes('back_mid')) && !pk.includes('traps') && e.id !== 'db_dumbbell_shrug_burnout' && e.id !== 'db_farmers_walk' && !e.isComplex; } },
                    { key: 'quads', label: 'Ön Bacak', isGranular: false, allow: isPureIsoSelection ? selectedSplits.includes('iso_legs') : isLowerCompatibleSplit, targetMin: 1, regex: /ön bacak|quad/i, testEx: e => getExercisePrimaryMuscleKeys(e).includes('legs_quad') },
                    { key: 'hamstrings', label: 'Arka Bacak', isGranular: false, allow: isPureIsoSelection ? selectedSplits.includes('iso_legs') : isLowerCompatibleSplit, targetMin: 1, regex: /arka bacak|hamstring/i, testEx: e => getExercisePrimaryMuscleKeys(e).includes('legs_hamstrings') },
                    { key: 'glutes', label: 'Kalça', isGranular: false, allow: isPureIsoSelection ? selectedSplits.includes('iso_legs') : isLowerCompatibleSplit, targetMin: 1, regex: /kalça|glute/i, testEx: e => getExercisePrimaryMuscleKeys(e).includes('legs_glutes') },
                    { key: 'biceps', label: 'Biceps', isGranular: false, allow: isPureIsoSelection ? selectedSplits.includes('iso_arms') : (isUpperCompatibleSplit && !selectedSplits.every(s => s === 'upper_push' || s === 'iso_chest' || s === 'iso_shoulders')), targetMin: 1, regex: /biceps|pazu|ön kol/i, testEx: e => getExercisePrimaryMuscleKeys(e).includes('biceps') },
                    { key: 'triceps', label: 'Triceps', isGranular: false, allow: isPureIsoSelection ? selectedSplits.includes('iso_arms') : (isUpperCompatibleSplit && !selectedSplits.every(s => s === 'upper_pull' || s === 'iso_back')), targetMin: 1, regex: /triceps|arka kol/i, testEx: e => { const pk = getExercisePrimaryMuscleKeys(e); return pk.includes('triceps_long') || pk.includes('triceps_lateral'); } },
                    { key: 'arms', label: 'Kol', isGranular: true, allow: isPureIsoSelection ? selectedSplits.includes('iso_arms') : isUpperCompatibleSplit, targetMin: currentSplitPrimary === 'upper' ? 2 : 1, regex: /(?:^|\s)(?:kol|biceps|triceps|pazu|arka kol)(?:$|\s|[.,])/i, testEx: e => { const pk = getExercisePrimaryMuscleKeys(e); return (pk.includes('biceps') || pk.includes('triceps_long') || pk.includes('triceps_lateral')) && e.mechanic === 'isolation'; } },
                    { key: 'rear_delt', label: 'Arka Omuz', isGranular: true, allow: isPureIsoSelection ? selectedSplits.includes('iso_shoulders') : (isUpperCompatibleSplit && !selectedSplits.every(s => s === 'upper_push' || s === 'iso_chest')), targetMin: 1, regex: /arka omuz|rear delt|face pull/i, testEx: e => getExercisePrimaryMuscleKeys(e).includes('shoulders_rear') },
                    { key: 'upper_chest', label: 'Üst Göğüs', isGranular: true, allow: isPureIsoSelection ? selectedSplits.includes('iso_chest') : (isUpperCompatibleSplit && !selectedSplits.every(s => s === 'upper_pull' || s === 'iso_back')), targetMin: 1, regex: /üst göğüs|incline/i, testEx: e => getExercisePrimaryMuscleKeys(e).includes('chest_upper') },
                    { key: 'calves', label: 'Baldır', isGranular: true, allow: isPureIsoSelection ? selectedSplits.includes('iso_legs') : isLowerCompatibleSplit, targetMin: 1, regex: /kalf|baldır|calf/i, testEx: e => { const pk = getExercisePrimaryMuscleKeys(e); return pk.includes('legs_calves') && e.id !== 'bw_jump_rope' && e.category !== 'cardio'; } },
                    { key: 'shoulders', label: 'Omuz', isGranular: false, allow: (isPureIsoSelection ? selectedSplits.includes('iso_shoulders') : (isUpperCompatibleSplit && !selectedSplits.every(s => s === 'upper_pull' || s === 'iso_back'))) && (!shouldersTaxedForFocus || Boolean(wishLower)), targetMin: 1, regex: /(?:^|\s)(?:omuz|deltoid|trapez)(?:$|\s|[.,])/i, testEx: e => { const pk = getExercisePrimaryMuscleKeys(e); return pk.includes('shoulders_front') || pk.includes('shoulders_side') || pk.includes('shoulders_rear'); } },
                    { key: 'chest', label: 'Göğüs', isGranular: false, allow: isPureIsoSelection ? selectedSplits.includes('iso_chest') : (isUpperCompatibleSplit && !selectedSplits.every(s => s === 'upper_pull' || s === 'iso_back')), targetMin: 1, regex: /(?:^|\s)(?:göğüs|chest|pectoral)(?:$|\s|[.,])/i, testEx: e => { const pk = getExercisePrimaryMuscleKeys(e); return pk.includes('chest_mid') || pk.includes('chest_upper') || pk.includes('chest_lower'); } },
                    { key: 'legs', label: 'Bacak', isGranular: false, allow: isPureIsoSelection ? selectedSplits.includes('iso_legs') : isLowerCompatibleSplit, targetMin: currentSplitPrimary === 'lower' ? 3 : 2, regex: /(?:^|\s)(?:bacak|kalça|glute|hamstring|quad)(?:$|\s|[.,])/i, testEx: e => { const pk = getExercisePrimaryMuscleKeys(e); return pk.includes('legs_quad') || pk.includes('legs_hamstrings') || pk.includes('legs_glutes'); } },
                    { key: 'core', label: 'Core', isGranular: false, allow: isPureIsoSelection ? selectedSplits.includes('iso_core') : !selectedSplits.every(s => String(s).startsWith('iso_') && s !== 'iso_core'), targetMin: 1, regex: /(?:^|\s)(?:karın|core|abs)(?:$|\s|[.,])/i, testEx: e => { const pk = getExercisePrimaryMuscleKeys(e); return pk.includes('core_front') || pk.includes('core_obliques'); } }
                ];

                const activeFocusMatchers = focusMatchers.filter(fm => {
                    if (!fm.allow) return false;
                    if (wishParsed.excludedKeywords.some(kw => kw.length >= 3 && (fm.key.includes(kw) || kw.includes(fm.key)))) return false;
                    const isAiFocus = Array.isArray(wishParsed.focusMuscles) && wishParsed.focusMuscles.some(m => fm.key.includes(m) || m.includes(fm.key));
                    const isRegexFocus = Boolean(wishLower) && fm.regex.test(wishLower);
                    const isAutoDeficit = !wishLower && autoDeficitKeys.includes(fm.key);
                    if (isAiFocus || isRegexFocus) {
                        fm.targetMin = Math.max(fm.targetMin, 2);
                    } else if (isAutoDeficit && !fm.isGranular) {
                        const isTopDeficit = autoDeficitKeys[0] === fm.key;
                        if (currentSplitPrimary !== 'full_body' && (saturatedFocusKeys.length > 0 || duration >= 60)) {
                            fm.targetMin = isTopDeficit ? Math.max(fm.targetMin, 2) : Math.max(fm.targetMin, 1);
                        }
                    }
                    return isAiFocus || isRegexFocus || isAutoDeficit;
                });
                const isAnyFocusMatch = (ex) => activeFocusMatchers.some(fm => fm.testEx(ex));

                const mapExToFocusDomain = (ex) => {
                    const pk = getExercisePrimaryMuscleKeys(ex);
                    if (pk.includes('legs_quad')) return 'quads';
                    if (pk.includes('legs_hamstrings')) return 'hamstrings';
                    if (pk.includes('legs_glutes')) return 'glutes';
                    if (pk.some(k => k.startsWith('chest_'))) return 'chest';
                    if (pk.some(k => k.startsWith('back_'))) return 'back';
                    if (pk.some(k => k.startsWith('shoulders_'))) return 'shoulders';
                    if (pk.includes('biceps')) return 'biceps';
                    if (pk.some(k => k.startsWith('triceps_'))) return 'triceps';
                    if (pk.some(k => k.startsWith('core_'))) return 'core';
                    if (pk.includes('legs_calves')) return 'calves';
                    return 'other';
                };

                activeFocusMatchers.forEach(fm => {
                    let existingMatches = chosenExercises.filter(fm.testEx);
                    if (!wishLower && autoDeficitKeys.includes(fm.key)) {
                        existingMatches.forEach(em => {
                            if (!em.synergyBadge) em.synergyBadge = 'Eksik Telafisi';
                        });
                    }
                    while (existingMatches.length < fm.targetMin) {
                        const rawCandidates = filterToUnworkedAdjacentSubMuscles(
                            preferWeeklyFreshExercises(EXERCISES_DB.filter(e =>
                                isCandidateBiochemicallyCompatible(e, hasLowerOrFullOrFuncSplit) &&
                                fm.testEx(e)
                            )),
                            Boolean(hasAdjacentDaySubMuscleRule)
                        );
                        let bestCandidates = rawCandidates;
                        if (rawCandidates.length > 1) {
                            let minCScore = Infinity;
                            const cScored = rawCandidates.map(e => {
                                const sc = scoreCandidateBy31SubMuscles(e);
                                if (sc < minCScore) minCScore = sc;
                                return { e, sc };
                            });
                            const topTier = cScored.filter(x => x.sc <= minCScore + 2.5).map(x => x.e);
                            if (topTier.length > 0) bestCandidates = topTier;
                        }
                        const picked = pickRandom(bestCandidates);
                        if (!picked) break;

                        const pickedClone = Object.assign({}, picked, {
                            isWishFocus: Boolean(wishLower),
                            synergyBadge: !wishLower ? 'Eksik Telafisi' : undefined
                        });
                        usedIds.push(pickedClone.id);
                        weeklyUsedIds.add(pickedClone.id);
                        thisWeekUsedIds.add(pickedClone.id);
                        const fam = getExerciseMovementFamily(pickedClone);
                        if (fam) usedFamilies.add(fam);
                        const mId = getExerciseMediaId(pickedClone);
                        if (mId) usedMediaIds.add(mId);

                        const domainCounts = {};
                        chosenExercises.forEach(ce => {
                            const dom = mapExToFocusDomain(ce);
                            domainCounts[dom] = (domainCounts[dom] || 0) + 1;
                        });

                        let replaceIdx = -1;
                        // 1. Öncelik (7 Günlük Doygunluk Freni): Geçen hafta aşırı çalışmış (saturatedFocusKeys) kasın ikincil slotunu eksik kasa devret!
                        for (let r = chosenExercises.length - 1; r >= 0; r--) {
                            const dom = mapExToFocusDomain(chosenExercises[r]);
                            const satDomKey = (dom === 'quads' || dom === 'hamstrings' || dom === 'glutes') ? 'legs' : ((dom === 'biceps' || dom === 'triceps') ? 'arms' : dom);
                            if (!isAnyFocusMatch(chosenExercises[r]) && (saturatedFocusKeys.includes(satDomKey) || saturatedFocusKeys.includes(dom)) && (domainCounts[dom] >= 2 || currentSplitPrimary !== 'full_body')) {
                                replaceIdx = r;
                                break;
                            }
                        }
                        // 2. Öncelik: Aynı seansta 2+ kez yer alan odak dışı kas grubunun son slotunu devret (tekil ana Göğüs/Sırt/Bacak omurgasını bozma!)
                        if (replaceIdx === -1) {
                            for (let r = chosenExercises.length - 1; r >= 0; r--) {
                                const dom = mapExToFocusDomain(chosenExercises[r]);
                                if (!isAnyFocusMatch(chosenExercises[r]) && (domainCounts[dom] >= 2 || dom === 'core')) {
                                    replaceIdx = r;
                                    break;
                                }
                            }
                        }
                        // 3. Yedek: Odak dışı son uygun slot (Full Body ve Üst Vücut'ta tekil ana kas sütunlarını koru!)
                        if (replaceIdx === -1) {
                            for (let r = chosenExercises.length - 1; r >= 0; r--) {
                                const dom = mapExToFocusDomain(chosenExercises[r]);
                                if (['full_body', 'upper'].includes(currentSplitPrimary) && ['quads', 'hamstrings', 'glutes', 'chest', 'back'].includes(dom) && (domainCounts[dom] || 0) <= 1) {
                                    continue;
                                }
                                if (!isAnyFocusMatch(chosenExercises[r])) {
                                    replaceIdx = r;
                                    break;
                                }
                            }
                        }
                        if (replaceIdx > -1 && chosenExercises.length >= targetCount) {
                            chosenExercises[replaceIdx] = pickedClone;
                        } else if (chosenExercises.length < targetCount) {
                            chosenExercises.push(pickedClone);
                        } else {
                            break;
                        }
                        existingMatches = chosenExercises.filter(fm.testEx);
                    }
                });

                if (activeFocusMatchers.length > 0) {
                    chosenExercises.forEach(ex => {
                        if (isAnyFocusMatch(ex)) {
                            if (wishLower) {
                                ex.isWishFocus = true;
                            } else if (!ex.synergyBadge) {
                                ex.synergyBadge = 'Eksik Telafisi';
                            }
                        }
                    });
                }

                if (wishLower) {
                    const computeExSynergyLabel = (ex) => {
                        if (!ex || ex.isWishFocus) return '';
                        const anat = getExerciseAnatomy(ex);
                        const secText = `${anat.secondary || ''} ${(ex.secondaryMuscles || []).join(' ')} ${ex.cue || ''} ${ex.name || ''}`.toLocaleLowerCase('tr-TR');
                        const idStr = String(ex.id || '');
                        const matchedSec = [];
                        if (/sırt|kanat|row|çekiş|lat|trapez/.test(wishLower)) {
                            if (/sırt|kanat|trapez|rhomboid|arka omuz|alt bel|torasik/.test(secText) ||
                                /front_squat|goblet_squat|zercher_squat|deadlift|rdl|swing|clean|snatch|farmers_walk|suitcase_carry|renegade|pull_through/.test(idStr)) {
                                matchedSec.push('Sırt');
                            }
                        }
                        if (/kol|biceps|triceps|pazu|arka kol|ön kol/.test(wishLower)) {
                            if (/triceps|biceps|ön kol|kavrama|kol/.test(secText) ||
                                /pushup|bench|incline_press|floor_press|dips|overhead_press|arnold_press|push_press|thruster|clean|row|pullup|chinup|pulldown|farmers_walk|suitcase_carry|deadlift|rdl|swing|goblet_squat|front_squat|hanging/.test(idStr)) {
                                matchedSec.push('Kol');
                            }
                        }
                        if (/omuz|deltoid/.test(wishLower) && /omuz|deltoid|trapez/.test(secText)) matchedSec.push('Omuz');
                        if (/göğüs|chest|şınav|bench/.test(wishLower) && /göğüs|pectoral/.test(secText)) matchedSec.push('Göğüs');
                        if (/karın|core|abs|plank/.test(wishLower) && /core|karın|oblik/.test(secText)) matchedSec.push('Core');
                        return matchedSec.length > 0 ? `+${matchedSec.join('/')}` : '';
                    };

                    chosenExercises.forEach(ex => {
                        const synLbl = computeExSynergyLabel(ex);
                        if (synLbl) ex.synergyBadge = synLbl;
                    });
                }
                }
            }

            if (!hasExplicitWishMix && shouldAddMoreExercises()) {
                runTopUpAndFatigueRelaxation();
            }

            // SÜRE KALİBRASYONU: Dar bölge/kısıtlı ekipmanda süre altı kaldıysa açı varyasyonu veya set artışı uygula; aşırı süre taşmasını buda
            let durationCalibrationNote = '';
            if (chosenExercises.length > 0) {
                const allowRelaxedFamilyPool = !hasExplicitWishMix && chosenExercises.length < maxCandidateCap && (isUnlimitedDuration || getLiveEstSec() < targetDurationSec * 0.85);
                if (allowRelaxedFamilyPool && typeof EXERCISES_DB !== 'undefined' && Array.isArray(EXERCISES_DB)) {
                    const allowAdj = userConfirmedFatiguedSplit;
                    while (chosenExercises.length < maxCandidateCap && (isUnlimitedDuration || getLiveEstSec() < targetDurationSec * 0.88)) {
                        let varPool = preferWeeklyFreshExercises(EXERCISES_DB.filter(c => isStrictCandidateValid(c, allowAdj, hasLowerOrFullOrFuncSplit, true)));
                        if (varPool.length === 0) break;
                        varPool.sort((a, b) => scoreCandidateBy31SubMuscles(a) - scoreCandidateBy31SubMuscles(b));
                        recordChosenExercise(varPool[0]);
                    }
                }

                if (!isUnlimitedDuration && targetDurationSec > 0) {
                    const maxSetsPerEx = requestedDurationMin >= 45 ? 5 : 4;
                    let curEstSec = getLiveEstSec();
                    if (curEstSec < targetDurationSec * 0.86) {
                        let scaledAny = false;
                        for (let pass = 0; pass < 2 && curEstSec < targetDurationSec * 0.88; pass++) {
                            for (let idx = 0; idx < chosenExercises.length && curEstSec < targetDurationSec * 0.88; idx++) {
                                const ex = chosenExercises[idx];
                                const curSets = Number(ex.targetSets || (scheme && scheme.sets) || 3);
                                const exMode = typeof getExerciseMetricMode === 'function' ? getExerciseMetricMode(ex) : 'reps';
                                if (exMode !== 'cardio_min' && curSets < maxSetsPerEx) {
                                    ex.targetSets = curSets + 1;
                                    scaledAny = true;
                                    curEstSec = getLiveEstSec();
                                }
                            }
                        }
                        if (scaledAny) {
                            durationCalibrationNote = 'Süre hedefine ulaşmak için ana hareketlerin set sayısı artırıldı.';
                        }
                    } else if (curEstSec > targetDurationSec * 1.22) {
                        // Aşırı taşmayı önle: Önce varsa 4. setleri 3'e çek, hala yüksekse ve minTargetCount üstündeyse sondan aksesuar çıkar
                        for (let idx = chosenExercises.length - 1; idx >= 0 && curEstSec > targetDurationSec * 1.18; idx--) {
                            const ex = chosenExercises[idx];
                            const curSets = Number(ex.targetSets || (scheme && scheme.sets) || 3);
                            const minSets = requestedDurationMin <= 20 ? 2 : 3;
                            if (curSets > minSets) {
                                ex.targetSets = curSets - 1;
                                curEstSec = getLiveEstSec();
                            }
                        }
                        while (!hasExplicitWishMix && chosenExercises.length > minTargetCount && curEstSec > targetDurationSec * 1.22) {
                            const lastEx = chosenExercises[chosenExercises.length - 1];
                            if (lastEx && lastEx.isWishFocus) break;
                            chosenExercises.pop();
                            curEstSec = getLiveEstSec();
                        }
                    }
                }
            }

            // SON BİYOMEKANİK AÇI & %70 KAS ÖRTÜŞME DENETİMİ:
            for (let i = 1; i < chosenExercises.length; i++) {
                const curEx = chosenExercises[i];
                const priorList = chosenExercises.slice(0, i);
                if (hasBiomechAngleAndMuscleConflict(curEx, priorList)) {
                    const otherList = chosenExercises.filter((_, idx) => idx !== i);
                    const curCat = getEffectiveExerciseCategory(curEx);
                    const altPool = filterToUnworkedAdjacentSubMuscles(
                        preferWeeklyFreshExercises(EXERCISES_DB.filter(cand =>
                            !isExerciseExcludedByUser(cand.id) &&
                            isExerciseEquipmentAvailable(cand) &&
                            isAllowedBySelectedSplits(cand) &&
                            (isComplexFlow || hasLowerOrFullOrFuncSplit || !cand.isComplex) &&
                            !usedIds.includes(cand.id) &&
                            !wishParsed.excludedIds.has(cand.id) &&
                            (!curEx._wishBucket || matchesWishBucket(cand, curEx._wishBucket)) &&
                            getEffectiveExerciseCategory(cand) === curCat &&
                            !otherList.some(o => getExerciseMovementFamily(o) === getExerciseMovementFamily(cand)) &&
                            !hasBiomechAngleAndMuscleConflict(cand, otherList)
                        )),
                        hasAdjacentDaySubMuscleRule
                    );
                    const altPick = pickRandom(altPool);
                    if (altPick) {
                        const altClone = Object.assign({}, altPick, {
                            isWishFocus: curEx.isWishFocus,
                            _wishBucket: curEx._wishBucket,
                            synergyBadge: curEx.synergyBadge
                        });
                        usedIds.push(altClone.id);
                        weeklyUsedIds.add(altClone.id);
                        usedFamilies.add(getExerciseMovementFamily(altClone));
                        chosenExercises[i] = altClone;
                    }
                }
            }

            function getLateSessionPrioritySubKeys14d() {
                const lateStats = {};
                try {
                    const hist = (typeof getWorkoutLogs === 'function')
                        ? getWorkoutLogs()
                        : ((typeof history !== 'undefined' && Array.isArray(history)) ? history : []);
                    const nowVal = (typeof window !== 'undefined' && typeof window.__celikNowMs === 'function')
                        ? window.__celikNowMs()
                        : Date.now();
                    const cutoff = nowVal - 14 * 24 * 60 * 60 * 1000;
                    hist.forEach(h => {
                        const ts = new Date(h.date || h.timestamp || 0).getTime() || 0;
                        if (ts < cutoff) return;
                        const exs = Array.isArray(h.exercises) ? h.exercises : [];
                        if (exs.length < 3) return;
                        const midIdx = Math.ceil(exs.length / 2);
                        exs.forEach((item, idx) => {
                            const itemId = item.id || item.exId;
                            const dbEx = (typeof EXERCISES_DB !== 'undefined')
                                ? (EXERCISES_DB.find(e => itemId && e.id === itemId) || EXERCISES_DB.find(e => item.name && e.name === item.name))
                                : item;
                            if (!dbEx) return;
                            const pKeys = (typeof getExercisePrimaryMuscleKeys === 'function') ? getExercisePrimaryMuscleKeys(dbEx) : [];
                            pKeys.forEach(k => {
                                if (!lateStats[k]) lateStats[k] = { late: 0, early: 0 };
                                if (idx >= midIdx) lateStats[k].late += 1;
                                else lateStats[k].early += 1;
                            });
                        });
                    });
                } catch (e) {}
                return Object.keys(lateStats)
                    .filter(k => lateStats[k].late > lateStats[k].early)
                    .sort((a, b) => (lateStats[b].late - lateStats[b].early) - (lateStats[a].late - lateStats[a].early));
            }

            function applySafePriorityOrder(exercises, fatiguedSet) {
                if (!Array.isArray(exercises) || exercises.length < 2) return exercises;
                const priorityKeys = getLateSessionPrioritySubKeys14d();
                if (priorityKeys.length === 0) return exercises;

                const isConflictInSafeMode = (candEx, otherExs) => {
                    if (getExerciseOrderTier(candEx, style) > 2) return true;
                    const candKeys = (typeof getExercisePrimaryMuscleKeys === 'function') ? getExercisePrimaryMuscleKeys(candEx) : [];
                    if (fatiguedSet && candKeys.some(k => fatiguedSet.has(k))) return true;
                    return otherExs.some(o => hasSynergistPreExhaustionViolation(candEx, o, style));
                };

                for (const pKey of priorityKeys) {
                    const matchIdx = exercises.findIndex((ex, idx) => {
                        if (idx === 0) return false;
                        if (getExerciseOrderTier(ex, style) > 2) return false;
                        const pKeys = (typeof getExercisePrimaryMuscleKeys === 'function') ? getExercisePrimaryMuscleKeys(ex) : [];
                        if (!pKeys.includes(pKey)) return false;
                        const others = exercises.filter((_, i) => i !== idx);
                        return !isConflictInSafeMode(ex, others);
                    });
                    if (matchIdx > 0) {
                        const [picked] = exercises.splice(matchIdx, 1);
                        picked.priorityNote = 'Önceki seanslarda sonda kaldığı için 1. sıraya alındı';
                        if (!picked.synergyBadge) picked.synergyBadge = 'Öncelik Rotasyonu';
                        exercises.unshift(picked);
                        break;
                    }
                }
                return exercises;
            }

            if (!weeklyContext && !hasExplicitWishMix && wishParsed && Array.isArray(wishParsed.explicitFocusMuscles) && wishParsed.explicitFocusMuscles.length > 0 && typeof EXERCISES_DB !== 'undefined' && Array.isArray(EXERCISES_DB)) {
                const focusToBucket = { 'core': 'core', 'göğüs': 'chest', 'sırt': 'back', 'omuz': 'shoulders', 'kol': 'arms', 'bacak': 'legs' };
                for (const fm of wishParsed.explicitFocusMuscles) {
                    const bucket = focusToBucket[fm];
                    if (!bucket) continue;
                    const needed = (fm === 'core' && (wishParsed.mandatoryFocus || wishParsed.wantsMissingMuscles) && maxCandidateCap >= 5) ? 2 : 1;
                    let cur = chosenExercises.filter(e => matchesWishBucket(e, bucket)).length;
                    while (cur < needed) {
                        if (chosenExercises.length >= maxCandidateCap) {
                            let dropIdx = -1;
                            for (let j = chosenExercises.length - 1; j >= 0; j--) {
                                const matchesAny = wishParsed.explicitFocusMuscles.some(t => {
                                    const b = focusToBucket[t];
                                    return b && matchesWishBucket(chosenExercises[j], b);
                                });
                                if (!matchesAny) {
                                    dropIdx = j;
                                    break;
                                }
                            }
                            if (dropIdx === -1) break;
                            const removed = chosenExercises.splice(dropIdx, 1)[0];
                            if (removed && removed.id) {
                                const uIdx = usedIds.indexOf(removed.id);
                                if (uIdx > -1) usedIds.splice(uIdx, 1);
                            }
                        }
                        const added = pickForWishBucket(bucket);
                        if (!added) {
                            let fbPool = EXERCISES_DB.filter(c =>
                                c && c.id &&
                                matchesWishBucket(c, bucket) &&
                                !usedIds.includes(c.id) &&
                                !wishParsed.excludedIds.has(c.id) &&
                                !isExerciseExcludedByUser(c.id) &&
                                isExerciseEquipmentAvailable(c)
                            );
                            if (fm === 'core') {
                                const hasFront = chosenExercises.some(e => (getExercisePrimaryMuscleKeys(e) || []).includes('core_front'));
                                const hasObl = chosenExercises.some(e => (getExercisePrimaryMuscleKeys(e) || []).includes('core_obliques'));
                                const desiredKey = !hasFront ? 'core_front' : (!hasObl ? 'core_obliques' : '');
                                if (desiredKey) {
                                    const sub = fbPool.filter(c => (getExercisePrimaryMuscleKeys(c) || []).includes(desiredKey));
                                    if (sub.length > 0) fbPool = sub;
                                }
                            }
                            if (fbPool.length === 0) break;
                            recordChosenExercise(Object.assign({}, fbPool[0], { isWishFocus: true, _wishBucket: bucket }));
                        }
                        cur++;
                    }
                }
            }

            // KATMAN 4: Güvenli Mod Öncelik Rotasyonu + Evrensel Biyomekanik Sıralama + Blok Etiketleri
            if (!selectedSplits.includes('full_body')) {
                applySafePriorityOrder(chosenExercises, fatiguedSubKeys48h);
            }
            const orderedExercises = enforceUniversalBiomechanicalOrder(chosenExercises, style);
            const structuredExercises = assignAcademicBlockStructure(orderedExercises, style, scheme);
            if (!weeklyContext) recordRecentGeneratedIds(chosenExercises.map(e => e && e.id).filter(Boolean));
            const estDurationResult = (typeof estimateWorkoutMainDurationSec === 'function')
                ? estimateWorkoutMainDurationSec(structuredExercises, style, scheme)
                : { totalSec: structuredExercises.length * 320, totalMinutes: Math.max(1, Math.round((structuredExercises.length * 320) / 60)), totalSets: structuredExercises.length * 3 };
            const finalWorkoutDurationMin = isUnlimitedDuration ? estDurationResult.totalMinutes : requestedDurationMin;
            const isHighIntensityOverload = Boolean(structuredExercises.length > 0 && (estDurationResult.totalMinutes >= 65 || (isUnlimitedDuration && estDurationResult.totalSets >= 32)));
            const highIntensityWarning = isHighIntensityOverload
                ? `Yoğunluk Uyarısı: Bu program yaklaşık ${estDurationResult.totalMinutes} dk (${estDurationResult.totalSets} set) sürüyor. Kabul ederseniz sonraki antrenmanda bu bölgenin dinlenmesi otomatik uzatılır.`
                : '';

            // Dynamic Warmups
            const warmups = [
                { name: "Eklemsel CARs (Omuz & Kalça Dairesi)", dur: "90 sn", cue: "Tüm eklemleri kontrollü ve geniş dairelerle ısıt." },
                { name: "World's Greatest Stretch (Kalça & Torasik Açış)", dur: "60 sn", cue: "Derin lunge pozisyonunda göğsü tavana doğru çevir." },
                { name: "Kedi - Deve & Kuş Köpeği (Omurga Aktivasyonu)", dur: "60 sn", cue: "Nefes alarak beli çukurlaştır, nefes vererek sırtı kabart." }
            ];

            // KATMAN 3: FINISHER ÇAKIŞMA, EKİPMAN VE GİZLİ HAREKET KORUMASI (0 hareketli boş programa finisher eklenmez)
            const selectedFinisher = (structuredExercises.length === 0)
                ? null
                : resolveSafeWorkoutFinisher(usedIds, usedFamilies, wishParsed, weeklyUsedFinishers, userLevel);

            const splitNames = {
                full_body: "Tüm Vücut Antrenmanı",
                upper_push: "Üst Vücut İtiş",
                upper_pull: "Üst Vücut Çekiş",
                lower: "Alt Vücut & Bacak",
                iso_chest: "Göğüs Antrenmanı",
                iso_back: "Sırt & Kanat",
                iso_shoulders: "Omuz Antrenmanı",
                iso_arms: "Kol Antrenmanı",
                iso_legs: "Bacak & Kalça",
                iso_core: "Karın & Core",
                upper: "Üst Vücut Antrenmanı",
                core: "Karın & Core",
                functional: "Fonksiyonel Güç"
            };

            const splitShortNames = {
                full_body: "Tüm Vücut",
                upper_push: "Üst İtiş",
                upper_pull: "Üst Çekiş",
                lower: "Alt Vücut",
                iso_chest: "Göğüs",
                iso_back: "Sırt",
                iso_shoulders: "Omuz",
                iso_arms: "Kol",
                iso_legs: "Bacak",
                iso_core: "Karın",
                upper: "Üst Vücut",
                core: "Core",
                functional: "Fonksiyonel"
            };

            let generatedSplitTitle = '';
            if (selectedSplits.length === 1) {
                generatedSplitTitle = splitNames[selectedSplits[0]] || selectedSplits[0];
            } else {
                generatedSplitTitle = selectedSplits.map(s => splitShortNames[s] || s).join(' + ');
            }

            const { realBackC: finalRealBackCount } = getSessionPushPullCounts(structuredExercises);
            let equipmentWarning = '';
            if (structuredExercises.length === 0) {
                if (selectedSplits.includes('iso_shoulders')) {
                    equipmentWarning = 'Omuz ekipmanı eksik';
                } else {
                    equipmentWarning = 'Ekipman/dinlenme sınırı: uygun hareket yok';
                }
            } else if ((selectedSplits.includes('upper') || selectedSplits.includes('upper_pull')) && finalRealBackCount === 0) {
                if (hasAdjacentDaySubMuscleRule && (adjacentDayWorkedSubKeys31.has('back_lats') || adjacentDayWorkedSubKeys31.has('back_mid'))) {
                    equipmentWarning = 'Dün sırt çalıştı: çekiş atlandı';
                } else {
                    equipmentWarning = 'Sırt ekipmanı yok: çekiş atlandı';
                }
            } else if (structuredExercises.length < minTargetCount) {
                equipmentWarning = fatigueWarning || `Dinlenme/ekipman sınırı: ${structuredExercises.length}/${minTargetCount} hareket`;
            } else if (style === 'paced_strength' && structuredExercises.every(e => e.equipment === 'bodyweight')) {
                equipmentWarning = 'Güç Odaklı tur ağır yük gerektirir; yalnızca vücut ağırlığı sınırlıdır.';
            } else if (usedCooldownRepeat) {
                equipmentWarning = 'Dar ekipman: hareket tekrarlandı';
            } else if (fatigueWarning) {
                equipmentWarning = fatigueWarning;
            }

            const nowIdTs = (typeof window !== 'undefined' && typeof window.__celikNowMs === 'function') ? window.__celikNowMs() : Date.now();
            currentGeneratedWorkout = {
                id: 'gen_' + nowIdTs,
                title: generatedSplitTitle,
                equipmentWarning,
                fatigueWarning,
                durationCalibrationNote,
                isHighIntensityOverload,
                highIntensityWarning,
                userConfirmedFatiguedSplit,
                split: selectedSplits.length === 1 ? selectedSplits[0] : 'custom',
                splits: [...selectedSplits],
                splitName: generatedSplitTitle,
                doctrine: activeDoctrineKey,
                doctrineName: activeDoc.name,
                doctrineShort: activeDoc.shortTag,
                doctrineBadgeColor: activeDoc.badgeColor,
                customWish: customWish || '',
                wishAppliedFilters: wishParsed.appliedFilters,
                style,
                goal,
                duration: finalWorkoutDurationMin,
                requestedDuration: isUnlimitedDuration ? 'unlimited' : requestedDurationMin,
                estimatedDurationMin: estDurationResult.totalMinutes,
                estimatedDurationSec: estDurationResult.totalSec,
                estimatedTotalSets: estDurationResult.totalSets,
                scheme,
                warmups,
                exercises: structuredExercises,
                isBlockedEmpty: structuredExercises.length === 0,
                finisher: selectedFinisher,
                historyContext: {
                    fatiguedMuscles48h: hasTimeTravel
                        ? (Array.isArray(activeWeeklyCtx.fatiguedMuscles48h) ? activeWeeklyCtx.fatiguedMuscles48h : [])
                        : ((isFirstOrSingleDay && Array.isArray(activeWeeklyCtx.fatiguedMuscles48h)) ? activeWeeklyCtx.fatiguedMuscles48h : []),
                    hadSpinalHinge48h: hasTimeTravel
                        ? Boolean(activeWeeklyCtx.hadSpinalHinge48h || (isConsecutiveDay && activeWeeklyCtx.prevGeneratedDayHadSpinalHinge))
                        : Boolean((isFirstOrSingleDay && activeWeeklyCtx.hadSpinalHinge48h) || activeWeeklyCtx.prevGeneratedDayHadSpinalHinge),
                    prevDayMuscles: (!isFirstOrSingleDay && activeWeeklyCtx.prevGeneratedDayMuscles) ? Array.from(activeWeeklyCtx.prevGeneratedDayMuscles) : [],
                    adjacentBlockedSubKeys31: Array.from(adjacentDayWorkedSubKeys31),
                    isConsecutiveDay: isConsecutiveDay,
                    neglectedMuscles7d: Array.isArray(activeWeeklyCtx.neglectedMuscles7d) ? activeWeeklyCtx.neglectedMuscles7d : [],
                    neglectedMuscles30d: Array.isArray(activeWeeklyCtx.neglectedMuscles30d) ? activeWeeklyCtx.neglectedMuscles30d : [],
                    saturatedMuscles7d: Array.isArray(activeWeeklyCtx.saturatedMuscles7d) ? activeWeeklyCtx.saturatedMuscles7d : []
                },
                createdAt: nowIdTs
            };

            window.currentGeneratedWorkout = currentGeneratedWorkout;
            if (!weeklyContext && window.pendingAiWeeklyPlan && window._editingPendingWeeklyDayIdx !== null && window._editingPendingWeeklyDayIdx !== undefined) {
                const editIdx = Number(window._editingPendingWeeklyDayIdx);
                const dayEntry = window.pendingAiWeeklyPlan.days && window.pendingAiWeeklyPlan.days[editIdx];
                if (dayEntry) {
                    currentGeneratedWorkout.id = dayEntry.workout ? dayEntry.workout.id : ('ai_wk_' + dayEntry.dayIdx + '_' + nowIdTs);
                    currentGeneratedWorkout.title = dayEntry.label;
                    dayEntry.workout = currentGeneratedWorkout;
                    if (window.pendingAiWeeklyPlan.draftSchedule && window.pendingAiWeeklyPlan.draftSchedule[dayEntry.dayIdx]) {
                        window.pendingAiWeeklyPlan.draftSchedule[dayEntry.dayIdx].customWorkout = currentGeneratedWorkout;
                        delete window.pendingAiWeeklyPlan.draftSchedule[dayEntry.dayIdx].exercises;
                        window.pendingAiWeeklyPlan.draftSchedule[dayEntry.dayIdx].desc = `${currentGeneratedWorkout.exercises.length} Hareket • ${currentGeneratedWorkout.duration} Dk`;
                    }
                }
            }
            if (!weeklyContext) {
                try {
                    if (typeof persistLastGeneratedWorkout === 'function') {
                        const persisted = persistLastGeneratedWorkout(currentGeneratedWorkout);
                        if (persisted && typeof persisted === 'object') {
                            currentGeneratedWorkout = persisted;
                            window.currentGeneratedWorkout = persisted;
                        }
                    } else {
                        const _uid = typeof getActiveUserId === 'function' ? getActiveUserId() : '';
                        if (_uid) currentGeneratedWorkout.userId = _uid;
                        localStorage.setItem('celik_kodu_last_generated_workout', JSON.stringify(currentGeneratedWorkout));
                    }
                } catch(e) {}

                window.expandedGeneratedExIndex = null;
                window.generatedWorkoutViewMode = 'list';
                window.generatedWorkoutNeedsPreview = true;
                renderGeneratedWorkout();
                playAlertSound();
            }
            } finally {
                if (typeof endExcludedExercisesCacheScope === 'function') endExcludedExercisesCacheScope();
            }
        }

        window.expandedGeneratedExIndex = null;
        function toggleGeneratedExDetail(exIdx) {
            const idx = Number(exIdx);
            const container = document.getElementById('generatedWorkoutOutput');
            const oldListView = container ? container.querySelector('.wk-list-view') : null;
            const oldRows = oldListView ? oldListView.querySelectorAll('.wk-ex-item-wrap') : null;
            const anchorOffsetTop = (oldRows && oldRows[idx]) ? oldRows[idx].getBoundingClientRect().top : null;
            const savedScrollTop = oldListView ? oldListView.scrollTop : null;
            const wasExpanded = window.expandedGeneratedExIndex === idx;
            if (wasExpanded) {
                window.expandedGeneratedExIndex = null;
            } else {
                window.expandedGeneratedExIndex = idx;
            }
            renderGeneratedWorkout({ preserveScroll: true });
            const newListView = container ? container.querySelector('.wk-list-view') : null;
            if (newListView && savedScrollTop !== null) {
                newListView.scrollTop = savedScrollTop;
            }
            if (anchorOffsetTop !== null && newListView) {
                const newRows = newListView.querySelectorAll('.wk-ex-item-wrap');
                if (newRows[idx]) {
                    const delta = newRows[idx].getBoundingClientRect().top - anchorOffsetTop;
                    if (Math.abs(delta) > 1) {
                        newListView.scrollTop += delta;
                    }
                }
            }
            if (!wasExpanded) centerOpenedExerciseAnimation(container, idx);
        }
        window.toggleGeneratedExDetail = toggleGeneratedExDetail;

        function renderGeneratedWorkout(options = {}) {
            const w = currentGeneratedWorkout;
            const container = document.getElementById('generatedWorkoutOutput');
            if (!w || !container) return;
            const savedScrollY = window.scrollY;

            const hasExercises = Array.isArray(w.exercises) && w.exercises.length > 0;
            // Hide generator parameter banner only when there are rendered workout cards; keep visible when blocked empty
            const heroBanner = document.getElementById('aiHybridHeroBanner');
            if (heroBanner) heroBanner.style.display = hasExercises ? 'none' : '';

            const user = getActiveUser();
            const weights = user ? (user.weights || {}) : {};

            // Egzersizlerin blok etiketleri yoksa (eski kayıt) dinamik hesapla
            const hasUnupgradedPair = (w.exercises || []).some(ex => ex.blockType === 'superset' && ex.supersetRole === undefined);
            const structuredList = (w.exercises && w.exercises.length > 0 && w.exercises[0].blockLabel && !hasUnupgradedPair)
                ? w.exercises
                : assignAcademicBlockStructure(w.exercises || [], w.style || 'superset', w.scheme);
            w.exercises = structuredList;

            const cleanWorkoutTitle = String(w.title || 'Antrenman')
                .replace(/^(?:\p{Extended_Pictographic}[\uFE0F\u200D]*\s*)?(?:BB-Dominant Hibrit|Saf Bodybuilding|Dengeli Hibrit Atlet|Fonksiyonel-Dominant|Saf Fonksiyonel & Kondisyon|Saf Kas|Kas Odaklı|Dengeli|Kondisyon Odaklı|Saf Kondisyon)\s*•\s*/iu, '')
                .replace(/\s*\((?:Full Body|Push|Pull|İzole|Biceps & Triceps|%\d+[^)]*|AI Hibrit|Bacak Korumalı|Üst Vücut Korumalı|Sırt\/Bel Korumalı|Ardışık Gün Dengeli)\)/gi, '')
                .trim() || 'Tüm Vücut Antrenmanı';
            w.title = cleanWorkoutTitle;

            const hasAiForRev = Boolean((typeof getGeminiApiKey === 'function' && getGeminiApiKey()) || (typeof window !== 'undefined' && window._centralAiBridgeAvailable === true));
            const coachEditBtnHtml = `<button type="button" id="btnOpenAiCoachRevision" onclick="openAiCoachRevisionFromWorkout()" style="background:#181530;border:1px solid rgba(167,139,250,0.4);color:#E9D5FF;border-radius:8px;padding:5px 11px;font-size:11.5px;font-weight:700;cursor:pointer;white-space:nowrap;">Koçla Düzenle</button>`;
            const aiNoticeHtml = (w.generationSource === 'gemini_ai')
                ? `<div id="aiGenerationBanner" style="margin:0 0 10px 0;padding:10px 12px;border-radius:12px;background:#121024;border:1px solid rgba(56,189,248,0.35);color:#E0F2FE;font-size:12px;font-weight:600;line-height:1.45;">
                    <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:4px;">
                        <span style="font-size:10.5px;font-weight:800;letter-spacing:0.04em;color:#7DD3FC;">YAPAY ZEKÂ KOÇ NOTU</span>
                        ${coachEditBtnHtml}
                    </div>
                    ${w.aiCoachNote ? `<span>${escapeHTML(w.aiCoachNote)}</span>` : ''}
                </div>`
                : (w.aiUnavailableNotice
                    ? `<div id="aiGenerationBanner" style="margin:0 0 10px 0;padding:10px 12px;border-radius:12px;background:#181530;border:1px solid rgba(253,230,138,0.4);color:#FDE68A;font-size:12px;font-weight:600;line-height:1.45;display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px;">
                        <span>${escapeHTML(w.aiUnavailableNotice)}</span>
                        <button type="button" onclick="openProfileAiKeySettings()" style="background:#451A03;border:1px solid rgba(253,230,138,0.45);color:#FDE68A;border-radius:8px;padding:5px 10px;font-size:11.5px;font-weight:700;cursor:pointer;white-space:nowrap;">Anahtar Ekle</button>
                    </div>`
                    : (hasAiForRev
                        ? `<div id="aiGenerationBanner" style="margin:0 0 10px 0;padding:8px 12px;border-radius:12px;background:#121024;border:1px solid rgba(167,139,250,0.24);color:#CBD5E1;font-size:12px;font-weight:600;display:flex;align-items:center;justify-content:space-between;gap:8px;">
                            <span>Programı yapay zekâ koçuyla konuşarak güncelleyebilirsin.</span>
                            ${coachEditBtnHtml}
                        </div>`
                        : ''));
            const warnHtml = w.equipmentWarning
                ? `<div style="margin:0 0 10px 0;padding:8px 12px;border-radius:12px;background:#181530;border:1px solid rgba(167,139,250,0.22);color:#FDE68A;font-size:12px;font-weight:600;line-height:1.4;">${escapeHTML(w.equipmentWarning)}</div>`
                : '';
            const overloadWarnHtml = w.highIntensityWarning
                ? `<div style="margin:0 0 10px 0;padding:10px 12px;border-radius:12px;background:#181530;border:1px solid rgba(252,211,77,0.38);color:#FDE68A;font-size:12px;font-weight:600;line-height:1.45;display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px;">
                    <span>${escapeHTML(w.highIntensityWarning)}</span>
                    <button type="button" onclick="trimOverloadedWorkoutToIdeal()" style="background:#121024;border:1px solid rgba(252,211,77,0.45);color:#FDE68A;border-radius:8px;padding:5px 10px;font-size:11.5px;font-weight:700;cursor:pointer;white-space:nowrap;">45 Dk İdeal Yoğunluğa İndir</button>
                </div>`
                : '';
            if (window.generatedWorkoutFullscreen === undefined) {
                window.generatedWorkoutFullscreen = true;
            }
            container.innerHTML = hasExercises
                ? (aiNoticeHtml + warnHtml + overloadWarnHtml + buildWorkoutCardsCarouselHtml(w, 'generated'))
                : (aiNoticeHtml + warnHtml || `<div style="padding:12px;border-radius:12px;background:#181530;border:1px solid rgba(167,139,250,0.22);color:#FDE68A;font-size:12.5px;font-weight:600;">Uygun hareket bulunamadı</div>`);
            syncGeneratedWorkoutFullscreenClass();

            // Restore or reset carousel card index only when card view is active
            if (window.generatedWorkoutViewMode === 'cards') {
                const preserveIdx = (options && (options.preserveScroll || options.preserveCardIndex) && window.activeWorkoutCarouselIndex !== undefined)
                    ? window.activeWorkoutCarouselIndex
                    : 0;
                setTimeout(() => {
                    goToWorkoutCarouselCard(preserveIdx, { instant: true });
                }, 30);
            }

            if (w && !w._aiAutoAudited && !w.manualOrderLocked) {
                const hasPersonalKey = typeof getGeminiApiKey === 'function' && Boolean(getGeminiApiKey());
                const bridgeKnownReady = (typeof window !== 'undefined' && window._centralAiBridgeAvailable === true);
                const bridgeUnknown = (typeof window !== 'undefined' && window._centralAiBridgeAvailable === null && typeof checkCentralAiBridgeStatus === 'function');
                if (hasPersonalKey || bridgeKnownReady) {
                    w._aiAutoAudited = true;
                    setTimeout(() => {
                        if (typeof validateWorkoutWithAcademicAI === 'function') {
                            validateWorkoutWithAcademicAI('generated', { silentAuto: true });
                        }
                    }, 80);
                } else if (bridgeUnknown) {
                    w._aiAutoAudited = true;
                    checkCentralAiBridgeStatus(false).then(ok => {
                        if (ok && typeof validateWorkoutWithAcademicAI === 'function') {
                            validateWorkoutWithAcademicAI('generated', { silentAuto: true });
                        }
                    }).catch(() => {});
                }
            }

            if (options && options.scrollToTop) {
                if (container.scrollIntoView) container.scrollIntoView({ behavior: 'smooth', block: 'start' });
            } else if (Math.abs(window.scrollY - savedScrollY) > 1) {
                window.scrollTo({ top: savedScrollY, left: 0, behavior: 'instant' });
            }
        }

        function trimOverloadedWorkoutToIdeal() {
            const w = currentGeneratedWorkout;
            if (!w || !Array.isArray(w.exercises) || w.exercises.length === 0) return;
            const style = w.style || 'superset';
            const scheme = w.scheme || { sets: 3, reps: '12', rest: 60 };
            const targetSec = 45 * 60;
            const list = w.exercises.map(ex => Object.assign({}, ex));

            const getSec = (arr) => (typeof estimateWorkoutMainDurationSec === 'function')
                ? estimateWorkoutMainDurationSec(arr, style, scheme).totalSec
                : arr.length * 320;

            for (let i = list.length - 1; i >= 0 && getSec(list) > targetSec * 1.08; i--) {
                const s = Number(list[i].targetSets || 3);
                if (s > 3) list[i].targetSets = 3;
            }
            while (list.length > 4 && getSec(list) > targetSec * 1.08) {
                list.pop();
            }

            w.exercises = assignAcademicBlockStructure(list, style, scheme, { preserveOrder: Boolean(w.manualOrderLocked) });
            const est = (typeof estimateWorkoutMainDurationSec === 'function')
                ? estimateWorkoutMainDurationSec(w.exercises, style, scheme)
                : { totalMinutes: 45, totalSec: 2700, totalSets: w.exercises.length * 3 };
            w.duration = est.totalMinutes;
            w.estimatedDurationMin = est.totalMinutes;
            w.estimatedDurationSec = est.totalSec;
            w.estimatedTotalSets = est.totalSets;
            w.isHighIntensityOverload = false;
            w.highIntensityWarning = '';
            try {
                if (typeof persistLastGeneratedWorkout === 'function') persistLastGeneratedWorkout(w);
            } catch (e) {}
            renderGeneratedWorkout({ preserveScroll: true });
            if (typeof showToast === 'function') showToast(`Program ~${est.totalMinutes} dk ideal yoğunluğa indirildi.`);
        }
        window.trimOverloadedWorkoutToIdeal = trimOverloadedWorkoutToIdeal;

        function assignGeneratedToNextWeekDay(targetDayIdx = 1) {
            let workout = currentGeneratedWorkout;
            if (!workout) {
                try {
                    workout = typeof readActiveLastGeneratedWorkout === 'function'
                        ? readActiveLastGeneratedWorkout()
                        : JSON.parse(localStorage.getItem('celik_kodu_last_generated_workout') || 'null');
                } catch(e) {}
            }
            if (!workout || !Array.isArray(workout.exercises) || workout.exercises.length === 0) {
                if (typeof showToast === 'function') showToast("Atanacak hazır program bulunamadı.");
                return;
            }
            const user = getActiveUser();
            const uid = user ? user.id : 'default';
            const nextSched = getNextWeeklySchedule(uid);
            const dayName = DAY_NAMES_TR[targetDayIdx] || 'Pazartesi';

            nextSched[targetDayIdx] = {
                id: workout.id || ('gen_next_' + targetDayIdx + '_' + Date.now()),
                title: workout.title || `Gelecek Hafta ${dayName} Programı`,
                type: 'custom_generated',
                desc: `${workout.exercises.length} Hareket • ${workout.duration || 45} Dk`,
                rest: false,
                customWorkout: JSON.parse(JSON.stringify(workout))
            };
            saveNextWeeklySchedule(nextSched, uid);
            activePlannerWeek = 'next';
            if (typeof renderActiveWorkout === 'function') renderActiveWorkout();
            if (typeof renderCalendarScreen === 'function') renderCalendarScreen();
            if (typeof playAlertSound === 'function') playAlertSound();
            if (typeof showToast === 'function') {
                showToast(`"${workout.title}" Gelecek Hafta ${dayName} gününe başarıyla atandı! Bu haftaki tamamlanan antrenmanlarınız korundu.`);
            }
        }
        window.assignGeneratedToNextWeekDay = assignGeneratedToNextWeekDay;

        function switchGuideTab(collapseId, tabName) {
            const panels = ['animasyon', 'form', 'anatomi', 'adimlar'];
            panels.forEach(p => {
                const panelEl = document.getElementById(`panel_${p}_${collapseId}`);
                const btnEl = document.getElementById(`tab_btn_${p}_${collapseId}`);
                if (panelEl) {
                    if (p === tabName) {
                        panelEl.classList.add('active');
                        panelEl.querySelectorAll('video').forEach(v => {
                            v.muted = true;
                            v.defaultMuted = true;
                            v.playsInline = true;
                            v.play().catch(() => {});
                        });
                    } else {
                        panelEl.classList.remove('active');
                    }
                }
                if (btnEl) {
                    if (p === tabName) {
                        btnEl.classList.add('active');
                    } else {
                        btnEl.classList.remove('active');
                    }
                }
            });
        }

        function togglePosGuide(collapseId) {
            const el = document.getElementById(collapseId);
            const btn = document.getElementById('icon_' + collapseId);
            if (!el) return;
            if (el.classList.contains('collapsed')) {
                el.classList.remove('collapsed');
                if (btn) btn.innerText = 'Gizle';
                el.querySelectorAll('video').forEach(v => {
                    v.muted = true;
                    v.defaultMuted = true;
                    v.playsInline = true;
                    v.play().catch(() => {});
                });
            } else {
                el.classList.add('collapsed');
                if (btn) btn.innerText = 'Göster';
            }
        }

        function togglePosExtraInfo(infoId) {
            const body = document.getElementById('body_' + infoId);
            const arrow = document.getElementById('arrow_' + infoId);
            if (!body) return;
            const isHidden = (body.style.display === 'none' || body.classList.contains('collapsed'));
            if (isHidden) {
                body.style.display = 'block';
                body.classList.remove('collapsed');
                if (arrow) arrow.innerHTML = 'Gizle';
            } else {
                body.style.display = 'none';
                body.classList.add('collapsed');
                if (arrow) arrow.innerHTML = 'Göster';
            }
        }

        function openImageLightbox(src, title) {
            if (!src) return;
            const modal = document.getElementById('imageLightboxModal');
            const img = document.getElementById('lightboxImg');
            const videoEl = document.getElementById('lightboxVideo');
            const titleEl = document.getElementById('lightboxTitle');
            const zoomText = document.getElementById('lightboxZoomText');
            const lightboxBody = document.getElementById('lightboxBody');
            if (!modal) return;

            const isVideo = /\.(mp4|webm)(?:[?#].*)?$/i.test(src);
            if (isVideo) {
                if (img) img.style.display = 'none';
                if (videoEl) {
                    videoEl.src = src;
                    videoEl.style.display = 'block';
                    videoEl.play().catch(() => {});
                }
                if (lightboxBody) lightboxBody.classList.add('is-video');
                if (zoomText) zoomText.textContent = 'Canlı Döngü';
            } else {
                if (videoEl) {
                    videoEl.pause();
                    videoEl.style.display = 'none';
                }
                if (lightboxBody) lightboxBody.classList.remove('is-video');
                if (img) {
                    img.src = src;
                    img.style.display = 'block';
                    img.classList.remove('zoomed');
                }
                if (zoomText) zoomText.textContent = 'Büyüt (%180)';
            }

            if (titleEl) titleEl.textContent = title || 'Egzersiz Formu';
            modal.classList.add('active');
            document.body.style.overflow = 'hidden';
            if (lightboxBody) {
                lightboxBody.scrollTop = 0;
                lightboxBody.scrollLeft = 0;
            }
        }

        function closeImageLightbox(event) {
            if (event && event.target && event.target.closest('.lightbox-content-box') && !event.target.classList.contains('btn-lightbox-close')) {
                return;
            }
            const modal = document.getElementById('imageLightboxModal');
            if (modal) {
                modal.classList.remove('active');
                const img = document.getElementById('lightboxImg');
                const videoEl = document.getElementById('lightboxVideo');
                const lightboxBody = document.getElementById('lightboxBody');
                if (img) img.classList.remove('zoomed');
                if (videoEl) {
                    videoEl.pause();
                    videoEl.src = '';
                }
                if (lightboxBody) lightboxBody.classList.remove('is-video');
            }
            document.body.style.overflow = '';
        }

        function toggleLightboxZoom() {
            const img = document.getElementById('lightboxImg');
            const zoomText = document.getElementById('lightboxZoomText');
            if (!img) return;
            const isZoomed = img.classList.toggle('zoomed');
            if (zoomText) {
                zoomText.textContent = isZoomed ? 'Sığdır' : 'Büyüt (%180)';
            }
        }

        function toggleDiagramScroll(wrapId) {
            const wrap = document.getElementById(wrapId);
            if (!wrap) return;
            const isEnlarged = wrap.classList.toggle('enlarged');
            const btn = wrap.querySelector('.btn-scroll-toggle');
            if (btn) {
                btn.classList.toggle('scroll-active', isEnlarged);
                const textSpan = btn.querySelector('.tool-text');
                if (textSpan) {
                    textSpan.textContent = isEnlarged ? 'Sığdır' : 'Kaydırarak Büyüt';
                }
            }
        }

        window.addEventListener('keydown', function(e) {
            if (e.key === 'Escape') {
                const modal = document.getElementById('imageLightboxModal');
                if (modal && modal.classList.contains('active')) {
                    closeImageLightbox();
                    return;
                }
                document.querySelectorAll('.modal-overlay.active').forEach(el => el.classList.remove('active'));
            }
        });

        const guideLibrary = {
            db_thruster: { form: 'assets/guides/guide_db_thruster_form.jpg', anatomi: 'assets/guides/guide_db_thruster_anatomi.jpg' },
            db_push_press: { form: 'assets/guides/guide_db_push_press_form.jpg', anatomi: 'assets/guides/guide_db_push_press_anatomi.jpg' },
            db_renegade_pushup: { form: 'assets/guides/guide_db_renegade_pushup_form.jpg', anatomi: 'assets/guides/guide_db_renegade_pushup_anatomi.jpg' },
            bear_crawl_pull_through: { form: 'assets/guides/guide_bear_crawl_pull_through_form.jpg', anatomi: 'assets/guides/guide_bear_crawl_pull_through_anatomi.jpg' },
            db_clean_and_press: { form: 'assets/guides/guide_db_clean_and_press_form.jpg', anatomi: 'assets/guides/guide_db_clean_and_press_anatomi.jpg' },
            db_manmaker: { form: 'assets/guides/guide_db_manmaker_form.jpg', anatomi: 'assets/guides/guide_db_manmaker_anatomi.jpg' },
            waiters_carry: { form: 'assets/guides/guide_waiters_carry_form.jpg', anatomi: 'assets/guides/guide_waiters_carry_anatomi.jpg' },
            cross_body_carry: { form: 'assets/guides/guide_cross_body_carry_form.jpg', anatomi: 'assets/guides/guide_cross_body_carry_anatomi.jpg' },
            lunge_with_twist: { form: 'assets/guides/guide_lunge_with_twist_form.jpg', anatomi: 'assets/guides/guide_lunge_with_twist_anatomi.jpg' },
            step_up_press: { form: 'assets/guides/guide_step_up_press_form.jpg', anatomi: 'assets/guides/guide_step_up_press_anatomi.jpg' },
                half_kneeling_plate_chop: { form: 'assets/guides/guide_half_kneeling_plate_chop_form.jpg', anatomi: 'assets/guides/guide_half_kneeling_plate_chop_anatomi.jpg' },
                kneeling_plate_front_raise: { form: 'assets/guides/guide_kneeling_plate_front_raise_form.jpg', anatomi: 'assets/guides/guide_kneeling_plate_front_raise_anatomi.jpg' },
                goblet_squat: { form: 'assets/guides/guide_db_goblet_squat_form.jpg', anatomi: 'assets/guides/guide_db_goblet_squat_anatomi.jpg' },
                back_squat: { form: 'assets/guides/guide_bb_back_squat_form.jpg', anatomi: 'assets/guides/guide_bb_back_squat_anatomi.jpg' },
                lunge: { form: 'assets/guides/guide_db_walking_lunge_form.jpg', anatomi: 'assets/guides/guide_db_walking_lunge_anatomi.jpg' },
                bulgarian_squat: { form: 'assets/guides/guide_db_bulgarian_squat_form.jpg', anatomi: 'assets/guides/guide_db_bulgarian_squat_anatomi.jpg' },
                deadlift: { form: 'assets/guides/guide_bb_deadlift_form.jpg', anatomi: 'assets/guides/guide_bb_deadlift_anatomi.jpg' },
                rdl: { form: 'assets/guides/guide_db_rdl_form.jpg', anatomi: 'assets/guides/guide_db_rdl_anatomi.jpg' },
                single_leg_rdl: { form: 'assets/guides/guide_db_single_leg_rdl_form.jpg', anatomi: 'assets/guides/guide_db_single_leg_rdl_anatomi.jpg' },
                hip_thrust: { form: 'assets/guides/guide_bb_hip_thrust_form.jpg', anatomi: 'assets/guides/guide_bb_hip_thrust_anatomi.jpg' },
                bench: { form: 'assets/guides/guide_db_bench_press_form.jpg', anatomi: 'assets/guides/guide_db_bench_press_anatomi.jpg' },
                overhead: { form: 'assets/guides/guide_db_overhead_press_form.jpg', anatomi: 'assets/guides/guide_db_overhead_press_anatomi.jpg' },
                lateral_raise: { form: 'assets/guides/guide_db_lateral_raise_form.jpg', anatomi: 'assets/guides/guide_db_lateral_raise_anatomi.jpg' },
                saw_row: { form: 'assets/guides/guide_db_saw_row_form.jpg', anatomi: 'assets/guides/guide_db_saw_row_anatomi.jpg' },
                pullup: { form: 'assets/guides/guide_bw_pullup_form.jpg', anatomi: 'assets/guides/guide_bw_pullup_anatomi.jpg' },
                curl: { form: 'assets/guides/guide_db_biceps_curl_form.jpg', anatomi: 'assets/guides/guide_db_biceps_curl_anatomi.jpg' },
                triceps: { form: 'assets/guides/guide_mach_triceps_pushdown_form.jpg', anatomi: 'assets/guides/guide_mach_triceps_pushdown_anatomi.jpg' },
                skullcrusher: { form: 'assets/guides/guide_db_skullcrusher_form.jpg', anatomi: 'assets/guides/guide_db_skullcrusher_anatomi.jpg' },
                triceps_overhead: { form: 'assets/guides/guide_db_triceps_overhead_form.jpg', anatomi: 'assets/guides/guide_db_triceps_overhead_anatomi.jpg' },
                pushup: { form: 'assets/guides/guide_bw_pushup_form.jpg', anatomi: 'assets/guides/guide_bw_pushup_anatomi.jpg' },
                dips: { form: 'assets/guides/guide_bw_dips_form.jpg', anatomi: 'assets/guides/guide_bw_dips_anatomi.jpg' },
                face_pull: { form: 'assets/guides/guide_mach_face_pull_form.jpg', anatomi: 'assets/guides/guide_mach_face_pull_anatomi.jpg' },
                snatch: { form: 'assets/guides/guide_db_snatch_form.jpg', anatomi: 'assets/guides/guide_db_snatch_anatomi.jpg' },
            clean: { form: 'assets/guides/guide_kb_clean_form.jpg', anatomi: 'assets/guides/guide_kb_clean_anatomi.jpg' },
            leg_press: { form: 'assets/guides/guide_mach_leg_press_form.jpg', anatomi: 'assets/guides/guide_mach_leg_press_anatomi.jpg' },
            leg_extension: { form: 'assets/guides/guide_mach_leg_extension_form.jpg', anatomi: 'assets/guides/guide_mach_leg_extension_anatomi.jpg' },
            calf_raise: { form: 'assets/guides/guide_mach_calf_raise_form.jpg', anatomi: 'assets/guides/guide_mach_calf_raise_anatomi.jpg' },
            leg_curl: { form: 'assets/guides/guide_mach_leg_curl_form.jpg', anatomi: 'assets/guides/guide_mach_leg_curl_anatomi.jpg' },
            lat_pulldown: { form: 'assets/guides/guide_mach_lat_pulldown_form.jpg', anatomi: 'assets/guides/guide_mach_lat_pulldown_anatomi.jpg' },
                swing: { form: 'assets/guides/guide_db_swing_form.jpg', anatomi: 'assets/guides/guide_db_swing_anatomi.jpg' },
                plank: { form: 'assets/guides/guide_bw_plank_form.jpg', anatomi: 'assets/guides/guide_bw_plank_anatomi.jpg' },
                farmers_walk: { form: 'assets/guides/guide_db_farmers_walk_form.jpg', anatomi: 'assets/guides/guide_db_farmers_walk_anatomi.jpg' },
                suitcase_carry: { form: 'assets/guides/guide_db_suitcase_carry_form.jpg', anatomi: 'assets/guides/guide_db_suitcase_carry_anatomi.jpg' },
                russian_twist: { form: 'assets/guides/guide_db_russian_twist_form.jpg', anatomi: 'assets/guides/guide_db_russian_twist_anatomi.jpg' },
                hanging_knee_raise: { form: 'assets/guides/guide_bw_hanging_knee_raise_form.jpg', anatomi: 'assets/guides/guide_bw_hanging_knee_raise_anatomi.jpg' },
                halo: { form: 'assets/guides/guide_kb_halo_form.jpg', anatomi: 'assets/guides/guide_kb_halo_anatomi.jpg' },
                windmill: { form: 'assets/guides/guide_kb_windmill_form.jpg', anatomi: 'assets/guides/guide_kb_windmill_anatomi.jpg' },
            hollow_body: { form: 'assets/guides/guide_bw_hollow_body_form.jpg', anatomi: 'assets/guides/guide_bw_hollow_body_anatomi.jpg' },
            mountain_climber: { form: 'assets/guides/guide_bw_mountain_climber_form.jpg', anatomi: 'assets/guides/guide_bw_mountain_climber_anatomi.jpg' },
            burpee: { form: 'assets/guides/guide_bw_burpee_form.jpg', anatomi: 'assets/guides/guide_bw_burpee_anatomi.jpg' },
            pullover: { form: 'assets/guides/guide_db_pullover_form.jpg', anatomi: 'assets/guides/guide_db_pullover_anatomi.jpg' },
            cable_woodchopper: { form: 'assets/guides/guide_mach_cable_woodchopper_form.jpg', anatomi: 'assets/guides/guide_mach_cable_woodchopper_anatomi.jpg' },
            glute_bridge: { form: 'assets/guides/guide_bw_glute_bridge_form.jpg', anatomi: 'assets/guides/guide_bw_glute_bridge_anatomi.jpg' },
            kb_swing: { form: 'assets/guides/guide_kb_swing_form.jpg', anatomi: 'assets/guides/guide_kb_swing_anatomi.jpg' },
            air_squat: { form: 'assets/guides/guide_bw_air_squat_form.jpg', anatomi: 'assets/guides/guide_bw_air_squat_anatomi.jpg' },

            incline_press: { form: 'assets/guides/guide_db_incline_press_form.jpg', anatomi: 'assets/guides/guide_db_incline_press_anatomi.jpg' },
            floor_press: { form: 'assets/guides/guide_db_floor_press_form.jpg', anatomi: 'assets/guides/guide_db_floor_press_anatomi.jpg' },
            arnold_press: { form: 'assets/guides/guide_db_arnold_press_form.jpg', anatomi: 'assets/guides/guide_db_arnold_press_anatomi.jpg' },
            bb_bench: { form: 'assets/guides/guide_bb_bench_press_form.jpg', anatomi: 'assets/guides/guide_bb_bench_press_anatomi.jpg' },
            pec_deck: { form: 'assets/guides/guide_mach_pec_deck_form.jpg', anatomi: 'assets/guides/guide_mach_pec_deck_anatomi.jpg' },
            diamond_pushup: { form: 'assets/guides/guide_bw_diamond_pushup_form.jpg', anatomi: 'assets/guides/guide_bw_diamond_pushup_anatomi.jpg' },
            kb_press: { form: 'assets/guides/guide_kb_press_form.jpg', anatomi: 'assets/guides/guide_kb_press_anatomi.jpg' },
            cable_lateral: { form: 'assets/guides/guide_mach_cable_lateral_form.jpg', anatomi: 'assets/guides/guide_mach_cable_lateral_anatomi.jpg' },
            cable_row: { form: 'assets/guides/guide_mach_cable_row_form.jpg', anatomi: 'assets/guides/guide_mach_cable_row_anatomi.jpg' },
            chinup: { form: 'assets/guides/guide_bw_chinup_form.jpg', anatomi: 'assets/guides/guide_bw_chinup_anatomi.jpg' },
            inverted_row: { form: 'assets/guides/guide_bw_inverted_row_form.jpg', anatomi: 'assets/guides/guide_bw_inverted_row_anatomi.jpg' },
            chest_supported_row: { form: 'assets/guides/guide_db_chest_supported_row_form.jpg', anatomi: 'assets/guides/guide_db_chest_supported_row_anatomi.jpg' },
            renegade_row: { form: 'assets/guides/guide_db_renegade_row_form.jpg', anatomi: 'assets/guides/guide_db_renegade_row_anatomi.jpg' },
            incline_curl: { form: 'assets/guides/guide_db_incline_curl_form.jpg', anatomi: 'assets/guides/guide_db_incline_curl_anatomi.jpg' },
            gorilla_row: { form: 'assets/guides/guide_kb_gorilla_row_form.jpg', anatomi: 'assets/guides/guide_kb_gorilla_row_anatomi.jpg' },
            pendlay_row: { form: 'assets/guides/guide_bb_pendlay_row_form.jpg', anatomi: 'assets/guides/guide_bb_pendlay_row_anatomi.jpg' },
            bb_thruster: { form: 'assets/guides/guide_bb_thruster_form.png', anatomi: null },
            bb_hang_power_clean: { form: 'assets/guides/guide_bb_hang_power_clean_form.png', anatomi: null },
            bb_push_press: { form: 'assets/guides/guide_bb_push_press_form.png', anatomi: null },
            bb_zercher_squat: { form: 'assets/guides/guide_bb_zercher_squat_form.png', anatomi: null },
            bb_landmine_squat_press: { form: 'assets/guides/guide_bb_landmine_squat_press_form.png', anatomi: null },
            sissy_squat: { form: 'assets/guides/guide_bw_sissy_squat_form.jpg', anatomi: 'assets/guides/guide_bw_sissy_squat_anatomi.jpg' },
            straight_arm_pulldown: { form: 'assets/guides/guide_mach_straight_arm_pulldown_form.jpg', anatomi: 'assets/guides/guide_mach_straight_arm_pulldown_anatomi.jpg' },
            hyperextension: { form: 'assets/guides/guide_bw_hyperextension_form.jpg', anatomi: 'assets/guides/guide_bw_hyperextension_anatomi.jpg' },
        };

            const exerciseGuideMap = {
            'db_thruster': guideLibrary.db_thruster,
            'db_push_press': guideLibrary.db_push_press,
            'db_renegade_pushup': guideLibrary.db_renegade_pushup,
            'bear_crawl_pull_through': guideLibrary.bear_crawl_pull_through,
            'db_clean_and_press': guideLibrary.db_clean_and_press,
            'db_manmaker': guideLibrary.db_manmaker,
            'waiters_carry': guideLibrary.waiters_carry,
            'cross_body_carry': guideLibrary.cross_body_carry,
            'lunge_with_twist': { form: 'assets/opengym/stills/5069.webp', anatomi: null },
            'step_up_press': { form: 'assets/opengym/stills/4185.webp', anatomi: null },
                'half_kneeling_plate_chop': { form: 'assets/opengym/stills/4572.webp', anatomi: null },
                'kneeling_plate_front_raise': { form: 'assets/opengym/stills/0310.webp', anatomi: null },
                // Squats & Quads
                'db_goblet_squat': guideLibrary.goblet_squat,
                'db_front_squat': guideLibrary.goblet_squat,
                'kb_goblet_squat': guideLibrary.goblet_squat,
                'bw_air_squat': guideLibrary.air_squat,
                'bw_jump_squat': guideLibrary.air_squat,
                'bb_back_squat': { form: 'assets/exercises/bb_back_squat.webp', anatomi: null },
                'bb_front_squat': guideLibrary.back_squat,
                'mach_leg_press': guideLibrary.leg_press,
                'mach_leg_extension': guideLibrary.leg_extension,
                'mach_calf_raise': guideLibrary.calf_raise,
            'db_standing_calf_raise': guideLibrary.calf_raise,
            'db_lying_leg_curl': guideLibrary.leg_curl,
            'bw_sissy_squat': guideLibrary.sissy_squat,

                // Lunges & Unilateral
                'db_walking_lunge': guideLibrary.lunge,
                'db_reverse_lunge': guideLibrary.lunge,
                'db_bulgarian_squat': guideLibrary.bulgarian_squat,

                // Deadlift, RDL & Glutes
                'bb_deadlift': guideLibrary.deadlift,
                'bb_rdl': { form: 'assets/opengym/stills/0085.webp', anatomi: null },
                'db_rdl': guideLibrary.rdl,
                'db_single_leg_rdl': guideLibrary.single_leg_rdl,
                'mach_leg_curl': guideLibrary.leg_curl,
                'bb_hip_thrust': guideLibrary.hip_thrust,
                'bw_glute_bridge': guideLibrary.glute_bridge,
                'bw_hip_bridge': guideLibrary.glute_bridge,
                'bw_hyperextension': guideLibrary.hyperextension,

                // Swings & Snatches
                'db_swing': guideLibrary.swing,
                'kb_swing': guideLibrary.kb_swing,
                'db_snatch': guideLibrary.snatch,
                'kb_half_snatch': { form: 'assets/opengym/stills/0529.webp', anatomi: null },
                'kb_clean': guideLibrary.clean,

                // Horizontal Chest Push
                'db_bench_press': guideLibrary.bench,
                'db_floor_press': guideLibrary.floor_press,
                'db_incline_press': guideLibrary.incline_press,
                'bb_bench_press': guideLibrary.bb_bench,
                'bb_incline_bench': { form: 'assets/opengym/stills/0047.webp', anatomi: null },
                'mach_cable_crossover': guideLibrary.pec_deck,
                'mach_pec_deck': guideLibrary.pec_deck,

                // Push-ups & Dips
                'bw_classic_pushup': guideLibrary.pushup,
                'bw_incline_pushup': { form: 'assets/opengym/stills/5637.webp', anatomi: null },
                'bw_pushup': guideLibrary.pushup,
                'bw_diamond_pushup': guideLibrary.diamond_pushup,
                'bw_decline_pushup': { form: 'assets/opengym/stills/0279.webp', anatomi: null },
                'bw_dips': guideLibrary.dips,
                'bw_burpee': guideLibrary.burpee,

                // Overhead Shoulder Push
                'db_overhead_press': guideLibrary.overhead,
                'db_standing_overhead_press': guideLibrary.overhead,
                'db_arnold_press': guideLibrary.arnold_press,
                'kb_press': guideLibrary.kb_press,
                'bb_overhead_press': { form: 'assets/opengym/stills/0091.webp', anatomi: null },
                'bb_push_press': guideLibrary.bb_push_press,
                'bb_thruster': guideLibrary.bb_thruster,
                'bb_hang_power_clean': guideLibrary.bb_hang_power_clean,
                'bb_zercher_squat': guideLibrary.bb_zercher_squat,
                'bb_landmine_squat_press': { form: 'assets/opengym/stills/2976.webp', anatomi: null },
                'kb_thruster': { form: 'assets/opengym/stills/0538.webp', anatomi: null },
                'kb_halo': guideLibrary.halo,

                // Lateral Shoulder
                'db_lateral_raise': guideLibrary.lateral_raise,
                'mach_cable_lateral': guideLibrary.cable_lateral,

                // Triceps
                'mach_triceps_pushdown': guideLibrary.triceps,
                'db_triceps_overhead': guideLibrary.triceps_overhead,
                'db_triceps_kickback': { form: 'assets/opengym/stills/0333.webp', anatomi: null },
                'db_skullcrusher': guideLibrary.skullcrusher,
                'bb_close_grip_bench': guideLibrary.bb_bench,

                // Horizontal Pull (Rows) & Pullover
                'db_saw_row': guideLibrary.saw_row,
                'db_chest_supported_row': { form: 'assets/opengym/stills/0293.webp', anatomi: null },
                'kb_gorilla_row': guideLibrary.gorilla_row,
                'db_renegade_row': guideLibrary.renegade_row,
                'bb_bent_over_row': guideLibrary.pendlay_row,
                'bb_pendlay_row': guideLibrary.pendlay_row,
                'mach_cable_row': guideLibrary.cable_row,
                'bw_inverted_row': guideLibrary.inverted_row,
                'bw_superman_pull': { form: 'assets/opengym/stills/4939.webp', anatomi: null },
                'bw_prone_y_raise': { form: 'assets/opengym/stills/8546.webp', anatomi: null },
                'rb_chest_press': { form: 'assets/opengym/stills/3780.webp', anatomi: null },
                'rb_face_pull': { form: 'assets/opengym/stills/5607.webp', anatomi: null },
                'rb_biceps_curl': { form: 'assets/opengym/stills/4063.webp', anatomi: null },
                'db_pullover': guideLibrary.pullover,

                // Vertical Pull
                'bw_pullup': guideLibrary.pullup,
                'bw_chinup': guideLibrary.chinup,
                'mach_lat_pulldown': guideLibrary.lat_pulldown,
                'mach_straight_arm_pulldown': guideLibrary.straight_arm_pulldown,

                // Face Pull
                'mach_face_pull': guideLibrary.face_pull,

                // Biceps
                'db_biceps_curl': { form: 'assets/opengym/stills/0294.webp', anatomi: null },
                'db_hammer_curl': guideLibrary.curl,
                'db_incline_curl': guideLibrary.incline_curl,
                'bb_biceps_curl': { form: 'assets/opengym/stills/0031.webp', anatomi: null },
                'mach_cable_biceps': { form: 'assets/opengym/stills/1607.webp', anatomi: null },

                // Core, Carries & Rotations
                'db_farmers_walk': guideLibrary.farmers_walk,
                'db_suitcase_carry': guideLibrary.suitcase_carry,
                'db_russian_twist': guideLibrary.russian_twist,
                'mach_cable_woodchopper': guideLibrary.cable_woodchopper,
                'bw_plank': guideLibrary.plank,
                'bw_hollow_body': guideLibrary.hollow_body,
                'bw_mountain_climber': guideLibrary.mountain_climber,
                'bw_hanging_knee_raise': guideLibrary.hanging_knee_raise,
                'kb_windmill': guideLibrary.windmill,
                'kb_turkish_getup': { form: 'assets/exercises/kb_turkish_getup.gif?v=3', anatomi: null },

                // Kompleks & Fonksiyonel Akışlar (Gerçek Animasyonlu Kılavuzlar)
                'db_clean_squat_press': { form: 'assets/exercises/db_clean_squat_press.webp', anatomi: null },
                'db_swing_to_goblet_squat': { form: 'assets/exercises/db_swing_to_goblet_squat.webp', anatomi: null },
                'db_rdl_to_high_pull': { form: 'assets/exercises/db_rdl_to_high_pull.webp', anatomi: null },
                'db_lunge_to_curl_press': { form: 'assets/exercises/db_lunge_to_curl_press.webp', anatomi: null },
                'bw_inchworm_to_pushup': { form: 'assets/exercises/bw_inchworm_to_pushup.webp', anatomi: null },
                'db_gorilla_row_to_clean': { form: 'assets/exercises/db_gorilla_row_to_clean.webp', anatomi: null },
                'db_floor_press_to_bridge': { form: 'assets/exercises/db_floor_press_to_bridge.webp', anatomi: null },
                'db_step_back_lunge_to_knee_drive': { form: 'assets/exercises/db_step_back_lunge_to_knee_drive.webp', anatomi: null },
                'db_pullover_to_halo': { form: 'assets/exercises/db_pullover_to_halo.webp', anatomi: null },
                'db_seesaw_lunge': { form: 'assets/exercises/db_seesaw_lunge.webp', anatomi: null },
                'db_rotational_lunge_chop': { form: 'assets/exercises/db_rotational_lunge_chop.webp', anatomi: null },
                'db_rotational_gorilla_row': { form: 'assets/exercises/db_rotational_gorilla_row.webp', anatomi: null },
                'db_single_arm_rear_delt_row': { form: 'assets/exercises/db_single_arm_rear_delt_row.gif', anatomi: null },
                'db_rear_delt_fly': { form: 'assets/exercises/db_rear_delt_fly.gif', anatomi: null },
                'db_high_pull_cuban_rotation': { form: 'assets/exercises/db_high_pull_cuban_rotation.gif', anatomi: null },
                'db_dumbbell_shrug_burnout': { form: 'assets/exercises/db_dumbbell_shrug_burnout.webp', anatomi: null },
                'db_quadruped_external_rotation': { form: 'assets/exercises/db_quadruped_external_rotation.webp', anatomi: null },
                'bw_jumping_jack': { form: 'assets/exercises/bw_jumping_jack.gif', anatomi: null },
                'bw_high_knees': { form: 'assets/exercises/bw_high_knees.webp', anatomi: null },
                'bw_jump_rope': { form: 'assets/exercises/bw_jump_rope.webp', anatomi: null },
                'bw_skater_jumps': { form: 'assets/exercises/bw_skater_jumps.webp', anatomi: null },
                'bw_plank_jacks': { form: 'assets/exercises/bw_plank_jacks.webp', anatomi: null },
                'bw_squat_thrust': { form: 'assets/exercises/bw_squat_thrust.webp', anatomi: null },
                'bw_lateral_shuffle': { form: 'assets/exercises/bw_lateral_shuffle.webp', anatomi: null },
                'db_glute_bridge_chest_press': { form: 'assets/opengym/stills/7994.webp', anatomi: null },
                'mach_decline_cable_press': { form: 'assets/exercises/mach_decline_cable_press.gif', anatomi: null },
                'mach_single_arm_decline_cable_fly': { form: 'assets/exercises/mach_single_arm_decline_cable_fly.gif', anatomi: null },
                'mach_decline_chest_press': { form: 'assets/opengym/stills/1300.webp', anatomi: null },
                'bw_dead_bug': { form: 'assets/opengym/stills/0276.webp', anatomi: null },
                'bw_bicycle_crunch': { form: 'assets/opengym/stills/0443.webp', anatomi: null },
                'bw_reverse_crunch': { form: 'assets/opengym/stills/0872.webp', anatomi: null },
                'bw_crunch': { form: 'assets/opengym/stills/0274.webp', anatomi: null },
                'bw_heel_touches': { form: 'assets/opengym/stills/0006.webp', anatomi: null },
                'bw_side_plank': { form: 'assets/opengym/stills/0705.webp', anatomi: null },
                'bw_v_up': { form: 'assets/opengym/stills/0507.webp', anatomi: null },
                'bw_knee_touch_crunch': { form: 'assets/opengym/stills/3640.webp', anatomi: null },
                'bw_tuck_crunch': { form: 'assets/opengym/stills/0871.webp', anatomi: null },
                'bw_cross_body_crunch': { form: 'assets/opengym/stills/0262.webp', anatomi: null },
                'bw_seated_leg_overs': { form: 'assets/opengym/stills/bw_seated_leg_overs.webp', anatomi: null },
                'bw_seated_oblique_knee_tucks': { form: 'assets/opengym/stills/bw_seated_oblique_knee_tucks.webp', anatomi: null },
                'db_dead_bug': { form: 'assets/opengym/stills/db_dead_bug.webp', anatomi: null },
                'db_alternating_twist_situp': { form: 'assets/opengym/stills/4251.webp', anatomi: null },
                'db_bear_plank_pull_walkout': { form: 'assets/opengym/stills/db_bear_plank_pull_walkout.webp', anatomi: null },
                'db_single_arm_straight_leg_toe_touch': { form: 'assets/opengym/stills/db_single_arm_straight_leg_toe_touch.webp', anatomi: null },
                'db_cross_toe_touch': { form: 'assets/opengym/stills/db_cross_toe_touch.webp', anatomi: null },
                'db_toe_touch_crunch': { form: 'assets/opengym/stills/db_toe_touch_crunch.webp', anatomi: null },
                'db_plank_pass_through': { form: 'assets/opengym/stills/5497.webp', anatomi: null },
                'db_jackknife_toe_reach': { form: 'assets/opengym/stills/db_jackknife_toe_reach.webp', anatomi: null },
                'db_alt_dumbbell_swing': { form: 'assets/exercises/db_alt_dumbbell_swing.gif', anatomi: null },
                'db_front_squat_knee_drive': { form: 'assets/exercises/db_front_squat_knee_drive.gif', anatomi: null },
                'db_reverse_lunge_overhead_arc': { form: 'assets/exercises/db_reverse_lunge_overhead_arc.gif', anatomi: null },
                'db_hang_clean_to_squat': { form: 'assets/exercises/db_hang_clean_to_squat.gif', anatomi: null },
                'db_reverse_lunge_bicep_curl': { form: 'assets/exercises/db_reverse_lunge_bicep_curl.gif', anatomi: null },
                'db_split_clean_push_press': { form: 'assets/exercises/db_split_clean_push_press.gif', anatomi: null },
                'half_kneeling_plate_press': { form: 'assets/exercises/half_kneeling_plate_press.gif?v=8', anatomi: null },
                'kneeling_plate_twist': { form: 'assets/exercises/kneeling_plate_twist.gif?v=8', anatomi: null }
            };
        window.guideLibrary = guideLibrary;
        window.exerciseGuideMap = exerciseGuideMap;

        function renderExercisePositionsHtml(exInput, uniquePrefix = '', defaultCollapsed = false) {
            if (!exInput) return '';
            const ex = (typeof EXERCISES_DB !== 'undefined' && Array.isArray(EXERCISES_DB)) 
                ? (EXERCISES_DB.find(e => e.id === exInput.id) || exInput)
                : exInput;

            if (!ex.positions || !Array.isArray(ex.positions) || ex.positions.length === 0) {
                return '';
            }

            const isComplex = !!ex.isComplex;
            const badgeType = isComplex ? 'pos-badge-complex' : 'pos-badge-standard';

            const collapseId = `posGuide_${uniquePrefix}_${ex.id}`.replace(/[^a-zA-Z0-9_-]/g, '_');

            const badgeStyles = {
                setup: { bg: 'rgba(56, 189, 248, 0.15)', text: '#7DD3FC', border: 'rgba(56, 189, 248, 0.35)' },
                action: { bg: 'rgba(245, 158, 11, 0.15)', text: '#FDE68A', border: 'rgba(245, 158, 11, 0.35)' },
                trans: { bg: 'rgba(236, 72, 153, 0.15)', text: '#F9A8D4', border: 'rgba(236, 72, 153, 0.35)' },
                finish: { bg: 'rgba(16, 185, 129, 0.15)', text: '#6EE7B7', border: 'rgba(16, 185, 129, 0.35)' }
            };

            const stepsHtml = ex.positions.map((p) => {
                const style = badgeStyles[p.badge] || badgeStyles.setup;
                return `
                    <div class="pos-step-card">
                        <div class="pos-step-header" style="background:${style.bg}; border-color:${style.border}; color:${style.text};">
                            <span>${escapeHTML(p.phase)}</span>
                        </div>
                        <div class="pos-step-desc">
                            ${escapeHTML(p.desc)}
                        </div>
                    </div>
                `;
            }).join('');

            // Egzersize ait gerçek fotoğraf kılavuzunu al
            const activeGuideMap = (typeof window !== 'undefined' && window.exerciseGuideMap) 
                ? window.exerciseGuideMap 
                : (typeof exerciseGuideMap !== 'undefined' ? exerciseGuideMap : {});
            const exactPhoto = (activeGuideMap && activeGuideMap[ex.id]) || (exerciseGuideMap && exerciseGuideMap[ex.id]) || null;

            const diagramPath = ex.diagram || null;
            // Öncelik: Gerçek fotoğraf rehberi; fotoğraf yoksa vektörel diyagram
            const visualSrc = (exactPhoto && exactPhoto.form) ? exactPhoto.form : diagramPath;
            const isSvgDiagram = !!(visualSrc && visualSrc.toLowerCase().endsWith('.svg'));
            const hasVisual = !!visualSrc;
            const hasAnatomy = !!(exactPhoto && exactPhoto.anatomi);
            const hasPhotoGuide = !!(exactPhoto && exactPhoto.form && ex.id !== 'db_hammer_curl');

            const extraInfoId = `extra_info_${collapseId}`;
            const extraInfoHtml = `
                <div class="pos-extra-info-container">
                    <button type="button" class="btn-toggle-pos-info" onclick="event.stopPropagation(); togglePosExtraInfo('${extraInfoId}')" id="btn_${extraInfoId}">
                        <span>Kas Grupları &amp; Form İpuçları</span>
                        <span class="pos-info-arrow" id="arrow_${extraInfoId}">Göster</span>
                    </button>
                    <div class="pos-extra-info-body" id="body_${extraInfoId}" style="display:none; margin-top:8px;">
                        <div style="border-top:1px solid rgba(255,255,255,0.06); padding:8px 0; margin-bottom:4px;">
                            <div style="font-size:10.5px; font-weight:700; color:#94A3B8; text-transform:uppercase; margin-bottom:5px;">Çalıştırılan Kas Grupları</div>
                            <div style="display:flex; flex-wrap:wrap; gap:5px;">
                                ${(ex.primaryMuscles || []).map(m => `<span style="background:rgba(139,92,246,0.18); color:#DDD6FE; border:1px solid rgba(167,139,250,0.3); padding:2px 8px; border-radius:999px; font-size:10.5px; font-weight:700;">${(typeof STUDIO_REGION_MAP !== 'undefined' && STUDIO_REGION_MAP[m] ? STUDIO_REGION_MAP[m].name : m)}</span>`).join('')}
                                ${(ex.secondaryMuscles || []).map(m => `<span style="background:rgba(255,255,255,0.05); color:#94A3B8; border:1px solid rgba(255,255,255,0.1); padding:2px 8px; border-radius:999px; font-size:10.5px; font-weight:600;">${(typeof STUDIO_REGION_MAP !== 'undefined' && STUDIO_REGION_MAP[m] ? STUDIO_REGION_MAP[m].name : m)}</span>`).join('')}
                            </div>
                        </div>
                        ${ex.cue ? `
                            <div style="font-size:11.5px; color:#CBD5E1; border-top:1px solid rgba(255,255,255,0.06); padding:7px 0; line-height:1.4;">
                                <strong>Form Notu:</strong> ${escapeHTML(ex.cue)}
                            </div>
                        ` : ''}
                    </div>
                </div>
            `;

            let formVisualHtml = '';
            if (hasVisual) {
                const visualTitle = isSvgDiagram ? `${escapeHTML(ex.name)} - Form Diyagramı` : `${escapeHTML(ex.name)} - Form Rehberi`;
                const scrollText = isSvgDiagram ? 'Diyagramı sağa/sola kaydırarak inceleyin' : 'Adımları yakından incelemek için sağa/sola kaydırın';
                formVisualHtml = `
                    <div class="pos-diagram-wrap" id="wrap_form_${collapseId}">
                        <div class="pos-diagram-toolbar">
                            <button type="button" class="btn-diagram-tool btn-scroll-toggle" onclick="event.stopPropagation(); toggleDiagramScroll('wrap_form_${collapseId}')" title="Genişlet ve kaydırarak incele">
                                <span class="tool-text">Büyüt</span>
                            </button>
                            <button type="button" class="btn-diagram-tool" onclick="event.stopPropagation(); openImageLightbox(decodeURIComponent('${encodeURIComponent(visualSrc)}'), decodeURIComponent('${encodeURIComponent(visualTitle)}'))" title="Tam ekran mod">
                                <span class="tool-text">Tam Ekran</span>
                            </button>
                            <button type="button" class="btn-diagram-tool btn-report-bug" onclick="event.stopPropagation(); openExerciseBugReportModal(decodeURIComponent('${encodeURIComponent(ex.id)}'), decodeURIComponent('${encodeURIComponent(ex.name || '')}'), decodeURIComponent('${encodeURIComponent(visualSrc || '')}'), decodeURIComponent('${encodeURIComponent(ex.equipment || '')}'), decodeURIComponent('${encodeURIComponent(ex.muscle || '')}'))" title="Görsel veya hareket hatalıysa bildir">
                                <span class="tool-text">Hata Bildir</span>
                            </button>
                        </div>
                        <div class="pos-diagram-img-box" onclick="event.stopPropagation(); openImageLightbox(decodeURIComponent('${encodeURIComponent(visualSrc)}'), decodeURIComponent('${encodeURIComponent(visualTitle)}'))">
                            <img src="${visualSrc}" alt="${visualTitle}" class="pos-diagram-img" loading="lazy">
                            <div class="pos-diagram-zoom-hint">Dokun: Büyüt</div>
                        </div>
                        <div class="pos-diagram-scroll-indicator">
                            ${scrollText}
                        </div>
                    </div>
                    ${extraInfoHtml}
                `;
            } else {
                formVisualHtml = extraInfoHtml;
            }

            let anatomiVisualHtml = '';
            if (hasAnatomy) {
                anatomiVisualHtml = `
                    <div class="pos-diagram-wrap" id="wrap_anatomi_${collapseId}">
                        <div class="pos-diagram-toolbar">
                            <button type="button" class="btn-diagram-tool btn-scroll-toggle" onclick="event.stopPropagation(); toggleDiagramScroll('wrap_anatomi_${collapseId}')" title="Genişlet ve incele">
                                <span class="tool-text">Büyüt</span>
                            </button>
                            <button type="button" class="btn-diagram-tool" onclick="event.stopPropagation(); openImageLightbox(decodeURIComponent('${encodeURIComponent(exactPhoto.anatomi)}'), decodeURIComponent('${encodeURIComponent((ex.name || '') + ' - Hedef Kas Anatomisi')}'))" title="Tam ekran mod">
                                <span class="tool-text">Tam Ekran</span>
                            </button>
                        </div>
                        <div class="pos-diagram-img-box" onclick="event.stopPropagation(); openImageLightbox(decodeURIComponent('${encodeURIComponent(exactPhoto.anatomi)}'), decodeURIComponent('${encodeURIComponent((ex.name || '') + ' - Hedef Kas Anatomisi')}'))">
                            <img src="${exactPhoto.anatomi}" alt="${escapeHTML(ex.name)} Hedef Kaslar" class="pos-diagram-img" loading="lazy">
                            <div class="pos-diagram-zoom-hint">Dokun: Büyüt</div>
                        </div>
                        <div class="pos-diagram-scroll-indicator">
                            Kas gruplarını incelemek için sağa/sola kaydırın
                        </div>
                    </div>
                `;
            } else {
                anatomiVisualHtml = `
                    <div style="border-radius:8px; padding:12px; text-align:center; color:#94A3B8; font-size:12px;">
                        <strong>Hedef Kas Grubu:</strong> <span style="color:#E2E8F0; font-weight:700;">${escapeHTML(ex.muscle || '')}</span>
                    </div>
                `;
            }

            const openGymMedia = (typeof window !== 'undefined' && window.OPENGYM_GLOBAL_CATALOG && window.OPENGYM_GLOBAL_CATALOG[ex.id]) ? window.OPENGYM_GLOBAL_CATALOG[ex.id] : null;
            const hasOpenGym = !!openGymMedia;

            const contentClass = defaultCollapsed ? 'pos-guide-content collapsed' : 'pos-guide-content';
            const btnText = defaultCollapsed ? 'Göster' : 'Gizle';

            return `
                <div class="pos-guide-wrapper">
                    <div class="pos-guide-header" onclick="event.stopPropagation(); togglePosGuide('${collapseId}')" style="padding:6px 10px;">
                        <span class="pos-type-badge ${badgeType}" style="padding:2px 6px; font-size:11px; color:#94A3B8; background:transparent; border:none;">Form Kılavuzu</span>
                        <button type="button" class="btn-toggle-guide" id="btn_${collapseId}" onclick="event.stopPropagation(); togglePosGuide('${collapseId}')" style="padding:3px 8px; font-size:11.5px; color:#A78BFA;">
                            <span id="icon_${collapseId}">${btnText}</span>
                        </button>
                    </div>
                    <div class="${contentClass}" id="${collapseId}">
                        <div class="guide-toggle-tabs" style="display:flex; justify-content:center; gap:6px; padding:4px;">
                            ${hasOpenGym ? `
                                <button type="button" class="btn-guide-tab active" id="tab_btn_animasyon_${collapseId}" onclick="event.stopPropagation(); switchGuideTab('${collapseId}', 'animasyon')" title="Canlı Hareket Animasyonu" style="padding:5px 12px; font-size:12px; font-weight:700;">
                                    Animasyon
                                </button>
                            ` : ''}
                            ${hasVisual ? `
                                <button type="button" class="btn-guide-tab ${!hasOpenGym ? 'active' : ''}" id="tab_btn_form_${collapseId}" onclick="event.stopPropagation(); switchGuideTab('${collapseId}', 'form')" title="${isSvgDiagram ? 'Form Diyagramı' : 'Form Rehberi'}" style="padding:5px 12px; font-size:12px; font-weight:700;">
                                    ${isSvgDiagram ? 'Diyagram' : (hasOpenGym ? 'Fotoğraf' : 'Form')}
                                </button>
                            ` : ''}
                            <button type="button" class="btn-guide-tab ${(!hasOpenGym && !hasVisual) ? 'active' : ''}" id="tab_btn_anatomi_${collapseId}" onclick="event.stopPropagation(); switchGuideTab('${collapseId}', 'anatomi')" title="Çalışan Kaslar" style="padding:5px 12px; font-size:12px; font-weight:700;">
                                Kaslar
                            </button>
                            <button type="button" class="btn-guide-tab" id="tab_btn_adimlar_${collapseId}" onclick="event.stopPropagation(); switchGuideTab('${collapseId}', 'adimlar')" title="Adım Adım Talimatlar" style="padding:5px 12px; font-size:12px; font-weight:700;">
                                Adımlar
                            </button>
                        </div>

                        ${hasOpenGym ? `
                            <!-- PANEL 0: OPENGYM ANIMATION -->
                            <div class="guide-tab-panel active" id="panel_animasyon_${collapseId}">
                                <div class="pos-diagram-wrap" id="wrap_anim_${collapseId}" style="position:relative; background:#0E0B1F; border-radius:12px; overflow:hidden; border:1px solid rgba(255,255,255,0.08); padding:4px;">
                                    <div class="pos-diagram-toolbar">
                                        <button type="button" class="btn-diagram-tool" onclick="event.stopPropagation(); openImageLightbox(decodeURIComponent('${encodeURIComponent(openGymMedia.clip)}'), decodeURIComponent('${encodeURIComponent((ex.name || '') + ' - Canlı Animasyon')}'))" title="Tam ekran oynat">
                                            <span class="tool-text">Tam Ekran</span>
                                        </button>
                                        ${hasPhotoGuide ? `
                                            <button type="button" class="btn-diagram-tool" onclick="event.stopPropagation(); switchGuideTab('${collapseId}', 'form')" title="Fotoğraf rehberine bak">
                                                <span class="tool-text">Fotoğrafa Geç</span>
                                            </button>
                                        ` : ''}
                                    </div>
                                    <div class="pos-animation-stage" style="cursor:pointer;" onclick="event.stopPropagation(); openImageLightbox(decodeURIComponent('${encodeURIComponent(openGymMedia.clip)}'), decodeURIComponent('${encodeURIComponent((ex.name || '') + ' - Canlı Animasyon')}'))">
                                        <video class="pos-animation-video" src="${openGymMedia.clip}" poster="${openGymMedia.still}" autoplay loop muted playsinline onerror="this.style.display='none'; const st=document.getElementById('still_fallback_${collapseId}'); if(st) st.style.display='block';"></video>
                                        <img id="still_fallback_${collapseId}" src="${openGymMedia.still}" alt="${escapeHTML(ex.name)}" style="display:none; width:auto; max-width:100%; height:auto; max-height:260px; object-fit:contain; margin:auto;">
                                    </div>
                                </div>
                                ${extraInfoHtml}
                            </div>
                        ` : ''}

                        <!-- PANEL 1: FORM PHOTO / VECTOR -->
                        <div class="guide-tab-panel ${!hasOpenGym ? 'active' : ''}" id="panel_form_${collapseId}">
                            ${formVisualHtml}
                        </div>

                        <!-- PANEL 2: ANATOMY PHOTO -->
                        <div class="guide-tab-panel" id="panel_anatomi_${collapseId}">
                            ${anatomiVisualHtml}
                        </div>

                        <!-- PANEL 3: STEP-BY-STEP CARDS -->
                        <div class="guide-tab-panel" id="panel_adimlar_${collapseId}">
                            <div class="pos-steps-grid cols-${ex.positions.length}">
                                ${stepsHtml}
                            </div>
                        </div>
                    </div>
                </div>
            `;
        }

        function openExerciseQuickInfoModal(exId) {
            const ex = (typeof EXERCISES_DB !== 'undefined' && Array.isArray(EXERCISES_DB) ? EXERCISES_DB.find(e => e.id === exId) : null)
                || (currentGeneratedWorkout && Array.isArray(currentGeneratedWorkout.exercises) ? currentGeneratedWorkout.exercises.find(e => e.id === exId) : null);
            if (!ex) return;

            const equipLabels = {
                dumbbell: 'Dambıl',
                bench: 'Sehpa',
                kettlebell: 'Kettlebell',
                barbell: 'Bar',
                plate: 'Plaka',
                pullup_bar: 'Barfiks Barı',
                dips_bar: 'Dips Barı',
                machine: 'Makine/Kablo',
                mini_band: 'Kısa Bant',
                resistance_band: 'Uzun Bant',
                bodyweight: 'Vücut Ağırlığı'
            };
            const anatomy = getExerciseAnatomy(ex);
            const equipText = (typeof formatExerciseEquipmentText === 'function' ? formatExerciseEquipmentText(ex) : '') || equipLabels[ex.equipment] || ex.equipment || '';
            const primaryText = anatomy.primary || ex.muscle || '';
            const secondaryText = anatomy.secondary || '';

            let overlay = document.getElementById('wkExQuickInfoModalOverlay');
            if (!overlay) {
                overlay = document.createElement('div');
                overlay.id = 'wkExQuickInfoModalOverlay';
                overlay.className = 'wk-info-modal-overlay';
                overlay.onclick = function(e) {
                    if (e.target === overlay) closeExerciseQuickInfoModal();
                };
                document.body.appendChild(overlay);
            }

            const smallInfoSvgQuick = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#94A3B8" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>`;
            overlay.innerHTML = `
                <div class="wk-info-modal-box">
                    <div class="wk-info-modal-header">
                        <div style="display:flex; align-items:center; gap:7px; min-width:0;">
                            ${smallInfoSvgQuick}
                            <strong style="font-size:14px; font-weight:800; color:#FFFFFF; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${escapeHTML(ex.name)}</strong>
                        </div>
                        <button type="button" class="wk-info-modal-close" onclick="closeExerciseQuickInfoModal()" aria-label="Kapat">✕</button>
                    </div>
                    <div class="wk-info-modal-body" style="display:flex; flex-direction:column; gap:8px;">
                        <div style="display:flex; flex-wrap:wrap; gap:6px; font-size:12px; color:#CBD5E1;">
                            <span>${escapeHTML(equipText)}</span>
                            <span style="color:#64748B;">•</span>
                            <span style="color:#DDD6FE; font-weight:700;">${escapeHTML(primaryText)}</span>
                            ${secondaryText ? `<span style="color:#64748B;">•</span><span style="color:#94A3B8;">${escapeHTML(secondaryText)}</span>` : ''}
                        </div>
                        ${ex.cue ? `
                            <div style="border-top:1px solid rgba(255,255,255,0.06); padding-top:8px; font-size:12px; color:#CBD5E1; line-height:1.45;">
                                <strong>Altın Kural:</strong> ${escapeHTML(ex.cue)}
                            </div>
                        ` : ''}
                        <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; margin-top:4px; padding-top:8px; border-top:1px solid rgba(255,255,255,0.06); flex-wrap:wrap;">
                            <div style="display:flex; gap:6px;">
                                <button type="button" class="wk-chip-action" style="padding:5px 10px; font-size:11px;" onclick="closeExerciseQuickInfoModal(); openExerciseDetailModal('${ex.id}')">
                                    Tam Rehber
                                </button>
                                <button type="button" class="wk-chip-action" style="padding:5px 10px; font-size:11px; color:#94A3B8;" onclick="closeExerciseQuickInfoModal(); toggleExerciseExclusionAndRefresh('${ex.id}')">
                                    ${(typeof isExerciseExcluded === 'function' && isExerciseExcluded(ex.id)) ? 'Havuza Geri Al' : 'Havuzdan Gizle'}
                                </button>
                            </div>
                            <button type="button" class="btn-report-mini" style="padding:5px 10px; font-size:11px; height:auto;" onclick="closeExerciseQuickInfoModal(); openExerciseBugReportModal(decodeURIComponent('${encodeURIComponent(ex.id)}'), decodeURIComponent('${encodeURIComponent(ex.name || '')}'), '', decodeURIComponent('${encodeURIComponent(ex.equipment || '')}'), decodeURIComponent('${encodeURIComponent(ex.muscle || '')}'), 'Kütüphane')">
                                Bildir
                            </button>
                        </div>
                    </div>
                </div>
            `;
            overlay.style.display = 'flex';
        }
        window.openExerciseQuickInfoModal = openExerciseQuickInfoModal;

        function closeExerciseQuickInfoModal() {
            const overlay = document.getElementById('wkExQuickInfoModalOverlay');
            if (overlay) overlay.style.display = 'none';
        }
        window.closeExerciseQuickInfoModal = closeExerciseQuickInfoModal;

        function renderSingleExerciseCard(ex, label, scheme, weights, scope = 'generated') {
            return `
                <div class="ex-card wk-drawer-clean-card" id="card_${ex.id}">
                    ${renderExercisePositionsHtml(ex, `${scope}_${label}`, false)}

                    <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap; margin-top:8px; padding-top:8px; border-top:1px solid rgba(255,255,255,0.06);">
                        <button type="button" class="btn-swap-ex" style="color:#FCA5A5; border-color:rgba(239,68,68,0.28); background:#121024; padding:6px 12px; font-size:11.5px;" onclick="removeExerciseFromWorkout('${ex.id}', '${scope}')">
                            Kaldır
                        </button>
                        <button type="button" class="btn-swap-ex" style="color:#E2E8F0; border-color:rgba(167,139,250,0.25); background:#121024; padding:6px 14px; font-size:11.5px;" onclick="openAlternativeModal('${ex.id}', '${scope}')">
                            Değiştir
                        </button>
                    </div>
                </div>
            `;
        }

        // ==================== EXERCISE PICKER & ALTERNATIVE MODAL LOGIC ====================
        const PICKER_MUSCLE_GROUPS = [
            { key: 'chest', name: 'Göğüs', icon: '', category: 'push' },
            { key: 'back', name: 'Sırt & Kanat', icon: '', category: 'pull' },
            { key: 'shoulders', name: 'Omuz', icon: '', category: 'push' },
            { key: 'quads', name: 'Ön Bacak (Quad)', icon: '', category: 'legs_quad' },
            { key: 'hamstrings', name: 'Arka Bacak (Hamstring)', icon: '', category: 'legs_hinge' },
            { key: 'glutes', name: 'Kalça (Glute)', icon: '', category: 'legs_hinge' },
            { key: 'biceps', name: 'Biceps (Pazı)', icon: '', category: 'pull' },
            { key: 'triceps', name: 'Triceps (Arka Kol)', icon: '', category: 'push' },
            { key: 'core', name: 'Karın & Core', icon: '', category: 'core' },
            { key: 'calves', name: 'Kalf & Alt Bacak', icon: '', category: 'legs' }
        ];

        const EQUIP_LABELS = {
            dumbbell: { label: 'Dambıl', icon: '' },
            bench: { label: 'Sehpa', icon: '' },
            kettlebell: { label: 'Kettlebell', icon: '' },
            barbell: { label: 'Bar', icon: '' },
            plate: { label: 'Plaka', icon: '' },
            pullup_bar: { label: 'Barfiks Barı', icon: '' },
            dips_bar: { label: 'Dips Barı', icon: '' },
            machine: { label: 'Makine/Kablo', icon: '' },
            mini_band: { label: 'Kısa Bant', icon: '' },
            resistance_band: { label: 'Uzun Bant', icon: '' },
            bodyweight: { label: 'Vücut Ağırlığı', icon: '' }
        };

        let pickerContext = {
            mode: 'replace', // 'replace' or 'add'
            targetExId: null,
            scope: 'studio', // 'studio', 'day_schedule', 'generated', 'active'
            studioIndex: null,
            dayIdx: null,
            scheduleExIndex: null,
            currentTab: 'same_muscle', // 'same_muscle', 'other_muscle', 'catalog'
            sameEquipFilter: 'all',
            otherSelectedMuscle: 'chest',
            categoryFilter: 'all',
            searchQuery: ''
        };

        function showToast(msg, type = 'success') {
            const oldToast = document.getElementById('appGlobalToast');
            if (oldToast) oldToast.remove();
            if (typeof window.pushAppNotification === 'function') {
                window.pushAppNotification(msg, type);
            }
        }
        window.showToast = showToast;

        function openStudioExerciseAlternativeModal(studioIndex) {
            const item = customRoutineState.exercises[studioIndex];
            if (!item) return;
            const currentEx = EXERCISES_DB.find(e => e.id === item.exId);
            if (!currentEx) return;

            const primaryM = (currentEx.primaryMuscles && currentEx.primaryMuscles[0]) || 'chest';

            pickerContext = {
                mode: 'replace',
                targetExId: currentEx.id,
                scope: 'studio',
                studioIndex: studioIndex,
                dayIdx: null,
                scheduleExIndex: null,
                currentTab: 'same_muscle',
                sameEquipFilter: 'all',
                reasonFilter: 'all',
                otherSelectedMuscle: primaryM,
                categoryFilter: 'all',
                searchQuery: ''
            };

            setupAlternativeModalUI(currentEx);
            document.getElementById('exercisePickerModal').classList.add('active');
        }

        // ==================== GEMINI AI BIOMECHANICAL COACH ENGINE ====================

        function isCurrentUserAdmin() {
            const user = typeof getActiveUser === 'function' ? getActiveUser() : null;
            return !!(user && user.role === 'admin');
        }

        let _inMemorySystemAiKey = '';
        let _inMemorySystemAiKeyUid = '';
        if (typeof window !== 'undefined') {
            window.setSystemAiKeyMemoryOnly = function(plainKey) {
                const uid = typeof getActiveUserId === 'function' ? (getActiveUserId() || '') : '';
                _inMemorySystemAiKey = String(plainKey || '').trim();
                _inMemorySystemAiKeyUid = _inMemorySystemAiKey ? uid : '';
            };
            window.clearInMemoryGeminiApiKey = function() {
                _inMemorySystemAiKey = '';
                _inMemorySystemAiKeyUid = '';
            };
        }

        function getLocalGeminiStorageKeyForUser() {
            const uid = typeof getActiveUserId === 'function' ? getActiveUserId() : '';
            return uid ? `${GEMINI_API_STORAGE_KEY}_${uid}` : GEMINI_API_STORAGE_KEY;
        }

        function getGeminiApiKey() {
            const uid = typeof getActiveUserId === 'function' ? (getActiveUserId() || '') : '';
            if (!uid) return '';
            const codec = (typeof window !== 'undefined' && window.CelikVaultCodec) ? window.CelikVaultCodec : null;
            const baseVaultKey = codec ? codec.SYSTEM_AI_VAULT_KEY : 'celik_kodu_sealed_ai_vault';
            const scopedVaultKey = `${baseVaultKey}_${uid}`;

            try {
                const scopedPlain = (localStorage.getItem(getLocalGeminiStorageKeyForUser()) || '').trim();
                if (scopedPlain) {
                    _inMemorySystemAiKey = scopedPlain;
                    _inMemorySystemAiKeyUid = uid;
                    return scopedPlain;
                }

                const rawScopedVault = localStorage.getItem(scopedVaultKey);
                if (rawScopedVault) {
                    const parsed = JSON.parse(rawScopedVault);
                    if (parsed && parsed.sealedAiKey && codec) {
                        const unsealed = codec.unsealSystemAiKey(parsed.sealedAiKey);
                        if (unsealed) {
                            _inMemorySystemAiKey = unsealed.trim();
                            _inMemorySystemAiKeyUid = uid;
                            return _inMemorySystemAiKey;
                        }
                    }
                }

                const rawSharedVault = localStorage.getItem(baseVaultKey);
                if (rawSharedVault) {
                    const parsed = JSON.parse(rawSharedVault);
                    if (parsed && parsed.masterCatalogMeta && codec && typeof codec.applyMasterCatalogMeta === 'function') {
                        codec.applyMasterCatalogMeta(parsed.masterCatalogMeta);
                    }
                    if (uid === 'usr_admin' && parsed && parsed.sealedAiKey && codec) {
                        const unsealed = codec.unsealSystemAiKey(parsed.sealedAiKey);
                        if (unsealed) {
                            _inMemorySystemAiKey = unsealed.trim();
                            _inMemorySystemAiKeyUid = uid;
                            return _inMemorySystemAiKey;
                        }
                    }
                }

                if (uid === 'usr_admin') {
                    const sharedPlain = (localStorage.getItem(GEMINI_API_STORAGE_KEY) || '').trim();
                    if (sharedPlain) {
                        _inMemorySystemAiKey = sharedPlain;
                        _inMemorySystemAiKeyUid = uid;
                        return sharedPlain;
                    }
                }
            } catch {}

            return (_inMemorySystemAiKeyUid === uid && _inMemorySystemAiKey) ? _inMemorySystemAiKey : '';
        }

        async function fastFetchCloudAiConfig() {
            return getGeminiApiKey() || '';
        }

        function setGeminiApiKey(key, _syncCloud = false) {
            const cleanKey = (key || '').trim();
            const uid = typeof getActiveUserId === 'function' ? (getActiveUserId() || '') : '';
            const codec = (typeof window !== 'undefined' && window.CelikVaultCodec) ? window.CelikVaultCodec : null;
            const baseVaultKey = codec ? codec.SYSTEM_AI_VAULT_KEY : 'celik_kodu_sealed_ai_vault';
            const scopedVaultKey = uid ? `${baseVaultKey}_${uid}` : baseVaultKey;
            const scopedPlainKey = getLocalGeminiStorageKeyForUser();
            _inMemorySystemAiKey = cleanKey;
            _inMemorySystemAiKeyUid = cleanKey ? uid : '';

            try {
                if (!cleanKey) {
                    localStorage.removeItem(scopedPlainKey);
                    localStorage.removeItem(scopedVaultKey);
                    if (uid === 'usr_admin') {
                        localStorage.removeItem(GEMINI_API_STORAGE_KEY);
                        localStorage.removeItem(`${GEMINI_API_STORAGE_KEY}_usr_admin`);
                        localStorage.removeItem(baseVaultKey);
                    }
                } else {
                    localStorage.setItem(scopedPlainKey, cleanKey);
                    if (codec) {
                        const sealedObj = JSON.stringify({
                            sealedAiKey: codec.sealSystemAiKey(cleanKey),
                            updatedAt: Date.now()
                        });
                        localStorage.setItem(scopedVaultKey, sealedObj);
                    }
                }
            } catch {}

            updateProfileGeminiStatusUI();
            const curEx = (pickerContext && pickerContext.targetExId) ? EXERCISES_DB.find(e => e.id === pickerContext.targetExId) : null;
            updateGeminiAiModalUI(curEx);
        }

        if (typeof window !== 'undefined' && window._centralAiBridgeAvailable === undefined) {
            window._centralAiBridgeAvailable = null;
        }

        function getCentralAiBridgeBaseTargets() {
            const targets = [];
            try {
                const rawSaved = String(localStorage.getItem('celik_kodu_central_bridge_url') || '').trim().replace(/\/+$/, '');
                const savedCentralUrl = (!rawSaved || /garmin\.kantarci\.io/i.test(rawSaved))
                    ? 'https://celik-kodu.vercel.app'
                    : rawSaved;
                const locOrigin = typeof window !== 'undefined' ? String(window.location.origin || '') : '';
                const locHost = typeof window !== 'undefined' ? String(window.location.hostname || '') : '';
                const locPort = typeof window !== 'undefined' && window.location ? String(window.location.port || '') : '';
                const isLocalBackend = (locHost === 'localhost' || locHost === '127.0.0.1') && (!locPort || locPort === '3000');
                if (isLocalBackend || (locOrigin.startsWith('https://') && locHost !== 'fitness.kantarci.io')) {
                    targets.push('');
                }
                if (savedCentralUrl && /^https:\/\//i.test(savedCentralUrl) && !targets.includes(savedCentralUrl)) {
                    targets.push(savedCentralUrl);
                }
            } catch {}
            return targets;
        }

        function createAiCancelToken() {
            const listeners = [];
            const controller = (typeof AbortController !== 'undefined') ? new AbortController() : null;
            return {
                aborted: false,
                signal: controller ? controller.signal : undefined,
                onAbort(fn) {
                    if (typeof fn !== 'function') return () => {};
                    if (this.aborted) {
                        try { fn(); } catch {}
                        return () => {};
                    }
                    listeners.push(fn);
                    return () => {
                        const idx = listeners.indexOf(fn);
                        if (idx > -1) listeners.splice(idx, 1);
                    };
                },
                abort() {
                    if (this.aborted) return;
                    this.aborted = true;
                    if (controller) {
                        try { controller.abort(); } catch {}
                    }
                    while (listeners.length > 0) {
                        const fn = listeners.shift();
                        try { fn(); } catch {}
                    }
                }
            };
        }

        async function fetchWithAiTimeout(url, options = {}, timeoutMs = 8000, cancelToken = null) {
            if (cancelToken && cancelToken.aborted) {
                const err = new Error('ai_cancelled');
                err.isCancelled = true;
                throw err;
            }
            const localCtrl = (typeof AbortController !== 'undefined') ? new AbortController() : null;
            const fetchOpts = Object.assign({}, options);
            if (localCtrl && !fetchOpts.signal) {
                fetchOpts.signal = localCtrl.signal;
            }

            let timerId = null;
            let unsubCancel = null;

            const racePromise = new Promise((_, reject) => {
                if (cancelToken && typeof cancelToken.onAbort === 'function') {
                    unsubCancel = cancelToken.onAbort(() => {
                        if (localCtrl) {
                            try { localCtrl.abort(); } catch {}
                        }
                        const err = new Error('ai_cancelled');
                        err.isCancelled = true;
                        reject(err);
                    });
                }
                if (timeoutMs > 0 && typeof setTimeout === 'function') {
                    timerId = setTimeout(() => {
                        if (localCtrl) {
                            try { localCtrl.abort(); } catch {}
                        }
                        const err = new Error('ai_timeout');
                        err.isTimeout = true;
                        reject(err);
                    }, timeoutMs);
                }
            });

            try {
                return await Promise.race([fetch(url, fetchOpts), racePromise]);
            } catch (err) {
                if (cancelToken && cancelToken.aborted) {
                    const cErr = new Error('ai_cancelled');
                    cErr.isCancelled = true;
                    throw cErr;
                }
                if (err && err.name === 'AbortError' && !err.isTimeout && !err.isCancelled) {
                    const tErr = new Error('ai_timeout');
                    tErr.isTimeout = true;
                    throw tErr;
                }
                throw err;
            } finally {
                if (timerId !== null && typeof clearTimeout === 'function') {
                    clearTimeout(timerId);
                }
                if (typeof unsubCancel === 'function') {
                    unsubCancel();
                }
            }
        }

        function extractGeminiResponseText(data) {
            if (!data || typeof data !== 'object') return '';
            if (typeof data.output_text === 'string' && data.output_text.trim()) {
                return data.output_text.trim();
            }
            if (Array.isArray(data.steps)) {
                const stepTexts = [];
                for (const step of data.steps) {
                    if (!step || step.type !== 'model_output' || !Array.isArray(step.content)) continue;
                    for (const block of step.content) {
                        if (block && !block.thought && (block.type === 'text' || !block.type) && typeof block.text === 'string') {
                            stepTexts.push(block.text);
                        }
                    }
                }
                const joined = stepTexts.join('').trim();
                if (joined) return joined;
            }
            if (Array.isArray(data.outputs)) {
                const outJoined = data.outputs
                    .filter(o => o && !o.thought && typeof o.text === 'string')
                    .map(o => o.text)
                    .join('')
                    .trim();
                if (outJoined) return outJoined;
            }
            const parts = data.candidates && data.candidates[0] && data.candidates[0].content && Array.isArray(data.candidates[0].content.parts)
                ? data.candidates[0].content.parts
                : [];
            return parts
                .filter(p => p && !p.thought && typeof p.text === 'string')
                .map(p => p.text)
                .join('')
                .trim();
        }

        async function checkCentralAiBridgeStatus(force = false) {
            if (!force && typeof window !== 'undefined' && window._centralAiBridgeAvailable !== null) {
                return Boolean(window._centralAiBridgeAvailable);
            }
            if (typeof window !== 'undefined' && window._centralAiBridgeChecking) {
                return Boolean(window._centralAiBridgeAvailable);
            }
            if (typeof fetch !== 'function' || (typeof window !== 'undefined' && window.location && window.location.protocol === 'file:')) {
                if (typeof window !== 'undefined') window._centralAiBridgeAvailable = false;
                return false;
            }
            if (typeof window !== 'undefined') window._centralAiBridgeChecking = true;
            let configured = false;
            try {
                const bases = getCentralAiBridgeBaseTargets();
                for (const base of bases) {
                    try {
                        const resp = await fetchWithAiTimeout(`${base}/api/tredict/ai-status`, { method: 'GET' }, 3500);
                        const ct = String(resp.headers.get('content-type') || '').toLowerCase();
                        if (resp.ok && ct.includes('application/json')) {
                            const data = await resp.json();
                            if (data && data.ok && data.configured === true) {
                                configured = true;
                                break;
                            }
                        }
                    } catch {}
                }
            } finally {
                if (typeof window !== 'undefined') {
                    window._centralAiBridgeChecking = false;
                    window._centralAiBridgeAvailable = configured;
                }
                updateProfileGeminiStatusUI();
            }
            return configured;
        }
        window.checkCentralAiBridgeStatus = checkCentralAiBridgeStatus;

        function openProfileAiKeySettings() {
            if (typeof switchTab === 'function') switchTab('profileTab');
            setTimeout(() => {
                const card = document.getElementById('profileGeminiConfigCard');
                const body = document.getElementById('profileGeminiKeyDrawerBody');
                const toggleBtn = document.getElementById('profileGeminiKeyDrawerToggleBtn');
                const input = document.getElementById('profileGeminiApiKeyInput');
                if (body) body.style.display = 'block';
                if (toggleBtn) {
                    const span = toggleBtn.querySelector('span:last-child');
                    if (span) span.innerText = '▲ Gizle';
                }
                if (card && typeof card.scrollIntoView === 'function') {
                    card.scrollIntoView({ behavior: 'smooth', block: 'center' });
                }
                if (input && typeof input.focus === 'function') {
                    input.focus();
                }
            }, 60);
        }
        window.openProfileAiKeySettings = openProfileAiKeySettings;

        function updateProfileGeminiStatusUI() {
            const badge = document.getElementById('profileGeminiStatusBadge');
            const input = document.getElementById('profileGeminiApiKeyInput');
            const adminControls = document.getElementById('profileGeminiAdminControls');
            const modalEditBtn = document.getElementById('btnEditGeminiKeyModal');
            const key = getGeminiApiKey();

            if (adminControls) {
                adminControls.style.display = 'block';
            }
            if (modalEditBtn) {
                modalEditBtn.style.display = 'inline-block';
            }

            if (input) {
                if (document.activeElement !== input) {
                    input.value = '';
                }
                input.placeholder = key ? '•••••••• (Bu Cihazda Kayıtlı)' : 'Kişisel anahtar (isteğe bağlı)';
            }

            const bridgeKnown = (typeof window !== 'undefined') ? window._centralAiBridgeAvailable : null;
            if (!key && bridgeKnown === null && typeof fetch === 'function') {
                checkCentralAiBridgeStatus(false);
            }

            if (badge) {
                if (key) {
                    badge.innerText = 'Kişisel Yapay Zekâ Aktif';
                    badge.style.background = '#14532D';
                    badge.style.color = '#BBF7D0';
                    badge.style.border = '1px solid rgba(187, 247, 208, 0.35)';
                } else if (bridgeKnown === true) {
                    badge.innerText = 'Bulut Yapay Zekâ Aktif';
                    badge.style.background = '#14532D';
                    badge.style.color = '#BBF7D0';
                    badge.style.border = '1px solid rgba(187, 247, 208, 0.35)';
                } else {
                    badge.innerText = 'Bağlantı Kapalı';
                    badge.style.background = '#451A03';
                    badge.style.color = '#FDE68A';
                    badge.style.border = '1px solid rgba(253, 230, 138, 0.35)';
                }
            }
            if (typeof syncAiCoachContextUI === 'function') syncAiCoachContextUI();
        }

        async function testAndSaveGeminiKeyFromProfile() {
            const input = document.getElementById('profileGeminiApiKeyInput');
            const key = input ? input.value.trim() : '';
            if (!key) {
                if (getGeminiApiKey() && !confirm("Bu cihazdaki kayıtlı kişisel bağlantı anahtarı kaldırılsın mı?")) {
                    return;
                }
                setGeminiApiKey('', false);
                showToast("Kişisel bağlantı anahtarı bu cihazdan temizlendi.");
                return;
            }

            showToast("Bağlantı test ediliyor...");
            try {
                const testResp = await callGeminiAPI("Biyomekanik test mesajı. Tek kelimeyle 'Hazır' de.", "Sen fitness koçusun.", key);
                if (testResp) {
                    setGeminiApiKey(key, false);
                    if (input) input.value = '';
                    showToast("Kişisel bağlantı anahtarı doğrulandı ve yalnızca bu cihaza kaydedildi!");
                }
            } catch (err) {
                alert("Bağlantı Hatası:\n" + (err.message || err));
            }
        }

        async function saveGeminiApiKeyFromModal() {
            const input = document.getElementById('geminiApiKeyModalInput');
            const key = input ? input.value.trim() : '';
            if (!key) {
                alert("Lütfen geçerli bir bağlantı anahtarı girin.");
                return;
            }
            showToast("Bağlantı test ediliyor...");
            try {
                const testResp = await callGeminiAPI("Biyomekanik test mesajı. Tek kelimeyle 'Hazır' de.", "Sen fitness koçusun.", key);
                if (testResp) {
                    setGeminiApiKey(key, false);
                    if (input) input.value = '';
                    showToast("Kişisel bağlantı anahtarı doğrulandı ve yalnızca bu cihaza kaydedildi!");
                    const curEx = (pickerContext && pickerContext.targetExId) ? EXERCISES_DB.find(e => e.id === pickerContext.targetExId) : null;
                    updateGeminiAiModalUI(curEx);
                }
            } catch (err) {
                alert("Bağlantı Hatası:\n" + (err.message || err));
            }
        }

        function editGeminiApiKey() {
            const newKey = prompt("İsteğe bağlı kişisel bağlantı anahtarınızı girin (mevcut anahtarı bu cihazdan silmek için boş bırakın):", "");
            if (newKey !== null) {
                const clean = newKey.trim();
                if (!clean && getGeminiApiKey() && !confirm("Bu cihazdaki mevcut kişisel bağlantı anahtarı silinsin mi?")) {
                    return;
                }
                setGeminiApiKey(clean, false);
                showToast(clean ? "Kişisel anahtar bu cihazda güncellendi!" : "Kişisel anahtar bu cihazdan silindi.");
            }
        }

        function updateGeminiAiModalUI(currentEx) {
            const missingBox = document.getElementById('geminiAiKeyMissingBox');
            const activeBox = document.getElementById('geminiAiActiveBox');
            const modalEditBtn = document.getElementById('btnEditGeminiKeyModal');

            if (modalEditBtn) {
                modalEditBtn.style.display = 'inline-block';
            }
            if (missingBox) missingBox.style.display = 'none';
            if (activeBox) activeBox.style.display = 'block';
        }

        let cachedGeminiWorkingModel = null;

        function buildGeminiInteractionPayload(model, prompt, systemInstruction = '') {
            const isGemini4 = /^gemini-4-/i.test(String(model || ''));
            const payload = {
                model,
                input: String(prompt || ''),
                store: false,
                generation_config: {
                    thinking_level: isGemini4 ? 'low' : 'minimal',
                    max_output_tokens: model === 'gemini-3.1-flash-lite' ? 16384 : 32768
                }
            };
            if (systemInstruction && String(systemInstruction).trim()) {
                payload.system_instruction = String(systemInstruction).trim();
            }
            return payload;
        }

        async function callGeminiAPI(prompt, systemInstruction = '', overrideKey = '', maxTokens = 3500, callOpts = {}) {
            const cancelToken = (callOpts && callOpts.cancelToken) ? callOpts.cancelToken : null;
            const overallTimeoutMs = (callOpts && Number(callOpts.timeoutMs) > 0) ? Number(callOpts.timeoutMs) : 12000;
            const deadline = Date.now() + overallTimeoutMs;

            if (cancelToken && cancelToken.aborted) {
                const err = new Error('ai_cancelled');
                err.isCancelled = true;
                throw err;
            }

            const cleanOverride = String(overrideKey || '').trim();
            const hasPersonalKey = Boolean(getGeminiApiKey());
            const bridgeKnown = (typeof window !== 'undefined') ? window._centralAiBridgeAvailable : null;
            if (!cleanOverride && (!hasPersonalKey || bridgeKnown === true)) {
                let bridgeSucceeded = false;
                try {
                    const bases = getCentralAiBridgeBaseTargets();
                    for (const base of bases) {
                        if (cancelToken && cancelToken.aborted) {
                            const err = new Error('ai_cancelled');
                            err.isCancelled = true;
                            throw err;
                        }
                        const rem = deadline - Date.now();
                        if (rem <= 400) break;
                        const bridgeUrl = `${base}/api/tredict/ai-generate`;
                        const bridgeResp = await fetchWithAiTimeout(bridgeUrl, {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({ prompt, systemInstruction, maxTokens })
                        }, Math.min(9000, Math.max(1500, rem)), cancelToken);
                        const ct = String(bridgeResp.headers.get('content-type') || '').toLowerCase();
                        if (bridgeResp.ok && ct.includes('application/json')) {
                            const bridgeData = await bridgeResp.json();
                            if (bridgeData && bridgeData.ok && bridgeData.text) {
                                if (typeof window !== 'undefined') window._centralAiBridgeAvailable = true;
                                bridgeSucceeded = true;
                                return bridgeData.text;
                            }
                        }
                    }
                } catch (bridgeErr) {
                    if ((bridgeErr && bridgeErr.isCancelled) || (cancelToken && cancelToken.aborted)) {
                        throw bridgeErr;
                    }
                }
                if (!bridgeSucceeded && typeof window !== 'undefined') {
                    window._centralAiBridgeAvailable = false;
                    updateProfileGeminiStatusUI();
                }
            }

            let apiKey = cleanOverride || getGeminiApiKey();
            if (!apiKey) {
                apiKey = await fastFetchCloudAiConfig();
            }
            if (!apiKey) {
                try {
                    if (window.CelikKaraKutu && typeof window.CelikKaraKutu.record === 'function') {
                        window.CelikKaraKutu.record({
                            gate: 'K3',
                            severity: 'error',
                            module: 'Üretici Yapay Zeka',
                            action: 'Koç Analizi Üretimi',
                            inputSummary: 'API Anahtarı Kontrolü',
                            outcome: 'Google Gemini API anahtarı eksik.'
                        });
                    }
                } catch {}
                throw new Error("Google Gemini API anahtarı eksik. Lütfen profilinizden veya modal üzerinden anahtar tanımlayın.");
            }

            const validCached = (cachedGeminiWorkingModel && !/^gemini-(1\.5|2\.0|2\.5|3\.5-flash$|3\.7-flash)/i.test(cachedGeminiWorkingModel))
                ? cachedGeminiWorkingModel
                : null;
            const fastCandidates = [
                validCached,
                'gemini-3.5-flash-lite',
                'gemini-4-hydrogen',
                'gemini-3.1-flash-lite'
            ].filter(Boolean);
            const candidateModels = Array.from(new Set(fastCandidates)).slice(0, 3);

            let lastError = null;

            modelLoop: for (const model of candidateModels) {
                if (cancelToken && cancelToken.aborted) {
                    const err = new Error('ai_cancelled');
                    err.isCancelled = true;
                    throw err;
                }
                const remainingMs = deadline - Date.now();
                if (remainingMs <= 400) {
                    lastError = new Error('Google Gemini zaman aşımına uğradı.');
                    lastError.isTimeout = true;
                    break modelLoop;
                }

                const url = `https://generativelanguage.googleapis.com/v1beta/interactions?key=${encodeURIComponent(apiKey)}`;

                try {
                    const resp = await fetchWithAiTimeout(url, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify(buildGeminiInteractionPayload(model, prompt, systemInstruction))
                    }, Math.min(9500, remainingMs), cancelToken);

                    if (!resp.ok) {
                        const errData = await resp.json().catch(() => ({}));
                        const errMsg = (errData && errData.error && errData.error.message) || resp.statusText;
                        lastError = new Error(`Gemini API (${model}) [${resp.status}]: ${errMsg}`);
                        if (resp.status === 401 || resp.status === 403) {
                            break modelLoop;
                        }
                        if (resp.status === 429 || resp.status === 503) {
                            try {
                                if (window.CelikKaraKutu && typeof window.CelikKaraKutu.record === 'function') {
                                    window.CelikKaraKutu.record({
                                        gate: 'K3',
                                        severity: 'warn',
                                        module: 'Üretici Yapay Zeka',
                                        action: 'Model Yedek Geçişi',
                                        inputSummary: String(model || ''),
                                        outcome: `${model} [${resp.status}] nedeniyle yedek modele geçildi`
                                    });
                                }
                            } catch {}
                        }
                        continue modelLoop;
                    }

                    const data = await resp.json();
                    const text = extractGeminiResponseText(data);
                    if (text) {
                        cachedGeminiWorkingModel = model;
                        try {
                            if (window.CelikKaraKutu && typeof window.CelikKaraKutu.resolveAction === 'function') {
                                window.CelikKaraKutu.resolveAction({ gate: 'K3', module: 'Üretici Yapay Zeka' });
                            }
                        } catch {}
                        return text;
                    }
                    const failedMsg = data && data.status === 'failed' && data.error && data.error.message
                        ? data.error.message
                        : `Gemini boş yanıt döndürdü (${model})`;
                    lastError = new Error(failedMsg);
                } catch (e) {
                    if ((e && e.isCancelled) || (cancelToken && cancelToken.aborted)) {
                        throw e;
                    }
                    lastError = e;
                    if (e && e.isTimeout) {
                        continue modelLoop;
                    }
                }
            }

            const finalErr = lastError || new Error("Gemini API yanıt üretemedi.");
            try {
                if (window.CelikKaraKutu && typeof window.CelikKaraKutu.record === 'function') {
                    window.CelikKaraKutu.record({
                        gate: 'K3',
                        severity: 'error',
                        module: 'Üretici Yapay Zeka',
                        action: 'Koç Analizi Üretimi',
                        inputSummary: `Modeller (${candidateModels.slice(0, 3).join(', ')})`,
                        outcome: String(finalErr.message || finalErr)
                    });
                }
            } catch {}
            throw finalErr;
        }

        function quickAskGemini(reasonType) {
            runGeminiExerciseAlternative(reasonType, '');
        }

        function submitGeminiCustomQuery() {
            const input = document.getElementById('geminiCustomQueryInput');
            const text = input ? input.value.trim() : '';
            if (!text) {
                alert("Lütfen sormak istediğiniz durumu veya sorunuzu yazın.");
                return;
            }
            runGeminiExerciseAlternative('custom', text);
        }

        async function runGeminiExerciseAlternative(reasonType, userCustomText) {
            const resArea = document.getElementById('geminiAiResponseArea');
            const currentEx = pickerContext.targetExId ? EXERCISES_DB.find(e => e.id === pickerContext.targetExId) : null;
            if (!currentEx) {
                alert("Değiştirilecek egzersiz bulunamadı.");
                return;
            }

            if (resArea) {
                resArea.style.display = 'block';
                resArea.innerHTML = `
                    <div style="text-align:center; padding:24px 14px; background:#F8FAFC; border-radius:8px; border:1px dashed #c084fc;">
                        <div style="width:24px; height:24px; border:3px solid #E2E8F0; border-top-color:#7E22CE; border-radius:50%; animation:spin 1s linear infinite; display:inline-block; margin-bottom:8px;"></div>
                        <div style="font-size:12.5px; font-weight:800; color:#6B21A8;">Gemini Biyomekanik Motoru Analiz Ediyor...</div>
                        <div style="font-size:11px; color:var(--text-secondary); margin-top:4px;">"${escapeHTML(currentEx.name)}" için en güvenli ve bilimsel ikameler hesaplanıyor.</div>
                    </div>
                `;
            }

            const reasonDescriptions = {
                no_equip: `Salonda mevcut ekipman (${currentEx.equipment}) bulunmuyor veya istasyon dolu. Elimdeki dambıl, makine veya vücut ağırlığı ile aynı kas liflerini ateşleyecek birebir biyomekanik alternatif istiyorum.`,
                joint_pain: `Bu hareketi yaparken belimde veya eklemimde batma/hassasiyet hissediyorum. Omurgaya veya ekleme eksenel kompresyon (axial load) bindirmeyen, hedef kasları izole eden en güvenli alternatifi öner.`,
                easier: `Hareketi formunu tam çıkaramıyorum veya çok ağır/zor geldi. Biyomekanik motor öğrenmeyi sağlayan daha kontrollü, basit (regresyon) bir varyasyon öner.`,
                conditioning: `Bu hareketin kardiyovasküler, patlayıcı güç ve metabolik yakım etkisini koruyacak eşdeğer bir finisher/alternatif öner.`,
                custom: userCustomText
            };

            const userPromptText = reasonDescriptions[reasonType] || userCustomText || 'Uygun alternatif öner.';

            // Kütüphanemizden ilgili adayları Gemini'ye bağlam olarak veriyoruz (Master Pool SSOT)
            const candidates = EXERCISES_DB.filter(e => e.id !== currentEx.id && !isExerciseExcludedByUser(e.id));
            const candidateSummary = candidates.map(e => `ID:${e.id} | İsim:${e.name} | Ekipman:${e.equipment} | Patern:${e.category} | Kas:${e.muscle}`).join('\n');

            const systemInstruction = `Sen "Çelik Kodu" metodolojisinin uzman Biyomekanik Koçusun.
Kullanıcı antrenman seansı sırasında, uzun metin okumadan hemen karar vermek istiyor.
DEĞİŞTİRİLECEK HAREKET:
- Adı: "${currentEx.name}"
- Ekipman: "${currentEx.equipment}"
- Patern/Kategori: "${currentEx.category}"
- Kas Grubu: "${currentEx.muscle}"

KULLANICININ DURUMU:
"${userPromptText}"

KÜTÜPHANEMİZDE BULUNAN TÜM HAREKETLER (YALNIZCA BU LİSTEDEN SEÇECEKSİN):
${candidateSummary}

KURALLAR:
1. HAREKET PATERNİNE VE KİNEMATİK ZİNCİRE KESİNLİKLE SADIK KAL! (Hip Hinge -> Swing/RDL; Squat -> diz dominant; İtiş -> itiş; Çekiş -> çekiş).
2. İstenmeyen/olmayan ekipmanı (${currentEx.equipment}) kesinlikle önerme. Bel/eklem hassasiyetinde omurgaya sıfır eksenel yük bindiren hareketleri seç.
3. KESİNLİKLE UZUN METİN, MAKALE VEYA PARAGRAF YAZMA! Kullanıcı sadece direkt öneri istiyor.
4. Önerdiğin 1 veya en fazla 2 hareketi MUTLAKA şu etiketle belirt: [[EX_ID:hareketin_id_si]]
5. Metin olarak YALNIZCA 1-2 CÜMLELİK çok kısa ve vurucu bir biyomekanik gerekçe yaz. (Örn: "Dambıl RDL, omurgaya eksenel kompresyon bindirmeden kalça ve hamstring liflerini birebir ateşler.")`;

            try {
                const aiResponse = await callGeminiAPI(`"${currentEx.name}" yerine kütüphanemizden en uygun 1-2 alternatifi seç. Uzun metin yazma, sadece etiketleri ([[EX_ID:id]]) ve 1-2 cümlelik çok kısa gerekçeni belirt.`, systemInstruction, '', 1000);
                renderGeminiAiResult(aiResponse, currentEx);
            } catch (err) {
                if (resArea) {
                    resArea.innerHTML = `
                        <div style="background:rgba(239,68,68,0.1); border:1px solid rgba(239,68,68,0.3); border-radius:8px; padding:12px; font-size:11.5px; color:#DC2626;">
                            <strong>Gemini Bağlantı Hatası:</strong> ${escapeHTML(err.message || 'Bilinmeyen hata')}<br>
                            <span style="font-size:10.5px; color:var(--text-secondary); margin-top:4px; display:inline-block;">API anahtarınızın geçerli olduğundan ve internet bağlantınızdan emin olun.</span>
                        </div>
                    `;
                }
            }
        }

        function formatAiCoachInline(str) {
            return escapeHTML(str)
                .replace(/\*\*(.*?)\*\*/g, '<strong style="color:#0F172A; font-weight:700;">$1</strong>')
                .replace(/\*(.*?)\*/g, '<em style="color:#d8b4fe;">$1</em>')
                .replace(/`([^`]+)`/g, '<code style="background:#FCE7F3; padding:1px 5px; border-radius:3px; font-size:11px; color:#9D174D; font-weight:700;">$1</code>');
        }

        function formatAiCoachMarkdown(text) {
            if (!text) return '';
            const lines = text.split('\n');
            let html = '';
            let inList = false;
            let listType = null;

            lines.forEach(line => {
                let trimmed = line.trim();
                if (!trimmed) {
                    if (inList) {
                        html += listType === 'ul' ? '</ul>' : '</ol>';
                        inList = false;
                        listType = null;
                    }
                    html += '<div style="height:4px;"></div>';
                    return;
                }

                // Başlıklar (###, ##, #)
                if (/^#{1,4}\s+/.test(trimmed)) {
                    if (inList) {
                        html += listType === 'ul' ? '</ul>' : '</ol>';
                        inList = false;
                        listType = null;
                    }
                    const headingText = trimmed.replace(/^#{1,4}\s+/, '');
                    html += `<div style="font-size:11.5px; font-weight:800; color:#6B21A8; margin-top:6px; margin-bottom:2px; display:flex; align-items:center; gap:5px;">
                        <span style="display:inline-block; width:3px; height:10px; background:#c084fc; border-radius:2px; flex-shrink:0;"></span>
                        <span>${formatAiCoachInline(headingText)}</span>
                    </div>`;
                    return;
                }

                // Madde listeleri (- , * , • )
                if (/^[-*•]\s+/.test(trimmed)) {
                    if (!inList || listType !== 'ul') {
                        if (inList) html += listType === 'ul' ? '</ul>' : '</ol>';
                        html += '<ul style="margin:2px 0; padding-left:16px; list-style-type:disc;">';
                        inList = true;
                        listType = 'ul';
                    }
                    const itemText = trimmed.replace(/^[-*•]\s+/, '');
                    html += `<li style="margin-bottom:2px; line-height:1.4;">${formatAiCoachInline(itemText)}</li>`;
                    return;
                }

                // Numaralı listeler (1. , 2. )
                if (/^\d+[\.\)]\s+/.test(trimmed)) {
                    if (!inList || listType !== 'ol') {
                        if (inList) html += listType === 'ul' ? '</ul>' : '</ol>';
                        html += '<ol style="margin:2px 0; padding-left:16px;">';
                        inList = true;
                        listType = 'ol';
                    }
                    const itemText = trimmed.replace(/^\d+[\.\)]\s+/, '');
                    html += `<li style="margin-bottom:2px; line-height:1.4;">${formatAiCoachInline(itemText)}</li>`;
                    return;
                }

                // Düz paragraf satırı
                if (inList) {
                    html += listType === 'ul' ? '</ul>' : '</ol>';
                    inList = false;
                    listType = null;
                }
                html += `<p style="margin:2px 0; line-height:1.4;">${formatAiCoachInline(trimmed)}</p>`;
            });

            if (inList) {
                html += listType === 'ul' ? '</ul>' : '</ol>';
            }

            return html;
        }

        function renderGeminiAiResult(aiText, targetEx) {
            const resArea = document.getElementById('geminiAiResponseArea');
            if (!resArea) return;

            // Extract recommended exercise IDs using regex: [[EX_ID:ex_id]]
            const idMatches = [];
            const regex = /\[\[(?:EX_ID|ex_id)\s*:\s*([a-zA-Z0-9_\-]+)\]\]/gi;
            let m;
            while ((m = regex.exec(aiText)) !== null) {
                if (m[1] && !idMatches.includes(m[1])) {
                    idMatches.push(m[1]);
                }
            }

            // Fallback: If no tag was matched, check if any DB exercise name is mentioned directly
            if (idMatches.length === 0 && targetEx) {
                EXERCISES_DB.forEach(e => {
                    if (e.id !== targetEx.id && aiText.toLowerCase().includes(e.name.toLowerCase())) {
                        if (!idMatches.includes(e.id) && idMatches.length < 2) {
                            idMatches.push(e.id);
                        }
                    }
                });
            }

            // Clean text from tags for neat reading
            let cleanedText = aiText.replace(/\[\[(?:EX_ID|ex_id)\s*:\s*[a-zA-Z0-9_\-]+\]\]/gi, '').trim();
            let formattedHtml = formatAiCoachMarkdown(cleanedText);

            let cardsHtml = '';
            idMatches.forEach(exId => {
                const ex = EXERCISES_DB.find(e => e.id === exId);
                if (ex) {
                    const eqMeta = EQUIP_LABELS[ex.equipment] || { label: ex.equipment || '', icon: '' };
                    const guide = (typeof exerciseGuideMap !== 'undefined' && exerciseGuideMap[ex.id]) || null;
                    const thumbImg = (guide && guide.form) ? guide.form : (ex.diagram || '');

                    cardsHtml += `
                        <div style="background:rgba(192, 132, 252, 0.08); border:1px solid rgba(192, 132, 252, 0.35); border-radius:8px; padding:10px 12px; margin-bottom:8px; box-shadow:0 2px 8px rgba(0,0,0,0.25);">
                            <!-- ÜST SATIR: TAM BAŞLIK, ROZETLER VE '✓ SEÇ' BUTONU -->
                            <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:8px;">
                                <div style="flex:1; min-width:0;">
                                    <div style="font-size:9.5px; color:#7E22CE; font-weight:800; text-transform:uppercase; letter-spacing:0.5px;">ÖNERİLEN İKAME</div>
                                    <div style="font-size:14px; font-weight:800; color:#0F172A; line-height:1.25; margin:2px 0 3px 0; word-break:break-word;">
                                        ${escapeHTML(ex.name)}
                                    </div>
                                    <div style="font-size:10px; color:var(--text-secondary); display:flex; flex-wrap:wrap; gap:4px; align-items:center;">
                                        <span style="color:#475569; font-weight:700;">${eqMeta.icon ? escapeHTML(eqMeta.icon) + ' ' : ''}${escapeHTML(eqMeta.label)}</span>
                                        <span>•</span>
                                        <span style="color:var(--gold); font-weight:700;">${CANVA_ICONS.crosshair} ${escapeHTML(ex.muscle || '')}</span>
                                    </div>
                                </div>
                                <div style="flex-shrink:0;">
                                    <button type="button" class="btn btn-gold" style="font-size:12px; padding:6px 14px; font-weight:800; background:#9333ea; border-color:#a855f7; color:#FFFFFF; white-space:nowrap; box-shadow:0 0 10px rgba(168,85,247,0.35); border-radius:6px;" onclick="selectExerciseFromPicker('${ex.id}')">
                                        ✓ Seç
                                    </button>
                                </div>
                            </div>

                            <!-- FORM GÖRSELİ (GENİŞ, NET VE DETAYLI) -->
                            ${thumbImg ? `
                                <div style="width:100%; height:115px; border-radius:6px; background:#000; overflow:hidden; border:1px solid rgba(192,132,252,0.25); margin-top:8px; display:flex; align-items:center; justify-content:center; position:relative; cursor:pointer;" onclick="openExerciseDetailModal('${ex.id}')" title="Form rehberini incele">
                                    <img src="${thumbImg}" style="max-width:100%; max-height:100%; object-fit:contain;" alt="${escapeHTML(ex.name)}" loading="lazy">
                                    <div style="position:absolute; bottom:4px; right:4px; background:#F8FAFC; backdrop-filter:blur(4px); border:1px solid #E2E8F0; border-radius:4px; padding:2px 6px; font-size:9.5px; color:#6B21A8; font-weight:700; display:flex; align-items:center; gap:3px;">
                                        <span>Büyüt / İncele</span>
                                    </div>
                                </div>
                            ` : ''}

                            <!-- FORM İPUCU -->
                            ${ex.cue ? `<div style="font-size:10.5px; color:#6B21A8; margin-top:6px; background:#F8FAFC; padding:5px 8px; border-radius:4px; border:1px solid rgba(192,132,252,0.15); line-height:1.35;"><strong>İpucu:</strong> ${escapeHTML(ex.cue)}</div>` : ''}
                        </div>
                    `;
                }
            });

            resArea.innerHTML = `
                <div style="background:#F8FAFC; border:1px solid rgba(192, 132, 252, 0.35); border-radius:10px; padding:10px 12px; margin-top:6px;">
                    <div style="display:flex; align-items:center; justify-content:space-between; margin-bottom:8px; border-bottom:1px solid rgba(192,132,252,0.2); padding-bottom:5px;">
                        <div style="display:flex; align-items:center; gap:6px;">
                            <span style="font-size:12px; font-weight:800; color:#6B21A8;">Gemini Biyomekanik İkameler</span>
                        </div>
                        <span style="font-size:9.5px; color:#7E22CE; background:rgba(192,132,252,0.15); padding:2px 6px; border-radius:4px; font-weight:700;">Hızlı Seçim</span>
                    </div>

                    <!-- 1. HAREKET KARTLARI (FORM GÖRSELİ + TAM İSİM + '✓ SEÇ' BUTONU) -->
                    ${cardsHtml ? `<div>${cardsHtml}</div>` : ''}

                    <!-- 2. İSTEĞE BAĞLI / KAPALI KOÇ GEREKÇESİ (ALAN KAZANMAK İÇİN VARSAYILAN GİZLİ) -->
                    ${cleanedText ? `
                        <div style="margin-top:6px;">
                            <button type="button" class="btn btn-outline" style="font-size:10px; padding:4px 8px; border:none; color:var(--text-secondary); width:100%; text-align:center; display:flex; align-items:center; justify-content:center; gap:4px; cursor:pointer;" onclick="const b = document.getElementById('aiCoachWhyBox'); if(b) b.style.display = b.style.display === 'none' ? 'block' : 'none';">
                                <span>Biyomekanik Gerekçeyi Gör / Gizle</span>
                            </button>
                            <div id="aiCoachWhyBox" style="display:none; background:rgba(192, 132, 252, 0.06); border:1px solid rgba(192, 132, 252, 0.2); border-radius:6px; padding:8px 10px; margin-top:4px; font-size:10.5px; color:#475569; line-height:1.4;">
                                ${formattedHtml}
                            </div>
                        </div>
                    ` : ''}
                </div>
            `;
        }

        function getAthleteDeficitProfileForAudit() {
            const allLogs = (typeof getWorkoutLogs === 'function') ? getWorkoutLogs() : [];
            const now = new Date();
            const ms4Weeks = 28 * 24 * 60 * 60 * 1000;
            const ms1Week = 7 * 24 * 60 * 60 * 1000;
            const cutoff28 = new Date(now.getTime() - ms4Weeks);
            const cutoff7 = new Date(now.getTime() - ms1Week);

            const monthLogs = allLogs.filter(l => l && l.date && new Date(l.date) >= cutoff28);
            const lastWeekLogs = allLogs.filter(l => l && l.date && new Date(l.date) >= cutoff7);

            // Kas gruplarını hesapla
            const monthMuscleSets = {};
            const lastWeekMuscleSets = {};
            const completedExercisesMap = {};

            monthLogs.forEach(log => {
                if (!Array.isArray(log.exercises)) return;
                const isLastWeek = log.date && new Date(log.date) >= cutoff7;

                log.exercises.forEach(ex => {
                    const exName = ex.name || 'Egzersiz';
                    completedExercisesMap[exName] = (completedExercisesMap[exName] || 0) + 1;

                    const spec = (typeof resolveExerciseBiomechanics === 'function')
                        ? resolveExerciseBiomechanics(ex.name, ex.muscle, ex.category, ex.id || ex.exId || '')
                        : null;
                    const primName = (spec && spec.primary) ? spec.primary : (ex.muscle || 'Genel');

                    const cSets = (ex.completedSetsCount !== undefined && ex.completedSetsCount !== null)
                        ? Number(ex.completedSetsCount)
                        : (Array.isArray(ex.sets) ? ex.sets.filter(s => s && s.completed).length : (Number(ex.sets) || 3));

                    const setsToAdd = cSets > 0 ? cSets : 3;
                    const allPrimTargets = Array.from(new Set([primName, ...(spec && Array.isArray(spec.extraPrimaries) ? spec.extraPrimaries : [])].filter(Boolean)));
                    allPrimTargets.forEach(pName => {
                        monthMuscleSets[pName] = (monthMuscleSets[pName] || 0) + setsToAdd;
                        if (isLastWeek) {
                            lastWeekMuscleSets[pName] = (lastWeekMuscleSets[pName] || 0) + setsToAdd;
                        }
                    });
                });
            });

            // Standart kaslar
            const allStandardMuscles = ['Göğüs', 'Sırt', 'Omuz', 'Bacak', 'Ön Kol/Biceps', 'Arka Kol/Triceps', 'Karın/Core'];
            const neglectedLastWeek = [];
            const strongLastWeek = [];
            const neglectedMonth = [];

            allStandardMuscles.forEach(m => {
                const lwSets = lastWeekMuscleSets[m] || 0;
                const mSets = monthMuscleSets[m] || 0;

                if (lwSets === 0) neglectedLastWeek.push(m + ' (0 set)');
                else if (lwSets < 6) neglectedLastWeek.push(m + ' (' + lwSets + ' set - yetersiz)');
                else strongLastWeek.push(m + ' (' + lwSets + ' set)');

                if (mSets < 16) neglectedMonth.push(m + ' (aylık ' + mSets + ' set)');
            });

            let lastSessionNote = 'Son 48 saatte kayıtlı seans yok';
            if (allLogs.length > 0) {
                const sortedLogs = sortWorkoutLogsDesc([...allLogs]);
                const latest = sortedLogs[0];
                const latestDateObj = latest ? parseWorkoutLogDateLocal(latest) : null;
                if (latest && latestDateObj) {
                    const diffHours = Math.max(0, (now.getTime() - latestDateObj.getTime()) / (1000 * 60 * 60));
                    if (diffHours <= 54) {
                        const exNames = Array.isArray(latest.exercises) ? latest.exercises.slice(0, 4).map(e => e.name).join(', ') : '';
                        lastSessionNote = Math.round(diffHours) + ' saat önce yapıldı (' + (latest.title || latest.program || 'Seans') + ' - ' + exNames + ')';
                    }
                }
            }

            return {
                totalSessionsMonth: monthLogs.length,
                totalSessionsLastWeek: lastWeekLogs.length,
                neglectedLastWeek: neglectedLastWeek.length > 0 ? neglectedLastWeek.join(', ') : 'Tüm ana kaslar çalıştırıldı',
                strongLastWeek: strongLastWeek.length > 0 ? strongLastWeek.join(', ') : 'Düşük hacim',
                neglectedMonth: neglectedMonth.length > 0 ? neglectedMonth.join(', ') : 'Dengeli hacim dağılımı',
                lastSessionNote: lastSessionNote
            };
        }

        function buildAutoCoachThreeLineSummaryHtml(workout, scope = 'generated') {
            if (!workout || !Array.isArray(workout.exercises) || workout.exercises.length === 0) return '';

            const ctx = workout.historyContext || (typeof getRecentAndScheduledMuscleContext === 'function' ? getRecentAndScheduledMuscleContext() : {});
            const exList = workout.exercises;

            // 1. Satır: Önceki Gün & Kas Koruması (48 Saat / Ardışık Gün Koruması)
            const protectedList = []
                .concat(Array.isArray(ctx.fatiguedMuscles48h) ? ctx.fatiguedMuscles48h : [])
                .concat(Array.isArray(ctx.prevDayMuscles) ? ctx.prevDayMuscles : []);
            const uniqueProtected = [...new Set(protectedList.filter(Boolean))].slice(0, 3);
            const spinalNote = ctx.hadSpinalHinge48h ? 'alt bel makaslama yükü kesildi' : 'omurga binmesi dengelendi';

            const line1 = uniqueProtected.length > 0
                ? `${uniqueProtected.join(', ')} dinlenmeye alındı; ${spinalNote}.`
                : `Son 48 saatte çakışan yorgun kas yok; ${spinalNote} ve zıt kas akışı kuruldu.`;

            // 2. Satır: Geçmiş Hafta & Ay Eksik Telafisi
            const compensatedEx = exList.filter(e => e && (e.synergyBadge === 'Eksik Telafisi' || e.isWishFocus));
            const neglected7d = Array.isArray(ctx.neglectedMuscles7d) ? ctx.neglectedMuscles7d.slice(0, 3) : [];
            const neglected30d = Array.isArray(ctx.neglectedMuscles30d) ? ctx.neglectedMuscles30d.slice(0, 2) : [];
            const deficitTargets = neglected7d.length > 0 ? neglected7d : neglected30d;

            let line2 = '';
            if (compensatedEx.length > 0 && deficitTargets.length > 0) {
                const exNames = compensatedEx.slice(0, 2).map(e => e.name).join(' & ');
                line2 = `Geçmişte eksik kalan ${deficitTargets.join(', ')} bölgesi için ${exNames} eklendi.`;
            } else if (deficitTargets.length > 0) {
                const matchingEx = exList.slice(0, 2).map(e => e.name).join(' & ');
                line2 = `Haftalık/aylık eksik (${deficitTargets.join(', ')}) hacmi ${matchingEx} ile kapatılıyor.`;
            } else {
                const topEx = exList.slice(0, 2).map(e => e.name).join(' & ');
                line2 = `Geçmiş hafta kas dağılımı dengeli; ${topEx} ile haftalık hacim korunuyor.`;
            }

            // 3. Satır: Seans Uygulama Notu & Net Süre
            const estMeta = (typeof estimateWorkoutMainDurationSec === 'function')
                ? estimateWorkoutMainDurationSec(exList, workout.style || 'superset', workout.scheme)
                : null;
            const netMin = workout.estimatedDurationMin || (estMeta && estMeta.totalMinutes) || workout.duration || 45;
            const netSets = workout.estimatedTotalSets || (estMeta && estMeta.totalSets) || (exList.length * 3);
            const firstEx = exList[0] ? exList[0].name : 'İlk bileşik hareket';
            const calNote = workout.durationCalibrationNote ? `${workout.durationCalibrationNote} ` : '';
            const line3 = `${calNote}Net ${netMin} dk (${exList.length} hareket, ${netSets} set); ${firstEx} ile kontrollü başla.`;

            return `
                <div style="padding:2px 0;">
                    <div style="display:flex; align-items:center; justify-content:space-between; margin-bottom:10px;">
                        <strong style="color:#F8FAFC; font-size:11.5px; font-weight:700; letter-spacing:0.05em;">KOÇ ÖZETİ &amp; EKSİK TELAFİSİ</strong>
                        <span style="font-size:11px; color:#94A3B8; font-weight:600;">~${netMin} dk • ${exList.length} Hrk • ${netSets} Set</span>
                    </div>
                    <div style="display:flex; flex-direction:column; gap:8px; font-size:12px; color:#CBD5E1; line-height:1.45;">
                        <div style="padding-top:6px; border-top:1px solid rgba(255,255,255,0.06);"><strong style="color:#F8FAFC;">Kas Koruması:</strong> <span>${escapeHTML(line1)}</span></div>
                        <div style="padding-top:6px; border-top:1px solid rgba(255,255,255,0.06);"><strong style="color:#F8FAFC;">Eksik Telafisi:</strong> <span>${escapeHTML(line2)}</span></div>
                        <div style="padding-top:6px; border-top:1px solid rgba(255,255,255,0.06);"><strong style="color:#F8FAFC;">Seans Notu:</strong> <span>${escapeHTML(line3)}</span></div>
                    </div>
                </div>
            `;
        }
        window.buildAutoCoachThreeLineSummaryHtml = buildAutoCoachThreeLineSummaryHtml;

        async function validateWorkoutWithAcademicAI(scope = 'generated', options = {}) {
            const silentAuto = Boolean(options && options.silentAuto);
            let workout = null;
            let containerId = 'aiAcademicAuditContainer';

            if (scope === 'weekly_preview') {
                containerId = 'aiAcademicWeeklyAuditContainer';
                const plan = window.pendingAiWeeklyPlan;
                const actIdx = Number(window.activeWeeklyPreviewDayIdx) || 0;
                if (plan && plan.days && plan.days[actIdx]) {
                    workout = plan.days[actIdx].workout;
                }
            } else {
                workout = currentGeneratedWorkout;
                if (!workout) {
                    try {
                        workout = typeof readActiveLastGeneratedWorkout === 'function'
                            ? readActiveLastGeneratedWorkout()
                            : JSON.parse(localStorage.getItem('celik_kodu_last_generated_workout') || 'null');
                    } catch (e) {}
                }
            }

            const container = document.getElementById(containerId);
            if (!container) {
                if (!silentAuto && typeof showToast === 'function') showToast("Denetim kutusu bulunamadı.");
                return;
            }

            if (!workout || !Array.isArray(workout.exercises) || workout.exercises.length === 0) {
                if (!silentAuto && typeof showToast === 'function') showToast("Denetlenecek aktif bir antrenman bulunamadı.");
                return;
            }

            container.style.display = 'block';
            if (!silentAuto) {
                container.innerHTML = buildAutoCoachThreeLineSummaryHtml(workout, scope);
            }

            const deficitProfile = getAthleteDeficitProfileForAudit();

            const exListSummary = workout.exercises.map((ex, idx) => {
                const lbl = ex.blockLabel || String(idx + 1);
                const blkType = ex.blockType || 'straight';
                const angleVec = typeof getExerciseAngleVector === 'function' ? getExerciseAngleVector(ex) : '';
                const anat = typeof getExerciseAnatomy === 'function' ? getExerciseAnatomy(ex) : null;
                const primMuscles = (anat && anat.primary) ? anat.primary : (ex.muscle || '');
                const prof = typeof getExerciseBiomechOrderProfile === 'function' ? getExerciseBiomechOrderProfile(ex) : null;
                const metaStr = prof
                    ? `Kademe:${prof.tier}, BelYükü:${prof.axialLoad}, Kavrama:${prof.gripLoad}, Duruş:${prof.posture}, İstasyon:${prof.stationGroup}, Birim:${prof.metricMode}`
                    : '';
                return `[${lbl}] (${blkType.toUpperCase()}) - ID:${ex.id} | ${ex.name} (Ekipman: ${ex.equipment}, Açı/Vektör: ${angleVec}, Birincil Kaslar: ${primMuscles}${metaStr ? ', ' + metaStr : ''})`;
            }).join('\n');

            const prompt = `Aşağıdaki antrenman programını sporcunun geçmiş 48 saat, 7 gün ve 30 günlük geçmişine göre değerlendir ve TAM 3 SATIRLIK özet üret:

ANTRENMAN: ${workout.title} (${workout.splitName || workout.split || ''})
STİL: ${workout.style} | HEDEF: ${workout.goal} | SÜRE: ${workout.duration} dk

SPORCUNUN GEÇMİŞ PROFİLİ:
- Son 48 Saat (Toparlanma): ${deficitProfile.lastSessionNote}
- Geçtiğimiz Hafta Eksik / Atlanan Kaslar: ${deficitProfile.neglectedLastWeek}
- Son 30 Günde Düşük Kalan Bölgeler: ${deficitProfile.neglectedMonth}

HAREKETLER:
${exListSummary}

BİTİŞ (FINISHER): ${workout.finisher ? workout.finisher.name : 'Yok'}`;

            const academicSystemPrompt = `Sen "Çelik Kodu" platformunun Kıdemli Antrenörüsün.
KESİN KURALLAR:
1. ASLA araştırmacı veya yazar ismi kullanma; tamamen sade ve pratik uygulama dili kullan.
2. Yanıtın SADECE aşağıdaki 3 tek satırlık maddeden oluşsun (her satır maksimum 18 kelime, net ve göz yormayan mikro-metin):
**Kas Koruması:** (Son 48 saatte yorulan kasların ve alt belin nasıl korunduğu)
**Eksik Telafisi:** (Geçen hafta/ay eksik kalan hangi kasın bu programdaki hangi hareketle telafi edildiği)
**Seans Notu:** (Antrenman sırasındaki en kritik 1 cümlelik uygulama/tempo ipucu)
3. BİYOMEKANİK AÇI, SIRALAMA & SÜPERSET DENETİMİ:
   - Eğilerek yapılan ama FARKLI kasları hedefleyen hareketleri (örn. Arka Bacak RDL ile Sırt Row veya Arka Omuz Açış) ASLA çakışma sayma.
   - Aynı birincil kas grubunu (%70+ örtüşme) aynı açıyla vuran iki hareket varsa \`{"type":"replace","fromId":"eski_id","toId":"yeni_id","reason":"..."}\` ekle.
   - Duruş geçişini (yer-ayakta), bel/kavrama yorgunluğunu veya süperset akışını gerçekten iyileştiren bir sıralama varsa \`{"type":"reorder","orderIds":["id1","id2",...]}\` ve yalnızca yan yana duran güvenli çiftler için \`{"type":"supersetAdjust","pairs":[["idA","idB"]]}\` ekle (aynı kas, çift barbell, makine+serbest, çift ağır kavrama, çift bel yükü, süre+tekrar ve kardiyo+kuvvet çiftleri kesin yasaktır).
   - İyileştirme gerekiyorsa en sona tek \`\`\`json {"actions":[...]}\`\`\` bloğu ekle; mevcut plan kusursuzsa JSON ekleme.`;

            try {
                if (typeof callGeminiAPI !== 'function') {
                    throw new Error("callGeminiAPI fonksiyonu bulunamadı.");
                }
                const reply = await callGeminiAPI(prompt, academicSystemPrompt);

                let aiSuggestedActions = [];
                const jsonMatch = reply.match(/```json\s*([\s\S]*?)\s*```/);
                if (jsonMatch) {
                    try {
                        const parsed = JSON.parse(jsonMatch[1]);
                        if (parsed && Array.isArray(parsed.actions)) {
                            aiSuggestedActions = parsed.actions;
                        }
                    } catch (e) {}
                }

                window.lastAiAuditActions = {
                    scope,
                    actions: aiSuggestedActions,
                    targetDayIdx: (scope === 'weekly_preview' ? (Number(window.activeWeeklyPreviewDayIdx) || 0) : null)
                };

                const cleanReply = reply.replace(/```json[\s\S]*?```/g, '').trim();
                const formattedHtml = typeof formatAiCoachMarkdown === 'function' ? formatAiCoachMarkdown(cleanReply) : escapeHTML(cleanReply).replace(/\n/g, '<br>');

                // Eğer otomatik denetim sırasında AI açı/kas örtüşmesi bulduysa bekletmeden anında uygula!
                if (silentAuto && aiSuggestedActions.length > 0) {
                    applyAcademicAiCorrections({ silentAuto: true, formattedAuditHtml: formattedHtml });
                    return;
                }

                const applyActionBtnHtml = aiSuggestedActions.length > 0 ? `
                    <div style="margin-top:10px; padding-top:8px; border-top:1px solid #CBD5E1; display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:8px;">
                        <span style="font-size:11.5px; color:#6B21A8; font-weight:700;">${aiSuggestedActions.length} hareket telafi önerisi hazır</span>
                        <button type="button" class="btn btn-gold" style="padding:6px 12px; font-size:11.5px; font-weight:800; background:#7E22CE; border:none; color:#FFFFFF; border-radius:6px; cursor:pointer;" onclick="applyAcademicAiCorrections()">
                            Tek Tıkla Uygula
                        </button>
                    </div>
                ` : '';

                container.innerHTML = `
                    <div style="background:#F8FAFC; border:1.5px solid #CBD5E1; border-left:4px solid #7E22CE; border-radius:12px; padding:12px 14px;">
                        <div style="display:flex; align-items:center; justify-content:space-between; margin-bottom:8px;">
                            <div style="display:flex; align-items:center; gap:6px;">
                                <strong style="color:#0F172A; font-size:12.5px; font-weight:900; letter-spacing:0.3px;">KOÇ ÖZETİ & EKSİK TELAFİSİ</strong>
                            </div>
                            <span style="font-size:10.5px; background:#F3E8FF; color:#6B21A8; border:1px solid #D8B4FE; padding:2px 8px; border-radius:6px; font-weight:800;">AI + 3 Katmanlı Analiz</span>
                        </div>
                        <div style="font-size:12px; color:#0F172A; line-height:1.5;">
                            ${formattedHtml}
                        </div>
                        ${applyActionBtnHtml}
                    </div>
                `;
            } catch (err) {
                container.innerHTML = buildAutoCoachThreeLineSummaryHtml(workout, scope);
            }
        }
        window.validateWorkoutWithAcademicAI = validateWorkoutWithAcademicAI;

        function applyAcademicAiCorrections(options = {}) {
            const silentAuto = Boolean(options && options.silentAuto);
            const formattedAuditHtml = (options && options.formattedAuditHtml) ? options.formattedAuditHtml : '';
            const auditData = window.lastAiAuditActions;
            if (!auditData || !Array.isArray(auditData.actions) || auditData.actions.length === 0) {
                if (!silentAuto && typeof showToast === 'function') showToast("Uygulanacak geçerli bir düzeltme bulunamadı.");
                return;
            }

            let workout = null;
            if (auditData.scope === 'weekly_preview') {
                const plan = window.pendingAiWeeklyPlan;
                const actIdx = Number(auditData.targetDayIdx !== null ? auditData.targetDayIdx : window.activeWeeklyPreviewDayIdx) || 0;
                if (plan && plan.days && plan.days[actIdx]) {
                    workout = plan.days[actIdx].workout;
                }
            } else {
                workout = currentGeneratedWorkout;
            }

            if (!workout || !Array.isArray(workout.exercises)) {
                if (!silentAuto && typeof showToast === 'function') showToast("Hedef antrenman bulunamadı.");
                return;
            }

            let appliedCount = 0;
            let orderOrPairApplied = false;
            const appliedMessages = [];
            let workingExercises = workout.exercises.map(ex => Object.assign({}, ex));

            // 1. Apply valid replace actions independently on working copy
            auditData.actions.forEach(action => {
                if (!action || action.type !== 'replace') return;
                const fromTerm = action.fromId || action.fromName;
                const toTerm = action.toId || action.toName;
                if (!fromTerm || !toTerm) return;

                let exIdx = workingExercises.findIndex(e =>
                    e.id === fromTerm ||
                    (e.name && e.name.toLowerCase() === String(fromTerm).toLowerCase()) ||
                    (e.name && e.name.toLowerCase().includes(String(fromTerm).toLowerCase()))
                );
                if (exIdx === -1 && typeof findBestExerciseMatch === 'function') {
                    const matchedFrom = findBestExerciseMatch(fromTerm, workingExercises);
                    if (matchedFrom) exIdx = workingExercises.findIndex(e => e.id === matchedFrom.id);
                }
                if (exIdx !== -1) {
                    const otherExercises = workingExercises.filter((_, idx) => idx !== exIdx);
                    let replacement = findBestExerciseMatch(toTerm);
                    if (replacement && (
                        otherExercises.some(o => o.id === replacement.id || getExerciseMovementFamily(o) === getExerciseMovementFamily(replacement)) ||
                        hasBiomechAngleAndMuscleConflict(replacement, otherExercises)
                    )) {
                        replacement = null;
                    }
                    if (!replacement) {
                        const targetCat = getEffectiveExerciseCategory(workingExercises[exIdx]);
                        const safeAltPool = EXERCISES_DB.filter(cand =>
                            !isExerciseExcludedByUser(cand.id) &&
                            isExerciseEquipmentAvailable(cand) &&
                            getEffectiveExerciseCategory(cand) === targetCat &&
                            !otherExercises.some(o => o.id === cand.id || getExerciseMovementFamily(o) === getExerciseMovementFamily(cand)) &&
                            !hasBiomechAngleAndMuscleConflict(cand, otherExercises)
                        );
                        replacement = pickRandom(safeAltPool);
                    }
                    if (replacement) {
                        const oldName = workingExercises[exIdx].name;
                        const prevBlockLabel = workingExercises[exIdx].blockLabel;
                        const prevBlockType = workingExercises[exIdx].blockType;
                        workingExercises[exIdx] = Object.assign({}, replacement, {
                            targetSets: workingExercises[exIdx].targetSets,
                            targetReps: workingExercises[exIdx].targetReps,
                            blockLabel: prevBlockLabel,
                            blockType: prevBlockType
                        });
                        appliedMessages.push(`"${oldName}" -> "${replacement.name}"`);
                        appliedCount++;
                    }
                }
            });

            // 2. Validate reorder + supersetAdjust atomically against strict deterministic safety gate
            const reorderAction = auditData.actions.find(a => a && a.type === 'reorder' && Array.isArray(a.orderIds));
            const supersetAction = auditData.actions.find(a => a && a.type === 'supersetAdjust' && Array.isArray(a.pairs));
            let validatedExplicitPairs = null;

            if ((reorderAction || supersetAction) && !workout.manualOrderLocked) {
                const proposedOrderIds = reorderAction ? reorderAction.orderIds : workingExercises.map(e => e.id);
                const proposedPairs = supersetAction ? supersetAction.pairs : null;
                if (typeof validateAiOrderingProposal === 'function') {
                    const check = validateAiOrderingProposal(workingExercises, workout.style || 'superset', proposedOrderIds, proposedPairs);
                    if (check && check.ok) {
                        workingExercises = check.exercises;
                        validatedExplicitPairs = check.explicitPairs;
                        orderOrPairApplied = true;
                        appliedCount++;
                        appliedMessages.push(supersetAction ? 'Sıralama ve süperset akışı iyileştirildi' : 'Egzersiz sıralaması iyileştirildi');
                    }
                }
            }

            if (appliedCount > 0) {
                if (orderOrPairApplied) {
                    workout.aiOrderApplied = true;
                    workout.exercises = assignAcademicBlockStructure(
                        workingExercises,
                        workout.style || 'superset',
                        workout.scheme,
                        { preserveOrder: true, explicitPairs: validatedExplicitPairs !== null ? validatedExplicitPairs : undefined }
                    );
                } else {
                    workout.exercises = assignAcademicBlockStructure(
                        workingExercises,
                        workout.style || 'superset',
                        workout.scheme,
                        { preserveOrder: Boolean(workout.manualOrderLocked) }
                    );
                }
                window.lastAiAuditActions = null;

                if (auditData.scope === 'weekly_preview') {
                    const plan = window.pendingAiWeeklyPlan;
                    const actIdx = Number(auditData.targetDayIdx !== null ? auditData.targetDayIdx : window.activeWeeklyPreviewDayIdx) || 0;
                    if (plan && plan.days && plan.days[actIdx]) {
                        const dayEntry = plan.days[actIdx];
                        dayEntry.workout = workout;
                        const schedIdx = (dayEntry.dayIdx !== undefined && dayEntry.dayIdx !== null) ? dayEntry.dayIdx : actIdx;
                        if (plan.draftSchedule && plan.draftSchedule[schedIdx]) {
                            plan.draftSchedule[schedIdx].customWorkout = workout;
                            delete plan.draftSchedule[schedIdx].exercises;
                            plan.draftSchedule[schedIdx].desc = `${workout.exercises.length} Hareket • ${workout.duration || 45} Dk`;
                        }
                    }
                    if (typeof renderPendingWeeklyPlanPreview === 'function') renderPendingWeeklyPlanPreview({ preserveScroll: true });
                } else {
                    currentGeneratedWorkout = workout;
                    window.currentGeneratedWorkout = workout;
                    try {
                        if (typeof persistLastGeneratedWorkout === 'function') {
                            persistLastGeneratedWorkout(workout);
                        } else {
                            const _uid = typeof getActiveUserId === 'function' ? getActiveUserId() : '';
                            if (_uid) workout.userId = _uid;
                            localStorage.setItem('celik_kodu_last_generated_workout', JSON.stringify(workout));
                        }
                    } catch(e) {}
                    if (!silentAuto) window.expandedGeneratedExIndex = null;
                    if (typeof renderGeneratedWorkout === 'function') renderGeneratedWorkout({ preserveScroll: true });
                }

                const containerId = auditData.scope === 'weekly_preview' ? 'aiAcademicWeeklyAuditContainer' : 'aiAcademicAuditContainer';
                const container = document.getElementById(containerId);
                if (container) {
                    container.style.display = 'block';
                    container.innerHTML = `
                        <div style="background:#181530; border:1px solid rgba(167,139,250,0.22); border-radius:12px; padding:12px 14px;">
                            <div style="display:flex; align-items:center; justify-content:space-between; margin-bottom:8px;">
                                <strong style="color:#F8FAFC; font-size:12px; font-weight:800; letter-spacing:0.3px;">KOÇ ÖZETİ & SIRA İYİLEŞTİRMESİ</strong>
                                <span style="font-size:10.5px; color:#86EFAC; font-weight:700;">Otomatik Dengelendi</span>
                            </div>
                            ${formattedAuditHtml ? `<div style="font-size:12px; color:#CBD5E1; line-height:1.5; margin-bottom:8px;">${formattedAuditHtml}</div>` : ''}
                            <div style="font-size:11.5px; color:#86EFAC; font-weight:600; border-top:1px solid rgba(255,255,255,0.06); padding-top:6px;">
                                ${appliedMessages.map(m => `<div>${escapeHTML(m)}</div>`).join('')}
                            </div>
                        </div>
                    `;
                }

                if (!silentAuto && typeof showToast === 'function') {
                    showToast(`AI Denetimi: ${appliedMessages.join(' | ')}`);
                }
                if (!silentAuto && typeof playAlertSound === 'function') playAlertSound();
            } else if (!silentAuto) {
                if (typeof showToast === 'function') {
                    showToast("Eşleşen bir düzeltme bulunamadı veya program zaten güncel.");
                }
            }
        }
        window.applyAcademicAiCorrections = applyAcademicAiCorrections;

        function openScheduleExerciseAlternativeModal(dayIdx, currentExId, exIdx, dateStr = null) {
            if (dateStr) {
                activeSchedulingDateStr = dateStr;
                activeSchedulingDayIdx = dayIdx;
            }
            let currentEx = EXERCISES_DB.find(e => e.id === currentExId);
            if (!currentEx) {
                currentEx = EXERCISES_DB.find(e => e.name && e.name.toLowerCase() === String(currentExId).toLowerCase());
            }
            if (!currentEx && typeof findBestExerciseMatch === 'function') {
                currentEx = findBestExerciseMatch(currentExId);
            }
            if (!currentEx) {
                const effDateStr = dateStr || activeSchedulingDateStr || null;
                const sched = typeof activePlannerWeek !== 'undefined' && activePlannerWeek === 'next' ? getNextWeeklySchedule() : getWeeklySchedule();
                const plan = (effDateStr && typeof activePlannerWeek !== 'undefined' && activePlannerWeek !== 'next' && typeof getPlanForDate === 'function')
                    ? getPlanForDate(new Date(effDateStr + 'T00:00:00'))
                    : (sched && sched[dayIdx]);
                if (plan) {
                    const det = typeof getWorkoutDetailsForPlan === 'function' ? getWorkoutDetailsForPlan(plan) : null;
                    if (det && Array.isArray(det.exercises) && det.exercises[exIdx]) {
                        const targetItem = det.exercises[exIdx];
                        currentEx = EXERCISES_DB.find(e => e.id === targetItem.id) || (typeof findBestExerciseMatch === 'function' ? findBestExerciseMatch(targetItem.name || targetItem.id) : null) || targetItem;
                    }
                }
            }
            if (!currentEx) {
                showToast('Hareket alternatifi bulunamadı.');
                return;
            }

            const primaryM = (currentEx.primaryMuscles && currentEx.primaryMuscles[0]) || (currentEx.muscle && currentEx.muscle.toLowerCase().includes('sırt') ? 'back' : 'chest');

            pickerContext = {
                mode: 'replace',
                targetExId: currentEx.id || currentExId,
                scope: 'day_schedule',
                studioIndex: null,
                dayIdx: dayIdx,
                dateStr: dateStr || activeSchedulingDateStr || null,
                scheduleExIndex: exIdx,
                currentTab: 'same_muscle',
                sameEquipFilter: 'all',
                reasonFilter: 'all',
                otherSelectedMuscle: primaryM,
                categoryFilter: 'all',
                searchQuery: ''
            };

            setupAlternativeModalUI(currentEx);
            document.getElementById('exercisePickerModal').classList.add('active');
        }

        function openAlternativeModal(currentExId, scope = 'generated') {
            let currentEx = null;
            if (scope === 'active' && activeWorkoutSession && Array.isArray(activeWorkoutSession.exercises)) {
                currentEx = activeWorkoutSession.exercises.find(e => e.id === currentExId);
            } else if ((scope === 'generated' || scope === 'weekly_preview') && currentGeneratedWorkout && Array.isArray(currentGeneratedWorkout.exercises)) {
                currentEx = currentGeneratedWorkout.exercises.find(e => e.id === currentExId);
            }
            if (!currentEx) {
                currentEx = EXERCISES_DB.find(e => e.id === currentExId) || (typeof findBestExerciseMatch === 'function' ? findBestExerciseMatch(currentExId) : null);
            }
            if (!currentEx) return;

            const primaryM = (currentEx.primaryMuscles && currentEx.primaryMuscles[0]) || 'chest';

            pickerContext = {
                mode: 'replace',
                targetExId: currentEx.id,
                scope: scope,
                studioIndex: null,
                dayIdx: null,
                scheduleExIndex: null,
                currentTab: 'same_muscle',
                sameEquipFilter: 'all',
                reasonFilter: 'all',
                otherSelectedMuscle: primaryM,
                categoryFilter: 'all',
                searchQuery: ''
            };

            setupAlternativeModalUI(currentEx);
            document.getElementById('exercisePickerModal').classList.add('active');
        }

        function openAddExerciseModal(scope = 'generated') {
            pickerContext = {
                mode: 'add',
                targetExId: null,
                scope: scope,
                studioIndex: null,
                dayIdx: null,
                scheduleExIndex: null,
                currentTab: 'catalog',
                sameEquipFilter: 'all',
                reasonFilter: 'all',
                otherSelectedMuscle: 'chest',
                categoryFilter: 'all',
                searchQuery: ''
            };

            setupAlternativeModalUI(null);
            document.getElementById('exercisePickerModal').classList.add('active');
        }

        function setupAlternativeModalUI(currentEx) {
            const titleEl = document.getElementById('pickerModalTitle');
            const subEl = document.getElementById('pickerModalSubtitle');
            const banner = document.getElementById('pickerCurrentExBanner');
            const nameEl = document.getElementById('pickerCurrentExName');
            const thumbEl = document.getElementById('pickerCurrentExThumb');
            const badgesEl = document.getElementById('pickerCurrentExBadges');
            const muscleGrid = document.getElementById('pickerMuscleGrid');

            const randBtn = document.getElementById('pickerRandomSwapBtn');
            if (randBtn) {
                randBtn.style.display = (pickerContext.mode === 'replace') ? 'inline-flex' : 'none';
            }
            if (pickerContext.mode === 'replace' && currentEx) {
                const cleanTitle = (typeof formatCleanPickerExerciseName === 'function')
                    ? formatCleanPickerExerciseName(currentEx)
                    : currentEx.name;
                if (titleEl) titleEl.innerText = cleanTitle || currentEx.name;
                if (subEl) subEl.style.display = 'none';
                if (banner) banner.style.display = 'none';
                if (nameEl) nameEl.innerText = cleanTitle || currentEx.name;
                if (badgesEl) badgesEl.innerHTML = '';
            } else {
                if (titleEl) titleEl.innerText = "Hareket Ekle";
                if (subEl) subEl.style.display = 'none';
                if (banner) banner.style.display = 'none';
            }

            // Render muscle selection grid for Tab 2
            if (muscleGrid) {
                muscleGrid.innerHTML = PICKER_MUSCLE_GROUPS.map(m => `
                    <button type="button" class="btn-quick-equip" id="pill_picker_m_${m.key}" onclick="setOtherMuscle('${m.key}')" style="display:flex; align-items:center; gap:4px; font-weight:700; border-style:solid; white-space:nowrap;">
                        <span>${m.name}</span>
                    </button>
                `).join('');
            }

            // Clear search input
            const searchInput = document.getElementById('pickerSearchInput');
            if (searchInput) searchInput.value = '';

            // Reset AI response area and custom query for clean start
            const resArea = document.getElementById('geminiAiResponseArea');
            if (resArea) {
                resArea.style.display = 'none';
                resArea.innerHTML = '';
            }
            const queryInput = document.getElementById('geminiCustomQueryInput');
            if (queryInput) queryInput.value = '';

            updatePickerReasonPills();
            updateGeminiAiModalUI(currentEx);

            switchPickerTab(pickerContext.currentTab);
            const listEl = document.getElementById('pickerExercisesContainer');
            if (listEl) listEl.scrollTop = 0;
        }

        function closeExercisePickerModal() {
            const modal = document.getElementById('exercisePickerModal');
            if (modal) modal.classList.remove('active');
        }

        function switchPickerTab(tab) {
            pickerContext.currentTab = tab;

            const btnSame = document.getElementById('pickerTabBtnSame');
            const btnAI = document.getElementById('pickerTabBtnAI');
            const btnOther = document.getElementById('pickerTabBtnOther');
            const btnCatalog = document.getElementById('pickerTabBtnCatalog');

            const panSame = document.getElementById('pickerSubPanelSame');
            const panAI = document.getElementById('pickerSubPanelAI');
            const panOther = document.getElementById('pickerSubPanelOther');
            const panCatalog = document.getElementById('pickerSubPanelCatalog');
            const container = document.getElementById('pickerExercisesContainer');

            const activeStyle = "padding:6px 4px; font-size:11px; font-weight:800; border-radius:7px; border-color:transparent; color:#FFFFFF; background:#6D28D9; white-space:nowrap;";
            const activeAIStyle = "padding:6px 4px; font-size:11px; font-weight:800; border-radius:7px; border-color:transparent; color:#FFFFFF; background:#6D28D9; white-space:nowrap;";
            const inactiveStyle = "padding:6px 4px; font-size:11px; font-weight:700; border-color:transparent; color:#CBD5E1; background:transparent; white-space:nowrap;";

            if (btnSame) btnSame.style.cssText = tab === 'same_muscle' ? activeStyle : inactiveStyle;
            if (btnAI) btnAI.style.cssText = tab === 'ai_coach' ? activeAIStyle : inactiveStyle;
            if (btnOther) btnOther.style.cssText = tab === 'other_muscle' ? activeStyle : inactiveStyle;
            if (btnCatalog) btnCatalog.style.cssText = tab === 'catalog' ? activeStyle : inactiveStyle;

            if (panSame) panSame.style.display = tab === 'same_muscle' ? 'block' : 'none';
            if (panAI) panAI.style.display = tab === 'ai_coach' ? 'block' : 'none';
            if (panOther) panOther.style.display = tab === 'other_muscle' ? 'block' : 'none';
            if (panCatalog) panCatalog.style.display = tab === 'catalog' ? 'block' : 'none';

            if (tab === 'ai_coach') {
                const currentEx = pickerContext.targetExId ? EXERCISES_DB.find(e => e.id === pickerContext.targetExId) : null;
                updateGeminiAiModalUI(currentEx);
                if (container) container.style.display = 'none';
            } else {
                if (container) container.style.display = 'block';
                updateSameEquipPills();
                updatePickerReasonPills();
                updateOtherMusclePills();
                updatePickerCategoryPills();
                renderPickerList();
            }
        }

        function setPickerReasonFilter(reason) {
            pickerContext.reasonFilter = reason;
            updatePickerReasonPills();
            renderPickerList();
        }

        function updatePickerReasonPills() {
            const reasons = ['all', 'no_equip', 'joint', 'easier'];
            const cur = pickerContext.reasonFilter || 'all';
            reasons.forEach(r => {
                const el = document.getElementById('pill_reason_' + r);
                if (el) {
                    if (cur === r) {
                        el.style.borderColor = '#FF5A36';
                        el.style.color = '#FF5A36';
                        el.style.background = '#FFF7ED';
                        el.style.fontWeight = '800';
                    } else {
                        el.style.borderColor = '#E2E8F0';
                        el.style.color = '#475569';
                        el.style.background = '#FFFFFF';
                        el.style.fontWeight = '600';
                    }
                }
            });
        }

        function setSameEquipFilter(equip) {
            pickerContext.sameEquipFilter = equip;
            updateSameEquipPills();
            renderPickerList();
        }

        function updateSameEquipPills() {
            const equips = ['all', 'dumbbell', 'bench', 'kettlebell', 'barbell', 'plate', 'pullup_bar', 'dips_bar', 'machine', 'mini_band', 'resistance_band', 'bodyweight'];
            equips.forEach(eq => {
                const el = document.getElementById('pill_seq_' + eq);
                if (el) {
                    if (pickerContext.sameEquipFilter === eq) {
                        el.style.borderColor = '#A78BFA';
                        el.style.color = '#FFFFFF';
                        el.style.background = '#6D28D9';
                        el.style.fontWeight = '800';
                        el.style.borderStyle = 'solid';
                    } else {
                        el.style.borderColor = 'rgba(167,139,250,0.25)';
                        el.style.color = '#CBD5E1';
                        el.style.background = '#121024';
                        el.style.fontWeight = '700';
                        el.style.borderStyle = 'solid';
                    }
                }
            });
        }

        function setOtherMuscle(mKey) {
            pickerContext.otherSelectedMuscle = mKey;
            updateOtherMusclePills();
            renderPickerList();
        }

        function updateOtherMusclePills() {
            PICKER_MUSCLE_GROUPS.forEach(m => {
                const el = document.getElementById('pill_picker_m_' + m.key);
                if (el) {
                    if (pickerContext.otherSelectedMuscle === m.key) {
                        el.style.borderColor = '#A78BFA';
                        el.style.color = '#FFFFFF';
                        el.style.background = '#6D28D9';
                        el.style.fontWeight = '800';
                    } else {
                        el.style.borderColor = 'rgba(167,139,250,0.25)';
                        el.style.color = '#CBD5E1';
                        el.style.background = '#121024';
                        el.style.fontWeight = '700';
                    }
                }
            });
        }

        function setPickerCategory(cat) {
            pickerContext.categoryFilter = cat;
            updatePickerCategoryPills();
            renderPickerList();
        }

        function updatePickerCategoryPills() {
            const cats = ['all', 'push', 'pull', 'legs_quad', 'legs_hinge', 'core', 'conditioning'];
            cats.forEach(c => {
                const el = document.getElementById('pill_cat_' + c);
                if (el) {
                    if (pickerContext.categoryFilter === c) {
                        el.style.borderColor = '#A78BFA';
                        el.style.color = '#FFFFFF';
                        el.style.background = '#6D28D9';
                        el.style.fontWeight = '800';
                    } else {
                        el.style.borderColor = 'rgba(167,139,250,0.25)';
                        el.style.color = '#CBD5E1';
                        el.style.background = '#121024';
                        el.style.fontWeight = '700';
                    }
                }
            });
        }

        function handlePickerSearchInput() {
            renderPickerList();
        }

        function getExercisesInCurrentScope(ctx) {
            if (!ctx) return [];
            let list = [];
            const scope = ctx.scope;

            if (scope === 'studio') {
                if (typeof customRoutineState !== 'undefined' && customRoutineState && Array.isArray(customRoutineState.exercises)) {
                    list = customRoutineState.exercises.map(e => e.exId || e.id).filter(Boolean);
                }
            } else if (scope === 'day_schedule' && ctx.dayIdx !== null && ctx.dayIdx !== undefined) {
                const sched = typeof getWeeklySchedule === 'function' ? getWeeklySchedule() : [];
                const plan = sched[ctx.dayIdx];
                if (plan && !plan.rest) {
                    const det = typeof getWorkoutDetailsForPlan === 'function' ? getWorkoutDetailsForPlan(plan) : null;
                    if (det && Array.isArray(det.exercises)) {
                        list = det.exercises.map(e => e.id || e.exId).filter(Boolean);
                    }
                }
            } else if (scope === 'active') {
                if (typeof activeWorkoutSession !== 'undefined' && activeWorkoutSession && Array.isArray(activeWorkoutSession.exercises)) {
                    list = activeWorkoutSession.exercises.map(e => e.id || e.exId).filter(Boolean);
                }
            } else {
                // 'generated' or general workout
                if (typeof currentGeneratedWorkout !== 'undefined' && currentGeneratedWorkout && Array.isArray(currentGeneratedWorkout.exercises)) {
                    list = currentGeneratedWorkout.exercises.map(e => e.id || e.exId).filter(Boolean);
                }
            }

            // In replace mode, ensure target exercise is also included in exclusion list
            if (ctx.mode === 'replace' && ctx.targetExId) {
                if (!list.includes(ctx.targetExId)) {
                    list.push(ctx.targetExId);
                }
            }

            return list;
        }

        function renderPickerList() {
            const container = document.getElementById('pickerExercisesContainer');
            if (!container) return;

            const tab = pickerContext.currentTab;
            const currentEx = pickerContext.targetExId ? EXERCISES_DB.find(e => e.id === pickerContext.targetExId) : null;
            const existingIds = getExercisesInCurrentScope(pickerContext);
            let filtered = [];

            if (tab === 'same_muscle') {
                const normPickerMuscle = (m) => (m === 'lats' ? 'back' : m);
                const pMuscles = (currentEx && currentEx.primaryMuscles) ? currentEx.primaryMuscles : [];
                const targetPrimarySet = new Set(pMuscles.map(normPickerMuscle));
                const cat = currentEx ? currentEx.category : null;
                const currentEq = currentEx ? currentEx.equipment : null;
                const reason = pickerContext.reasonFilter || 'all';

                // Kinematik patern kategorisi eşleme (Hinge -> Hinge, Squat -> Squat vs.)
                const isHinge = cat === 'legs_hinge' || (pMuscles.includes('hamstrings') && !pMuscles.includes('quads'));
                const isQuad = cat === 'legs_quad' || pMuscles.includes('quads');
                const isPush = cat === 'push';
                const isPull = cat === 'pull';
                const isCore = cat === 'core';

                filtered = EXERCISES_DB.filter(ex => {
                    // Exclude hidden exercises
                    if (isExerciseExcludedByUser(ex.id)) return false;
                    // Exclude all exercises already in current routine
                    if (existingIds.includes(ex.id)) return false;

                    const exPriNorm = (ex.primaryMuscles || []).map(normPickerMuscle);
                    const hasPrimaryOverlap = targetPrimarySet.size > 0
                        ? exPriNorm.some(m => targetPrimarySet.has(m))
                        : (cat && ex.category === cat);

                    // BİYOMEKANİK KİNEMATİK KİLİT + BİRİNCİL KAS EŞLEŞMESİ
                    if (isHinge) {
                        // Sadece Hinge veya Hamstring/Glute çekiş hareketleri kabul edilir! Core (plank) veya Quad (squat) kesinlikle elenir!
                        if (ex.category === 'core' || ex.category === 'legs_quad') return false;
                        if (!hasPrimaryOverlap) return false;
                    } else if (isQuad) {
                        // Squat/Lunge için Hinge veya Core elenir
                        if (ex.category === 'core' || ex.category === 'legs_hinge') return false;
                        if (!hasPrimaryOverlap) return false;
                    } else if (isPush) {
                        if (ex.category === 'core' || ex.category === 'legs_hinge' || ex.category === 'legs_quad') {
                            if (!hasPrimaryOverlap) return false;
                        }
                        if (!hasPrimaryOverlap) return false;
                    } else if (isPull) {
                        if (!hasPrimaryOverlap) return false;
                    } else if (isCore) {
                        if (ex.category !== 'core' && !exPriNorm.includes('core')) return false;
                    } else {
                        if (!hasPrimaryOverlap) return false;
                    }

                    // Equipment filter
                    if (pickerContext.sameEquipFilter !== 'all' && !(typeof matchesExerciseEquipmentFilter === 'function' ? matchesExerciseEquipmentFilter(ex, pickerContext.sameEquipFilter) : ex.equipment === pickerContext.sameEquipFilter)) {
                        return false;
                    }

                    // Neden filtresi: Alet Yok / Dolu
                    if (reason === 'no_equip' && currentEq && ex.equipment === currentEq) {
                        return false;
                    }

                    return true;
                });

                // Seanstaki diğer hareketlerle çakışmayanları sıralamada öne al (aynı kas alternatiflerini listeden silme)
                const activeW = pickerContext.scope === 'active' ? activeWorkoutSession : currentGeneratedWorkout;
                const otherExsInWorkout = (activeW && Array.isArray(activeW.exercises))
                    ? activeW.exercises.filter(e => e && e.id !== pickerContext.targetExId)
                    : [];
                const otherFams = new Set(otherExsInWorkout.map(e => getExerciseMovementFamily(e)).filter(Boolean));

                // Saf Kas Önceliği (Karma hareketler en altta) + Ortam Ekipman + Tazelik Sıralaması
                const lastDoneMap = getLastDoneMapFromHistory();
                const recentGenSet = new Set(getRecentGeneratedIds());
                const getMusclePurityScore = (ex) => {
                    const exPri = (ex.primaryMuscles || []).map(normPickerMuscle);
                    if (targetPrimarySet.size === 0) return ex.isComplex ? 0 : 100;
                    const isPure = exPri.length > 0 && exPri.every(m => targetPrimarySet.has(m)) && !ex.isComplex;
                    if (isPure) return 300;
                    const isPrimaryFirst = exPri.length > 0 && targetPrimarySet.has(exPri[0]) && !ex.isComplex;
                    if (isPrimaryFirst) return 150;
                    if (!ex.isComplex) return 50;
                    return 0;
                };

                filtered.sort((a, b) => {
                    let scoreA = 0;
                    let scoreB = 0;

                    if (isExerciseEquipmentAvailable(a)) scoreA += 1000;
                    if (isExerciseEquipmentAvailable(b)) scoreB += 1000;

                    scoreA += getMusclePurityScore(a);
                    scoreB += getMusclePurityScore(b);

                    if (a.category === cat) scoreA += 40;
                    if (b.category === cat) scoreB += 40;

                    const aPriHits = (a.primaryMuscles || []).map(normPickerMuscle).filter(m => targetPrimarySet.has(m)).length;
                    const bPriHits = (b.primaryMuscles || []).map(normPickerMuscle).filter(m => targetPrimarySet.has(m)).length;
                    scoreA += aPriHits * 20;
                    scoreB += bPriHits * 20;

                    if (otherExsInWorkout.length > 0) {
                        const aConflict = otherFams.has(getExerciseMovementFamily(a)) || hasBiomechAngleAndMuscleConflict(a, otherExsInWorkout);
                        const bConflict = otherFams.has(getExerciseMovementFamily(b)) || hasBiomechAngleAndMuscleConflict(b, otherExsInWorkout);
                        if (!aConflict) scoreA += 15;
                        if (!bConflict) scoreB += 15;
                    }

                    if (!lastDoneMap[a.id]) scoreA += 10;
                    if (!lastDoneMap[b.id]) scoreB += 10;
                    if (recentGenSet.has(a.id)) scoreA -= 10;
                    if (recentGenSet.has(b.id)) scoreB -= 10;

                    if (reason === 'no_equip') {
                        if (a.equipment === 'bodyweight') scoreA += 80;
                        if (b.equipment === 'bodyweight') scoreB += 80;
                    }

                    if (reason === 'joint') {
                        const friendly = ['bridge', 'curl', 'cable', 'support', 'seated', 'floor', 'machine', 'thrust'];
                        if (friendly.some(k => a.id.includes(k) || a.name.toLowerCase().includes(k))) scoreA += 50;
                        if (friendly.some(k => b.id.includes(k) || b.name.toLowerCase().includes(k))) scoreB += 50;
                    }

                    if (reason === 'easier') {
                        if (a.mechanic === 'isolation' || a.equipment === 'bodyweight') scoreA += 40;
                        if (b.mechanic === 'isolation' || b.equipment === 'bodyweight') scoreB += 40;
                    }

                    return scoreB - scoreA;
                });
            } else if (tab === 'other_muscle') {
                const targetM = pickerContext.otherSelectedMuscle;
                filtered = EXERCISES_DB.filter(ex => {
                    // Exclude hidden exercises
                    if (isExerciseExcludedByUser(ex.id)) return false;
                    // Exclude all exercises already in current routine
                    if (existingIds.includes(ex.id)) return false;

                    const hit = (ex.primaryMuscles || []).includes(targetM) || (ex.secondaryMuscles || []).includes(targetM);
                    return hit;
                });
            } else {
                // 'catalog' / 'diğer' tab
                ensureBilingualExerciseNames();
                const q = (document.getElementById('pickerSearchInput')?.value || '').trim();
                const cat = pickerContext.categoryFilter;

                filtered = EXERCISES_DB.filter(ex => {
                    // Exclude hidden exercises unless explicitly searched by query
                    if (!q && isExerciseExcludedByUser(ex.id)) return false;
                    // Exclude all exercises already in current routine
                    if (existingIds.includes(ex.id)) return false;

                    if (cat !== 'all') {
                        if (cat === 'conditioning') {
                            const isFunc = typeof isFunctionalFitnessExercise === 'function'
                                ? isFunctionalFitnessExercise(ex)
                                : (Array.isArray(ex.tags) && ex.tags.includes('functional_fitness'));
                            if (ex.category !== 'conditioning' && !isFunc) return false;
                        } else if (ex.category !== cat) {
                            return false;
                        }
                    }
                    if (q && !matchesExerciseSearch(ex, q)) return false;
                    return true;
                });
            }

            window._lastRenderedPickerIds = Array.isArray(filtered) ? filtered.map(e => e.id) : [];

            if (filtered.length === 0) {
                container.innerHTML = `
                    <div style="text-align:center; padding:24px 14px; background:#121024; border-radius:10px; border:1px dashed rgba(167,139,250,0.28);">
                        <div style="font-size:12.5px; font-weight:700; color:#F8FAFC;">Bu filtrede başka hareket yok</div>
                        <div style="font-size:11.5px; color:#CBD5E1; margin:4px 0 12px;">Farklı alet seçebilir veya tüm kataloğu açabilirsiniz.</div>
                        <button type="button" style="padding:7px 14px; border-radius:8px; border:1px solid rgba(167,139,250,0.45); background:#6D28D9; color:#FFFFFF; font-size:12px; font-weight:800; cursor:pointer;" onclick="switchPickerTab('catalog')">
                            Tüm Kataloğu Aç
                        </button>
                    </div>
                `;
                return;
            }

            let cardsHtml = filtered.map(ex => {
                const media = getExerciseVisualMedia(ex.id, ex.category);
                const thumbImg = media.still || '';
                const hasMedia = Boolean(thumbImg || media.clip);
                const shortName = (typeof formatCleanPickerExerciseName === 'function')
                    ? formatCleanPickerExerciseName(ex)
                    : (ex.name || '');

                return `
                    <div style="padding:9px 2px; border-bottom:1px solid rgba(255,255,255,0.06);">
                        <div style="display:flex; justify-content:space-between; align-items:center; gap:9px;">
                            <div style="display:flex; align-items:center; gap:9px; min-width:0; flex:1; ${hasMedia ? 'cursor:pointer;' : ''}" ${hasMedia ? `onclick="togglePickerExerciseForm('${ex.id}')"` : ''}>
                                ${hasMedia ? `<div style="width:38px; height:38px; border-radius:8px; background:#FFFFFF; overflow:hidden; flex-shrink:0; border:1px solid rgba(167,139,250,0.22); display:flex; align-items:center; justify-content:center;">
                                    ${thumbImg ? `<img src="${thumbImg}" style="width:100%; height:100%; object-fit:contain;" alt="${escapeHTML(shortName)}" onerror="this.style.display='none';">` : `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#0F172A" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6.5 6.5h11M6.5 17.5h11M3 10v4M21 10v4M7 6v12M17 6v12"/></svg>`}
                                </div>` : ''}
                                <div style="min-width:0; flex:1;">
                                    <div style="font-size:13px; font-weight:700; color:#F8FAFC; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">
                                        ${escapeHTML(shortName)}
                                    </div>
                                </div>
                            </div>
                            <div style="display:flex; align-items:center; gap:6px; flex-shrink:0;">
                                <button type="button" class="wk-ex-i-btn" onclick="event.stopPropagation(); openExerciseQuickInfoModal('${ex.id}')" title="Hareket Bilgisi">i</button>
                                <button type="button" style="padding:6px 12px; border-radius:8px; border:1px solid rgba(167,139,250,0.45); background:#6D28D9; color:#FFFFFF; font-size:11.5px; font-weight:800; cursor:pointer; white-space:nowrap;" onclick="event.stopPropagation(); selectExerciseFromPicker('${ex.id}')">
                                    ${pickerContext.mode === 'replace' ? 'Seç' : 'Ekle'}
                                </button>
                            </div>
                        </div>

                        <!-- INLINE FORM EXPANDER (SADE GÖRSEL ÖNİZLEME - LAZY VIDEO) -->
                        ${hasMedia ? `<div id="picker_form_expand_${ex.id}" data-clip="${escapeHTML(media.clip || '')}" data-thumb="${escapeHTML(thumbImg)}" data-name="${escapeHTML(shortName)}" style="display:none; margin-top:8px; padding-top:8px; border-top:1px solid rgba(255,255,255,0.08);"></div>` : ''}
                    </div>
                `;
            }).join('');

            if (tab === 'same_muscle' || tab === 'other_muscle') {
                cardsHtml += `
                    <div style="text-align:center; padding:8px 0; margin-top:4px;">
                        <button type="button" style="width:100%; padding:8px 12px; border-radius:8px; border:1px solid rgba(167,139,250,0.3); background:#121024; color:#DDD6FE; font-size:12px; font-weight:700; cursor:pointer;" onclick="switchPickerTab('catalog')">
                            Tüm Kataloğu Aç
                        </button>
                    </div>
                `;
            }

            container.innerHTML = cardsHtml;
        }

        function togglePickerExerciseForm(exId) {
            const box = document.getElementById('picker_form_expand_' + exId);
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
                    } else {
                        box.innerHTML = `<div style="text-align:center; padding:12px; color:#64748B; font-size:11.5px;">Görsel hazırlanıyor.</div>`;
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

        function syncWorkoutPersistenceAfterEdit(workout, scope = 'generated', oldExId = null, newEx = null) {
            if (!workout || !Array.isArray(workout.exercises)) return;
            const nowTs = Date.now();
            workout.updatedAt = nowTs;
            workout.exercises = assignAcademicBlockStructure(workout.exercises, workout.style || 'superset', workout.scheme, { preserveOrder: Boolean(workout.manualOrderLocked) });

            // Finisher çakışma / ekipman / gizleme denetimi: Ana listedeki hareketle çakışırsa otomatik güncelle
            if (workout.finisher && workout.finisher.exId && typeof resolveSafeWorkoutFinisher === 'function') {
                const finId = workout.finisher.exId;
                const mainIds = workout.exercises.map(e => e && e.id).filter(Boolean);
                const mainFams = new Set(workout.exercises.map(e => (typeof getExerciseMovementFamily === 'function' ? getExerciseMovementFamily(e) : '')).filter(Boolean));
                const finDb = (typeof EXERCISES_DB !== 'undefined' && Array.isArray(EXERCISES_DB)) ? EXERCISES_DB.find(e => e.id === finId) : null;
                const isBadFin = mainIds.includes(finId) ||
                    (typeof isExerciseExcludedByUser === 'function' && isExerciseExcludedByUser(finId)) ||
                    (finDb && typeof isExerciseEquipmentAvailable === 'function' && !isExerciseEquipmentAvailable(finDb));
                if (isBadFin) {
                    const wp = (typeof parseUserWishConstraints === 'function' && workout.customWish)
                        ? parseUserWishConstraints(workout.customWish, EXERCISES_DB, window.lastGeminiWishAnalysis)
                        : null;
                    workout.finisher = resolveSafeWorkoutFinisher(mainIds, mainFams, wp);
                }
            }

            // 1. Tek günlük oluşturulan antrenmanı localStorage'da da güncelle
            if (workout === currentGeneratedWorkout) {
                window.currentGeneratedWorkout = currentGeneratedWorkout;
                try {
                    if (typeof persistLastGeneratedWorkout === 'function') {
                        persistLastGeneratedWorkout(currentGeneratedWorkout);
                    } else {
                        const _uid = typeof getActiveUserId === 'function' ? getActiveUserId() : '';
                        if (_uid) currentGeneratedWorkout.userId = _uid;
                        localStorage.setItem('celik_kodu_last_generated_workout', JSON.stringify(currentGeneratedWorkout));
                    }
                } catch(e) {}
            }

            // 2. Haftalık AI program taslağındaki (pendingAiWeeklyPlan) hem days hem draftSchedule referanslarını senkronize et
            if (window.pendingAiWeeklyPlan && Array.isArray(window.pendingAiWeeklyPlan.days)) {
                window.pendingAiWeeklyPlan.days.forEach(dItem => {
                    if (dItem && dItem.workout && (dItem.workout === workout || (workout.id && dItem.workout.id === workout.id))) {
                        dItem.workout = workout;
                        if (window.pendingAiWeeklyPlan.draftSchedule && window.pendingAiWeeklyPlan.draftSchedule[dItem.dayIdx]) {
                            const slotObj = window.pendingAiWeeklyPlan.draftSchedule[dItem.dayIdx];
                            slotObj.customWorkout = workout;
                            delete slotObj.exercises;
                            slotObj.desc = `${workout.exercises.length} Hareket • ${workout.duration || 45} Dk`;
                            slotObj.updatedAt = nowTs;
                        }
                    }
                });
            }

            // 3. Canlı antrenman (active) ise set verilerini (activeWorkoutSetsData) ve bugünün takvim programını senkronize et
            if (scope === 'active' && activeWorkoutSession) {
                const sFbSets = (activeWorkoutSession.scheme && activeWorkoutSession.scheme.sets) || 3;
                const sFbReps = (activeWorkoutSession.scheme && activeWorkoutSession.scheme.reps) || '8-12';
                if (newEx && typeof normalizeExerciseTargetByMetricMode === 'function') {
                    const normNew = normalizeExerciseTargetByMetricMode(newEx, newEx.targetSets || sFbSets, newEx.targetReps || sFbReps);
                    newEx.targetSets = normNew.sets;
                    newEx.targetReps = normNew.reps;
                    newEx.metricMode = normNew.metricMode;
                    newEx.isCardioMinutes = normNew.isCardioMinutes;
                    newEx.isTimeBased = normNew.isTimeBased;
                    newEx.isBodyweight = normNew.isBodyweight;
                }
                if (oldExId && newEx && oldExId !== newEx.id) {
                    const prevSets = activeWorkoutSetsData[oldExId];
                    const numSets = isExerciseCardioMinutes(newEx)
                        ? 1
                        : ((Array.isArray(prevSets) && prevSets.length > 0) ? prevSets.length : (newEx.targetSets || sFbSets));
                    const repsSpec = newEx.targetReps || sFbReps;
                    const defaultReps = resolveDefaultExerciseSetTarget(newEx, repsSpec);
                    const defaultWeight = isExerciseCardioMinutes(newEx) ? '' : getExerciseRememberedWeight(newEx);
                    activeWorkoutSetsData[newEx.id] = [];
                    for (let s = 1; s <= numSets; s++) {
                        activeWorkoutSetsData[newEx.id].push({
                            setNo: s,
                            weight: defaultWeight,
                            reps: defaultReps,
                            completed: false,
                            completedAt: null
                        });
                    }
                    delete activeWorkoutSetsData[oldExId];
                } else if (!oldExId && newEx && !activeWorkoutSetsData[newEx.id]) {
                    const numSets = newEx.targetSets || sFbSets;
                    const repsSpec = newEx.targetReps || sFbReps;
                    const defaultReps = resolveDefaultExerciseSetTarget(newEx, repsSpec);
                    const defaultWeight = isExerciseCardioMinutes(newEx) ? '' : getExerciseRememberedWeight(newEx);
                    activeWorkoutSetsData[newEx.id] = [];
                    for (let s = 1; s <= numSets; s++) {
                        activeWorkoutSetsData[newEx.id].push({
                            setNo: s,
                            weight: defaultWeight,
                            reps: defaultReps,
                            completed: false,
                            completedAt: null
                        });
                    }
                } else if (oldExId && !newEx) {
                    delete activeWorkoutSetsData[oldExId];
                }

                // Yalnızca bu aktif antrenman gerçekten takvimdeki bir güne aitse o günün takvim programını güncelle
                try {
                    const todayDate = new Date();
                    const todayIdx = todayDate.getDay();
                    const todayYMD = typeof formatDateYMD === 'function' ? formatDateYMD(todayDate) : '';
                    const isNextWk = Boolean(activeWorkoutSession.scheduledIsNextWeek);
                    const sched = isNextWk
                        ? (typeof getNextWeeklySchedule === 'function' ? getNextWeeklySchedule() : null)
                        : (typeof getWeeklySchedule === 'function' ? getWeeklySchedule() : null);
                    const candidateDayIdx = (activeWorkoutSession.scheduledDayIdx !== undefined && activeWorkoutSession.scheduledDayIdx !== null)
                        ? activeWorkoutSession.scheduledDayIdx
                        : todayIdx;
                    const daySlot = sched && sched[candidateDayIdx];
                    const isMatchingScheduledSession = Boolean(
                        daySlot && !daySlot.rest && (
                            activeWorkoutSession.scheduledDayIdx === candidateDayIdx ||
                            (activeWorkoutSession.id && (
                                daySlot.id === activeWorkoutSession.id ||
                                (daySlot.customWorkout && daySlot.customWorkout.id === activeWorkoutSession.id)
                            ))
                        )
                    );
                    if (isMatchingScheduledSession) {
                        const clonedActive = JSON.parse(JSON.stringify(activeWorkoutSession));
                        clonedActive.updatedAt = nowTs;
                        daySlot.customWorkout = clonedActive;
                        delete daySlot.exercises;
                        daySlot.desc = `${clonedActive.exercises.length} Hareket • ${clonedActive.duration || 45} Dk`;
                        daySlot.updatedAt = nowTs;
                        const targetYMD = activeWorkoutSession.scheduledDateStr || (typeof resolveScheduleDateStr === 'function' ? resolveScheduleDateStr(candidateDayIdx, null, isNextWk ? 1 : 0) : (!isNextWk && candidateDayIdx === todayIdx ? todayYMD : ''));
                        if (typeof syncDayPlanToDateAndWeek === 'function') {
                            syncDayPlanToDateAndWeek(candidateDayIdx, targetYMD, daySlot, null, isNextWk);
                        } else {
                            if (isNextWk && typeof saveNextWeeklySchedule === 'function') {
                                saveNextWeeklySchedule(sched);
                            } else if (typeof saveWeeklySchedule === 'function') {
                                saveWeeklySchedule(sched);
                            }
                            if (targetYMD && typeof saveDateScheduleOverride === 'function') {
                                saveDateScheduleOverride(targetYMD, daySlot);
                            }
                        }
                    }
                } catch(e) {}
            }
        }

        function selectExerciseFromPicker(newExId) {
            const newEx = EXERCISES_DB.find(e => e.id === newExId);
            if (!newEx) return;

            // 1. STUDIO SCOPE (Custom Routine Builder)
            if (pickerContext.scope === 'studio') {
                const normStudio = normalizeExerciseTargetByMetricMode(newEx, 3, '8-12');
                if (pickerContext.mode === 'replace' && pickerContext.studioIndex !== null) {
                    if (customRoutineState && customRoutineState.exercises && customRoutineState.exercises[pickerContext.studioIndex]) {
                        const prevItem = customRoutineState.exercises[pickerContext.studioIndex];
                        const repNorm = normalizeExerciseTargetByMetricMode(newEx, prevItem.sets || 3, prevItem.reps || '8-12');
                        customRoutineState.exercises[pickerContext.studioIndex].exId = newEx.id;
                        customRoutineState.exercises[pickerContext.studioIndex].sets = repNorm.sets;
                        customRoutineState.exercises[pickerContext.studioIndex].reps = repNorm.reps;
                    }
                } else {
                    customRoutineState.exercises.push({
                        exId: newEx.id,
                        sets: normStudio.sets,
                        reps: normStudio.reps,
                        weight: ''
                    });
                }

                closeExercisePickerModal();
                renderCustomRoutine();
                renderRegionStatus();
                showToast(`"${newEx.name}" programa eklendi!`);
                playAlertSound();
                return;
            }

            // 2. DAY SCHEDULE MODAL SCOPE
            if (pickerContext.scope === 'day_schedule' && pickerContext.dayIdx !== null && pickerContext.dayIdx !== undefined) {
                const dayIdx = pickerContext.dayIdx;
                const preservedDateStr = pickerContext.dateStr || activeSchedulingDateStr || (
                    typeof getDateForScheduleDay === 'function' && typeof formatDateYMD === 'function'
                        ? formatDateYMD(getDateForScheduleDay(dayIdx, activePlannerWeek === 'next'))
                        : null
                );
                const schedule = activePlannerWeek === 'next' ? getNextWeeklySchedule() : getWeeklySchedule();
                let plan = (preservedDateStr && activePlannerWeek !== 'next' && typeof getPlanForDate === 'function')
                    ? getPlanForDate(new Date(preservedDateStr + 'T00:00:00'))
                    : schedule[dayIdx];
                if (!plan || plan.rest) plan = schedule[dayIdx];

                if (plan && !plan.rest) {
                    const details = getWorkoutDetailsForPlan(plan) || {};
                    const user = getActiveUser();

                    const targetItemIdx = pickerContext.scheduleExIndex !== null ? pickerContext.scheduleExIndex : 0;
                    const currentExs = (details && Array.isArray(details.exercises)) ? details.exercises : [];

                    // Build updated full exercises array
                    const rawNewExercises = currentExs.map((e, idx) => {
                        if (idx === targetItemIdx) {
                            const normT = normalizeExerciseTargetByMetricMode(
                                newEx,
                                e.targetSets || e.sets || (details.scheme ? details.scheme.sets : 3),
                                e.targetReps || e.reps || (details.scheme ? details.scheme.reps : '8-12')
                            );
                            return Object.assign({}, newEx, {
                                targetSets: normT.sets,
                                targetReps: normT.reps,
                                logs: []
                            });
                        }
                        const exId = e.id || e.exId;
                        const dbMatch = EXERCISES_DB.find(x => x.id === exId);
                        const baseItem = dbMatch || e;
                        const normE = normalizeExerciseTargetByMetricMode(
                            baseItem,
                            e.targetSets || e.sets || (details.scheme ? details.scheme.sets : 3),
                            e.targetReps || e.reps || (details.scheme ? details.scheme.reps : '8-12')
                        );
                        return Object.assign({}, baseItem, {
                            id: exId,
                            targetSets: normE.sets,
                            targetReps: normE.reps
                        });
                    });
                    const newExercises = assignAcademicBlockStructure(
                        rawNewExercises,
                        details.style || 'classic',
                        details.scheme || { sets: 3, reps: '8-12', rest: details.rest || 60 }
                    );

                    const cleanTitle = (details.title || plan.title || 'Özel Program').replace(/\p{Extended_Pictographic}[\uFE0F\u200D]*|Çelik Kodu/gu, '').trim();
                    const progId = (plan.id && plan.id.startsWith('custom_')) ? plan.id : ('custom_day_' + dayIdx + '_' + Date.now());
                    const nowTs = Date.now();

                    const updatedWorkout = {
                        id: progId,
                        title: cleanTitle,
                        split: details.split || 'custom',
                        style: details.style || 'classic',
                        goal: 'hypertrophy',
                        duration: Math.round(newExercises.length * 7) || 45,
                        scheme: details.scheme || { sets: 3, reps: '8-12', rest: details.rest || 60 },
                        rest: details.rest || 60,
                        warmups: details.warmups || [
                            { name: "Eklemsel CARs (Omuz & Kalça Dairesi)", dur: "90 sn", cue: "Tüm eklemleri kontrollü ısıt." }
                        ],
                        exercises: newExercises,
                        finisher: details.finisher || { name: "Balistik Bitiş", desc: "Maksimum tempolu seans." },
                        updatedAt: nowTs,
                        isCustom: true
                    };

                    // 1. Direct update on the weekly schedule & date override
                    const existingCardio = (plan && Array.isArray(plan.extraCardioSessions))
                        ? plan.extraCardioSessions
                        : ((schedule[dayIdx] && Array.isArray(schedule[dayIdx].extraCardioSessions)) ? schedule[dayIdx].extraCardioSessions : []);
                    const updatedPlanObj = {
                        id: progId,
                        title: cleanTitle,
                        type: 'custom_saved',
                        desc: `${newExercises.length} Hareket • ${updatedWorkout.duration} Dk`,
                        rest: false,
                        customWorkout: updatedWorkout,
                        extraCardioSessions: existingCardio,
                        updatedAt: nowTs
                    };
                    if (typeof syncDayPlanToDateAndWeek === 'function') {
                        syncDayPlanToDateAndWeek(dayIdx, preservedDateStr, updatedPlanObj, user ? user.id : null, activePlannerWeek === 'next');
                    } else {
                        schedule[dayIdx] = updatedPlanObj;
                        if (activePlannerWeek === 'next') {
                            saveNextWeeklySchedule(schedule);
                        } else {
                            saveWeeklySchedule(schedule);
                            if (preservedDateStr && typeof saveDateScheduleOverride === 'function') {
                                saveDateScheduleOverride(preservedDateStr, updatedPlanObj);
                            }
                        }
                    }

                    // 2. Update active day and calendar view
                    renderActiveWorkout();
                    if (typeof renderCalendarScreen === 'function') renderCalendarScreen();
                }

                const wasSchedModalOpen = document.getElementById('scheduleDayModal')?.classList.contains('active');
                closeExercisePickerModal();
                if (wasSchedModalOpen) {
                    openScheduleDayModal(dayIdx, preservedDateStr);
                }
                showToast(`"${newEx.name}" güncellendi ve kaydedildi!`);
                playAlertSound();
                return;
            }

            // 3. ACTIVE WORKOUT OR GENERATED WORKOUT SCOPE
            const workout = pickerContext.scope === 'active' ? activeWorkoutSession : currentGeneratedWorkout;
            if (!workout) {
                closeExercisePickerModal();
                return;
            }

            let oldReplacedId = null;
            if (pickerContext.mode === 'replace') {
                const idx = workout.exercises.findIndex(e => e.id === pickerContext.targetExId);
                if (idx !== -1) {
                    const oldEx = workout.exercises[idx];
                    oldReplacedId = oldEx.id;
                    const normRep = normalizeExerciseTargetByMetricMode(newEx, oldEx.targetSets || 3, oldEx.targetReps || '8-12');
                    workout.exercises[idx] = {
                        ...newEx,
                        targetSets: normRep.sets,
                        targetReps: normRep.reps,
                        logs: oldEx.logs || []
                    };
                } else if (workout.finisher && (workout.finisher.exId === pickerContext.targetExId || (pickerContext.targetExId === 'db_farmers_walk' && workout.finisher.name && workout.finisher.name.toLowerCase().includes('farmer')))) {
                    workout.finisher = {
                        exId: newEx.id,
                        family: typeof getExerciseMovementFamily === 'function' ? getExerciseMovementFamily(newEx) : 'custom_finisher',
                        name: `${newEx.name} (Bitiş / Finisher)`,
                        desc: newEx.cue || 'Maksimum tempolu bitiş seansı.'
                    };
                }
            } else if (pickerContext.mode === 'add') {
                const normAdd = normalizeExerciseTargetByMetricMode(newEx, 3, '8-12');
                workout.exercises.push({
                    ...newEx,
                    targetSets: normAdd.sets,
                    targetReps: normAdd.reps,
                    logs: []
                });
                if (pickerContext.scope === 'active') {
                    activeFocusExIndex = workout.exercises.length - 1;
                    activeFocusSetIndex = null;
                }
            }

            syncWorkoutPersistenceAfterEdit(workout, pickerContext.scope, oldReplacedId, newEx);
            closeExercisePickerModal();

            if (pickerContext.scope === 'active') {
                saveActiveWorkoutStateToStorage();
                const savedScrollY = window.scrollY;
                renderActiveWorkout();
                if (pickerContext.mode === 'add' && activeWorkoutViewMode === 'focus') {
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                } else if (Math.abs(window.scrollY - savedScrollY) > 1) {
                    window.scrollTo({ top: savedScrollY, left: 0, behavior: 'instant' });
                }
                showToast(`Aktif antrenmanda "${newEx.name}" alternatifi seçildi!`);
            } else if (pickerContext.scope === 'weekly_preview' && window.pendingAiWeeklyPlan) {
                renderPendingWeeklyPlanPreview({ preserveScroll: true });
                showToast(`"${newEx.name}" alternatifi seçildi!`);
            } else {
                renderGeneratedWorkout({ preserveScroll: true });
                showToast(`"${newEx.name}" alternatifi seçildi!`);
            }
            playAlertSound();
        }

        // ==================== FINISHER & EXTRA EXERCISES SYSTEM ====================
        function openAddFinisherModal() {
            if (!activeWorkoutSession) {
                alert("Önce bir antrenman başlatmalısınız.");
                return;
            }
            const modal = document.getElementById('addFinisherModal');
            if (modal) modal.classList.add('active');
        }

        function closeAddFinisherModal() {
            const modal = document.getElementById('addFinisherModal');
            if (modal) modal.classList.remove('active');
        }

        function addPresetFinisher(presetKey) {
            if (!activeWorkoutSession) return;
            const presets = {
                core_armor: [
                    { id: 'bw_plank', name: 'Plank', equipment: 'bodyweight', muscle: 'Core, Karın', cue: 'Karnı ve kalçayı sıkın, düz bir hat koruyun.', category: 'core', weightKey: 'bw' },
                    { id: 'bw_hanging_knee_raise', name: 'Hanging Knee Raise', equipment: 'bodyweight', muscle: 'Alt Karın', cue: 'Salınım yapmadan dizleri göğse çekin.', category: 'core', weightKey: 'bw' }
                ],
                arms_pump: [
                    { id: 'db_hammer_curl', name: 'Dambıl Hammer Curl', equipment: 'dumbbell', muscle: 'Biceps, Ön Kol', cue: 'Dirsekleri gövdeye sabitleyin, nötr tutuşla kaldırın.', category: 'pull', weightKey: 'db_curl' },
                    { id: 'db_triceps_overhead', name: 'Dambıl Overhead Triceps', equipment: 'dumbbell', muscle: 'Triceps', cue: 'Dirsekleri açmadan baş arkasından yukarı itin.', category: 'push', weightKey: 'db_triceps' }
                ],
                shoulder_wings: [
                    { id: 'db_lateral_raise', name: 'Dambıl Lateral Raise', equipment: 'dumbbell', muscle: 'Yan Omuz', cue: 'Dirsekleri hafif bükülü tutarak yana açın.', category: 'push', weightKey: 'db_lateral' },
                    { id: 'mach_face_pull', name: 'Kablo / Lastik Face Pull', equipment: 'machine', muscle: 'Arka Omuz, Trapez', cue: 'Halatı alına doğru çekin, kürek kemiklerini sıkın.', category: 'pull', weightKey: 'mach_pull' }
                ],
                farmers_walk: [
                    { id: 'db_farmers_walk', name: 'Dambıl Çift Yürüyüş (Farmer’s Carry)', equipment: 'dumbbell', muscle: 'Kavrama, Trapez, Core', cue: 'Omuzlar geride, göğüs dik, kontrollü adımlarla yürüyün.', category: 'core', weightKey: 'db_carry' }
                ],
                cardio_burn: [
                    { id: 'db_swing', name: 'Dambıl / Kettlebell Swing', equipment: 'dumbbell', muscle: 'Kalça, Arka Bacak, Kondisyon', cue: 'Kalça menteşesiyle patlayıcı güç üretin.', category: 'legs_hinge', weightKey: 'db_swing' },
                    { id: 'bw_burpee', name: 'Burpee Finisher', equipment: 'bodyweight', muscle: 'Tüm Vücut, Kalp-Damar', cue: 'Hızlıca şınav pozisyonuna inip sıçrayarak kalkın.', category: 'conditioning', weightKey: 'bw' }
                ]
            };

            const selectedList = presets[presetKey];
            if (!selectedList) return;

            const user = getActiveUser();
            const weights = (user && user.weights) ? user.weights : {};

            selectedList.forEach(item => {
                const found = EXERCISES_DB.find(e => e.id === item.id) || item;
                const alreadyExists = activeWorkoutSession.exercises.some(e => e.id === found.id);
                if (!alreadyExists) {
                    activeWorkoutSession.exercises.push(found);
                }

                if (!alreadyExists || !Array.isArray(activeWorkoutSetsData[found.id]) || activeWorkoutSetsData[found.id].length === 0) {
                    const isBw = isExerciseBodyweight(found);
                    const isCardio = isExerciseCardioMinutes(found);
                    let defaultWeight = isCardio ? '' : getExerciseRememberedWeight(found);
                    if (isBw && !isCardio && (defaultWeight === '' || defaultWeight === null || isNaN(defaultWeight))) {
                        defaultWeight = 0;
                    }
                    const defaultReps = resolveDefaultExerciseSetTarget(found, '12');
                    activeWorkoutSetsData[found.id] = [
                        { setNo: 1, weight: defaultWeight, reps: defaultReps, completed: false, completedAt: null },
                        { setNo: 2, weight: defaultWeight, reps: defaultReps, completed: false, completedAt: null },
                        { setNo: 3, weight: defaultWeight, reps: defaultReps, completed: false, completedAt: null }
                    ];
                }
            });

            closeAddFinisherModal();
            activeFocusExIndex = activeWorkoutSession.exercises.length - 1;
            activeFocusSetIndex = 0;
            saveActiveWorkoutStateToStorage();
            renderActiveWorkout();
            playAlertSound();
            window.scrollTo({ top: 0, behavior: 'smooth' });
            alert("İlave Finisher seansınıza eklendi! Son egzersiz olarak odaklandınız.");
        }

        // ==================== BUG REPORT ENGINE ====================
        let currentBugReportTarget = null;
        let selectedBugCategory = 'image_mismatch';

        function openExerciseBugReportModal(exId, exName, imageSrc, equip, muscle, sourceScreen) {
            let finalName = exName || '';
            let finalImage = imageSrc || '';
            let finalEquip = equip || '';
            let finalMuscle = muscle || '';

            if (typeof EXERCISES_DB !== 'undefined' && Array.isArray(EXERCISES_DB)) {
                const ex = EXERCISES_DB.find(e => e.id === exId);
                if (ex) {
                    if (!finalName) finalName = ex.name;
                    if (!finalEquip) finalEquip = ex.equipment;
                    if (!finalMuscle) finalMuscle = ex.muscle;
                    if (!finalImage) {
                        const guide = (typeof exerciseGuideMap !== 'undefined' && exerciseGuideMap[ex.id]) || null;
                        if (guide && guide.form) finalImage = guide.form;
                        else if (ex.diagram) finalImage = ex.diagram;
                    }
                }
            }

            let autoScreen = sourceScreen;
            if (!autoScreen) {
                if (activeWorkoutSession) {
                    autoScreen = (activeWorkoutViewMode === 'focus') ? 'Canlı Antrenman (Odak Modu)' : 'Canlı Antrenman (Liste Görünümü)';
                } else {
                    const activeTab = document.querySelector('.tab-content.active');
                    if (activeTab) {
                        if (activeTab.id === 'generatorTab') autoScreen = 'Sihirbaz (Oluştur Sekmesi)';
                        else if (activeTab.id === 'activeWorkoutTab') autoScreen = 'Antrenman / Atölye';
                        else if (activeTab.id === 'historyTab') autoScreen = 'Geçmiş';
                        else if (activeTab.id === 'libraryTab') autoScreen = 'Kütüphane';
                        else autoScreen = activeTab.id;
                    } else {
                        autoScreen = 'Genel Egzersiz Kartı';
                    }
                }
            }

            currentBugReportTarget = {
                id: exId,
                name: finalName,
                imageSrc: finalImage || '',
                equipment: finalEquip || '',
                muscle: finalMuscle || '',
                sourceScreen: autoScreen
            };

            const exNameEl = document.getElementById('bugReportExName');
            const exMetaEl = document.getElementById('bugReportExMeta');
            const imgEl = document.getElementById('bugReportImgPreview');
            const imgBox = document.getElementById('bugReportImgPreviewBox');
            const noteEl = document.getElementById('bugReportUserNote');

            if (exNameEl) exNameEl.innerText = finalName;
            if (exMetaEl) exMetaEl.innerText = `[${autoScreen}] • ${finalEquip || 'Genel'} • ${finalMuscle || 'Kas'}`;
            if (noteEl) noteEl.value = '';

            if (imgEl && imgBox) {
                if (finalImage) {
                    imgEl.src = finalImage;
                    imgEl.style.display = 'block';
                } else {
                    imgEl.style.display = 'none';
                    imgBox.innerHTML = '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#64748B" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6.5 6.5h11M6.5 17.5h11M3 10v4M21 10v4M7 6v12M17 6v12"/></svg>';
                }
            }

            selectBugCategory('image_mismatch');
            const modal = document.getElementById('exerciseBugReportModal');
            if (modal) modal.classList.add('active');
        }

        function closeExerciseBugReportModal() {
            const modal = document.getElementById('exerciseBugReportModal');
            if (modal) modal.classList.remove('active');
            currentBugReportTarget = null;
        }

        function selectBugCategory(cat) {
            selectedBugCategory = cat;
            const cats = ['image_mismatch', 'equipment_mismatch', 'cue_technique', 'name_mismatch', 'other'];
            cats.forEach(c => {
                const el = document.getElementById('bugCat_' + c);
                if (el) el.classList.toggle('selected', c === cat);
            });
        }

        async function submitExerciseBugReport() {
            if (!currentBugReportTarget) return;

            const categoryLabels = {
                image_mismatch: "Görsel Harekete Uymuyor",
                equipment_mismatch: "Ekipman / Pozisyon Yanlış",
                cue_technique: "Form / İpucu Hatalı",
                name_mismatch: "İsim / Adlandırma Hatalı",
                other: "Diğer / Genel Aksaklık"
            };

            const user = getActiveUser();
            const noteVal = (document.getElementById('bugReportUserNote').value || '').trim();
            const docId = `bug_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;

            const report = {
                id: docId,
                exerciseId: currentBugReportTarget.id,
                exerciseName: currentBugReportTarget.name,
                category: selectedBugCategory,
                categoryLabel: categoryLabels[selectedBugCategory] || selectedBugCategory,
                userNote: noteVal,
                currentImageSrc: currentBugReportTarget.imageSrc || '',
                equipment: currentBugReportTarget.equipment || '',
                muscle: currentBugReportTarget.muscle || '',
                sourceScreen: currentBugReportTarget.sourceScreen || 'Egzersiz Kartı',
                workoutTitle: (activeWorkoutSession && activeWorkoutSession.title) ? activeWorkoutSession.title : (currentBugReportTarget.sourceScreen || 'Serbest İnceleme'),
                uid: (typeof fbAuth !== 'undefined' && fbAuth && fbAuth.currentUser ? fbAuth.currentUser.uid : ''),
                userId: getActiveUserId(),
                userName: (user && user.name) ? user.name : 'Sporcu',
                status: 'pending_ai_review',
                aiResolutionNote: '',
                createdAt: new Date().toISOString(),
                createdAtFormatted: new Date().toLocaleString('tr-TR')
            };

            try {
                let localReports = [];
                const raw = localStorage.getItem('celik_kodu_bug_reports');
                if (raw) localReports = JSON.parse(raw) || [];
                localReports.unshift(report);
                localStorage.setItem('celik_kodu_bug_reports', JSON.stringify(localReports));
            } catch(e) {}

            let cloudSaved = false;
            if (fbDb && isFirebaseReady && typeof fbAuth !== 'undefined' && fbAuth && fbAuth.currentUser && report.uid) {
                try {
                    await fbDb.collection('exercise_bug_reports').doc(docId).set({
                        ...report,
                        serverTimestamp: firebase.firestore.FieldValue.serverTimestamp()
                    });
                    cloudSaved = true;
                } catch(err) {
                    console.warn("Bulut bildirim yazma hatası (Yerelde saklandı):", err);
                }
            }

            closeExerciseBugReportModal();
            playAlertSound();
            alert("Geri bildiriminiz incelenmek üzere kaydedildi. Teşekkür ederiz!");
        }

        async function openBugReportsPoolModal() {
            const modal = document.getElementById('bugReportsPoolModal');
            if (modal) modal.classList.add('active');

            const isAdminUser = (typeof isVerifiedAdminSession === 'function') && isVerifiedAdminSession();
            const copyAdminBtn = document.getElementById('btnCopyBugReportsAdmin');
            if (copyAdminBtn) {
                copyAdminBtn.style.display = isAdminUser ? 'inline-block' : 'none';
            }

            const listEl = document.getElementById('bugReportsPoolList');
            const countEl = document.getElementById('bugPoolCountText');
            if (listEl) listEl.innerHTML = `<div style="text-align:center; padding:30px; color:var(--text-secondary);">Geri bildirimler yükleniyor...</div>`;

            let reports = [];

            if (fbDb && isFirebaseReady && typeof fbAuth !== 'undefined' && fbAuth && fbAuth.currentUser) {
                try {
                    const colRef = fbDb.collection('exercise_bug_reports');
                    const snap = isAdminUser
                        ? await colRef.get()
                        : await colRef.where('uid', '==', fbAuth.currentUser.uid).get();
                    snap.forEach(doc => {
                        const d = doc.data();
                        d._docId = doc.id;
                        reports.push(d);
                    });
                } catch(e) {
                    console.warn("Bulut bildirim okuma hatası:", e);
                }
            }

            if (reports.length === 0) {
                try {
                    const raw = localStorage.getItem('celik_kodu_bug_reports');
                    if (raw) reports = JSON.parse(raw) || [];
                } catch(e) {}
            }

            reports = (reports || []).filter(r => r && !String(r._docId || r.id || '').startsWith('garmin_relay_') && !r.payloadJson);

            if (countEl) countEl.innerText = `${reports.length} Geri Bildirim`;

            if (reports.length === 0) {
                if (listEl) {
                    listEl.innerHTML = `
                        <div style="text-align:center; padding:40px 20px; color:var(--text-secondary);">
                            <div style="font-size:14px; font-weight:800; color:#0F172A; margin-top:8px;">Henüz Bildirim Yok</div>
                            <p style="font-size:12px; margin-top:4px;">Şu an incelenmeyi bekleyen bir geri bildirim bulunmuyor.</p>
                        </div>
                    `;
                }
                return;
            }

            if (listEl) {
                listEl.innerHTML = reports.map(r => {
                    const docId = r._docId || r.id;
                    const isPending = r.status === 'pending_ai_review';
                    const isProcessed = r.status === 'ai_processed_awaiting_user_ok';
                    const statusText = isPending ? 'İnceleme Bekliyor' : (isProcessed ? 'Güncellendi (Onay Bekliyor)' : 'Tamamlandı');
                    const statusColor = isPending ? '#B45309' : (isProcessed ? '#1D4ED8' : '#15803D');

                    return `
                        <div class="bug-pool-card ${isPending ? 'pending' : (isProcessed ? 'processed' : 'resolved')}">
                            <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:8px;">
                                <div>
                                    <div style="font-size:14px; font-weight:900; color:#0F172A;">
                                        ${escapeHTML(r.exerciseName || r.exerciseId)}
                                    </div>
                                    <div style="font-size:11px; color:var(--gold); font-weight:700; margin-top:2px;">
                                        ${escapeHTML(r.categoryLabel || r.category)}
                                    </div>
                                </div>
                                <span style="font-size:10.5px; font-weight:800; padding:2px 7px; border-radius:4px; background:#F1F5F9; color:${statusColor};">
                                    ${statusText}
                                </span>
                            </div>

                            ${r.userNote ? `
                                <div style="font-size:12px; color:#475569; margin-top:8px; background:#F8FAFC; padding:6px 10px; border-radius:6px; border-left:2px solid var(--cyan);">
                                    <em>"${escapeHTML(r.userNote)}"</em>
                                </div>
                            ` : ''}

                            ${r.aiResolutionNote ? `
                                <div style="font-size:11.5px; color:#15803D; margin-top:6px; background:rgba(34,197,94,0.1); padding:6px 10px; border-radius:6px;">
                                    <strong>AI Notu:</strong> ${escapeHTML(r.aiResolutionNote)}
                                </div>
                            ` : ''}

                            <div style="display:flex; justify-content:space-between; align-items:center; margin-top:10px; font-size:10.5px; color:var(--text-secondary); flex-wrap:wrap; gap:6px;">
                                <span>${escapeHTML(r.createdAtFormatted || (r.createdAt ? r.createdAt.substring(0, 16) : ''))}</span>
                                <button type="button" class="btn btn-outline" style="border-color:#22c55e; color:#15803D; font-size:11px; padding:4px 10px; font-weight:800;" onclick="confirmAndDeleteBugReport(decodeURIComponent('${encodeURIComponent(docId)}'))">
                                    Listeden Kaldır
                                </button>
                            </div>
                        </div>
                    `;
                }).join('');
            }
        }

        function closeBugReportsPoolModal() {
            const modal = document.getElementById('bugReportsPoolModal');
            if (modal) modal.classList.remove('active');
        }

        async function confirmAndDeleteBugReport(docId) {
            if (!confirm("Bu geri bildirimi listeden kaldırmak istiyor musunuz?")) {
                return;
            }

            if (fbDb && isFirebaseReady && typeof fbAuth !== 'undefined' && fbAuth && fbAuth.currentUser) {
                try {
                    await fbDb.collection('exercise_bug_reports').doc(docId).delete();
                } catch(e) {
                    console.warn("Silme hatası:", e);
                }
            }

            try {
                const raw = localStorage.getItem('celik_kodu_bug_reports');
                if (raw) {
                    let list = JSON.parse(raw) || [];
                    list = list.filter(r => (r._docId !== docId && r.id !== docId));
                    localStorage.setItem('celik_kodu_bug_reports', JSON.stringify(list));
                }
            } catch(e) {}

            alert("Geri bildirim listeden kaldırıldı.");
            openBugReportsPoolModal();
        }

        async function copyBugReportsToClipboard() {
            let reports = [];
            if (fbDb && isFirebaseReady && typeof fbAuth !== 'undefined' && fbAuth && fbAuth.currentUser) {
                try {
                    const isAdminUser = (typeof isVerifiedAdminSession === 'function') && isVerifiedAdminSession();
                    const colRef = fbDb.collection('exercise_bug_reports');
                    const snap = isAdminUser
                        ? await colRef.get()
                        : await colRef.where('uid', '==', fbAuth.currentUser.uid).get();
                    snap.forEach(doc => {
                        const d = doc.data();
                        d._docId = doc.id;
                        reports.push(d);
                    });
                } catch(e) {}
            }
            if (reports.length === 0) {
                try {
                    const raw = localStorage.getItem('celik_kodu_bug_reports');
                    if (raw) reports = JSON.parse(raw) || [];
                } catch(e) {}
            }

            if (reports.length === 0) {
                alert("Havuzda bekleyen hata bildirimi bulunmuyor.");
                return;
            }

            let text = "Antrenman Asistanına Görev Emri:\n";
            text += "Aşağıdaki egzersiz hata bildirimleri antrenman esnasında bulut havuzuna kaydedildi. Lütfen kodda ve görsellerde düzeltmeleri yap:\n\n";

            reports.forEach((r, idx) => {
                text += `${idx + 1}. [${r.exerciseId}] ${r.exerciseName}\n`;
                text += `   - Hata Türü: ${r.categoryLabel || r.category}\n`;
                text += `   - Kullanıcı Notu: ${r.userNote || 'Belirtilmedi'}\n`;
                text += `   - Mevcut Görsel: ${r.currentImageSrc || 'Yok'}\n`;
                text += `   - Rapor ID: ${r._docId || r.id}\n\n`;
            });

            text += "Düzeltmeleri tamamladıktan sonra bana rapor ver, benden onay aldıktan sonra bu kayıtları sileceğiz.";

            try {
                await navigator.clipboard.writeText(text);
                alert("Hazır Talimat Metni panoya kopyalandı!\n\nŞimdi sohbet alanına yapıştırıp gönderebilirsiniz.");
            } catch(e) {
                prompt("Aşağıdaki metni kopyalayıp sohbete iletebilirsiniz:", text);
            }
        }

        function removeExerciseFromWorkout(exId, scope = 'generated') {
            const workout = scope === 'active' ? activeWorkoutSession : currentGeneratedWorkout;
            if (!workout) return;

            if (workout.exercises.length <= 1) {
                alert("Antrenmanda en az 1 egzersiz kalmalıdır!");
                return;
            }

            const ex = workout.exercises.find(e => e.id === exId);
            if (confirm(`"${ex ? ex.name : 'Bu egzersizi'}" antrenman programından kaldırmak istediğinize emin misiniz?`)) {
                workout.exercises = workout.exercises.filter(e => e.id !== exId);
                syncWorkoutPersistenceAfterEdit(workout, scope, exId, null);
                if (scope === 'active') {
                    saveActiveWorkoutStateToStorage();
                    const savedScrollY = window.scrollY;
                    renderActiveWorkout();
                    if (Math.abs(window.scrollY - savedScrollY) > 1) {
                        window.scrollTo({ top: savedScrollY, left: 0, behavior: 'instant' });
                    }
                } else if (scope === 'weekly_preview' && window.pendingAiWeeklyPlan) {
                    window.expandedWeeklyExIndex = null;
                    renderPendingWeeklyPlanPreview({ preserveScroll: true });
                } else {
                    window.expandedGeneratedExIndex = null;
                    renderGeneratedWorkout({ preserveScroll: true });
                }
            }
        }

        function swapSingleExercise(currentExId, scope = 'generated') {
            const workout = scope === 'active' ? activeWorkoutSession : currentGeneratedWorkout;
            if (!workout) return;

            const exIndex = workout.exercises.findIndex(e => e.id === currentExId);
            if (exIndex === -1) return;

            if (!window._sessionSwappedOutIds) window._sessionSwappedOutIds = new Set();
            window._sessionSwappedOutIds.add(currentExId);

            const currentEx = workout.exercises[exIndex];
            const usedIds = workout.exercises.map(e => e.id);
            const otherExercises = workout.exercises.filter((_, i) => i !== exIndex);
            const otherFamilies = new Set(
                otherExercises.map(e => getExerciseMovementFamily(e)).filter(Boolean)
            );
            const currentSubKey = getExerciseAnatomy(currentEx)?.subKey;
            const recentGenSet = new Set(getRecentGeneratedIds());
            const style = normalizeLegacyWorkoutStyle(workout.style || '');
            const wishParsed = (typeof parseUserWishConstraints === 'function' && workout.customWish)
                ? parseUserWishConstraints(workout.customWish, EXERCISES_DB, window.lastGeminiWishAnalysis)
                : { excludedIds: new Set(), excludedKeywords: [] };
            const blocked31 = new Set((workout.historyContext && workout.historyContext.adjacentBlockedSubKeys31) || []);

            const isSwapCandidateAllowed = (e, enforceAdjacent31 = true) => {
                if (!e || isExerciseExcludedByUser(e.id)) return false;
                if (!isExerciseEquipmentAvailable(e)) return false;
                if (usedIds.includes(e.id)) return false;
                if (otherFamilies.has(getExerciseMovementFamily(e))) return false;
                if (hasBiomechAngleAndMuscleConflict(e, otherExercises)) return false;
                if (wishParsed.excludedIds && wishParsed.excludedIds.has(e.id)) return false;
                const eNameLow = (e.name || '').toLocaleLowerCase('tr-TR');
                const eIdLow = (e.id || '').toLocaleLowerCase('tr-TR');
                const eFamLow = String(getExerciseMovementFamily(e) || '').toLocaleLowerCase('tr-TR');
                if (Array.isArray(wishParsed.excludedKeywords) && wishParsed.excludedKeywords.some(kw => kw.length >= 2 && (eNameLow.includes(kw) || eIdLow.includes(kw) || eFamLow.includes(kw)))) {
                    return false;
                }
                if (enforceAdjacent31 && blocked31.size > 0 && !workout.userConfirmedFatiguedSplit) {
                    const anat = getExerciseAnatomy(e);
                    const p31 = (anat && Array.isArray(anat.primarySubKeys)) ? anat.primarySubKeys : [];
                    if (p31.some(pk => blocked31.has(pk))) return false;
                }
                return true;
            };

            const filterSwapPool = (basePool) => {
                let candidates = basePool;
                if (style === 'paced_conditioning') {
                    const isoEx = /curl|extension|fly|raise|kickback|shrug|calf|wrist|face_pull|pullover|concentration|preacher|hammer/i;
                    const condOnly = candidates.filter(e => !isoEx.test(e.id || '') && !isoEx.test(e.name || ''));
                    if (condOnly.length > 0) candidates = condOnly;
                } else if (style === 'paced_strength') {
                    const strRe = /squat|deadlift|rdl|bench|press|row|pullup|chinup|pulldown|clean|thruster/i;
                    const strOnly = candidates.filter(e => strRe.test(e.id || '') || strRe.test(e.name || ''));
                    if (strOnly.length > 0) candidates = strOnly;
                }
                const notSwappedOut = candidates.filter(e => !window._sessionSwappedOutIds.has(e.id));
                if (notSwappedOut.length > 0) candidates = notSwappedOut;
                const notRecent = candidates.filter(e => !recentGenSet.has(e.id));
                if (notRecent.length > 0) candidates = notRecent;
                return candidates;
            };

            let pool = filterExercises(currentEx.category, usedIds).filter(e => isSwapCandidateAllowed(e, true));
            if (currentSubKey) {
                const sameSubPool = pool.filter(e => getExerciseAnatomy(e)?.subKey === currentSubKey);
                if (sameSubPool.length > 0) pool = sameSubPool;
            }
            let replacement = pickRandom(filterSwapPool(pool));
            if (!replacement) {
                let relatedCat = currentEx.category;
                if (currentEx.category === 'push') relatedCat = ['push', 'core'];
                else if (currentEx.category === 'pull') relatedCat = ['pull', 'core'];
                else if (currentEx.category === 'legs_quad' || currentEx.category === 'legs_hinge') relatedCat = ['legs_quad', 'legs_hinge', 'core'];

                const fallback = EXERCISES_DB.filter(e =>
                    isSwapCandidateAllowed(e, true) &&
                    (Array.isArray(relatedCat) ? relatedCat.includes(e.category) : e.category === relatedCat)
                );
                replacement = pickRandom(filterSwapPool(fallback));
            }
            if (!replacement && workout.userConfirmedFatiguedSplit) {
                const relaxedFallback = EXERCISES_DB.filter(e =>
                    isSwapCandidateAllowed(e, false) && e.category === currentEx.category
                );
                replacement = pickRandom(filterSwapPool(relaxedFallback));
            }

            if (replacement) {
                const normRep = normalizeExerciseTargetByMetricMode(replacement, currentEx.targetSets || 3, currentEx.targetReps || '8-12');
                const newExObj = Object.assign({}, replacement, {
                    targetSets: normRep.sets,
                    targetReps: normRep.reps,
                    logs: currentEx.logs || [],
                    blockType: currentEx.blockType,
                    blockLabel: currentEx.blockLabel,
                    blockHeader: currentEx.blockHeader,
                    pacedInfoStyle: currentEx.pacedInfoStyle || null,
                    customRest: currentEx.customRest
                });
                recordRecentGeneratedIds([replacement.id]);
                workout.exercises[exIndex] = newExObj;
                syncWorkoutPersistenceAfterEdit(workout, scope, currentExId, newExObj);
                if (scope === 'active') {
                    saveActiveWorkoutStateToStorage();
                    const savedScrollY = window.scrollY;
                    renderActiveWorkout();
                    if (Math.abs(window.scrollY - savedScrollY) > 1) {
                        window.scrollTo({ top: savedScrollY, left: 0, behavior: 'instant' });
                    }
                } else if (scope === 'weekly_preview' && window.pendingAiWeeklyPlan) {
                    renderPendingWeeklyPlanPreview({ preserveScroll: true });
                } else {
                    renderGeneratedWorkout({ preserveScroll: true });
                }
                playAlertSound();
            } else {
                alert("Seçili ekipman havuzunda bu kas grubu için başka alternatif bulunamadı.");
            }
        }

        // ==================== ÜRET SEKMESİ HIZLI KARDİYO (YÜRÜYÜŞ / KOŞU / KÜREK) ====================
        const GEN_QUICK_CARDIO_BRANCHES = {
            cond_walking: { id: 'cond_walking', label: 'Yürüyüş', defaultTitle: 'Tempolu Yürüyüş' },
            cond_running: { id: 'cond_running', label: 'Koşu', defaultTitle: 'Koşu Programı' },
            cond_indoor_row: { id: 'cond_indoor_row', label: 'Kürek', defaultTitle: 'Kürek Programı' }
        };

        let genQuickCardioState = {
            exId: 'cond_walking',
            selectedDateYMD: '',
            selectedDayIdx: new Date().getDay(),
            titleEditedManually: false
        };

        function resolveQuickCardioUpcomingDays(count = 7) {
            const out = [];
            const now = new Date();
            const shortDayNames = ['Paz', 'Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt'];
            for (let offset = 0; offset < count; offset++) {
                const dt = new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset, 12, 0, 0);
                const ymd = (typeof toLocalYmdString === 'function')
                    ? toLocalYmdString(dt)
                    : `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
                const dayIdx = dt.getDay();
                const plan = (typeof getPlanForDate === 'function')
                    ? getPlanForDate(dt)
                    : ((typeof getWeeklySchedule === 'function') ? getWeeklySchedule()[dayIdx] : null);
                const hasStrengthPlan = Boolean(plan && !plan.rest);
                out.push({
                    offset,
                    dayIdx,
                    dateYMD: ymd,
                    label: offset === 0 ? 'Bugün' : (offset === 1 ? 'Yarın' : shortDayNames[dayIdx]),
                    shortDate: `${String(dt.getDate()).padStart(2, '0')}/${String(dt.getMonth() + 1).padStart(2, '0')}`,
                    hasStrengthPlan,
                    planTitle: hasStrengthPlan ? String(plan.title || 'Antrenman').trim() : ''
                });
            }
            return out;
        }

        function ensureGeneratorQuickCardioModalEl() {
            let modal = document.getElementById('generatorQuickCardioModal');
            if (modal) return modal;
            modal = document.createElement('div');
            modal.id = 'generatorQuickCardioModal';
            modal.className = 'modal-overlay';
            modal.style.cssText = 'background:rgba(6,5,12,0.82); overscroll-behavior:contain; z-index:99990;';
            modal.onclick = function (e) {
                if (e.target === modal) closeGeneratorQuickCardioModal();
            };
            modal.innerHTML = `
                <div id="generatorQuickCardioModalBox" class="modal-box" style="background:#181530; color:#F8FAFC; border:1px solid rgba(167,139,250,0.28); border-radius:16px; max-width:420px; width:94%; padding:16px; overscroll-behavior:contain; box-shadow:0 20px 45px rgba(0,0,0,0.65);">
                    <div style="display:flex; justify-content:space-between; align-items:center; padding-bottom:10px; border-bottom:1px solid rgba(255,255,255,0.08);">
                        <span style="font-size:15px; font-weight:800; color:#FFFFFF; white-space:nowrap;">Hızlı Kardiyo Ekle</span>
                        <button type="button" onclick="closeGeneratorQuickCardioModal()" aria-label="Kapat" style="background:#121024; color:#CBD5E1; border:1px solid rgba(167,139,250,0.28); border-radius:8px; width:30px; height:30px; font-size:13px; font-weight:800; cursor:pointer;">✕</button>
                    </div>

                    <div id="genQuickCardioBranchRow" style="display:grid; grid-template-columns:repeat(3, minmax(0, 1fr)); gap:6px; margin-top:12px;"></div>

                    <div style="margin-top:12px;">
                        <label for="genQuickCardioTitleInput" style="display:block; font-size:11px; font-weight:800; color:#CBD5E1; margin-bottom:4px; letter-spacing:0.3px;">PROGRAM ADI</label>
                        <input id="genQuickCardioTitleInput" type="text" maxlength="60" autocomplete="off" oninput="onGenQuickCardioTitleInput()" style="width:100%; box-sizing:border-box; background:#121024; color:#FFFFFF; border:1px solid rgba(167,139,250,0.3); border-radius:10px; padding:9px 11px; font-size:13px; font-weight:700;">
                    </div>

                    <div style="margin-top:12px;">
                        <div style="font-size:11px; font-weight:800; color:#CBD5E1; margin-bottom:6px; letter-spacing:0.3px;">GÜN SEÇİMİ</div>
                        <div id="genQuickCardioDaysGrid" style="display:grid; grid-template-columns:repeat(4, minmax(0, 1fr)); gap:6px;"></div>
                    </div>

                    <div id="genQuickCardioHintLine" style="margin-top:10px; padding-top:8px; border-top:1px solid rgba(255,255,255,0.06); font-size:11.5px; color:#94A3B8; line-height:1.4;"></div>

                    <div style="display:flex; flex-direction:column; gap:7px; margin-top:12px;">
                        <button type="button" id="btnGenQuickCardioAndWatch" onclick="submitGeneratorQuickCardio(true, this)" style="width:100%; background:linear-gradient(135deg,#8B5CF6 0%,#6D28D9 100%); background-color:#6D28D9; color:#FFFFFF; border:none; border-radius:11px; padding:11px 12px; font-size:13px; font-weight:800; cursor:pointer;">
                            <span class="wk-garmin-send-action">Takvime Ekle ve Saate Gönder</span>
                        </button>
                        <button type="button" id="btnGenQuickCardioOnly" onclick="submitGeneratorQuickCardio(false, this)" style="width:100%; background:#121024; color:#CBD5E1; border:1px solid rgba(167,139,250,0.28); border-radius:11px; padding:9px 12px; font-size:12.5px; font-weight:700; cursor:pointer;">
                            Sadece Takvime Ekle
                        </button>
                    </div>
                </div>
            `;
            document.body.appendChild(modal);
            return modal;
        }

        function onGenQuickCardioTitleInput() {
            genQuickCardioState.titleEditedManually = true;
        }

        function renderGeneratorQuickCardioModalBody() {
            const branchRow = document.getElementById('genQuickCardioBranchRow');
            const titleInput = document.getElementById('genQuickCardioTitleInput');
            const daysGrid = document.getElementById('genQuickCardioDaysGrid');
            const hintLine = document.getElementById('genQuickCardioHintLine');
            const watchBtn = document.getElementById('btnGenQuickCardioAndWatch');
            if (!branchRow || !daysGrid) return;

            const days = resolveQuickCardioUpcomingDays(7);
            if (!genQuickCardioState.selectedDateYMD || !days.some(d => d.dateYMD === genQuickCardioState.selectedDateYMD)) {
                genQuickCardioState.selectedDateYMD = days[0].dateYMD;
                genQuickCardioState.selectedDayIdx = days[0].dayIdx;
            }

            branchRow.innerHTML = Object.values(GEN_QUICK_CARDIO_BRANCHES).map(b => {
                const isSel = b.id === genQuickCardioState.exId;
                return `
                    <button type="button" onclick="selectGeneratorQuickCardioType('${b.id}')" style="background:${isSel ? '#6D28D9' : '#121024'}; color:${isSel ? '#FFFFFF' : '#CBD5E1'}; border:1px solid ${isSel ? '#8B5CF6' : 'rgba(167,139,250,0.25)'}; border-radius:10px; padding:8px 6px; font-size:12px; font-weight:800; cursor:pointer;">
                        ${escapeHTML(b.label)}
                    </button>
                `;
            }).join('');

            const activeBranch = GEN_QUICK_CARDIO_BRANCHES[genQuickCardioState.exId] || GEN_QUICK_CARDIO_BRANCHES.cond_walking;
            if (titleInput && !genQuickCardioState.titleEditedManually) {
                titleInput.value = activeBranch.defaultTitle;
            }

            daysGrid.innerHTML = days.map(d => {
                const isSel = d.dateYMD === genQuickCardioState.selectedDateYMD;
                return `
                    <button type="button" onclick="selectGeneratorQuickCardioDay(${d.dayIdx}, '${d.dateYMD}')" style="background:${isSel ? '#2C2550' : '#121024'}; color:#FFFFFF; border:1px solid ${isSel ? '#8B5CF6' : 'rgba(167,139,250,0.22)'}; border-radius:10px; padding:6px 4px; cursor:pointer; display:flex; flex-direction:column; align-items:center; gap:2px; position:relative;">
                        <span style="font-size:11.5px; font-weight:800; color:${isSel ? '#FFFFFF' : '#E2E8F0'};">${escapeHTML(d.label)}</span>
                        <span style="font-size:10px; font-weight:600; color:#94A3B8;">${escapeHTML(d.shortDate)}</span>
                        ${d.hasStrengthPlan ? '<span title="Mevcut program korunur" style="width:6px; height:6px; border-radius:50%; background:#8B5CF6; position:absolute; top:4px; right:4px;"></span>' : ''}
                    </button>
                `;
            }).join('');

            const selDayObj = days.find(d => d.dateYMD === genQuickCardioState.selectedDateYMD) || days[0];
            if (hintLine) {
                hintLine.textContent = selDayObj.hasStrengthPlan
                    ? `${selDayObj.label} (${selDayObj.planTitle}) korunur; yanına süresiz açık ${activeBranch.label.toLowerCase()} programı eklenir.`
                    : `${selDayObj.label} gününe süresiz açık ${activeBranch.label.toLowerCase()} programı eklenir; bitince tüm saat verileri alınır.`;
            }

            if (watchBtn) {
                const watchActionEl = watchBtn.querySelector('.wk-garmin-send-action');
                const garminReady = typeof window.isGarminEnabledForCurrentUser === 'function'
                    && window.isGarminEnabledForCurrentUser()
                    && typeof window.hasGarminCredentialsConfigured === 'function'
                    && window.hasGarminCredentialsConfigured();
                if (watchActionEl) {
                    watchActionEl.textContent = garminReady ? 'Takvime Ekle ve Saate Gönder' : 'Takvime Ekle (Saati Bağla)';
                }
            }
        }

        function openGeneratorQuickCardioModal(exId = 'cond_walking', selectedDateYMD = '') {
            const validId = GEN_QUICK_CARDIO_BRANCHES[exId] ? exId : 'cond_walking';
            const days = resolveQuickCardioUpcomingDays(7);
            const matchedDay = selectedDateYMD ? days.find(d => d.dateYMD === selectedDateYMD) : null;
            const targetDay = matchedDay || days[0];
            genQuickCardioState = {
                exId: validId,
                selectedDateYMD: targetDay.dateYMD,
                selectedDayIdx: targetDay.dayIdx,
                titleEditedManually: false
            };
            const modal = ensureGeneratorQuickCardioModalEl();
            const titleInput = document.getElementById('genQuickCardioTitleInput');
            if (titleInput) titleInput.value = GEN_QUICK_CARDIO_BRANCHES[validId].defaultTitle;
            renderGeneratorQuickCardioModalBody();
            modal.classList.add('active');
            const box = document.getElementById('generatorQuickCardioModalBox');
            if (box) box.scrollTop = 0;
        }

        function closeGeneratorQuickCardioModal() {
            const modal = document.getElementById('generatorQuickCardioModal');
            if (modal) modal.classList.remove('active');
        }

        function selectGeneratorQuickCardioType(exId) {
            if (!GEN_QUICK_CARDIO_BRANCHES[exId]) return;
            genQuickCardioState.exId = exId;
            if (!genQuickCardioState.titleEditedManually) {
                const titleInput = document.getElementById('genQuickCardioTitleInput');
                if (titleInput) titleInput.value = GEN_QUICK_CARDIO_BRANCHES[exId].defaultTitle;
            }
            renderGeneratorQuickCardioModalBody();
        }

        function selectGeneratorQuickCardioDay(dayIdx, dateYMD) {
            genQuickCardioState.selectedDayIdx = Number(dayIdx);
            genQuickCardioState.selectedDateYMD = String(dateYMD || '');
            renderGeneratorQuickCardioModalBody();
        }

        async function submitGeneratorQuickCardio(sendToWatch = true, btnEl = null) {
            const exId = genQuickCardioState.exId || 'cond_walking';
            const branch = GEN_QUICK_CARDIO_BRANCHES[exId] || GEN_QUICK_CARDIO_BRANCHES.cond_walking;
            const titleInput = document.getElementById('genQuickCardioTitleInput');
            const customTitle = (titleInput && titleInput.value.trim()) ? titleInput.value.trim() : branch.defaultTitle;
            const days = resolveQuickCardioUpcomingDays(7);
            const selDay = days.find(d => d.dateYMD === genQuickCardioState.selectedDateYMD) || days[0];
            const dayIdx = selDay.dayIdx;
            const dateYMD = selDay.dateYMD;

            const ok = (typeof addExerciseToDaySchedule === 'function')
                ? addExerciseToDaySchedule(dayIdx, exId, 1, 'Program (Süresiz)', {
                    durationMin: 0,
                    distanceMeters: 0,
                    targetHeartrate: 0,
                    openDuration: true,
                    customTitle
                }, dateYMD)
                : false;

            if (!ok) {
                if (typeof showToast === 'function') showToast('Kardiyo programı takvime eklenemedi.');
                return false;
            }

            if (typeof renderCalendarScreen === 'function') renderCalendarScreen();
            if (typeof renderActiveWorkout === 'function') renderActiveWorkout();
            if (typeof renderAnalytics === 'function') renderAnalytics();

            if (!sendToWatch) {
                closeGeneratorQuickCardioModal();
                if (typeof showToast === 'function') {
                    showToast(`"${customTitle}" ${selDay.label} gününe süresiz program olarak eklendi.`);
                }
                return true;
            }

            const garminReady = typeof window.isGarminEnabledForCurrentUser === 'function'
                && window.isGarminEnabledForCurrentUser()
                && typeof window.hasGarminCredentialsConfigured === 'function'
                && window.hasGarminCredentialsConfigured();

            if (!garminReady) {
                closeGeneratorQuickCardioModal();
                if (typeof showToast === 'function') {
                    showToast(`"${customTitle}" takvime eklendi. Saate göndermek için saat bağlantısını açın.`);
                }
                if (typeof window.openGarminSetupModal === 'function') {
                    window.openGarminSetupModal();
                }
                return true;
            }

            try {
                if (typeof window.sendScheduledWorkoutToGarminWatch === 'function') {
                    await window.sendScheduledWorkoutToGarminWatch(dateYMD, btnEl);
                }
            } finally {
                closeGeneratorQuickCardioModal();
            }
            return true;
        }

        if (typeof window !== 'undefined') {
            window.openGeneratorQuickCardioModal = openGeneratorQuickCardioModal;
            window.closeGeneratorQuickCardioModal = closeGeneratorQuickCardioModal;
            window.selectGeneratorQuickCardioType = selectGeneratorQuickCardioType;
            window.selectGeneratorQuickCardioDay = selectGeneratorQuickCardioDay;
            window.onGenQuickCardioTitleInput = onGenQuickCardioTitleInput;
            window.submitGeneratorQuickCardio = submitGeneratorQuickCardio;
        }


