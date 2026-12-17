/* =========================================================================
   COSMOS MATARÓ - MAPA 2D INTERACTIVO DE ECLIPSES (eclipse_map_2d.js)
   Visualizador cartográfico 2D (Leaflet) de alta resolución para trayectorias,
   franjas de totalidad/anularidad, búsqueda geográfica y circunstancias NASA.
   ========================================================================= */

const EclipseMap2D = (() => {
    let map = null;
    let isLoaded = false;
    let isLoading = false;
    let initPromise = null;
    let activeBasemapKey = 'dark';
    const tileLayers = {};
    let currentEclipse = null;
    let currentInspectedLocation = null;

    // Grupos de capas vectoriales
    let eclipsePathGroup = null;
    let pathShadeLayer = null;
    let pathLimitsLayer = null;
    let pathCenterLineLayer = null;
    let observerMarkerGroup = null;

    // Mini-mapa satélite flotante exclusivo para inserto PiP en modo Ruta
    let miniMap = null;
    let miniMapContainerId = null;
    let miniMapEclipseKey = null;
    let miniMapPathGroup = null;
    let miniMapUmbraPolygon = null;
    let miniMapInitPromise = null;

    const layerVisibility = {
        centerLine: true,
        limits: true,
        shade: true
    };

    // Sombra lunar dinámica — vector nítido (umbra principal + clon ±360°)
    let umbraPolygonMain = null;       // L.polygon vectorial principal de totalidad/anularidad
    let umbraPolygonClone = null;      // L.polygon vectorial clon desplazado ±360°
    let mapUmbraPolygon = null;        // Alias
    let mapUmbraPolygonClone = null;   // Alias
    let umbraPolygon = null;           // Compatibilidad retroactiva

    // URLs de teselas de alta velocidad sin API Key y sin marcas de agua
    const BASEMAP_CONFIGS = {
        dark: {
            name: '🌌 Oscuro',
            isLayerGroup: true,
            layers: [
                {
                    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}',
                    options: { maxZoom: 16, attribution: '&copy; Esri, HERE, Garmin, &copy; OpenStreetMap' }
                },
                {
                    url: 'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}',
                    options: { maxZoom: 16, pane: 'labelsPane' }
                }
            ]
        },
        streets: {
            name: '🗺️ Callejero',
            url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}',
            attribution: '&copy; <a href="https://www.esri.com/" target="_blank">Esri</a>, HERE, Garmin, OpenStreetMap',
            subdomains: '',
            maxZoom: 19
        },
        satellite: {
            name: '🛰️ Satélite',
            url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
            attribution: '&copy; <a href="https://www.esri.com/" target="_blank">Esri</a>, Maxar, Earthstar, IGN',
            subdomains: '',
            maxZoom: 19
        }
    };

    /**
     * Carga bajo demanda de Leaflet (CSS + JS) desde CDN con fallback
     */
    function loadLeafletDependencies() {
        return new Promise((resolve, reject) => {
            if (window.L && window.L.map) {
                return resolve(window.L);
            }

            // Inyectar CSS de Leaflet si no existe
            if (!document.getElementById('leaflet-css')) {
                const link = document.createElement('link');
                link.id = 'leaflet-css';
                link.rel = 'stylesheet';
                link.href = 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.css';
                link.crossOrigin = 'anonymous';
                document.head.appendChild(link);
            }

            // Inyectar JS de Leaflet si no existe
            if (!document.getElementById('leaflet-js')) {
                const script = document.createElement('script');
                script.id = 'leaflet-js';
                script.src = 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.js';
                script.crossOrigin = 'anonymous';
                script.onload = () => {
                    if (window.L && window.L.map) resolve(window.L);
                    else reject(new Error('Leaflet cargó pero window.L no está disponible'));
                };
                script.onerror = () => reject(new Error('Error cargando Leaflet desde CDN'));
                document.head.appendChild(script);
            } else {
                const checkInterval = setInterval(() => {
                    if (window.L && window.L.map) {
                        clearInterval(checkInterval);
                        resolve(window.L);
                    }
                }, 50);
            }
        });
    }

    /**
     * Sincroniza el estado visual activo de los botones de estilo de mapa en la interfaz
     */
    function syncBasemapButtons(key = activeBasemapKey) {
        document.querySelectorAll('.map-basemap-btn, .map-basemap-side-btn').forEach(btn => {
            btn.classList.toggle('active', btn.dataset.basemap === key);
        });
    }

    /**
     * Inicialización del mapa y montaje de la UI flotante
     */
    async function initMap(containerId = 'leaflet-map-container') {
        if (map) return map;
        if (initPromise) return initPromise;

        initPromise = (async () => {
            isLoading = true;

            await loadLeafletDependencies();
            const L = window.L;

            const container = document.getElementById(containerId);
            if (!container) throw new Error(`Contenedor #${containerId} no encontrado en el DOM`);
            if (container._leaflet_id) {
                try { delete container._leaflet_id; } catch(e) {}
            }

            map = L.map(containerId, {
                center: [40.0, -3.5], // Por defecto centrado en la península ibérica
                zoom: 5,
                zoomControl: false,
                attributionControl: false
            });

        // Crear panel para etiquetas por encima de vectores si se necesita
        map.createPane('labelsPane');
        map.getPane('labelsPane').style.zIndex = 350;
        map.getPane('labelsPane').style.pointerEvents = 'none';

        // Crear panel para la sombra penumbral dinámica: entre tiles (200) y franja vectorial (380)
        map.createPane('shadowPane');
        map.getPane('shadowPane').style.zIndex = 250;
        map.getPane('shadowPane').style.pointerEvents = 'none';

        // Panel para el relleno del pasillo de totalidad/anularidad
        map.createPane('corridorPane');
        map.getPane('corridorPane').style.zIndex = 380;
        map.getPane('corridorPane').style.pointerEvents = 'none';

        // Panel para la sombra vectorial móvil de totalidad (por encima del relleno del pasillo)
        map.createPane('umbraPane');
        map.getPane('umbraPane').style.zIndex = 410;
        map.getPane('umbraPane').style.pointerEvents = 'none';

        // Panel para las líneas de límite norte/sur y eje central (por encima de la umbra móvil)
        map.createPane('corridorLinesPane');
        map.getPane('corridorLinesPane').style.zIndex = 420;
        map.getPane('corridorLinesPane').style.pointerEvents = 'none';

        // Añadir atribución compacta discreta en la esquina inferior derecha
        L.control.attribution({ position: 'bottomright', prefix: false }).addTo(map);

        // Crear las capas base
        Object.keys(BASEMAP_CONFIGS).forEach(key => {
            const cfg = BASEMAP_CONFIGS[key];
            if (cfg.isLayerGroup) {
                const grp = L.layerGroup();
                cfg.layers.forEach(lCfg => {
                    L.tileLayer(lCfg.url, lCfg.options).addTo(grp);
                });
                tileLayers[key] = grp;
            } else {
                tileLayers[key] = L.tileLayer(cfg.url, {
                    attribution: cfg.attribution,
                    subdomains: cfg.subdomains || 'abc',
                    maxZoom: cfg.maxZoom || 19
                });
            }
        });

        // Capa base inicial (Oscuro por defecto, coherente con el estilo de la app)
        try {
            localStorage.removeItem('cosmos_eclipse_map_basemap');
        } catch (e) {}
        activeBasemapKey = 'dark';
        if (tileLayers[activeBasemapKey]) {
            tileLayers[activeBasemapKey].addTo(map);
        }
        syncBasemapButtons(activeBasemapKey);

        // Grupos de capas vectoriales
        eclipsePathGroup = L.featureGroup().addTo(map);
        observerMarkerGroup = L.featureGroup().addTo(map);

        // Montar controles flotantes personalizados
        setupFloatingControls(container);

        // Escuchar clics en el mapa para inspeccionar circunstancias locales
        map.on('click', onMapClick);
        map.on('popupclose', () => {
            currentInspectedLocation = null;
        });

        isLoaded = true;
        isLoading = false;
        return map;
        })();
        return initPromise;
    }

    /**
     * Alternar capa base (Dark / Streets / Satellite)
     */
    function switchBasemap(key) {
        if (!map || !tileLayers[key] || key === activeBasemapKey) return;
        map.removeLayer(tileLayers[activeBasemapKey]);
        tileLayers[key].addTo(map);
        activeBasemapKey = key;

        // Actualizar estado activo en todos los botones (flotante y lateral)
        syncBasemapButtons(key);
    }

    /**
     * Alternar visibilidad de capas individuales (línea central, límites, sombra)
     */
    function toggleLayer(layerKey, isVisible) {
        layerVisibility[layerKey] = isVisible;
        if (!map) return;
        if (layerKey === 'shade') {
            // Franja estática de totalidad/anularidad
            if (pathShadeLayer) {
                if (isVisible) pathShadeLayer.addTo(map);
                else map.removeLayer(pathShadeLayer);
            }
            // Sombra dinámica vectorial (umbra principal y clon ±360°)
            if (umbraPolygonMain) {
                if (isVisible) {
                    if (!map.hasLayer(umbraPolygonMain)) umbraPolygonMain.addTo(map);
                } else {
                    map.removeLayer(umbraPolygonMain);
                }
            }
            if (umbraPolygonClone) {
                if (isVisible) {
                    if (mapUmbraPolygonClone && !map.hasLayer(umbraPolygonClone)) umbraPolygonClone.addTo(map);
                } else {
                    map.removeLayer(umbraPolygonClone);
                }
            }

        } else if (layerKey === 'limits' && pathLimitsLayer) {
            if (isVisible) pathLimitsLayer.addTo(map);
            else map.removeLayer(pathLimitsLayer);
        } else if (layerKey === 'centerLine' && pathCenterLineLayer) {
            if (isVisible) pathCenterLineLayer.addTo(map);
            else map.removeLayer(pathCenterLineLayer);
        }
    }

    const MERCATOR_MAX_LAT = 85.05112878;

    /**
     * Desenrolla de forma continua una secuencia de coordenadas para evitar fracturas
     * en el meridiano ±180° y saltos espurios a través del planisferio en Web Mercator.
     */
    function unwrapCoords(coords) {
        if (!coords || coords.length === 0) return [];
        let prevLng = null;
        let offset = 0;
        return coords.map((p, idx) => {
            let lat = p.lat != null ? p.lat : p[0];
            let lng = p.lng != null ? p.lng : (p.lon != null ? p.lon : p[1]);
            if (lat > MERCATOR_MAX_LAT) lat = MERCATOR_MAX_LAT;
            else if (lat < -MERCATOR_MAX_LAT) lat = -MERCATOR_MAX_LAT;
            if (idx === 0) {
                prevLng = lng;
                return [lat, lng];
            }
            const dLng = lng - prevLng;
            if (dLng > 180) offset -= 360;
            else if (dLng < -180) offset += 360;
            prevLng = lng;
            return [lat, lng + offset];
        });
    }

    /**
     * Sincroniza el marco de referencia angular entre dos secuencias desenrolladas,
     * garantizando que ambas inicien en el mismo ciclo de 360° (evitando desfasajes entre Norte y Sur).
     */
    function alignUnwrappedSeries(reference, target) {
        if (!reference || reference.length === 0 || !target || target.length === 0) return;
        const refLng = reference[0][1];
        const tgtLng = target[0][1];
        const dLng = tgtLng - refLng;
        const shifts = Math.round(dLng / 360);
        if (shifts !== 0) {
            const offset = shifts * 360;
            for (let i = 0; i < target.length; i++) {
                target[i][1] -= offset;
            }
        }
    }

    /**
     * Si la trayectoria desenrollada cruza el antimeridiano (se proyecta fuera de [-180, 180]),
     * genera copias desplazadas en ±360° para mantener la franja continua en cualquier vista o centrado del mapa.
     */
    function getWrappedCopies(latLngs) {
        if (!latLngs || latLngs.length === 0) return [latLngs];
        let minLng = Infinity, maxLng = -Infinity;
        for (let i = 0; i < latLngs.length; i++) {
            const lng = latLngs[i][1];
            if (lng < minLng) minLng = lng;
            if (lng > maxLng) maxLng = lng;
        }
        const copies = [latLngs];
        if (maxLng > 180) {
            copies.push(latLngs.map(([lat, lng]) => [lat, lng - 360]));
        }
        if (minLng < -180) {
            copies.push(latLngs.map(([lat, lng]) => [lat, lng + 360]));
        }
        return copies;
    }

    /**
     * Construye el bucle continuo del pasillo de totalidad/anularidad uniendo los límites
     * norte y sur mediante los arcos astronómicos del terminador en puesta (sunset) y salida (sunrise).
     */
    function buildUnwrappedCorridorLoop(nUnwrapped, sUnwrapped, rawSunsetArc, rawSunriseArc) {
        if (!nUnwrapped || !sUnwrapped || nUnwrapped.length < 2 || sUnwrapped.length < 2) return [];

        let sunsetU = unwrapCoords(rawSunsetArc);
        if (sunsetU.length > 0) {
            const dLng = sunsetU[0][1] - nUnwrapped[nUnwrapped.length - 1][1];
            const offset = Math.round(dLng / 360) * 360;
            if (offset !== 0) {
                for (let i = 0; i < sunsetU.length; i++) sunsetU[i][1] -= offset;
            }
        }

        let sunriseU = unwrapCoords(rawSunriseArc);
        if (sunriseU.length > 0) {
            const dLng = sunriseU[0][1] - sUnwrapped[0][1];
            const offset = Math.round(dLng / 360) * 360;
            if (offset !== 0) {
                for (let i = 0; i < sunriseU.length; i++) sunriseU[i][1] -= offset;
            }
        }

        const buildIntermediates = (pA, pB, steps = 6) => {
            const pts = [];
            for (let i = 1; i < steps; i++) {
                const frac = i / steps;
                pts.push([
                    pA[0] + frac * (pB[0] - pA[0]),
                    pA[1] + frac * (pB[1] - pA[1])
                ]);
            }
            return pts;
        };

        const sunsetInter = sunsetU.length > 2
            ? sunsetU.slice(1, -1)
            : buildIntermediates(nUnwrapped[nUnwrapped.length - 1], sUnwrapped[sUnwrapped.length - 1]);
        const sunriseInter = sunriseU.length > 2
            ? sunriseU.slice(1, -1)
            : buildIntermediates(sUnwrapped[0], nUnwrapped[0]);

        return [
            ...nUnwrapped,
            ...sunsetInter,
            ...sUnwrapped.slice().reverse(),
            ...sunriseInter
        ];
    }

    /**
     * Actualiza la sombra móvil de totalidad/anularidad (umbra) en el mapa 2D.
     * Mantiene dos polígonos sincronizados en tiempo real (umbraPolygonMain y umbraPolygonClone desplazado ±360°)
     * para que la sombra avance en perfecto tándem y simetría a ambos lados del planisferio.
     */
    function updateUmbraMap(activeEclipse, t) {
        if (!map || !activeEclipse) return;
        const L = window.L;
        if (!L) return;

        const isAnnular = (activeEclipse.eclipse_type || '').toUpperCase().startsWith('A');
        const polyFill = isAnnular ? '#261a0d' : '#000000';
        const polyFillOpacity = isAnnular ? 0.82 : 0.88;

        let polyPoints = null;
        if (typeof computeUmbraPolygon === 'function') {
            polyPoints = computeUmbraPolygon(activeEclipse, t);
        } else if (typeof window !== 'undefined' && typeof window.computeUmbraPolygon === 'function') {
            polyPoints = window.computeUmbraPolygon(activeEclipse, t);
        } else if (typeof BesselianEngine !== 'undefined' && typeof BesselianEngine.computeUmbraPolygon === 'function') {
            polyPoints = BesselianEngine.computeUmbraPolygon(activeEclipse, t);
        } else if (typeof window !== 'undefined' && window.BesselianEngine && typeof window.BesselianEngine.computeUmbraPolygon === 'function') {
            polyPoints = window.BesselianEngine.computeUmbraPolygon(activeEclipse, t);
        }

        if (polyPoints && polyPoints.length >= 3) {
            const unwrappedCoords = unwrapCoords(polyPoints);

            const polyOpts = {
                pane: 'umbraPane',
                fillColor: polyFill,
                fillOpacity: polyFillOpacity,
                stroke: false,
                interactive: false,
                className: 'eclipse-umbra-polygon'
            };

            if (!umbraPolygonMain) {
                umbraPolygonMain = L.polygon(unwrappedCoords, polyOpts).addTo(map);
            } else {
                umbraPolygonMain.setStyle({ fillColor: polyFill, fillOpacity: polyFillOpacity, stroke: false });
                umbraPolygonMain.setLatLngs(unwrappedCoords);
                if (!map.hasLayer(umbraPolygonMain)) umbraPolygonMain.addTo(map);
            }

            // Condicionar el clon de ±360°: solo se instancia o dibuja si la elipse de la umbra
            // cruza o roza el antimeridiano (|lng| > 160°). Para eclipses en longitudes intermedias
            // (como España/Marruecos en 2027 a ≈ 0°), se desactiva/elimina el clon para evitar
            // artefactos y franjas horizontales negras espurias que corten el mapa.
            let minLng = Infinity;
            let maxLng = -Infinity;
            for (let i = 0; i < unwrappedCoords.length; i++) {
                const lng = unwrappedCoords[i][1];
                if (lng < minLng) minLng = lng;
                if (lng > maxLng) maxLng = lng;
            }

            const nearAntimeridian = (maxLng > 160 || minLng < -160);

            if (nearAntimeridian) {
                const avgLng = (minLng + maxLng) / 2;
                const shift = (avgLng > 0) ? -360 : 360;
                const cloneCoords = unwrappedCoords.map(([lat, lng]) => [lat, lng + shift]);

                if (!umbraPolygonClone) {
                    umbraPolygonClone = L.polygon(cloneCoords, polyOpts).addTo(map);
                } else {
                    umbraPolygonClone.setStyle({ fillColor: polyFill, fillOpacity: polyFillOpacity, stroke: false });
                    umbraPolygonClone.setLatLngs(cloneCoords);
                    if (!map.hasLayer(umbraPolygonClone)) umbraPolygonClone.addTo(map);
                }
                mapUmbraPolygonClone = umbraPolygonClone;
                if (typeof window !== 'undefined') {
                    window.mapUmbraPolygonClone = umbraPolygonClone;
                    window.umbraPolygonClone = umbraPolygonClone;
                }
            } else {
                if (umbraPolygonClone && map.hasLayer(umbraPolygonClone)) {
                    map.removeLayer(umbraPolygonClone);
                }
                mapUmbraPolygonClone = null;
                if (typeof window !== 'undefined') {
                    window.mapUmbraPolygonClone = null;
                    window.umbraPolygonClone = null;
                }
            }

            // Sincronizar referencias y alias para garantizar accesibilidad
            mapUmbraPolygon = umbraPolygonMain;
            umbraPolygon = umbraPolygonMain;
            if (typeof window !== 'undefined') {
                window.mapUmbraPolygon = umbraPolygonMain;
                window.umbraPolygonMain = umbraPolygonMain;
                window.umbraPolygon = umbraPolygonMain;
            }
        } else {
            // La umbra no está tocando la superficie terrestre en este instante
            if (umbraPolygonMain && map.hasLayer(umbraPolygonMain)) map.removeLayer(umbraPolygonMain);
            if (umbraPolygonClone && map.hasLayer(umbraPolygonClone)) map.removeLayer(umbraPolygonClone);
            mapUmbraPolygon = null;
            mapUmbraPolygonClone = null;
            umbraPolygon = null;
            if (typeof window !== 'undefined') {
                window.mapUmbraPolygon = null;
                window.mapUmbraPolygonClone = null;
                window.umbraPolygonMain = null;
                window.umbraPolygonClone = null;
                window.umbraPolygon = null;
            }
        }
    }

    function updateShadow(params) {
        if (!map) return;
        const L = window.L;
        if (!L) return;

        const activeEclipse = params.eclipse || currentEclipse || (typeof window !== 'undefined' && window.currentEclipse) || null;
        const t = params.t != null ? params.t : (parseFloat(document.getElementById('time-slider')?.value) || 0);

        // Si la visibilidad de la sombra/franja está desactivada por el usuario
        if (!layerVisibility.shade) {
            if (umbraPolygonMain && map.hasLayer(umbraPolygonMain)) map.removeLayer(umbraPolygonMain);
            if (umbraPolygonClone && map.hasLayer(umbraPolygonClone)) map.removeLayer(umbraPolygonClone);
            return;
        }

        // =========================================================================
        // POLÍGONO VECTORIAL DE TOTALIDAD / ANULARIDAD (Umbra / Antumbra)
        // En modo Mapa 2D se proyecta únicamente la umbra/antumbra sobre el terreno.
        // =========================================================================
        if (activeEclipse) {
            updateUmbraMap(activeEclipse, t);
        }
    }

    /**
     * Dibuja la franja del eclipse (línea central, límites y sombra de totalidad)
     */
    function renderEclipsePath(eclipse) {
        if (!map || !eclipse) return;
        currentEclipse = eclipse;

        if (pathShadeLayer) map.removeLayer(pathShadeLayer);
        if (pathLimitsLayer) map.removeLayer(pathLimitsLayer);
        if (pathCenterLineLayer) map.removeLayer(pathCenterLineLayer);
        if (umbraPolygonMain && map.hasLayer(umbraPolygonMain)) map.removeLayer(umbraPolygonMain);
        if (umbraPolygonClone && map.hasLayer(umbraPolygonClone)) map.removeLayer(umbraPolygonClone);
        _lastShadowKey = null;

        pathShadeLayer = L.featureGroup();
        pathLimitsLayer = L.featureGroup();
        pathCenterLineLayer = L.featureGroup();

        const precomputeFn = (typeof precomputeEclipseGeometry === 'function')
            ? precomputeEclipseGeometry
            : (typeof window !== 'undefined' && typeof window.precomputeEclipseGeometry === 'function')
                ? window.precomputeEclipseGeometry
                : (typeof BesselianEngine !== 'undefined' && typeof BesselianEngine.precomputeEclipseGeometry === 'function')
                    ? BesselianEngine.precomputeEclipseGeometry
                    : null;
        if (!precomputeFn) return;
        const geom = precomputeFn(eclipse);
        if (!geom) return;

        const isAnnular = (eclipse.eclipse_type || '').toUpperCase().startsWith('A');
        const primaryColor = isAnnular ? '#ea580c' : '#dc2626'; // Naranja/rojo para línea central
        const limitColor = isAnnular ? '#f59e0b' : '#2563eb';   // Ámbar para anular, azul real para total
        const fillColor = isAnnular ? 'rgba(234, 88, 12, 0.16)' : 'rgba(220, 38, 38, 0.16)';

        const hasCentral = geom.centerCoords && geom.centerCoords.length > 1;
        const hasNorth = geom.totNorthCoords && geom.totNorthCoords.length > 1;
        const hasSouth = geom.totSouthCoords && geom.totSouthCoords.length > 1;

        // Desenrollar las trayectorias de forma continua para evitar cortes en el meridiano ±180°
        const nUnwrapped = hasNorth ? unwrapCoords(geom.totNorthCoords) : null;
        const sUnwrapped = hasSouth ? unwrapCoords(geom.totSouthCoords) : null;
        const cUnwrapped = hasCentral ? unwrapCoords(geom.centerCoords) : null;

        // Alinear los marcos de longitud entre series para garantizar homogeneidad angular sin desfasajes de 360°
        if (nUnwrapped && sUnwrapped) {
            alignUnwrappedSeries(nUnwrapped, sUnwrapped);
        }
        if (nUnwrapped && cUnwrapped) {
            alignUnwrappedSeries(nUnwrapped, cUnwrapped);
        } else if (sUnwrapped && cUnwrapped) {
            alignUnwrappedSeries(sUnwrapped, cUnwrapped);
        }

        // 1. Pasillo sombreado de totalidad/anularidad (Polígono continuo sin cortes y con copias envolventes)
        if (hasNorth && hasSouth && nUnwrapped && sUnwrapped) {
            const corridorLoop = buildUnwrappedCorridorLoop(
                nUnwrapped,
                sUnwrapped,
                geom.sunsetArc,
                geom.sunriseArc
            );
            if (corridorLoop && corridorLoop.length >= 3) {
                const wrappedCorridors = getWrappedCopies(corridorLoop);
                wrappedCorridors.forEach((polyCoords, idx) => {
                    const poly = L.polygon(polyCoords, {
                        pane: 'corridorPane',
                        color: 'transparent',
                        fillColor: fillColor,
                        fillOpacity: 1,
                        interactive: false
                    });
                    if (idx > 0) poly._isWrappedCopy = true;
                    poly.addTo(pathShadeLayer);
                });
            }
        }

        // 2. Límite Norte y Sur (Polylines continuas con copias envolventes)
        if (nUnwrapped && nUnwrapped.length > 1) {
            const wrappedNorth = getWrappedCopies(nUnwrapped);
            wrappedNorth.forEach((lineCoords, idx) => {
                const northLine = L.polyline(lineCoords, {
                    pane: 'corridorLinesPane',
                    color: limitColor,
                    weight: 2,
                    opacity: 0.85,
                    lineCap: 'round',
                    lineJoin: 'round',
                    interactive: false
                });
                if (idx > 0) northLine._isWrappedCopy = true;
                northLine.addTo(pathLimitsLayer);
            });
        }

        if (sUnwrapped && sUnwrapped.length > 1) {
            const wrappedSouth = getWrappedCopies(sUnwrapped);
            wrappedSouth.forEach((lineCoords, idx) => {
                const southLine = L.polyline(lineCoords, {
                    pane: 'corridorLinesPane',
                    color: limitColor,
                    weight: 2,
                    opacity: 0.85,
                    lineCap: 'round',
                    lineJoin: 'round',
                    interactive: false
                });
                if (idx > 0) southLine._isWrappedCopy = true;
                southLine.addTo(pathLimitsLayer);
            });
        }

        // 2b. Arcos del terminador (Puesta y Salida de Sol) para cerrar el pasillo contra el horizonte
        if (geom.sunsetArc && geom.sunsetArc.length > 1) {
            let sunsetU = unwrapCoords(geom.sunsetArc);
            if (sunsetU.length > 0 && nUnwrapped && nUnwrapped.length > 0) {
                const dLng = sunsetU[0][1] - nUnwrapped[nUnwrapped.length - 1][1];
                const offset = Math.round(dLng / 360) * 360;
                if (offset !== 0) {
                    for (let i = 0; i < sunsetU.length; i++) sunsetU[i][1] -= offset;
                }
            }
            const wrappedSunset = getWrappedCopies(sunsetU);
            wrappedSunset.forEach((lineCoords, idx) => {
                const sLine = L.polyline(lineCoords, {
                    pane: 'corridorLinesPane',
                    color: limitColor,
                    weight: 2,
                    opacity: 0.85,
                    lineCap: 'round',
                    lineJoin: 'round',
                    interactive: false
                });
                if (idx > 0) sLine._isWrappedCopy = true;
                sLine.addTo(pathLimitsLayer);
            });
        }

        if (geom.sunriseArc && geom.sunriseArc.length > 1) {
            let sunriseU = unwrapCoords(geom.sunriseArc);
            if (sunriseU.length > 0 && sUnwrapped && sUnwrapped.length > 0) {
                const dLng = sunriseU[0][1] - sUnwrapped[0][1];
                const offset = Math.round(dLng / 360) * 360;
                if (offset !== 0) {
                    for (let i = 0; i < sunriseU.length; i++) sunriseU[i][1] -= offset;
                }
            }
            const wrappedSunrise = getWrappedCopies(sunriseU);
            wrappedSunrise.forEach((lineCoords, idx) => {
                const sLine = L.polyline(lineCoords, {
                    pane: 'corridorLinesPane',
                    color: limitColor,
                    weight: 2,
                    opacity: 0.85,
                    lineCap: 'round',
                    lineJoin: 'round',
                    interactive: false
                });
                if (idx > 0) sLine._isWrappedCopy = true;
                sLine.addTo(pathLimitsLayer);
            });
        }

        // 3. Línea Central (Polyline continua con copias envolventes)
        if (cUnwrapped && cUnwrapped.length > 1) {
            const wrappedCenter = getWrappedCopies(cUnwrapped);
            wrappedCenter.forEach((lineCoords, idx) => {
                const centerLine = L.polyline(lineCoords, {
                    pane: 'corridorLinesPane',
                    color: primaryColor,
                    weight: 3.5,
                    opacity: 0.95,
                    lineCap: 'round',
                    lineJoin: 'round',
                    interactive: false
                });
                if (idx > 0) centerLine._isWrappedCopy = true;
                centerLine.addTo(pathCenterLineLayer);
            });
        }

        // Añadir las capas según visibilidad activa
        if (layerVisibility.shade) pathShadeLayer.addTo(map);
        if (layerVisibility.limits) pathLimitsLayer.addTo(map);
        if (layerVisibility.centerLine) pathCenterLineLayer.addTo(map);

        // Auto-centrar el mapa en la franja si la opción de auto-zoom está activa
        if (document.getElementById('chk-auto-zoom-map')?.checked) {
            fitEclipse();
        }
    }

    /**
     * Coloca o actualiza el marcador del observador
     */
    function setObserverMarker(lat, lon, name = null) {
        if (!map || lat == null || lon == null) return;
        observerMarkerGroup.clearLayers();

        const customIcon = L.divIcon({
            className: 'custom-observer-pin',
            html: `
                <div style="position: relative; width: 22px; height: 22px; display: flex; align-items: center; justify-content: center;">
                    <span style="position: absolute; width: 22px; height: 22px; border-radius: 50%; background: rgba(56, 189, 248, 0.35); animation: mapPulse 2s infinite ease-out;"></span>
                    <span style="position: absolute; width: 12px; height: 12px; border-radius: 50%; background: #38bdf8; border: 2px solid #ffffff; box-shadow: 0 0 8px rgba(56,189,248,0.9);"></span>
                </div>
            `,
            iconSize: [22, 22],
            iconAnchor: [11, 11]
        });

        const marker = L.marker([lat, lon], { icon: customIcon, zIndexOffset: 1000 });
        marker.addTo(observerMarkerGroup);
    }

    /**
     * Evento al hacer clic en el mapa: calcula circunstancias y abre cuadro NASA
     */
    function onMapClick(e) {
        if (e.originalEvent && e.originalEvent.target) {
            const t = e.originalEvent.target;
            if (t.closest('#map-search-container') || t.closest('#map-bottom-controls') || t.closest('.floating-top-search-container') || t.closest('#map-ui-overlay')) {
                return;
            }
        }
        const { lat, lng } = e.latlng;
        inspectLocation(lat, lng, null, false);
    }

    /**
     * Formatea una hora en UT (HH:MM:SS) a partir del instante relativo t
     */
    function formatUtTimeFromT(eclipse, tVal) {
        const activeEclipse = eclipse || currentEclipse || (typeof window !== 'undefined' && window.currentEclipse) || null;
        if (tVal == null || !activeEclipse) return '--:--:--';
        const dtHours = (activeEclipse.dt || 0) / 3600;
        const totalHours = (activeEclipse.t0 || 0) + tVal - dtHours;
        const baseMidnightUtc = Date.UTC(activeEclipse.year || 2026, (activeEclipse.month || 1) - 1, activeEclipse.day || 1, 0, 0, 0);
        const d = new Date(baseMidnightUtc + Math.round(totalHours * 3600 * 1000));
        const hh = String(d.getUTCHours()).padStart(2, '0');
        const mm = String(d.getUTCMinutes()).padStart(2, '0');
        const ss = String(d.getUTCSeconds()).padStart(2, '0');
        return `${hh}:${mm}:${ss}`;
    }

    /**
     * Fija o sincroniza el eclipse activo
     */
    function setEclipse(eclipse) {
        if (eclipse) currentEclipse = eclipse;
    }

    /**
     * Inspecciona una ubicación concreta (por clic o búsqueda) y muestra el cuadro estilo NASA
     */
    function inspectLocation(lat, lng, locationName = null, autoSetObserver = false, elevMeters = null) {
        const activeEclipse = currentEclipse || (typeof window !== 'undefined' && window.currentEclipse) || null;
        if (!map || !activeEclipse) return;

        // Normalizar longitud a [-180, 180]
        let normLng = ((lng + 180) % 360 + 360) % 360 - 180;
        let normLat = Math.max(-90, Math.min(90, lat));

        let effElev = 0;
        if (elevMeters != null && isFinite(elevMeters)) {
            effElev = Math.round(Number(elevMeters));
        } else if (typeof currentObserver !== 'undefined' && currentObserver && currentObserver.lat != null &&
                   Math.abs(currentObserver.lat - normLat) < 0.005 && Math.abs(currentObserver.lon - normLng) < 0.005) {
            effElev = currentObserver.elev || 0;
        }

        // Calcular circunstancias locales astronómicas rigurosas
        let circ = null;
        if (typeof calculateLocalSolarCircumstances === 'function') {
            circ = calculateLocalSolarCircumstances(currentEclipse, normLat, normLng, effElev);
            if (circ && elevMeters != null && isFinite(elevMeters)) {
                circ._explicitElev = effElev;
            }
        }

        // Si autoSetObserver está activo, actualizar la app global y el marcador de inmediato
        if (autoSetObserver && typeof updateObserverPosition === 'function') {
            const defaultName = locationName || `${Math.abs(normLat).toFixed(4)}° ${normLat >= 0 ? 'N' : 'S'} · ${Math.abs(normLng).toFixed(4)}° ${normLng >= 0 ? 'E' : 'O'}`;
            if (typeof clearObserverExtremeMode === 'function') {
                clearObserverExtremeMode();
            }
            updateObserverPosition(normLat, normLng, defaultName);
            setObserverMarker(normLat, normLng, defaultName);
        }

        currentInspectedLocation = { lat: normLat, lon: normLng, name: locationName };
        if (typeof window !== 'undefined') {
            const isPure = typeof window.isPureCoordinates === 'function' ? window.isPureCoordinates(locationName) : false;
            window.selectedLocation = {
                lat: normLat,
                lon: normLng,
                name: (locationName && !isPure) ? locationName : null
            };
            if (typeof selectedLocation !== 'undefined') {
                selectedLocation = window.selectedLocation;
            }
        }

        // Construir contenido HTML del popup interactivo estilo NASA
        const popupContent = buildNasaPopupHtml(normLat, normLng, circ, locationName);

        L.popup({
            offset: [0, -10],
            className: 'nasa-eclipse-popup',
            minWidth: 320,
            maxWidth: 320,
            closeButton: true
        })
        .setLatLng([normLat, normLng])
        .setContent(popupContent)
        .openOn(map);
    }

    /**
     * Construye el popup HTML detallado estilo NASA unificado con el panel lateral
     */
    function buildNasaPopupHtml(lat, lon, circ, locationName, eclipse = null) {
        const activeEclipse = eclipse || currentEclipse || (typeof window !== 'undefined' && window.currentEclipse) || null;
        const latStr = `${Math.abs(lat).toFixed(4)}° ${lat >= 0 ? 'N' : 'S'}`;
        const lonStr = `${Math.abs(lon).toFixed(4)}° ${lon >= 0 ? 'E' : 'O'}`;
        const locTitle = locationName ? `<div style="font-weight: 700; color: #38bdf8; font-size: 0.84rem; padding-right: 22px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;" title="${locationName}">${locationName}</div>` : '';

        const isEclipsed = !!(circ && circ.isEclipsed && (circ.maxMag == null || circ.maxMag > 0.0005));
        let badgeText = 'NO VISIBLE';
        let badgeClass = 'vis-none';

        if (isEclipsed) {
            if (circ.isTotal) {
                const durSec = (circ.c3 && circ.c2) ? Math.round((circ.c3.t - circ.c2.t) * 3600) : 0;
                badgeText = `TOTAL (${Math.floor(durSec / 60)}m ${String(durSec % 60).padStart(2, '0')}s)`;
                badgeClass = 'vis-total';
            } else if (circ.isAnnular) {
                const durSec = (circ.c3 && circ.c2) ? Math.round((circ.c3.t - circ.c2.t) * 3600) : 0;
                badgeText = `ANULAR (${Math.floor(durSec / 60)}m ${String(durSec % 60).padStart(2, '0')}s)`;
                badgeClass = 'vis-annular';
            } else if (circ.maxParams && circ.maxParams.alt > 0) {
                badgeText = `PARCIAL (Mag. ${(circ.maxMag * 100).toFixed(1)}% · Ocul. ${(circ.maxObs * 100).toFixed(1)}%)`;
                badgeClass = 'vis-partial';
            } else {
                badgeText = 'BAJO EL HORIZONTE';
                badgeClass = 'vis-none';
            }
        }

        const allContacts = [
            { key: 'C1', name: 'Inicio Parcial', data: isEclipsed ? circ.c1 : null },
            { key: 'C2', name: (isEclipsed && circ.isTotal) ? 'Inicio Totalidad' : ((isEclipsed && circ.isAnnular) ? 'Inicio Anularidad' : 'Inicio Total/Anular'), data: isEclipsed ? circ.c2 : null },
            { key: 'MÁX', name: isEclipsed ? `Máximo (Mag. ${(circ.maxMag * 100).toFixed(1)}% · Ocul. ${(circ.maxObs * 100).toFixed(1)}%)` : 'Máximo', data: (isEclipsed && circ.maxParams) ? { t: circ.tMax, ...circ.maxParams } : null },
            { key: 'C3', name: (isEclipsed && circ.isTotal) ? 'Fin Totalidad' : ((isEclipsed && circ.isAnnular) ? 'Fin Anularidad' : 'Fin Total/Anular'), data: isEclipsed ? circ.c3 : null },
            { key: 'C4', name: 'Fin Parcial', data: isEclipsed ? circ.c4 : null }
        ];

        let rowsHtml = '';
        allContacts.forEach(c => {
            if (!c.data) {
                rowsHtml += `
                    <tr class="placeholder-row" style="pointer-events: none; cursor: default;">
                        <td><strong style="color: #f8fafc; font-weight: 600; opacity: 0.5;">${c.key}</strong></td>
                        <td style="color: var(--text-dim, #64748b); opacity: 0.35;">--:--:--</td>
                        <td style="color: var(--text-dim, #64748b); opacity: 0.35;"><span style="visibility: hidden; margin-right: 3px;">↗</span>--</td>
                        <td style="color: var(--text-dim, #64748b); opacity: 0.35;">--</td>
                    </tr>
                `;
                return;
            }

            const p = c.data;
            const isAbove = p.alt > 0;
            const nextAlt = circ.getParamsAtT ? circ.getParamsAtT(c.data.t + 0.005).alt : p.alt;
            const isRising = nextAlt >= p.alt;
            const arrowClass = isRising ? 'arrow-rising' : 'arrow-setting';
            const arrowUnicode = `<span class="popup-alt-arrow ${arrowClass}" style="font-weight: 700; margin-right: 3px;">${isRising ? '↗' : '↘'}</span>`;
            const timeStr = formatUtTimeFromT(activeEclipse, c.data.t);
            const altStr = `${arrowUnicode}${p.alt.toFixed(1)}°`;
            const azVal = p.az != null ? p.az : (p.azm != null ? p.azm : null);
            const azStr = azVal != null ? `${azVal.toFixed(0)}°` : '--';

            rowsHtml += `
                <tr id="row-popup-contact-${c.key}" onclick="if(typeof jumpToContact==='function') jumpToContact('${c.key}', ${c.data.t})" style="cursor: pointer;" title="Clic para saltar a ${c.key} (${c.name})">
                    <td><strong class="popup-phase-key" style="font-weight: 600;">${c.key}</strong></td>
                    <td class="popup-time-cell">${timeStr}</td>
                    <td class="popup-alt-cell" style="font-weight: 500;">${altStr}</td>
                    <td class="popup-az-cell">${azStr}</td>
                </tr>
            `;
        });

        const isCurrentObs = (typeof currentObserver !== 'undefined' && currentObserver && currentObserver.lat != null)
            ? (Math.abs(currentObserver.lat - lat) < 0.005 && Math.abs(currentObserver.lon - lon) < 0.005)
            : false;
        const btnText = isCurrentObs
            ? '<i class="fa-solid fa-check"></i> Ubicación actual'
            : '<i class="fa-solid fa-location-crosshairs"></i> Fijar como ubicación';
        const btnBg = isCurrentObs
            ? 'rgba(34, 197, 94, 0.25)'
            : 'rgba(56, 189, 248, 0.18)';
        const btnBorder = isCurrentObs
            ? '#22c55e'
            : 'var(--accent-blue, #38bdf8)';
        const btnColor = isCurrentObs
            ? '#22c55e'
            : '#38bdf8';
        const obsClass = isCurrentObs ? 'is-active-obs' : 'is-preview-obs';

        const elevStr = (circ && circ.elevMeters && Math.abs(circ.elevMeters) >= 1)
            ? ` · ${Math.round(circ.elevMeters)} m` : '';

        const btnElevArg = (circ && circ._explicitElev != null) ? circ._explicitElev : 'null';

        return `
            <div class="nasa-popup-inner ${obsClass}" style="font-family: var(--font-body, system-ui); width: 100%; box-sizing: border-box; display: flex; flex-direction: column; gap: 4px; padding: 0; margin: 0;">
                ${locTitle}
                <div style="font-size: 0.74rem; font-family: var(--font-mono, monospace); display: flex; align-items: center; gap: 5px; padding-right: 22px;">
                    <i class="fa-solid fa-location-crosshairs" style="color: var(--accent-blue, #38bdf8); font-size: 0.70rem;"></i>
                    <span class="popup-coords-val">${latStr} · ${lonStr}${elevStr}</span>
                </div>

                <div class="observer-badge-header">
                    <span class="vis-badge-tag ${badgeClass}">${badgeText}</span>
                </div>

                <table class="contacts-table" style="width: 100%; border-collapse: collapse; font-size: 0.76rem; font-family: var(--font-mono, monospace); table-layout: fixed;">
                    <colgroup>
                        <col style="width: 17%;">
                        <col style="width: 37%;">
                        <col style="width: 26%;">
                        <col style="width: 20%;">
                    </colgroup>
                    <thead>
                        <tr>
                            <th>Fase</th>
                            <th>Hora (UT)</th>
                            <th>Altitud</th>
                            <th>Azimut</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${rowsHtml}
                    </tbody>
                </table>

                <button type="button" class="btn-set-obs-map" onclick="EclipseMap2D.setAsActiveObserver(${lat}, ${lon}, '${(locationName || '').replace(/'/g, "\\'")}', ${btnElevArg})" style="width: 100%; height: 28px; background: ${btnBg}; border: 1px solid ${btnBorder}; border-radius: 6px; color: ${btnColor}; font-size: 0.74rem; font-weight: 600; cursor: pointer; display: flex; align-items: center; justify-content: center; gap: 6px; transition: all 0.2s; margin-top: 4px; ${isCurrentObs ? 'pointer-events: none;' : ''}">
                    ${btnText}
                </button>
            </div>
        `;
    }

    /**
     * Confirma "Ubicación fijada" en el botón, lanza el destello verde en Visibilidad Local
     * y cierra con suavidad la ventana flotante tras unos instantes.
     */
    function animateLocationFixedDisplacement(btn) {
        if (!btn || !document.body.contains(btn)) return;

        btn.style.pointerEvents = 'none';

        // 1. Mostrar estado "Ubicación fijada" en el botón de la ventana flotante
        btn.innerHTML = '<i class="fa-solid fa-check"></i> Ubicación fijada';
        btn.style.background = 'rgba(34, 197, 94, 0.25)';
        btn.style.borderColor = '#22c55e';
        btn.style.color = '#22c55e';
        btn.style.boxShadow = '0 0 14px rgba(34, 197, 94, 0.5)';

        // 2. Disparar el destello verde en la ventana de Visibilidad Local (o botón si está minimizada)
        const setPanel = document.getElementById('settings-panel');
        const isPanelCollapsed = !setPanel || setPanel.classList.contains('collapsed');

        let targetEl = null;
        if (isPanelCollapsed) {
            targetEl = document.getElementById('btn-reopen-right');
        } else {
            targetEl = document.querySelector('#settings-panel .observer-card') ||
                       document.getElementById('observer-contacts-table') ||
                       setPanel;
        }

        if (targetEl) {
            targetEl.classList.remove('location-target-pulse');
            void targetEl.offsetWidth; // Forzar reflujo para reiniciar la animación
            targetEl.classList.add('location-target-pulse');
            setTimeout(() => targetEl.classList.remove('location-target-pulse'), 1200);
        }

        // 3. Tras unos segundos (~800ms), desvanecer y cerrar con suavidad la ventana flotante
        setTimeout(() => {
            const popupContainer = btn.closest('.leaflet-popup') ||
                                   btn.closest('.nasa-eclipse-popup') ||
                                   btn.closest('#globe-3d-popup') ||
                                   document.querySelector('.nasa-eclipse-popup') ||
                                   document.getElementById('globe-3d-popup');

            if (popupContainer) {
                popupContainer.style.transition = 'opacity 0.35s ease, transform 0.35s ease';
                popupContainer.style.opacity = '0';
                popupContainer.style.pointerEvents = 'none';
            }

            setTimeout(() => {
                if (map) map.closePopup();
                if (typeof closeGlobe3DPopup === 'function') {
                    closeGlobe3DPopup();
                } else if (typeof window !== 'undefined' && typeof window.closeGlobe3DPopup === 'function') {
                    window.closeGlobe3DPopup();
                }
            }, 350);
        }, 800);
    }

    /**
     * Fija la coordenada como observador de la aplicación global
     */
    function setAsActiveObserver(lat, lon, name = null, elevMeters = null) {
        const finalName = name || `${Math.abs(lat).toFixed(4)}° ${lat >= 0 ? 'N' : 'S'} · ${Math.abs(lon).toFixed(4)}° ${lon >= 0 ? 'E' : 'O'}`;
        if (typeof clearObserverExtremeMode === 'function') {
            clearObserverExtremeMode();
        }
        if (typeof updateObserverPosition === 'function') {
            updateObserverPosition(lat, lon, finalName, null, elevMeters);
        }
        if (typeof window !== 'undefined') {
            const isPure = typeof window.isPureCoordinates === 'function' ? window.isPureCoordinates(finalName) : false;
            window.selectedLocation = {
                lat,
                lon,
                name: !isPure ? finalName : null
            };
            if (typeof selectedLocation !== 'undefined') {
                selectedLocation = window.selectedLocation;
            }
        }
        if (isLoaded) {
            setObserverMarker(lat, lon, finalName);
        }
        document.querySelectorAll('.btn-set-obs-map').forEach(btn => {
            animateLocationFixedDisplacement(btn);
        });
        document.querySelectorAll('.nasa-popup-inner').forEach(card => {
            card.classList.remove('is-preview-obs');
            card.classList.add('is-active-obs');
        });
    }

    /**
     * Configura los controles flotantes en el mapa (Selector de capas, Buscador, Zoom)
     */
    function setupFloatingControls(container) {
        if (!document.getElementById('eclipse-map-custom-css')) {
            const style = document.createElement('style');
            style.id = 'eclipse-map-custom-css';
            style.textContent = `
                @keyframes mapPulse {
                    0% { transform: scale(0.6); opacity: 0.9; }
                    100% { transform: scale(1.8); opacity: 0; }
                }
                .nasa-eclipse-popup .leaflet-popup-content-wrapper {
                    background: linear-gradient(135deg, rgba(14, 165, 233, 0.06), rgba(249, 115, 22, 0.04)), rgba(11, 19, 41, 0.72) !important;
                    backdrop-filter: blur(10px) !important;
                    -webkit-backdrop-filter: blur(10px) !important;
                    border: 1px solid rgba(56, 189, 248, 0.3) !important;
                    border-radius: 12px !important;
                    box-shadow: 0 12px 36px rgba(0, 0, 0, 0.6) !important;
                    padding: 8px 10px !important;
                    width: 320px !important;
                    box-sizing: border-box !important;
                }
                .nasa-eclipse-popup .leaflet-popup-content {
                    margin: 0 !important;
                    padding: 0 !important;
                    width: 100% !important;
                    box-sizing: border-box !important;
                    line-height: 1.35 !important;
                }
                .nasa-eclipse-popup .leaflet-popup-tip {
                    background: rgba(11, 19, 41, 0.72) !important;
                    border: 1px solid rgba(56, 189, 248, 0.3) !important;
                }
                .nasa-eclipse-popup a.leaflet-popup-close-button {
                    color: #94a3b8 !important;
                    padding: 2px 6px !important;
                    top: 8px !important;
                    right: 8px !important;
                    font-size: 14px !important;
                    width: auto !important;
                    height: auto !important;
                    z-index: 20 !important;
                }
                .nasa-eclipse-popup a.leaflet-popup-close-button:hover {
                    color: #f8fafc !important;
                }
                .nasa-eclipse-popup .contacts-table,
                .globe-3d-popup-card .contacts-table {
                    width: 100% !important;
                    border-collapse: collapse !important;
                    font-size: 0.76rem !important;
                    font-family: var(--font-mono, monospace) !important;
                    table-layout: fixed !important;
                }
                .nasa-eclipse-popup .contacts-table th,
                .globe-3d-popup-card .contacts-table th {
                    text-align: left !important;
                    color: var(--accent-blue, #38bdf8) !important;
                    padding: 0 4px !important;
                    border-bottom: 1px solid rgba(255, 255, 255, 0.04) !important;
                    font-size: 0.72rem !important;
                    font-weight: 500 !important;
                    height: 18px !important;
                    line-height: 17px !important;
                    white-space: nowrap !important;
                }
                .nasa-eclipse-popup .contacts-table tr,
                .globe-3d-popup-card .contacts-table tr {
                    height: 18px !important;
                    max-height: 18px !important;
                    min-height: 18px !important;
                    cursor: pointer;
                    transition: background 0.15s ease;
                }
                .nasa-eclipse-popup .contacts-table td,
                .globe-3d-popup-card .contacts-table td {
                    height: 18px !important;
                    max-height: 18px !important;
                    min-height: 18px !important;
                    line-height: 17px !important;
                    vertical-align: middle !important;
                    padding: 0 4px !important;
                    border-bottom: 1px solid rgba(255, 255, 255, 0.04) !important;
                    font-size: 0.76rem !important;
                    color: #f8fafc !important;
                    font-weight: 400 !important;
                    white-space: nowrap !important;
                    overflow: hidden !important;
                    text-overflow: ellipsis !important;
                }
                .nasa-eclipse-popup .contacts-table tr.placeholder-row,
                .globe-3d-popup-card .contacts-table tr.placeholder-row {
                    cursor: default !important;
                    user-select: none !important;
                    pointer-events: none !important;
                }
                .nasa-eclipse-popup .contacts-table tr:hover td,
                .globe-3d-popup-card .contacts-table tr:hover td {
                    background: rgba(56, 189, 248, 0.12) !important;
                    color: #fff !important;
                }
                .nasa-eclipse-popup .contacts-table tr:hover td strong,
                .globe-3d-popup-card .contacts-table tr:hover td strong {
                    color: var(--accent-blue, #38bdf8) !important;
                }
                .nasa-eclipse-popup .contacts-table tr.placeholder-row:hover td,
                .globe-3d-popup-card .contacts-table tr.placeholder-row:hover td {
                    background: transparent !important;
                }
                .nasa-popup-inner {
                    transition: all 0.25s ease;
                }
                .nasa-popup-inner.is-preview-obs .popup-coords-val {
                    color: #94a3b8 !important;
                    transition: color 0.25s ease;
                }
                .nasa-popup-inner.is-preview-obs .vis-badge-tag {
                    color: #94a3b8 !important;
                    transition: color 0.25s ease;
                }
                .nasa-popup-inner.is-preview-obs .contacts-table td {
                    color: #94a3b8 !important;
                    transition: color 0.25s ease;
                }
                .nasa-popup-inner.is-preview-obs .contacts-table td strong {
                    color: #94a3b8 !important;
                    transition: color 0.25s ease;
                }
                .nasa-popup-inner.is-preview-obs .popup-alt-arrow {
                    color: #94a3b8 !important;
                    transition: color 0.25s ease;
                }
                .nasa-popup-inner.is-active-obs .popup-coords-val {
                    color: #f8fafc !important;
                    transition: color 0.25s ease;
                }
                .nasa-popup-inner.is-active-obs .vis-badge-tag {
                    color: #f8fafc !important;
                    transition: color 0.25s ease;
                }
                .nasa-popup-inner.is-active-obs .contacts-table td {
                    color: #f8fafc !important;
                    transition: color 0.25s ease;
                }
                .nasa-popup-inner.is-active-obs .contacts-table td strong {
                    color: #f8fafc !important;
                    transition: color 0.25s ease;
                }
                .nasa-popup-inner.is-active-obs .popup-alt-arrow.arrow-rising {
                    color: #4ade80 !important;
                    transition: color 0.25s ease;
                }
                .nasa-popup-inner.is-active-obs .popup-alt-arrow.arrow-setting {
                    color: #f59e0b !important;
                    transition: color 0.25s ease;
                }
                .nasa-popup-inner .contacts-table tr.placeholder-row td,
                .nasa-popup-inner .contacts-table tr.placeholder-row td strong {
                    color: #94a3b8 !important;
                    opacity: 0.35 !important;
                }
                .map-basemap-btn.active {
                    background: rgba(56, 189, 248, 0.25) !important;
                    border-color: #38bdf8 !important;
                    color: #38bdf8 !important;
                }
                .btn-set-obs-map:hover {
                    background: rgba(56, 189, 248, 0.35) !important;
                    color: #ffffff !important;
                }
                .map-search-result-item:hover {
                    background: rgba(56, 189, 248, 0.2) !important;
                    color: #38bdf8 !important;
                }
            `;
            document.head.appendChild(style);
        }

        const overlay = document.createElement('div');
        overlay.id = 'map-ui-overlay';
        overlay.style.cssText = 'position: absolute; inset: 0; pointer-events: none; z-index: 500; overflow: hidden;';

        overlay.innerHTML = `
            <!-- BARRA SUPERIOR CENTRADA (Buscador de Dirección y Coordenadas con Acciones Rápidas) -->
            <div id="map-search-container" class="floating-top-search-container" style="position: absolute; top: 16px; left: 50%; transform: translateX(-50%); display: flex; align-items: center; justify-content: center; pointer-events: auto; max-width: calc(100vw - 20px); width: min(calc(100vw - 20px), 350px); z-index: 500;">
                <!-- Buscador de Dirección y Coordenadas -->
                <div style="position: relative; width: 100%; max-width: 100%;">
                    <div style="display: flex; align-items: center; background: rgba(11, 19, 41, 0.92); backdrop-filter: blur(16px); border: 1px solid rgba(56, 189, 248, 0.4); border-radius: 10px; height: 35px; padding: 0 6px 0 10px; box-shadow: 0 8px 24px rgba(0,0,0,0.65); gap: 4px;">
                        <i class="fa-solid fa-magnifying-glass" style="color: #38bdf8; font-size: 0.78rem; margin-right: 4px; flex-shrink: 0;"></i>
                        <input type="text" id="map-search-input" placeholder="Buscar municipio o coordenadas..." autocomplete="off" style="flex: 1; min-width: 0; background: transparent; border: none; outline: none; color: #f8fafc; font-size: 0.78rem; font-family: var(--font-body, system-ui);">
                        <button type="button" id="map-search-clear" style="display: none; background: none; border: none; color: #94a3b8; cursor: pointer; padding: 0 4px; font-size: 0.78rem; flex-shrink: 0;" title="Limpiar"><i class="fa-solid fa-xmark"></i></button>
                        <div class="search-actions-segmented-group" role="group" aria-label="Acciones rápidas de ubicación">
                            <button type="button" class="search-action-segment-btn btn-observer-gps" id="btn-map-gps" onclick="detectUserLocation()" title="Detectar mi ubicación actual (GPS)" aria-label="Usar GPS"><i class="fa-solid fa-location-crosshairs"></i></button>
                            <button type="button" class="search-action-segment-btn btn-obs-ge" id="btn-map-ge" onclick="switchObserverExtreme('GE')" title="Mayor Eclipse (GE): Mínima distancia del eje de sombra al centro de la Tierra" aria-label="GE: Mayor Eclipse">GE</button>
                            <button type="button" class="search-action-segment-btn btn-obs-gd" id="btn-map-gd" onclick="switchObserverExtreme('GD')" title="Máxima Duración (GD): Punto de mayor duración de la fase central" aria-label="GD: Máxima Duración">GD</button>
                        </div>
                    </div>
                    <!-- Dropdown de resultados de autocompletado -->
                    <div id="map-search-dropdown" style="display: none; position: absolute; top: calc(100% + 4px); left: 0; width: 100%; background: rgba(11, 19, 41, 0.96); backdrop-filter: blur(16px); border: 1px solid rgba(56, 189, 248, 0.4); border-radius: 10px; box-shadow: 0 12px 28px rgba(0,0,0,0.85); max-height: 230px; overflow-y: auto; font-size: 0.78rem; padding: 4px 0; z-index: 1005;">
                    </div>
                </div>
            </div>

            <!-- BOTONES INFERIORES / DERECHA: Zoom -->
            <div class="map-bottom-controls" id="map-bottom-controls" style="position: absolute; bottom: 85px; right: 380px; display: flex; align-items: flex-end; gap: 8px; pointer-events: auto; z-index: 505; transition: right 0.25s ease;">
                <div style="display: flex; flex-direction: column; background: rgba(11, 19, 41, 0.92); backdrop-filter: blur(16px); border: 1px solid rgba(56, 189, 248, 0.4); border-radius: 9px; overflow: hidden; box-shadow: 0 6px 18px rgba(0,0,0,0.65);">
                    <button type="button" onclick="EclipseMap2D.zoomIn()" title="Acercar" style="width: 34px; height: 34px; background: transparent; border: none; border-bottom: 1px solid rgba(255,255,255,0.08); color: #f8fafc; font-size: 0.84rem; cursor: pointer; display: flex; align-items: center; justify-content: center;">
                        <i class="fa-solid fa-plus"></i>
                    </button>
                    <button type="button" onclick="EclipseMap2D.zoomOut()" title="Alejar" style="width: 34px; height: 34px; background: transparent; border: none; color: #f8fafc; font-size: 0.84rem; cursor: pointer; display: flex; align-items: center; justify-content: center;">
                        <i class="fa-solid fa-minus"></i>
                    </button>
                </div>
            </div>
        `;

        container.appendChild(overlay);

        // Evitar que cualquier clic, interacción o scroll en los controles flotantes se propague al mapa Leaflet
        const searchContainer = document.getElementById('map-search-container');
        if (searchContainer) {
            if (typeof L !== 'undefined' && L.DomEvent) {
                L.DomEvent.disableClickPropagation(searchContainer);
                L.DomEvent.disableScrollPropagation(searchContainer);
            }
            ['click', 'dblclick', 'mousedown', 'mouseup', 'pointerdown', 'pointerup', 'touchstart', 'touchend'].forEach(evt => {
                searchContainer.addEventListener(evt, (e) => {
                    e.stopPropagation();
                });
            });
        }

        const bottomCtrlsEl = document.getElementById('map-bottom-controls');
        if (bottomCtrlsEl) {
            if (typeof L !== 'undefined' && L.DomEvent) {
                L.DomEvent.disableClickPropagation(bottomCtrlsEl);
                L.DomEvent.disableScrollPropagation(bottomCtrlsEl);
            }
            ['click', 'dblclick', 'mousedown', 'mouseup', 'pointerdown', 'pointerup', 'touchstart', 'touchend'].forEach(evt => {
                bottomCtrlsEl.addEventListener(evt, (e) => {
                    e.stopPropagation();
                });
            });
        }

        // Sincronizar estado inicial de botones GE / GD y nombre del observador
        if (typeof activeExtremeMode !== 'undefined' && activeExtremeMode) {
            const geBtn = document.getElementById('btn-map-ge');
            const gdBtn = document.getElementById('btn-map-gd');
            if (geBtn) geBtn.classList.toggle('active', activeExtremeMode === 'GE');
            if (gdBtn) gdBtn.classList.toggle('active', activeExtremeMode === 'GD');
        }
        if (typeof currentObserver !== 'undefined' && currentObserver && currentObserver.name) {
            const mapInp = document.getElementById('map-search-input');
            if (mapInp) mapInp.value = currentObserver.name;
        }

        // Ajustar posición dinámica de los controles inferiores según estado del panel derecho
        function syncControlsWithRightPanel() {
            const bottomCtrls = document.getElementById('map-bottom-controls');
            const setPanel = document.getElementById('settings-panel');
            if (!bottomCtrls) return;
            const isPanelOpen = setPanel && !setPanel.classList.contains('collapsed') && window.innerWidth > 1024;
            bottomCtrls.style.right = isPanelOpen ? '380px' : '20px';
        }

        window.addEventListener('resize', syncControlsWithRightPanel);
        const setPanel = document.getElementById('settings-panel');
        if (setPanel && window.MutationObserver) {
            const obs = new MutationObserver(syncControlsWithRightPanel);
            obs.observe(setPanel, { attributes: true, attributeFilter: ['class'] });
        }
        syncControlsWithRightPanel();

        setupSearchListeners();
    }

    /**
     * Búsqueda en tiempo real (coordenadas o geocodificación Photon)
     */
    function setupSearchListeners() {
        const input = document.getElementById('map-search-input');
        const clearBtn = document.getElementById('map-search-clear');
        const dropdown = document.getElementById('map-search-dropdown');
        if (!input || !dropdown) return;

        let debounceTimer = null;
        let activeAbortCtrl = null;
        let searchSeq = 0;

        input.addEventListener('input', (e) => {
            const val = e.target.value.trim();
            if (clearBtn) clearBtn.style.display = val.length > 0 ? 'block' : 'none';
            clearTimeout(debounceTimer);
            if (activeAbortCtrl) {
                activeAbortCtrl.abort();
                activeAbortCtrl = null;
            }
            const seq = ++searchSeq;

            if (val.length < 2) {
                dropdown.style.display = 'none';
                return;
            }

            // 1. Si son coordenadas directas (decimales o DMS), sugerir salto inmediato
            const parsedCoords = parseCoordinatesInput(val);
            if (parsedCoords) {
                dropdown.innerHTML = `
                    <div class="map-search-result-item" onclick="EclipseMap2D.goToCoords(${parsedCoords.lat}, ${parsedCoords.lon})" style="padding: 7px 12px; cursor: pointer; color: #f8fafc; display: flex; align-items: center; gap: 8px; border-bottom: 1px solid rgba(255,255,255,0.06);">
                        <i class="fa-solid fa-location-dot" style="color: #38bdf8;"></i>
                        <div>
                            <div>Ir a coordenadas: <strong>${parsedCoords.lat.toFixed(4)}°, ${parsedCoords.lon.toFixed(4)}°</strong></div>
                            <div style="font-size: 0.68rem; color: #94a3b8;">Presiona Enter o haz clic para viajar a este punto</div>
                        </div>
                    </div>
                `;
                dropdown.style.display = 'block';
                return;
            }

            // 2. Presets locales (respuesta instantánea en 0 ms)
            let matchedPresets = [];
            if (typeof matchObserverPresets === 'function') {
                matchedPresets = matchObserverPresets(val, 4);
            } else {
                const cleanQ = val.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
                const catalog = (typeof OBSERVER_PRESETS !== 'undefined' && OBSERVER_PRESETS) ||
                                (typeof window !== 'undefined' && window.OBSERVER_LOCATIONS_CATALOG) || [];
                matchedPresets = catalog.filter(p => {
                    const pName = (p.name || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
                    return pName.includes(cleanQ);
                }).slice(0, 4);
            }

            renderSearchResults([], val, matchedPresets, navigator.onLine);

            // 3. Geocoder rápido (Open-Meteo + respaldo Photon con timeout/cancelación)
            debounceTimer = setTimeout(async () => {
                const ctrl = new AbortController();
                activeAbortCtrl = ctrl;
                try {
                    const center = (map) ? map.getCenter() : { lat: 40.0, lng: -3.5 };
                    let features = [];
                    if (typeof searchLocationsFast === 'function') {
                        features = await searchLocationsFast(val, center, ctrl.signal);
                    }
                    if (seq !== searchSeq || ctrl.signal.aborted) return;

                    const norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s*\([^)]*\)\s*/g, '').trim();
                    const deduped = (features || []).filter(f => {
                        const fName = norm(f.properties && f.properties.name);
                        const fLat = f.geometry.coordinates[1];
                        const fLon = f.geometry.coordinates[0];
                        return !matchedPresets.some(p => {
                            const pName = norm(p.name);
                            return (pName === fName || pName.startsWith(fName) || fName.startsWith(pName)) &&
                                   Math.hypot(fLat - p.lat, fLon - p.lon) < 0.25;
                        });
                    });

                    renderSearchResults(deduped.slice(0, 6), val, matchedPresets, false);
                } catch (err) {
                    if (err && err.name === 'AbortError') return;
                    if (seq !== searchSeq) return;
                    console.warn('[Mapa 2D] Error en geocoder:', err);
                    renderSearchResults([], val, matchedPresets, false);
                } finally {
                    if (activeAbortCtrl === ctrl) activeAbortCtrl = null;
                }
            }, 140);
        });

        input.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
                const val = input.value.trim();
                const parsedCoords = parseCoordinatesInput(val);
                if (parsedCoords) {
                    goToCoords(parsedCoords.lat, parsedCoords.lon);
                    dropdown.style.display = 'none';
                } else {
                    const firstItem = dropdown.querySelector('.map-search-result-item');
                    if (firstItem) firstItem.click();
                }
            } else if (e.key === 'Escape') {
                dropdown.style.display = 'none';
            }
        });

        if (clearBtn) {
            clearBtn.addEventListener('click', () => {
                clearTimeout(debounceTimer);
                if (activeAbortCtrl) {
                    activeAbortCtrl.abort();
                    activeAbortCtrl = null;
                }
                searchSeq++;
                input.value = '';
                clearBtn.style.display = 'none';
                dropdown.style.display = 'none';
                input.focus();
            });
        }

        document.addEventListener('click', (e) => {
            if (!e.target.closest('#map-search-input') && !e.target.closest('#map-search-dropdown')) {
                dropdown.style.display = 'none';
            }
        });
    }

    /**
     * Parsea coordenadas numéricas (decimales, con hemisferio o DMS)
     */
    function parseCoordinatesInput(str) {
        if (!str) return null;
        if (typeof window !== 'undefined' && typeof window.parseCoordinatesInput === 'function') {
            return window.parseCoordinatesInput(str);
        }
        const decMatch = str.match(/^\s*([+-]?\d+(?:\.\d+)?)\s*[,;\s]\s*([+-]?\d+(?:\.\d+)?)\s*$/);
        if (decMatch) {
            const lat = parseFloat(decMatch[1]);
            const lon = parseFloat(decMatch[2]);
            if (!isNaN(lat) && !isNaN(lon) && Math.abs(lat) <= 90 && Math.abs(lon) <= 180) {
                return { lat, lon };
            }
        }
        return null;
    }

    /**
     * Renderiza los resultados de búsqueda combinando presets locales y geocoder (construcción DOM segura)
     */
    function renderSearchResults(features, originalQuery, matchedPresets = [], isLoading = false) {
        const dropdown = document.getElementById('map-search-dropdown');
        if (!dropdown) return;
        dropdown.textContent = '';

        if ((!features || features.length === 0) && matchedPresets.length === 0) {
            if (isLoading) {
                const wrap = document.createElement('div');
                wrap.style.cssText = 'padding: 8px 12px; color: #94a3b8; font-size: 0.74rem; display: flex; align-items: center; gap: 7px;';
                const icon = document.createElement('i');
                icon.className = 'fa-solid fa-spinner fa-spin';
                icon.style.color = '#38bdf8';
                const span = document.createElement('span');
                span.textContent = 'Buscando localidades...';
                wrap.append(icon, span);
                dropdown.appendChild(wrap);
                dropdown.style.display = 'block';
                return;
            }
            const emptyWrap = document.createElement('div');
            emptyWrap.style.cssText = 'padding: 8px 12px; color: #94a3b8; font-size: 0.74rem;';
            emptyWrap.textContent = `No se encontraron localidades para "${originalQuery || ''}"`;
            if (!navigator.onLine) {
                const offlineNotice = document.createElement('div');
                offlineNotice.style.cssText = 'font-size: 0.70rem; color: #f59e0b; margin-top: 4px; display: flex; align-items: center; gap: 5px;';
                const warnIcon = document.createElement('i');
                warnIcon.className = 'fa-solid fa-triangle-exclamation';
                offlineNotice.append(warnIcon, document.createTextNode(' Sin conexión: escribe coordenadas (ej: 41.54, 2.44) o una ciudad del catálogo.'));
                emptyWrap.appendChild(offlineNotice);
            }
            dropdown.appendChild(emptyWrap);
            dropdown.style.display = 'block';
            return;
        }

        const buildItem = (lat, lon, titleText, subtitleText, elevVal, isPreset) => {
            const item = document.createElement('div');
            item.className = 'map-search-result-item';
            item.style.cssText = isPreset
                ? 'padding: 7px 12px; cursor: pointer; color: #f8fafc; border-bottom: 1px solid rgba(255,255,255,0.05); display: flex; align-items: center; gap: 8px; background: rgba(56, 189, 248, 0.08);'
                : 'padding: 7px 12px; cursor: pointer; color: #f8fafc; border-bottom: 1px solid rgba(255,255,255,0.05); display: flex; align-items: center; gap: 8px;';

            const icon = document.createElement('i');
            icon.className = isPreset ? 'fa-solid fa-star' : 'fa-solid fa-location-dot';
            icon.style.cssText = isPreset
                ? 'color: #facc15; font-size: 0.80rem; flex-shrink: 0;'
                : 'color: #38bdf8; font-size: 0.80rem; flex-shrink: 0;';

            const textWrap = document.createElement('div');
            textWrap.style.cssText = 'overflow: hidden; text-overflow: ellipsis; white-space: nowrap;';

            const titleEl = document.createElement('div');
            titleEl.style.cssText = 'font-weight: 600; color: #f8fafc;';
            titleEl.textContent = titleText;

            const subEl = document.createElement('div');
            subEl.style.cssText = isPreset ? 'font-size: 0.68rem; color: #38bdf8;' : 'font-size: 0.68rem; color: #94a3b8;';
            subEl.textContent = subtitleText;

            textWrap.append(titleEl, subEl);
            item.append(icon, textWrap);
            item.addEventListener('click', () => selectSearchResult(lat, lon, titleText, elevVal));
            return item;
        };

        // 1. Mostrar coincidencias en Presets Locales
        matchedPresets.forEach(preset => {
            const elevVal = (preset.elev != null && isFinite(preset.elev)) ? Math.round(preset.elev) : null;
            const elevTag = (elevVal != null) ? ` · ${elevVal} m` : '';
            const subtitle = `Ubicación destacada · ${preset.lat.toFixed(2)}°, ${preset.lon.toFixed(2)}°${elevTag}`;
            dropdown.appendChild(buildItem(preset.lat, preset.lon, preset.name || '', subtitle, elevVal, true));
        });

        // 2. Mostrar resultados remotos
        (features || []).forEach(f => {
            const props = f.properties || {};
            const name = props.name || props.street || originalQuery || '';
            const contextParts = [props.city, props.state, props.country].filter(Boolean);
            const context = contextParts.join(', ') || props.country || '';
            const lon = f.geometry.coordinates[0];
            const lat = f.geometry.coordinates[1];
            const elevVal = (props.elev != null && isFinite(props.elev)) ? Math.round(props.elev) : null;
            dropdown.appendChild(buildItem(lat, lon, name, context, elevVal, false));
        });

        if (isLoading) {
            const loadingRow = document.createElement('div');
            loadingRow.style.cssText = 'padding: 5px 12px; color: #64748b; font-size: 0.68rem; display: flex; align-items: center; gap: 6px;';
            const spin = document.createElement('i');
            spin.className = 'fa-solid fa-spinner fa-spin';
            spin.style.color = '#38bdf8';
            const span = document.createElement('span');
            span.textContent = 'Buscando más localidades...';
            loadingRow.append(spin, span);
            dropdown.appendChild(loadingRow);
        }

        dropdown.style.display = 'block';
    }

    /**
     * Selecciona un resultado del buscador y vuela hacia él
     */
    function selectSearchResult(lat, lon, name, elev = null) {
        const dropdown = document.getElementById('map-search-dropdown');
        const input = document.getElementById('map-search-input');
        if (dropdown) dropdown.style.display = 'none';
        if (input) input.value = name;

        if (typeof window !== 'undefined') {
            const isPure = typeof window.isPureCoordinates === 'function' ? window.isPureCoordinates(name) : false;
            window.selectedLocation = {
                lat,
                lon,
                name: (name && !isPure) ? name : null
            };
            if (typeof selectedLocation !== 'undefined') {
                selectedLocation = window.selectedLocation;
            }
            if (typeof window.updateSidePanelLocationName === 'function') {
                window.updateSidePanelLocationName();
            }
        }

        if (map) {
            map.flyTo([lat, lon], 12, { duration: 1.2 });
            setTimeout(() => {
                inspectLocation(lat, lon, name, false, elev);
            }, 1200);
        }
    }

    /**
     * Vuela directamente a unas coordenadas numéricas
     */
    function goToCoords(lat, lon) {
        if (map) {
            map.flyTo([lat, lon], 11, { duration: 1.0 });
            setTimeout(() => {
                inspectLocation(lat, lon, null, false);
            }, 1000);
        }
    }

    /**
     * Ajusta la vista para encuadrar la franja del eclipse
     */
    function fitEclipse() {
        if (!map || typeof L === 'undefined') return;
        const grp = L.featureGroup();
        const addNonWrapped = (layerGroup) => {
            if (!layerGroup) return;
            layerGroup.eachLayer(l => {
                if (!l._isWrappedCopy) grp.addLayer(l);
            });
        };
        addNonWrapped(pathCenterLineLayer);
        addNonWrapped(pathLimitsLayer);
        addNonWrapped(pathShadeLayer);
        const bounds = grp.getBounds();
        if (bounds.isValid()) {
            map.fitBounds(bounds, { padding: [70, 70], maxZoom: 6 });
        }
    }

    /**
     * Controles de zoom
     */
    function zoomIn() { if (map) map.zoomIn(); }
    function zoomOut() { if (map) map.zoomOut(); }

    /**
     * Muestra la vista de Mapa 2D
     */
    async function show(eclipse, observer) {
        const layerMap = document.getElementById('layer-map');
        if (layerMap) {
            layerMap.style.display = 'block';
            layerMap.classList.add('active');
        }

        if (!map) {
            await initMap();
        }

        syncBasemapButtons(activeBasemapKey);

        if (eclipse) {
            renderEclipsePath(eclipse);
        }

        if (observer && observer.lat != null && observer.lon != null) {
            setObserverMarker(observer.lat, observer.lon, observer.name);
        }

        setTimeout(() => {
            if (map) map.invalidateSize();
            // Forzar redibujado de la sombra al entrar en vista mapa
            // (el dirty-check bloquearía el primer dibujo si los parámetros no han cambiado)
            _lastShadowKey = null;
            if (typeof window.updateShadowAtTime === 'function') {
                const slider = document.getElementById('time-slider');
                const tNow = slider ? parseFloat(slider.value) || 0 : 0;
                window.updateShadowAtTime(tNow);
            }
        }, 80);
    }

    /**
     * Oculta la vista de Mapa 2D
     */
    function hide() {
        const layerMap = document.getElementById('layer-map');
        if (layerMap) {
            layerMap.style.display = 'none';
            layerMap.classList.remove('active');
        }
    }

    /**
     * Inicializa y actualiza el mini-mapa satélite flotante para el modo Ruta
     */
    async function ensureMiniMap(containerId, eclipse, viewOpts = {}) {
        if (miniMapInitPromise) {
            await miniMapInitPromise;
        }
        const runner = (async () => {
            await loadLeafletDependencies();
            const L = window.L;
            if (!L) return null;

            const container = document.getElementById(containerId);
            if (!container) return null;

            if (!miniMap || miniMapContainerId !== containerId) {
                if (miniMap) {
                    try { miniMap.remove(); } catch (_) {}
                    miniMap = null;
                    miniMapPathGroup = null;
                    miniMapUmbraPolygon = null;
                    miniMapEclipseKey = null;
                }
                if (container._leaflet_id) {
                    try { delete container._leaflet_id; } catch (_) {}
                }

                const initLat = viewOpts.lat != null ? viewOpts.lat : 36.1;
                const initLng = viewOpts.lng != null ? viewOpts.lng : -4.0;
                const initZoom = viewOpts.zoom != null ? viewOpts.zoom : 5.25;

                miniMap = L.map(containerId, {
                    center: [initLat, initLng],
                    zoom: initZoom,
                    zoomSnap: 0.25,
                    zoomControl: false,
                    attributionControl: false,
                    dragging: false,
                    scrollWheelZoom: false,
                    doubleClickZoom: false,
                    boxZoom: false,
                    keyboard: false,
                    touchZoom: false,
                    tap: false,
                    fadeAnimation: false
                });

                miniMap.createPane('corridorPane');
                miniMap.getPane('corridorPane').style.zIndex = 380;
                miniMap.getPane('corridorPane').style.pointerEvents = 'none';

                miniMap.createPane('umbraPane');
                miniMap.getPane('umbraPane').style.zIndex = 410;
                miniMap.getPane('umbraPane').style.pointerEvents = 'none';

                miniMap.createPane('corridorLinesPane');
                miniMap.getPane('corridorLinesPane').style.zIndex = 420;
                miniMap.getPane('corridorLinesPane').style.pointerEvents = 'none';

                L.tileLayer(BASEMAP_CONFIGS.satellite.url, {
                    maxZoom: BASEMAP_CONFIGS.satellite.maxZoom || 19
                }).addTo(miniMap);

                miniMapPathGroup = L.featureGroup().addTo(miniMap);
                miniMapContainerId = containerId;
            }

            if (viewOpts.lat != null && viewOpts.lng != null) {
                miniMap.setView([viewOpts.lat, viewOpts.lng], viewOpts.zoom != null ? viewOpts.zoom : 5.25, { animate: false });
            }
            miniMap.invalidateSize(false);

            const ecKey = eclipse ? (eclipse.cat_no != null ? String(eclipse.cat_no) : `${eclipse.year}_${eclipse.month}_${eclipse.day}`) : null;
            if (eclipse && ecKey !== miniMapEclipseKey && miniMapPathGroup) {
                miniMapPathGroup.clearLayers();
                miniMapEclipseKey = ecKey;

                const precomputeFn = (typeof precomputeEclipseGeometry === 'function')
                    ? precomputeEclipseGeometry
                    : (typeof window !== 'undefined' && typeof window.precomputeEclipseGeometry === 'function')
                        ? window.precomputeEclipseGeometry
                        : (typeof BesselianEngine !== 'undefined' && typeof BesselianEngine.precomputeEclipseGeometry === 'function')
                            ? BesselianEngine.precomputeEclipseGeometry
                            : null;
                const geom = precomputeFn ? precomputeFn(eclipse) : null;

                if (geom) {
                    const isAnnular = (eclipse.eclipse_type || '').toUpperCase().startsWith('A');
                    const primaryColor = isAnnular ? '#ea580c' : '#dc2626';
                    const limitColor = isAnnular ? '#f59e0b' : '#2563eb';
                    const fillColor = isAnnular ? 'rgba(234, 88, 12, 0.18)' : 'rgba(220, 38, 38, 0.18)';

                    const nUnwrapped = (geom.totNorthCoords && geom.totNorthCoords.length > 1) ? unwrapCoords(geom.totNorthCoords) : null;
                    const sUnwrapped = (geom.totSouthCoords && geom.totSouthCoords.length > 1) ? unwrapCoords(geom.totSouthCoords) : null;
                    const cUnwrapped = (geom.centerCoords && geom.centerCoords.length > 1) ? unwrapCoords(geom.centerCoords) : null;

                    if (nUnwrapped && sUnwrapped) alignUnwrappedSeries(nUnwrapped, sUnwrapped);
                    if (nUnwrapped && cUnwrapped) alignUnwrappedSeries(nUnwrapped, cUnwrapped);
                    else if (sUnwrapped && cUnwrapped) alignUnwrappedSeries(sUnwrapped, cUnwrapped);

                    if (nUnwrapped && sUnwrapped) {
                        const corridorLoop = buildUnwrappedCorridorLoop(nUnwrapped, sUnwrapped, geom.sunsetArc, geom.sunriseArc);
                        if (corridorLoop && corridorLoop.length >= 3) {
                            getWrappedCopies(corridorLoop).forEach((polyCoords) => {
                                L.polygon(polyCoords, {
                                    pane: 'corridorPane',
                                    color: 'transparent',
                                    fillColor: fillColor,
                                    fillOpacity: 1,
                                    interactive: false
                                }).addTo(miniMapPathGroup);
                            });
                        }
                    }

                    [nUnwrapped, sUnwrapped].forEach((series) => {
                        if (!series || series.length <= 1) return;
                        getWrappedCopies(series).forEach((lineCoords) => {
                            L.polyline(lineCoords, {
                                pane: 'corridorLinesPane',
                                color: limitColor,
                                weight: 1.8,
                                opacity: 0.85,
                                lineCap: 'round',
                                lineJoin: 'round',
                                interactive: false
                            }).addTo(miniMapPathGroup);
                        });
                    });

                    if (cUnwrapped && cUnwrapped.length > 1) {
                        getWrappedCopies(cUnwrapped).forEach((lineCoords) => {
                            L.polyline(lineCoords, {
                                pane: 'corridorLinesPane',
                                color: primaryColor,
                                weight: 2.2,
                                opacity: 0.95,
                                lineCap: 'round',
                                lineJoin: 'round',
                                interactive: false
                            }).addTo(miniMapPathGroup);
                        });
                    }
                }
            }

            return miniMap;
        })();

        miniMapInitPromise = runner;
        try {
            return await runner;
        } finally {
            if (miniMapInitPromise === runner) {
                miniMapInitPromise = null;
            }
        }
    }

    /**
     * Actualiza la umbra dinámica sobre el mini-mapa satélite en el instante t
     */
    function updateMiniMapShadow(eclipse, t) {
        if (!miniMap || !eclipse || !window.L) return;

        let polyPoints = null;
        if (typeof computeUmbraPolygon === 'function') {
            polyPoints = computeUmbraPolygon(eclipse, t);
        } else if (typeof window !== 'undefined' && typeof window.computeUmbraPolygon === 'function') {
            polyPoints = window.computeUmbraPolygon(eclipse, t);
        } else if (typeof BesselianEngine !== 'undefined' && typeof BesselianEngine.computeUmbraPolygon === 'function') {
            polyPoints = BesselianEngine.computeUmbraPolygon(eclipse, t);
        } else if (typeof window !== 'undefined' && window.BesselianEngine && typeof window.BesselianEngine.computeUmbraPolygon === 'function') {
            polyPoints = window.BesselianEngine.computeUmbraPolygon(eclipse, t);
        }

        if (polyPoints && polyPoints.length >= 3) {
            const unwrappedCoords = unwrapCoords(polyPoints);
            const isAnnular = (eclipse.eclipse_type || '').toUpperCase().startsWith('A');
            const polyFill = isAnnular ? '#261a0d' : '#000000';
            const polyFillOpacity = isAnnular ? 0.82 : 0.88;

            if (!miniMapUmbraPolygon) {
                miniMapUmbraPolygon = window.L.polygon(unwrappedCoords, {
                    pane: 'umbraPane',
                    fillColor: polyFill,
                    fillOpacity: polyFillOpacity,
                    stroke: false,
                    interactive: false,
                    className: 'eclipse-umbra-polygon'
                }).addTo(miniMap);
            } else {
                miniMapUmbraPolygon.setStyle({ fillColor: polyFill, fillOpacity: polyFillOpacity, stroke: false });
                miniMapUmbraPolygon.setLatLngs(unwrappedCoords);
                if (!miniMap.hasLayer(miniMapUmbraPolygon)) miniMapUmbraPolygon.addTo(miniMap);
            }
        } else if (miniMapUmbraPolygon && miniMap.hasLayer(miniMapUmbraPolygon)) {
            miniMap.removeLayer(miniMapUmbraPolygon);
        }
    }

    function invalidateMiniMap() {
        if (miniMap) {
            miniMap.invalidateSize(false);
        }
    }

    // API pública expuesta
    return {
        show,
        hide,
        ensureMiniMap,
        updateMiniMapShadow,
        invalidateMiniMap,
        switchBasemap,
        syncBasemapButtons,
        getActiveBasemap: () => activeBasemapKey,
        toggleLayer,
        renderEclipsePath,
        drawEclipsePath: renderEclipsePath,
        updateShadow,
        updateUmbraMap,
        updateUmbraPolygon: updateUmbraMap,
        get mapUmbraPolygon() { return umbraPolygonMain; },
        get mapUmbraPolygonClone() { return umbraPolygonClone; },
        get umbraPolygonMain() { return umbraPolygonMain; },
        get umbraPolygonClone() { return umbraPolygonClone; },
        setObserverMarker,
        setAsActiveObserver,
        animateLocationFixedDisplacement,
        selectSearchResult,
        goToCoords,
        fitEclipse,
        zoomIn,
        zoomOut,
        buildNasaPopupHtml,
        formatUtTimeFromT,
        setEclipse,
        inspectLocation,
        getInspectedLocation: () => currentInspectedLocation,
        clearInspectedLocation: () => {
            currentInspectedLocation = null;
            if (map) map.closePopup();
        },
        get map() { return map; },
        getMap: () => map,
        get isLoaded() { return isLoaded; }
    };
})();

// Exposición global
if (typeof window !== 'undefined') {
    window.EclipseMap2D = EclipseMap2D;
    window.updateUmbraMap = EclipseMap2D.updateUmbraMap;
    window.updateUmbraPolygon = EclipseMap2D.updateUmbraPolygon;
    window.buildNasaPopupHtml = EclipseMap2D.buildNasaPopupHtml;
    window.formatUtTimeFromT = EclipseMap2D.formatUtTimeFromT;
    window.setAsActiveObserver = EclipseMap2D.setAsActiveObserver;
    window.animateLocationFixedDisplacement = EclipseMap2D.animateLocationFixedDisplacement;
    window.setEclipseMap2D = EclipseMap2D.setEclipse;
}
