/**
 * Catálogo Maestro de Ubicaciones de Observación (Cosmos Mataró)
 * 
 * Localidades seleccionadas con coordenadas astronómicas topocéntricas y husos horarios IANA.
 * Categorías:
 *   - España (todas las capitales de provincia, Mataró y principales ciudades)
 *   - Observatorios Astronómicos (profesionales de España, ESO/Chile, Hawái y referencia mundial)
 *   - América Latina (capitales de países y principales áreas metropolitanas)
 *   - Europa y Resto del Mundo (capitales y centros astronómicos mundiales)
 */

const OBSERVER_LOCATIONS_CATALOG = [
    // =========================================================================
    // ESPAÑA
    // =========================================================================
    { name: "Mataró (Cosmos Mataró, ES)", lat: 41.5416, lon: 2.4453, elev: 28, tz: "Europe/Madrid", category: "España" },
    { name: "A Coruña (ES)", lat: 43.37, lon: -8.40, elev: 21, tz: "Europe/Madrid", category: "España" },
    { name: "Albacete (ES)", lat: 38.99, lon: -1.86, elev: 686, tz: "Europe/Madrid", category: "España" },
    { name: "Alicante (ES)", lat: 38.35, lon: -0.48, elev: 3, tz: "Europe/Madrid", category: "España" },
    { name: "Almería (ES)", lat: 36.84, lon: -2.46, elev: 20, tz: "Europe/Madrid", category: "España" },
    { name: "Ávila (ES)", lat: 40.66, lon: -4.70, elev: 1132, tz: "Europe/Madrid", category: "España" },
    { name: "Badajoz (ES)", lat: 38.88, lon: -6.97, elev: 185, tz: "Europe/Madrid", category: "España" },
    { name: "Barcelona (ES)", lat: 41.39, lon: 2.17, elev: 12, tz: "Europe/Madrid", category: "España" },
    { name: "Bilbao (ES)", lat: 43.26, lon: -2.93, elev: 19, tz: "Europe/Madrid", category: "España" },
    { name: "Burgos (ES)", lat: 42.34, lon: -3.70, elev: 859, tz: "Europe/Madrid", category: "España" },
    { name: "Cáceres (ES)", lat: 39.48, lon: -6.37, elev: 459, tz: "Europe/Madrid", category: "España" },
    { name: "Cádiz (ES)", lat: 36.53, lon: -6.29, elev: 11, tz: "Europe/Madrid", category: "España" },
    { name: "Castellón de la Plana (ES)", lat: 39.99, lon: -0.05, elev: 30, tz: "Europe/Madrid", category: "España" },
    { name: "Ceuta (ES)", lat: 35.89, lon: -5.32, elev: 10, tz: "Europe/Madrid", category: "España" },
    { name: "Ciudad Real (ES)", lat: 38.99, lon: -3.93, elev: 628, tz: "Europe/Madrid", category: "España" },
    { name: "Córdoba (ES)", lat: 37.89, lon: -4.78, elev: 123, tz: "Europe/Madrid", category: "España" },
    { name: "Cuenca (ES)", lat: 40.07, lon: -2.14, elev: 946, tz: "Europe/Madrid", category: "España" },
    { name: "Gallocanta (ES)", lat: 40.9969, lon: -1.5129, elev: 1010, tz: "Europe/Madrid", category: "España" },
    { name: "Gijón (ES)", lat: 43.54, lon: -5.66, elev: 10, tz: "Europe/Madrid", category: "España" },
    { name: "Girona (ES)", lat: 41.98, lon: 2.82, elev: 76, tz: "Europe/Madrid", category: "España" },
    { name: "Granada (ES)", lat: 37.18, lon: -3.60, elev: 738, tz: "Europe/Madrid", category: "España" },
    { name: "Guadalajara (ES)", lat: 40.63, lon: -3.17, elev: 685, tz: "Europe/Madrid", category: "España" },
    { name: "Huelva (ES)", lat: 37.26, lon: -6.94, elev: 24, tz: "Europe/Madrid", category: "España" },
    { name: "Huesca (ES)", lat: 42.14, lon: -0.41, elev: 488, tz: "Europe/Madrid", category: "España" },
    { name: "Jaén (ES)", lat: 37.77, lon: -3.79, elev: 573, tz: "Europe/Madrid", category: "España" },
    { name: "Las Palmas de Gran Canaria (ES)", lat: 28.12, lon: -15.43, elev: 8, tz: "Atlantic/Canary", category: "España" },
    { name: "León (ES)", lat: 42.60, lon: -5.57, elev: 837, tz: "Europe/Madrid", category: "España" },
    { name: "Lleida (ES)", lat: 41.62, lon: 0.62, elev: 155, tz: "Europe/Madrid", category: "España" },
    { name: "Logroño (ES)", lat: 42.47, lon: -2.45, elev: 384, tz: "Europe/Madrid", category: "España" },
    { name: "Lugo (ES)", lat: 43.01, lon: -7.56, elev: 465, tz: "Europe/Madrid", category: "España" },
    { name: "Madrid (ES)", lat: 40.42, lon: -3.70, elev: 667, tz: "Europe/Madrid", category: "España" },
    { name: "Málaga (ES)", lat: 36.72, lon: -4.42, elev: 11, tz: "Europe/Madrid", category: "España" },
    { name: "Melilla (ES)", lat: 35.29, lon: -2.94, elev: 15, tz: "Europe/Madrid", category: "España" },
    { name: "Murcia (ES)", lat: 37.99, lon: -1.13, elev: 43, tz: "Europe/Madrid", category: "España" },
    { name: "Ourense (ES)", lat: 42.34, lon: -7.86, elev: 132, tz: "Europe/Madrid", category: "España" },
    { name: "Oviedo (ES)", lat: 43.36, lon: -5.84, elev: 232, tz: "Europe/Madrid", category: "España" },
    { name: "Palencia (ES)", lat: 42.01, lon: -4.53, elev: 749, tz: "Europe/Madrid", category: "España" },
    { name: "Palma de Mallorca (ES)", lat: 39.57, lon: 2.65, elev: 13, tz: "Europe/Madrid", category: "España" },
    { name: "Pamplona (ES)", lat: 42.81, lon: -1.64, elev: 449, tz: "Europe/Madrid", category: "España" },
    { name: "Pontevedra (ES)", lat: 42.43, lon: -8.64, elev: 20, tz: "Europe/Madrid", category: "España" },
    { name: "Salamanca (ES)", lat: 40.97, lon: -5.66, elev: 802, tz: "Europe/Madrid", category: "España" },
    { name: "San Sebastián (ES)", lat: 43.32, lon: -1.98, elev: 7, tz: "Europe/Madrid", category: "España" },
    { name: "Santa Cruz de Tenerife (ES)", lat: 28.47, lon: -16.25, elev: 4, tz: "Atlantic/Canary", category: "España" },
    { name: "Santander (ES)", lat: 43.46, lon: -3.80, elev: 15, tz: "Europe/Madrid", category: "España" },
    { name: "Santiago de Compostela (ES)", lat: 42.88, lon: -8.54, elev: 260, tz: "Europe/Madrid", category: "España" },
    { name: "Segovia (ES)", lat: 40.95, lon: -4.12, elev: 1005, tz: "Europe/Madrid", category: "España" },
    { name: "Sevilla (ES)", lat: 37.39, lon: -5.98, elev: 7, tz: "Europe/Madrid", category: "España" },
    { name: "Soria (ES)", lat: 41.76, lon: -2.47, elev: 1063, tz: "Europe/Madrid", category: "España" },
    { name: "Tarragona (ES)", lat: 41.12, lon: 1.25, elev: 68, tz: "Europe/Madrid", category: "España" },
    { name: "Teruel (ES)", lat: 40.34, lon: -1.11, elev: 915, tz: "Europe/Madrid", category: "España" },
    { name: "Toledo (ES)", lat: 39.86, lon: -4.02, elev: 529, tz: "Europe/Madrid", category: "España" },
    { name: "Valencia (ES)", lat: 39.47, lon: -0.38, elev: 15, tz: "Europe/Madrid", category: "España" },
    { name: "Valladolid (ES)", lat: 41.65, lon: -4.72, elev: 698, tz: "Europe/Madrid", category: "España" },
    { name: "Vigo (ES)", lat: 42.24, lon: -8.72, elev: 28, tz: "Europe/Madrid", category: "España" },
    { name: "Vitoria-Gasteiz (ES)", lat: 42.85, lon: -2.67, elev: 525, tz: "Europe/Madrid", category: "España" },
    { name: "Zamora (ES)", lat: 41.50, lon: -5.74, elev: 652, tz: "Europe/Madrid", category: "España" },
    { name: "Zaragoza (ES)", lat: 41.65, lon: -0.88, elev: 199, tz: "Europe/Madrid", category: "España" },

    // =========================================================================
    // OBSERVATORIOS ASTRONÓMICOS
    // =========================================================================
    { name: "Obs. del Teide / Izaña (Tenerife, ES)", lat: 28.30, lon: -16.51, elev: 2390, tz: "Atlantic/Canary", category: "Observatorios Astronómicos" },
    { name: "Obs. del Roque de los Muchachos (La Palma, ES)", lat: 28.76, lon: -17.89, elev: 2396, tz: "Atlantic/Canary", category: "Observatorios Astronómicos" },
    { name: "Obs. de Calar Alto (Almería, ES)", lat: 37.22, lon: -2.55, elev: 2168, tz: "Europe/Madrid", category: "Observatorios Astronómicos" },
    { name: "Obs. de Sierra Nevada (Granada, ES)", lat: 37.06, lon: -3.39, elev: 2896, tz: "Europe/Madrid", category: "Observatorios Astronómicos" },
    { name: "Obs. Astrofísico de Javalambre (Teruel, ES)", lat: 40.04, lon: -1.02, elev: 1957, tz: "Europe/Madrid", category: "Observatorios Astronómicos" },
    { name: "Obs. Fabra (Barcelona, ES)", lat: 41.42, lon: 2.12, elev: 415, tz: "Europe/Madrid", category: "Observatorios Astronómicos" },
    { name: "Obs. del Montsec (Lleida, ES)", lat: 42.05, lon: 0.73, elev: 1570, tz: "Europe/Madrid", category: "Observatorios Astronómicos" },
    { name: "Real Obs. de Madrid (ES)", lat: 40.41, lon: -3.69, elev: 670, tz: "Europe/Madrid", category: "Observatorios Astronómicos" },
    { name: "Real Obs. de la Armada (San Fernando, ES)", lat: 36.46, lon: -6.20, elev: 30, tz: "Europe/Madrid", category: "Observatorios Astronómicos" },
    { name: "Obs. La Silla (ESO, CL)", lat: -29.26, lon: -70.73, elev: 2400, tz: "America/Santiago", category: "Observatorios Astronómicos" },
    { name: "Obs. Paranal / VLT (ESO, CL)", lat: -24.63, lon: -70.40, elev: 2635, tz: "America/Santiago", category: "Observatorios Astronómicos" },
    { name: "Obs. ALMA / Chajnantor (CL)", lat: -23.03, lon: -67.75, elev: 5058, tz: "America/Santiago", category: "Observatorios Astronómicos" },
    { name: "Obs. Las Campanas (CL)", lat: -29.01, lon: -70.69, elev: 2380, tz: "America/Santiago", category: "Observatorios Astronómicos" },
    { name: "Obs. Mauna Kea (Hawái, US)", lat: 19.82, lon: -155.47, elev: 4207, tz: "Pacific/Honolulu", category: "Observatorios Astronómicos" },
    { name: "Obs. Real de Greenwich (GB)", lat: 51.48, lon: 0.00, elev: 47, tz: "Europe/London", category: "Observatorios Astronómicos" },

    // =========================================================================
    // AMÉRICA LATINA
    // =========================================================================
    { name: "Asunción (PY)", lat: -25.26, lon: -57.58, elev: 43, tz: "America/Asuncion", category: "América Latina" },
    { name: "Bogotá (CO)", lat: 4.71, lon: -74.07, elev: 2640, tz: "America/Bogota", category: "América Latina" },
    { name: "Buenos Aires (AR)", lat: -34.60, lon: -58.38, elev: 25, tz: "America/Argentina/Buenos_Aires", category: "América Latina" },
    { name: "Cali (CO)", lat: 3.45, lon: -76.53, elev: 1018, tz: "America/Bogota", category: "América Latina" },
    { name: "Caracas (VE)", lat: 10.48, lon: -66.90, elev: 900, tz: "America/Caracas", category: "América Latina" },
    { name: "Ciudad de Guatemala (GT)", lat: 14.63, lon: -90.51, elev: 1500, tz: "America/Guatemala", category: "América Latina" },
    { name: "Ciudad de México (MX)", lat: 19.43, lon: -99.13, elev: 2240, tz: "America/Mexico_City", category: "América Latina" },
    { name: "Córdoba (AR)", lat: -31.42, lon: -64.18, elev: 390, tz: "America/Argentina/Cordoba", category: "América Latina" },
    { name: "Guadalajara (MX)", lat: 20.66, lon: -103.35, elev: 1566, tz: "America/Mexico_City", category: "América Latina" },
    { name: "Guayaquil (EC)", lat: -2.19, lon: -79.89, elev: 4, tz: "America/Guayaquil", category: "América Latina" },
    { name: "La Habana (CU)", lat: 23.11, lon: -82.37, elev: 59, tz: "America/Havana", category: "América Latina" },
    { name: "La Paz (BO)", lat: -16.50, lon: -68.15, elev: 3640, tz: "America/La_Paz", category: "América Latina" },
    { name: "Lima (PE)", lat: -12.05, lon: -77.04, elev: 154, tz: "America/Lima", category: "América Latina" },
    { name: "Managua (NI)", lat: 12.14, lon: -86.27, elev: 83, tz: "America/Managua", category: "América Latina" },
    { name: "Medellín (CO)", lat: 6.24, lon: -75.58, elev: 1495, tz: "America/Bogota", category: "América Latina" },
    { name: "Mendoza (AR)", lat: -32.89, lon: -68.83, elev: 746, tz: "America/Argentina/Mendoza", category: "América Latina" },
    { name: "Monterrey (MX)", lat: 25.69, lon: -100.32, elev: 540, tz: "America/Monterrey", category: "América Latina" },
    { name: "Montevideo (UY)", lat: -34.90, lon: -56.16, elev: 43, tz: "America/Montevideo", category: "América Latina" },
    { name: "Panamá (PA)", lat: 8.98, lon: -79.52, elev: 2, tz: "America/Panama", category: "América Latina" },
    { name: "Puebla (MX)", lat: 19.04, lon: -98.20, elev: 2135, tz: "America/Mexico_City", category: "América Latina" },
    { name: "Quito (EC)", lat: -0.18, lon: -78.47, elev: 2850, tz: "America/Guayaquil", category: "América Latina" },
    { name: "Río de Janeiro (BR)", lat: -22.91, lon: -43.17, elev: 11, tz: "America/Sao_Paulo", category: "América Latina" },
    { name: "Rosario (AR)", lat: -32.95, lon: -60.64, elev: 25, tz: "America/Argentina/Cordoba", category: "América Latina" },
    { name: "San José (CR)", lat: 9.93, lon: -84.09, elev: 1172, tz: "America/Costa_Rica", category: "América Latina" },
    { name: "San Juan (PR)", lat: 18.47, lon: -66.11, elev: 3, tz: "America/Puerto_Rico", category: "América Latina" },
    { name: "San Salvador (SV)", lat: 13.69, lon: -89.22, elev: 658, tz: "America/El_Salvador", category: "América Latina" },
    { name: "Santiago (CL)", lat: -33.45, lon: -70.67, elev: 570, tz: "America/Santiago", category: "América Latina" },
    { name: "Santo Domingo (DO)", lat: 18.49, lon: -69.93, elev: 14, tz: "America/Santo_Domingo", category: "América Latina" },
    { name: "São Paulo (BR)", lat: -23.55, lon: -46.63, elev: 760, tz: "America/Sao_Paulo", category: "América Latina" },
    { name: "Sucre (BO)", lat: -19.03, lon: -65.26, elev: 2790, tz: "America/La_Paz", category: "América Latina" },
    { name: "Tegucigalpa (HN)", lat: 14.07, lon: -87.21, elev: 990, tz: "America/Tegucigalpa", category: "América Latina" },
    { name: "Valparaíso (CL)", lat: -33.05, lon: -71.62, elev: 10, tz: "America/Santiago", category: "América Latina" },

    // =========================================================================
    // EUROPA Y RESTO DEL MUNDO
    // =========================================================================
    { name: "Ámsterdam (NL)", lat: 52.37, lon: 4.89, elev: 2, tz: "Europe/Amsterdam", category: "Europa y Resto del Mundo" },
    { name: "Atenas (GR)", lat: 37.98, lon: 23.73, elev: 70, tz: "Europe/Athens", category: "Europa y Resto del Mundo" },
    { name: "Berlín (DE)", lat: 52.52, lon: 13.40, elev: 34, tz: "Europe/Berlin", category: "Europa y Resto del Mundo" },
    { name: "Berna (CH)", lat: 46.95, lon: 7.45, elev: 540, tz: "Europe/Zurich", category: "Europa y Resto del Mundo" },
    { name: "Bruselas (BE)", lat: 50.85, lon: 4.35, elev: 13, tz: "Europe/Brussels", category: "Europa y Resto del Mundo" },
    { name: "Bucarest (RO)", lat: 44.43, lon: 26.10, elev: 70, tz: "Europe/Bucharest", category: "Europa y Resto del Mundo" },
    { name: "Budapest (HU)", lat: 47.50, lon: 19.04, elev: 102, tz: "Europe/Budapest", category: "Europa y Resto del Mundo" },
    { name: "Copenhague (DK)", lat: 55.68, lon: 12.57, elev: 14, tz: "Europe/Copenhagen", category: "Europa y Resto del Mundo" },
    { name: "Dublín (IE)", lat: 53.35, lon: -6.26, elev: 20, tz: "Europe/Dublin", category: "Europa y Resto del Mundo" },
    { name: "El Cairo (EG)", lat: 30.04, lon: 31.24, elev: 23, tz: "Africa/Cairo", category: "Europa y Resto del Mundo" },
    { name: "Estambul (TR)", lat: 41.01, lon: 28.98, elev: 40, tz: "Europe/Istanbul", category: "Europa y Resto del Mundo" },
    { name: "Estocolmo (SE)", lat: 59.33, lon: 18.07, elev: 28, tz: "Europe/Stockholm", category: "Europa y Resto del Mundo" },
    { name: "Fráncfort (DE)", lat: 50.11, lon: 8.68, elev: 112, tz: "Europe/Berlin", category: "Europa y Resto del Mundo" },
    { name: "Ginebra (CH)", lat: 46.20, lon: 6.14, elev: 375, tz: "Europe/Zurich", category: "Europa y Resto del Mundo" },
    { name: "Helsinki (FI)", lat: 60.17, lon: 24.94, elev: 17, tz: "Europe/Helsinki", category: "Europa y Resto del Mundo" },
    { name: "Johannesburgo (ZA)", lat: -26.20, lon: 28.04, elev: 1753, tz: "Africa/Johannesburg", category: "Europa y Resto del Mundo" },
    { name: "Kiev / Kyiv (UA)", lat: 50.45, lon: 30.52, elev: 179, tz: "Europe/Kyiv", category: "Europa y Resto del Mundo" },
    { name: "Lisboa (PT)", lat: 38.72, lon: -9.14, elev: 2, tz: "Europe/Lisbon", category: "Europa y Resto del Mundo" },
    { name: "Londres (GB)", lat: 51.51, lon: -0.13, elev: 11, tz: "Europe/London", category: "Europa y Resto del Mundo" },
    { name: "Los Ángeles (US)", lat: 34.05, lon: -118.24, elev: 89, tz: "America/Los_Angeles", category: "Europa y Resto del Mundo" },
    { name: "Luxor (EG)", lat: 25.68, lon: 32.64, elev: 78, tz: "Africa/Cairo", category: "Europa y Resto del Mundo" },
    { name: "Miami (US)", lat: 25.76, lon: -80.19, elev: 2, tz: "America/New_York", category: "Europa y Resto del Mundo" },
    { name: "Montreal (CA)", lat: 45.50, lon: -73.57, elev: 36, tz: "America/Toronto", category: "Europa y Resto del Mundo" },
    { name: "Moscú (RU)", lat: 55.76, lon: 37.62, elev: 156, tz: "Europe/Moscow", category: "Europa y Resto del Mundo" },
    { name: "Nueva Delhi (IN)", lat: 28.61, lon: 77.21, elev: 216, tz: "Asia/Kolkata", category: "Europa y Resto del Mundo" },
    { name: "Nueva York (US)", lat: 40.71, lon: -74.01, elev: 10, tz: "America/New_York", category: "Europa y Resto del Mundo" },
    { name: "Oslo (NO)", lat: 59.91, lon: 10.75, elev: 23, tz: "Europe/Oslo", category: "Europa y Resto del Mundo" },
    { name: "París (FR)", lat: 48.86, lon: 2.35, elev: 35, tz: "Europe/Paris", category: "Europa y Resto del Mundo" },
    { name: "Pekín (CN)", lat: 39.90, lon: 116.40, elev: 43, tz: "Asia/Shanghai", category: "Europa y Resto del Mundo" },
    { name: "Praga (CZ)", lat: 50.08, lon: 14.44, elev: 235, tz: "Europe/Prague", category: "Europa y Resto del Mundo" },
    { name: "Reikiavik (IS)", lat: 64.15, lon: -21.94, elev: 14, tz: "Atlantic/Reykjavik", category: "Europa y Resto del Mundo" },
    { name: "Roma (IT)", lat: 41.90, lon: 12.50, elev: 21, tz: "Europe/Rome", category: "Europa y Resto del Mundo" },
    { name: "San Francisco (US)", lat: 37.77, lon: -122.42, elev: 16, tz: "America/Los_Angeles", category: "Europa y Resto del Mundo" },
    { name: "Sídney (AU)", lat: -33.87, lon: 151.21, elev: 19, tz: "Australia/Sydney", category: "Europa y Resto del Mundo" },
    { name: "Tokio (JP)", lat: 35.68, lon: 139.69, elev: 40, tz: "Asia/Tokyo", category: "Europa y Resto del Mundo" },
    { name: "Toronto (CA)", lat: 43.65, lon: -79.38, elev: 76, tz: "America/Toronto", category: "Europa y Resto del Mundo" },
    { name: "Varsovia (PL)", lat: 52.23, lon: 21.01, elev: 100, tz: "Europe/Warsaw", category: "Europa y Resto del Mundo" },
    { name: "Viena (AT)", lat: 48.21, lon: 16.37, elev: 171, tz: "Europe/Vienna", category: "Europa y Resto del Mundo" },
    { name: "Washington D.C. (US)", lat: 38.91, lon: -77.04, elev: 7, tz: "America/New_York", category: "Europa y Resto del Mundo" },
    { name: "Zúrich (CH)", lat: 47.38, lon: 8.54, elev: 408, tz: "Europe/Zurich", category: "Europa y Resto del Mundo" }
];

