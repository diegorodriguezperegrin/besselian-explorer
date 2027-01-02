/* =========================================================================
   COSMOS MATARÓ - WIDGETS E INTERFAZ DE USUARIO 3D (sun_earth_moon_widgets.js)
   Itinerario guiado (Tour de meses lunares), widgets de resonancia orbital
   (Saros y Exeligmos), registro de eventos astronómicos, sliders de velocidad,
   diales orbitales y control colapsable de paneles laterales.
   ========================================================================= */

// Add an entry to the scrollable event log
        function addLogEntry(day, text) {
            if (!_eventLogContainerEl) _eventLogContainerEl = document.getElementById('event-log-container');
            if (!_eventLogContainerEl) return;
            
            const entry = document.createElement('div');
            entry.style.padding = '1px 0px';
            entry.style.color = 'var(--text-primary)';
            entry.style.lineHeight = '1.3';
            entry.style.fontSize = '0.78rem';
            entry.style.fontFamily = 'var(--font-body)';
            
            // Highlight the day number (simple text without color bars or empty spacing)
            entry.innerHTML = `<strong style="color: var(--solar-yellow); font-family: var(--font-heading); margin-right: 4px;">${MESSAGES.dayLogPrefix(day)}</strong> ${text}`;
            
            // Prepend so the newest event is always at the top
            _eventLogContainerEl.prepend(entry);
            
            // Limit the event log to the 10 most recent events
            while (_eventLogContainerEl.children.length > 10) {
                _eventLogContainerEl.removeChild(_eventLogContainerEl.lastChild);
            }
        }

        // Clear the entire event log
        function clearEventLog() {
            if (!_eventLogContainerEl) _eventLogContainerEl = document.getElementById('event-log-container');
            if (_eventLogContainerEl) _eventLogContainerEl.replaceChildren();
            lastMoonPhase = "";
            lastEclipseState = "Ninguno";
        }

