/* =========================================================================
 * COSMOS MATARÓ - MOTOR ASTRONÓMICO DEL ANALEMA Y ECUACIÓN DEL TIEMPO
 * (analemma_engine.js)
 *
 * Módulo clásico (sin ES modules) compatible con <script> en file:/// y
 * GitHub Pages. Expone window.AnalemaEngine.
 *
 * Diseñado de forma modular para permitir integrar posteriormente el
 * Simulador de Sombra en el Equinoccio como modo adicional dentro de la
 * misma aplicación.
 * ========================================================================= */
(function (global) {
  'use strict';

  const RAD = Math.PI / 180;
  const DEG = 180 / Math.PI;
  const TROPICAL_YEAR_DAYS = 365.2422;
  const DEFAULT_GNOMON_HEIGHT = 1.0;
  const DEFAULT_DOME_RADIUS = 9.0;
  const SOLAR_DIAMETER_DEG = 0.533;
  const SOLAR_PARALLAX_ARCSEC = 8.794;
  // Criterio oficial IGN/USNO de orto y ocaso: borde superior del disco con refracción (34' + 16' = 50')
  const OFFICIAL_SUNRISE_ALT_DEG = -50 / 60;
  const MONTH_DAYS = Object.freeze([31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]);
  const MONTH_START_DAYS = Object.freeze([0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334]);

  const MONTH_NAMES = Object.freeze({
    es: ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'],
    ca: ['Gen', 'Feb', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Oct', 'Nov', 'Des'],
    en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
  });

  const MONTH_NAMES_FULL = Object.freeze({
    es: ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'],
    ca: ['gener', 'febrer', 'març', 'abril', 'maig', 'juny', 'juliol', 'agost', 'setembre', 'octubre', 'novembre', 'desembre'],
    en: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
  });

  const PRESETS = Object.freeze({
    earth: Object.freeze({
      id: 'earth',
      eccentricity: 0.0167086,
      obliquityDeg: 23.4393,
      sunPerihelionLonDeg: 282.9373
    }),
    obliquityOnly: Object.freeze({
      id: 'obliquityOnly',
      eccentricity: 0.0,
      obliquityDeg: 23.4393,
      sunPerihelionLonDeg: 282.9373
    }),
    eccentricityOnly: Object.freeze({
      id: 'eccentricityOnly',
      eccentricity: 0.0167086,
      obliquityDeg: 0.0,
      sunPerihelionLonDeg: 282.9373
    }),
    // Escenario orbital terrestre a +10.500 años desde J2000 (ciclos de Milankovitch / Laskar):
    // e ≈ 0.0119, ε ≈ 22.6139° (Laskar 1986 / La2004), λₚ ≈ 103.48° (perihelio en julio).
    earth12500: Object.freeze({
      id: 'earth12500',
      eccentricity: 0.0119,
      obliquityDeg: 22.6139,
      sunPerihelionLonDeg: 103.48
    })
  });

  const LOCATION_PRESETS = Object.freeze({
    mataro: Object.freeze({ id: 'mataro', lat: 41.54, lon: 2.45, tz: 1 }),
    equator: Object.freeze({ id: 'equator', lat: 0.0, lon: 0.0, tz: 0 }),
    tropic: Object.freeze({ id: 'tropic', lat: 23.44, lon: -16.25, tz: 0 }),
    polar: Object.freeze({ id: 'polar', lat: 66.56, lon: 25.72, tz: 2 }),
    buenosAires: Object.freeze({ id: 'buenosAires', lat: -34.6, lon: -58.38, tz: -3 })
  });

  function wrap360(deg) {
    const x = deg % 360;
    return x < 0 ? x + 360 : x;
  }

  function wrap180(deg) {
    const x = wrap360(deg);
    return x > 180 ? x - 360 : x;
  }

  function wrap24(h) {
    const x = h % 24;
    return x < 0 ? x + 24 : x;
  }

  function clamp(v, min, max) {
    return v < min ? min : (v > max ? max : v);
  }

  /**
   * Resuelve la ecuación de Kepler M = E - e * sin(E) por Newton-Raphson.
   * 7 iteraciones alcanzan precisión de máquina incluso para e = 0.5.
   */
  function solveKepler(meanAnomRad, eccentricity) {
    const e = clamp(eccentricity || 0, 0, 0.9);
    if (e === 0) return meanAnomRad;
    let E = meanAnomRad + e * Math.sin(meanAnomRad) * (1 + e * Math.cos(meanAnomRad));
    for (let i = 0; i < 7; i++) {
      const f = E - e * Math.sin(E) - meanAnomRad;
      const fp = 1 - e * Math.cos(E);
      E -= f / fp;
    }
    return E;
  }

  /**
   * Refracción atmosférica de Bennett (1982) en minutos de arco.
   * Devuelve 0 para alturas geométricas inferiores a -1.0°.
   */
  function computeBennettRefraction(trueAltDeg) {
    if (trueAltDeg < -1.0) return 0;
    const h = Math.max(-0.5, trueAltDeg);
    return 1.0 / Math.tan((h + 7.31 / (h + 4.4)) * RAD);
  }

  /**
   * Calcula las efemérides solares heliocéntricas/ecuatoriales para un día del año
   * y unos parámetros orbitales dados.
   * @param {number} dayOfYear Día en [0, 365) (0 = 1 de enero).
   * @param {object} params { eccentricity, obliquityDeg, sunPerihelionLonDeg }
   */
  function computeSolarEphemeris(dayOfYear, params) {
    const p = params || PRESETS.earth;
    const e = clamp(Number(p.eccentricity) || 0, 0, 0.5);
    const epsDeg = clamp(Number(p.obliquityDeg) || 0, 0, 89.0);
    const sunPeriLonDeg = wrap360(p.sunPerihelionLonDeg !== undefined ? Number(p.sunPerihelionLonDeg) : 282.9373);
    const day = ((dayOfYear % 365) + 365) % 365;

    // Longitud media del Sol (aprox. época J2000, día 0 = 1 de enero)
    const meanLonDeg = wrap360(280.46 + (360 / TROPICAL_YEAR_DAYS) * day);
    const meanAnomDeg = wrap360(meanLonDeg - sunPeriLonDeg);
    const meanAnomRad = meanAnomDeg * RAD;

    // Anomalía excéntrica y verdadera
    const E = solveKepler(meanAnomRad, e);
    const trueAnomRad = 2 * Math.atan2(
      Math.sqrt(1 + e) * Math.sin(E * 0.5),
      Math.sqrt(1 - e) * Math.cos(E * 0.5)
    );
    const trueAnomDeg = wrap360(trueAnomRad * DEG);

    // Longitud eclíptica verdadera del Sol
    const trueLonDeg = wrap360(sunPeriLonDeg + trueAnomDeg);
    const trueLonRad = trueLonDeg * RAD;
    const epsRad = epsDeg * RAD;

    // Ecuatoriales: Declinación y Ascensión Recta
    const sinDec = clamp(Math.sin(epsRad) * Math.sin(trueLonRad), -1, 1);
    const decRad = Math.asin(sinDec);
    const decDeg = decRad * DEG;
    const raDeg = wrap360(Math.atan2(Math.cos(epsRad) * Math.sin(trueLonRad), Math.cos(trueLonRad)) * DEG);

    // Descomposición aditiva exacta de la Ecuación del Tiempo (en minutos):
    // EoT = (L_m - α) = (L_m - λ) [excentricidad] + (λ - α) [oblicuidad]
    // Positiva significa que el Sol verdadero va ADELANTADO respecto al Sol medio.
    const eotEccMin = 4.0 * wrap180(meanLonDeg - trueLonDeg);
    const eotOblMin = 4.0 * wrap180(trueLonDeg - raDeg);
    const eotMin = 4.0 * wrap180(meanLonDeg - raDeg);

    // Distancia relativa Tierra-Sol en UA (r = 1 - e cos E)
    const radiusAU = 1 - e * Math.cos(E);

    return {
      dayOfYear: day,
      meanLonDeg,
      meanAnomDeg,
      trueAnomDeg,
      trueLonDeg,
      decDeg,
      decRad,
      raDeg,
      eotMin,
      eotEccMin,
      eotOblMin,
      radiusAU
    };
  }

  /**
   * Convierte (declinación, ángulo horario, latitud) a coordenadas horizontales
   * y posición 3D en la cúpula celeste (Three.js: +X Este, +Y Cenit, -Z Norte).
   */
  function equatorialToHorizontal(decRad, hourAngleRad, latRad, useRefraction, domeRadius) {
    const sinAlt = clamp(
      Math.sin(latRad) * Math.sin(decRad) + Math.cos(latRad) * Math.cos(decRad) * Math.cos(hourAngleRad),
      -1,
      1
    );
    const trueAltRad = Math.asin(sinAlt);
    const trueAltDeg = trueAltRad * DEG;

    const cosAlt = Math.max(1e-7, Math.cos(trueAltRad));
    const sinAz = -Math.sin(hourAngleRad) * Math.cos(decRad) / cosAlt;
    const cosAz = (Math.sin(decRad) * Math.cos(latRad) - Math.cos(decRad) * Math.sin(latRad) * Math.cos(hourAngleRad)) / cosAlt;
    let azimuthRad = Math.atan2(sinAz, cosAz);
    if (azimuthRad < 0) azimuthRad += 2 * Math.PI;
    const azimuthDeg = azimuthRad * DEG;

    let refractionArcmin = 0;
    let apparentAltDeg = trueAltDeg;
    if (useRefraction && trueAltDeg > -0.5) {
      refractionArcmin = computeBennettRefraction(trueAltDeg);
      apparentAltDeg = Math.min(90, trueAltDeg + refractionArcmin / 60);
    }
    const apparentAltRad = apparentAltDeg * RAD;

    const r = domeRadius || DEFAULT_DOME_RADIUS;
    const cosApp = Math.cos(apparentAltRad);
    const domePos = {
      x: r * cosApp * Math.sin(azimuthRad),
      y: r * Math.sin(apparentAltRad),
      z: -r * cosApp * Math.cos(azimuthRad)
    };

    return {
      trueAltDeg,
      trueAltRad,
      apparentAltDeg,
      apparentAltRad,
      refractionArcmin,
      azimuthDeg,
      azimuthRad,
      domePos
    };
  }

  /**
   * Calendario gregoriano con soporte real para años bisiestos.
   */
  function isLeapYear(year) {
    const y = Math.round(Number(year) || 2026);
    return (y % 4 === 0 && y % 100 !== 0) || (y % 400 === 0);
  }

  function getDaysInYear(year) {
    return isLeapYear(year) ? 366 : 365;
  }

  function getMonthDays(year) {
    return isLeapYear(year)
      ? [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]
      : MONTH_DAYS;
  }

  function getMonthStartDays(year) {
    return isLeapYear(year)
      ? [0, 31, 60, 91, 121, 152, 182, 213, 244, 274, 305, 335]
      : MONTH_START_DAYS;
  }

  /**
   * Aproximación de ΔT = TT - UT1 (en días) según Espenak & Meeus para 1900–2100.
   */
  function approxDeltaTDays(year) {
    const y = Number(year) || 2026;
    let dtSec;
    if (y >= 2005 && y <= 2050) {
      const t = y - 2000;
      dtSec = 62.92 + 0.32217 * t + 0.005589 * t * t;
    } else if (y > 2050) {
      const u = (y - 1820) / 100;
      dtSec = -20 + 32 * u * u - 0.5628 * (2150 - y);
    } else if (y >= 1986) {
      const t = y - 2000;
      dtSec = 63.86 + 0.3345 * t - 0.060374 * t * t + 0.0017275 * t * t * t;
    } else {
      const u = (y - 1950) / 100;
      dtSec = 29.07 + 41.7 * u + 30.0 * u * u;
    }
    return dtSec / 86400;
  }

  // Tabla 27.C de Meeus (Astronomical Algorithms, Cap. 27) — precisión < 1 min para 1000–3000.
  const MEEUS_27C = Object.freeze([
    [485, 324.96, 1934.136], [203, 337.23, 32964.467], [199, 342.08, 20.186],
    [182, 27.85, 445267.112], [156, 73.14, 45036.886], [136, 171.52, 22518.443],
    [77, 222.54, 65928.934], [74, 296.72, 3034.906], [70, 243.58, 9037.513],
    [58, 119.81, 33718.147], [52, 297.17, 150.678], [50, 21.02, 2281.226],
    [45, 247.54, 29929.562], [44, 325.15, 31555.956], [29, 60.93, 4443.417],
    [18, 155.12, 67555.328], [17, 288.79, 4562.452], [16, 198.04, 62894.029],
    [14, 199.76, 31436.921], [12, 95.39, 14577.848], [12, 287.11, 31931.756],
    [12, 320.81, 34777.259], [9, 227.73, 1222.114], [8, 15.45, 16859.074]
  ]);

  const _seasonCache = new Map();
  const _lonCorrCache = new Map();

  function _jdToDateUTC(jdUT) {
    return new Date((jdUT - 2440587.5) * 86400000);
  }

  function _dateToJdUT(ms) {
    return ms / 86400000 + 2440587.5;
  }

  /**
   * Calcula el instante UTC exacto de un equinoccio o solsticio (Meeus Cap. 27).
   * idx: 0 = marzo, 1 = junio, 2 = septiembre, 3 = diciembre.
   */
  function computeMeeusSeasonUTC(year, idx) {
    const y = Math.round(Number(year) || 2026);
    const Y = (y - 2000) / 1000;
    const Y2 = Y * Y, Y3 = Y2 * Y, Y4 = Y3 * Y;
    let jde0;
    if (idx === 0) jde0 = 2451623.80984 + 365242.37404 * Y + 0.05169 * Y2 - 0.00411 * Y3 - 0.00057 * Y4;
    else if (idx === 1) jde0 = 2451716.56767 + 365241.62603 * Y + 0.00325 * Y2 + 0.00888 * Y3 - 0.00030 * Y4;
    else if (idx === 2) jde0 = 2451810.21715 + 365242.01767 * Y - 0.11575 * Y2 + 0.00337 * Y3 + 0.00078 * Y4;
    else jde0 = 2451900.05952 + 365242.74049 * Y - 0.06223 * Y2 - 0.00823 * Y3 + 0.00032 * Y4;

    const T = (jde0 - 2451545.0) / 36525;
    const W = 35999.373 * T - 2.47;
    const dLambda = 1 + 0.0334 * Math.cos(W * RAD) + 0.0007 * Math.cos(2 * W * RAD);
    let S = 0;
    for (let i = 0; i < MEEUS_27C.length; i++) {
      S += MEEUS_27C[i][0] * Math.cos((MEEUS_27C[i][1] + MEEUS_27C[i][2] * T) * RAD);
    }
    const jde = jde0 + (0.00001 * S) / dLambda;
    const jdUT = jde - approxDeltaTDays(y);
    const date = _jdToDateUTC(jdUT);
    const jan1Jd = _dateToJdUT(Date.UTC(y, 0, 1, 0, 0, 0));
    const dayOfYearFloat = jdUT - jan1Jd;
    const dayOfYearInt = Math.floor(dayOfYearFloat);
    const utcHour = (dayOfYearFloat - dayOfYearInt) * 24;
    return {
      idx,
      targetLonDeg: idx * 90,
      jdUT,
      date,
      year: date.getUTCFullYear(),
      month: date.getUTCMonth(),
      day: date.getUTCDate(),
      dayOfYearFloat,
      dayOfYearInt,
      utcHour,
      utcTimeStr: formatHourShort(utcHour),
      isRealEarth: true
    };
  }

  function _getBaseApparentSun(jdUT, year) {
    const jde = jdUT + approxDeltaTDays(year);
    const T = (jde - 2451545.0) / 36525;
    const omegaDeg = 125.04452 - 1934.136261 * T;
    const omegaRad = omegaDeg * RAD;
    let trueLonDeg;
    if (global.CosmosEphemeris && typeof global.CosmosEphemeris.getSunPos === 'function') {
      trueLonDeg = global.CosmosEphemeris.getSunPos(jde).lon * DEG;
    } else {
      const L0 = wrap360(280.46646 + 36000.76983 * T);
      const M = wrap360(357.52911 + 35999.05029 * T) * RAD;
      const C = (1.914602 - 0.004817 * T) * Math.sin(M) + (0.019993 - 0.000101 * T) * Math.sin(2 * M) + 0.000289 * Math.sin(3 * M);
      trueLonDeg = wrap360(L0 + C);
    }
    const meanLonDeg = wrap360(280.46646 + 36000.76983 * T);
    const M = wrap360(357.52911 + 35999.05029 * T) * RAD;
    const dPsiDeg = -0.00478 * Math.sin(omegaRad);
    const epsDeg = (23.439291 - 0.0130042 * T) + 0.00256 * Math.cos(omegaRad);
    const appLonDeg = wrap360(trueLonDeg - 0.00569 + dPsiDeg);
    const e = 0.016708634 - 0.000042037 * T - 0.0000001267 * T * T;
    const nuRad = wrap360(trueLonDeg - (meanLonDeg - M * DEG)) * RAD;
    const radiusAU = (1.000001018 * (1 - e * e)) / (1 + e * Math.cos(nuRad));
    return { jde, T, meanLonDeg, dPsiDeg, epsDeg, appLonDeg, radiusAU };
  }

  function _getRealEarthLonCorrection(year) {
    const y = Math.round(Number(year) || 2026);
    if (_lonCorrCache.has(y)) return _lonCorrCache.get(y);
    const seasons = computeYearSeasons(y, PRESETS.earth, true);
    const r = seasons.map(s => {
      const b = _getBaseApparentSun(s.jdUT, y);
      return wrap180(s.targetLonDeg - b.appLonDeg);
    });
    const coeffs = {
      a0: (r[0] + r[1] + r[2] + r[3]) / 4,
      a1: (r[0] - r[2]) / 2,
      b1: (r[1] - r[3]) / 2,
      a2: (r[0] - r[1] + r[2] - r[3]) / 4
    };
    _lonCorrCache.set(y, coeffs);
    return coeffs;
  }

  /**
   * Efemérides solares reales de alta precisión para la Tierra (reutiliza CosmosEphemeris.getSunPos
   * + nutación/aberración + interpolante trigonométrico anclado a los 4 instantes Meeus Cap. 27
   * para garantizar δ_geo = 0° exactamente en el instante UTC mostrado).
   */
  function computeRealEarthEphemeris(jdUT, year) {
    const y = Math.round(Number(year) || _jdToDateUTC(jdUT).getUTCFullYear());
    const b = _getBaseApparentSun(jdUT, y);
    const c = _getRealEarthLonCorrection(y);
    const theta = b.appLonDeg * RAD;
    const corrDeg = c.a0 + c.a1 * Math.cos(theta) + c.b1 * Math.sin(theta) + c.a2 * Math.cos(2 * theta);
    const appLonDeg = wrap360(b.appLonDeg + corrDeg);
    const appLonRad = appLonDeg * RAD;
    const epsRad = b.epsDeg * RAD;

    const sinDec = clamp(Math.sin(epsRad) * Math.sin(appLonRad), -1, 1);
    const decRad = Math.asin(sinDec);
    const decDeg = decRad * DEG;
    const raDeg = wrap360(Math.atan2(Math.cos(epsRad) * Math.sin(appLonRad), Math.cos(appLonRad)) * DEG);

    // Ecuación del Tiempo (Meeus Ec. 28.1) con descomposición aditiva exacta
    const meanAppTerm = b.meanLonDeg - 0.0057183 + b.dPsiDeg * Math.cos(epsRad);
    const eotEccMin = 4.0 * wrap180(meanAppTerm - appLonDeg);
    const eotOblMin = 4.0 * wrap180(appLonDeg - raDeg);
    const eotMin = 4.0 * wrap180(meanAppTerm - raDeg);

    const jan1Jd = _dateToJdUT(Date.UTC(y, 0, 1, 0, 0, 0));
    const daysInY = getDaysInYear(y);
    const dayOfYear = ((jdUT - jan1Jd) % daysInY + daysInY) % daysInY;

    return {
      jdUT,
      year: y,
      dayOfYear,
      meanLonDeg: b.meanLonDeg,
      trueLonDeg: appLonDeg,
      decDeg,
      decRad,
      raDeg,
      eotMin,
      eotEccMin,
      eotOblMin,
      radiusAU: b.radiusAU
    };
  }

  /**
   * Calcula las 4 estaciones del año:
   * - Tierra real (useRealEarth = true): Meeus Cap. 27 exactos en UTC.
   * - Órbita personalizada: Newton-Raphson sobre computeSolarEphemeris (λ = 0°, 90°, 180°, 270°).
   */
  function computeYearSeasons(year, params, useRealEarth) {
    const y = Math.round(Number(year) || 2026);
    if (useRealEarth !== false) {
      if (_seasonCache.has(y)) return _seasonCache.get(y);
      const list = [0, 1, 2, 3].map(idx => computeMeeusSeasonUTC(y, idx));
      _seasonCache.set(y, list);
      return list;
    }

    const p = params || PRESETS.earth;
    const approxDays = [79, 172, 265, 355];
    return [0, 1, 2, 3].map(idx => {
      const targetLonDeg = idx * 90;
      let d = approxDays[idx];
      for (let i = 0; i < 12; i++) {
        const ep = computeSolarEphemeris(d, p);
        const diff = wrap180(targetLonDeg - ep.trueLonDeg);
        d += diff * (TROPICAL_YEAR_DAYS / 360);
        if (Math.abs(diff) < 1e-6) break;
      }
      d = ((d % 365) + 365) % 365;
      const dayOfYearInt = Math.floor(d);
      const md = dayToMonthDay(dayOfYearInt, 2026);
      return {
        idx,
        targetLonDeg,
        jdUT: null,
        date: null,
        year: y,
        month: md.month,
        day: md.day,
        dayOfYearFloat: d,
        dayOfYearInt,
        utcHour: (d - dayOfYearInt) * 24,
        utcTimeStr: formatHourShort((d - dayOfYearInt) * 24),
        isRealEarth: false
      };
    });
  }

  /**
   * Convierte (año, día del año 0-based, hora de observación) a Día Juliano UTC.
   */
  function calendarToJdUT(year, dayOfYearInt, obsHour, obs) {
    const y = Math.round(Number(year) || 2026);
    const o = obs || {};
    const lonDeg = clamp(o.lonDeg !== undefined ? Number(o.lonDeg) : 2.45, -180, 180);
    const tzOffsetHours = Number.isFinite(o.tzOffsetHours) ? Number(o.tzOffsetHours) : 1;
    const timeMode = o.timeMode === 'civil' ? 'civil' : 'mean';
    const utcHour = timeMode === 'civil' ? (obsHour - tzOffsetHours) : (obsHour - lonDeg / 15);
    const baseMs = Date.UTC(y, 0, 1 + Math.floor(dayOfYearInt), 0, 0, 0);
    return _dateToJdUT(baseMs) + utcHour / 24;
  }

  /**
   * Calcula posición en cúpula celeste, Sol medio y sombra del gnomon en el suelo.
   * Incluye paralaje diurna solar topocéntrica (8.794") antes de la refracción de Bennett.
   */
  function computeHorizontalPoint(ephem, obs) {
    const o = obs || {};
    const latDeg = clamp(o.latDeg !== undefined ? Number(o.latDeg) : 41.54, -89, 89);
    const lonDeg = clamp(o.lonDeg !== undefined ? Number(o.lonDeg) : 2.45, -180, 180);
    const tzOffsetHours = Number.isFinite(o.tzOffsetHours) ? Number(o.tzOffsetHours) : 1;
    const obsHour = Number.isFinite(o.obsHour) ? Number(o.obsHour) : 12;
    const timeMode = o.timeMode === 'civil' ? 'civil' : 'mean';
    const useRefraction = Boolean(o.refraction);
    const useParallax = o.parallax !== undefined ? Boolean(o.parallax) : Boolean(o.useRealEarth);
    const gnomonHeight = o.gnomonHeight !== undefined ? Number(o.gnomonHeight) : DEFAULT_GNOMON_HEIGHT;
    const domeRadius = o.domeRadius !== undefined ? Number(o.domeRadius) : DEFAULT_DOME_RADIUS;

    const latRad = latDeg * RAD;
    // Desplazamiento longitudinal respecto al meridiano del huso horario (minutos)
    const lonOffsetMin = timeMode === 'civil' ? (lonDeg - 15 * tzOffsetHours) * 4 : 0;
    const meanSolarHour = obsHour + lonOffsetMin / 60;
    const trueSolarHour = meanSolarHour + ephem.eotMin / 60;

    const hourAngleTrueRad = (trueSolarHour - 12) * 15 * RAD;
    const hourAngleMeanRad = (meanSolarHour - 12) * 15 * RAD;

    const trueGeo = equatorialToHorizontal(ephem.decRad, hourAngleTrueRad, latRad, false, domeRadius);
    const parallaxAltShiftDeg = useParallax ? (SOLAR_PARALLAX_ARCSEC / 3600) * Math.cos(trueGeo.trueAltRad) : 0;
    const trueAltTopoDeg = trueGeo.trueAltDeg - parallaxAltShiftDeg;
    const deltaTopoDeg = ephem.decDeg - (useParallax ? (SOLAR_PARALLAX_ARCSEC / 3600) * Math.sin(latRad) : 0);

    let refractionArcmin = 0;
    let apparentAltDeg = trueAltTopoDeg;
    if (useRefraction && trueAltTopoDeg > -0.5) {
      refractionArcmin = computeBennettRefraction(trueAltTopoDeg);
      apparentAltDeg = Math.min(90, trueAltTopoDeg + refractionArcmin / 60);
    }
    const apparentAltRad = apparentAltDeg * RAD;
    const cosApp = Math.cos(apparentAltRad);
    const domePos = {
      x: domeRadius * cosApp * Math.sin(trueGeo.azimuthRad),
      y: domeRadius * Math.sin(apparentAltRad),
      z: -domeRadius * cosApp * Math.cos(trueGeo.azimuthRad)
    };

    const meanHoriz = equatorialToHorizontal(ephem.decRad, hourAngleMeanRad, latRad, useRefraction, domeRadius);
    const meanEqHoriz = equatorialToHorizontal(0, hourAngleMeanRad, latRad, false, domeRadius);

    // Sombra gnomónica sobre plano horizontal (y = 0)
    const isSunAboveHorizon = apparentAltDeg > 0.4;
    let shadowLen = Infinity;
    let shadowX = 0;
    let shadowNorth = 0;
    let shadowZ = 0;
    let penumbraWidthMeters = 0;

    if (isSunAboveHorizon) {
      const tanAlt = Math.tan(apparentAltRad);
      shadowLen = tanAlt > 1e-5 ? gnomonHeight / tanAlt : 1000;
      shadowX = -shadowLen * Math.sin(trueGeo.azimuthRad);
      shadowNorth = -shadowLen * Math.cos(trueGeo.azimuthRad);
      shadowZ = -shadowNorth;
      penumbraWidthMeters = shadowLen * Math.tan(SOLAR_DIAMETER_DEG * RAD);
    }

    const theoEqShadowNorth = gnomonHeight * Math.tan(latRad);
    const deltaYEqMeters = isSunAboveHorizon ? (shadowNorth - theoEqShadowNorth) : 0;

    return {
      dayOfYear: ephem.dayOfYear,
      decDeg: ephem.decDeg,
      deltaTopoDeg,
      raDeg: ephem.raDeg,
      eotMin: ephem.eotMin,
      eotEccMin: ephem.eotEccMin,
      eotOblMin: ephem.eotOblMin,
      radiusAU: ephem.radiusAU,
      lonOffsetMin,
      meanSolarHour,
      trueSolarHour,
      trueAltDeg: trueAltTopoDeg,
      apparentAltDeg,
      apparentAltRad,
      refractionArcmin,
      azimuthDeg: trueGeo.azimuthDeg,
      azimuthRad: trueGeo.azimuthRad,
      domePos,
      meanDomePos: meanHoriz.domePos,
      meanEqDomePos: meanEqHoriz.domePos,
      isSunAboveHorizon,
      shadowLen,
      shadowX,
      shadowNorth,
      shadowZ,
      theoEqShadowNorth,
      deltaYEqMeters,
      penumbraWidthMeters,
      seasonIndex: getSeasonIndex(ephem.dayOfYear, ephem.year || o.year || 2026)
    };
  }

  /**
   * Calcula la serie anual completa del analema, marcadores mensuales, extremos de la EoT y estaciones reales.
   */
  function computeAnnualAnalemma(params, obs, steps) {
    const o = obs || {};
    const year = Math.round(Number(o.year) || 2026);
    const useRealEarth = Boolean(o.useRealEarth);
    const daysInYear = useRealEarth ? getDaysInYear(year) : 365;
    const n = steps || daysInYear;
    const points = new Array(n);
    let eotMinExtreme = { dayOfYear: 0, eotMin: Infinity };
    let eotMaxExtreme = { dayOfYear: 0, eotMin: -Infinity };
    let maxDec = { dayOfYear: 0, decDeg: -Infinity };
    let minDec = { dayOfYear: 0, decDeg: Infinity };
    const obsHour = Number.isFinite(o.obsHour) ? Number(o.obsHour) : 12;

    for (let i = 0; i < n; i++) {
      const day = (i / n) * daysInYear;
      const ephem = useRealEarth
        ? computeRealEarthEphemeris(calendarToJdUT(year, Math.floor(day), obsHour + (day - Math.floor(day)) * 24, o), year)
        : computeSolarEphemeris(day, params);
      const pt = computeHorizontalPoint(ephem, o);
      pt.dayOfYear = day;
      points[i] = pt;

      if (pt.eotMin < eotMinExtreme.eotMin) eotMinExtreme = { dayOfYear: day, eotMin: pt.eotMin };
      if (pt.eotMin > eotMaxExtreme.eotMin) eotMaxExtreme = { dayOfYear: day, eotMin: pt.eotMin };
      if (pt.decDeg > maxDec.decDeg) maxDec = { dayOfYear: day, decDeg: pt.decDeg };
      if (pt.decDeg < minDec.decDeg) minDec = { dayOfYear: day, decDeg: pt.decDeg };
    }

    const mStarts = useRealEarth ? getMonthStartDays(year) : MONTH_START_DAYS;
    const monthMarkers = mStarts.map((day, monthIdx) => {
      const ephem = useRealEarth
        ? computeRealEarthEphemeris(calendarToJdUT(year, day, obsHour, o), year)
        : computeSolarEphemeris(day, params);
      const pt = computeHorizontalPoint(ephem, o);
      pt.dayOfYear = day;
      pt.monthIdx = monthIdx;
      return pt;
    });

    const seasons = computeYearSeasons(year, params, useRealEarth);
    const keyDays = {
      marchEquinox: seasons[0].dayOfYearInt,
      juneSolstice: seasons[1].dayOfYearInt,
      septemberEquinox: seasons[2].dayOfYearInt,
      decemberSolstice: seasons[3].dayOfYearInt
    };

    return {
      year,
      daysInYear,
      points,
      monthMarkers,
      eotMinExtreme,
      eotMaxExtreme,
      maxDec,
      minDec,
      keyDays,
      seasons
    };
  }

  /**
   * Calcula un arco diurno sobre el horizonte para una declinación solar fija.
   */
  function computeDiurnalArc(decDeg, latDeg, useRefraction, domeRadius, stepDeg) {
    const decRad = clamp(decDeg, -89.9, 89.9) * RAD;
    const latRad = clamp(latDeg, -89, 89) * RAD;
    const step = stepDeg || 3;
    const r = domeRadius || DEFAULT_DOME_RADIUS;
    const pts = [];

    for (let hDeg = -180; hDeg <= 180; hDeg += step) {
      const hz = equatorialToHorizontal(decRad, hDeg * RAD, latRad, useRefraction, r);
      if (hz.apparentAltDeg >= -0.2) {
        pts.push(hz.domePos);
      } else if (pts.length > 0 && pts[pts.length - 1] !== null) {
        pts.push(null); // separador de segmento bajo horizonte
      }
    }
    return pts;
  }

  /**
   * Calcula el arco entre Sol medio y Sol verdadero sobre la cúpula (EoT visual).
   */
  function computeEoTArc(ephem, obs, segments) {
    const o = obs || {};
    const latDeg = clamp(o.latDeg !== undefined ? Number(o.latDeg) : 41.54, -89, 89);
    const lonDeg = clamp(o.lonDeg !== undefined ? Number(o.lonDeg) : 2.45, -180, 180);
    const tzOffsetHours = Number.isFinite(o.tzOffsetHours) ? Number(o.tzOffsetHours) : 1;
    const obsHour = Number.isFinite(o.obsHour) ? Number(o.obsHour) : 12;
    const timeMode = o.timeMode === 'civil' ? 'civil' : 'mean';
    const useRefraction = Boolean(o.refraction);
    const domeRadius = o.domeRadius !== undefined ? Number(o.domeRadius) : DEFAULT_DOME_RADIUS;
    const n = segments || 16;

    const lonOffsetMin = timeMode === 'civil' ? (lonDeg - 15 * tzOffsetHours) * 4 : 0;
    const meanSolarHour = obsHour + lonOffsetMin / 60;
    const trueSolarHour = meanSolarHour + ephem.eotMin / 60;
    const latRad = latDeg * RAD;

    const pts = [];
    for (let i = 0; i <= n; i++) {
      const f = i / n;
      const h = meanSolarHour + (trueSolarHour - meanSolarHour) * f;
      const hz = equatorialToHorizontal(ephem.decRad, (h - 12) * 15 * RAD, latRad, useRefraction, domeRadius);
      pts.push(hz.domePos);
    }
    return pts;
  }

  /**
   * Calcula la trayectoria diurna completa (0h–24h) para un día del año,
   * usando efemérides reales (CosmosEphemeris + Meeus Cap. 27) cuando obs.useRealEarth es true,
   * o keplerianas continuas para órbitas personalizadas.
   */
  function computeDiurnalPath(dayOfYear, params, obs, stepMin) {
    const o = obs || {};
    const year = Math.round(Number(o.year) || 2026);
    const useRealEarth = Boolean(o.useRealEarth);
    const dayInt = Math.floor(dayOfYear);
    const ephem = useRealEarth
      ? computeRealEarthEphemeris(calendarToJdUT(year, dayInt, 12, o), year)
      : computeSolarEphemeris(dayOfYear, params);

    const stepH = (stepMin || 3) / 60;
    const nSteps = Math.max(24, Math.round(24 / stepH));
    const points = new Array(nSteps + 1);

    const riseThresholdDeg = o.refraction ? OFFICIAL_SUNRISE_ALT_DEG : 0.0;
    let maxAltDeg = -Infinity;
    let minAltDeg = Infinity;
    let maxTrueAltDeg = -Infinity;
    let minTrueAltDeg = Infinity;
    let sunriseHour = null;
    let sunsetHour = null;
    const eqCrossingHours = [];

    for (let i = 0; i <= nSteps; i++) {
      const obsHour = (i / nSteps) * 24;
      const stepEphem = useRealEarth
        ? computeRealEarthEphemeris(calendarToJdUT(year, dayInt, obsHour, o), year)
        : computeSolarEphemeris(dayOfYear + (obsHour - 12) / 24, params);
      const pt = computeHorizontalPoint(stepEphem, Object.assign({}, o, { obsHour }));
      pt.obsHour = obsHour;
      points[i] = pt;

      if (pt.apparentAltDeg > maxAltDeg) maxAltDeg = pt.apparentAltDeg;
      if (pt.apparentAltDeg < minAltDeg) minAltDeg = pt.apparentAltDeg;
      if (pt.trueAltDeg > maxTrueAltDeg) maxTrueAltDeg = pt.trueAltDeg;
      if (pt.trueAltDeg < minTrueAltDeg) minTrueAltDeg = pt.trueAltDeg;

      if (i > 0) {
        const p0 = points[i - 1];
        const a0 = p0.trueAltDeg;
        const a1 = pt.trueAltDeg;
        if (a0 < riseThresholdDeg && a1 >= riseThresholdDeg && sunriseHour === null) {
          sunriseHour = p0.obsHour + ((riseThresholdDeg - a0) / (a1 - a0)) * (pt.obsHour - p0.obsHour);
        } else if (a0 >= riseThresholdDeg && a1 < riseThresholdDeg && sunsetHour === null) {
          sunsetHour = p0.obsHour + ((riseThresholdDeg - a0) / (a1 - a0)) * (pt.obsHour - p0.obsHour);
        }

        if (p0.isSunAboveHorizon && pt.isSunAboveHorizon) {
          const y0 = p0.deltaYEqMeters;
          const y1 = pt.deltaYEqMeters;
          if ((y0 <= 0 && y1 > 0) || (y0 >= 0 && y1 < 0)) {
            const frac = Math.abs(y1 - y0) > 1e-12 ? (-y0 / (y1 - y0)) : 0;
            eqCrossingHours.push(p0.obsHour + frac * (pt.obsHour - p0.obsHour));
          }
        }
      }
    }

    const hourMarkers = new Array(24);
    for (let h = 0; h < 24; h++) {
      const stepEphem = useRealEarth
        ? computeRealEarthEphemeris(calendarToJdUT(year, dayInt, h, o), year)
        : computeSolarEphemeris(dayOfYear + (h - 12) / 24, params);
      const mPt = computeHorizontalPoint(stepEphem, Object.assign({}, o, { obsHour: h }));
      mPt.obsHour = h;
      hourMarkers[h] = mPt;
    }

    let polarState = 'normal';
    let dayLengthHours = 0;
    if (minTrueAltDeg >= riseThresholdDeg) {
      polarState = 'midnightSun';
      dayLengthHours = 24;
      sunriseHour = null;
      sunsetHour = null;
    } else if (maxTrueAltDeg < riseThresholdDeg) {
      polarState = 'polarNight';
      dayLengthHours = 0;
      sunriseHour = null;
      sunsetHour = null;
    } else if (sunriseHour !== null && sunsetHour !== null) {
      dayLengthHours = ((sunsetHour - sunriseHour) + 24) % 24;
    }

    const lonDeg = clamp(o.lonDeg !== undefined ? Number(o.lonDeg) : 2.45, -180, 180);
    const tzOffsetHours = Number.isFinite(o.tzOffsetHours) ? Number(o.tzOffsetHours) : 1;
    const lonOffsetMin = o.timeMode === 'civil' ? (lonDeg - 15 * tzOffsetHours) * 4 : 0;
    const solarNoonHour = wrap24(12 - (ephem.eotMin + lonOffsetMin) / 60);

    const noonEphem = useRealEarth
      ? computeRealEarthEphemeris(calendarToJdUT(year, dayInt, solarNoonHour, o), year)
      : computeSolarEphemeris(dayOfYear + (solarNoonHour - 12) / 24, params);
    const noonPt = computeHorizontalPoint(noonEphem, Object.assign({}, o, { obsHour: solarNoonHour }));
    const latRad = clamp(o.latDeg !== undefined ? Number(o.latDeg) : 41.54, -89, 89) * RAD;
    const gnomonHeight = o.gnomonHeight !== undefined ? Number(o.gnomonHeight) : DEFAULT_GNOMON_HEIGHT;
    const theoEqShadowNorth = gnomonHeight * Math.tan(latRad);

    return {
      ephem,
      points,
      hourMarkers,
      sunriseHour,
      solarNoonHour,
      sunsetHour,
      dayLengthHours,
      maxAltDeg,
      polarState,
      noonShadowNorth: noonPt.isSunAboveHorizon ? noonPt.shadowNorth : theoEqShadowNorth,
      theoEqShadowNorth,
      isNearEquinox: Math.abs(ephem.decDeg) <= 1.2,
      eqCrossingHours
    };
  }

  /**
   * Calcula las curvas estacionales de sombra (solsticios y equinoccio) y las
   * líneas horarias radiales (en Hora Solar Verdadera) para un reloj de sol horizontal.
   */
  function computeSundialReferenceCurves(params, obs, stepMin) {
    const p = params || PRESETS.earth;
    const o = obs || {};
    const obliquityDeg = clamp(Number(p.obliquityDeg) || 0, 0, 89.0);
    const latDeg = clamp(o.latDeg !== undefined ? Number(o.latDeg) : 41.54, -89, 89);
    const latRad = latDeg * RAD;
    const useRefraction = Boolean(o.refraction);
    const gnomonHeight = o.gnomonHeight !== undefined ? Number(o.gnomonHeight) : DEFAULT_GNOMON_HEIGHT;
    const domeRadius = o.domeRadius !== undefined ? Number(o.domeRadius) : DEFAULT_DOME_RADIUS;
    const stepDeg = Math.max(1, (stepMin || 6) * 0.25);

    function shadowFromHoriz(hz, decDeg, hourAngleDeg) {
      const isSunAboveHorizon = hz.apparentAltDeg > 0.5;
      if (!isSunAboveHorizon) {
        return {
          decDeg,
          hourAngleDeg,
          apparentAltDeg: hz.apparentAltDeg,
          azimuthRad: hz.azimuthRad,
          isSunAboveHorizon: false,
          shadowLen: Infinity,
          shadowX: 0,
          shadowNorth: 0,
          shadowZ: 0
        };
      }
      const tanAlt = Math.tan(hz.apparentAltRad);
      const shadowLen = tanAlt > 1e-5 ? gnomonHeight / tanAlt : 1000;
      const shadowX = -shadowLen * Math.sin(hz.azimuthRad);
      const shadowNorth = -shadowLen * Math.cos(hz.azimuthRad);
      const shadowZ = -shadowNorth;
      return {
        decDeg,
        hourAngleDeg,
        apparentAltDeg: hz.apparentAltDeg,
        azimuthRad: hz.azimuthRad,
        isSunAboveHorizon: true,
        shadowLen,
        shadowX,
        shadowNorth,
        shadowZ
      };
    }

    function buildSeasonalCurve(decDeg) {
      const decRad = clamp(decDeg, -89.9, 89.9) * RAD;
      const curve = [];
      for (let hDeg = -180; hDeg <= 180; hDeg += stepDeg) {
        const hz = equatorialToHorizontal(decRad, hDeg * RAD, latRad, useRefraction, domeRadius);
        curve.push(shadowFromHoriz(hz, decDeg, hDeg));
      }
      return curve;
    }

    const seasonalGroundCurves = {
      june: buildSeasonalCurve(obliquityDeg),
      equinox: buildSeasonalCurve(0),
      december: buildSeasonalCurve(-obliquityDeg)
    };

    const hourLines = [];
    const nDec = 17;
    for (let h = 0; h < 24; h++) {
      const hDeg = (h - 12) * 15;
      const hRad = hDeg * RAD;
      const pts = [];
      if (obliquityDeg >= 0.5) {
        for (let i = 0; i < nDec; i++) {
          const decDeg = -obliquityDeg + (i / (nDec - 1)) * (2 * obliquityDeg);
          const hz = equatorialToHorizontal(decDeg * RAD, hRad, latRad, useRefraction, domeRadius);
          const s = shadowFromHoriz(hz, decDeg, hDeg);
          if (s.isSunAboveHorizon) pts.push(s);
        }
      } else {
        const hz = equatorialToHorizontal(0, hRad, latRad, useRefraction, domeRadius);
        const s = shadowFromHoriz(hz, 0, hDeg);
        if (s.isSunAboveHorizon) pts.push(s);
      }
      hourLines.push({
        trueSolarHour: h,
        isNoon: h === 12,
        points: pts
      });
    }

    return {
      seasonalGroundCurves,
      hourLines
    };
  }

  /**
   * Calcula duración del día (horas de sol), orto, mediodía solar y ocaso
   * de forma analítica usando el criterio oficial IGN/USNO (−50' = −0.8333°) con refracción.
   */
  function computeDaylightInfo(ephem, obs) {
    const o = obs || {};
    const latDeg = clamp(o.latDeg !== undefined ? Number(o.latDeg) : 41.54, -89, 89);
    const lonDeg = clamp(o.lonDeg !== undefined ? Number(o.lonDeg) : 2.45, -180, 180);
    const tzOffsetHours = Number.isFinite(o.tzOffsetHours) ? Number(o.tzOffsetHours) : 1;
    const timeMode = o.timeMode === 'civil' ? 'civil' : 'mean';
    const useRefraction = Boolean(o.refraction);
    const useParallax = o.parallax !== undefined ? Boolean(o.parallax) : Boolean(o.useRealEarth);

    const latRad = latDeg * RAD;
    const decRad = ephem.decRad !== undefined ? ephem.decRad : (ephem.decDeg * RAD);
    const parallaxDeg = useParallax ? (SOLAR_PARALLAX_ARCSEC / 3600) : 0;
    const h0Deg = Number.isFinite(o.horizonAltDeg)
      ? (Number(o.horizonAltDeg) + parallaxDeg)
      : ((useRefraction ? OFFICIAL_SUNRISE_ALT_DEG : 0.0) + parallaxDeg);
    const denom = Math.cos(latRad) * Math.cos(decRad);
    const cosH = Math.abs(denom) > 1e-9
      ? (Math.sin(h0Deg * RAD) - Math.sin(latRad) * Math.sin(decRad)) / denom
      : (Math.sin(latRad) * Math.sin(decRad) >= Math.sin(h0Deg * RAD) ? -2 : 2);

    const lonOffsetMin = timeMode === 'civil' ? (lonDeg - 15 * tzOffsetHours) * 4 : 0;
    const solarNoonHour = wrap24(12 - (ephem.eotMin + lonOffsetMin) / 60);

    if (cosH <= -1) {
      return { polarState: 'midnightSun', dayLengthHours: 24, sunriseHour: null, sunsetHour: null, solarNoonHour };
    }
    if (cosH >= 1) {
      return { polarState: 'polarNight', dayLengthHours: 0, sunriseHour: null, sunsetHour: null, solarNoonHour };
    }
    const halfDayH = (Math.acos(cosH) * DEG) / 15;
    return {
      polarState: 'normal',
      dayLengthHours: 2 * halfDayH,
      sunriseHour: wrap24(solarNoonHour - halfDayH),
      sunsetHour: wrap24(solarNoonHour + halfDayH),
      solarNoonHour
    };
  }

  /**
   * Duración de luz solar (0–24 h) para una latitud, declinación y altura crítica h0.
   */
  function daylightHoursForDeclination(latDeg, decRad, h0Deg) {
    const latRad = clamp(latDeg, -90, 90) * RAD;
    const sinH0 = Math.sin((Number(h0Deg) || 0) * RAD);
    const denom = Math.cos(latRad) * Math.cos(decRad);
    if (Math.abs(denom) <= 1e-10) {
      return (Math.sin(latRad) * Math.sin(decRad) >= sinH0) ? 24 : 0;
    }
    const cosH = (sinH0 - Math.sin(latRad) * Math.sin(decRad)) / denom;
    if (cosH <= -1) return 24;
    if (cosH >= 1) return 0;
    return (2 * Math.acos(cosH) * DEG) / 15;
  }

  /**
   * Precalcula la rejilla 2D (latitud +90°..−90° × día del año) de horas de luz
   * con refracción oficial (−0.8333°), geométrica (0°) y ganancia en minutos.
   */
  function computeDaylightGrid(annualPoints, opts) {
    const pts = annualPoints || [];
    const nx = pts.length;
    const ny = (opts && opts.ny) ? opts.ny : 181;
    const hRefr = (opts && Number.isFinite(opts.hRefr)) ? opts.hRefr : OFFICIAL_SUNRISE_ALT_DEG;
    const hGeom = (opts && Number.isFinite(opts.hGeom)) ? opts.hGeom : 0.0;
    const sinRefr = Math.sin(hRefr * RAD);
    const sinGeom = Math.sin(hGeom * RAD);

    const decRadByDay = new Float32Array(nx);
    const sinDec = new Float32Array(nx);
    const cosDec = new Float32Array(nx);
    for (let x = 0; x < nx; x++) {
      const p = pts[x];
      const dr = p.decRad !== undefined ? p.decRad : (p.decDeg * RAD);
      decRadByDay[x] = dr;
      sinDec[x] = Math.sin(dr);
      cosDec[x] = Math.cos(dr);
    }

    const refracted = new Float32Array(nx * ny);
    const geometric = new Float32Array(nx * ny);
    const deltaMin = new Float32Array(nx * ny);
    const kHour = (2 * DEG) / 15;

    for (let y = 0; y < ny; y++) {
      const latDeg = 90 - (y / (ny - 1)) * 180;
      const latRad = latDeg * RAD;
      const sinLat = Math.sin(latRad);
      const cosLat = Math.cos(latRad);
      const rowOffset = y * nx;
      for (let x = 0; x < nx; x++) {
        const denom = cosLat * cosDec[x];
        const term = sinLat * sinDec[x];
        let hR, hG;
        if (Math.abs(denom) <= 1e-10) {
          hR = term >= sinRefr ? 24 : 0;
          hG = term >= sinGeom ? 24 : 0;
        } else {
          const cR = (sinRefr - term) / denom;
          hR = cR <= -1 ? 24 : (cR >= 1 ? 0 : kHour * Math.acos(cR));
          const cG = (sinGeom - term) / denom;
          hG = cG <= -1 ? 24 : (cG >= 1 ? 0 : kHour * Math.acos(cG));
        }
        const idx = rowOffset + x;
        refracted[idx] = hR;
        geometric[idx] = hG;
        deltaMin[idx] = Math.max(0, (hR - hG) * 60);
      }
    }

    return { nx, ny, refracted, geometric, deltaMin, decRadByDay };
  }

  function formatDurationHours(hours) {
    const hClamped = clamp(Number(hours) || 0, 0, 24);
    let totalMin = Math.round(hClamped * 60);
    if (totalMin > 1440) totalMin = 1440;
    const h = Math.floor(totalMin / 60);
    const m = totalMin % 60;
    return `${h}h ${String(m).padStart(2, '0')}m`;
  }

  function formatDeltaMinutes(mins) {
    const mVal = Math.max(0, Number(mins) || 0);
    if (mVal < 0.05) return '0m';
    if (mVal < 60) {
      let wholeM = Math.floor(mVal);
      let secs = Math.round((mVal - wholeM) * 60);
      if (secs === 60) { wholeM += 1; secs = 0; }
      if (wholeM >= 60) return `+${formatDurationHours(wholeM / 60)}`;
      return `+${wholeM}m ${String(secs).padStart(2, '0')}s`;
    }
    return `+${formatDurationHours(mVal / 60)}`;
  }

  /**
   * Estación astronómica aproximada (hemisferio norte) para coloreado visual.
   * 0 = Invierno, 1 = Primavera, 2 = Verano, 3 = Otoño
   */
  function getSeasonIndex(dayOfYear, year) {
    const dim = getDaysInYear(year || 2026);
    const d = ((dayOfYear % dim) + dim) % dim;
    const shift = isLeapYear(year || 2026) ? 1 : 0;
    if (d >= 78 + shift && d < 171 + shift) return 1;
    if (d >= 171 + shift && d < 264 + shift) return 2;
    if (d >= 264 + shift && d < 354 + shift) return 3;
    return 0;
  }

  function dayToMonthDay(dayOfYear, year) {
    const y = year || 2026;
    const mDays = getMonthDays(y);
    const dim = getDaysInYear(y);
    let rem = Math.floor(((dayOfYear % dim) + dim) % dim);
    for (let m = 0; m < 12; m++) {
      if (rem < mDays[m]) {
        return { month: m, day: rem + 1 };
      }
      rem -= mDays[m];
    }
    return { month: 11, day: 31 };
  }

  function formatDateShort(dayOfYear, lang, year) {
    const l = (lang && MONTH_NAMES[lang]) ? lang : 'es';
    const { month, day } = dayToMonthDay(dayOfYear, year);
    return `${day} ${MONTH_NAMES[l][month]}`;
  }

  function formatDateLong(dayOfYear, lang, year) {
    const l = (lang && MONTH_NAMES_FULL[lang]) ? lang : 'es';
    const { month, day } = dayToMonthDay(dayOfYear, year);
    if (l === 'en') return `${MONTH_NAMES_FULL.en[month]} ${day}`;
    if (l === 'ca') {
      const mName = MONTH_NAMES_FULL.ca[month];
      const prefix = (month === 3 || month === 7 || month === 9) ? "d'" : 'de ';
      return `${day} ${prefix}${mName}`;
    }
    return `${day} de ${MONTH_NAMES_FULL.es[month]}`;
  }

  function formatHour(decimalHour) {
    let totalSec = Math.round((((decimalHour % 24) + 24) % 24) * 3600);
    if (totalSec >= 86400) totalSec = 0;
    const h = Math.floor(totalSec / 3600);
    const m = Math.floor((totalSec % 3600) / 60);
    const s = totalSec % 60;
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  function formatHourShort(decimalHour) {
    const hWrapped = ((decimalHour % 24) + 24) % 24;
    let totalMin = Math.round(hWrapped * 60);
    if (totalMin >= 1440) totalMin = 0;
    const h = Math.floor(totalMin / 60);
    const m = totalMin % 60;
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  }

  function formatEoT(eotMin) {
    const sign = eotMin >= 0 ? '+' : '−';
    const absSec = Math.round(Math.abs(eotMin) * 60);
    const m = Math.floor(absSec / 60);
    const s = absSec % 60;
    return `${sign}${m}m ${String(s).padStart(2, '0')}s`;
  }

  /**
   * Calcula la geometría 3D exacta del reloj de sol inverso de varillas (en HSV 7..17).
   * La diana central (◉) está en (0, 0, 0). Cada varilla nace en el arco semicircular
   * del lado opuesto al polo elevado (Sur en HN, Norte en HS) y asciende dentro de su
   * plano horario P_H hasta interceptar el rayo del solsticio de verano.
   */
  function computeInvertedSundial(params, obs, options) {
    const p = params || PRESETS.earth;
    const o = obs || {};
    const opt = options || {};
    const latDeg = clamp(o.latDeg !== undefined ? Number(o.latDeg) : 41.54, -85, 85);
    const phi = latDeg * RAD;
    const epsDeg = clamp(Math.abs(p.obliquityDeg !== undefined ? Number(p.obliquityDeg) : 23.4393), 0, 45);
    const epsRad = epsDeg * RAD;
    const hemi = latDeg >= 0 ? 1 : -1;
    const decSum = hemi * epsRad;
    const isIntertropical = Math.abs(latDeg) <= epsDeg + 1.0;

    // Radio del arco adaptado para que la varilla central (~12h) alcance ~6.6 m en latitudes medias
    const sumNoonAltDeg = clamp(90 - Math.max(26, Math.abs(latDeg)) + epsDeg, 15, 84);
    const arcRadius = opt.arcRadius !== undefined
      ? Number(opt.arcRadius)
      : clamp(6.6 / Math.max(1.2, Math.tan(sumNoonAltDeg * RAD)), 1.15, 2.35);

    const maxRodLen = opt.maxRodLen !== undefined ? Number(opt.maxRodLen) : 7.4;
    const rods = [];

    for (let hr = 7; hr <= 17; hr++) {
      const hourAngleDeg = (hr - 12) * 15;
      const H = hourAngleDeg * RAD;

      // Normal al plano horario P_H en Three.js (+X Este, +Y Cenit, +Z Sur)
      const nx = Math.cos(H);
      const ny = Math.cos(phi) * Math.sin(H);
      const nz = Math.sin(phi) * Math.sin(H);

      // Dirección horizontal del radio base en el semicírculo hemi*Z > 0
      let bx = -hemi * Math.sin(phi) * Math.sin(H);
      let bz = hemi * Math.cos(H);
      const bl = Math.hypot(bx, bz);
      if (bl < 1e-6) continue;
      bx /= bl;
      bz /= bl;

      const base = { x: arcRadius * bx, y: 0, z: arcRadius * bz };

      // Vector unitario de máxima pendiente dentro de P_H (n × b_hat, con y > 0)
      let dx = ny * bz;
      let dy = nz * bx - nx * bz;
      let dz = -ny * bx;
      if (dy < 0) {
        dx = -dx;
        dy = -dy;
        dz = -dz;
      }
      const dl = Math.hypot(dx, dy, dz);
      if (dl < 1e-9) continue;
      dx /= dl;
      dy /= dl;
      dz /= dl;

      // Vector solar unitario en el solsticio de verano local
      const sx = -Math.cos(decSum) * Math.sin(H);
      const sy = Math.sin(phi) * Math.sin(decSum) + Math.cos(phi) * Math.cos(decSum) * Math.cos(H);
      const sz = -Math.cos(phi) * Math.sin(decSum) + Math.sin(phi) * Math.cos(decSum) * Math.cos(H);

      // Expresión exacta en la base ortonormal (b_hat, d) de P_H
      const a = bx * sx + bz * sz;
      const c = dx * sx + dy * sy + dz * sz;
      const rawLen = (a > 0.08 && c > 0) ? (arcRadius * c / a) * 1.04 : maxRodLen;
      const length = clamp(rawLen, 0.9, maxRodLen);

      const tip = {
        x: base.x + length * dx,
        y: length * dy,
        z: base.z + length * dz
      };
      const badgeDist = Math.min(length * 0.24, 0.72);
      const badgePos = {
        x: base.x + badgeDist * dx,
        y: badgeDist * dy,
        z: base.z + badgeDist * dz
      };

      let azimuthRad = Math.atan2(bx, -bz);
      if (azimuthRad < 0) azimuthRad += 2 * Math.PI;

      rods.push({
        hour: hr,
        hourAngleDeg,
        base,
        tip,
        dir: { x: dx, y: dy, z: dz },
        length,
        badgePos,
        azimuthRad
      });
    }

    return {
      arcRadius,
      hemi,
      isIntertropical,
      rods
    };
  }

  /**
   * Proyecta las sombras exactas de todas las varillas del reloj inverso sobre y = 0
   * e identifica qué varilla cruza la diana central (0, 0).
   */
  function projectInvertedSundialShadows(sundial, pt, clipRadius) {
    if (!sundial || !sundial.rods || !pt || !pt.isSunAboveHorizon) {
      return {
        isSunAboveHorizon: false,
        activeHour: null,
        closestHour: null,
        minDistToOrigin: Infinity,
        shadows: []
      };
    }

    const altRad = pt.apparentAltRad;
    const azRad = pt.azimuthRad;
    const cosAlt = Math.cos(altRad);
    const sx = cosAlt * Math.sin(azRad);
    const sy = Math.sin(altRad);
    const sz = -cosAlt * Math.cos(azRad);

    if (sy <= 0.008) {
      return {
        isSunAboveHorizon: false,
        activeHour: null,
        closestHour: null,
        minDistToOrigin: Infinity,
        shadows: []
      };
    }

    const shadows = [];
    let closestHour = null;
    let minDistToOrigin = Infinity;

    for (let i = 0; i < sundial.rods.length; i++) {
      const rod = sundial.rods[i];
      const k = rod.tip.y / sy;
      const tipX = rod.tip.x - k * sx;
      const tipZ = rod.tip.z - k * sz;

      const vx = tipX - rod.base.x;
      const vz = tipZ - rod.base.z;
      const lenSq = vx * vx + vz * vz;
      const u = lenSq > 1e-9 ? clamp(-(rod.base.x * vx + rod.base.z * vz) / lenSq, 0, 1) : 0;
      const distToOrigin = Math.hypot(rod.base.x + u * vx, rod.base.z + u * vz);

      if (distToOrigin < minDistToOrigin) {
        minDistToOrigin = distToOrigin;
        closestHour = rod.hour;
      }

      shadows.push({
        hour: rod.hour,
        baseX: rod.base.x,
        baseZ: rod.base.z,
        tipX,
        tipZ,
        baseNorth: -rod.base.z,
        tipNorth: -tipZ,
        distToOrigin,
        hitFactor: clamp(1 - distToOrigin / 0.24, 0, 1)
      });
    }

    const activeHour = minDistToOrigin < 0.22 ? closestHour : null;

    return {
      isSunAboveHorizon: true,
      activeHour,
      closestHour,
      minDistToOrigin,
      shadows
    };
  }

  function getMonthNames(lang) {
    return (lang && MONTH_NAMES[lang]) ? MONTH_NAMES[lang] : MONTH_NAMES.es;
  }

  global.AnalemaEngine = {
    RAD,
    DEG,
    TROPICAL_YEAR_DAYS,
    DEFAULT_GNOMON_HEIGHT,
    DEFAULT_DOME_RADIUS,
    SOLAR_DIAMETER_DEG,
    SOLAR_PARALLAX_ARCSEC,
    OFFICIAL_SUNRISE_ALT_DEG,
    MONTH_DAYS,
    MONTH_START_DAYS,
    PRESETS,
    LOCATION_PRESETS,
    wrap360,
    wrap180,
    wrap24,
    clamp,
    solveKepler,
    computeBennettRefraction,
    computeSolarEphemeris,
    isLeapYear,
    getDaysInYear,
    getMonthDays,
    getMonthStartDays,
    computeMeeusSeasonUTC,
    computeYearSeasons,
    computeRealEarthEphemeris,
    calendarToJdUT,
    equatorialToHorizontal,
    computeHorizontalPoint,
    computeAnnualAnalemma,
    computeDiurnalArc,
    computeEoTArc,
    computeDiurnalPath,
    computeDaylightInfo,
    daylightHoursForDeclination,
    computeDaylightGrid,
    computeSundialReferenceCurves,
    computeInvertedSundial,
    projectInvertedSundialShadows,
    getSeasonIndex,
    dayToMonthDay,
    formatDateShort,
    formatDateLong,
    formatHour,
    formatHourShort,
    formatDurationHours,
    formatDeltaMinutes,
    formatEoT,
    getMonthNames
  };
})(typeof window !== 'undefined' ? window : globalThis);
