/* =========================================================================
   COSMOS MATARÓ - GESTOR DE PANELES Y NAVEGACIÓN UI (shared_ui_panels.js)
   Módulo unificado para Solar Eclipse Explorer (SEE) y Lunar Eclipse Explorer (LEE).
   Control de paneles flotantes arrastrables (drag & drop), elevación al frente
   (z-index dinámico), sincronización de barra superior y pila adaptativa para móviles.
   ========================================================================= */

const _domCache = new Map();
function getDOM(id) {
    if (typeof document === 'undefined' || !document.getElementById) return null;
    const cached = _domCache.get(id);
    if (cached && cached.isConnected) return cached;
    const el = document.getElementById(id);
    if (el) {
        _domCache.set(id, el);
    } else {
        _domCache.delete(id);
    }
    return el;
}

if (typeof window !== 'undefined') {
    window.getDOM = getDOM;
}

function _getDOM(id) {
    return getDOM(id);
}

function updateTopNavButtonsState() {
            const sidePanel = getDOM('sidebar-panel');
            const setPanel = getDOM('settings-panel');
            const limbPanel = getDOM('lunar-limb-panel');
            const dockPanel = getDOM('playback-dock');
            const navBar = getDOM('top-nav-bar');

            const sideOpen = sidePanel && !sidePanel.classList.contains('collapsed');
            const setOpen = setPanel && !setPanel.classList.contains('collapsed');
            const limbOpen = limbPanel && !limbPanel.classList.contains('collapsed');
            const dockOpen = dockPanel && !dockPanel.classList.contains('collapsed');

            const btnSide = getDOM('btn-reopen-left');
            const btnSet = getDOM('btn-reopen-right');
            const btnDock = getDOM('btn-reopen-dock');
            const btnLimb = getDOM('btn-reopen-limb');

            const isTeleView = (typeof currentActiveView !== 'undefined') && currentActiveView === 'telescopic';
            const showLimbBtn = isTeleView && getDOM('chk-show-lunar-limb')?.checked;

            if (btnSide) { btnSide.style.display = sideOpen ? 'none' : 'inline-flex'; btnSide.classList.remove('active-nav'); }
            if (btnSet) { btnSet.style.display = setOpen ? 'none' : 'inline-flex'; btnSet.classList.remove('active-nav'); }
            if (btnDock) { btnDock.style.display = dockOpen ? 'none' : 'inline-flex'; btnDock.classList.remove('active-nav'); }
            if (btnLimb) { btnLimb.style.display = (showLimbBtn && !limbOpen) ? 'inline-flex' : 'none'; btnLimb.classList.remove('active-nav'); }

            const activeView = (typeof currentActiveView !== 'undefined') ? currentActiveView : (window.currentActiveView || '3d');
            const isSmall = window.innerWidth <= 900;
            const anyPanelOpen = (sideOpen || setOpen || limbOpen);

            if (typeof document !== 'undefined' && document.body) {
                document.body.classList.toggle('panel-open-mobile', isSmall && anyPanelOpen);
                document.body.setAttribute('data-view-mode', activeView);
                document.body.classList.remove('view-3d', 'view-map', 'view-telescopic', 'view-route');
                document.body.classList.add('view-' + activeView);

                const search3D = getDOM('space-3d-search-container');
                const searchMap = getDOM('map-search-container');

                if (activeView === 'telescopic' || activeView === 'route') {
                    if (search3D) search3D.style.setProperty('display', 'none', 'important');
                    if (searchMap) searchMap.style.setProperty('display', 'none', 'important');
                } else if (activeView === '3d') {
                    if (searchMap) searchMap.style.setProperty('display', 'none', 'important');
                    if (search3D) {
                        if (isSmall && anyPanelOpen) {
                            search3D.style.setProperty('display', 'none', 'important');
                        } else {
                            search3D.style.removeProperty('display');
                            search3D.style.display = 'flex';
                        }
                    }
                } else if (activeView === 'map') {
                    if (search3D) search3D.style.setProperty('display', 'none', 'important');
                    if (searchMap) {
                        if (isSmall && anyPanelOpen) {
                            searchMap.style.setProperty('display', 'none', 'important');
                        } else {
                            searchMap.style.removeProperty('display');
                            searchMap.style.display = 'flex';
                        }
                    }
                }
            }

            const anyOtherPillVisible = (!setOpen || !dockOpen || (showLimbBtn && !limbOpen));

            if (navBar) {
                navBar.style.left = '15px';
                if (sideOpen && sidePanel) {
                    if (!isSmall && anyOtherPillVisible) {
                        const targetMaxH = `${Math.max(240, window.innerHeight - 30 - (navBar.offsetHeight || 40) - 8)}px`;
                        if (sidePanel.style.maxHeight !== targetMaxH) sidePanel.style.maxHeight = targetMaxH;
                    } else if (sidePanel.style.maxHeight) {
                        sidePanel.style.maxHeight = '';
                    }
                    const sideBottom = sidePanel.offsetTop + sidePanel.offsetHeight;
                    navBar.style.top = `${sideBottom + 8}px`;
                    if (btnSide) {
                        btnSide.style.position = '';
                        btnSide.style.top = '';
                        btnSide.style.left = '';
                        btnSide.style.zIndex = '';
                    }
                } else if (isSmall && ((setOpen && setPanel) || (limbOpen && limbPanel))) {
                    if (sidePanel && sidePanel.style.maxHeight) sidePanel.style.maxHeight = '';
                    const activePanel = (setOpen && setPanel) ? setPanel : limbPanel;
                    if (btnSide) {
                        btnSide.style.position = 'fixed';
                        btnSide.style.top = '15px';
                        btnSide.style.left = '15px';
                        btnSide.style.zIndex = '1350';
                    }
                    const panelBottom = activePanel.offsetTop + activePanel.offsetHeight;
                    navBar.style.top = `${panelBottom + 8}px`;
                } else {
                    if (sidePanel && sidePanel.style.maxHeight) sidePanel.style.maxHeight = '';
                    if (btnSide) {
                        btnSide.style.position = '';
                        btnSide.style.top = '';
                        btnSide.style.left = '';
                        btnSide.style.zIndex = '';
                    }
                    navBar.style.top = '15px';
                }
            }
        }

        // =========================================================================
        // GESTOR DE VENTANAS FLOTANTES ARRASTRABLES (ESTILO HÍBRIDO ESCRITORIO / MÓVIL)
        // =========================================================================
        let maxPanelZIndex = 1100;

        function bringPanelToFront(panel) {
            if (!panel) return;
            maxPanelZIndex++;
            panel.style.zIndex = maxPanelZIndex;
        }

        function resetPanelDefaultPosition(panelId) {
            const panel = getDOM(panelId);
            if (!panel) return;
            panel.classList.remove('is-user-dragged');
            panel.style.left = '';
            panel.style.top = '';
            panel.style.right = panelId === 'lunar-limb-panel' ? '375px' : '';
            panel.style.bottom = '';
            panel.style.margin = '';
            panel.style.transform = '';
        }

        function resetAllPanelsPositions() {
            ['sidebar-panel', 'settings-panel', 'lunar-limb-panel', 'playback-dock'].forEach(id => {
                resetPanelDefaultPosition(id);
            });
        }

        function closeActiveMobilePanels() {
            smallScreenPanelStack.length = 0;
            const side = getDOM('sidebar-panel');
            if (side && !side.classList.contains('collapsed')) {
                toggleSidebar(false);
            }
            const set = getDOM('settings-panel');
            if (set && !set.classList.contains('collapsed')) {
                toggleSettingsPanel(false);
            }
            const limb = getDOM('lunar-limb-panel');
            if (limb && !limb.classList.contains('collapsed')) {
                if (typeof toggleLunarLimbPanel === 'function') {
                    toggleLunarLimbPanel(false);
                }
            }
        }

        function initDraggablePanels() {
            if (!document.getElementById('mobile-panel-backdrop') && document.body) {
                const backdrop = document.createElement('div');
                backdrop.id = 'mobile-panel-backdrop';
                backdrop.className = 'mobile-panel-backdrop';
                backdrop.setAttribute('aria-hidden', 'true');
                backdrop.addEventListener('click', () => {
                    closeActiveMobilePanels();
                });
                document.body.appendChild(backdrop);
            }

            const panels = [
                getDOM('sidebar-panel'),
                getDOM('settings-panel'),
                getDOM('lunar-limb-panel'),
                getDOM('playback-dock')
            ].filter(Boolean);

            panels.forEach(panel => {
                const header = panel.querySelector('.panel-header') || panel.querySelector('.playback-dock-top');
                if (!header) return;

                // Elevar al frente al hacer clic en cualquier parte del panel
                panel.addEventListener('pointerdown', () => {
                    bringPanelToFront(panel);
                });

                // Doble clic en la cabecera restablece su posición original anclada
                header.addEventListener('dblclick', (e) => {
                    if (window.innerWidth <= 900 && panel.id !== 'playback-dock') return;
                    if (e.target.closest('.panel-toggle') || e.target.closest('button') || e.target.closest('a')) return;
                    resetPanelDefaultPosition(panel.id);
                });

                // Doble toque táctil para restablecer posición en móviles
                let lastTapTime = 0;
                header.addEventListener('touchend', (e) => {
                    if (panel.id !== 'playback-dock') return;
                    if (e.target.closest('.panel-toggle') || e.target.closest('button') || e.target.closest('a')) return;
                    const now = Date.now();
                    if (now - lastTapTime < 350) {
                        resetPanelDefaultPosition(panel.id);
                        lastTapTime = 0;
                    } else {
                        lastTapTime = now;
                    }
                }, { passive: true });

                let isDragging = false;
                let startX = 0, startY = 0;
                let startLeft = 0, startTop = 0;

                header.addEventListener('pointerdown', (e) => {
                    // Desactivar arrastre libre en móviles para paneles laterales, pero permitirlo en playback-dock
                    if (window.innerWidth <= 900 && panel.id !== 'playback-dock') return;
                    // Evitar arrastre si se pulsa el botón de cerrar u otros controles interactivos
                    if (e.target.closest('.panel-toggle') || e.target.closest('button') || e.target.closest('input') || e.target.closest('select') || e.target.closest('a')) return;
                    // Solo responder al botón principal del ratón (0) o contacto táctil
                    if (e.pointerType === 'mouse' && e.button !== 0) return;

                    // Leer posición visual ANTES de añadir .is-user-dragged (que quita bottom/transform)
                    const rect = panel.getBoundingClientRect();
                    startX = e.clientX;
                    startY = e.clientY;
                    startLeft = rect.left;
                    startTop = rect.top;

                    isDragging = true;
                    document.body.classList.add('is-dragging-panel');
                    panel.classList.add('is-user-dragged');
                    header.setPointerCapture(e.pointerId);
                    header.classList.add('is-dragging');
                    bringPanelToFront(panel);

                    // Fijar estilos en píxeles explícitos para movimiento fluido
                    panel.style.left = `${startLeft}px`;
                    panel.style.top = `${startTop}px`;
                    panel.style.right = 'auto';
                    panel.style.bottom = 'auto';
                    panel.style.transform = 'none';
                    panel.style.margin = '0';

                    e.preventDefault();
                });

                header.addEventListener('pointermove', (e) => {
                    if (!isDragging) return;
                    const dx = e.clientX - startX;
                    const dy = e.clientY - startY;

                    const panelW = panel.offsetWidth;
                    const panelH = panel.offsetHeight;
                    const minLeft = 10;
                    const maxLeft = Math.max(10, window.innerWidth - panelW - 10);
                    const minTop = 10;
                    const maxTop = Math.max(10, window.innerHeight - (panel.id === 'playback-dock' ? panelH + 10 : 60)); // Cabecera siempre accesible

                    let newLeft = startLeft + dx;
                    let newTop = startTop + dy;

                    newLeft = Math.max(minLeft, Math.min(maxLeft, newLeft));
                    newTop = Math.max(minTop, Math.min(maxTop, newTop));

                    panel.style.left = `${newLeft}px`;
                    panel.style.top = `${newTop}px`;
                });

                const endDrag = (e) => {
                    if (!isDragging) return;
                    isDragging = false;
                    try {
                        header.releasePointerCapture(e.pointerId);
                    } catch(err) {}
                    header.classList.remove('is-dragging');
                    document.body.classList.remove('is-dragging-panel');
                };

                header.addEventListener('pointerup', endDrag);
                header.addEventListener('pointercancel', endDrag);
            });
        }

        // -------------------------------------------------------------
        // PILA LIFO DE PANELES EN PANTALLAS PEQUEÑAS (<= 900px)
        // -------------------------------------------------------------
        const smallScreenPanelStack = [];
        const smallScreenPanels = ['sidebar-panel', 'settings-panel', 'lunar-limb-panel'];

        function pushPanelToSmallScreenStack(panelId) {
            if (window.innerWidth > 900) return;
            // Minimizar los otros paneles laterales abiertos manteniendo su registro y sincronización
            smallScreenPanels.forEach(id => {
                if (id !== panelId) {
                    const p = document.getElementById(id);
                    if (p && !p.classList.contains('collapsed')) {
                        if (id === 'sidebar-panel') {
                            p.classList.add('collapsed');
                            resetPanelDefaultPosition('sidebar-panel');
                        } else if (id === 'settings-panel') {
                            p.classList.add('collapsed');
                            resetPanelDefaultPosition('settings-panel');
                        } else if (id === 'lunar-limb-panel') {
                            toggleLunarLimbPanel(false, true);
                        }
                        if (!smallScreenPanelStack.includes(id)) {
                            smallScreenPanelStack.push(id);
                        }
                    }
                }
            });
            const existingIdx = smallScreenPanelStack.indexOf(panelId);
            if (existingIdx !== -1) {
                smallScreenPanelStack.splice(existingIdx, 1);
            }
            smallScreenPanelStack.push(panelId);
        }

        function popPanelFromSmallScreenStack(closedPanelId, wasActive = true) {
            if (window.innerWidth > 900) return;
            const idx = smallScreenPanelStack.indexOf(closedPanelId);
            if (idx !== -1) {
                smallScreenPanelStack.splice(idx, 1);
            }
            if (wasActive && smallScreenPanelStack.length > 0) {
                const prevId = smallScreenPanelStack[smallScreenPanelStack.length - 1];
                if (prevId === 'sidebar-panel') {
                    toggleSidebar(true, true);
                } else if (prevId === 'settings-panel') {
                    toggleSettingsPanel(true, true);
                } else if (prevId === 'lunar-limb-panel') {
                    toggleLunarLimbPanel(true, true);
                }
            }
        }

        function toggleSidebar(show = null, fromHistory = false) {
            const panel = getDOM('sidebar-panel');
            if (!panel) return;
            const isCurrentlyOpen = !panel.classList.contains('collapsed');
            const targetState = (show !== null) ? show : !isCurrentlyOpen;
            const isMobile = window.innerWidth <= 900;

            if (targetState) {
                resetPanelDefaultPosition('sidebar-panel');
                if (isMobile && !fromHistory) {
                    pushPanelToSmallScreenStack('sidebar-panel');
                }
                panel.classList.remove('collapsed');
                bringPanelToFront(panel);
            } else {
                const wasActive = isCurrentlyOpen;
                panel.classList.add('collapsed');
                resetPanelDefaultPosition('sidebar-panel');
                if (isMobile) {
                    popPanelFromSmallScreenStack('sidebar-panel', wasActive);
                }
            }
            updateTopNavButtonsState();
        }

        function toggleSettingsPanel(show = null, fromHistory = false) {
            const panel = getDOM('settings-panel');
            if (!panel) return;
            const isCurrentlyOpen = !panel.classList.contains('collapsed');
            const targetState = (show !== null) ? show : !isCurrentlyOpen;
            const isMobile = window.innerWidth <= 900;

            if (targetState) {
                resetPanelDefaultPosition('settings-panel');
                if (isMobile && !fromHistory) {
                    pushPanelToSmallScreenStack('settings-panel');
                }
                panel.classList.remove('collapsed');
                bringPanelToFront(panel);
            } else {
                const wasActive = isCurrentlyOpen;
                panel.classList.add('collapsed');
                resetPanelDefaultPosition('settings-panel');
                if (isMobile) {
                    popPanelFromSmallScreenStack('settings-panel', wasActive);
                }
            }
            updateTopNavButtonsState();
            if (typeof updateLiveBadgeState === 'function') updateLiveBadgeState();
        }

        function toggleLunarLimbPanel(show = null, fromHistory = false) {
            const panel = getDOM('lunar-limb-panel');
            if (!panel) return;
            const isCurrentlyOpen = !panel.classList.contains('collapsed');
            const targetState = (show !== null) ? show : !isCurrentlyOpen;
            const isMobile = window.innerWidth <= 900;

            if (targetState) {
                resetPanelDefaultPosition('lunar-limb-panel');
                if (isMobile && !fromHistory) {
                    pushPanelToSmallScreenStack('lunar-limb-panel');
                }
                panel.classList.remove('collapsed');
                bringPanelToFront(panel);

                const chk = getDOM('chk-show-lunar-limb');
                if (chk) chk.checked = true;
                toggleMoreTele(true);
                const chkLimbLbls = getDOM('chk-limb-labels');
                const lblLimbLbls = getDOM('lbl-limb-labels');
                if (chkLimbLbls && lblLimbLbls) {
                    chkLimbLbls.disabled = false;
                    lblLimbLbls.classList.remove('disabled');
                    lblLimbLbls.style.opacity = '1';
                    lblLimbLbls.style.pointerEvents = 'auto';
                }
                const chkActLog = getDOM('chk-show-activity-log');
                const lblActLog = getDOM('lbl-show-activity-log');
                if (chkActLog && lblActLog) {
                    chkActLog.disabled = false;
                    lblActLog.classList.remove('disabled');
                    lblActLog.style.opacity = '1';
                    lblActLog.style.pointerEvents = 'auto';
                }
                if (currentActiveView === 'telescopic') {
                    renderTelescopicView();
                } else {
                    renderLunarLimbRadar([], false);
                }
            } else {
                const wasActive = isCurrentlyOpen;
                panel.classList.add('collapsed');
                resetPanelDefaultPosition('lunar-limb-panel');
                const chk = getDOM('chk-show-lunar-limb');
                if (chk) chk.checked = false;
                const chkLimbLbls = getDOM('chk-limb-labels');
                const lblLimbLbls = getDOM('lbl-limb-labels');
                if (chkLimbLbls && lblLimbLbls) {
                    chkLimbLbls.disabled = true;
                    lblLimbLbls.classList.add('disabled');
                    lblLimbLbls.style.opacity = '0.5';
                    lblLimbLbls.style.pointerEvents = 'none';
                }
                const chkActLog = getDOM('chk-show-activity-log');
                const lblActLog = getDOM('lbl-show-activity-log');
                if (chkActLog && lblActLog) {
                    chkActLog.disabled = true;
                    lblActLog.classList.add('disabled');
                    lblActLog.style.opacity = '0.5';
                    lblActLog.style.pointerEvents = 'none';
                    if (chkActLog.checked) {
                        chkActLog.checked = false;
                        toggleActivityLog(false);
                    }
                }
                if (isMobile) {
                    popPanelFromSmallScreenStack('lunar-limb-panel', wasActive);
                }
                if (currentActiveView === 'telescopic') {
                    renderTelescopicView();
                }
            }
            updateTopNavButtonsState();
        }

        function togglePlaybackDock(show = null) {
            const panel = getDOM('playback-dock');
            if (!panel) return;
            const isCurrentlyOpen = !panel.classList.contains('collapsed');
            const targetState = (show !== null) ? show : !isCurrentlyOpen;

            if (targetState) {
                panel.classList.remove('collapsed');
            } else {
                panel.classList.add('collapsed');
            }
            updateTopNavButtonsState();
        }