// --- 10. INTERFAZ DE USUARIO E INTERACCIÓN ---
        const TIME_SPEED_STEPS = [0.25, 0.5, 1, 2, 5, 10];

        function formatTimeScaleLabel(v) {
            if (Math.abs(v - Math.round(v)) < 1e-6) return `${Math.round(v)}x`;
            return `${Number(v.toFixed(2))}x`;
        }

        function updateSpeedUI() {
            const valEl = document.getElementById('val-time-scale');
            if (valEl) valEl.innerText = formatTimeScaleLabel(multipliers.timeScale);
            const rewBtn = document.getElementById('btn-rewind');
            const fastBtn = document.getElementById('btn-fast-forward');
            if (rewBtn) rewBtn.style.opacity = (multipliers.timeScale <= TIME_SPEED_STEPS[0] + 1e-6) ? '0.4' : '1';
            if (fastBtn) fastBtn.style.opacity = (multipliers.timeScale >= TIME_SPEED_STEPS[TIME_SPEED_STEPS.length - 1] - 1e-6) ? '0.4' : '1';
        }

        function togglePlay() {
            isPlaying = !isPlaying;
            const btn = document.getElementById('btn-play');
            if (btn) {
                btn.innerHTML = isPlaying
                    ? '<i class="fa-solid fa-pause" aria-hidden="true"></i>'
                    : '<i class="fa-solid fa-play" aria-hidden="true"></i>';
                btn.className = 'player-segment-btn play-main';
            }
        }

        function updateTimeScale(val) {
            multipliers.timeScale = parseFloat(val);
            updateSpeedUI();
        }

        function changeTimeScaleStep(dir) {
            const cur = multipliers.timeScale;
            let idx = TIME_SPEED_STEPS.findIndex(s => Math.abs(s - cur) < 1e-6);
            let nextIdx = 2; // 1x por defecto
            if (idx !== -1) {
                nextIdx = Math.max(0, Math.min(TIME_SPEED_STEPS.length - 1, idx + dir));
            } else if (dir > 0) {
                nextIdx = TIME_SPEED_STEPS.findIndex(s => s > cur + 1e-6);
                if (nextIdx === -1) nextIdx = TIME_SPEED_STEPS.length - 1;
            } else {
                nextIdx = 0;
                for (let i = TIME_SPEED_STEPS.length - 1; i >= 0; i--) {
                    if (TIME_SPEED_STEPS[i] < cur - 1e-6) {
                        nextIdx = i;
                        break;
                    }
                }
            }
            updateTimeScale(TIME_SPEED_STEPS[nextIdx]);
        }

        function cycleTimeScale() {
            const cur = multipliers.timeScale;
            const idx = TIME_SPEED_STEPS.findIndex(s => Math.abs(s - cur) < 1e-6);
            const nextIdx = idx !== -1 ? (idx + 1) % TIME_SPEED_STEPS.length : 2;
            updateTimeScale(TIME_SPEED_STEPS[nextIdx]);
        }

        function updateSpeed(type, val) {
            multipliers[type] = parseFloat(val);
            
            // Map keys to labels
            let labelId = "";
            if (type === 'rotSun') labelId = 'val-rot-sun';
            else if (type === 'rotEarth') labelId = 'val-rot-earth';
            else if (type === 'rotMoon') labelId = 'val-rot-moon';
            else if (type === 'orbitEarth') labelId = 'val-orbit-earth';
            else if (type === 'orbitMoon') labelId = 'val-orbit-moon';
            else if (type === 'precessionEarth') labelId = 'val-precession-earth';
            else if (type === 'precessionMoon') labelId = 'val-precession-moon';
            else if (type === 'apsidesMoon') labelId = 'val-precession-apsides';
            
            document.getElementById(labelId).innerText = multipliers[type].toFixed(1) + 'x';
            
            // If locked and we changed orbit speed, keep rotation speed in sync
            if (type === 'orbitMoon' && isTidalLocked) {
                multipliers.rotMoon = multipliers.orbitMoon;
                const srm = document.getElementById('slider-rot-moon'); if (srm) srm.value = multipliers.orbitMoon.toFixed(1);
                const vrm = document.getElementById('val-rot-moon'); if (vrm) vrm.innerText = multipliers.orbitMoon.toFixed(1) + 'x';
            }
            
            // If user manually tweaks rotation speed, it must be different from orbit speed to break lock
            if (type === 'rotMoon' && isTidalLocked && multipliers.rotMoon !== multipliers.orbitMoon) {
                document.getElementById('check-tidal-lock').checked = false;
                isTidalLocked = false;
                const srm2 = document.getElementById('slider-rot-moon'); if (srm2) srm2.disabled = false;
            }
        }

        function toggleTidalLock(checked) {
            isTidalLocked = checked;
            const rotSlider = document.getElementById('slider-rot-moon');
            if (rotSlider) {
                if (checked) {
                    multipliers.rotMoon = multipliers.orbitMoon;
                    rotSlider.value = multipliers.orbitMoon.toFixed(1);
                    const rotVal = document.getElementById('val-rot-moon');
                    if (rotVal) rotVal.innerText = multipliers.orbitMoon.toFixed(1) + 'x';
                    rotSlider.disabled = true;
                } else {
                    rotSlider.disabled = false;
                }
            }
        }

        function updateAngle(type, val) {
            angles[type] = parseFloat(val);
            
            let labelId = "";
            if (type === 'obliqEarth') {
                labelId = 'val-obliq-earth';
                document.getElementById(labelId).innerText = angles.obliqEarth.toFixed(1) + '°';
            } else if (type === 'incMoon') {
                labelId = 'val-inc-moon';
                document.getElementById(labelId).innerText = angles.incMoon.toFixed(1) + '°';
            } else if (type === 'eccentricityMoon') {
                labelId = 'val-ecc-moon';
                document.getElementById(labelId).innerText = angles.eccentricityMoon.toFixed(3);
            }
            
            updatePositionsAndTilts();
            
            // Rebuild eclipse sectors: their angle depends on Moon's inclination
            if (type === 'incMoon' && eclipseSectorsMesh) {
                scene.remove(eclipseSectorsMesh);
                eclipseSectorsMesh = createEclipseSectorsMesh();
                eclipseSectorsMesh.visible = showHelpers.eclipseSectors;
                eclipseSectorsMesh.rotation.y = states.precessionMoon;
                scene.add(eclipseSectorsMesh);
            }
        }

        function toggleHelper(type, checked) {
            showHelpers[type] = checked;
            
            if (type === 'constellations') {
                if (constellationLines) constellationLines.visible = checked;
            } else if (type === 'orbits') {
                if (earthOrbitLine) earthOrbitLine.visible = checked;
                if (moonOrbitLine) moonOrbitLine.visible = checked;
                if (lineOfApsides) lineOfApsides.visible = checked;
            } else if (type === 'eclipticPlane') {
                if (eclipticPlaneMesh) eclipticPlaneMesh.visible = checked;
            } else if (type === 'eclipseSectors') {
                if (eclipseSectorsMesh) eclipseSectorsMesh.visible = checked;
            } else if (type === 'shadowFootprint') {
                showHelpers.shadowFootprint = checked;
                // shader uniform updated live each frame in animate loop
            } else if (type === 'axes') {
                if (earthAxisLine) earthAxisLine.visible = checked;
                if (eclipticAxisLine) eclipticAxisLine.visible = checked;
                if (moonAxisLine) moonAxisLine.visible = checked;
                if (moonOrbitAxisLine) moonOrbitAxisLine.visible = checked;
                if (moonDepthLine) moonDepthLine.visible = checked;
            } else if (type === 'celestialGrid') {
                if (celestialGrid) celestialGrid.visible = checked;
                if (celestialPrecessionCircle) celestialPrecessionCircle.visible = checked;
                if (celestialPrecessionCross) celestialPrecessionCross.visible = checked;
            } else if (type === 'geoGrids') {
                if (earthGeoGrid) earthGeoGrid.visible = checked;
                if (moonGeoGrid) moonGeoGrid.visible = checked;
            } else if (type === 'axisProjectionLine') {
                if (axisProjectionLine) axisProjectionLine.visible = checked;
                updateAxisProjectionLine();
            } else if (type === 'precessionMoon') {
                // Lunar nodal precession and Earth axis nutation are causally inseparable (same 18.6-yr period)
                const secPrec = document.getElementById('section-precession-moon');
                if (secPrec) {
                    secPrec.style.display = 'block';
                    secPrec.style.opacity = checked ? '1' : '0.45';
                    secPrec.style.pointerEvents = checked ? 'auto' : 'none';
                    secPrec.querySelectorAll('input').forEach(el => el.disabled = !checked);
                }
                nutationEnabled = checked;
                if (typeof clearEarthPrecessionTrail === 'function') clearEarthPrecessionTrail();
                updatePositionsAndTilts();
                // Do NOT reset states.precessionMoon — deactivating only pauses the movement
            } else if (type === 'subsolarPoint') {
                if (subsolarMarker) subsolarMarker.visible = checked;
                if (sublunarMarker) sublunarMarker.visible = checked;
                if (terminatorRing) terminatorRing.visible = checked;
            } else if (type === 'trajectoryTrails') {
                if (earthTrail) earthTrail.setVisible(checked);
                if (moonTrail) moonTrail.setVisible(checked);
                if (barycenterTrail) barycenterTrail.setVisible(checked && barycenterRadiusEarth > 0);
                if (!checked && typeof clearTrajectoryTrails === 'function') clearTrajectoryTrails();
                const btnClearTrails = document.getElementById('btn-clear-trails');
                if (btnClearTrails) {
                    btnClearTrails.style.opacity = checked ? '1' : '0.45';
                    btnClearTrails.disabled = !checked;
                }
            }
        }

        function updateEarthPrecessionRate(val) {
            precessionEarthDegPerYear = parseFloat(val);
            showHelpers.precessionEarth = precessionEarthDegPerYear > 0;
            const label = document.getElementById('val-precession-earth');
            if (label) {
                const lang = (document.documentElement.lang || 'es').toLowerCase().slice(0, 2);
                const unit = lang === 'ca' ? '°/any' : (lang === 'en' ? '°/yr' : '°/año');
                const formatted = (precessionEarthDegPerYear > 0 && precessionEarthDegPerYear < 0.1)
                    ? precessionEarthDegPerYear.toFixed(3)
                    : precessionEarthDegPerYear.toFixed(1);
                label.innerText = `${formatted} ${unit}`;
            }
        }

        function updateBarycenter(val) {
            barycenterRadiusEarth = parseFloat(val);
            const label = document.getElementById('val-barycenter');
            if (label) label.innerText = barycenterRadiusEarth.toFixed(2) + ' R⊕';
            const vis = barycenterRadiusEarth > 0;
            if (barycenterMarker) barycenterMarker.visible = vis;
            if (barycenterAxisLine) barycenterAxisLine.visible = vis;
            if (earthBaryOrbitLine) earthBaryOrbitLine.visible = vis;
            if (earthMoonBarLine) earthMoonBarLine.visible = vis;
            if (barycenterTrail) barycenterTrail.setVisible(showHelpers.trajectoryTrails && vis);
            if (typeof clearTrajectoryTrails === 'function') clearTrajectoryTrails();
            updatePositionsAndTilts();
        }

        function updateMoonOrbitScale(val) {
            const scale = Math.max(1.0, Math.min(3.0, parseFloat(val) || 1.0));
            currentScale.moonOrbitRadius = VISUAL_SCALE.moonOrbitRadius * scale;
            const label = document.getElementById('val-moon-orbit-scale');
            if (label) label.innerText = scale.toFixed(1) + 'x';
            if (typeof updateShadowFrustum === 'function') updateShadowFrustum();
            if (typeof eclipseSectorsMesh !== 'undefined' && eclipseSectorsMesh) {
                scene.remove(eclipseSectorsMesh);
                if (typeof dispose3DObject === 'function') dispose3DObject(eclipseSectorsMesh);
                eclipseSectorsMesh = createEclipseSectorsMesh();
                eclipseSectorsMesh.visible = showHelpers.eclipseSectors;
                eclipseSectorsMesh.rotation.y = states.precessionMoon;
                scene.add(eclipseSectorsMesh);
            }
            if (typeof clearTrajectoryTrails === 'function') clearTrajectoryTrails();
            updatePositionsAndTilts();
        }

        function updateNutationAmplitude(val) {
            nutationAmplitude = parseFloat(val);
            document.getElementById('val-nutation-amplitude').innerText = parseFloat(val).toFixed(1) + '°';
            if (typeof clearEarthPrecessionTrail === 'function') clearEarthPrecessionTrail(); // Clear trail to avoid jump artefact
        }

        function updateStarBrightness(val) {
            const factor = parseFloat(val);
            if (starsMaterial) {
                starsMaterial.opacity = factor;
                // Dynamically scale star point size from 0.5 to 5.0 to drastically increase perceived brightness
                starsMaterial.size = 0.5 + factor * 4.5;
            }
            document.getElementById('val-star-brightness').innerText = factor.toFixed(2) + 'x';
        }

        function updateGridBrightness(val) {
            const factor = parseFloat(val);
            const gridOpacity = factor * 0.4;
            if (celestialGrid && celestialGrid.material) {
                celestialGrid.material.opacity = gridOpacity;
            }
            if (celestialPrecessionCircle && celestialPrecessionCircle.material) {
                celestialPrecessionCircle.material.opacity = Math.min(1.0, gridOpacity * 2.5);
            }
            if (celestialPrecessionCross && celestialPrecessionCross.material) {
                celestialPrecessionCross.material.opacity = Math.min(1.0, gridOpacity * 5.0);
            }
            if (starsMaterial) {
                starsMaterial.opacity = Math.min(1.0, factor * 1.5);
                starsMaterial.size = 0.5 + factor * 4.5;
            }
            const displayEl = document.getElementById('val-grid-brightness');
            if (displayEl) displayEl.innerText = factor.toFixed(2) + 'x';
        }

        function updateEclipticIntensity(val) {
            const slider = document.getElementById('slider-ecliptic-intensity');
            const parsed = (val != null) ? parseFloat(val) : (slider ? parseFloat(slider.value) : 0.35);
            const k = Number.isFinite(parsed) ? Math.min(1.0, Math.max(0.05, parsed)) : 0.35;

            const chk = document.getElementById('check-show-ecliptic-plane');
            if (chk && !chk.checked && k > 0.05) {
                chk.checked = true;
                showHelpers.eclipticPlane = true;
                if (typeof eclipticPlaneMesh !== 'undefined' && eclipticPlaneMesh) {
                    eclipticPlaneMesh.visible = true;
                }
            }
            if (typeof eclipticPlaneMesh !== 'undefined' && eclipticPlaneMesh) {
                eclipticPlaneMesh.traverse((child) => {
                    if (child.material) {
                        child.material.opacity = k;
                    }
                });
            }
        }



        function resetSimulation() {
            // Restore default sliders values
            multipliers = {
                rotSun: 1.0,
                rotEarth: 1.0,
                rotMoon: 1.0,
                orbitEarth: 1.0,
                orbitMoon: 1.0,
                precessionEarth: 1.0,
                precessionMoon: 1.0,
                apsidesMoon: 1.0,
                timeScale: 1.0
            };
            angles = {
                obliqEarth: 23.4,
                incMoon: 5.1,
                eccentricityMoon: 0.055
            };
            isTidalLocked = true;
            isPlaying = true;
            
            // Reset sliders UI
            const sliderTimeScale = document.getElementById('slider-time-scale');
            if (sliderTimeScale) sliderTimeScale.value = 1.0;
            document.getElementById('slider-obliq-earth').value = 23.4;
            document.getElementById('slider-inc-moon').value = 5.1;

            // Reset labels UI
            updateTimeScale(1.0);
            document.getElementById('val-obliq-earth').innerText = '23.4°';
            document.getElementById('val-inc-moon').innerText = '5.1°';
            document.getElementById('slider-ecc-moon').value = 0.055;
            document.getElementById('val-ecc-moon').innerText = '0.055';

            document.getElementById('check-tidal-lock').checked = true;
            const btnPlay = document.getElementById('btn-play');
            if (btnPlay) {
                btnPlay.innerHTML = '<i class="fa-solid fa-pause" aria-hidden="true"></i>';
                btnPlay.className = 'player-segment-btn play-main';
            }
            
            // Starfield and Celestial Grid reset
            if (document.getElementById('check-show-constellations')) document.getElementById('check-show-constellations').checked = true;
            if (document.getElementById('check-show-grid')) document.getElementById('check-show-grid').checked = true;
            if (document.getElementById('check-show-geo-grids')) document.getElementById('check-show-geo-grids').checked = true;
            showHelpers.constellations = true;
            showHelpers.celestialGrid = true;
            showHelpers.geoGrids = true;
            showHelpers.eclipticPlane = true;
            if (document.getElementById('check-show-ecliptic-plane')) document.getElementById('check-show-ecliptic-plane').checked = true;
            const eclipticSlider = document.getElementById('slider-ecliptic-intensity');
            if (eclipticSlider) eclipticSlider.value = 0.35;
            updateEclipticIntensity(0.35);
            if (constellationLines) constellationLines.visible = true;
            updateGridBrightness(0.5);
            
            // Scale reset
            currentScale = { ...VISUAL_SCALE };
            const moonOrbitScaleSlider = document.getElementById('slider-moon-orbit-scale');
            if (moonOrbitScaleSlider) moonOrbitScaleSlider.value = 1.0;
            const moonOrbitScaleVal = document.getElementById('val-moon-orbit-scale');
            if (moonOrbitScaleVal) moonOrbitScaleVal.innerText = '1.0x';
            if (typeof eclipseSectorsMesh !== 'undefined' && eclipseSectorsMesh) {
                scene.remove(eclipseSectorsMesh);
                if (typeof dispose3DObject === 'function') dispose3DObject(eclipseSectorsMesh);
                eclipseSectorsMesh = createEclipseSectorsMesh();
                eclipseSectorsMesh.visible = showHelpers.eclipseSectors;
                eclipseSectorsMesh.rotation.y = states.precessionMoon;
                scene.add(eclipseSectorsMesh);
            }
            
            // Reset shadow camera properties
            if (typeof updateShadowFrustum === 'function') {
                updateShadowFrustum();
            } else if (shadowLight && shadowLight.shadow && shadowLight.shadow.camera) {
                shadowLight.shadow.camera.left = -35;
                shadowLight.shadow.camera.right = 35;
                shadowLight.shadow.camera.top = 35;
                shadowLight.shadow.camera.bottom = -35;
                shadowLight.shadow.camera.near = 20;
                shadowLight.shadow.camera.far = 260;
                shadowLight.shadow.camera.updateProjectionMatrix();
            }
            
            // Precessions and Helpers reset
            showHelpers.precessionEarth = false;
            showHelpers.precessionMoon = false;
            showHelpers.subsolarPoint = false;
            showHelpers.trajectoryTrails = false;
            barycenterRadiusEarth = 0.73;
            precessionEarthDegPerYear = 0.014;
            multipliers.precessionEarth = 1.0;
            multipliers.precessionMoon = 1.0;
            
            document.getElementById('check-precession-moon').checked = false;
            if (document.getElementById('check-show-subsolar')) document.getElementById('check-show-subsolar').checked = false;
            if (document.getElementById('slider-barycenter')) document.getElementById('slider-barycenter').value = 0.73;
            if (document.getElementById('slider-precession-earth')) document.getElementById('slider-precession-earth').value = 0.014;
            if (document.getElementById('check-trajectory-trails')) document.getElementById('check-trajectory-trails').checked = false;
            updateBarycenter(0.73);
            updateEarthPrecessionRate(0.014);
            toggleHelper('trajectoryTrails', false);
            if (typeof clearTrajectoryTrails === 'function') clearTrajectoryTrails();
            document.getElementById('slider-precession-moon').value = 1.0;
            document.getElementById('slider-precession-apsides').value = 1.0;
            document.getElementById('val-precession-moon').innerText = '1.0x';
            document.getElementById('val-precession-apsides').innerText = '1.0x';
            const secPrec = document.getElementById('section-precession-moon');
            if (secPrec) {
                secPrec.style.display = 'block';
                secPrec.style.opacity = '0.45';
                secPrec.style.pointerEvents = 'none';
                secPrec.querySelectorAll('input').forEach(el => el.disabled = true);
            }
            // Nutation reset (auto-linked to lunar nodal precession)
            nutationEnabled   = false;
            nutationAmplitude = 2.0;
            document.getElementById('slider-nutation-amplitude').value = 2.0;
            document.getElementById('val-nutation-amplitude').innerText = '2.0°';
            if (typeof clearPrecessionTrails === 'function') clearPrecessionTrails();
            
            // Re-create universe with full GPU memory disposal
            if (sunGroup) { dispose3DObject(sunGroup); scene.remove(sunGroup); }
            if (earthGroup) { dispose3DObject(earthGroup); scene.remove(earthGroup); }
            
            // Clear Event Log
            clearEventLog();
            lastLoggedYear = 1;
            lastSeason = "";
            
            if (earthOrbitLine) { dispose3DObject(earthOrbitLine); scene.remove(earthOrbitLine); }
            if (celestialGrid && scene) { dispose3DObject(celestialGrid); scene.remove(celestialGrid); }
            if (starfield && scene) { dispose3DObject(starfield); scene.remove(starfield); }
            if (constellationLines && scene) { dispose3DObject(constellationLines); scene.remove(constellationLines); }
            if (celestialPrecessionCircle && scene) { dispose3DObject(celestialPrecessionCircle); scene.remove(celestialPrecessionCircle); }
            if (celestialPrecessionCross && scene) { dispose3DObject(celestialPrecessionCross); scene.remove(celestialPrecessionCross); }
            if (axisProjectionLine && scene) { dispose3DObject(axisProjectionLine); scene.remove(axisProjectionLine); }
            if (earthPrecessionTrail && scene) {
                const obj = earthPrecessionTrail.line || earthPrecessionTrail;
                dispose3DObject(obj);
                scene.remove(obj);
            }
            if (eclipticPlaneMesh && scene) { dispose3DObject(eclipticPlaneMesh); scene.remove(eclipticPlaneMesh); }
            if (eclipseSectorsMesh && scene) { dispose3DObject(eclipseSectorsMesh); scene.remove(eclipseSectorsMesh); }
            
            createUniverse();
            createVisualHelpers();
            
            // Reset animation variables
            states = {
                rotSun: 0,
                rotEarth: 0,
                rotMoon: 0,
                orbitEarth: INITIAL_EARTH_ORBIT,
                orbitMoon: 0,
                precessionEarth: 0,
                precessionMoon: 0,
                apsidesMoon: 0,
                days: 0
            };
            
            if (typeof clearPrecessionTrails === 'function') clearPrecessionTrails();
            
            setCameraPreset('sun');
            controls.reset();
        }

        function toggleHelp() {
            document.getElementById('help-modal-overlay').classList.toggle('open');
        }

        // Control de Colapso y Reapertura de Paneles (Izquierdo y Derecho)
        const panelLeft = document.getElementById('main-panel');
        const panelRight = document.getElementById('settings-panel');
        const btnToggleLeft = document.getElementById('btn-toggle-left');
        const btnToggleRight = document.getElementById('btn-toggle-right');
        const btnReopenLeft = document.getElementById('btn-reopen-left');
        const btnReopenRight = document.getElementById('btn-reopen-right');
        const btnReopenDock = document.getElementById('btn-reopen-dock');

        function syncTopNavPosition() {
            const navBar = document.getElementById('top-nav-bar');
            const dock = document.getElementById('playback-dock');
            const leftOpen = !!(panelLeft && panelLeft.style.display !== 'none');
            const rightOpen = !!(panelRight && panelRight.style.display !== 'none');
            const dockOpen = !!(dock && !dock.classList.contains('collapsed'));
            const isSmall = window.innerWidth <= 900;

            if (btnReopenLeft) btnReopenLeft.style.display = leftOpen ? 'none' : 'inline-flex';
            if (btnReopenRight) btnReopenRight.style.display = rightOpen ? 'none' : 'inline-flex';
            if (btnReopenDock) btnReopenDock.style.display = dockOpen ? 'none' : 'inline-flex';

            if (!navBar) return;
            navBar.style.left = '15px';

            if (leftOpen && panelLeft) {
                if (btnReopenLeft) {
                    btnReopenLeft.style.position = '';
                    btnReopenLeft.style.top = '';
                    btnReopenLeft.style.left = '';
                    btnReopenLeft.style.zIndex = '';
                }
                if (!isSmall && (!rightOpen || !dockOpen)) {
                    const targetMaxH = `${Math.max(220, window.innerHeight - 30 - (navBar.offsetHeight || 40) - 8)}px`;
                    if (panelLeft.style.maxHeight !== targetMaxH) panelLeft.style.maxHeight = targetMaxH;
                } else if (panelLeft.style.maxHeight) {
                    panelLeft.style.maxHeight = '';
                }
                const sideBottom = panelLeft.offsetTop + panelLeft.offsetHeight;
                navBar.style.top = `${sideBottom + 8}px`;
            } else if (isSmall && rightOpen && panelRight) {
                if (panelLeft && panelLeft.style.maxHeight) panelLeft.style.maxHeight = '';
                if (btnReopenLeft) {
                    btnReopenLeft.style.position = 'fixed';
                    btnReopenLeft.style.top = '15px';
                    btnReopenLeft.style.left = '15px';
                    btnReopenLeft.style.zIndex = '1350';
                }
                const rightBottom = panelRight.offsetTop + panelRight.offsetHeight;
                navBar.style.top = `${rightBottom + 8}px`;
            } else {
                if (panelLeft && panelLeft.style.maxHeight) panelLeft.style.maxHeight = '';
                if (btnReopenLeft) {
                    btnReopenLeft.style.position = '';
                    btnReopenLeft.style.top = '';
                    btnReopenLeft.style.left = '';
                    btnReopenLeft.style.zIndex = '';
                }
                navBar.style.top = '15px';
            }
            if (typeof positionTourCardDefault === 'function') {
                positionTourCardDefault();
            }
        }

        function togglePlaybackDock(open) {
            const dock = document.getElementById('playback-dock');
            if (dock) {
                dock.classList.toggle('collapsed', !open);
                if (open && typeof clampPlaybackDock === 'function') clampPlaybackDock();
            }
            if (btnReopenDock) btnReopenDock.style.display = open ? 'none' : 'inline-flex';
            syncTopNavPosition();
        }

        function openLeftPanel() {
            if (panelLeft) panelLeft.style.display = 'flex';
            if (btnReopenLeft) btnReopenLeft.style.display = 'none';
            if (window.innerWidth <= 768 && panelRight) {
                panelRight.style.display = 'none';
                if (btnReopenRight) btnReopenRight.style.display = 'inline-flex';
            }
            syncTopNavPosition();
        }

        function closeLeftPanel() {
            if (panelLeft) panelLeft.style.display = 'none';
            if (btnReopenLeft) btnReopenLeft.style.display = 'inline-flex';
            syncTopNavPosition();
        }

        function openRightPanel() {
            if (panelRight) panelRight.style.display = 'flex';
            if (btnReopenRight) btnReopenRight.style.display = 'none';
            if (window.innerWidth <= 768 && panelLeft) {
                panelLeft.style.display = 'none';
                if (btnReopenLeft) btnReopenLeft.style.display = 'inline-flex';
            }
            syncTopNavPosition();
        }

        function closeRightPanel() {
            if (panelRight) panelRight.style.display = 'none';
            if (btnReopenRight) btnReopenRight.style.display = 'inline-flex';
            syncTopNavPosition();
        }

        window.addEventListener('resize', syncTopNavPosition);
        if (typeof ResizeObserver !== 'undefined') {
            let navRaf = 0;
            const ro = new ResizeObserver(() => {
                if (navRaf) cancelAnimationFrame(navRaf);
                navRaf = requestAnimationFrame(() => {
                    navRaf = 0;
                    syncTopNavPosition();
                });
            });
            if (panelLeft) ro.observe(panelLeft);
            if (panelRight) ro.observe(panelRight);
        }
        syncTopNavPosition();
        updateSpeedUI();

        function bringFloatingToFront(panelEl) {
            const dock = document.getElementById('playback-dock');
            const card = document.getElementById('tour-card');
            if (dock && dock !== panelEl) dock.style.zIndex = '32';
            if (card && card !== panelEl) card.style.zIndex = '32';
            if (panelEl) panelEl.style.zIndex = '36';
        }

        function clampPlaybackDock() {
            const dock = document.getElementById('playback-dock');
            if (!dock || !dock.classList.contains('is-user-dragged')) return;
            const rect = dock.getBoundingClientRect();
            const maxL = Math.max(8, window.innerWidth - rect.width - 8);
            const maxT = Math.max(8, window.innerHeight - rect.height - 8);
            const l = Math.min(Math.max(8, parseFloat(dock.style.left) || rect.left), maxL);
            const t = Math.min(Math.max(8, parseFloat(dock.style.top) || rect.top), maxT);
            dock.style.left = `${l}px`;
            dock.style.top = `${t}px`;
        }

        (function setupPlaybackDockDrag() {
            const dock = document.getElementById('playback-dock');
            const handle = dock ? dock.querySelector('.playback-dock-top') : null;
            if (!dock || !handle) return;

            dock.addEventListener('pointerdown', () => {
                bringFloatingToFront(dock);
            });

            function resetDockPosition() {
                dock.classList.remove('is-user-dragged');
                dock.style.left = '';
                dock.style.top = '';
                dock.style.right = '';
                dock.style.bottom = '';
                dock.style.transform = '';
            }

            handle.addEventListener('dblclick', (e) => {
                if (e.target.closest('button, .panel-toggle, a')) return;
                resetDockPosition();
            });

            let lastTapTime = 0;
            handle.addEventListener('touchend', (e) => {
                if (e.target.closest('button, .panel-toggle, a')) return;
                const now = Date.now();
                if (now - lastTapTime < 350) {
                    resetDockPosition();
                    lastTapTime = 0;
                } else {
                    lastTapTime = now;
                }
            }, { passive: true });

            let dragging = false, sx = 0, sy = 0, sl = 0, st = 0;
            handle.addEventListener('pointerdown', (e) => {
                if (e.target.closest('button, .panel-toggle, a')) return;
                if (e.pointerType === 'mouse' && e.button !== 0) return;
                const rect = dock.getBoundingClientRect();
                sx = e.clientX; sy = e.clientY;
                sl = rect.left; st = rect.top;
                dragging = true;
                bringFloatingToFront(dock);
                document.body.classList.add('is-dragging-panel');
                dock.classList.add('is-user-dragged');
                handle.classList.add('is-dragging');
                handle.setPointerCapture(e.pointerId);
                dock.style.left = `${sl}px`;
                dock.style.top = `${st}px`;
                dock.style.right = 'auto';
                dock.style.bottom = 'auto';
                dock.style.transform = 'none';
                e.preventDefault();
            });
            handle.addEventListener('pointermove', (e) => {
                if (!dragging) return;
                const rect = dock.getBoundingClientRect();
                const maxL = Math.max(8, window.innerWidth - rect.width - 8);
                const maxT = Math.max(8, window.innerHeight - rect.height - 8);
                const nl = Math.min(Math.max(8, sl + (e.clientX - sx)), maxL);
                const nt = Math.min(Math.max(8, st + (e.clientY - sy)), maxT);
                dock.style.left = `${nl}px`;
                dock.style.top = `${nt}px`;
            });
            const stopDrag = (e) => {
                if (!dragging) return;
                dragging = false;
                document.body.classList.remove('is-dragging-panel');
                handle.classList.remove('is-dragging');
                if (handle.hasPointerCapture && handle.hasPointerCapture(e.pointerId)) {
                    handle.releasePointerCapture(e.pointerId);
                }
            };
            handle.addEventListener('pointerup', stopDrag);
            handle.addEventListener('pointercancel', stopDrag);
            window.addEventListener('resize', clampPlaybackDock);
        })();

        let _tourStatusTimer = null;

        function announceTourPosition(key) {
            const statusEl = document.getElementById('tour-drag-status');
            if (!statusEl) return;
            const lang = (document.documentElement.lang || 'es').toLowerCase().slice(0, 2);
            const dict = {
                reset: {
                    es: 'Posición restablecida',
                    ca: 'Posició restablerta',
                    en: 'Position reset'
                },
                left: {
                    es: 'Ventana movida a la izquierda',
                    ca: "Finestra moguda a l'esquerra",
                    en: 'Window moved left'
                },
                right: {
                    es: 'Ventana movida a la derecha',
                    ca: 'Finestra moguda a la dreta',
                    en: 'Window moved right'
                },
                up: {
                    es: 'Ventana movida hacia arriba',
                    ca: 'Finestra moguda amunt',
                    en: 'Window moved up'
                },
                down: {
                    es: 'Ventana movida hacia abajo',
                    ca: 'Finestra moguda avall',
                    en: 'Window moved down'
                }
            };
            const msg = (dict[key] && (dict[key][lang] || dict[key].es)) || '';
            statusEl.textContent = msg;
            if (_tourStatusTimer) clearTimeout(_tourStatusTimer);
            _tourStatusTimer = setTimeout(() => {
                statusEl.textContent = '';
                _tourStatusTimer = null;
            }, 1000);
        }

        function positionTourCardDefault() {
            const card = document.getElementById('tour-card');
            if (!card || card.style.display === 'none' || card.classList.contains('is-user-dragged')) return;

            const leftPanel = document.getElementById('main-panel');
            const navBar = document.getElementById('top-nav-bar');

            card.style.left = '15px';
            card.style.right = 'auto';
            card.style.transform = 'none';

            if (leftPanel && leftPanel.style.display !== 'none' && leftPanel.offsetHeight > 0) {
                let anchorBottom = leftPanel.offsetTop + leftPanel.offsetHeight;
                if (navBar && navBar.offsetHeight > 0) {
                    anchorBottom = Math.max(anchorBottom, navBar.offsetTop + navBar.offsetHeight);
                }
                const desiredTop = anchorBottom + 12;
                const availH = window.innerHeight - desiredTop - 15;
                if (availH >= 200) {
                    card.style.top = `${desiredTop}px`;
                    card.style.bottom = 'auto';
                    card.style.maxHeight = `${availH}px`;
                } else {
                    card.style.top = 'auto';
                    card.style.bottom = '15px';
                    card.style.maxHeight = `${Math.max(180, window.innerHeight - 30)}px`;
                }
            } else {
                card.style.top = 'auto';
                card.style.bottom = '15px';
                card.style.maxHeight = `${Math.max(200, window.innerHeight - 80)}px`;
            }
        }

        function moveTourCardTo(left, top) {
            const card = document.getElementById('tour-card');
            if (!card) return;
            card.style.maxHeight = '';
            const margin = 8;
            const maxL = Math.max(margin, window.innerWidth - card.offsetWidth - margin);
            const maxT = Math.max(margin, window.innerHeight - card.offsetHeight - margin);
            const clampedL = Math.min(Math.max(margin, left), maxL);
            const clampedT = Math.min(Math.max(margin, top), maxT);

            card.classList.add('is-user-dragged');
            card.style.left = `${clampedL}px`;
            card.style.top = `${clampedT}px`;
            card.style.right = 'auto';
            card.style.bottom = 'auto';
            card.style.transform = 'none';
        }

        function clampTourCard() {
            const card = document.getElementById('tour-card');
            if (!card || card.style.display === 'none' || !card.classList.contains('is-user-dragged') || card.offsetWidth === 0) return;
            const rect = card.getBoundingClientRect();
            const curL = parseFloat(card.style.left);
            const curT = parseFloat(card.style.top);
            moveTourCardTo(Number.isFinite(curL) ? curL : rect.left, Number.isFinite(curT) ? curT : rect.top);
        }

        function resetTourCardPosition(announce) {
            const card = document.getElementById('tour-card');
            if (!card) return;
            card.classList.remove('is-user-dragged');
            card.style.left = '';
            card.style.top = '';
            card.style.right = '';
            card.style.bottom = '';
            card.style.transform = '';
            card.style.maxHeight = '';
            positionTourCardDefault();
            if (announce) announceTourPosition('reset');
        }

        (function setupTourCardDrag() {
            const card = document.getElementById('tour-card');
            const header = document.getElementById('tour-card-header');
            const dragHandle = document.getElementById('tour-drag-handle');
            if (!card || !header) return;

            card.addEventListener('pointerdown', () => {
                bringFloatingToFront(card);
            });

            header.addEventListener('dblclick', (e) => {
                if (e.target.closest('.panel-toggle, button, a')) return;
                resetTourCardPosition(true);
            });

            let lastTapTime = 0;
            header.addEventListener('touchend', (e) => {
                if (e.target.closest('.panel-toggle, button, a')) return;
                const now = Date.now();
                if (now - lastTapTime < 350) {
                    resetTourCardPosition(true);
                    lastTapTime = 0;
                } else {
                    lastTapTime = now;
                }
            }, { passive: true });

            let armed = false;
            let dragging = false;
            let activePointerId = null;
            let startX = 0, startY = 0;
            let offsetX = 0, offsetY = 0;

            function clearDragState() {
                armed = false;
                dragging = false;
                activePointerId = null;
                document.body.classList.remove('is-dragging-panel');
                card.classList.remove('is-dragging');
                header.classList.remove('is-dragging');
                if (dragHandle) dragHandle.classList.remove('is-dragging');
            }

            header.addEventListener('pointerdown', (e) => {
                if (e.pointerType === 'mouse' && e.button !== 0) return;
                const control = e.target.closest('button, input, select, textarea, a, .panel-toggle');
                if (control && control !== dragHandle) return;

                const rect = card.getBoundingClientRect();
                activePointerId = e.pointerId;
                startX = e.clientX;
                startY = e.clientY;
                offsetX = e.clientX - rect.left;
                offsetY = e.clientY - rect.top;
                armed = true;
                dragging = false;
                bringFloatingToFront(card);
                header.setPointerCapture(e.pointerId);
                if (control !== dragHandle) {
                    e.preventDefault();
                }
            });

            header.addEventListener('pointermove', (e) => {
                if (!armed || e.pointerId !== activePointerId) return;
                if (!dragging) {
                    if (Math.hypot(e.clientX - startX, e.clientY - startY) < 4) return;
                    dragging = true;
                    document.body.classList.add('is-dragging-panel');
                    card.classList.add('is-dragging');
                    header.classList.add('is-dragging');
                    if (dragHandle) dragHandle.classList.add('is-dragging');
                }
                moveTourCardTo(e.clientX - offsetX, e.clientY - offsetY);
            });

            const finishPointerDrag = (e) => {
                if (!armed || e.pointerId !== activePointerId) return;
                if (header.hasPointerCapture && header.hasPointerCapture(e.pointerId)) {
                    try { header.releasePointerCapture(e.pointerId); } catch (_) {}
                }
                clearDragState();
            };

            header.addEventListener('pointerup', finishPointerDrag);
            header.addEventListener('pointercancel', finishPointerDrag);
            header.addEventListener('lostpointercapture', clearDragState);

            if (dragHandle) {
                dragHandle.addEventListener('keydown', (e) => {
                    const step = e.shiftKey ? 48 : 16;
                    let dx = 0, dy = 0, dirKey = null;
                    if (e.key === 'ArrowLeft') { dx = -step; dirKey = 'left'; }
                    else if (e.key === 'ArrowRight') { dx = step; dirKey = 'right'; }
                    else if (e.key === 'ArrowUp') { dy = -step; dirKey = 'up'; }
                    else if (e.key === 'ArrowDown') { dy = step; dirKey = 'down'; }
                    else if (e.key === 'Home') {
                        e.preventDefault();
                        resetTourCardPosition(true);
                        return;
                    } else {
                        return;
                    }
                    e.preventDefault();
                    bringFloatingToFront(card);
                    const rect = card.getBoundingClientRect();
                    moveTourCardTo(rect.left + dx, rect.top + dy);
                    announceTourPosition(dirKey);
                });
            }

            const syncTourCardBounds = () => {
                if (card.classList.contains('is-user-dragged')) {
                    clampTourCard();
                } else {
                    positionTourCardDefault();
                }
            };
            window.addEventListener('resize', syncTourCardBounds);
            if (typeof ResizeObserver !== 'undefined') {
                let tourResizeRaf = 0;
                const tourRo = new ResizeObserver(() => {
                    if (tourResizeRaf) cancelAnimationFrame(tourResizeRaf);
                    tourResizeRaf = requestAnimationFrame(() => {
                        tourResizeRaf = 0;
                        syncTourCardBounds();
                    });
                });
                tourRo.observe(card);
            }
        })();

        // Clickable help popover on .has-help labels (in addition to native hover title)
        (function setupLabelHelpPopover() {
            let activeTrigger = null;
            const popover = document.createElement('div');
            popover.className = 'cosmos-help-popover';
            popover.style.display = 'none';
            document.body.appendChild(popover);

            function hideHelpPopover() {
                popover.style.display = 'none';
                activeTrigger = null;
            }

            document.addEventListener('click', (e) => {
                const trigger = e.target.closest('.has-help');
                if (trigger) {
                    const msg = trigger.getAttribute('title');
                    if (!msg) return;
                    if (trigger.closest('label')) e.preventDefault();
                    if (activeTrigger === trigger && popover.style.display === 'block') {
                        hideHelpPopover();
                        return;
                    }
                    activeTrigger = trigger;
                    popover.textContent = msg;
                    popover.style.display = 'block';

                    const rect = trigger.getBoundingClientRect();
                    const popW = popover.offsetWidth || 260;
                    const popH = popover.offsetHeight || 60;
                    const left = Math.min(Math.max(10, rect.left), window.innerWidth - popW - 10);
                    const top = (rect.bottom + 6 + popH <= window.innerHeight - 10)
                        ? rect.bottom + 6
                        : Math.max(10, rect.top - popH - 6);
                    popover.style.left = `${left}px`;
                    popover.style.top = `${top}px`;
                    return;
                }
                if (popover.style.display === 'block' && !popover.contains(e.target)) {
                    hideHelpPopover();
                }
            });

            document.addEventListener('keydown', (e) => {
                if (e.key === 'Escape') hideHelpPopover();
            });
        })();

        function togglePanel() {
            if (panelLeft && panelLeft.style.display === 'none') {
                openLeftPanel();
            } else {
                closeLeftPanel();
            }
        }

        function appendToRightPanelsContainer(panelEl) {
            const container = document.getElementById('right-panels-container');
            if (container && panelEl) {
                container.appendChild(panelEl);
            }
        }

        function toggleEventLog(show) {
            const panel = document.getElementById('dashboard-panel');
            const chk = document.getElementById('check-show-event-log');
            if (chk) chk.checked = show;

            if (show) {
                appendToRightPanelsContainer(panel);
                if (panel) panel.style.display = 'flex';
            } else {
                if (panel) panel.style.display = 'none';
            }
        }

        function closeEventLog() {
            toggleEventLog(false);
        }

        // ═════════════════════════════════════════════════════════════════════════════
        // MÓDULO ITINERARIO EDUCATIVO GUIADO (MESES LUNARES 3D)
        // ═════════════════════════════════════════════════════════════════════════════
        const TOUR_STEPS = [
            {
                title: "1. Mes sinódico (fases lunares)",
                sub: "Duración media: 29.53059 días (Varía 29.18 - 29.93d)",
                text: "Mide el ciclo completo de las fases (de Luna Nueva a Luna Nueva). Debido a la excentricidad de la órbita lunar y terrestre, su duración real varía entre 29.18 y 29.93 días (con una media de 29.53 días). Como la Tierra se mueve alrededor del Sol, la Luna debe girar ~389° para alinearse.",
                presetCam: "earth",
                timeScale: 0.8,
                color: "#38bdf8",
                incMoon: 5.1,
                showOrbits: true,
                showNodes: false
            },
            {
                title: "2. Mes draconítico o nodal (eclipses)",
                sub: "Duración: 27.21222 días • Inclinación 5.14° y Nodos ☊/☋",
                text: "Mide el tiempo entre dos pasos por el mismo Nodo orbital. La órbita lunar está inclinada 5.14° respecto a la Eclíptica. ¡Solo hay eclipses cuando la Luna pasa cerca de un nodo en Luna Nueva o Llena!",
                presetCam: "earth",
                timeScale: 0.5,
                color: "#38bdf8",
                incMoon: 5.1,
                showOrbits: true,
                showNodes: true
            },
            {
                title: "3. Mes anomalístico (perigeo y apogeo)",
                sub: "Duración: 27.55455 días • Órbita Elíptica y Distancia",
                text: "Mide el tiempo entre dos pasos por el Perigeo (máxima cercanía). La excentricidad cambia el tamaño aparente de la Luna: si un eclipse solar ocurre en Perigeo es TOTAL; cerca del Apogeo es ANULAR.",
                presetCam: "earth",
                timeScale: 0.4,
                color: "#38bdf8",
                incMoon: 5.1,
                showOrbits: true,
                showNodes: true
            },
            {
                title: "4. Sinfonía de Saros (resonancia)",
                sub: "223 Sinódicos ≈ 242 Draconíticos ≈ 239 Anomalísticos",
                text: "¡La gran coincidencia astronómica! Al cabo de 18 años, 11 días y 8 horas (6585.32 días), los 3 períodos coinciden simultáneamente. Esto hace que se repita exactamente la misma disposición relativa entre los tres marcadores orbitales (y, si ocurre en Luna Nueva/Llena cerca de un nodo, la misma serie o familia de eclipses).",
                presetCam: "earth",
                timeScale: 0.4,
                color: "#38bdf8",
                incMoon: 5.1,
                showOrbits: true,
                showNodes: true
            },
            {
                title: "5. El Exeligmos (Trisaros / gran rueda)",
                sub: "54 años y 33 días • 669 Sinódicos ≈ 726 Draconíticos ≈ 717 Anomalísticos",
                text: "El Exeligmos (o Trisaros) es la gran resonancia de 3 ciclos Saros (54 años y 33 días). Al triplicar las 8 horas sobrantes del Saros (3 × 8h = 24h), la Tierra completa un número entero exacto de giros diurnos. ¡El eclipse se repite no solo con la misma geometría orbital, sino en la misma longitud geográfica y hora local en la Tierra!",
                presetCam: "earth",
                timeScale: 0.4,
                color: "#a855f7",
                incMoon: 5.1,
                showOrbits: true,
                showNodes: true
            }
        ];

        let currentTourStep = 0;
        let isTourActive = false;
        let isTourPanelOpen = false;

        function uncollapsePrecessionSection() {
            openLeftPanel();

            const sliderEarth = document.getElementById('slider-precession-earth');
            if (precessionEarthDegPerYear <= 0) {
                if (sliderEarth) sliderEarth.value = 45;
                updateEarthPrecessionRate(45);
            }

            const chkMoon = document.getElementById('check-precession-moon');
            const secMoon = document.getElementById('section-precession-moon');
            if (chkMoon) chkMoon.checked = true;
            if (secMoon) secMoon.style.display = 'block';

            // Activar visualización en el motor 3D
            if (typeof toggleHelper === 'function') {
                toggleHelper('precessionMoon', true);
            }
        }

        function toggleTourPanel(forceState) {
            const card = document.getElementById('tour-card');
            
            if (typeof forceState === 'boolean') {
                isTourPanelOpen = forceState;
            } else {
                isTourPanelOpen = !isTourPanelOpen;
            }

            const chkMain = document.getElementById('check-show-tour');
            if (chkMain) chkMain.checked = isTourPanelOpen;

            if (isTourPanelOpen) {
                if (card) {
                    card.style.display = 'flex';
                    bringFloatingToFront(card);
                }
                uncollapsePrecessionSection();
                setTourActive(true);
                applyTourStep(currentTourStep);
                positionTourCardDefault();
                clampTourCard();
                requestAnimationFrame(() => {
                    positionTourCardDefault();
                    clampTourCard();
                });
            } else {
                if (card) card.style.display = 'none';
                setTourActive(false);
            }
        }

        function setTourActive(active) {
            isTourActive = active;
            const precSection = document.getElementById('section-precession-container');
            if (precSection) {
                if (active) {
                    precSection.classList.add('disabled-by-tour');
                    precSection.querySelectorAll('input, button').forEach(el => el.disabled = true);
                } else {
                    precSection.classList.remove('disabled-by-tour');
                    precSection.querySelectorAll('input, button').forEach(el => el.disabled = false);
                }
            }
        }

        function applyTourStep(stepIdx) {
            currentTourStep = stepIdx;
            const step = TOUR_STEPS[stepIdx];

            // Bloquear los controles de Precesión y Ángulos
            setTourActive(true);

            const titleEl = document.getElementById('tour-step-title');
            if (titleEl) titleEl.innerText = step.title;

            const subEl = document.getElementById('tour-step-sub');
            if (subEl) {
                subEl.innerText = step.sub;
                subEl.style.color = step.color;
            }

            const textEl = document.getElementById('tour-step-text');
            if (textEl) textEl.innerText = step.text;

            const contentBox = document.getElementById('tour-content-box');
            if (contentBox) contentBox.style.borderLeftColor = step.color;

            const dots = document.querySelectorAll('.tour-dot');
            dots.forEach((dot, idx) => {
                dot.classList.toggle('active', idx === stepIdx);
                if (idx === stepIdx) dot.style.background = step.color;
                else dot.style.background = 'rgba(255, 255, 255, 0.15)';
            });

            const prevBtn = document.getElementById('btn-tour-prev');
            if (prevBtn) {
                prevBtn.style.display = stepIdx === 0 ? 'none' : 'inline-flex';
            }

            const nextBtn = document.getElementById('btn-tour-next');
            if (nextBtn) nextBtn.innerText = stepIdx === TOUR_STEPS.length - 1 ? 'Reiniciar 🔄' : 'Siguiente ▶';

            // Activar ajustes de simulación Three.js
            if (typeof setCameraPreset === 'function') setCameraPreset(step.presetCam);
            if (typeof updateTimeScale === 'function') {
                const timeSlider = document.getElementById('slider-time-scale');
                if (timeSlider) timeSlider.value = step.timeScale;
                updateTimeScale(step.timeScale);
            }
            if (typeof updateAngle === 'function') {
                const incSlider = document.getElementById('slider-inc-moon');
                if (incSlider) incSlider.value = step.incMoon;
                updateAngle('incMoon', step.incMoon);
            }
            if (typeof toggleHelper === 'function') {
                const chkOrbits = document.getElementById('check-show-orbits');
                if (chkOrbits) { chkOrbits.checked = step.showOrbits; toggleHelper('orbits', step.showOrbits); }
                const chkNodes = document.getElementById('check-precession-moon');
                if (chkNodes) { chkNodes.checked = step.showNodes; toggleHelper('precessionMoon', step.showNodes); }
            }

            if (stepIdx === 3) {
                sarosStartDays = states.days;
                const badgeEl = document.getElementById('saros-coincidence-badge');
                if (badgeEl) badgeEl.style.display = 'none';
            } else if (stepIdx === 4) {
                exeligmosStartDays = states.days;
            }
            updateSarosWidget();
            updateExeligmosWidget();
        }

        // ═════════════════════════════════════════════════════════════════════════════
        // WIDGET TELEMETRÍA DE RESONANCIA DE SAROS (PASO 4)
        // ═════════════════════════════════════════════════════════════════════════════
        let sarosStartDays = 0;

        function updateSarosWidget() {
            if (currentTourStep !== 3 || !isTourActive || !isTourPanelOpen) {
                const widget = document.getElementById('saros-widget');
                if (widget) widget.style.display = 'none';
                return;
            }

            let widget = document.getElementById('saros-widget');
            if (!widget) {
                const contentBox = document.getElementById('tour-content-box');
                if (!contentBox) return;
                widget = document.createElement('div');
                widget.id = 'saros-widget';
                widget.style.cssText = 'margin-top: 14px; padding: 12px; background: rgba(10, 14, 22, 0.85); border: 1px solid rgba(56, 189, 248, 0.3); border-radius: 10px; font-family: "Plus Jakarta Sans", sans-serif;';
                widget.innerHTML = `
                    <div style="margin-bottom: 4px;">
                        <button id="btn-fast-saros" class="btn btn-primary" style="width: 100%; font-size: 0.82rem; font-weight: 700; padding: 8px 12px; border-radius: 8px; display: flex; align-items: center; justify-content: center; gap: 8px; cursor: pointer;" onclick="fastForwardSaros()">
                            <i class="fa-solid fa-bolt"></i> Simular Saros (18a 11d 8h)
                        </button>
                    </div>
                    <div id="saros-coincidence-badge" style="display: none; margin-top: 10px; padding: 8px 10px; background: rgba(52, 211, 153, 0.18); border: 1px solid #34d399; border-radius: 8px; text-align: center; color: #34d399; font-weight: 700; font-size: 0.82rem; line-height: 1.35; box-shadow: 0 0 12px rgba(52, 211, 153, 0.25);">
                        <div><i class="fa-solid fa-circle-check"></i> ¡1 CICLO SAROS COMPLETADO!</div>
                        <div style="font-weight: 500; font-size: 0.74rem; color: #cbd5e1; margin-top: 3px;">+223 Sinódicos ≈ +242 Draconíticos ≈ +239 Anomalísticos.<br><span style="color: #67e8f9;">Simulación pausada para comprobar los marcadores.</span></div>
                    </div>
                `;
                contentBox.appendChild(widget);
            }
            widget.style.display = 'block';
        }

        function fastForwardSaros() {
            const SAROS_DAYS = 6585.32135; // 18 años, 11 días, 7.7 horas (223 meses sinódicos exactos)
            const deltaYears = SAROS_DAYS / 365.24219;
            const deltaAngleEarth = deltaYears * Math.PI * 2;
            
            // Avanzar el sistema orbital por la resonancia armónica de Saros:
            // 1 Saros = 223 meses Sinódicos ≈ 242 meses Draconíticos ≈ 239 meses Anomalísticos
            states.orbitEarth += deltaAngleEarth;
            states.orbitMoon += 239 * Math.PI * 2;
            states.precessionMoon -= (deltaYears / 18.61) * Math.PI * 2;
            states.apsidesMoon += (deltaYears / 8.8504 + deltaYears / 18.61) * Math.PI * 2;
            
            // En 1 Saros (8h sobrantes), la rotación diurna terrestre se desplaza 1/3 de vuelta (120° al Oeste)
            states.rotEarth += deltaAngleEarth + (1 / 3) * Math.PI * 2;
            
            states.days += Math.floor(SAROS_DAYS);
            
            // Pausar la simulación para permitir inspeccionar los marcadores con calma
            if (isPlaying) {
                togglePlay();
            }
            
            updatePositionsAndTilts();
            
            const badgeEl = document.getElementById('saros-coincidence-badge');
            if (badgeEl) {
                badgeEl.style.display = 'block';
            }
        }

        // ═════════════════════════════════════════════════════════════════════════════
        // WIDGET TELEMETRÍA DE RESONANCIA DE EXELIGMOS / TRISAROS (PASO 5)
        // ═════════════════════════════════════════════════════════════════════════════
        let exeligmosStartDays = 0;

        function updateExeligmosWidget() {
            if (currentTourStep !== 4 || !isTourActive || !isTourPanelOpen) {
                const widget = document.getElementById('exeligmos-widget');
                if (widget) widget.style.display = 'none';
                return;
            }

            let widget = document.getElementById('exeligmos-widget');
            if (!widget) {
                const contentBox = document.getElementById('tour-content-box');
                if (!contentBox) return;
                widget = document.createElement('div');
                widget.id = 'exeligmos-widget';
                widget.style.cssText = 'margin-top: 14px; padding: 12px; background: rgba(18, 12, 28, 0.85); border: 1px solid rgba(168, 85, 247, 0.4); border-radius: 10px; font-family: "Plus Jakarta Sans", sans-serif;';
                widget.innerHTML = `
                    <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 4px;">
                        <span style="font-size: 0.82rem; font-weight: 600; color: #cbd5e1;">Meses Sinódicos:</span>
                        <span id="exeligmos-count-num" style="font-size: 0.92rem; font-weight: 700; color: #c084fc;">0 / 669</span>
                    </div>
                    <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px;">
                        <span style="font-size: 0.78rem; font-weight: 600; color: #94a3b8;">Ciclos Saros completados:</span>
                        <span id="exeligmos-saros-num" style="font-size: 0.82rem; font-weight: 700; color: #fef08a;">0 / 3 Saros</span>
                    </div>
                    <div style="width: 100%; height: 8px; background: rgba(255, 255, 255, 0.08); border-radius: 4px; overflow: hidden; margin-bottom: 10px;">
                        <div id="exeligmos-progress-fill" style="width: 0%; height: 100%; background: linear-gradient(90deg, #c084fc, #38bdf8, #fef08a); transition: width 0.1s linear;"></div>
                    </div>
                    <div style="margin-bottom: 6px;">
                        <button id="btn-fast-exeligmos" class="btn" style="width: 100%; font-size: 0.78rem; padding: 6px 12px; border-radius: 6px; background: rgba(168, 85, 247, 0.2); border: 1px solid #a855f7; color: #e9d5ff; font-weight: 700; cursor: pointer;" onclick="fastForwardExeligmos()">⚡ Simular Exeligmos (54a 33d)</button>
                    </div>
                    <div id="exeligmos-coincidence-badge" style="display: none; margin-top: 10px; padding: 8px 10px; background: rgba(168, 85, 247, 0.22); border: 1px solid #a855f7; border-radius: 8px; text-align: center; color: #f3e8ff; font-weight: 700; font-size: 0.84rem; box-shadow: 0 0 14px rgba(168, 85, 247, 0.35);">
                        ¡GRAN RESONANCIA DE EXELIGMOS ALCANZADA!
                        <div style="font-weight: 500; font-size: 0.74rem; color: #cbd5e1; margin-top: 3px;">Misma hora local y misma longitud geográfica en la Tierra</div>
                    </div>
                `;
                contentBox.appendChild(widget);
            }
            widget.style.display = 'block';

            const elapsedDays = Math.max(0, states.days - exeligmosStartDays);
            const synodicCount = Math.floor(elapsedDays / 29.53059);
            const sarosCount = Math.min(3, Math.floor(synodicCount / 223));
            const pct = Math.min(100, Math.floor((synodicCount / 669) * 100));

            const countNumEl = document.getElementById('exeligmos-count-num');
            if (countNumEl) countNumEl.innerText = `${synodicCount} / 669 (${pct}%)`;

            const sarosNumEl = document.getElementById('exeligmos-saros-num');
            if (sarosNumEl) sarosNumEl.innerText = `${sarosCount} / 3 Saros`;

            const fillEl = document.getElementById('exeligmos-progress-fill');
            if (fillEl) fillEl.style.width = `${pct}%`;

            const badgeEl = document.getElementById('exeligmos-coincidence-badge');
            if (badgeEl) {
                badgeEl.style.display = synodicCount >= 669 ? 'block' : 'none';
            }
        }

        function fastForwardExeligmos() {
            const EXELIGMOS_DAYS = 3 * 6585.32135; // 54 años, 33 días (669 meses sinódicos exactos = 3 Saros)
            const deltaYears = EXELIGMOS_DAYS / 365.24219;
            const deltaAngleEarth = deltaYears * Math.PI * 2;
            
            // Avanzar el sistema orbital por la gran resonancia entera exacta de Exeligmos (3 Saros):
            // +669 meses Sinódicos, +726 meses Draconíticos, +717 meses Anomalísticos
            states.orbitEarth += deltaAngleEarth;
            states.orbitMoon += 717 * Math.PI * 2;
            states.precessionMoon -= (deltaYears / 18.61) * Math.PI * 2;
            states.apsidesMoon += (deltaYears / 8.8504 + deltaYears / 18.61) * Math.PI * 2;
            
            // Giro diurno de la Tierra: En 3 Saros (1 Exeligmos), 3 x (1/3 de vuelta) = 1 vuelta entera (360° = 0° desplazamiento relativo)
            // La rotación de la Tierra vuelve a presentar la EXACTA MATEIXA cara/longitud geográfica de cara al Sol/Luna
            states.rotEarth += deltaAngleEarth;
            
            states.days += Math.floor(EXELIGMOS_DAYS);
            
            // Establecer el nuevo día actual como la base para el siguiente Exeligmos
            exeligmosStartDays = states.days;
            
            if (isPlaying) {
                togglePlay();
            }
            
            updatePositionsAndTilts();
            updateExeligmosWidget();
        }

        function navigateTour(direction) {
            let nextStep = currentTourStep + direction;
            if (nextStep < 0) nextStep = 0;
            if (nextStep >= TOUR_STEPS.length) nextStep = 0;
            applyTourStep(nextStep);
        }

