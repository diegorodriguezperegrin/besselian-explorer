/**
 * Previsión meteorológica compartida (Open-Meteo) — Cosmos Mataró
 *
 * Módulo clásico (sin ES modules) compatible con file:///, servidor local y GitHub Pages.
 * Unifica caché (memoria + localStorage con TTL), deduplicación de peticiones en vuelo
 * y extracción de capas de nubosidad / vientos en altura (850 / 500 / 250 hPa).
 * Compartido entre planisphere.html, sky-calendar.html y lunar-terminator-explorer.html.
 */
(function (global) {
    'use strict';

    const STORAGE_KEY = 'cosmos_weather_cache_v1';
    const DEFAULT_TTL_MS = 10 * 60 * 1000;
    const REQUEST_TIMEOUT_MS = 8000;
    const _memCache = new Map(); // locKey -> { key, days, hourMs, ts, data }
    const _inFlight = new Map(); // reqKey -> Promise

    function getLocKey(lat, lon) {
        return `${Number(lat).toFixed(3)},${Number(lon).toFixed(3)}`;
    }

    function getCurrentHourMs(nowMs = Date.now()) {
        return Math.floor(nowMs / 3600000) * 3600000;
    }

    function _loadFromStorage(locKey) {
        try {
            if (typeof global.localStorage === 'undefined' || !global.localStorage) return null;
            const raw = global.localStorage.getItem(STORAGE_KEY);
            if (!raw) return null;
            const parsed = JSON.parse(raw);
            if (parsed && parsed.key === locKey && parsed.data) {
                return parsed;
            }
        } catch (_) {}
        return null;
    }

    function _saveToStorage(entry) {
        try {
            if (typeof global.localStorage === 'undefined' || !global.localStorage) return;
            global.localStorage.setItem(STORAGE_KEY, JSON.stringify(entry));
        } catch (_) {}
    }

    function _isEntryValid(entry, forecastDays, maxAgeMs, nowMs) {
        if (!entry || !entry.data || !entry.data.current) return false;
        if (entry.days < forecastDays) return false;
        if (entry.hourMs !== getCurrentHourMs(nowMs)) return false;
        if ((nowMs - entry.ts) >= maxAgeMs) return false;
        return true;
    }

    function getCachedForecast(lat, lon, options = {}) {
        const forecastDays = options.forecastDays || 2;
        const maxAgeMs = options.maxAgeMs != null ? options.maxAgeMs : DEFAULT_TTL_MS;
        const nowMs = Date.now();
        const locKey = getLocKey(lat, lon);

        let entry = _memCache.get(locKey) || null;
        if (_isEntryValid(entry, forecastDays, maxAgeMs, nowMs)) {
            return entry.data;
        }
        const stored = _loadFromStorage(locKey);
        if (_isEntryValid(stored, forecastDays, maxAgeMs, nowMs)) {
            _memCache.set(locKey, stored);
            return stored.data;
        }
        return null;
    }

    function _fetchJsonWithTimeout(url, timeoutMs) {
        if (typeof AbortController === 'undefined') {
            return fetch(url).then(r => r.ok ? r.json() : null);
        }
        const ctrl = new AbortController();
        const timer = setTimeout(() => ctrl.abort(), timeoutMs);
        return fetch(url, { signal: ctrl.signal })
            .then(r => r.ok ? r.json() : null)
            .finally(() => clearTimeout(timer));
    }

    function buildForecastUrl(lat, lon, forecastDays = 2) {
        const days = Math.max(1, Math.min(16, Math.round(forecastDays)));
        return `https://api.open-meteo.com/v1/forecast?latitude=${Number(lat).toFixed(4)}&longitude=${Number(lon).toFixed(4)}&current=temperature_2m,relative_humidity_2m,dew_point_2m,cloud_cover,wind_speed_10m,wind_direction_10m,visibility&hourly=cloud_cover,cloud_cover_low,cloud_cover_mid,cloud_cover_high,wind_speed_10m,wind_direction_10m,wind_speed_850hPa,wind_direction_850hPa,wind_speed_500hPa,wind_direction_500hPa,wind_speed_250hPa,wind_direction_250hPa&forecast_days=${days}&timezone=UTC`;
    }

    function fetchForecast(lat, lon, options = {}) {
        if (lat == null || lon == null || !isFinite(Number(lat)) || !isFinite(Number(lon))) {
            return Promise.resolve(null);
        }
        const forecastDays = Math.max(1, Math.min(16, Math.round(options.forecastDays || 2)));
        const force = !!options.force;
        const maxAgeMs = options.maxAgeMs != null ? options.maxAgeMs : DEFAULT_TTL_MS;
        const nowMs = Date.now();
        const hourMs = getCurrentHourMs(nowMs);
        const locKey = getLocKey(lat, lon);

        if (!force) {
            const cached = getCachedForecast(lat, lon, { forecastDays, maxAgeMs });
            if (cached) return Promise.resolve(cached);
        }

        // Reutilizar petición en vuelo si cubre al menos los días pedidos
        for (const [k, pending] of _inFlight.entries()) {
            if (pending.locKey === locKey && pending.days >= forecastDays && !force) {
                return pending.promise;
            }
        }

        const reqKey = `${locKey}|${forecastDays}`;
        const url = buildForecastUrl(lat, lon, forecastDays);
        const promise = _fetchJsonWithTimeout(url, REQUEST_TIMEOUT_MS)
            .then(data => {
                if (!data || !data.current) return null;
                const entry = {
                    key: locKey,
                    days: forecastDays,
                    hourMs,
                    ts: Date.now(),
                    data
                };
                _memCache.set(locKey, entry);
                _saveToStorage(entry);
                return data;
            })
            .catch(() => null)
            .finally(() => {
                const cur = _inFlight.get(reqKey);
                if (cur && cur.promise === promise) _inFlight.delete(reqKey);
            });

        _inFlight.set(reqKey, { locKey, days: forecastDays, promise });
        return promise;
    }

    function extractWindByLevel(hourly, i, fallbackSpd = 8, fallbackDir = 250) {
        const pick = (spdKey, dirKey, mul) => ({
            speedKmh: typeof hourly?.[spdKey]?.[i] === 'number' ? hourly[spdKey][i] : fallbackSpd * mul,
            dirDeg: typeof hourly?.[dirKey]?.[i] === 'number' ? hourly[dirKey][i] : fallbackDir
        });
        return {
            low:  pick('wind_speed_850hPa', 'wind_direction_850hPa', 1.0),
            mid:  pick('wind_speed_500hPa', 'wind_direction_500hPa', 1.45),
            high: pick('wind_speed_250hPa', 'wind_direction_250hPa', 2.0)
        };
    }

    function extractCurrentSnapshot(data, nowMs = Date.now()) {
        if (!data || !data.current) return null;
        const c = data.current;
        const nowHourMs = getCurrentHourMs(nowMs);
        const windSpeedKmh = typeof c.wind_speed_10m === 'number' ? c.wind_speed_10m : 8;
        const windDirDeg = typeof c.wind_direction_10m === 'number' ? c.wind_direction_10m : 250;
        let low = 0, mid = 0, high = 0;
        let windByLevel = extractWindByLevel(null, -1, windSpeedKmh, windDirDeg);

        if (data.hourly && Array.isArray(data.hourly.time)) {
            for (let i = 0; i < data.hourly.time.length; i++) {
                const ms = Date.parse(data.hourly.time[i] + 'Z');
                if (ms === nowHourMs) {
                    low = Math.round(data.hourly.cloud_cover_low?.[i] || 0);
                    mid = Math.round(data.hourly.cloud_cover_mid?.[i] || 0);
                    high = Math.round(data.hourly.cloud_cover_high?.[i] || 0);
                    windByLevel = extractWindByLevel(data.hourly, i, windSpeedKmh, windDirDeg);
                    break;
                }
            }
        }
        const temp = typeof c.temperature_2m === 'number' ? c.temperature_2m : null;
        const dewPoint = typeof c.dew_point_2m === 'number' ? c.dew_point_2m : null;
        return {
            temp,
            dewPoint,
            dewDiff: (temp != null && dewPoint != null) ? (temp - dewPoint) : null,
            humidity: typeof c.relative_humidity_2m === 'number' ? Math.round(c.relative_humidity_2m) : null,
            windSpeedKmh,
            windDirDeg,
            visibilityKm: typeof c.visibility === 'number' ? (c.visibility / 1000) : null,
            total: typeof c.cloud_cover === 'number' ? Math.round(c.cloud_cover) : 0,
            low,
            mid,
            high,
            windByLevel
        };
    }

    function buildHourlyCloudMap(data) {
        const hours = new Map();
        if (!data || !data.hourly || !Array.isArray(data.hourly.time) || !Array.isArray(data.hourly.cloud_cover)) {
            return hours;
        }
        const hLow = data.hourly.cloud_cover_low || [];
        const hMid = data.hourly.cloud_cover_mid || [];
        const hHigh = data.hourly.cloud_cover_high || [];
        for (let i = 0; i < data.hourly.time.length; i++) {
            const ms = Date.parse(data.hourly.time[i] + 'Z');
            const total = data.hourly.cloud_cover[i];
            if (Number.isFinite(ms) && typeof total === 'number') {
                hours.set(ms, {
                    total,
                    low: typeof hLow[i] === 'number' ? hLow[i] : 0,
                    mid: typeof hMid[i] === 'number' ? hMid[i] : 0,
                    high: typeof hHigh[i] === 'number' ? hHigh[i] : 0
                });
            }
        }
        return hours;
    }

    const api = {
        STORAGE_KEY,
        DEFAULT_TTL_MS,
        getLocKey,
        getCurrentHourMs,
        buildForecastUrl,
        getCachedForecast,
        fetchForecast,
        extractWindByLevel,
        extractCurrentSnapshot,
        buildHourlyCloudMap
    };

    if (global) {
        global.CosmosWeather = api;
    }
    if (typeof module !== 'undefined' && module.exports) {
        module.exports = api;
    }
})(typeof window !== 'undefined' ? window : globalThis);