// Contención, pila adaptativa y recentrado en redimensionamiento de ventana
function clampPanelPositionToViewport(panel, maxLeft, maxTop) {
    const rawLeft = parseFloat(panel.style.left);
    const rawTop = parseFloat(panel.style.top);
    const curLeft = Number.isFinite(rawLeft) ? rawLeft : (panel.offsetLeft || 0);
    const curTop = Number.isFinite(rawTop) ? rawTop : (panel.offsetTop || 0);
    const safeMaxL = Math.max(10, maxLeft);
    const safeMaxT = Math.max(10, maxTop);
    if (curLeft > safeMaxL) panel.style.left = `${safeMaxL}px`;
    if (curTop > safeMaxT) panel.style.top = `${safeMaxT}px`;
}

function handleSharedPanelsResize() {
    const isSmall = window.innerWidth <= 900;

    if (isSmall) {
        const openPanels = smallScreenPanels.filter(id => {
            const p = _getDOM(id);
            return p && !p.classList.contains('collapsed');
        });

        if (openPanels.length > 1) {
            smallScreenPanelStack.length = 0;
            openPanels.forEach(id => smallScreenPanelStack.push(id));
            const activeId = smallScreenPanelStack[smallScreenPanelStack.length - 1];
            openPanels.forEach(id => {
                if (id !== activeId) {
                    const p = _getDOM(id);
                    if (p) p.classList.add('collapsed');
                }
            });
        } else if (openPanels.length === 1) {
            if (!smallScreenPanelStack.includes(openPanels[0])) {
                smallScreenPanelStack.push(openPanels[0]);
            }
        }

        smallScreenPanels.forEach(id => resetPanelDefaultPosition(id));

        const dock = _getDOM('playback-dock');
        if (dock && !dock.classList.contains('collapsed')) {
            if (dock.classList.contains('is-user-dragged')) {
                clampPanelPositionToViewport(
                    dock,
                    window.innerWidth - (dock.offsetWidth || 0) - 10,
                    window.innerHeight - (dock.offsetHeight || 0) - 10
                );
            } else {
                resetPanelDefaultPosition('playback-dock');
            }
        }
    } else {
        ['sidebar-panel', 'settings-panel', 'lunar-limb-panel', 'playback-dock'].forEach(id => {
            const p = _getDOM(id);
            if (!p || p.classList.contains('collapsed')) return;
            const isDragged = p.classList.contains('is-user-dragged') || Boolean(id === 'playback-dock' ? p.style.top : p.style.left);
            if (!isDragged) return;

            const panelW = p.offsetWidth || 340;
            const panelH = p.offsetHeight || 60;
            const maxL = window.innerWidth - panelW - 10;
            const maxT = window.innerHeight - (id === 'playback-dock' ? panelH + 10 : 60);
            clampPanelPositionToViewport(p, maxL, maxT);
        });
    }

    updateTopNavButtonsState();
}

window.addEventListener('resize', handleSharedPanelsResize);

// Exposición global en window
if (typeof window !== 'undefined') {
    window.updateTopNavButtonsState = updateTopNavButtonsState;
    window.bringPanelToFront = bringPanelToFront;
    window.resetPanelDefaultPosition = resetPanelDefaultPosition;
    window.resetAllPanelsPositions = resetAllPanelsPositions;
    window.initDraggablePanels = initDraggablePanels;
    window.toggleSidebar = toggleSidebar;
    window.toggleSettingsPanel = toggleSettingsPanel;
    window.togglePlaybackDock = togglePlaybackDock;
    window.closeActiveMobilePanels = closeActiveMobilePanels;
    if (typeof toggleLunarLimbPanel === 'function') {
        window.toggleLunarLimbPanel = toggleLunarLimbPanel;
    }
}
