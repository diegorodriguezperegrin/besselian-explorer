/* =========================================================================
   COSMOS MATARÓ - MOTOR DE EFEMÉRIDES DEL SISTEMA SOLAR (solar_system_ephemeris.js)
   Cálculo heliocéntrico y geocéntrico (eclíptica y ecuatorial J2000) para:
     - Sol + 8 planetas mayores (elementos seculares JPL J2000)
     - 5 planetas enanos, 8 asteroides/NEOs, 8 cometas, 2 interestelares, 5 sondas
     - Lunas principales (Luna, 4 galileanas, Titán)
     - Solver Kepleriano unificado: elíptico, casi-parabólico (Barker) e hiperbólico
   Módulo clásico IIFE compatible con file:///, servidor local y GitHub Pages.
   ========================================================================= */
(function (global) {
  'use strict';

  const RAD = Math.PI / 180;
  const DEG = 180 / Math.PI;
  const AU_KM = 149597870.7;
  const K_GAUSS = 0.01720209895;          // rad / día (sqrt(GM_sun) en UA^(3/2)/día)
  const EARTH_MEAN_VEL_KMS = 29.7846918;  // km/s a 1 UA circular
  const LIGHT_TIME_MIN_PER_AU = 8.316746397; // min / UA
  const J2000_JD = 2451545.0;
  const JD_2027_01_01 = 2461406.5;

  function norm360(deg) {
    let x = deg % 360;
    if (x < 0) x += 360;
    return x;
  }

  function norm180(deg) {
    const x = norm360(deg);
    return x > 180 ? x - 360 : x;
  }

  function normPi(rad) {
    let x = (rad + Math.PI) % (2 * Math.PI);
    if (x < 0) x += 2 * Math.PI;
    return x - Math.PI;
  }

  function dateToJd(dateObj) {
    const ms = dateObj instanceof Date ? dateObj.getTime() : Number(dateObj);
    return ms / 86400000 + 2440587.5;
  }

  function jdToDate(jd) {
    return new Date((jd - 2440587.5) * 86400000);
  }

  function formatRa(deg) {
    const totalSec = Math.round((norm360(deg) / 15) * 3600);
    const h = Math.floor(totalSec / 3600) % 24;
    const m = Math.floor((totalSec % 3600) / 60);
    const s = totalSec % 60;
    return `${String(h).padStart(2, '0')}h ${String(m).padStart(2, '0')}m ${String(s).padStart(2, '0')}s`;
  }

  function formatDec(deg) {
    const sign = deg >= 0 ? '+' : '−';
    const totalArcsec = Math.round(Math.abs(deg) * 3600);
    const d = Math.floor(totalArcsec / 3600);
    const m = Math.floor((totalArcsec % 3600) / 60);
    const s = totalArcsec % 60;
    return `${sign}${String(d).padStart(2, '0')}° ${String(m).padStart(2, '0')}′ ${String(s).padStart(2, '0')}″`;
  }

  // Constelación eclíptica aproximada por longitud eclíptica geocéntrica (0–360°)
  const ZODIAC_BOUNDS = [
    [29, 'psc'], [53, 'ari'], [90, 'tau'], [118, 'gem'],
    [138, 'cnc'], [174, 'leo'], [218, 'vir'], [241, 'lib'],
    [248, 'sco'], [266, 'oph'], [299, 'sgr'], [327, 'cap'],
    [352, 'aqr'], [360, 'psc']
  ];

  function getConstellationCode(lonDeg, latDeg, raDeg, decDeg) {
    if (Math.abs(latDeg) > 12) {
      if (raDeg >= 245 && raDeg <= 278 && decDeg >= -5 && decDeg <= 30) return 'oph';
      if (raDeg >= 285 && raDeg <= 320 && decDeg <= -45) return 'pav';
      if (decDeg >= 60) return 'dra';
      if (decDeg <= -60) return 'oct';
    }
    const l = norm360(lonDeg);
    for (let i = 0; i < ZODIAC_BOUNDS.length; i++) {
      if (l < ZODIAC_BOUNDS[i][0]) return ZODIAC_BOUNDS[i][1];
    }
    return 'psc';
  }

  function eclipticToEquatorial(x, y, z, jd) {
    const T = (jd - J2000_JD) / 36525;
    const eps = (23.4392911 - 0.0130042 * T) * RAD;
    const ce = Math.cos(eps);
    const se = Math.sin(eps);
    return {
      x: x,
      y: y * ce - z * se,
      z: y * se + z * ce
    };
  }

  function equatorialRaDecToEclipticDir(raDeg, decDeg) {
    const ra = raDeg * RAD;
    const dec = decDeg * RAD;
    const ex = Math.cos(dec) * Math.cos(ra);
    const ey = Math.cos(dec) * Math.sin(ra);
    const ez = Math.sin(dec);
    const eps = 23.4392911 * RAD;
    const ce = Math.cos(eps);
    const se = Math.sin(eps);
    return {
      x: ex,
      y: ey * ce + ez * se,
      z: -ey * se + ez * ce
    };
  }

  // Solver elíptico: E - e*sin(E) = M
  function solveKeplerElliptic(Mrad, e) {
    const M = normPi(Mrad);
    let E;
    if (e > 0.8 && Math.abs(M) > 1.8) {
      E = M >= 0 ? Math.PI : -Math.PI;
    } else if (e > 0.8) {
      E = M + Math.sign(M || 1) * 0.85 * e;
    } else {
      E = M + e * Math.sin(M) * (1 + e * Math.cos(M));
    }
    for (let i = 0; i < 24; i++) {
      const f = E - e * Math.sin(E) - M;
      const fp = 1 - e * Math.cos(E);
      const dE = f / (Math.abs(fp) > 1e-12 ? fp : 1e-12);
      const clamped = Math.max(-1.0, Math.min(1.0, dE));
      E -= clamped;
      if (Math.abs(f) < 1e-11 && Math.abs(dE) < 1e-10) break;
    }
    return E;
  }

  // Solver casi-parabólico: ecuación de Barker D + D^3/3 = W
  function solveBarker(q, dtDays) {
    const W = (3 * K_GAUSS * dtDays) / (Math.SQRT2 * Math.pow(q, 1.5));
    const s = Math.cbrt(W + Math.sqrt(W * W + 1));
    const D = s - 1 / s;
    const xp = q * (1 - D * D);
    const yp = 2 * q * D;
    const r = q * (1 + D * D);
    const nu = Math.atan2(yp, xp);
    return { xp, yp, r, nu };
  }

  // Solver hiperbólico: e*sinh(H) - H = Mh
  function solveKeplerHyperbolic(Mh, e) {
    if (Math.abs(Mh) < 1e-12) return 0;
    const absM = Math.abs(Mh);
    let H = Math.sign(Mh) * Math.log((2 * absM) / e + 1.8);
    if (!Number.isFinite(H)) H = Math.sign(Mh) * 2.0;
    for (let i = 0; i < 24; i++) {
      const ch = Math.cosh(Math.min(20, Math.abs(H)));
      const sh = Math.sign(H) * Math.sinh(Math.min(20, Math.abs(H)));
      const f = e * sh - H - Mh;
      const fp = e * ch - 1;
      if (!Number.isFinite(f) || !Number.isFinite(fp) || fp <= 0) break;
      const dH = f / fp;
      H -= Math.max(-2.0, Math.min(2.0, dH));
      if (Math.abs(dH) < 1e-10) break;
    }
    return H;
  }

  function perifocalToEcliptic(xp, yp, wRad, oRad, iRad) {
    const cw = Math.cos(wRad), sw = Math.sin(wRad);
    const cO = Math.cos(oRad), sO = Math.sin(oRad);
    const cI = Math.cos(iRad), sI = Math.sin(iRad);
    const x = (cw * cO - sw * sO * cI) * xp + (-sw * cO - cw * sO * cI) * yp;
    const y = (cw * sO + sw * cO * cI) * xp + (-sw * sO + cw * cO * cI) * yp;
    const z = (sw * sI) * xp + (cw * sI) * yp;
    return { x, y, z };
  }

  // Direcciones eclípticas aproximadas de escape de sondas (calibradas a 2027-01-01)
  const V1_DIR = equatorialRaDecToEclipticDir(259.0, 12.03);
  const V2_DIR = equatorialRaDecToEclipticDir(301.75, -59.57);
  const NH_DIR = equatorialRaDecToEclipticDir(289.5, -20.22);

  /* =====================================================================
     CATÁLOGO DE CUERPOS DEL SISTEMA SOLAR
     ===================================================================== */
  const BODIES = [
    // --- ESTRELLA ---
    {
      id: 'sun', category: 'star', desig: 'G2V', symbol: '☉',
      color: '#fde047', radiusKm: 696340, axialTiltDeg: 7.25, rotPeriodHours: 609.12,
      textureKey: 'sun', H: -26.74, G: 0.15, priority: 100
    },

    // --- 8 PLANETAS MAYORES (JPL J2000 secular, idénticos a planisphere.html) ---
    {
      id: 'mercury', category: 'planet', desig: 'Sol I', symbol: '☿',
      color: '#a8a29e', radiusKm: 2439.7, axialTiltDeg: 0.03, rotPeriodHours: 1407.6,
      textureKey: 'mercury', H: -0.60, G: 0.15, priority: 90,
      orbitType: 'secular',
      el: { a: 0.38709927, da: 0.00000037, e: 0.20563593, de: 0.00001906, I: 7.00497902, dI: -0.00594749, L: 252.25032350, dL: 149472.67411175, wbar: 77.45779628, dwbar: 0.16047689, O: 48.33076593, dO: -0.12534081 }
    },
    {
      id: 'venus', category: 'planet', desig: 'Sol II', symbol: '♀',
      color: '#eab308', radiusKm: 6051.8, axialTiltDeg: 177.36, rotPeriodHours: -5832.5,
      textureKey: 'venus', H: -4.47, G: 0.15, priority: 90,
      orbitType: 'secular',
      el: { a: 0.72333566, da: 0.00000390, e: 0.00677672, de: -0.00004107, I: 3.39467605, dI: -0.00078890, L: 181.97909950, dL: 58517.81538729, wbar: 131.60246718, dwbar: 0.00268329, O: 76.67984255, dO: -0.27769418 }
    },
    {
      id: 'earth', category: 'planet', desig: 'Sol III', symbol: '⊕',
      color: '#38bdf8', radiusKm: 6371.0, axialTiltDeg: 23.439, rotPeriodHours: 23.9345,
      textureKey: 'earth', H: -3.99, G: 0.15, priority: 95,
      crossLink: 'solar-eclipse-explorer.html',
      orbitType: 'secular',
      el: { a: 1.00000261, da: 0.00000562, e: 0.01671123, de: -0.00004392, I: -0.00001531, dI: -0.01294668, L: 100.46457166, dL: 35999.37244981, wbar: 102.93768193, dwbar: 0.32327364, O: 0.0, dO: 0.0 }
    },
    {
      id: 'mars', category: 'planet', desig: 'Sol IV', symbol: '♂',
      color: '#ef4444', radiusKm: 3389.5, axialTiltDeg: 25.19, rotPeriodHours: 24.6229,
      textureKey: 'mars', H: -1.60, G: 0.15, priority: 90,
      orbitType: 'secular',
      el: { a: 1.52371034, da: 0.00001847, e: 0.09339410, de: 0.00007882, I: 1.84969142, dI: -0.00813131, L: -4.55343205, dL: 19140.30268499, wbar: -23.94362959, dwbar: 0.44441088, O: 49.55953891, dO: -0.29257343 }
    },
    {
      id: 'jupiter', category: 'planet', desig: 'Sol V', symbol: '♃',
      color: '#f59e0b', radiusKm: 69911, oblateness: 0.93513, axialTiltDeg: 3.13, rotPeriodHours: 9.925,
      textureKey: 'jupiter', H: -9.40, G: 0.15, priority: 92,
      crossLink: 'jupiter-saturn-explorer.html',
      orbitType: 'secular',
      el: { a: 5.20288700, da: -0.00011607, e: 0.04838624, de: -0.00013253, I: 1.30439695, dI: -0.00183714, L: 34.39644051, dL: 3034.74612775, wbar: 14.72847983, dwbar: 0.21252668, O: 100.47390909, dO: 0.20469106 }
    },
    {
      id: 'saturn', category: 'planet', desig: 'Sol VI', symbol: '♄',
      color: '#fde047', radiusKm: 58232, oblateness: 0.90204, axialTiltDeg: 26.73, rotPeriodHours: 10.656,
      hasRings: 'saturn', textureKey: 'saturn', H: -8.91, G: 0.15, priority: 92,
      crossLink: 'jupiter-saturn-explorer.html',
      orbitType: 'secular',
      el: { a: 9.53667594, da: -0.00125060, e: 0.05386179, de: -0.00050991, I: 2.48599187, dI: 0.00193609, L: 49.95424423, dL: 1222.49362201, wbar: 92.59887831, dwbar: -0.41897216, O: 113.66242448, dO: -0.28867794 }
    },
    {
      id: 'uranus', category: 'planet', desig: 'Sol VII', symbol: '♅',
      color: '#2dd4bf', radiusKm: 25362, oblateness: 0.977, axialTiltDeg: 97.77, rotPeriodHours: -17.24,
      hasRings: 'uranus', textureKey: 'uranus', H: -7.11, G: 0.15, priority: 88,
      orbitType: 'secular',
      el: { a: 19.18916464, da: -0.00196176, e: 0.04725744, de: -0.00004397, I: 0.77263783, dI: -0.00242939, L: 313.23810451, dL: 428.48202785, wbar: 170.95427630, dwbar: 0.40805281, O: 74.01692503, dO: 0.04240589 }
    },
    {
      id: 'neptune', category: 'planet', desig: 'Sol VIII', symbol: '♆',
      color: '#60a5fa', radiusKm: 24622, oblateness: 0.983, axialTiltDeg: 28.32, rotPeriodHours: 16.11,
      textureKey: 'neptune', H: -7.00, G: 0.15, priority: 88,
      orbitType: 'secular',
      el: { a: 30.06992276, da: 0.00026291, e: 0.00859048, de: 0.00005105, I: 1.77004347, dI: 0.00035372, L: -55.12002969, dL: 218.45945325, wbar: 44.96476227, dwbar: -0.32241464, O: 131.78422574, dO: -0.00508664 }
    },

    // --- 5 PLANETAS ENANOS ---
    {
      id: 'pluto', category: 'dwarf', desig: '134340', symbol: '♇',
      color: '#d6b49c', radiusKm: 1188.3, axialTiltDeg: 122.53, rotPeriodHours: -153.29,
      textureKey: 'pluto', H: -0.45, G: 0.15, priority: 75,
      orbitType: 'kepler',
      el: { a: 39.482, e: 0.2488, i: 17.140, om: 110.299, w: 113.763, M0: 14.53, epochJd: 2451545.0 }
    },
    {
      id: 'ceres', category: 'dwarf', desig: '1 Ceres', symbol: '⚳',
      color: '#9ca3af', radiusKm: 469.7, axialTiltDeg: 4.0, rotPeriodHours: 9.074,
      H: 3.34, G: 0.12, priority: 68,
      orbitType: 'kepler',
      el: { a: 2.7675, e: 0.07582, i: 10.593, om: 80.305, w: 73.597, M0: 95.989, epochJd: 2457000.5 }
    },
    {
      id: 'eris', category: 'dwarf', desig: '136199', symbol: '⯰',
      color: '#cbd5e1', radiusKm: 1163, axialTiltDeg: 0, rotPeriodHours: 25.9,
      H: -1.19, G: 0.15, priority: 60,
      orbitType: 'kepler',
      el: { a: 67.864, e: 0.43607, i: 44.040, om: 35.951, w: 151.639, M0: 205.989, epochJd: 2458600.5 }
    },
    {
      id: 'makemake', category: 'dwarf', desig: '136472', symbol: '⯱',
      color: '#e5a48b', radiusKm: 715, axialTiltDeg: 0, rotPeriodHours: 22.8,
      H: -0.20, G: 0.15, priority: 58,
      orbitType: 'kepler',
      el: { a: 45.430, e: 0.16126, i: 28.984, om: 79.620, w: 294.834, M0: 165.514, epochJd: 2458600.5 }
    },
    {
      id: 'haumea', category: 'dwarf', desig: '136108', symbol: '⯲',
      color: '#d4d4d8', radiusKm: 816, axialTiltDeg: 0, rotPeriodHours: 3.915,
      H: 0.23, G: 0.15, priority: 58,
      orbitType: 'kepler',
      el: { a: 43.116, e: 0.19642, i: 28.214, om: 122.167, w: 239.041, M0: 218.205, epochJd: 2458600.5 }
    },

    // --- 8 ASTEROIDES Y NEOs ---
    {
      id: 'vesta', category: 'asteroid', desig: '4 Vesta', symbol: '⚶',
      color: '#b8b2a6', radiusKm: 262.7, H: 3.20, G: 0.32, priority: 55,
      orbitType: 'kepler',
      el: { a: 2.3615, e: 0.08874, i: 7.140, om: 103.851, w: 151.198, M0: 20.864, epochJd: 2457000.5 }
    },
    {
      id: 'pallas', category: 'asteroid', desig: '2 Pallas', symbol: '⚴',
      color: '#94a3b8', radiusKm: 256, H: 4.13, G: 0.11, priority: 50,
      orbitType: 'kepler',
      el: { a: 2.7716, e: 0.2305, i: 34.841, om: 173.080, w: 310.049, M0: 78.229, epochJd: 2457000.5 }
    },
    {
      id: 'juno', category: 'asteroid', desig: '3 Juno', symbol: '⚵',
      color: '#cbd5e1', radiusKm: 123, H: 5.33, G: 0.32, priority: 48,
      orbitType: 'kepler',
      el: { a: 2.6683, e: 0.2562, i: 12.990, om: 169.851, w: 248.410, M0: 33.077, epochJd: 2457000.5 }
    },
    {
      id: 'psyche', category: 'asteroid', desig: '16 Psyche', symbol: '●',
      color: '#a1a1aa', radiusKm: 113, H: 5.90, G: 0.20, priority: 46,
      orbitType: 'kepler',
      el: { a: 2.9219, e: 0.1338, i: 3.095, om: 150.251, w: 227.992, M0: 309.61, epochJd: 2459000.5 }
    },
    {
      id: 'eros', category: 'asteroid', desig: '433 Eros', symbol: '●',
      color: '#d97706', radiusKm: 8.42, H: 10.4, G: 0.46, priority: 45,
      orbitType: 'kepler',
      el: { a: 1.4581, e: 0.2227, i: 10.829, om: 304.296, w: 178.898, M0: 320.22, epochJd: 2459000.5 }
    },
    {
      id: 'apophis', category: 'asteroid', desig: '99942 Apophis', symbol: '▲',
      color: '#fb923c', radiusKm: 0.185, H: 19.7, G: 0.24, priority: 66,
      orbitType: 'kepler',
      // Época JPL 2026-Jun-09.0 TDB (JD 2461200.5)
      el: { a: 0.92235922, e: 0.19114923, i: 3.3410, om: 203.89365, w: 126.67957, M0: 175.3304026, epochJd: 2461200.5 }
    },
    {
      id: 'bennu', category: 'asteroid', desig: '101955 Bennu', symbol: '◆',
      color: '#fbbf24', radiusKm: 0.245, H: 20.6, G: 0.15, priority: 44,
      orbitType: 'kepler',
      el: { a: 1.12639, e: 0.20374, i: 6.0349, om: 2.0609, w: 66.2231, M0: 101.704, epochJd: 2455562.5 }
    },
    {
      id: 'ryugu', category: 'asteroid', desig: '162173 Ryugu', symbol: '◆',
      color: '#f59e0b', radiusKm: 0.448, H: 19.2, G: 0.15, priority: 43,
      orbitType: 'kepler',
      el: { a: 1.18956, e: 0.19028, i: 5.8837, om: 251.617, w: 211.436, M0: 172.07, epochJd: 2458600.5 }
    },

    // --- 8 COMETAS NOTABLES ---
    {
      id: 'halley', category: 'comet', desig: '1P/Halley', symbol: '☄',
      color: '#7dd3fc', radiusKm: 5.5, H: 5.5, kMag: 10, priority: 72,
      orbitType: 'comet',
      // Próximo perihelio real JPL: 2061-07-28 (JD 2474033.0)
      el: { q: 0.585978, e: 0.967143, i: 162.263, om: 58.420, w: 111.332, tpJd: 2474033.0 }
    },
    {
      id: 'encke', category: 'comet', desig: '2P/Encke', symbol: '☄',
      color: '#38bdf8', radiusKm: 2.4, H: 10.5, kMag: 10, priority: 52,
      orbitType: 'comet',
      el: { q: 0.3359, e: 0.8483, i: 11.78, om: 334.57, w: 186.55, tpJd: 2455415.0 }
    },
    {
      id: 'churyumov', category: 'comet', desig: '67P/C–G', symbol: '☄',
      color: '#67e8f9', radiusKm: 2.0, H: 11.0, kMag: 10, priority: 52,
      orbitType: 'comet',
      el: { q: 1.2433, e: 0.6409, i: 7.04, om: 50.14, w: 12.80, tpJd: 2457247.59 }
    },
    {
      id: 'pons_brooks', category: 'comet', desig: '12P/Pons–Brooks', symbol: '☄',
      color: '#5eead4', radiusKm: 15.0, H: 5.0, kMag: 10, priority: 60,
      orbitType: 'comet',
      el: { q: 0.78107, e: 0.95466, i: 74.19, om: 255.86, w: 199.01, tpJd: 2460421.64 }
    },
    {
      id: 'tsuchinshan_atlas', category: 'comet', desig: 'C/2023 A3', symbol: '☄',
      color: '#bae6fd', radiusKm: 1.5, H: 3.8, kMag: 8, priority: 68,
      orbitType: 'comet',
      el: { q: 0.39143007, e: 1.00009537, i: 139.112109, om: 21.559479, w: 308.491765, tpJd: 2460581.2408 }
    },
    {
      id: 'neowise', category: 'comet', desig: 'C/2020 F3', symbol: '☄',
      color: '#93c5fd', radiusKm: 2.5, H: 4.5, kMag: 8, priority: 62,
      orbitType: 'comet',
      el: { q: 0.2947, e: 0.9992, i: 128.94, om: 61.01, w: 37.28, tpJd: 2459034.18 }
    },
    {
      id: 'hale_bopp', category: 'comet', desig: 'C/1995 O1', symbol: '☄',
      color: '#a5f3fc', radiusKm: 30.0, H: -1.5, kMag: 8, priority: 60,
      orbitType: 'comet',
      el: { q: 0.9141, e: 0.9951, i: 89.43, om: 282.47, w: 130.59, tpJd: 2450539.64 }
    },
    {
      id: 'atlas_g3', category: 'comet', desig: 'C/2024 G3', symbol: '☄',
      color: '#fde68a', radiusKm: 1.0, H: 4.2, kMag: 9, priority: 62,
      orbitType: 'comet',
      el: { q: 0.09349, e: 1.00001, i: 116.85, om: 220.33, w: 108.13, tpJd: 2460688.92 }
    },

    // --- 2 OBJETOS INTERESTELARES (Hiperbólicos e > 1) ---
    {
      id: 'oumuamua', category: 'interstellar', desig: '1I/2017 U1', symbol: '✦',
      color: '#f0abfc', radiusKm: 0.115, H: 22.1, G: 0.15, priority: 64,
      orbitType: 'comet',
      el: { q: 0.255912, e: 1.201134, i: 122.7417, om: 24.5969, w: 241.8105, tpJd: 2458005.99 }
    },
    {
      id: 'borisov', category: 'interstellar', desig: '2I/2019 Q4', symbol: '✦',
      color: '#e879f9', radiusKm: 0.5, H: 14.0, G: 0.15, priority: 62,
      orbitType: 'comet',
      el: { q: 2.00658, e: 3.35648, i: 44.0526, om: 308.1489, w: 209.1246, tpJd: 2458826.05 }
    },

    // --- 5 SONDAS ESPACIALES ICÓNICAS ---
    {
      id: 'voyager1', category: 'spacecraft', desig: 'NASA 1977', symbol: '✧',
      color: '#34d399', radiusKm: 0.004, priority: 64,
      orbitType: 'escape',
      escape: { refJd: JD_2027_01_01, r0: 172.81, rateAuPerDay: 3.569 / 365.25, dir: V1_DIR, vKms: 16.92 }
    },
    {
      id: 'voyager2', category: 'spacecraft', desig: 'NASA 1977', symbol: '✧',
      color: '#10b981', radiusKm: 0.004, priority: 60,
      orbitType: 'escape',
      escape: { refJd: JD_2027_01_01, r0: 144.88, rateAuPerDay: 3.219 / 365.25, dir: V2_DIR, vKms: 15.26 }
    },
    {
      id: 'newhorizons', category: 'spacecraft', desig: 'NASA 2006', symbol: '✧',
      color: '#6ee7b7', radiusKm: 0.003, priority: 58,
      orbitType: 'escape',
      escape: { refJd: JD_2027_01_01, r0: 66.42, rateAuPerDay: 2.860 / 365.25, dir: NH_DIR, vKms: 13.56 }
    },
    {
      id: 'parker', category: 'spacecraft', desig: 'NASA 2018', symbol: '✧',
      color: '#fbbf24', radiusKm: 0.003, priority: 58,
      orbitType: 'comet',
      // Órbita final pos-Venus #7 (dic 2024): q≈0.0459 AU, a≈0.388 AU, e≈0.8817
      el: { q: 0.0459, e: 0.8817, i: 3.4, om: 185.0, w: 300.0, tpJd: 2460668.99 }
    },
    {
      id: 'jwst', category: 'spacecraft', desig: 'L2 Sun–Earth', symbol: '✧',
      color: '#a7f3d0', radiusKm: 0.01, priority: 56,
      orbitType: 'l2'
    }
  ];

  const BODY_MAP = {};
  BODIES.forEach((b) => { BODY_MAP[b.id] = b; });

  function getBody(id) {
    return BODY_MAP[id] || null;
  }

  // Elementos derivados unificados (q, a, e, i, om, w, periodYears)
  function getOrbitalSummary(body, jd) {
    if (!body || body.id === 'sun' || body.orbitType === 'escape' || body.orbitType === 'l2') {
      return null;
    }
    if (body.orbitType === 'secular') {
      const T = (jd - J2000_JD) / 36525;
      const el = body.el;
      const a = el.a + el.da * T;
      const e = el.e + el.de * T;
      const i = el.I + el.dI * T;
      const om = norm360(el.O + el.dO * T);
      const wbar = norm360(el.wbar + el.dwbar * T);
      const w = norm360(wbar - om);
      const q = a * (1 - e);
      const Q = a * (1 + e);
      return { a, e, i, om, w, q, Q, periodYears: Math.pow(a, 1.5), isOpen: false };
    }
    if (body.orbitType === 'kepler') {
      const el = body.el;
      const q = el.a * (1 - el.e);
      const Q = el.a * (1 + el.e);
      return { a: el.a, e: el.e, i: el.i, om: el.om, w: el.w, q, Q, periodYears: Math.pow(el.a, 1.5), isOpen: false };
    }
    if (body.orbitType === 'comet') {
      const el = body.el;
      const q = el.q;
      const e = el.e;
      if (e < 0.9999) {
        const a = q / (1 - e);
        const Q = a * (1 + e);
        return { a, e, i: el.i, om: el.om, w: el.w, q, Q, periodYears: Math.pow(a, 1.5), isOpen: e > 0.995 || a > 120 };
      }
      const a = e > 1.0001 ? q / (e - 1) : Infinity;
      return { a, e, i: el.i, om: el.om, w: el.w, q, Q: Infinity, periodYears: null, isOpen: true };
    }
    return null;
  }

  function getHelioPosition(bodyId, jd) {
    const body = BODY_MAP[bodyId];
    if (!body || body.id === 'sun') {
      return { x: 0, y: 0, z: 0, r: 0, l: 0, b: 0, vKms: 0, trueAnomalyDeg: 0 };
    }

    if (body.orbitType === 'escape') {
      const esc = body.escape;
      const dt = jd - esc.refJd;
      const r = Math.max(1.5, esc.r0 + esc.rateAuPerDay * dt);
      const x = esc.dir.x * r;
      const y = esc.dir.y * r;
      const z = esc.dir.z * r;
      const l = norm360(Math.atan2(y, x) * DEG);
      const b = Math.asin(Math.max(-1, Math.min(1, z / r))) * DEG;
      return { x, y, z, r, l, b, vKms: esc.vKms, trueAnomalyDeg: 0 };
    }

    if (body.orbitType === 'l2') {
      const earth = getHelioPosition('earth', jd);
      const factor = 1.01003; // ~1.5M km más allá de la Tierra en dirección anti-solar
      const haloAngle = ((jd - J2000_JD) / 182.625) * 2 * Math.PI;
      const rx = earth.x / earth.r;
      const ry = earth.y / earth.r;
      // Vector tangencial en el plano eclíptico
      const tx = -ry;
      const ty = rx;
      const x = earth.x * factor + tx * 0.0028 * Math.cos(haloAngle);
      const y = earth.y * factor + ty * 0.0028 * Math.cos(haloAngle);
      const z = earth.z * factor + 0.0024 * Math.sin(haloAngle);
      const r = Math.hypot(x, y, z);
      const l = norm360(Math.atan2(y, x) * DEG);
      const b = Math.asin(Math.max(-1, Math.min(1, z / r))) * DEG;
      return { x, y, z, r, l, b, vKms: earth.vKms * 1.01, trueAnomalyDeg: earth.trueAnomalyDeg };
    }

    let xp = 0, yp = 0, r = 0, nu = 0, vKms = 0;
    let wRad = 0, oRad = 0, iRad = 0;

    if (body.orbitType === 'secular') {
      const T = (jd - J2000_JD) / 36525;
      const el = body.el;
      const a = el.a + el.da * T;
      const e = el.e + el.de * T;
      iRad = (el.I + el.dI * T) * RAD;
      const L = norm360(el.L + el.dL * T);
      const wbar = norm360(el.wbar + el.dwbar * T);
      const O = norm360(el.O + el.dO * T);
      wRad = (wbar - O) * RAD;
      oRad = O * RAD;
      const M = norm360(L - wbar) * RAD;
      const E = solveKeplerElliptic(M, e);
      xp = a * (Math.cos(E) - e);
      yp = a * Math.sqrt(1 - e * e) * Math.sin(E);
      r = Math.hypot(xp, yp);
      nu = Math.atan2(yp, xp);
      vKms = EARTH_MEAN_VEL_KMS * Math.sqrt(Math.max(0, 2 / r - 1 / a));
    } else if (body.orbitType === 'kepler') {
      const el = body.el;
      const n = K_GAUSS / Math.pow(el.a, 1.5);
      const M = el.M0 * RAD + n * (jd - el.epochJd);
      const E = solveKeplerElliptic(M, el.e);
      xp = el.a * (Math.cos(E) - el.e);
      yp = el.a * Math.sqrt(1 - el.e * el.e) * Math.sin(E);
      r = Math.hypot(xp, yp);
      nu = Math.atan2(yp, xp);
      wRad = el.w * RAD;
      oRad = el.om * RAD;
      iRad = el.i * RAD;
      vKms = EARTH_MEAN_VEL_KMS * Math.sqrt(Math.max(0, 2 / r - 1 / el.a));
    } else if (body.orbitType === 'comet') {
      const el = body.el;
      wRad = el.w * RAD;
      oRad = el.om * RAD;
      iRad = el.i * RAD;
      const dt = jd - el.tpJd;

      if (el.e < 0.9999) {
        const a = el.q / (1 - el.e);
        const n = K_GAUSS / Math.pow(a, 1.5);
        const M = n * dt;
        const E = solveKeplerElliptic(M, el.e);
        xp = a * (Math.cos(E) - el.e);
        yp = a * Math.sqrt(1 - el.e * el.e) * Math.sin(E);
        r = Math.hypot(xp, yp);
        nu = Math.atan2(yp, xp);
        vKms = EARTH_MEAN_VEL_KMS * Math.sqrt(Math.max(0, 2 / r - 1 / a));
      } else if (el.e <= 1.0001) {
        const b = solveBarker(el.q, dt);
        xp = b.xp;
        yp = b.yp;
        r = b.r;
        nu = b.nu;
        vKms = EARTH_MEAN_VEL_KMS * Math.sqrt(Math.max(0, 2 / r));
      } else {
        const a = el.q / (el.e - 1);
        const n = K_GAUSS / Math.pow(a, 1.5);
        const Mh = n * dt;
        const H = solveKeplerHyperbolic(Mh, el.e);
        const ch = Math.cosh(Math.min(20, Math.abs(H)));
        const sh = Math.sign(H) * Math.sinh(Math.min(20, Math.abs(H)));
        xp = a * (el.e - ch);
        yp = a * Math.sqrt(el.e * el.e - 1) * sh;
        r = Math.hypot(xp, yp);
        nu = Math.atan2(yp, xp);
        vKms = EARTH_MEAN_VEL_KMS * Math.sqrt(Math.max(0, 2 / r + 1 / a));
      }
    }

    const pos = perifocalToEcliptic(xp, yp, wRad, oRad, iRad);
    const l = norm360(Math.atan2(pos.y, pos.x) * DEG);
    const b = r > 1e-10 ? Math.asin(Math.max(-1, Math.min(1, pos.z / r))) * DEG : 0;
    return { x: pos.x, y: pos.y, z: pos.z, r, l, b, vKms, trueAnomalyDeg: norm360(nu * DEG) };
  }

  function estimateMagnitude(body, rAu, deltaAu, phaseRad) {
    if (body.id === 'sun') return -26.74;
    if (body.id === 'earth') return null;
    if (body.category === 'spacecraft') return null;
    if (rAu <= 1e-4 || deltaAu <= 1e-4) return null;

    if (body.category === 'comet') {
      const H = body.H != null ? body.H : 8.0;
      const k = body.kMag != null ? body.kMag : 10.0;
      return H + 5 * Math.log10(deltaAu) + k * Math.log10(rAu);
    }

    const H = body.H != null ? body.H : 15.0;
    const G = body.G != null ? body.G : 0.15;
    const tanHalf = Math.tan(Math.min(Math.PI - 0.05, Math.max(0, phaseRad)) / 2);
    const phi1 = Math.exp(-3.33 * Math.pow(tanHalf, 0.63));
    const phi2 = Math.exp(-1.87 * Math.pow(tanHalf, 1.22));
    const phaseTerm = -2.5 * Math.log10(Math.max(1e-4, (1 - G) * phi1 + G * phi2));
    return H + 5 * Math.log10(rAu * deltaAu) + phaseTerm;
  }

  function getBodyTelemetry(bodyId, jd) {
    const body = BODY_MAP[bodyId];
    if (!body) return null;
    const helio = getHelioPosition(bodyId, jd);
    const earth = getHelioPosition('earth', jd);
    const summary = getOrbitalSummary(body, jd);

    const gx = helio.x - earth.x;
    const gy = helio.y - earth.y;
    const gz = helio.z - earth.z;
    const deltaAu = bodyId === 'earth' ? 0 : Math.hypot(gx, gy, gz);
    const lightTimeMin = deltaAu * LIGHT_TIME_MIN_PER_AU;

    // Ecuatorial geocéntrica (RA/Dec)
    let raDeg = null, decDeg = null, constellationCode = null;
    if (bodyId !== 'earth' && deltaAu > 1e-9) {
      const eq = eclipticToEquatorial(gx, gy, gz, jd);
      raDeg = norm360(Math.atan2(eq.y, eq.x) * DEG);
      decDeg = Math.asin(Math.max(-1, Math.min(1, eq.z / deltaAu))) * DEG;
      const gLon = norm360(Math.atan2(gy, gx) * DEG);
      const gLat = Math.asin(Math.max(-1, Math.min(1, gz / deltaAu))) * DEG;
      constellationCode = getConstellationCode(gLon, gLat, raDeg, decDeg);
    }

    // Elongación solar (E / W) y ángulo de fase
    let elongationDeg = null;
    let elongationDir = '';
    let phaseDeg = null;
    let illumPct = null;
    let mag = null;

    if (bodyId === 'sun') {
      elongationDeg = 0;
      phaseDeg = 0;
      illumPct = 100;
      mag = -26.74;
    } else if (bodyId !== 'earth' && helio.r > 1e-6 && deltaAu > 1e-6) {
      const cosEl = ((-earth.x) * gx + (-earth.y) * gy + (-earth.z) * gz) / (earth.r * deltaAu);
      elongationDeg = Math.acos(Math.max(-1, Math.min(1, cosEl))) * DEG;
      const sunLon = norm360(Math.atan2(-earth.y, -earth.x) * DEG);
      const objLon = norm360(Math.atan2(gy, gx) * DEG);
      const diff = norm180(objLon - sunLon);
      elongationDir = diff >= 0 ? 'E' : 'W';

      const cosPh = (helio.r * helio.r + deltaAu * deltaAu - earth.r * earth.r) / (2 * helio.r * deltaAu);
      const phaseRad = Math.acos(Math.max(-1, Math.min(1, cosPh)));
      phaseDeg = phaseRad * DEG;
      illumPct = ((1 + Math.cos(phaseRad)) / 2) * 100;
      mag = estimateMagnitude(body, helio.r, deltaAu, phaseRad);
    }

    return {
      id: bodyId,
      category: body.category,
      helio,
      deltaAu,
      lightTimeMin,
      raDeg,
      decDeg,
      constellationCode,
      elongationDeg,
      elongationDir,
      phaseDeg,
      illumPct,
      mag,
      summary
    };
  }

  function sampleOrbitPoints(bodyId, jd, segments = 180) {
    const body = BODY_MAP[bodyId];
    if (!body || body.id === 'sun') return [];

    if (body.orbitType === 'escape') {
      const esc = body.escape;
      const dir = esc.dir;
      const pts = [];
      const rNow = Math.max(1.5, esc.r0 + esc.rateAuPerDay * (jd - esc.refJd));
      const rStart = 1.0;
      const rEnd = Math.max(rNow + 25, rNow * 1.18);
      const steps = 40;
      for (let k = 0; k <= steps; k++) {
        const r = rStart + (rEnd - rStart) * (k / steps);
        pts.push({ x: dir.x * r, y: dir.y * r, z: dir.z * r });
      }
      return pts;
    }

    if (body.orbitType === 'l2') {
      return [];
    }

    const s = getOrbitalSummary(body, jd);
    if (!s) return [];
    const wRad = s.w * RAD;
    const oRad = s.om * RAD;
    const iRad = s.i * RAD;
    const pts = [];

    if (!s.isOpen && s.e < 0.995 && Number.isFinite(s.a) && s.a < 150) {
      // Muestreo en anomalía excéntrica para distribuir mejor los puntos cerca del perihelio
      const bSemi = s.a * Math.sqrt(1 - s.e * s.e);
      for (let k = 0; k <= segments; k++) {
        const E = (k / segments) * 2 * Math.PI;
        const xp = s.a * (Math.cos(E) - s.e);
        const yp = bSemi * Math.sin(E);
        pts.push(perifocalToEcliptic(xp, yp, wRad, oRad, iRad));
      }
      return pts;
    }

    // Órbita abierta o de período muy largo: arco centrado en perihelio / alrededor de la época
    const maxNu = s.e > 1.0001
      ? Math.min(Math.acos(-1 / s.e) * 0.92, 2.55)
      : (s.e > 0.99 ? 2.55 : 2.75);
    const p = s.q * (1 + s.e);
    const maxR = Math.max(45, getHelioPosition(bodyId, jd).r * 1.35);
    const capR = Math.min(maxR, 140);
    for (let k = 0; k <= segments; k++) {
      const nu = -maxNu + (2 * maxNu * k) / segments;
      const denom = 1 + s.e * Math.cos(nu);
      if (denom <= 0.02) continue;
      const r = p / denom;
      if (r > capR) continue;
      const xp = r * Math.cos(nu);
      const yp = r * Math.sin(nu);
      pts.push(perifocalToEcliptic(xp, yp, wRad, oRad, iRad));
    }
    return pts;
  }

  function getOrbitNodesAndApsides(bodyId, jd) {
    const body = BODY_MAP[bodyId];
    if (!body) return null;
    const s = getOrbitalSummary(body, jd);
    if (!s) return null;
    const wRad = s.w * RAD;
    const oRad = s.om * RAD;
    const iRad = s.i * RAD;
    const p = s.q * (1 + s.e);

    const perihelion = perifocalToEcliptic(s.q, 0, wRad, oRad, iRad);
    let aphelion = null;
    if (!s.isOpen && s.e < 0.995 && Number.isFinite(s.Q) && s.Q < 150) {
      aphelion = perifocalToEcliptic(-s.Q, 0, wRad, oRad, iRad);
    }

    let ascNode = null;
    let descNode = null;
    if (s.i > 0.15) {
      const nuAsc = -wRad;
      const dAsc = 1 + s.e * Math.cos(nuAsc);
      if (dAsc > 0.02) {
        const rAsc = p / dAsc;
        if (rAsc < 150) {
          ascNode = perifocalToEcliptic(rAsc * Math.cos(nuAsc), rAsc * Math.sin(nuAsc), wRad, oRad, iRad);
        }
      }
      const nuDesc = Math.PI - wRad;
      const dDesc = 1 + s.e * Math.cos(nuDesc);
      if (dDesc > 0.02) {
        const rDesc = p / dDesc;
        if (rDesc < 150) {
          descNode = perifocalToEcliptic(rDesc * Math.cos(nuDesc), rDesc * Math.sin(nuDesc), wRad, oRad, iRad);
        }
      }
    }

    return { perihelion, aphelion, ascNode, descNode };
  }

  // Lunas principales en el plano ecuatorial/eclíptico local del planeta padre (unidades en R_planeta)
  function getMajorMoons(parentId, jd) {
    const d = jd - J2000_JD;
    if (parentId === 'earth') {
      // Longitud lunar simplificada de Meeus
      const T = d / 36525;
      const L = norm360(218.3164477 + 481267.88123421 * T);
      const Mprime = norm360(134.9633964 + 477198.8675055 * T) * RAD;
      const F = norm360(93.2720950 + 483202.0175233 * T) * RAD;
      const lon = (L + 6.289 * Math.sin(Mprime)) * RAD;
      const lat = 5.128 * Math.sin(F) * RAD;
      const ux = Math.cos(lat) * Math.cos(lon);
      const uy = Math.cos(lat) * Math.sin(lon);
      const uz = Math.sin(lat);
      const compactDist = 3.2;
      return [{
        id: 'moon', color: '#cbd5e1',
        compactDist, compactRelRadius: 0.27,
        trueDist: 60.34, trueRelRadius: 0.2727,
        dist: compactDist, relRadius: 0.27,
        ux, uy, uz,
        x: compactDist * ux, y: compactDist * uy, z: compactDist * uz
      }];
    }
    if (parentId === 'jupiter') {
      const moons = [
        { id: 'io',       color: '#facc15', compactRelRadius: 0.10,  compactDist: 1.9, trueRelRadius: 0.0255, trueDist: 5.90,  L0: 200.39, n: 203.4889538 },
        { id: 'europa',   color: '#e2e8f0', compactRelRadius: 0.085, compactDist: 2.5, trueRelRadius: 0.0218, trueDist: 9.40,  L0: 141.72, n: 101.3747235 },
        { id: 'ganymede', color: '#cbd5e1', compactRelRadius: 0.13,  compactDist: 3.3, trueRelRadius: 0.0368, trueDist: 14.97, L0: 162.87, n: 50.3176081 },
        { id: 'callisto', color: '#94a3b8', compactRelRadius: 0.12,  compactDist: 4.3, trueRelRadius: 0.0337, trueDist: 26.33, L0: 181.20, n: 21.5710715 }
      ];
      return moons.map((m) => {
        const ang = norm360(m.L0 + m.n * d) * RAD;
        const ux = Math.cos(ang);
        const uy = Math.sin(ang);
        return {
          id: m.id, color: m.color,
          compactDist: m.compactDist, compactRelRadius: m.compactRelRadius,
          trueDist: m.trueDist, trueRelRadius: m.trueRelRadius,
          dist: m.compactDist, relRadius: m.compactRelRadius,
          ux, uy, uz: 0,
          x: m.compactDist * ux, y: m.compactDist * uy, z: 0
        };
      });
    }
    if (parentId === 'saturn') {
      const ang = norm360(186.5855 + 22.5769768 * d) * RAD;
      const ux = Math.cos(ang);
      const uy = Math.sin(ang);
      const compactDist = 3.8;
      return [{
        id: 'titan', color: '#f59e0b',
        compactDist, compactRelRadius: 0.15,
        trueDist: 20.27, trueRelRadius: 0.044,
        dist: compactDist, relRadius: 0.15,
        ux, uy, uz: 0,
        x: compactDist * ux, y: compactDist * uy, z: 0
      }];
    }
    return [];
  }

  // Eventos astronómicos destacados para salto temporal instantáneo
  const EVENTS = [
    { id: 'now',               iso: null,                    focus: 'earth',             dateLabel: 'LIVE' },
    { id: 'eclipse2026',       iso: '2026-08-12T18:28:00Z',  focus: 'earth',             dateLabel: '2026-08-12' },
    { id: 'apophis2029',       iso: '2029-04-13T21:46:00Z',  focus: 'apophis',           dateLabel: '2029-04-13' },
    { id: 'halley2061',        iso: '2061-07-28T12:00:00Z',  focus: 'halley',            dateLabel: '2061-07-28' },
    { id: 'tsuchinshan2024',   iso: '2024-09-27T17:46:00Z',  focus: 'tsuchinshan_atlas', dateLabel: '2024-09-27' },
    { id: 'conjunction2020',   iso: '2020-12-21T18:20:00Z',  focus: 'jupiter',           dateLabel: '2020-12-21' },
    { id: 'oumuamua2017',      iso: '2017-09-09T12:00:00Z',  focus: 'oumuamua',          dateLabel: '2017-09-09' },
    { id: 'newhorizons2015',   iso: '2015-07-14T11:49:00Z',  focus: 'pluto',             dateLabel: '2015-07-14' }
  ];

  global.SolarSystemEphemeris = {
    AU_KM,
    J2000_JD,
    BODIES,
    EVENTS,
    getBody,
    dateToJd,
    jdToDate,
    norm360,
    norm180,
    formatRa,
    formatDec,
    getOrbitalSummary,
    getHelioPosition,
    getBodyTelemetry,
    sampleOrbitPoints,
    getOrbitNodesAndApsides,
    getMajorMoons
  };
})(window);