function _normalizeSearchText(str) {
    return String(str || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
}

function matchObserverPresets(query, limit = 4) {
    const cleanQ = _normalizeSearchText(query);
    if (!cleanQ) return [];
    const catalog = (typeof window !== 'undefined' && Array.isArray(window.OBSERVER_PRESETS) && window.OBSERVER_PRESETS.length > 0)
        ? window.OBSERVER_PRESETS
        : OBSERVER_LOCATIONS_CATALOG;
    const starts = [];
    const contains = [];
    for (let i = 0; i < catalog.length; i++) {
        const p = catalog[i];
        const pName = _normalizeSearchText(p.name);
        if (pName.startsWith(cleanQ)) starts.push(p);
        else if (pName.includes(cleanQ)) contains.push(p);
    }
    return starts.concat(contains).slice(0, limit);
}

const _geoSearchCache = new Map();

async function _fetchJsonWithTimeout(url, timeoutMs, externalSignal) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    const onExtAbort = () => ctrl.abort();
    if (externalSignal) {
        if (externalSignal.aborted) {
            clearTimeout(timer);
            throw new DOMException('Aborted', 'AbortError');
        }
        externalSignal.addEventListener('abort', onExtAbort, { once: true });
    }
    try {
        const res = await fetch(url, { signal: ctrl.signal });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return await res.json();
    } finally {
        clearTimeout(timer);
        if (externalSignal) externalSignal.removeEventListener('abort', onExtAbort);
    }
}

