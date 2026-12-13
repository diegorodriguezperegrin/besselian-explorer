/* =========================================================================
   COSMOS MATARÓ - EFEMÉRIDES FÍSICAS LUNARES (lunar_ephemeris.js)
   Implementación basada en Jean Meeus, Astronomical Algorithms (Cap. 25, 47, 53):
   posición solar/lunar, libración óptica + física principal, punto subsolar,
   colongitud selenográfica, fase e iluminación local de accidentes lunares.
   ========================================================================= */

(function (global) {
    'use strict';

    const DEG2RAD = Math.PI / 180;
    const RAD2DEG = 180 / Math.PI;
    const DELTA_T_SEC = 69.2;
    const LUNAR_INCLINATION_RAD = 1.54242 * DEG2RAD; // I (Meeus Cap. 53)
    const AU_KM = 149597870.7;

    function normDeg(deg) {
        const v = deg % 360;
        return v < 0 ? v + 360 : v;
    }

    function wrap180(deg) {
        let v = normDeg(deg);
        if (v > 180) v -= 360;
        return v;
    }

    function dateToJDE(date) {
        const ms = (date instanceof Date) ? date.getTime() : Number(date);
        const jdUtc = ms / 86400000.0 + 2440587.5;
        return jdUtc + DELTA_T_SEC / 86400.0;
    }

    // Tabla abreviada de términos periódicos lunares (Meeus Cap. 47: D, M, M', F, Σl, Σr)
    const MOON_LON_DIST_TERMS = [
        [0, 0, 1, 0, 6288774, -20905355],
        [2, 0, -1, 0, 1274027, -3699111],
        [2, 0, 0, 0, 658314, -2955968],
        [0, 0, 2, 0, 213618, -569925],
        [0, 1, 0, 0, -185116, 48888],
        [0, 0, 0, 2, -114332, -3149],
        [2, 0, -2, 0, 58793, 246158],
        [2, -1, -1, 0, 57066, -152138],
        [2, 0, 1, 0, 53322, -170733],
        [2, -1, 0, 0, 45758, -204586],
        [0, 1, -1, 0, -40923, -129620],
        [1, 0, 0, 0, -34720, 108743],
        [0, 1, 1, 0, -30383, 104755],
        [2, 0, 0, -2, 15327, 10321],
        [0, 0, 1, 2, -12528, 0],
        [0, 0, 1, -2, 10980, 79661],
        [4, 0, -1, 0, 10675, -34782],
        [0, 0, 3, 0, 10034, -23210],
        [4, 0, -2, 0, 8548, -21636],
        [2, 1, -1, 0, -7888, 24208],
        [2, 1, 0, 0, -6766, 30824],
        [1, 0, -1, 0, -5163, -8379],
        [1, 1, 0, 0, 4987, -16675],
        [2, -1, 1, 0, 4036, -12831],
        [2, 0, 2, 0, 3994, -10445],
        [4, 0, 0, 0, 3861, -11650],
        [2, 0, -3, 0, 3665, 14403],
        [0, 1, -2, 0, -2689, -7003],
        [2, 0, -1, 2, -2602, 0],
        [2, -1, -2, 0, 2390, 10056]
    ];

    // Tabla de latitud eclíptica lunar (Meeus Cap. 47: D, M, M', F, Σb)
    const MOON_LAT_TERMS = [
        [0, 0, 0, 1, 5128122],
        [0, 0, 1, 1, 280602],
        [0, 0, 1, -1, 277693],
        [2, 0, 0, -1, 173237],
        [2, 0, -1, 1, 55413],
        [2, 0, -1, -1, 46271],
        [2, 0, 0, 1, 32573],
        [0, 0, 2, 1, 17198],
        [2, 0, 1, -1, 9266],
        [0, 0, 2, -1, 8822],
        [2, -1, 0, -1, 8216],
        [2, 0, -2, -1, 4324],
        [2, 0, 1, 1, 4200],
        [2, 1, 0, -1, -3359],
        [2, -1, -1, 1, 2463],
        [2, -1, 0, 1, 2211],
        [2, -1, -1, -1, 2065],
        [0, 1, -1, -1, -1870],
        [4, 0, -1, -1, 1828],
        [0, 1, 0, 1, -1794]
    ];

    /**
     * Calcula libración/subsolar en coordenadas selenográficas (Meeus Cap. 53 Ec. 53.1)
     * @param {number} lambdaDeg - longitud eclíptica respecto al equinoccio medio de la fecha
     * @param {number} betaDeg - latitud eclíptica
     * @param {number} omegaDeg - longitud media del nodo ascendente
     * @param {number} fDeg - argumento medio de latitud de la Luna
     * @returns {{ lonDeg: number, latDeg: number }}
     */
    function eclipticToSelenographic(lambdaDeg, betaDeg, omegaDeg, fDeg) {
        const W = (lambdaDeg - omegaDeg) * DEG2RAD;
        const beta = betaDeg * DEG2RAD;
        const sinW = Math.sin(W);
        const cosW = Math.cos(W);
        const sinB = Math.sin(beta);
        const cosB = Math.cos(beta);
        const sinI = Math.sin(LUNAR_INCLINATION_RAD);
        const cosI = Math.cos(LUNAR_INCLINATION_RAD);

        const A = Math.atan2(sinW * cosB * cosI - sinB * sinI, cosW * cosB) * RAD2DEG;
        const lonDeg = wrap180(A - fDeg);
        const sinLat = Math.max(-1, Math.min(1, -sinW * cosB * sinI - sinB * cosI));
        const latDeg = Math.asin(sinLat) * RAD2DEG;
        return { lonDeg, latDeg };
    }

    function selenographicToVec3(latDeg, lonDeg) {
        const lat = latDeg * DEG2RAD;
        const lon = lonDeg * DEG2RAD;
        const cosLat = Math.cos(lat);
        return {
            x: cosLat * Math.sin(lon),
            y: Math.sin(lat),
            z: cosLat * Math.cos(lon)
        };
    }

    function clamp(val, min, max) {
        return Math.max(min, Math.min(max, val));
    }

    function eclipticToEquatorial(lambdaDeg, betaDeg, epsDeg) {
        const l = lambdaDeg * DEG2RAD;
        const b = betaDeg * DEG2RAD;
        const e = epsDeg * DEG2RAD;
        const sinL = Math.sin(l), cosL = Math.cos(l);
        const sinB = Math.sin(b), cosB = Math.cos(b);
        const sinE = Math.sin(e), cosE = Math.cos(e);
        const raRad = Math.atan2(sinL * cosB * cosE - sinB * sinE, cosL * cosB);
        const decRad = Math.asin(clamp(sinB * cosE + cosB * sinE * sinL, -1, 1));
        return { raDeg: normDeg(raRad * RAD2DEG), decDeg: decRad * RAD2DEG };
    }

    function equatorialToEcliptic(raDeg, decDeg, epsDeg) {
        const a = raDeg * DEG2RAD;
        const d = decDeg * DEG2RAD;
        const e = epsDeg * DEG2RAD;
        const sinA = Math.sin(a), cosA = Math.cos(a);
        const sinD = Math.sin(d), cosD = Math.cos(d);
        const sinE = Math.sin(e), cosE = Math.cos(e);
        const lonRad = Math.atan2(sinA * cosD * cosE + sinD * sinE, cosA * cosD);
        const latRad = Math.asin(clamp(sinD * cosE - cosD * sinE * sinA, -1, 1));
        return { lonDeg: normDeg(lonRad * RAD2DEG), latDeg: latRad * RAD2DEG };
    }

    const COMPASS_16 = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSO', 'SO', 'OSO', 'O', 'ONO', 'NO', 'NNO'];
    function azToCompass(azDeg) {
        const idx = Math.round(normDeg(azDeg) / 22.5) % 16;
        return COMPASS_16[idx];
    }

    const _tzPartsFmtCache = new Map();
    const _tzOffsetFmtCache = new Map();
    const _tzDisplayFmtCache = new Map();

    function getTzOffsetLabel(date, tz) {
        if (!tz || tz === 'UTC') return 'UTC';
        const d = (date instanceof Date) ? date : new Date(date);
        try {
            let fmt = _tzOffsetFmtCache.get(tz);
            if (!fmt) {
                fmt = new Intl.DateTimeFormat('en-US', { timeZone: tz, timeZoneName: 'shortOffset' });
                _tzOffsetFmtCache.set(tz, fmt);
            }
            const part = fmt.formatToParts(d).find(p => p.type === 'timeZoneName');
            if (part && part.value) {
                const v = part.value.replace(/^GMT/, 'UTC');
                if (v === 'UTC+0' || v === 'UTC-0' || v === 'UTC+00:00') return 'UTC';
                return v;
            }
        } catch (_) {}
        return 'UTC';
    }

    function getTimeZoneOffsetMinutes(date, tz) {
        if (!tz || tz === 'UTC') return 0;
        const d = (date instanceof Date) ? date : new Date(date);
        try {
            let fmt = _tzPartsFmtCache.get(tz);
            if (!fmt) {
                fmt = new Intl.DateTimeFormat('en-CA', {
                    timeZone: tz,
                    year: 'numeric',
                    month: '2-digit',
                    day: '2-digit',
                    hour: '2-digit',
                    minute: '2-digit',
                    second: '2-digit',
                    hour12: false
                });
                _tzPartsFmtCache.set(tz, fmt);
            }
            const parts = {};
            fmt.formatToParts(d).forEach(p => { if (p.type !== 'literal') parts[p.type] = p.value; });
            const h = parts.hour === '24' ? 0 : Number(parts.hour);
            const asUtc = Date.UTC(Number(parts.year), Number(parts.month) - 1, Number(parts.day), h, Number(parts.minute), Number(parts.second));
            return Math.round((asUtc - Math.floor(d.getTime() / 1000) * 1000) / 60000);
        } catch (_) {
            return 0;
        }
    }

    function formatDateTimeLocalInTz(date, tz, includeSeconds = false) {
        const d = (date instanceof Date) ? date : new Date(date);
        const offMin = getTimeZoneOffsetMinutes(d, tz);
        const shifted = new Date(d.getTime() + offMin * 60000);
        const pad = (n) => String(n).padStart(2, '0');
        const base = (
            shifted.getUTCFullYear() + '-' +
            pad(shifted.getUTCMonth() + 1) + '-' +
            pad(shifted.getUTCDate()) + 'T' +
            pad(shifted.getUTCHours()) + ':' +
            pad(shifted.getUTCMinutes())
        );
        return includeSeconds ? `${base}:${pad(shifted.getUTCSeconds())}` : base;
    }

    function formatTimeShortInTz(date, tz) {
        if (!date) return '--:--';
        return formatDateTimeLocalInTz(date, tz).slice(11, 16);
    }

    function formatDisplayDateTimeInTz(date, tz) {
        const d = (date instanceof Date) ? date : new Date(date);
        try {
            let fmt = _tzDisplayFmtCache.get(tz || 'UTC');
            if (!fmt) {
                fmt = new Intl.DateTimeFormat('es-ES', {
                    timeZone: tz || 'UTC',
                    day: '2-digit',
                    month: 'short',
                    year: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit',
                    hour12: false
                });
                _tzDisplayFmtCache.set(tz || 'UTC', fmt);
            }
            return fmt.format(d);
        } catch (_) {
            return formatDateTimeLocalInTz(d, tz).replace('T', ' ');
        }
    }

    function parseDateTimeLocalInTz(str, tz) {
        const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?/.exec(str || '');
        if (!m) return new Date();
        const wallUtc = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]), Number(m[4]), Number(m[5]), Number(m[6] || 0));
        if (!tz || tz === 'UTC') return new Date(wallUtc);
        const off1 = getTimeZoneOffsetMinutes(new Date(wallUtc), tz);
        const guess1 = wallUtc - off1 * 60000;
        const off2 = getTimeZoneOffsetMinutes(new Date(guess1), tz);
        return new Date(wallUtc - off2 * 60000);
    }

    function computeLunarState(date) {
        const d = (date instanceof Date) ? date : new Date(date);
        const jdUtc = d.getTime() / 86400000.0 + 2440587.5;
        const tUtc = (jdUtc - 2451545.0) / 36525.0;
        const jde = dateToJDE(d);
        const T = (jde - 2451545.0) / 36525.0;
        const T2 = T * T;
        const T3 = T2 * T;
        const T4 = T3 * T;

        // 1. Sol (Meeus Cap. 25)
        const sunL0 = normDeg(280.46646 + 36000.76983 * T + 0.0003032 * T2);
        const sunM = normDeg(357.52911 + 35999.05029 * T - 0.0001537 * T2);
        const sunMRad = sunM * DEG2RAD;
        const eSun = 0.016708634 - 0.000042037 * T - 0.0000001267 * T2;
        const sunC =
            (1.914602 - 0.004817 * T - 0.000014 * T2) * Math.sin(sunMRad) +
            (0.019993 - 0.000101 * T) * Math.sin(2 * sunMRad) +
            0.000289 * Math.sin(3 * sunMRad);
        const sunLonMeanEq = normDeg(sunL0 + sunC);
        const sunNuRad = (sunM + sunC) * DEG2RAD;
        const sunDistAU = (1.000001018 * (1 - eSun * eSun)) / (1 + eSun * Math.cos(sunNuRad));

        // 2. Luna (Meeus Cap. 47)
        const Lp = normDeg(218.3164477 + 481267.88123421 * T - 0.0015786 * T2 + T3 / 538841 - T4 / 65194000);
        const D = normDeg(297.8501921 + 445267.1114034 * T - 0.0018819 * T2 + T3 / 545868 - T4 / 113065000);
        const M = normDeg(357.5291092 + 35999.0502909 * T - 0.0001536 * T2 + T3 / 24490000);
        const Mp = normDeg(134.9633964 + 477198.8675055 * T + 0.0087414 * T2 + T3 / 69699 - T4 / 14712000);
        const F = normDeg(93.2720950 + 483202.0175233 * T - 0.0036539 * T2 - T3 / 3526000 + T4 / 863310000);
        const Omega = normDeg(125.0445479 - 1934.1362891 * T + 0.0020754 * T2 + T3 / 467441 - T4 / 60616000);

        const E = 1 - 0.002516 * T - 0.0000074 * T2;
        const E2 = E * E;

        const A1 = normDeg(119.75 + 131.849 * T) * DEG2RAD;
        const A2 = normDeg(53.09 + 479264.290 * T) * DEG2RAD;
        const A3 = normDeg(313.45 + 481266.484 * T) * DEG2RAD;

        const DRad = D * DEG2RAD;
        const MRad = M * DEG2RAD;
        const MpRad = Mp * DEG2RAD;
        const FRad = F * DEG2RAD;
        const LpRad = Lp * DEG2RAD;

        let sumL = 0;
        let sumR = 0;
        for (let i = 0; i < MOON_LON_DIST_TERMS.length; i++) {
            const t = MOON_LON_DIST_TERMS[i];
            const arg = t[0] * DRad + t[1] * MRad + t[2] * MpRad + t[3] * FRad;
            let mult = 1;
            const absM = Math.abs(t[1]);
            if (absM === 1) mult = E;
            else if (absM === 2) mult = E2;
            sumL += t[4] * mult * Math.sin(arg);
            if (t[5] !== 0) sumR += t[5] * mult * Math.cos(arg);
        }
        sumL += 3958 * Math.sin(A1) + 1962 * Math.sin(LpRad - FRad) + 318 * Math.sin(A2);

        let sumB = 0;
        for (let i = 0; i < MOON_LAT_TERMS.length; i++) {
            const t = MOON_LAT_TERMS[i];
            const arg = t[0] * DRad + t[1] * MRad + t[2] * MpRad + t[3] * FRad;
            let mult = 1;
            const absM = Math.abs(t[1]);
            if (absM === 1) mult = E;
            else if (absM === 2) mult = E2;
            sumB += t[4] * mult * Math.sin(arg);
        }
        sumB += -2235 * Math.sin(LpRad) + 382 * Math.sin(A3) + 175 * Math.sin(A1 - FRad) + 175 * Math.sin(A1 + FRad);

        // Longitud y latitud eclípticas respecto al equinoccio medio de la fecha
        const moonLonMeanEq = normDeg(Lp + sumL / 1000000);
        const moonLatDeg = sumB / 1000000;
        const moonDistKm = 385000.56 + sumR / 1000;

        // 3. Libración óptica + principales términos de libración física (Meeus Cap. 53)
        const optEarth = eclipticToSelenographic(moonLonMeanEq, moonLatDeg, Omega, F);
        const K1 = normDeg(119.75 + 131.849 * T) * DEG2RAD;
        const K2 = normDeg(72.56 + 20.186 * T) * DEG2RAD;
        const omegaRad = Omega * DEG2RAD;
        const optLatRad = optEarth.latDeg * DEG2RAD;

        const rho = -0.02752 * Math.cos(MpRad) - 0.02245 * Math.sin(FRad) + 0.00684 * Math.cos(MpRad - 2 * FRad) - 0.00293 * Math.cos(2 * FRad) - 0.00085 * Math.cos(2 * FRad - 2 * DRad) - 0.00054 * Math.cos(MpRad - 2 * DRad) - 0.00020 * Math.sin(MpRad + FRad) - 0.00020 * Math.cos(MpRad + 2 * FRad) - 0.00020 * Math.cos(MpRad - FRad) + 0.00014 * Math.cos(MpRad + 2 * FRad - 2 * DRad);
        const sigma = -0.02816 * Math.sin(MpRad) + 0.02244 * Math.cos(FRad) - 0.00682 * Math.sin(MpRad - 2 * FRad) - 0.00279 * Math.sin(2 * FRad) - 0.00083 * Math.sin(2 * FRad - 2 * DRad) + 0.00069 * Math.sin(MpRad - 2 * DRad) + 0.00040 * Math.cos(MpRad + FRad) - 0.00025 * Math.sin(2 * MpRad) - 0.00023 * Math.sin(MpRad + 2 * FRad) + 0.00020 * Math.cos(MpRad - FRad) + 0.00019 * Math.sin(MpRad - FRad) + 0.00013 * Math.sin(MpRad + 2 * FRad - 2 * DRad) - 0.00010 * Math.cos(MpRad - 3 * FRad);
        const tau = 0.02520 * E * Math.sin(MRad) + 0.00473 * Math.sin(2 * MpRad - 2 * FRad) - 0.00467 * Math.sin(MpRad) + 0.00396 * Math.sin(K1) + 0.00276 * Math.sin(2 * MpRad - 2 * DRad) + 0.00196 * Math.sin(omegaRad) - 0.00183 * Math.cos(MpRad - FRad) + 0.00115 * Math.sin(MpRad - 2 * DRad) - 0.00096 * Math.sin(MpRad - DRad) + 0.00046 * Math.sin(2 * FRad - 2 * DRad) - 0.00039 * Math.sin(MpRad - FRad) - 0.00032 * Math.sin(MpRad - MRad - DRad) + 0.00027 * Math.sin(2 * MpRad - MRad - 2 * DRad) + 0.00023 * Math.sin(K2) - 0.00014 * Math.sin(2 * DRad) + 0.00014 * Math.cos(2 * MpRad - 2 * FRad) - 0.00012 * Math.sin(MpRad - 2 * FRad) - 0.00012 * Math.sin(2 * MpRad) + 0.00011 * Math.sin(2 * MpRad - 2 * MRad - 2 * DRad);

        // Meeus Cap. 53: A = l_opt + F
        const ARad = (optEarth.lonDeg + F) * DEG2RAD;
        const dLonPhys = -tau + (rho * Math.cos(ARad) + sigma * Math.sin(ARad)) * Math.tan(optLatRad);
        const dLatPhys = sigma * Math.cos(ARad) - rho * Math.sin(ARad);

        const librationLonDeg = wrap180(optEarth.lonDeg + dLonPhys);
        const librationLatDeg = optEarth.latDeg + dLatPhys;

        // 4. Punto subsolar y colongitud solar (Meeus Cap. 53)
        const sunDistKm = sunDistAU * AU_KM;
        const ratio = moonDistKm / sunDistKm;
        const dLonHelio = ratio * RAD2DEG * Math.cos(moonLatDeg * DEG2RAD) * Math.sin((sunLonMeanEq - moonLonMeanEq) * DEG2RAD);
        const lambdaHelio = normDeg(sunLonMeanEq + 180.0 + dLonHelio);
        const betaHelio = ratio * moonLatDeg;

        const subsolarOpt = eclipticToSelenographic(lambdaHelio, betaHelio, Omega, F);
        const subsolarARad = (subsolarOpt.lonDeg + F) * DEG2RAD;
        const subsolarLatRad = subsolarOpt.latDeg * DEG2RAD;
        const dLonSubPhys = -tau + (rho * Math.cos(subsolarARad) + sigma * Math.sin(subsolarARad)) * Math.tan(subsolarLatRad);
        const dLatSubPhys = sigma * Math.cos(subsolarARad) - rho * Math.sin(subsolarARad);

        const subsolarLonDeg = wrap180(subsolarOpt.lonDeg + dLonSubPhys);
        const subsolarLatDeg = subsolarOpt.latDeg + dLatSubPhys;
        const colongitudeDeg = normDeg(90.0 - subsolarLonDeg);

        // 5. Fase, elongación y edad lunar aproximada
        const cosElong = Math.max(-1, Math.min(1,
            Math.cos(moonLatDeg * DEG2RAD) * Math.cos((moonLonMeanEq - sunLonMeanEq) * DEG2RAD)
        ));
        const elongRad = Math.acos(cosElong);
        const phaseAngleRad = Math.atan2(sunDistKm * Math.sin(elongRad), moonDistKm - sunDistKm * cosElong);
        const phaseAngleDeg = phaseAngleRad * RAD2DEG;
        const illuminatedFraction = 0.5 * (1 + Math.cos(phaseAngleRad));

        // Edad aproximada a partir de la elongación media D (ciclo sinódico ~29.530588 d)
        const synodicAngle = normDeg(moonLonMeanEq - sunLonMeanEq);
        const ageDays = (synodicAngle / 360.0) * 29.530588;

        const sunVec = selenographicToVec3(subsolarLatDeg, subsolarLonDeg);
        const earthVec = selenographicToVec3(librationLatDeg, librationLonDeg);

        // 6. Tiempo sidéreo, nutación, oblicuidad, coordenadas ecuatoriales aparentes y ángulo P del eje lunar
        const eps0Deg = 23.43929111 - 0.013004167 * T - 1.6389e-7 * T2 + 5.036e-7 * T3;
        const sunL0Rad = sunL0 * DEG2RAD;
        const deltaPsiDeg = (-17.20 * Math.sin(omegaRad) - 1.32 * Math.sin(2 * sunL0Rad) - 0.23 * Math.sin(2 * LpRad) + 0.21 * Math.sin(2 * omegaRad)) / 3600.0;
        const deltaEpsDeg = (9.20 * Math.cos(omegaRad) + 0.57 * Math.cos(2 * sunL0Rad) + 0.10 * Math.cos(2 * LpRad) - 0.09 * Math.cos(2 * omegaRad)) / 3600.0;
        const epsDeg = eps0Deg + deltaEpsDeg;

        const gmstDeg = normDeg(
            280.46061837 +
            360.98564736629 * (jdUtc - 2451545.0) +
            0.000387933 * tUtc * tUtc -
            (tUtc * tUtc * tUtc) / 38710000.0
        );
        const gastDeg = normDeg(gmstDeg + deltaPsiDeg * Math.cos(epsDeg * DEG2RAD));

        const sunAppLonDeg = normDeg(sunLonMeanEq + deltaPsiDeg - 0.00569 - 0.00478 * Math.sin(omegaRad));
        const moonAppLonDeg = normDeg(moonLonMeanEq + deltaPsiDeg);
        const sunEq = eclipticToEquatorial(sunAppLonDeg, 0, epsDeg);
        const moonEq = eclipticToEquatorial(moonAppLonDeg, moonLatDeg, epsDeg);

        // Ángulo de posición del polo norte lunar (P, Meeus Cap. 53 Ec. 53.4-53.5)
        const vRad = (Omega + deltaPsiDeg + sigma / Math.sin(LUNAR_INCLINATION_RAD)) * DEG2RAD;
        const iEffRad = LUNAR_INCLINATION_RAD + rho * DEG2RAD;
        const xP = Math.sin(iEffRad) * Math.sin(vRad);
        const yP = Math.sin(iEffRad) * Math.cos(vRad) * Math.cos(epsDeg * DEG2RAD) - Math.cos(iEffRad) * Math.sin(epsDeg * DEG2RAD);
        const omegaPRad = Math.atan2(xP, yP);
        const sinP = clamp(Math.hypot(xP, yP) * Math.cos(moonEq.raDeg * DEG2RAD - omegaPRad) / Math.cos(librationLatDeg * DEG2RAD), -1, 1);
        const axisPosAngleDeg = Math.asin(sinP) * RAD2DEG;

        return {
            date: d,
            jde,
            sunLonDeg: sunLonMeanEq,
            sunDistAU,
            moonLonDeg: moonLonMeanEq,
            moonLatDeg,
            moonDistKm,
            omegaDeg: Omega,
            fDeg: F,
            deltaPsiDeg,
            epsDeg,
            gastDeg,
            dLonPhys,
            dLatPhys,
            sunRaDeg: sunEq.raDeg,
            sunDecDeg: sunEq.decDeg,
            moonRaDeg: moonEq.raDeg,
            moonDecDeg: moonEq.decDeg,
            axisPosAngleDeg,
            librationLonDeg,
            librationLatDeg,
            subsolarLonDeg,
            subsolarLatDeg,
            colongitudeDeg,
            phaseAngleDeg,
            illuminatedFraction,
            ageDays,
            sunVec,
            earthVec
        };
    }

    function raDecToHorizontal(raDeg, decDeg, lstDeg, obsLatDeg, applyRefraction) {
        const phi = obsLatDeg * DEG2RAD;
        const dec = decDeg * DEG2RAD;
        const H = (lstDeg - raDeg) * DEG2RAD;
        const sinAlt = Math.sin(phi) * Math.sin(dec) + Math.cos(phi) * Math.cos(dec) * Math.cos(H);
        const altGeomDeg = Math.asin(clamp(sinAlt, -1, 1)) * RAD2DEG;
        let altDeg = altGeomDeg;
        if (applyRefraction && altGeomDeg > -2.0) {
            const refArcmin = 1.02 / Math.tan((altGeomDeg + 10.3 / (altGeomDeg + 5.11)) * DEG2RAD);
            if (refArcmin > 0) altDeg += refArcmin / 60.0;
        }
        const azFromSouth = Math.atan2(
            Math.sin(H) * Math.cos(dec),
            Math.cos(H) * Math.sin(phi) * Math.cos(dec) - Math.sin(dec) * Math.cos(phi)
        );
        const azDeg = normDeg(azFromSouth * RAD2DEG + 180.0);
        return { altGeomDeg, altDeg, azDeg, H };
    }

    /**
     * Calcula coordenadas topocéntricas de la Luna y el Sol, libración diurna,
     * ángulo paraláctico q, inclinación en el cielo local y visibilidad para un observador.
     */
    function computeObserverState(date, observer) {
        const base = computeLunarState(date);
        const obs = observer || { lat: 41.5416, lon: 2.4453, elev: 28, tz: 'Europe/Madrid', name: 'Mataró' };
        const obsLat = Number(obs.lat) || 0;
        const obsLon = Number(obs.lon) || 0;
        const obsElev = Number(obs.elev) || 0;

        const phi = obsLat * DEG2RAD;
        const u = Math.atan(0.99664719 * Math.tan(phi));
        const rhoSinPhi = 0.99664719 * Math.sin(u) + (obsElev / 6378140.0) * Math.sin(phi);
        const rhoCosPhi = Math.cos(u) + (obsElev / 6378140.0) * Math.cos(phi);

        const lstDeg = normDeg(base.gastDeg + obsLon);
        const H = (lstDeg - base.moonRaDeg) * DEG2RAD;
        const decRad = base.moonDecDeg * DEG2RAD;
        const sinPi = 6378.14 / base.moonDistKm;

        const den = Math.cos(decRad) - rhoCosPhi * sinPi * Math.cos(H);
        const dRaRad = Math.atan2(-rhoCosPhi * sinPi * Math.sin(H), den);
        const moonTopoRaDeg = normDeg(base.moonRaDeg + dRaRad * RAD2DEG);
        const moonTopoDecDeg = Math.atan2((Math.sin(decRad) - rhoSinPhi * sinPi) * Math.cos(dRaRad), den) * RAD2DEG;

        // Distancia topocéntrica exacta (variación orbital + paralaje por rotación terrestre)
        const tx = Math.cos(decRad) * Math.cos(H) - rhoCosPhi * sinPi;
        const ty = -Math.cos(decRad) * Math.sin(H);
        const tz = Math.sin(decRad) - rhoSinPhi * sinPi;
        const topoDistFactor = Math.sqrt(tx * tx + ty * ty + tz * tz);
        const topoMoonDistKm = base.moonDistKm * topoDistFactor;
        const diurnalDistDeltaKm = topoMoonDistKm - base.moonDistKm;
        const moonAngularDiamArcmin = 2.0 * Math.asin(clamp(1737.4 / topoMoonDistKm, 0, 1)) * RAD2DEG * 60.0;
        const geoAngularDiamArcmin = 2.0 * Math.asin(clamp(1737.4 / base.moonDistKm, 0, 1)) * RAD2DEG * 60.0;

        const moonHoriz = raDecToHorizontal(moonTopoRaDeg, moonTopoDecDeg, lstDeg, obsLat, true);
        const sunHoriz = raDecToHorizontal(base.sunRaDeg, base.sunDecDeg, lstDeg, obsLat, false);

        // Ángulo paraláctico q (Meeus Cap. 14)
        const topoDecRad = moonTopoDecDeg * DEG2RAD;
        const qRad = Math.atan2(
            Math.sin(moonHoriz.H),
            Math.tan(phi) * Math.cos(topoDecRad) - Math.sin(topoDecRad) * Math.cos(moonHoriz.H)
        );
        const parallacticAngleDeg = qRad * RAD2DEG;
        const zenithNorthAngleDeg = wrap180(base.axisPosAngleDeg - parallacticAngleDeg);

        // Libración topocéntrica exacta a partir de (RA_topo, Dec_topo)
        const eclTopo = equatorialToEcliptic(moonTopoRaDeg, moonTopoDecDeg, base.epsDeg);
        const topoLonMeanEq = normDeg(eclTopo.lonDeg - base.deltaPsiDeg);
        const optTopo = eclipticToSelenographic(topoLonMeanEq, eclTopo.latDeg, base.omegaDeg, base.fDeg);
        const topoLibrationLonDeg = wrap180(optTopo.lonDeg + base.dLonPhys);
        const topoLibrationLatDeg = optTopo.latDeg + base.dLatPhys;
        const diurnalLibrationLonDeg = wrap180(topoLibrationLonDeg - base.librationLonDeg);
        const diurnalLibrationLatDeg = topoLibrationLatDeg - base.librationLatDeg;
        const topoEarthVec = selenographicToVec3(topoLibrationLatDeg, topoLibrationLonDeg);

        // Estado del cielo y visibilidad
        const sunAlt = sunHoriz.altGeomDeg;
        const moonAlt = moonHoriz.altDeg;
        let skyState = 'day';
        let skyLabel = 'De día';
        if (sunAlt <= -18) { skyState = 'night'; skyLabel = 'Noche astronómica'; }
        else if (sunAlt <= -12) { skyState = 'astro_twilight'; skyLabel = 'Crepúsculo astronómico'; }
        else if (sunAlt <= -6) { skyState = 'nautical_twilight'; skyLabel = 'Crepúsculo náutico'; }
        else if (sunAlt <= 0) { skyState = 'civil_twilight'; skyLabel = 'Crepúsculo civil'; }

        let visibilityTier = 'below_horizon';
        let visibilityLabel = 'Bajo el horizonte';
        if (moonAlt <= 0) {
            visibilityTier = 'below_horizon';
            visibilityLabel = 'Bajo el horizonte';
        } else if (sunAlt > 0) {
            visibilityTier = 'daylight';
            visibilityLabel = 'Visible de día';
        } else if (moonAlt >= 15 && sunAlt <= -12) {
            visibilityTier = 'optimal';
            visibilityLabel = 'Óptima (noche oscura)';
        } else if (moonAlt >= 10 && sunAlt <= -6) {
            visibilityTier = 'good';
            visibilityLabel = 'Observable de noche';
        } else {
            visibilityTier = 'twilight_or_low';
            visibilityLabel = moonAlt < 10 ? 'Muy baja en horizonte' : 'En crepúsculo';
        }

        return Object.assign({}, base, {
            observer: obs,
            moonTopoRaDeg,
            moonTopoDecDeg,
            moonAltGeomDeg: moonHoriz.altGeomDeg,
            moonAltDeg: moonAlt,
            moonAzDeg: moonHoriz.azDeg,
            moonCompass: azToCompass(moonHoriz.azDeg),
            sunAltDeg: sunAlt,
            sunAzDeg: sunHoriz.azDeg,
            parallacticAngleDeg,
            zenithNorthAngleDeg,
            topoLibrationLonDeg,
            topoLibrationLatDeg,
            diurnalLibrationLonDeg,
            diurnalLibrationLatDeg,
            topoMoonDistKm,
            diurnalDistDeltaKm,
            moonAngularDiamArcmin,
            geoAngularDiamArcmin,
            topoEarthVec,
            skyState,
            skyLabel,
            isObservable: moonAlt >= 10 && sunAlt <= -6,
            visibilityTier,
            visibilityLabel
        });
    }

    /**
     * Calcula el próximo orto y ocaso lunar dentro de las siguientes 24 h desde date.
     */
    function computeMoonRiseSet(date, observer) {
        const startMs = (date instanceof Date) ? date.getTime() : new Date(date).getTime();
        const stepMs = 15 * 60 * 1000;
        const steps = 96; // 24 h
        let nextRise = null;
        let nextSet = null;

        let prevMs = startMs;
        let prevAlt = computeObserverState(new Date(prevMs), observer).moonAltDeg;

        for (let i = 1; i <= steps; i++) {
            const curMs = startMs + i * stepMs;
            const curAlt = computeObserverState(new Date(curMs), observer).moonAltDeg;

            if (!nextRise && prevAlt <= 0 && curAlt > 0) {
                let lo = prevMs, hi = curMs;
                for (let b = 0; b < 10; b++) {
                    const mid = 0.5 * (lo + hi);
                    if (computeObserverState(new Date(mid), observer).moonAltDeg <= 0) lo = mid;
                    else hi = mid;
                }
                nextRise = new Date(Math.round(0.5 * (lo + hi)));
            }
            if (!nextSet && prevAlt > 0 && curAlt <= 0) {
                let lo = prevMs, hi = curMs;
                for (let b = 0; b < 10; b++) {
                    const mid = 0.5 * (lo + hi);
                    if (computeObserverState(new Date(mid), observer).moonAltDeg > 0) lo = mid;
                    else hi = mid;
                }
                nextSet = new Date(Math.round(0.5 * (lo + hi)));
            }
            if (nextRise && nextSet) break;
            prevMs = curMs;
            prevAlt = curAlt;
        }
        return { nextRise, nextSet };
    }

    /**
     * Busca la próxima ocurrencia astronómica y la próxima ventana realmente observable
     * de noche desde la ubicación del observador para una colongitud solar dada.
     */
    function findNextObservableColongitude(startDate, targetColongDeg, observer, opts) {
        const cfg = opts || {};
        const windowHours = cfg.windowHours != null ? cfg.windowHours : 2.0;
        const minMoonAlt = cfg.minMoonAlt != null ? cfg.minMoonAlt : 10;
        const maxSunAlt = cfg.maxSunAlt != null ? cfg.maxSunAlt : -6;
        const maxLunations = cfg.maxLunations != null ? cfg.maxLunations : 18;

        const baseOffsets = [0, -0.5, 0.5, -1.0, 1.0, -1.5, 1.5, -2.0, 2.0, -3.0, 3.0, -4.0, 4.0, -5.0, 5.0];
        const offsets = baseOffsets.filter(h => Math.abs(h) <= windowHours + 1e-6);
        if (offsets.indexOf(-windowHours) === -1 && windowHours > 0) offsets.push(-windowHours);
        if (offsets.indexOf(windowHours) === -1 && windowHours > 0) offsets.push(windowHours);

        let nextAny = null;
        let nextObservable = null;
        let cursor = (startDate instanceof Date) ? new Date(startDate.getTime()) : new Date(startDate);

        for (let lun = 0; lun < maxLunations; lun++) {
            const peakDate = findNextColongitude(cursor, targetColongDeg);
            if (!nextAny) {
                nextAny = {
                    date: peakDate,
                    obs: computeObserverState(peakDate, observer)
                };
            }

            let bestCand = null;
            let bestScore = -1e9;
            for (let i = 0; i < offsets.length; i++) {
                const offH = offsets[i];
                const candDate = new Date(peakDate.getTime() + offH * 3600 * 1000);
                if (candDate.getTime() < ((startDate instanceof Date) ? startDate.getTime() : new Date(startDate).getTime())) {
                    continue;
                }
                const obs = computeObserverState(candDate, observer);
                if (obs.moonAltDeg >= minMoonAlt && obs.sunAltDeg <= maxSunAlt) {
                    // Priorizar cercanía al pico de colongitud, altura lunar cómoda y cielo oscuro
                    const score = 200 - Math.abs(offH) * 28 + Math.min(obs.moonAltDeg, 55) * 0.5 + (obs.sunAltDeg <= -12 ? 12 : 0);
                    if (score > bestScore) {
                        bestScore = score;
                        bestCand = { date: candDate, peakDate, offsetHours: offH, obs };
                    }
                }
            }
            if (bestCand) {
                nextObservable = bestCand;
                break;
            }
            cursor = new Date(peakDate.getTime() + 5 * 86400 * 1000);
        }

        return { nextAny, nextObservable };
    }

    /**
     * Busca el próximo instante observable de libración extrema (Oeste para Mare Orientale, Este para Crisium).
     */
    function findNextObservableLibration(startDate, direction, observer, opts) {
        const cfg = opts || {};
        const isWest = direction === 'west';
        const targetLat = cfg.lat != null ? cfg.lat : (isWest ? -19.4 : 18.0);
        const targetLon = cfg.lon != null ? cfg.lon : (isWest ? -92.8 : 59.0);
        const minSunElev = cfg.minSunElev != null ? cfg.minSunElev : 1.0;
        const minMoonAlt = cfg.minMoonAlt != null ? cfg.minMoonAlt : 10;
        const maxSunAlt = cfg.maxSunAlt != null ? cfg.maxSunAlt : -6;
        const startMs = (startDate instanceof Date) ? startDate.getTime() : new Date(startDate).getTime();
        const stepMs = 3 * 3600 * 1000;
        const totalSteps = Math.ceil((365 * 24) / 3);

        let bestObs = null;
        let bestScore = -1e9;
        let bestAny = null;
        let bestAnyLib = -1e9;
        let bestAnyGood = null;
        let bestAnyGoodLib = -1e9;
        let anyGoodClosed = false;

        for (let i = 0; i <= totalSteps; i++) {
            const d = new Date(startMs + i * stepMs);
            const st = computeLunarState(d);
            const light = getFeatureLighting(targetLat, targetLon, st);
            if (light.sunElevDeg < minSunElev) continue;

            const libMag = isWest ? -st.librationLonDeg : st.librationLonDeg;

            if (!anyGoodClosed) {
                if (libMag >= 4.5 && libMag > bestAnyGoodLib) {
                    bestAnyGoodLib = libMag;
                    bestAnyGood = { date: d, obs: computeObserverState(d, observer) };
                } else if (bestAnyGood && d.getTime() > bestAnyGood.date.getTime() + 3 * 86400 * 1000) {
                    anyGoodClosed = true;
                }
            }
            if (!bestAnyGood && libMag > bestAnyLib) {
                bestAnyLib = libMag;
                bestAny = { date: d, obs: computeObserverState(d, observer) };
            }

            if (libMag >= 4.2) {
                const obs = computeObserverState(d, observer);
                const topoLight = getFeatureLighting(targetLat, targetLon, obs);
                const topoMag = isWest ? -obs.topoLibrationLonDeg : obs.topoLibrationLonDeg;
                if (topoMag >= 5.0 && topoLight.isVisibleFromEarth && topoLight.sunElevDeg >= minSunElev && obs.moonAltDeg >= minMoonAlt && obs.sunAltDeg <= maxSunAlt) {
                    const score = topoMag * 10 + Math.min(obs.moonAltDeg, 50) * 0.2 - Math.max(0, topoLight.sunElevDeg - 25) * 0.12 - i * 0.01;
                    if (score > bestScore) {
                        bestScore = score;
                        bestObs = { date: d, peakDate: d, offsetHours: 0, obs };
                    }
                    // Devolver el primer ciclo favorable tras encontrar su máximo cercano
                    if (bestObs && d.getTime() > bestObs.date.getTime() + 3 * 86400 * 1000) {
                        break;
                    }
                }
            }
        }
        return { nextAny: bestAnyGood || bestAny, nextObservable: bestObs };
    }

    /**
     * Encuentra el próximo instante tras startDate en el que la colongitud solar cruza targetColongDeg.
     */
    function findNextColongitude(startDate, targetColongDeg) {
        const target = normDeg(targetColongDeg);
        const startMs = (startDate instanceof Date) ? startDate.getTime() : new Date(startDate).getTime();
        const stepMs = 3 * 3600 * 1000; // 3 horas
        const maxSteps = Math.ceil((32 * 24) / 3);

        function diffSigned(colong) {
            return wrap180(colong - target);
        }

        let prevMs = startMs;
        let prevDiff = diffSigned(computeLunarState(new Date(prevMs)).colongitudeDeg);

        for (let i = 1; i <= maxSteps; i++) {
            const curMs = startMs + i * stepMs;
            const curDiff = diffSigned(computeLunarState(new Date(curMs)).colongitudeDeg);

            // Cruce ascendente: de negativo a >= 0 evitando el salto +-180 deg
            if (prevDiff < 0 && curDiff >= 0 && (curDiff - prevDiff) < 90) {
                let lo = prevMs;
                let hi = curMs;
                for (let b = 0; b < 20; b++) {
                    const mid = 0.5 * (lo + hi);
                    const dMid = diffSigned(computeLunarState(new Date(mid)).colongitudeDeg);
                    if (dMid < 0) lo = mid;
                    else hi = mid;
                }
                return new Date(Math.round(0.5 * (lo + hi)));
            }
            prevMs = curMs;
            prevDiff = curDiff;
        }
        return new Date(startMs);
    }

    /**
     * Iluminación geométrica local en (latDeg, lonDeg) para el estado lunar dado.
     */
    function getFeatureLighting(latDeg, lonDeg, state) {
        const v = selenographicToVec3(latDeg, lonDeg);
        const eVec = state.topoEarthVec || state.earthVec;
        const dotSun = Math.max(-1, Math.min(1, v.x * state.sunVec.x + v.y * state.sunVec.y + v.z * state.sunVec.z));
        const dotEarth = Math.max(-1, Math.min(1, v.x * eVec.x + v.y * eVec.y + v.z * eVec.z));
        const sunElevDeg = Math.asin(dotSun) * RAD2DEG;
        const deltaLon = normDeg(state.subsolarLonDeg - lonDeg);
        const isMorning = deltaLon < 180.0;
        const isVisibleFromEarth = dotEarth > 0.02;
        return {
            sunElevDeg,
            isMorning,
            isVisibleFromEarth,
            limbFactor: dotEarth,
            vec: v
        };
    }

    /**
     * Colongitudes solares aproximadas para iluminación rasante (+3° por defecto)
     * al amanecer lunar y al atardecer lunar en (latDeg, lonDeg).
     */
    function computeGrazingColongitudes(latDeg, lonDeg, targetSunElevDeg) {
        const elev = (targetSunElevDeg != null) ? targetSunElevDeg : 3.0;
        const cosLat = Math.max(0.25, Math.cos(latDeg * DEG2RAD));
        const deltaLon = elev / cosLat;
        const morningColong = normDeg(-lonDeg + deltaLon);
        const eveningColong = normDeg(180.0 - lonDeg - deltaLon);
        return { morningColong, eveningColong };
    }

    global.LunarEphemeris = {
        dateToJDE,
        computeLunarState,
        computeObserverState,
        computeMoonRiseSet,
        findNextColongitude,
        findNextObservableColongitude,
        findNextObservableLibration,
        computeGrazingColongitudes,
        getFeatureLighting,
        selenographicToVec3,
        getTzOffsetLabel,
        formatDateTimeLocalInTz,
        formatTimeShortInTz,
        formatDisplayDateTimeInTz,
        parseDateTimeLocalInTz,
        normDeg,
        wrap180
    };
})(typeof window !== 'undefined' ? window : globalThis);
