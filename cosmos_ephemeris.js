/**
 * Efemérides y utilidades compartidas de ubicación (Cosmos Mataró)
 *
 * Módulo clásico (sin ES modules) compatible con carga por <script> en file:/// y GitHub Pages.
 * Compartido entre sky-calendar.html y planisphere.html.
 */
(function (global) {
    'use strict';

    const RAD = Math.PI / 180;
    const DEG = 180 / Math.PI;
    const DEFAULT_LOCATION = Object.freeze({
        name: "Cosmos Mataró",
        lat: 41.5416,
        lon: 2.4453,
        tz: "Europe/Madrid",
        isDefault: true
    });

    function normalizeDeg(d) {
        d = d % 360;
        return d < 0 ? d + 360 : d;
    }

    function dateToJd(d) {
        return (d.getTime() / 86400000) + 2440587.5;
    }

    function jdToDate(jd) {
        return new Date((jd - 2440587.5) * 86400000);
    }

    function msToJd(ms) {
        return (ms / 86400000) + 2440587.5;
    }

    function getSunPos(jd) {
        const T = (jd - 2451545.0) / 36525;
        const L0 = normalizeDeg(280.46646 + 36000.76983 * T);
        const M = normalizeDeg(357.52911 + 35999.05029 * T) * RAD;
        const C = (1.914602 - 0.004817 * T) * Math.sin(M) + (0.019993 - 0.000101 * T) * Math.sin(2 * M) + 0.000289 * Math.sin(3 * M);
        const sunLon = normalizeDeg(L0 + C) * RAD;
        const eps = (23.439291 - 0.0130042 * T) * RAD;
        const ra = Math.atan2(Math.cos(eps) * Math.sin(sunLon), Math.cos(sunLon));
        const dec = Math.asin(Math.sin(eps) * Math.sin(sunLon));
        return { ra: normalizeDeg(ra * DEG), dec: dec * DEG, lon: sunLon, mag: -26.7 };
    }

    function getMoonPos(jd, sunLonRad = null) {
        const T = (jd - 2451545.0) / 36525;
        const Lprime = normalizeDeg(218.3164477 + 481267.88123421 * T);
        const D = normalizeDeg(297.8501921 + 445267.1114034 * T) * RAD;
        const M = normalizeDeg(357.5291092 + 35999.0502909 * T) * RAD;
        const Mprime = normalizeDeg(134.9633964 + 477198.8675055 * T) * RAD;
        const F = normalizeDeg(93.2720950 + 483202.0175233 * T) * RAD;
        const dLon = 6.288774 * Math.sin(Mprime) + 1.274027 * Math.sin(2 * D - Mprime) + 0.658309 * Math.sin(2 * D) + 0.213618 * Math.sin(2 * Mprime) - 0.185116 * Math.sin(M) - 0.114332 * Math.sin(2 * F) + 0.058793 * Math.sin(2 * D - 2 * Mprime) + 0.057066 * Math.sin(2 * D - M - Mprime) + 0.053322 * Math.sin(2 * D + Mprime) + 0.045758 * Math.sin(2 * D - M);
        const dLat = 5.128122 * Math.sin(F) + 0.280602 * Math.sin(Mprime + F) + 0.277693 * Math.sin(F - Mprime) + 0.173238 * Math.sin(2 * D - F);
        const moonLon = normalizeDeg(Lprime + dLon) * RAD;
        const moonLat = dLat * RAD;
        const eps = (23.439291 - 0.0130042 * T) * RAD;
        const sinDec = Math.sin(moonLat) * Math.cos(eps) + Math.cos(moonLat) * Math.sin(eps) * Math.sin(moonLon);
        const dec = Math.asin(sinDec);
        const y = Math.cos(moonLat) * Math.cos(eps) * Math.sin(moonLon) - Math.sin(moonLat) * Math.sin(eps);
        const x = Math.cos(moonLat) * Math.cos(moonLon);
        const ra = Math.atan2(y, x);
        const parallax = 0.950724 + 0.051818 * Math.cos(Mprime) + 0.009531 * Math.cos(2 * D - Mprime) + 0.007843 * Math.cos(2 * D) + 0.002824 * Math.cos(2 * Mprime);
        const illum = sunLonRad !== null
            ? (1 - Math.cos(moonLon - sunLonRad) * Math.cos(moonLat)) / 2
            : (1 - Math.cos(D)) / 2;
        const isWaxing = sunLonRad !== null
            ? Math.sin(moonLon - sunLonRad) > 0
            : Math.sin(D) > 0;
        return { ra: normalizeDeg(ra * DEG), dec: dec * DEG, illum: illum * 100, isWaxing, parallax };
    }

    function getAltAz(ra, dec, jd, lat, lon) {
        const GMST = normalizeDeg(280.46061837 + 360.98564736629 * (jd - 2451545.0));
        const LST = normalizeDeg(GMST + lon);
        const H = (LST - ra) * RAD;
        const phi = lat * RAD;
        const delta = dec * RAD;
        const sinAlt = Math.sin(phi) * Math.sin(delta) + Math.cos(phi) * Math.cos(delta) * Math.cos(H);
        const alt = Math.asin(Math.max(-1, Math.min(1, sinAlt))) * DEG;
        const azRad = Math.atan2(-Math.sin(H), Math.tan(delta) * Math.cos(phi) - Math.sin(phi) * Math.cos(H));
        return { alt, az: normalizeDeg(azRad * DEG) };
    }

    function _resolveLang(explicitLang = null) {
        if (explicitLang && typeof explicitLang === 'string') return explicitLang.toLowerCase();
        if (typeof global.currentLang === 'string' && global.currentLang) return global.currentLang.toLowerCase();
        if (global.document && global.document.documentElement && global.document.documentElement.lang) {
            return global.document.documentElement.lang.toLowerCase();
        }
        return 'es';
    }

    function _getWestLetter(lang = null) {
        return _resolveLang(lang).startsWith('en') ? 'W' : 'O';
    }

    function formatCoordDecimal(val, isLat, precision = 2, lang = null) {
        if (val == null || !isFinite(val)) return '--';
        const dir = isLat ? (val >= 0 ? 'N' : 'S') : (val >= 0 ? 'E' : _getWestLetter(lang));
        return `${Math.abs(Number(val)).toFixed(precision)}° ${dir}`;
    }

    function formatCoordDms(val, isLat, lang = null) {
        if (val == null || !isFinite(val)) return '--';
        const dir = isLat ? (val >= 0 ? 'N' : 'S') : (val >= 0 ? 'E' : _getWestLetter(lang));
        const totalSec = Math.round(Math.abs(Number(val)) * 3600);
        const deg = Math.floor(totalSec / 3600);
        const min = Math.floor((totalSec % 3600) / 60);
        const sec = totalSec % 60;
        return `${deg}° ${String(min).padStart(2, '0')}' ${String(sec).padStart(2, '0')}" ${dir}`;
    }

    /**
     * Formateador unificado de coordenadas del observador:
     * - style: 'decimal' (Opción A: planisferio, skycal, lunarterminator)
     * - style: 'dms'     (Opción B: Solar Eclipse Explorer y Lunar Eclipse Explorer)
     */
    function formatObserverCoords(lat, lon, options = {}) {
        const {
            style = 'decimal',
            precision = 2,
            separator = ' · ',
            elev = null,
            includeElev = true,
            lang = null
        } = options || {};
        const latStr = style === 'dms'
            ? formatCoordDms(lat, true, lang)
            : formatCoordDecimal(lat, true, precision, lang);
        const lonStr = style === 'dms'
            ? formatCoordDms(lon, false, lang)
            : formatCoordDecimal(lon, false, precision, lang);
        let out = `${latStr}${separator}${lonStr}`;
        if (includeElev && elev != null && isFinite(Number(elev))) {
            out += `${separator}${Math.round(Number(elev))} m`;
        }
        return out;
    }

    // Alias heredado (devuelve formato decimal compacto 'decimal' con separador ' · ')
    function formatLatLonDMS(lat, lon) {
        return formatObserverCoords(lat, lon, { style: 'decimal', precision: 2, separator: ' · ' });
    }

    function getTimezoneDisplayLabel(tz, date = new Date(), loc = null) {
        const effectiveLoc = loc || (typeof global.getLocale === 'function' ? global.getLocale() : 'es-ES');
        const offsetRaw = new Intl.DateTimeFormat(effectiveLoc, { timeZone: tz, timeZoneName: 'shortOffset' })
            .formatToParts(date).find(p => p.type === 'timeZoneName')?.value || 'GMT';
        const offsetStr = offsetRaw.replace(/\bGMT([+-]\d+(?::\d+)?)?/gi, (m, off) => off ? `UTC${off}` : 'UTC');
        const tryLocales = [effectiveLoc, 'en-US', 'es-ES'];
        let abbr = '';
        for (let i = 0; i < tryLocales.length; i++) {
            const val = new Intl.DateTimeFormat(tryLocales[i], { timeZone: tz, timeZoneName: 'short' })
                .formatToParts(date).find(p => p.type === 'timeZoneName')?.value || '';
            if (val && !/^(GMT|UTC)([+-]|$)/i.test(val)) {
                abbr = val;
                break;
            }
        }
        return abbr ? `${abbr} (${offsetStr})` : offsetStr;
    }

    function getShortCityName(locOrName) {
        const source = typeof locOrName === 'string'
            ? locOrName
            : (locOrName && typeof locOrName.name === 'string' ? locOrName.name : 'Cosmos Mataró');
        const raw = (source || 'Cosmos Mataró').replace(/\s*\([^)]*\)\s*$/, '').trim();
        return raw || 'Cosmos Mataró';
    }

    function normalizeObserverLocation(loc) {
        let fallbackTz = 'Europe/Madrid';
        try {
            fallbackTz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'Europe/Madrid';
        } catch (e) {}
        const normalized = {
            name: (loc && loc.name) || 'Ubicación',
            lat: Number(loc && loc.lat),
            lon: Number(loc && loc.lon),
            tz: (loc && loc.tz) || fallbackTz,
            isDefault: !!(loc && loc.isDefault)
        };
        if (loc && loc.elev != null && Number.isFinite(Number(loc.elev))) {
            normalized.elev = Math.round(Number(loc.elev));
        }
        return normalized;
    }

    function loadSavedObserverLocation(storageKey = 'skycal_location', fallbackLoc = null) {
        try {
            if (typeof global.localStorage !== 'undefined' && global.localStorage) {
                const raw = global.localStorage.getItem(storageKey);
                if (raw) {
                    const parsed = JSON.parse(raw);
                    if (parsed && Number.isFinite(Number(parsed.lat)) && Number.isFinite(Number(parsed.lon))) {
                        return normalizeObserverLocation(parsed);
                    }
                }
            }
        } catch (e) {}
        return fallbackLoc ? { ...fallbackLoc } : null;
    }

    function saveObserverLocation(loc, storageKey = 'skycal_location') {
        try {
            if (typeof global.localStorage !== 'undefined' && global.localStorage) {
                global.localStorage.setItem(storageKey, JSON.stringify(loc));
            }
        } catch (e) {}
    }

    const SIM_DATE_STORAGE_KEY = 'cosmos_sim_date';

    function loadSharedSimDate(search = null) {
        try {
            const qs = (typeof search === 'string')
                ? search
                : (global.location && typeof global.location.search === 'string' ? global.location.search : '');
            if (qs) {
                const params = new URLSearchParams(qs);
                const tParam = params.get('t');
                if (tParam) {
                    const d = new Date(tParam);
                    if (!isNaN(d.getTime())) return d;
                }
                const dateParam = params.get('date');
                if (dateParam && /^\d{4}-\d{2}-\d{2}$/.test(dateParam)) {
                    const [yy, mm, dd] = dateParam.split('-').map(Number);
                    const d = new Date(Date.UTC(yy, mm - 1, dd, 21, 0, 0));
                    if (!isNaN(d.getTime())) return d;
                }
            }
        } catch (e) {}
        try {
            if (typeof global.localStorage !== 'undefined' && global.localStorage) {
                const raw = global.localStorage.getItem(SIM_DATE_STORAGE_KEY);
                if (raw) {
                    const d = new Date(raw);
                    if (!isNaN(d.getTime())) return d;
                }
            }
        } catch (e) {}
        return null;
    }

    function saveSharedSimDate(dateObj, clear = false) {
        try {
            if (typeof global.localStorage !== 'undefined' && global.localStorage) {
                if (clear || !dateObj || !(dateObj instanceof Date) || isNaN(dateObj.getTime())) {
                    global.localStorage.removeItem(SIM_DATE_STORAGE_KEY);
                } else {
                    global.localStorage.setItem(SIM_DATE_STORAGE_KEY, dateObj.toISOString());
                }
            }
        } catch (e) {}
    }

    const api = {
        RAD,
        DEG,
        DEFAULT_LOCATION,
        SIM_DATE_STORAGE_KEY,
        normalizeDeg,
        dateToJd,
        jdToDate,
        msToJd,
        getSunPos,
        getMoonPos,
        getAltAz,
        formatCoordDecimal,
        formatCoordDms,
        formatObserverCoords,
        formatLatLonDMS,
        getTimezoneDisplayLabel,
        getShortCityName,
        normalizeObserverLocation,
        loadSavedObserverLocation,
        saveObserverLocation,
        loadSharedSimDate,
        saveSharedSimDate
    };

    if (global) {
        global.CosmosEphemeris = api;
        global.normalizeDeg = normalizeDeg;
        global.dateToJd = dateToJd;
        global.jdToDate = jdToDate;
        global.msToJd = msToJd;
        global.getSunPos = getSunPos;
        global.getMoonPos = getMoonPos;
        global.getAltAz = getAltAz;
        global.formatCoordDecimal = formatCoordDecimal;
        global.formatCoordDms = formatCoordDms;
        global.formatObserverCoords = formatObserverCoords;
        global.formatLatLonDMS = formatLatLonDMS;
        global.getTimezoneDisplayLabel = getTimezoneDisplayLabel;
    }

    if (typeof module !== 'undefined' && module.exports) {
        module.exports = api;
    }
})(typeof window !== 'undefined' ? window : globalThis);