function _dedupeAndSortOpenMeteo(results, center) {
    const cLat = (center && center.lat != null) ? center.lat : 40.0;
    const cLon = (center && center.lng != null) ? center.lng : 0.0;
    const features = (results || []).map(r => {
        const name = r.name || '';
        const state = r.admin1 || '';
        const city = (r.admin2 && r.admin2 !== name) ? r.admin2 : '';
        return {
            properties: {
                name,
                city,
                state,
                country: r.country || '',
                countrycode: r.country_code || '',
                elev: (r.elevation != null && isFinite(r.elevation)) ? Math.round(r.elevation) : null,
                tz: r.timezone || null,
                population: r.population || 0
            },
            geometry: { coordinates: [r.longitude, r.latitude] }
        };
    });
    features.sort((a, b) => {
        const rank = (f) => {
            const p = f.properties;
            let s = 1.0;
            if (p.countrycode === 'ES') s *= 4.0;
            s *= (1.0 + Math.log10((p.population || 0) + 10));
            const dist = Math.hypot(f.geometry.coordinates[1] - cLat, f.geometry.coordinates[0] - cLon);
            return s / (1.0 + dist * 0.08);
        };
        return rank(b) - rank(a);
    });
    return features;
}

async function searchLocationsFast(query, center = { lat: 40.0, lng: -3.5 }, externalSignal = null) {
    const cleanQ = _normalizeSearchText(query);
    if (cleanQ.length < 2) return [];
    if (_geoSearchCache.has(cleanQ)) {
        return _geoSearchCache.get(cleanQ);
    }

    const qEnc = encodeURIComponent(String(query || '').trim());
    let features = [];

    // 1. Primario: Open-Meteo Geocoding (~300-400 ms, incluye elevación y huso horario)
    try {
        const data = await _fetchJsonWithTimeout(
            `https://geocoding-api.open-meteo.com/v1/search?name=${qEnc}&count=12&language=es&format=json`,
            3500,
            externalSignal
        );
        if (data && Array.isArray(data.results) && data.results.length > 0) {
            features = _dedupeAndSortOpenMeteo(data.results, center);
        }
    } catch (err) {
        if (err && err.name === 'AbortError' && externalSignal && externalSignal.aborted) {
            throw err;
        }
    }

    // 2. Respaldo: Photon (solo si Open-Meteo falló o no devolvió nada, con timeout estricto de 3 s)
    if (features.length === 0 && !(externalSignal && externalSignal.aborted)) {
        const cLat = (center && center.lat != null) ? center.lat : 40.0;
        const cLon = (center && center.lng != null) ? center.lng : -3.5;
        try {
            const data = await _fetchJsonWithTimeout(
                `https://photon.komoot.io/api/?q=${qEnc}&lat=${cLat}&lon=${cLon}&limit=10`,
                3000,
                externalSignal
            );
            const rawFeatures = (data && Array.isArray(data.features)) ? data.features : [];
            rawFeatures.sort((a, b) => {
                const score = f => {
                    const p = f.properties || {};
                    let s = 1;
                    if (p.countrycode === 'ES') s *= 6;
                    if (['city', 'town', 'municipality', 'administrative'].includes(p.osm_value) || ['city', 'town'].includes(p.type)) s *= 5;
                    if (p.osm_value === 'isolated_dwelling') s *= 0.2;
                    return s;
                };
                const dA = Math.hypot(a.geometry.coordinates[1] - cLat, a.geometry.coordinates[0] - cLon) / score(a);
                const dB = Math.hypot(b.geometry.coordinates[1] - cLat, b.geometry.coordinates[0] - cLon) / score(b);
                return dA - dB;
            });
            features = rawFeatures;
        } catch (err) {
            if (err && err.name === 'AbortError' && externalSignal && externalSignal.aborted) {
                throw err;
            }
        }
    }

    const out = features.slice(0, 6);
    if (out.length > 0) {
        if (_geoSearchCache.size >= 100) {
            const firstKey = _geoSearchCache.keys().next().value;
            _geoSearchCache.delete(firstKey);
        }
        _geoSearchCache.set(cleanQ, out);
    }
    return out;
}

