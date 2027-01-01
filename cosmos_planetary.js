/**
 * Efemérides físicas planetarias: Júpiter (lunas galileanas + GMR) y Saturno (anillos + lunas)
 *
 * Módulo clásico (sin ES modules) compatible con file:///, servidor local y GitHub Pages.
 * Basado en algoritmos de Jean Meeus (Astronomical Algorithms, 2ª ed., caps. 31-33, 42-45)
 * y elementos orbitales planetarios J2000 (JPL).
 */
(function (global) {
    'use strict';

    const RAD = Math.PI / 180;
    const DEG = 180 / Math.PI;
    const LIGHT_TIME_PER_AU_DAYS = 0.0057755183; // ~499.005 s/AU

    // Achatamiento real de Júpiter y Saturno
    const JUPITER_OBLATENESS = 1 - 0.06487; // b/a ≈ 0.93513
    const SATURN_OBLATENESS  = 1 - 0.09796; // b/a ≈ 0.90204

    // Radios de los anillos de Saturno en radios ecuatoriales del planeta (R_S)
    const SATURN_RINGS = Object.freeze({
        cInner: 1.239,
        bInner: 1.525,
        bOuter: 1.949,      // borde interior División de Cassini
        cassiniOuter: 2.025, // borde exterior División de Cassini
        aInner: 2.025,
        aOuter: 2.269
    });

    // Elementos orbitales medios heliocentricos J2000 (JPL, iguales a planisphere.html)
    const ORBITAL_ELEMENTS = {
        Earth: {
            a: 1.00000261, da: 0.00000562,
            e: 0.01671123, de: -0.00004392,
            I: -0.00001531, dI: -0.01294668,
            L: 100.46457166, dL: 35999.37244981,
            wbar: 102.93768193, dwbar: 0.32327364,
            O: 0.0, dO: 0.0
        },
        Jupiter: {
            a: 5.20288700, da: -0.00011607,
            e: 0.04838624, de: -0.00013253,
            I: 1.30439695, dI: -0.00183714,
            L: 34.39644051, dL: 3034.90567464,
            wbar: 14.72847983, dwbar: 0.21252668,
            O: 100.47390909, dO: 0.20469106
        },
        Saturn: {
            a: 9.53667594, da: -0.00125060,
            e: 0.05386179, de: -0.00050991,
            I: 2.48599187, dI: 0.00193609,
            L: 49.95424423, dL: 1222.11379404,
            wbar: 92.59887831, dwbar: -0.41897216,
            O: 113.66242448, dO: -0.28867794
        }
    };

    // Lunas galileanas de Júpiter (radios respecto al radio ecuatorial de Júpiter, albedo visual aprox.)
    const JUPITER_MOONS_META = [
        { id: 'io',       name: 'Ío',        short: 'I',   rFrac: 0.0255, color: '#facc15', albedo: 0.63 },
        { id: 'europa',   name: 'Europa',    short: 'II',  rFrac: 0.0218, color: '#e2e8f0', albedo: 0.67 },
        { id: 'ganymede', name: 'Ganimedes', short: 'III', rFrac: 0.0368, color: '#cbd5e1', albedo: 0.43 },
        { id: 'callisto', name: 'Calisto',   short: 'IV',  rFrac: 0.0337, color: '#94a3b8', albedo: 0.22 }
    ];

    // Lunas principales de Saturno: semieje en R_S y parámetros síncronos IAU WGCCRE (J2000, JD 2451545.0)
    // w0 (°), w1 (°/día): meridiano primo W = w0 + w1*d orientado hacia Saturno → ángulo orbital φ = W + 180°
    const SATURN_MOONS_META = [
        { id: 'enceladus', name: 'Encélado', aRs: 3.946,  period: 1.370218,   w0: 6.32,     w1: 262.7318996, rFrac: 0.012, color: '#f8fafc', mag: 11.7 },
        { id: 'tethys',    name: 'Tetis',    aRs: 4.884,  period: 1.887802,   w0: 8.95,     w1: 190.6979085, rFrac: 0.016, color: '#e2e8f0', mag: 10.2 },
        { id: 'dione',     name: 'Dione',    aRs: 6.256,  period: 2.736915,   w0: 357.6,    w1: 131.5349316, rFrac: 0.017, color: '#e2e8f0', mag: 10.4 },
        { id: 'rhea',      name: 'Rea',      aRs: 8.736,  period: 4.518212,   w0: 235.16,   w1: 79.6900478,  rFrac: 0.020, color: '#cbd5e1', mag: 9.7  },
        { id: 'titan',     name: 'Titán',    aRs: 20.267, period: 15.945421,  w0: 186.5855, w1: 22.5769768,  rFrac: 0.044, color: '#f59e0b', mag: 8.4  }
    ];

    function norm360(d) {
        let x = d % 360;
        if (x < 0) x += 360;
        return x;
    }

    function norm180(d) {
        const x = norm360(d);
        return x > 180 ? x - 360 : x;
    }

    function dateToJd(dateObj) {
        return (dateObj.getTime() / 86400000) + 2440587.5;
    }

    function jdToDate(jd) {
        return new Date((jd - 2440587.5) * 86400000);
    }

    function solveKepler(Mrad, e) {
        let E = Mrad + e * Math.sin(Mrad) * (1 + e * Math.cos(Mrad));
        for (let i = 0; i < 6; i++) {
            const dE = (E - e * Math.sin(E) - Mrad) / (1 - e * Math.cos(E));
            E -= dE;
            if (Math.abs(dE) < 1e-10) break;
        }
        return E;
    }

    /**
     * Posición heliocéntrica eclíptica J2000 (x, y, z en AU) y (l, b, r)
     */
    function getHelioPos(name, jd) {
        const el = ORBITAL_ELEMENTS[name];
        const T = (jd - 2451545.0) / 36525;
        const a = el.a + el.da * T;
        const e = el.e + el.de * T;
        const I = (el.I + el.dI * T) * RAD;
        const L = norm360(el.L + el.dL * T);
        const wbar = norm360(el.wbar + el.dwbar * T);
        const O = norm360(el.O + el.dO * T);
        const w = (wbar - O) * RAD;
        const M = norm360(L - wbar) * RAD;
        const E = solveKepler(M, e);
        const xp = a * (Math.cos(E) - e);
        const yp = a * Math.sqrt(1 - e * e) * Math.sin(E);

        const cw = Math.cos(w), sw = Math.sin(w);
        const cO = Math.cos(O * RAD), sO = Math.sin(O * RAD);
        const cI = Math.cos(I), sI = Math.sin(I);

        const x = (cw * cO - sw * sO * cI) * xp + (-sw * cO - cw * sO * cI) * yp;
        const y = (cw * sO + sw * cO * cI) * xp + (-sw * sO + cw * cO * cI) * yp;
        const z = (sw * sI) * xp + (cw * sI) * yp;

        const r = Math.hypot(x, y, z);
        const l = norm360(Math.atan2(y, x) * DEG);
        const b = Math.asin(Math.max(-1, Math.min(1, z / r))) * DEG;
        return { x, y, z, r, l, b };
    }

    /**
     * Posición geocéntrica ecuatorial aparente con corrección de tiempo-luz (RA, Dec en °, delta en AU)
     */
    function getGeocentricBody(name, jd) {
        const earth = getHelioPos('Earth', jd);
        let p = getHelioPos(name, jd);
        let delta = Math.hypot(p.x - earth.x, p.y - earth.y, p.z - earth.z);
        // Iteración de tiempo-luz
        p = getHelioPos(name, jd - LIGHT_TIME_PER_AU_DAYS * delta);
        const gx = p.x - earth.x;
        const gy = p.y - earth.y;
        const gz = p.z - earth.z;
        delta = Math.hypot(gx, gy, gz);

        const T = (jd - 2451545.0) / 36525;
        const eps = (23.4392911 - 0.0130042 * T) * RAD;
        const eqX = gx;
        const eqY = gy * Math.cos(eps) - gz * Math.sin(eps);
        const eqZ = gy * Math.sin(eps) + gz * Math.cos(eps);

        const ra = norm360(Math.atan2(eqY, eqX) * DEG);
        const dec = Math.asin(Math.max(-1, Math.min(1, eqZ / delta))) * DEG;

        const lam = norm360(Math.atan2(gy, gx) * DEG);
        const bet = Math.asin(Math.max(-1, Math.min(1, gz / delta))) * DEG;

        return { ra, dec, delta, lam, bet, helio: p, earth, gx, gy, gz, tau: LIGHT_TIME_PER_AU_DAYS * delta };
    }

    /**
     * Ángulo de posición del polo norte celeste/rotación y ángulo paraláctico para orientar el ocular.
     */
    function computeAxisPA(raDeg, decDeg, poleRaDeg, poleDecDeg) {
        const a = raDeg * RAD, d = decDeg * RAD;
        const a0 = poleRaDeg * RAD, d0 = poleDecDeg * RAD;
        const y = Math.cos(d0) * Math.sin(a0 - a);
        const x = Math.sin(d0) * Math.cos(d) - Math.cos(d0) * Math.sin(d) * Math.cos(a0 - a);
        return norm360(Math.atan2(y, x) * DEG);
    }

    function computeLocalSkyMetrics(raDeg, decDeg, jd, observer) {
        if (!observer || !isFinite(observer.lat) || !isFinite(observer.lon)) {
            return { alt: 45, az: 180, parallacticDeg: 0, sunAlt: -20, isNight: true };
        }
        const lat = observer.lat;
        const lon = observer.lon;
        const GMST = norm360(280.46061837 + 360.98564736629 * (jd - 2451545.0));
        const LST = norm360(GMST + lon);
        const H = norm180(LST - raDeg) * RAD;
        const phi = lat * RAD;
        const dec = decDeg * RAD;
        const sinAlt = Math.sin(phi) * Math.sin(dec) + Math.cos(phi) * Math.cos(dec) * Math.cos(H);
        const alt = Math.asin(Math.max(-1, Math.min(1, sinAlt))) * DEG;
        const az = norm360(Math.atan2(-Math.sin(H), Math.tan(dec) * Math.cos(phi) - Math.sin(phi) * Math.cos(H)) * DEG);
        const q = Math.atan2(Math.sin(H), Math.tan(phi) * Math.cos(dec) - Math.sin(dec) * Math.cos(H)) * DEG;

        let sunAlt = -20;
        if (global.CosmosEphemeris && typeof global.CosmosEphemeris.getSunPos === 'function') {
            const sun = global.CosmosEphemeris.getSunPos(jd);
            const saa = global.CosmosEphemeris.getAltAz(sun.ra, sun.dec, jd, lat, lon);
            sunAlt = saa.alt;
        }
        return { alt, az, parallacticDeg: q, sunAlt, isNight: sunAlt < -6 };
    }

    /**
     * Clasifica si un cuerpo (luna o su sombra) está delante/detrás del disco achatado.
     * Convención en radios ecuatoriales del planeta:
     *   X > 0: Oeste (lado derecho en vista ecuatorial N↑ normal sin espejo)
     *   Y > 0: Norte
     *   Z > 0: Más cerca del observador (tránsito) | Z < 0: Más lejos (ocultación)
     */
    function isInsideOblateDisc(x, y, oblateness) {
        return (x * x + (y / oblateness) * (y / oblateness)) <= 1.0;
    }

    // Deriva por defecto de la Gran Mancha Roja en Sistema II (mismo modelo que Stellarium: 46° el 2023-10-01, +15°/año)
    const GRS_EPOCH_JD = 2460218.5;
    const GRS_EPOCH_LON_SYS2 = 46.0;
    const GRS_DRIFT_DEG_PER_YEAR = 15.0;

    function getDefaultGrsLonSys2(dateOrJd) {
        const jd = dateOrJd instanceof Date ? dateToJd(dateOrJd) : (typeof dateOrJd === 'number' ? dateOrJd : dateToJd(new Date()));
        return norm360(GRS_EPOCH_LON_SYS2 + GRS_DRIFT_DEG_PER_YEAR * (jd - GRS_EPOCH_JD) / 365.25);
    }

    /**
     * Efemérides completas de Júpiter y sus 4 lunas galileanas (Meeus Caps. 43 & 44).
     */
    function computeJupiterState(dateObj, observer = null, options = {}) {
        const jd = dateObj instanceof Date ? dateToJd(dateObj) : Number(dateObj);
        const grsLonSys2 = (options && typeof options.grsLonSys2 === 'number') ? options.grsLonSys2 : getDefaultGrsLonSys2(jd);
        const d = jd - 2451545.0;
        const T = d / 36525.0;

        const geo = getGeocentricBody('Jupiter', jd);
        const { earth, helio, delta, tau, lam, bet, ra, dec } = geo;
        const R = earth.r;
        const r = helio.r;

        // Polo norte de Júpiter (IAU)
        const poleRa = 268.056595 - 0.006499 * T;
        const poleDec = 64.495303 + 0.002413 * T;
        const P = computeAxisPA(ra, dec, poleRa, poleDec);

        // Longitud media de Júpiter, anomalía media de la Tierra y ángulo de fase (Meeus Cap. 43)
        const V = norm360(172.74 + 0.00111588 * d);
        const M = norm360(357.529 + 0.9856003 * d);
        const N = norm360(20.020 + 0.0830853 * d + 0.329 * Math.sin(V * RAD));
        const J = norm360(66.115 + 0.9025179 * d - 0.329 * Math.sin(V * RAD));
        const A = 1.915 * Math.sin(M * RAD) + 0.020 * Math.sin(2 * M * RAD);
        const B = 5.555 * Math.sin(N * RAD) + 0.168 * Math.sin(2 * N * RAD);
        const K = J + A - B;
        const psi = Math.asin(Math.max(-1, Math.min(1, (R / delta) * Math.sin(K * RAD)))) * DEG;
        const phaseRad = Math.acos(Math.max(-1, Math.min(1, (r * r + delta * delta - R * R) / (2 * r * delta))));
        const phaseDeg = phaseRad * DEG;
        const illum = (1 + Math.cos(phaseRad)) / 2;

        // Latitud sub-terrestre (De) y sub-solar (Ds)
        const D_S = 3.12 * Math.sin((norm360(helio.l + 42.8)) * RAD);
        const D_E = D_S - 2.22 * Math.sin(psi * RAD) * Math.cos((norm360(helio.l + 22)) * RAD)
                        - 1.30 * ((r - delta) / delta) * Math.sin((norm360(helio.l - 100.5)) * RAD);

        // Meridianos centrales Sistema I y Sistema II (Meeus Cap. 43)
        const jdCorr = d - tau;
        const cm1 = norm360(210.98 + 877.8169088 * jdCorr + psi - B);
        const cm2 = norm360(187.23 + 870.1869088 * jdCorr + psi - B);

        // Posición relativa de la Gran Mancha Roja en el disco (System II: antes de cruzar CM está al Este / -X)
        const grsDelta = norm180(grsLonSys2 - cm2);
        const grsVisible = Math.abs(grsDelta) < 88;
        const grsX = -Math.sin(grsDelta * RAD) * Math.cos(-22 * RAD); // latitud GMR ≈ -22° S

        // Diámetro aparente ecuatorial (197.146" a 1 AU)
        const diamArcsec = 197.146 / delta;

        // Lunas galileanas (Meeus Cap. 44, método rápido de alta precisión)
        const t = jdCorr;
        let u1 = norm360(163.8069 + 203.4058646 * t + psi - B);
        let u2 = norm360(358.4140 + 101.2916335 * t + psi - B);
        let u3 = norm360(5.7176   + 50.2345180  * t + psi - B);
        let u4 = norm360(224.8092 + 21.4879800  * t + psi - B);

        const G = norm360(331.18 + 50.310482 * t) * RAD;
        const H = norm360(87.45  + 21.569231 * t) * RAD;

        // Principales perturbaciones mutuas (Laplace)
        const cor1 = 0.473 * Math.sin(2 * (u1 - u2) * RAD);
        const cor2 = 1.065 * Math.sin(2 * (u2 - u3) * RAD);
        const cor3 = 0.165 * Math.sin(G);
        const cor4 = 0.843 * Math.sin(H);

        u1 = norm360(u1 + cor1);
        u2 = norm360(u2 + cor2);
        u3 = norm360(u3 + cor3);
        u4 = norm360(u4 + cor4);

        const r1 = 5.9057 - 0.0244 * Math.cos(2 * (u1 - u2) * RAD);
        const r2 = 9.3966 - 0.0882 * Math.cos(2 * (u2 - u3) * RAD);
        const r3 = 14.9883 - 0.0216 * Math.cos(G);
        const r4 = 26.3627 - 0.1939 * Math.cos(H);

        const uArr = [u1, u2, u3, u4];
        const rArr = [r1, r2, r3, r4];

        // Dirección solar para sombras y eclipses (desplazamiento angular Sol-Tierra visto desde Júpiter)
        // signo de psi: cuando Júpiter está antes de la oposición, la sombra se proyecta al Oeste (+X)
        const elongSign = Math.sin((helio.l - earth.l) * RAD) >= 0 ? 1 : -1;
        const solarOffsetDeg = -psi; // Meeus: u_sun = u_earth - psi

        const sDe = Math.sin(D_E * RAD);
        const sDs = Math.sin(D_S * RAD);

        const moons = JUPITER_MOONS_META.map((meta, idx) => {
            const uRad = uArr[idx] * RAD;
            const rJ = rArr[idx];
            // Coordenadas vistas desde la Tierra (X > 0 = Oeste, Y > 0 = Norte, Z > 0 = delante del disco)
            const x = rJ * Math.sin(uRad);
            const z = rJ * Math.cos(uRad);
            const y = -rJ * Math.cos(uRad) * sDe;

            // Coordenadas vistas desde el Sol (para eclipses y sombras sobre el disco)
            const usRad = (uArr[idx] + solarOffsetDeg) * RAD;
            const sx = rJ * Math.sin(usRad);
            const sz = rJ * Math.cos(usRad);
            const sy = -rJ * Math.cos(usRad) * sDs;

            const inFront = z > 0;
            const inDisc = isInsideOblateDisc(x, y, JUPITER_OBLATENESS);
            const inShadowDisc = isInsideOblateDisc(sx, sy, JUPITER_OBLATENESS);

            const isTransit = inFront && inDisc;
            const isOcculted = !inFront && inDisc;
            const isEclipsed = (sz < 0) && inShadowDisc;

            // Posición exacta de la sombra proyectada sobre el disco visto desde el Sol/Tierra
            let shadow = null;
            if (sz > 0 && inShadowDisc) {
                shadow = { x: sx, y: sy };
            }

            let status = 'clear';
            if (isTransit && shadow) status = 'transit_shadow';
            else if (isTransit) status = 'transit';
            else if (shadow) status = 'shadow';
            else if (isOcculted && isEclipsed) status = 'occulted_eclipsed';
            else if (isOcculted) status = 'occulted';
            else if (isEclipsed) status = 'eclipsed';

            return {
                id: meta.id,
                name: meta.name,
                short: meta.short,
                color: meta.color,
                rFrac: meta.rFrac,
                x, y, z, rJ, uDeg: uArr[idx],
                isTransit,
                isOcculted,
                isEclipsed,
                hasShadow: !!shadow,
                shadow,
                status
            };
        });

        const sky = computeLocalSkyMetrics(ra, dec, jd, observer);

        return {
            planet: 'Jupiter',
            date: jdToDate(jd),
            jd,
            ra, dec, delta,
            diamArcsec,
            phaseDeg,
            illum,
            elongSign,
            oblateness: JUPITER_OBLATENESS,
            P,
            D_E,
            D_S,
            cm1,
            cm2,
            grs: {
                lonSys2: grsLonSys2,
                deltaDeg: grsDelta,
                visible: grsVisible,
                x: grsX,
                y: Math.sin(-22 * RAD) * JUPITER_OBLATENESS
            },
            moons,
            sky
        };
    }

    /**
     * Efemérides físicas de Saturno: inclinación de anillos (B), ángulo de posición (P)
     * y posiciones de las 5 lunas principales (Encélado, Tetis, Dione, Rea, Titán).
     * Basado en Meeus Cap. 45.
     */
    function computeSaturnState(dateObj, observer = null) {
        const jd = dateObj instanceof Date ? dateToJd(dateObj) : Number(dateObj);
        const T = (jd - 2451545.0) / 36525.0;

        const geo = getGeocentricBody('Saturn', jd);
        const { earth, helio, delta, lam, bet, ra, dec } = geo;
        const R = earth.r;
        const r = helio.r;

        // Inclinación y nodo ascendente del plano de los anillos (Meeus Cap. 45)
        const iRingDeg = 28.075216 - 0.012998 * T + 0.000004 * T * T;
        const omegaRingDeg = 169.508470 + 1.394681 * T + 0.000412 * T * T;
        const iR = iRingDeg * RAD;
        const oR = omegaRingDeg * RAD;

        const lamR = lam * RAD;
        const betR = bet * RAD;
        const sinB = Math.sin(iR) * Math.cos(betR) * Math.sin(lamR - oR) - Math.cos(iR) * Math.sin(betR);
        const B = Math.asin(Math.max(-1, Math.min(1, sinB))) * DEG;

        // Latitud sub-solar respecto al plano del anillo (B')
        const hlR = helio.l * RAD;
        const hbR = helio.b * RAD;
        const sinBp = Math.sin(iR) * Math.cos(hbR) * Math.sin(hlR - oR) - Math.cos(iR) * Math.sin(hbR);
        const B_sun = Math.asin(Math.max(-1, Math.min(1, sinBp))) * DEG;

        // Polo norte de Saturno derivado de la inclinación del plano de los anillos (eclíptica → ecuatorial)
        const eps = (23.4392911 - 0.0130042 * T) * RAD;
        const poleLon = norm360(omegaRingDeg - 90) * RAD;
        const poleLat = (90 - iRingDeg) * RAD;
        const pxEcl = Math.cos(poleLat) * Math.cos(poleLon);
        const pyEcl = Math.cos(poleLat) * Math.sin(poleLon);
        const pzEcl = Math.sin(poleLat);
        const pxEq = pxEcl;
        const pyEq = pyEcl * Math.cos(eps) - pzEcl * Math.sin(eps);
        const pzEq = pyEcl * Math.sin(eps) + pzEcl * Math.cos(eps);
        const poleRa = norm360(Math.atan2(pyEq, pxEq) * DEG);
        const poleDec = Math.asin(Math.max(-1, Math.min(1, pzEq))) * DEG;
        const P = computeAxisPA(ra, dec, poleRa, poleDec);

        // Diámetro ecuatorial aparente (165.6" a 1 AU) y semiejes del anillo exterior
        const diamArcsec = 165.6 / delta;
        const ringMajorArcsec = diamArcsec * SATURN_RINGS.aOuter;
        const ringMinorArcsec = ringMajorArcsec * Math.abs(Math.sin(B * RAD));

        const phaseRad = Math.acos(Math.max(-1, Math.min(1, (r * r + delta * delta - R * R) / (2 * r * delta))));
        const elongSign = Math.sin((helio.l - earth.l) * RAD) >= 0 ? 1 : -1;

        // Posición 3D exacta de las 5 lunas principales en el plano ecuatorial de Saturno (IAU WGCCRE)
        const dCorr = (jd - geo.tau) - 2451545.0;
        const a0R = (40.589 - 0.036 * T) * RAD;
        const d0R = (83.537 - 0.004 * T) * RAD;
        const Phat = [Math.cos(d0R) * Math.cos(a0R), Math.cos(d0R) * Math.sin(a0R), Math.sin(d0R)];
        const Qhat = [-Math.sin(a0R), Math.cos(a0R), 0];
        const Rhat = [
            Phat[1] * Qhat[2] - Phat[2] * Qhat[1],
            Phat[2] * Qhat[0] - Phat[0] * Qhat[2],
            Phat[0] * Qhat[1] - Phat[1] * Qhat[0]
        ];
        const raR = ra * RAD, decR = dec * RAD;
        const Shat = [Math.cos(decR) * Math.cos(raR), Math.cos(decR) * Math.sin(raR), Math.sin(decR)];
        const pDotS = Phat[0] * Shat[0] + Phat[1] * Shat[1] + Phat[2] * Shat[2];
        const nRaw = [Phat[0] - pDotS * Shat[0], Phat[1] - pDotS * Shat[1], Phat[2] - pDotS * Shat[2]];
        const nLen = Math.hypot(nRaw[0], nRaw[1], nRaw[2]) || 1;
        const Nsat = [nRaw[0] / nLen, nRaw[1] / nLen, nRaw[2] / nLen];
        const Wsat = [
            Shat[1] * Nsat[2] - Shat[2] * Nsat[1],
            Shat[2] * Nsat[0] - Shat[0] * Nsat[2],
            Shat[0] * Nsat[1] - Shat[1] * Nsat[0]
        ];

        const moons = SATURN_MOONS_META.map(meta => {
            const phi = norm360(meta.w0 + meta.w1 * dCorr + 180) * RAD;
            const cPhi = Math.cos(phi), sPhi = Math.sin(phi);
            const mx = meta.aRs * (cPhi * Qhat[0] + sPhi * Rhat[0]);
            const my = meta.aRs * (cPhi * Qhat[1] + sPhi * Rhat[1]);
            const mz = meta.aRs * (cPhi * Qhat[2] + sPhi * Rhat[2]);
            const x = mx * Wsat[0] + my * Wsat[1] + mz * Wsat[2];
            const y = mx * Nsat[0] + my * Nsat[1] + mz * Nsat[2];
            const z = -(mx * Shat[0] + my * Shat[1] + mz * Shat[2]);
            const inDisc = isInsideOblateDisc(x, y, SATURN_OBLATENESS);
            return {
                id: meta.id,
                name: meta.name,
                color: meta.color,
                mag: meta.mag,
                rFrac: meta.rFrac,
                aRs: meta.aRs,
                x, y, z,
                isTransit: z > 0 && inDisc,
                isOcculted: z < 0 && inDisc
            };
        });

        const sky = computeLocalSkyMetrics(ra, dec, jd, observer);

        return {
            planet: 'Saturn',
            date: jdToDate(jd),
            jd,
            ra, dec, delta,
            diamArcsec,
            ringMajorArcsec,
            ringMinorArcsec,
            ringTiltDeg: B,
            ringSunTiltDeg: B_sun,
            phaseDeg: phaseRad * DEG,
            elongSign,
            oblateness: SATURN_OBLATENESS,
            rings: SATURN_RINGS,
            P,
            moons,
            sky
        };
    }

    /**
     * Escanea eventos próximos de Júpiter (tránsitos, sombras, ocultaciones, eclipses y paso de la GMR).
     */
    function scanJupiterEvents(startDate, hoursAhead = 72, observer = null, options = {}) {
        const startMs = startDate instanceof Date ? startDate.getTime() : Date.now();
        const stepMin = (options && options.stepMin) ? options.stepMin : 10;
        const stepMs = stepMin * 60000;
        const steps = Math.ceil((hoursAhead * 60) / stepMin);
        const events = [];

        let prev = computeJupiterState(new Date(startMs), observer, options);
        for (let s = 1; s <= steps; s++) {
            const curDate = new Date(startMs + s * stepMs);
            const cur = computeJupiterState(curDate, observer, options);

            // Eventos de lunas galileanas
            for (let i = 0; i < cur.moons.length; i++) {
                const pm = prev.moons[i];
                const cm = cur.moons[i];
                const pushEv = (type, label) => {
                    events.push({
                        type,
                        moonId: cm.id,
                        moonName: cm.name,
                        label,
                        date: curDate,
                        alt: cur.sky.alt,
                        sunAlt: cur.sky.sunAlt,
                        observable: cur.sky.alt > 8 && cur.sky.sunAlt < -6
                    });
                };
                if (!pm.isTransit && cm.isTransit)   pushEv('transit_start', `${cm.name} · Inicio tránsito`);
                if (pm.isTransit && !cm.isTransit)   pushEv('transit_end',   `${cm.name} · Fin tránsito`);
                if (!pm.hasShadow && cm.hasShadow)   pushEv('shadow_start',  `${cm.name} · Inicio sombra`);
                if (pm.hasShadow && !cm.hasShadow)   pushEv('shadow_end',    `${cm.name} · Fin sombra`);
                if (!pm.isOcculted && cm.isOcculted) pushEv('occult_start',  `${cm.name} · Ocultación`);
                if (!pm.isEclipsed && cm.isEclipsed) pushEv('eclipse_start', `${cm.name} · Eclipse`);
            }

            // Paso de la Gran Mancha Roja por el meridiano central (deltaDeg cruza 0° de - a + o + a -)
            const pd = prev.grs.deltaDeg;
            const cd = cur.grs.deltaDeg;
            if ((pd > 0 && cd <= 0 && Math.abs(pd - cd) < 30) || (pd < 0 && cd >= 0 && Math.abs(pd - cd) < 30)) {
                events.push({
                    type: 'grs_transit',
                    moonId: 'grs',
                    moonName: 'GMR',
                    label: 'GMR · Meridiano central',
                    date: curDate,
                    alt: cur.sky.alt,
                    sunAlt: cur.sky.sunAlt,
                    observable: cur.sky.alt > 8 && cur.sky.sunAlt < -6
                });
            }

            prev = cur;
        }
        return events;
    }

    const THUMB_LABELS = {
        es: {
            grsVisible: 'GMR visible',
            grsHidden: 'GMR oculta',
            transit: 'Tránsito',
            shadow: 'Sombra',
            eclipse: 'Eclipse',
            occult: 'Ocult.',
            rings: 'Anillos',
            titan: 'Titán',
            edgeOn: 'De canto'
        },
        ca: {
            grsVisible: 'GMR visible',
            grsHidden: 'GMR oculta',
            transit: 'Trànsit',
            shadow: 'Ombra',
            eclipse: 'Eclipsi',
            occult: 'Ocult.',
            rings: 'Anells',
            titan: 'Tità',
            edgeOn: 'De cantell'
        },
        en: {
            grsVisible: 'GRS visible',
            grsHidden: 'GRS hidden',
            transit: 'Transit',
            shadow: 'Shadow',
            eclipse: 'Eclipse',
            occult: 'Occult.',
            rings: 'Rings',
            titan: 'Titan',
            edgeOn: 'Edge-on'
        }
    };

    const THUMB_MOON_NAMES = {
        es: { io: 'Ío', europa: 'Europa', ganymede: 'Ganimedes', callisto: 'Calisto', titan: 'Titán' },
        ca: { io: 'Io', europa: 'Europa', ganymede: 'Ganimedes', callisto: 'Cal·listo', titan: 'Tità' },
        en: { io: 'Io', europa: 'Europa', ganymede: 'Ganymede', callisto: 'Callisto', titan: 'Titan' }
    };

    function formatSummary(state, lang = 'es') {
        if (!state) return '';
        const l = THUMB_LABELS[lang] || THUMB_LABELS.es;
        const mn = THUMB_MOON_NAMES[lang] || THUMB_MOON_NAMES.es;
        if (state.planet === 'Jupiter') {
            const parts = [`Ø ${state.diamArcsec.toFixed(1)}"`];
            parts.push(state.grs && state.grs.visible ? l.grsVisible : l.grsHidden);
            const active = (state.moons || []).filter(m => m.hasShadow || m.isTransit || m.isEclipsed || m.isOcculted);
            if (active.length > 0) {
                const m = active[0];
                const mName = mn[m.id] || m.name;
                if (m.hasShadow) parts.push(`${l.shadow}: ${mName}`);
                else if (m.isTransit) parts.push(`${l.transit}: ${mName}`);
                else if (m.isEclipsed) parts.push(`${l.eclipse}: ${mName}`);
                else if (m.isOcculted) parts.push(`${l.occult}: ${mName}`);
            }
            return parts.join(' · ');
        }
        if (state.planet === 'Saturn') {
            const tilt = state.ringTiltDeg;
            const tiltStr = Math.abs(tilt) < 1.0
                ? `${l.edgeOn} (${tilt.toFixed(1)}°)`
                : `B = ${tilt >= 0 ? '+' : ''}${tilt.toFixed(1)}°`;
            return `Ø ${state.diamArcsec.toFixed(1)}" · ${l.rings} ${state.ringMajorArcsec.toFixed(1)}" · ${tiltStr}`;
        }
        return '';
    }

    function drawJupiterDiscThumb(ctx, cx, cy, rx, ry, st) {
        ctx.save();
        ctx.beginPath();
        ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
        ctx.clip();

        // Gradiente polar/ecuatorial base
        const bg = ctx.createLinearGradient(cx, cy - ry, cx, cy + ry);
        bg.addColorStop(0.00, '#968773');
        bg.addColorStop(0.18, '#cbb89c');
        bg.addColorStop(0.32, '#a87d56'); // NEB
        bg.addColorStop(0.46, '#ede2cf'); // EZ
        bg.addColorStop(0.56, '#ede2cf');
        bg.addColorStop(0.68, '#9f6c47'); // SEB
        bg.addColorStop(0.84, '#d3c2a6');
        bg.addColorStop(1.00, '#8d8070');
        ctx.fillStyle = bg;
        ctx.fillRect(cx - rx - 1, cy - ry - 1, rx * 2 + 2, ry * 2 + 2);

        // Sombreado de bandas finas
        ctx.fillStyle = 'rgba(104, 66, 39, 0.24)';
        ctx.fillRect(cx - rx, cy - ry * 0.42, rx * 2, ry * 0.14);
        ctx.fillRect(cx - rx, cy + ry * 0.24, rx * 2, ry * 0.16);
        ctx.fillStyle = 'rgba(72, 48, 32, 0.18)';
        ctx.fillRect(cx - rx, cy - ry * 0.72, rx * 2, ry * 0.08);
        ctx.fillRect(cx - rx, cy + ry * 0.56, rx * 2, ry * 0.07);

        // Gran Mancha Roja (latitud ~ -22° S -> abajo en vista N↑)
        if (st.grs && st.grs.visible) {
            const gx = cx + st.grs.x * rx;
            const gy = cy - st.grs.y * ry / st.oblateness;
            const grx = Math.max(2.6, rx * 0.20);
            const gry = Math.max(1.5, ry * 0.11);
            ctx.beginPath();
            ctx.ellipse(gx, gy, grx, gry, 0, 0, Math.PI * 2);
            ctx.fillStyle = '#c85a3a';
            ctx.fill();
            ctx.beginPath();
            ctx.ellipse(gx, gy, grx * 0.62, gry * 0.55, 0, 0, Math.PI * 2);
            ctx.fillStyle = '#e07a52';
            ctx.fill();
        }

        // Sombras de lunas galileanas sobre el disco
        (st.moons || []).forEach(m => {
            if (!m.shadow) return;
            const sx = cx + m.shadow.x * rx;
            const sy = cy - m.shadow.y * ry / st.oblateness;
            ctx.beginPath();
            ctx.arc(sx, sy, Math.max(1.5, rx * 0.085), 0, Math.PI * 2);
            ctx.fillStyle = '#04060b';
            ctx.fill();
        });

        // Oscurecimiento al limbo
        const limb = ctx.createRadialGradient(cx - rx * 0.12, cy - ry * 0.1, rx * 0.25, cx, cy, rx * 1.05);
        limb.addColorStop(0.0, 'rgba(0, 0, 0, 0)');
        limb.addColorStop(0.75, 'rgba(0, 0, 0, 0.10)');
        limb.addColorStop(1.0, 'rgba(3, 5, 12, 0.62)');
        ctx.fillStyle = limb;
        ctx.fillRect(cx - rx - 1, cy - ry - 1, rx * 2 + 2, ry * 2 + 2);

        ctx.restore();
    }

    function drawSaturnRingHalfThumb(ctx, cx, cy, rx, sinB, frontHalf, st) {
        const rings = st.rings || SATURN_RINGS;
        const absSin = Math.max(0.03, Math.abs(sinB));
        const frontStart = sinB < 0 ? Math.PI : 0;
        const startA = frontHalf ? frontStart : ((frontStart + Math.PI) % (Math.PI * 2));
        const endA = startA + Math.PI;
        const bands = [
            { rIn: rings.aInner, rOut: rings.aOuter, color: 'rgba(216, 200, 170, 0.62)' },
            { rIn: rings.bInner, rOut: rings.bOuter, color: 'rgba(239, 224, 192, 0.88)' },
            { rIn: rings.cInner, rOut: rings.bInner, color: 'rgba(182, 166, 138, 0.26)' }
        ];
        bands.forEach(b => {
            const outerX = rx * b.rOut;
            const outerY = outerX * absSin;
            const innerX = rx * b.rIn;
            const innerY = innerX * absSin;
            ctx.save();
            ctx.beginPath();
            ctx.ellipse(cx, cy, outerX, outerY, 0, startA, endA, false);
            ctx.ellipse(cx, cy, innerX, innerY, 0, endA, startA, true);
            ctx.closePath();
            ctx.fillStyle = b.color;
            ctx.fill('evenodd');
            ctx.restore();
        });
        // División de Cassini oscura sobre la mitad del anillo
        const cInX = rx * rings.bOuter;
        const cOutX = rx * rings.cassiniOuter;
        ctx.save();
        ctx.beginPath();
        ctx.ellipse(cx, cy, cOutX, cOutX * absSin, 0, startA, endA, false);
        ctx.ellipse(cx, cy, cInX, cInX * absSin, 0, endA, startA, true);
        ctx.closePath();
        ctx.fillStyle = 'rgba(3, 5, 12, 0.82)';
        ctx.fill('evenodd');
        ctx.restore();
    }

    function drawSaturnDiscThumb(ctx, cx, cy, rx, ry, st) {
        ctx.save();
        ctx.beginPath();
        ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
        ctx.clip();

        const bg = ctx.createLinearGradient(cx, cy - ry, cx, cy + ry);
        bg.addColorStop(0.00, '#9e9278');
        bg.addColorStop(0.24, '#cfc098');
        bg.addColorStop(0.45, '#e8d8b0');
        bg.addColorStop(0.60, '#d8c394');
        bg.addColorStop(0.80, '#b9a67d');
        bg.addColorStop(1.00, '#8d816a');
        ctx.fillStyle = bg;
        ctx.fillRect(cx - rx - 1, cy - ry - 1, rx * 2 + 2, ry * 2 + 2);

        // Bandas suaves ecuatoriales
        ctx.fillStyle = 'rgba(130, 108, 72, 0.16)';
        ctx.fillRect(cx - rx, cy - ry * 0.28, rx * 2, ry * 0.14);
        ctx.fillRect(cx - rx, cy + ry * 0.18, rx * 2, ry * 0.12);

        // Sombra suave del anillo sobre el globo cuando hay inclinación perceptible
        const bDeg = st.ringTiltDeg || 0;
        if (Math.abs(bDeg) > 1.5) {
            const shadowY = bDeg > 0 ? cy + ry * 0.18 : cy - ry * 0.18;
            ctx.fillStyle = 'rgba(10, 10, 14, 0.22)';
            ctx.beginPath();
            ctx.ellipse(cx, shadowY, rx * 1.1, ry * 0.08, 0, 0, Math.PI * 2);
            ctx.fill();
        }

        const limb = ctx.createRadialGradient(cx - rx * 0.15, cy - ry * 0.15, rx * 0.22, cx, cy, rx * 1.05);
        limb.addColorStop(0.0, 'rgba(0,0,0,0)');
        limb.addColorStop(0.75, 'rgba(0,0,0,0.09)');
        limb.addColorStop(1.0, 'rgba(3,5,12,0.58)');
        ctx.fillStyle = limb;
        ctx.fillRect(cx - rx - 1, cy - ry - 1, rx * 2 + 2, ry * 2 + 2);
        ctx.restore();
    }

    /**
     * Dibuja una miniatura telescópica HiDPI reutilizable de Júpiter o Saturno.
     * Devuelve { state, summary } para mostrar la ficha resumida sin recalcular.
     */
    function renderThumbnail(canvas, planet, dateObj, observer = null, options = {}) {
        if (!canvas || !canvas.getContext) return null;
        const isSaturn = String(planet || '').toLowerCase().startsWith('sat');
        const lang = options.lang || 'es';
        const d = dateObj instanceof Date ? dateObj : new Date(dateObj || Date.now());
        const st = isSaturn
            ? computeSaturnState(d, observer)
            : computeJupiterState(d, observer, options);

        const cssW = Math.max(120, Number(options.width || canvas.getAttribute('width') || canvas.clientWidth || 240));
        const cssH = Math.max(60, Number(options.height || canvas.getAttribute('height') || canvas.clientHeight || 96));
        const dpr = Math.min(2, (global && global.devicePixelRatio) ? global.devicePixelRatio : 1);
        const targetW = Math.round(cssW * dpr);
        const targetH = Math.round(cssH * dpr);
        if (canvas.width !== targetW || canvas.height !== targetH) {
            canvas.width = targetW;
            canvas.height = targetH;
        }
        canvas.style.width = `${cssW}px`;
        canvas.style.height = `${cssH}px`;

        const ctx = canvas.getContext('2d');
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

        // Fondo espacial
        const bgGrad = ctx.createRadialGradient(cssW / 2, cssH / 2, 4, cssW / 2, cssH / 2, Math.max(cssW, cssH) * 0.65);
        bgGrad.addColorStop(0, '#0a1020');
        bgGrad.addColorStop(1, '#03050c');
        ctx.fillStyle = bgGrad;
        ctx.fillRect(0, 0, cssW, cssH);

        const cx = cssW / 2;
        const cy = cssH / 2;

        // Línea guía ecuatorial muy sutil
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(8, cy);
        ctx.lineTo(cssW - 8, cy);
        ctx.stroke();

        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';

        if (!isSaturn) {
            const rx = Math.max(11, Math.min(cssH * 0.24, cssW * 0.095));
            const ry = rx * st.oblateness;
            const maxSpan = (cssW / 2) - 14;
            const mapX = (xRj) => {
                if (Math.abs(xRj) <= 1.0) return cx + xRj * rx;
                const sign = xRj >= 0 ? 1 : -1;
                const frac = Math.min(1, (Math.abs(xRj) - 1.0) / 26.2);
                return cx + sign * (rx + 4 + frac * Math.max(12, maxSpan - rx - 4));
            };
            const mapY = (yRj) => cy - Math.max(-rx * 1.15, Math.min(rx * 1.15, yRj * rx * 0.95));

            const drawMoon = (m) => {
                const mx = mapX(m.x);
                const my = mapY(m.y);
                const dotR = Math.max(1.8, Math.min(3.4, rx * m.rFrac * 2.1));
                ctx.save();
                ctx.globalAlpha = m.isEclipsed ? 0.30 : (m.isOcculted ? 0.0 : 1.0);
                if (!m.isOcculted) {
                    ctx.beginPath();
                    ctx.arc(mx, my, dotR, 0, Math.PI * 2);
                    ctx.fillStyle = m.isTransit ? '#ffffff' : m.color;
                    ctx.fill();
                    if (m.isTransit) {
                        ctx.strokeStyle = 'rgba(0, 0, 0, 0.55)';
                        ctx.lineWidth = 0.8;
                        ctx.stroke();
                    }
                    // Etiqueta romana (I–IV) alternando arriba/abajo para evitar solapes
                    const labelAbove = (m.short === 'I' || m.short === 'III');
                    const ly = labelAbove ? Math.max(9, my - rx * 0.42 - 6) : Math.min(cssH - 9, my + rx * 0.42 + 7);
                    ctx.font = '600 8.5px "JetBrains Mono", monospace';
                    ctx.fillStyle = m.isEclipsed ? 'rgba(248, 113, 113, 0.85)' : 'rgba(226, 232, 240, 0.88)';
                    ctx.fillText(m.short, mx, ly);
                }
                ctx.restore();
            };

            const backMoons = st.moons.filter(m => m.z < 0).sort((a, b) => a.z - b.z);
            const frontMoons = st.moons.filter(m => m.z >= 0).sort((a, b) => a.z - b.z);
            backMoons.forEach(drawMoon);
            drawJupiterDiscThumb(ctx, cx, cy, rx, ry, st);
            frontMoons.forEach(drawMoon);
        } else {
            const rx = Math.max(11, Math.min(cssH * 0.25, cssW * 0.145));
            const ry = rx * st.oblateness;
            const sinB = Math.sin(st.ringTiltDeg * RAD);
            const pxPerRs = rx;
            const maxX = cssW - 10;
            const minX = 10;

            const drawSaturnMoon = (m) => {
                const rawX = cx + m.x * pxPerRs;
                const rawY = cy - m.y * pxPerRs;
                const outLeft = rawX < minX;
                const outRight = rawX > maxX;
                if (m.isOcculted) return;
                if (outLeft || outRight) {
                    if (m.id === 'titan') {
                        const l = THUMB_LABELS[lang] || THUMB_LABELS.es;
                        ctx.font = '600 8.5px "Outfit", sans-serif';
                        ctx.fillStyle = 'rgba(245, 158, 11, 0.9)';
                        ctx.textAlign = outLeft ? 'left' : 'right';
                        ctx.fillText(outLeft ? `← ${l.titan}` : `${l.titan} →`, outLeft ? 6 : cssW - 6, 11);
                        ctx.textAlign = 'center';
                    }
                    return;
                }
                const dotR = m.id === 'titan' ? 2.6 : 1.6;
                ctx.beginPath();
                ctx.arc(rawX, Math.max(6, Math.min(cssH - 6, rawY)), dotR, 0, Math.PI * 2);
                ctx.fillStyle = m.color;
                ctx.fill();
                if (m.id === 'titan') {
                    const l = THUMB_LABELS[lang] || THUMB_LABELS.es;
                    ctx.font = '600 8.5px "Outfit", sans-serif';
                    ctx.fillStyle = 'rgba(245, 158, 11, 0.92)';
                    const ly = rawY > cy ? Math.min(cssH - 8, rawY + 9) : Math.max(9, rawY - 9);
                    ctx.fillText(l.titan, rawX, ly);
                }
            };

            const backMoons = st.moons.filter(m => m.z < 0).sort((a, b) => a.z - b.z);
            const frontMoons = st.moons.filter(m => m.z >= 0).sort((a, b) => a.z - b.z);

            backMoons.forEach(drawSaturnMoon);
            drawSaturnRingHalfThumb(ctx, cx, cy, rx, sinB, false, st);

            // Sombra del planeta sobre la parte posterior de los anillos
            ctx.save();
            ctx.beginPath();
            const outerX = rx * SATURN_RINGS.aOuter;
            const outerY = outerX * Math.max(0.03, Math.abs(sinB));
            const backStart = sinB < 0 ? 0 : Math.PI;
            ctx.ellipse(cx, cy, outerX, outerY, 0, backStart, backStart + Math.PI);
            ctx.clip();
            const shSide = st.elongSign >= 0 ? 1 : -1;
            ctx.fillStyle = 'rgba(3, 5, 12, 0.72)';
            ctx.beginPath();
            ctx.ellipse(cx + shSide * rx * 0.14, cy, rx * 0.96, ry * 1.12, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();

            drawSaturnDiscThumb(ctx, cx, cy, rx, ry, st);
            drawSaturnRingHalfThumb(ctx, cx, cy, rx, sinB, true, st);
            frontMoons.forEach(drawSaturnMoon);
        }

        // Indicador discreto de orientación N↑ en esquina superior izquierda
        ctx.font = '600 8px "JetBrains Mono", monospace';
        ctx.fillStyle = 'rgba(148, 163, 184, 0.55)';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        ctx.fillText('N↑', 5, 4);

        return { state: st, summary: formatSummary(st, lang) };
    }

    const api = {
        JUPITER_OBLATENESS,
        SATURN_OBLATENESS,
        SATURN_RINGS,
        JUPITER_MOONS_META,
        SATURN_MOONS_META,
        getDefaultGrsLonSys2,
        computeJupiterState,
        computeSaturnState,
        scanJupiterEvents,
        formatSummary,
        renderThumbnail
    };

    if (global) {
        global.CosmosPlanetary = api;
    }
    if (typeof module !== 'undefined' && module.exports) {
        module.exports = api;
    }
})(typeof window !== 'undefined' ? window : globalThis);