// Exposición en ámbito global window para compatibilidad file:/// y desacoplamiento
if (typeof window !== 'undefined') {
    window.addLogEntry = addLogEntry;
    window.clearEventLog = clearEventLog;
    window.togglePlay = togglePlay;
    window.updateTimeScale = updateTimeScale;
    window.changeTimeScaleStep = changeTimeScaleStep;
    window.cycleTimeScale = cycleTimeScale;
    window.togglePlaybackDock = togglePlaybackDock;
    window.updateSpeed = updateSpeed;
    window.toggleTidalLock = toggleTidalLock;
    window.updateAngle = updateAngle;
    window.toggleHelper = toggleHelper;
    window.updateBarycenter = updateBarycenter;
    window.updateMoonOrbitScale = updateMoonOrbitScale;
    window.updateEarthPrecessionRate = updateEarthPrecessionRate;
    window.updateNutationAmplitude = updateNutationAmplitude;
    window.updateStarBrightness = updateStarBrightness;
    window.updateGridBrightness = updateGridBrightness;
    window.updateEclipticIntensity = updateEclipticIntensity;
    window.resetSimulation = resetSimulation;
    window.toggleHelp = toggleHelp;
    window.openLeftPanel = openLeftPanel;
    window.closeLeftPanel = closeLeftPanel;
    window.openRightPanel = openRightPanel;
    window.closeRightPanel = closeRightPanel;
    window.togglePanel = togglePanel;
    window.toggleEventLog = toggleEventLog;
    window.closeEventLog = closeEventLog;
    window.uncollapsePrecessionSection = uncollapsePrecessionSection;
    window.toggleTourPanel = toggleTourPanel;
    window.positionTourCardDefault = positionTourCardDefault;
    window.clampTourCard = clampTourCard;
    window.resetTourCardPosition = resetTourCardPosition;
    window.setTourActive = setTourActive;
    window.applyTourStep = applyTourStep;
    window.navigateTour = navigateTour;
    window.updateSarosWidget = updateSarosWidget;
    window.fastForwardSaros = fastForwardSaros;
    window.updateExeligmosWidget = updateExeligmosWidget;
    window.fastForwardExeligmos = fastForwardExeligmos;
}