/**
 * Parsea coordenadas en múltiples formatos:
 * 1) Decimal: "41.54, 2.44", "41.54 -2.44", "-12.5; 45.6"
 * 2) Decimal con hemisferio: "41.495°N 2.379°E", "41.54N, 2.44E", "2.379E, 41.495N"
 * 3) DMS: "41° 29' 43" N, 2° 22' 45" E", "41 29 43 N 2 22 45 E"
 */
function parseCoordinatesInput(str) {
    if (!str || typeof str !== 'string') return null;
    const s = str.trim();
    if (!s) return null;

    // 1. Decimal simple
    const decSimple = s.match(/^\s*([+-]?\d+(?:\.\d+)?)\s*[,;\s]\s*([+-]?\d+(?:\.\d+)?)\s*$/);
    if (decSimple) {
        const lat = parseFloat(decSimple[1]);
        const lon = parseFloat(decSimple[2]);
        if (!isNaN(lat) && !isNaN(lon) && Math.abs(lat) <= 90 && Math.abs(lon) <= 180) {
            return { lat, lon };
        }
    }

    // 2. Decimal con hemisferios (Lat, Lon)
    const decHemi1 = s.match(/^\s*([+-]?\d+(?:\.\d+)?)\s*°?\s*([NSns])\s*[,;\s]\s*([+-]?\d+(?:\.\d+)?)\s*°?\s*([EWewOo])\s*$/);
    if (decHemi1) {
        let lat = parseFloat(decHemi1[1]);
        if (/s/i.test(decHemi1[2])) lat = -Math.abs(lat);
        let lon = parseFloat(decHemi1[3]);
        if (/w|o/i.test(decHemi1[4])) lon = -Math.abs(lon);
        if (!isNaN(lat) && !isNaN(lon) && Math.abs(lat) <= 90 && Math.abs(lon) <= 180) {
            return { lat, lon };
        }
    }

    // 2b. Decimal con hemisferios invertido (Lon, Lat)
    const decHemi2 = s.match(/^\s*([+-]?\d+(?:\.\d+)?)\s*°?\s*([EWewOo])\s*[,;\s]\s*([+-]?\d+(?:\.\d+)?)\s*°?\s*([NSns])\s*$/);
    if (decHemi2) {
        let lon = parseFloat(decHemi2[1]);
        if (/w|o/i.test(decHemi2[2])) lon = -Math.abs(lon);
        let lat = parseFloat(decHemi2[3]);
        if (/s/i.test(decHemi2[4])) lat = -Math.abs(lat);
        if (!isNaN(lat) && !isNaN(lon) && Math.abs(lat) <= 90 && Math.abs(lon) <= 180) {
            return { lat, lon };
        }
    }

    // 3. DMS estándar: 41° 29' 43" N, 2° 22' 45" E
    const dms1 = s.match(/^\s*(\d{1,2})[°\s]+(\d{1,2})['\s]+(?:(\d+(?:\.\d+)?)["]?\s*)?([NSns])\s*[,;\s]\s*(\d{1,3})[°\s]+(\d{1,2})['\s]+(?:(\d+(?:\.\d+)?)["]?\s*)?([EWewOo])\s*$/);
    if (dms1) {
        let lat = parseFloat(dms1[1]) + parseFloat(dms1[2]) / 60 + (dms1[3] ? parseFloat(dms1[3]) / 3600 : 0);
        if (/s/i.test(dms1[4])) lat = -lat;
        let lon = parseFloat(dms1[5]) + parseFloat(dms1[6]) / 60 + (dms1[7] ? parseFloat(dms1[7]) / 3600 : 0);
        if (/w|o/i.test(dms1[8])) lon = -lon;
        if (!isNaN(lat) && !isNaN(lon) && Math.abs(lat) <= 90 && Math.abs(lon) <= 180) {
            return { lat, lon };
        }
    }

    // 3b. DMS invertido
    const dms2 = s.match(/^\s*(\d{1,3})[°\s]+(\d{1,2})['\s]+(?:(\d+(?:\.\d+)?)["]?\s*)?([EWewOo])\s*[,;\s]\s*(\d{1,2})[°\s]+(\d{1,2})['\s]+(?:(\d+(?:\.\d+)?)["]?\s*)?([NSns])\s*$/);
    if (dms2) {
        let lon = parseFloat(dms2[1]) + parseFloat(dms2[2]) / 60 + (dms2[3] ? parseFloat(dms2[3]) / 3600 : 0);
        if (/w|o/i.test(dms2[4])) lon = -lon;
        let lat = parseFloat(dms2[5]) + parseFloat(dms2[6]) / 60 + (dms2[7] ? parseFloat(dms2[7]) / 3600 : 0);
        if (/s/i.test(dms2[8])) lat = -lat;
        if (!isNaN(lat) && !isNaN(lon) && Math.abs(lat) <= 90 && Math.abs(lon) <= 180) {
            return { lat, lon };
        }
    }

    return null;
}

/**
 * Elimina resultados remotos duplicados respecto a los presets locales del catálogo
 */
function dedupeLocationFeatures(features, matchedPresets = []) {
    const norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s*\([^)]*\)\s*/g, '').trim();
    return (features || []).filter(f => {
        const fName = norm(f.properties && f.properties.name);
        const fLat = f.geometry.coordinates[1];
        const fLon = f.geometry.coordinates[0];
        return !(matchedPresets || []).some(p => {
            const pName = norm(p.name);
            return (pName === fName || pName.startsWith(fName) || fName.startsWith(pName)) &&
                   Math.hypot(fLat - p.lat, fLon - p.lon) < 0.25;
        });
    });
}

const _coordTzCache = new Map();

/**
 * Resuelve de forma síncrona el huso horario IANA para una coordenada:
 * usa el `tz` explícito si existe; si no, el preset más cercano (< 45 km);
 * y en último término el huso solar aproximado por longitud.
 */
function resolveObserverTimeZone(lat, lon, explicitTz = null) {
    if (explicitTz && typeof explicitTz === 'string' && explicitTz.trim()) {
        return explicitTz.trim();
    }
    if (lat != null && lon != null && isFinite(lat) && isFinite(lon)) {
        const cosLat = Math.cos(lat * Math.PI / 180);
        let bestDist = Infinity;
        let bestTz = null;
        for (let i = 0; i < OBSERVER_LOCATIONS_CATALOG.length; i++) {
            const p = OBSERVER_LOCATIONS_CATALOG[i];
            if (!p || !p.tz) continue;
            const dKm = Math.hypot((p.lat - lat) * 111.0, (p.lon - lon) * 111.0 * cosLat);
            if (dKm < 45 && dKm < bestDist) {
                bestDist = dKm;
                bestTz = p.tz;
            }
        }
        if (bestTz) return bestTz;
        const offsetHours = Math.round(lon / 15);
        if (offsetHours === 0) return 'UTC';
        const sign = offsetHours > 0 ? '-' : '+';
        return `Etc/GMT${sign}${Math.abs(offsetHours)}`;
    }
    return 'UTC';
}

/**
 * Consulta asíncrona del huso horario IANA real para coordenadas libres (Open-Meteo).
 */
async function fetchTimeZoneForCoords(lat, lon) {
    if (lat == null || lon == null || !isFinite(lat) || !isFinite(lon)) return null;
    const gridKey = `${(Math.round(lat * 4) / 4).toFixed(2)},${(Math.round(lon * 4) / 4).toFixed(2)}`;
    if (_coordTzCache.has(gridKey)) {
        return _coordTzCache.get(gridKey);
    }
    if (typeof navigator !== 'undefined' && !navigator.onLine) return null;
    try {
        const url = `https://api.open-meteo.com/v1/forecast?latitude=${Number(lat).toFixed(4)}&longitude=${Number(lon).toFixed(4)}&timezone=auto&forecast_days=1`;
        const data = await _fetchJsonWithTimeout(url, 3000);
        if (data && typeof data.timezone === 'string' && data.timezone && data.timezone !== 'GMT') {
            _coordTzCache.set(gridKey, data.timezone);
            return data.timezone;
        }
    } catch (_) {}
    return null;
}

/**
 * Renderiza los resultados de búsqueda combinando presets locales y geocoder (construcción DOM segura)
 */
function renderLocationSearchResults(dropdown, options = {}) {
    if (!dropdown) return;
    const {
        features = [],
        originalQuery = '',
        matchedPresets = [],
        isLoading = false,
        itemClassName = 'space-3d-search-result-item',
        itemBaseStyle = '',
        titleColor = '#f8fafc',
        subtitleColor = '#94a3b8',
        presetSubtitleColor = '#38bdf8',
        presetBg = 'rgba(56, 189, 248, 0.08)',
        onSelect = null
    } = options;

    dropdown.textContent = '';

    if ((!features || features.length === 0) && matchedPresets.length === 0) {
        if (isLoading) {
            const wrap = document.createElement('div');
            wrap.style.cssText = `padding: 8px 12px; color: ${subtitleColor}; font-size: 0.74rem; display: flex; align-items: center; gap: 7px;`;
            const icon = document.createElement('i');
            icon.className = 'fa-solid fa-spinner fa-spin';
            icon.style.color = presetSubtitleColor;
            const span = document.createElement('span');
            span.textContent = 'Buscando localidades...';
            wrap.append(icon, span);
            dropdown.appendChild(wrap);
            dropdown.style.display = 'block';
            return;
        }
        const emptyWrap = document.createElement('div');
        emptyWrap.style.cssText = `padding: 8px 12px; color: ${subtitleColor}; font-size: 0.74rem;`;
        emptyWrap.textContent = `No se encontraron localidades para "${originalQuery || ''}"`;
        if (typeof navigator !== 'undefined' && !navigator.onLine) {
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

    const buildItem = (lat, lon, titleText, subtitleText, elevVal, tzVal, isPreset) => {
        const item = document.createElement('div');
        item.className = itemClassName;
        if (itemBaseStyle) {
            item.style.cssText = isPreset
                ? `${itemBaseStyle} background: ${presetBg};`
                : itemBaseStyle;
        } else if (isPreset) {
            item.style.background = presetBg;
        }

        const icon = document.createElement('i');
        icon.className = isPreset ? 'fa-solid fa-star' : 'fa-solid fa-location-dot';
        icon.style.cssText = isPreset
            ? `color: #facc15; font-size: 0.80rem; flex-shrink: 0;`
            : `color: ${presetSubtitleColor}; font-size: 0.80rem; flex-shrink: 0;`;

        const textWrap = document.createElement('div');
        textWrap.style.cssText = 'overflow: hidden; text-overflow: ellipsis; white-space: nowrap;';

        const titleEl = document.createElement('div');
        titleEl.style.cssText = `font-weight: 600; color: ${titleColor};`;
        titleEl.textContent = titleText;

        const subEl = document.createElement('div');
        subEl.style.cssText = isPreset ? `font-size: 0.68rem; color: ${presetSubtitleColor};` : `font-size: 0.68rem; color: ${subtitleColor};`;
        subEl.textContent = subtitleText;

        textWrap.append(titleEl, subEl);
        item.append(icon, textWrap);
        item.addEventListener('click', () => {
            if (typeof onSelect === 'function') onSelect(lat, lon, titleText, elevVal, tzVal);
        });
        return item;
    };

    matchedPresets.forEach(preset => {
        const elevVal = (preset.elev != null && isFinite(preset.elev)) ? Math.round(preset.elev) : null;
        const elevTag = (elevVal != null) ? ` · ${elevVal} m` : '';
        const subtitle = `Ubicación destacada · ${preset.lat.toFixed(2)}°, ${preset.lon.toFixed(2)}°${elevTag}`;
        dropdown.appendChild(buildItem(preset.lat, preset.lon, preset.name || '', subtitle, elevVal, preset.tz || null, true));
    });

    (features || []).forEach(f => {
        const props = f.properties || {};
        const name = props.name || props.street || originalQuery || '';
        const contextParts = [props.city, props.state, props.country].filter(Boolean);
        const context = contextParts.join(', ') || props.country || '';
        const lon = f.geometry.coordinates[0];
        const lat = f.geometry.coordinates[1];
        const elevVal = (props.elev != null && isFinite(props.elev)) ? Math.round(props.elev) : null;
        dropdown.appendChild(buildItem(lat, lon, name, context, elevVal, props.tz || null, false));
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

if (typeof window !== 'undefined') {
    window.OBSERVER_LOCATIONS_CATALOG = OBSERVER_LOCATIONS_CATALOG;
    window.OBSERVER_PRESETS = OBSERVER_LOCATIONS_CATALOG;
    window.matchObserverPresets = matchObserverPresets;
    window.searchLocationsFast = searchLocationsFast;
    window.parseCoordinatesInput = parseCoordinatesInput;
    window.dedupeLocationFeatures = dedupeLocationFeatures;
    window.renderLocationSearchResults = renderLocationSearchResults;
    window.resolveObserverTimeZone = resolveObserverTimeZone;
    window.fetchTimeZoneForCoords = fetchTimeZoneForCoords;
}
if (typeof module !== 'undefined' && module.exports) {
    module.exports = OBSERVER_LOCATIONS_CATALOG;
    module.exports.matchObserverPresets = matchObserverPresets;
    module.exports.searchLocationsFast = searchLocationsFast;
    module.exports.parseCoordinatesInput = parseCoordinatesInput;
    module.exports.dedupeLocationFeatures = dedupeLocationFeatures;
    module.exports.renderLocationSearchResults = renderLocationSearchResults;
    module.exports.resolveObserverTimeZone = resolveObserverTimeZone;
    module.exports.fetchTimeZoneForCoords = fetchTimeZoneForCoords;
}
