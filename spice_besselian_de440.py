#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
spice_besselian_de440.py
========================
Calcula elementos besselianos de eclipses solares directamente a partir de
efemérides JPL en formato SPICE SPK (.bsp) — por defecto DE440s (de440s.bsp) —
usando Skyfield + jplephem + NumPy, y los compara lado a lado con el catálogo
de 5 milenios de Espenak & Meeus (solar_eclipses_data.js).

Uso:
    python spice_besselian_de440.py
    python spice_besselian_de440.py --cat-no 9566
    python spice_besselian_de440.py --date 2026-08-12 --lat 39.9864 --lon -0.0513
    python spice_besselian_de440.py --cat-no 9566 --constants iau-lola
    python spice_besselian_de440.py --start-year 2020 --end-year 2030
    python spice_besselian_de440.py --start-year 2025 --end-year 2030 --export-json de440_eclipses.json
"""

import argparse
import json
import math
import os
import re
import sys
from typing import Dict, List, Optional, Tuple

import numpy as np
from skyfield.api import Loader
from skyfield.framelib import true_equator_and_equinox_of_date

if sys.platform == "win32":
    try:
        sys.stdout.reconfigure(encoding="utf-8")
        sys.stderr.reconfigure(encoding="utf-8")
    except Exception:
        pass

# =========================================================================
# Constantes físicas y presets de radios Sol/Luna
# =========================================================================

R_EARTH_KM = 6378.137          # Radio ecuatorial WGS84 (idéntico a besselian_engine.js)
E2_WGS84 = 0.006694385         # Excentricidad^2 WGS84 (idéntica a besselian_engine.js)
EARTH_ROT_RATE_DEG_PER_240S = 1.002737909350795  # Relación tiempo sidéreo / solar

CONSTANTS_PRESETS: Dict[str, Dict[str, float]] = {
    # Valores clásicos de Espenak & Meeus (NASA TP-2009-214174) para comparación 1:1
    "espenak": {
        "r_sun_km": 696000.0,
        "k1": 0.2724880,
        "k2": 0.2722810,
        "r_m1_km": 0.2724880 * R_EARTH_KM,
        "r_m2_km": 0.2722810 * R_EARTH_KM,
        "label": "Espenak & Meeus (R_sun=696000 km, k1=0.2724880, k2=0.2722810)",
    },
    # Convención moderna IAU 2015 + esfera media de referencia NASA LRO/LOLA
    "iau-lola": {
        "r_sun_km": 695700.0,
        "k1": 1737.4 / R_EARTH_KM,
        "k2": 1737.4 / R_EARTH_KM,
        "r_m1_km": 1737.4,
        "r_m2_km": 1737.4,
        "label": "IAU 2015 + LOLA (R_sun=695700 km, R_moon=1737.4 km)",
    },
}

# Trío Ibérico por defecto (2026, 2027, 2028) con ciudades dentro de la franja central
DEFAULT_IBERIAN_TRIO = [
    (9566, "Castellón de la Plana", 39.9864, -0.0513),
    (9568, "Tarifa", 36.0143, -5.6044),
    (9569, "Sevilla", 37.3891, -5.9845),
]


# =========================================================================
# Carga del catálogo NASA GSFC (solar_eclipses_data.js)
# =========================================================================

def load_nasa_catalog(data_path: str) -> List[Dict]:
    """Lee solar_eclipses_data.js en Python puro y devuelve una lista de diccionarios."""
    if not os.path.exists(data_path):
        raise FileNotFoundError(f"No se encontró el catálogo en: {data_path}")

    with open(data_path, "r", encoding="utf-8") as f:
        content = f.read()

    keys_match = re.search(r"const\s+NASA_SOLAR_KEYS\s*=\s*(\[.*?\]);", content, re.DOTALL)
    if not keys_match:
        raise ValueError("No se pudo localizar NASA_SOLAR_KEYS en solar_eclipses_data.js")
    keys = json.loads(keys_match.group(1))

    raw_start = content.find("const NASA_SOLAR_RAW = ")
    if raw_start == -1:
        raise ValueError("No se pudo localizar NASA_SOLAR_RAW en solar_eclipses_data.js")
    arr_start = content.find("[", raw_start)
    arr_end = content.find("];", arr_start)
    if arr_start == -1 or arr_end == -1:
        raise ValueError("No se pudo delimitar el array JSON de NASA_SOLAR_RAW")

    raw_rows = json.loads(content[arr_start : arr_end + 1])

    catalog: List[Dict] = []
    for row in raw_rows:
        catalog.append(dict(zip(keys, row)))
    return catalog


# =========================================================================
# Carga y verificación de cobertura del kernel SPICE (.bsp)
# =========================================================================

def get_kernel_coverage_jd(eph) -> Tuple[float, float]:
    """Obtiene el intervalo común [start_jd, end_jd] cubierto por Tierra, Luna y Sol."""
    spk = getattr(eph, "spk", None)
    if spk is None or not getattr(spk, "segments", None):
        return (-1e12, 1e12)

    # Códigos NAIF relevantes: Sol (10), Tierra-Luna baricentro (3), Tierra (399), Luna (301)
    needed_targets = {3, 10, 301, 399}
    starts: List[float] = []
    ends: List[float] = []
    for seg in spk.segments:
        if seg.target in needed_targets:
            starts.append(float(seg.start_jd))
            ends.append(float(seg.end_jd))

    if not starts:
        starts = [float(seg.start_jd) for seg in spk.segments]
        ends = [float(seg.end_jd) for seg in spk.segments]

    return (max(starts), min(ends))


def load_spice_kernel(kernel_name: str, cache_dir: str):
    """Carga el timescale y el kernel SPICE (.bsp) en ephemeris_cache/."""
    os.makedirs(cache_dir, exist_ok=True)
    loader = Loader(cache_dir)
    ts = loader.timescale()
    eph = loader(kernel_name)
    start_jd, end_jd = get_kernel_coverage_jd(eph)
    return ts, eph, (start_jd, end_jd)


def check_eclipse_coverage(ts, eclipse: Dict, coverage_jd: Tuple[float, float], kernel_name: str) -> None:
    """Comprueba que el eclipse caiga dentro del rango temporal del kernel SPICE."""
    t0_obj = ts.tt(int(eclipse["year"]), int(eclipse["month"]), int(eclipse["day"]), float(eclipse["t0"]), 0, 0)
    jd_min = t0_obj.tt + (float(eclipse.get("tmin", -3.0)) - 0.5) / 24.0
    jd_max = t0_obj.tt + (float(eclipse.get("tmax", 3.0)) + 0.5) / 24.0
    cov_start, cov_end = coverage_jd
    if jd_min < cov_start or jd_max > cov_end:
        t_start = ts.tt_jd(cov_start).tt_strftime("%Y-%m-%d")
        t_end = ts.tt_jd(cov_end).tt_strftime("%Y-%m-%d")
        raise ValueError(
            f"El eclipse #{eclipse['cat_no']} ({eclipse['year']:04d}-{eclipse['month']:02d}-{eclipse['day']:02d}) "
            f"queda fuera de la cobertura de '{kernel_name}' ({t_start} a {t_end}). "
            f"Usa '--kernel de440.bsp' (1550-2650) o '--kernel de441.bsp' (-13200 a +17191)."
        )


# =========================================================================
# Cálculo de elementos besselianos desde SPICE (.bsp)
# =========================================================================

def _fit_ascending_poly(t_samples: np.ndarray, values: np.ndarray, degree: int) -> Tuple[np.ndarray, float]:
    """Ajusta un polinomio de grado `degree` y devuelve coeficientes [c0, c1, ...] y residuo máximo."""
    coeffs_desc = np.polyfit(t_samples, values, degree)
    fitted = np.polyval(coeffs_desc, t_samples)
    max_res = float(np.max(np.abs(values - fitted)))
    coeffs_asc = coeffs_desc[::-1]
    return coeffs_asc, max_res


def compute_besselian_from_spice(
    eclipse: Dict,
    eph,
    ts,
    constants: Dict[str, float],
) -> Dict:
    """Calcula los elementos besselianos completos a partir de un kernel SPICE (.bsp)."""
    year = int(eclipse["year"])
    month = int(eclipse["month"])
    day = int(eclipse["day"])
    t0_hour = float(eclipse["t0"])
    t_min_bound = float(eclipse.get("tmin", -3.0))
    t_max_bound = float(eclipse.get("tmax", 3.0))
    if t_max_bound <= t_min_bound:
        t_min_bound, t_max_bound = -3.0, 3.0

    # Rejilla de 7 muestras alrededor de t0 (incluyendo siempre t=0 como muestra central)
    t_samples = np.linspace(t_min_bound, t_max_bound, 7)
    if np.min(np.abs(t_samples)) > 1e-12:
        t_samples = np.array([-3.0, -2.0, -1.0, 0.0, 1.0, 2.0, 3.0], dtype=float)
    zero_idx = int(np.argmin(np.abs(t_samples)))

    t0_obj = ts.tt(year, month, day, t0_hour, 0, 0)
    jd0 = t0_obj.tt
    t_vec = ts.tt_jd(jd0 + t_samples / 24.0)

    earth = eph["earth"]
    sun = eph["sun"]
    moon = eph["moon"]

    # Posiciones geocéntricas aparentes (aberración + deflexión relativista)
    # en el marco True Equator and Equinox of Date, en radios ecuatoriales terrestres
    r_s = (
        earth.at(t_vec)
        .observe(sun)
        .apparent()
        .frame_xyz(true_equator_and_equinox_of_date)
        .km
        / R_EARTH_KM
    )
    r_m = (
        earth.at(t_vec)
        .observe(moon)
        .apparent()
        .frame_xyz(true_equator_and_equinox_of_date)
        .km
        / R_EARTH_KM
    )

    # Vector del eje de sombra Luna -> Sol
    g = r_s - r_m
    g_norm = np.linalg.norm(g, axis=0)
    a_rad = np.arctan2(g[1], g[0])
    d_rad = np.arcsin(np.clip(g[2] / g_norm, -1.0, 1.0))
    d_deg = np.degrees(d_rad)

    # Base ortonormal del plano fundamental (i, j, k)
    sin_a, cos_a = np.sin(a_rad), np.cos(a_rad)
    sin_d, cos_d = np.sin(d_rad), np.cos(d_rad)

    i_hat = np.vstack([-sin_a, cos_a, np.zeros_like(sin_a)])
    j_hat = np.vstack([-sin_d * cos_a, -sin_d * sin_a, cos_d])
    k_hat = np.vstack([cos_d * cos_a, cos_d * sin_a, sin_d])

    # Coordenadas de la Luna en el plano fundamental
    x_vals = np.sum(r_m * i_hat, axis=0)
    y_vals = np.sum(r_m * j_hat, axis=0)
    z_vals = np.sum(r_m * k_hat, axis=0)

    # Ángulo horario de efemérides mu (en TT, es decir, UT1 = TT => sin Delta T).
    # besselian_engine.js resta getEarthRotationAngleDeg(dt) al evaluar en UT,
    # por lo que aquí sumamos ese término al GAST(UT1) de Skyfield.
    gast_ephem_deg = t_vec.gast * 15.0 + EARTH_ROT_RATE_DEG_PER_240S * (t_vec.delta_t / 240.0)
    mu_raw_deg = (gast_ephem_deg - np.degrees(a_rad)) % 360.0
    mu_unwrapped_deg = np.degrees(np.unwrap(np.radians(mu_raw_deg)))

    # Ángulos de cono penumbral (f1) y umbral (f2) y radios en el plano fundamental (z=0)
    r_s_er = constants["r_sun_km"] / R_EARTH_KM
    k1 = constants["r_m1_km"] / R_EARTH_KM
    k2 = constants["r_m2_km"] / R_EARTH_KM

    sin_f1 = (r_s_er + k1) / g_norm
    sin_f2 = (r_s_er - k2) / g_norm
    cos_f1 = np.sqrt(1.0 - sin_f1 ** 2)
    cos_f2 = np.sqrt(1.0 - sin_f2 ** 2)
    tan_f1 = sin_f1 / cos_f1
    tan_f2 = sin_f2 / cos_f2

    l1_vals = z_vals * tan_f1 + k1 / cos_f1
    l2_vals = z_vals * tan_f2 - k2 / cos_f2

    # Ajustes polinómicos: grado 3 para x, y; grado 2 para d, mu, l1, l2
    x_coeffs, res_x = _fit_ascending_poly(t_samples, x_vals, 3)
    y_coeffs, res_y = _fit_ascending_poly(t_samples, y_vals, 3)
    d_coeffs, res_d = _fit_ascending_poly(t_samples, d_deg, 2)
    mu_coeffs, res_mu = _fit_ascending_poly(t_samples, mu_unwrapped_deg, 2)
    l1_coeffs, res_l1 = _fit_ascending_poly(t_samples, l1_vals, 2)
    l2_coeffs, res_l2 = _fit_ascending_poly(t_samples, l2_vals, 2)

    mu0_norm = float(mu_coeffs[0] % 360.0)
    dt_iers = float(t0_obj.delta_t)

    bess = {
        "cat_no": eclipse["cat_no"],
        "year": year,
        "month": month,
        "day": day,
        "saros": eclipse.get("saros"),
        "eclipse_type": eclipse.get("eclipse_type"),
        "t0": t0_hour,
        "tmin": t_min_bound,
        "tmax": t_max_bound,
        "dt": round(dt_iers, 2),
        "dt_iers": round(dt_iers, 3),
        "x0": float(x_coeffs[0]),
        "x1": float(x_coeffs[1]),
        "x2": float(x_coeffs[2]),
        "x3": float(x_coeffs[3]),
        "y0": float(y_coeffs[0]),
        "y1": float(y_coeffs[1]),
        "y2": float(y_coeffs[2]),
        "y3": float(y_coeffs[3]),
        "d0": float(d_coeffs[0]),
        "d1": float(d_coeffs[1]),
        "d2": float(d_coeffs[2]),
        "mu0": mu0_norm,
        "mu1": float(mu_coeffs[1]),
        "mu2": float(mu_coeffs[2]),
        "l10": float(l1_coeffs[0]),
        "l11": float(l1_coeffs[1]),
        "l12": float(l1_coeffs[2]),
        "l20": float(l2_coeffs[0]),
        "l21": float(l2_coeffs[1]),
        "l22": float(l2_coeffs[2]),
        "tan_f1": float(tan_f1[zero_idx]),
        "tan_f2": float(tan_f2[zero_idx]),
        "fit_residuals": {
            "max_res_xy": max(res_x, res_y),
            "max_res_d": res_d,
            "max_res_mu": res_mu,
            "max_res_l": max(res_l1, res_l2),
        },
    }
    return bess


# =========================================================================
# Motor geométrico espejo de besselian_engine.js (para verificación)
# =========================================================================

def _eval_poly(c0: float, c1: float, c2: float, c3: float, t: float) -> float:
    return (c0 or 0.0) + t * ((c1 or 0.0) + t * ((c2 or 0.0) + t * (c3 or 0.0)))


def besselian_xy_to_lat_lng(bess: Dict, t: float, x: float, y: float, dt_sec: float) -> Optional[Tuple[float, float]]:
    """Réplica exacta de besselianXYToLatLng de besselian_engine.js sobre WGS84."""
    d = _eval_poly(bess["d0"], bess["d1"], bess["d2"], 0.0, t) * math.pi / 180.0
    mu_deg = _eval_poly(bess["mu0"], bess["mu1"], bess["mu2"], 0.0, t)
    if dt_sec:
        mu_deg -= EARTH_ROT_RATE_DEG_PER_240S * (dt_sec / 240.0)
    mu = mu_deg * math.pi / 180.0

    s_d, c_d = math.sin(d), math.cos(d)
    a_term = 1.0 - E2_WGS84 * c_d * c_d
    rho1 = math.sqrt(a_term)
    y1 = y / rho1
    r1_sq = x * x + y1 * y1

    if r1_sq > 1.015:
        return None

    cur_x, cur_y = x, y
    if r1_sq > 1.0:
        scale = 1.0 / math.sqrt(r1_sq)
        cur_x = x * scale
        cur_y = y * scale

    b_term = E2_WGS84 * cur_y * s_d * c_d
    k_term = (1.0 - E2_WGS84) * cur_x * cur_x + cur_y * cur_y * (1.0 - E2_WGS84 * s_d * s_d)
    c_term = k_term - (1.0 - E2_WGS84)

    discr = max(0.0, b_term * b_term - a_term * c_term)
    zeta = (-b_term + math.sqrt(discr)) / a_term

    z_eq = cur_y * c_d + zeta * s_d
    x_eq = -cur_y * s_d + zeta * c_d
    y_eq = cur_x

    rho_cos_phi = math.hypot(x_eq, y_eq)
    if rho_cos_phi == 0.0:
        lat_deg = 90.0 if z_eq >= 0 else -90.0
    else:
        tan_phi = z_eq / (rho_cos_phi * (1.0 - E2_WGS84))
        lat_deg = math.degrees(math.atan(tan_phi))

    theta = math.atan2(y_eq, x_eq)
    lng_deg = math.degrees(theta - mu)
    lng_deg = ((lng_deg + 180.0) % 360.0 + 360.0) % 360.0 - 180.0
    return (lat_deg, lng_deg)


def compute_greatest_eclipse(bess: Dict, dt_sec: float) -> Dict:
    """Réplica de calculateGreatestEclipseCoords de besselian_engine.js."""
    def x_poly(t):
        return _eval_poly(bess["x0"], bess["x1"], bess["x2"], bess["x3"], t)

    def y_poly(t):
        return _eval_poly(bess["y0"], bess["y1"], bess["y2"], bess["y3"], t)

    def dx_poly(t):
        return bess["x1"] + 2.0 * bess["x2"] * t + 3.0 * bess["x3"] * t * t

    def dy_poly(t):
        return bess["y1"] + 2.0 * bess["y2"] * t + 3.0 * bess["y3"] * t * t

    def f(t):
        return x_poly(t) * dx_poly(t) + y_poly(t) * dy_poly(t)

    denom = bess["x1"] ** 2 + bess["y1"] ** 2
    t = -(bess["x0"] * bess["x1"] + bess["y0"] * bess["y1"]) / (denom if denom else 1.0)
    h = 1e-6
    for _ in range(20):
        val = f(t)
        dval = (f(t + h) - f(t - h)) / (2.0 * h)
        if abs(dval) < 1e-12:
            break
        next_t = t - val / dval
        if abs(next_t - t) < 1e-12:
            t = next_t
            break
        t = next_t

    x = x_poly(t)
    y = y_poly(t)
    pt = besselian_xy_to_lat_lng(bess, t, x, y, dt_sec)
    gamma = (1.0 if y >= 0.0 else -1.0) * math.hypot(x, y)
    td_hours = bess["t0"] + t
    return {
        "t_ge": t,
        "td_hours": td_hours,
        "gamma": gamma,
        "lat": pt[0] if pt else None,
        "lon": pt[1] if pt else None,
    }


def compute_local_circumstances(bess: Dict, lat_deg: float, lon_deg: float, dt_sec: float) -> Dict:
    """Réplica exacta de calculateLocalSolarCircumstances de besselian_engine.js (h = 0)."""
    rad = math.pi / 180.0
    deg = 180.0 / math.pi
    phi = lat_deg * rad
    sin_phi, cos_phi = math.sin(phi), math.cos(phi)
    c_ell = 1.0 / math.sqrt(1.0 - E2_WGS84 * sin_phi * sin_phi)
    s_ell = (1.0 - E2_WGS84) * c_ell
    rho_cos_phi = c_ell * cos_phi
    rho_sin_phi = s_ell * sin_phi

    t0 = float(bess["t0"])
    t_min = float(bess.get("tmin", -3.0)) - 0.8
    t_max = float(bess.get("tmax", 3.0)) + 0.8

    def params_at(t: float) -> Dict:
        x = _eval_poly(bess["x0"], bess["x1"], bess["x2"], bess["x3"], t)
        y = _eval_poly(bess["y0"], bess["y1"], bess["y2"], bess["y3"], t)
        d = _eval_poly(bess["d0"], bess["d1"], bess["d2"], 0.0, t) * rad
        mu_deg = _eval_poly(bess["mu0"], bess["mu1"], bess["mu2"], 0.0, t)
        if dt_sec:
            mu_deg -= EARTH_ROT_RATE_DEG_PER_240S * (dt_sec / 240.0)
        theta = (mu_deg + lon_deg) * rad

        sin_d, cos_d = math.sin(d), math.cos(d)
        sin_th, cos_th = math.sin(theta), math.cos(theta)

        xi = rho_cos_phi * sin_th
        eta = rho_sin_phi * cos_d - rho_cos_phi * sin_d * cos_th
        zeta = rho_sin_phi * sin_d + rho_cos_phi * cos_d * cos_th

        u = x - xi
        v = y - eta
        delta = math.hypot(u, v)

        l1 = _eval_poly(bess["l10"], bess["l11"], bess["l12"], 0.0, t)
        l2 = _eval_poly(bess["l20"], bess["l21"], bess["l22"], 0.0, t)
        big_l1 = l1 - zeta * (bess.get("tan_f1") or 0.0046)
        big_l2 = l2 - zeta * (bess.get("tan_f2") or 0.00457)

        sin_h = sin_phi * sin_d + cos_phi * cos_d * cos_th
        alt = math.asin(max(-1.0, min(1.0, sin_h))) * deg
        return {
            "t": t,
            "zeta": zeta,
            "delta": delta,
            "L1": big_l1,
            "L2": big_l2,
            "alt": alt,
        }

    step = 0.02
    min_delta = 999.0
    t_max_ec = 0.0
    has_daylight = False
    t_cur = t_min
    while t_cur <= t_max:
        p = params_at(t_cur)
        if p["delta"] < min_delta:
            min_delta = p["delta"]
            t_max_ec = t_cur
        if p["delta"] < p["L1"] and (p["alt"] > -1.0 or p["zeta"] > 0.0):
            has_daylight = True
        t_cur += step

    left, right = t_max_ec - step, t_max_ec + step
    for _ in range(25):
        m1 = left + (right - left) / 3.0
        m2 = right - (right - left) / 3.0
        if params_at(m1)["delta"] < params_at(m2)["delta"]:
            right = m2
        else:
            left = m1
    t_max_ec = 0.5 * (left + right)
    max_p = params_at(t_max_ec)

    is_eclipsed = (max_p["delta"] < max_p["L1"]) and (has_daylight or max_p["alt"] > -1.0 or max_p["zeta"] > 0.0)
    max_mag = max(0.0, (max_p["L1"] - max_p["delta"]) / (max_p["L1"] + max_p["L2"])) if is_eclipsed else 0.0
    is_total = is_eclipsed and (max_p["delta"] < abs(max_p["L2"])) and (max_p["L2"] < 0.0)
    is_annular = is_eclipsed and (max_p["delta"] < abs(max_p["L2"])) and (max_p["L2"] > 0.0)

    def find_root(func, t_a: float, t_b: float) -> Optional[float]:
        a, b = t_a, t_b
        fa, fb = func(a), func(b)
        if fa * fb > 0.0:
            if fa < 0.0 and fb < 0.0:
                for ext in (0.5, 1.0, 1.5, 2.0, 2.5, 3.0):
                    test_a = t_a - ext
                    f_test = func(test_a)
                    if f_test >= 0.0:
                        a, fa = test_a, f_test
                        break
            if fa * fb > 0.0 and fa < 0.0 and fb < 0.0:
                for ext in (0.5, 1.0, 1.5, 2.0, 2.5, 3.0):
                    test_b = t_b + ext
                    f_test = func(test_b)
                    if f_test >= 0.0:
                        b, fb = test_b, f_test
                        break
            if fa * fb > 0.0:
                return None
        for _ in range(30):
            mid = 0.5 * (a + b)
            fmid = func(mid)
            if abs(fmid) < 1e-8:
                return mid
            if fa * fmid < 0.0:
                b, fb = mid, fmid
            else:
                a, fa = mid, fmid
        return 0.5 * (a + b)

    def penumbra_fn(t: float) -> float:
        p = params_at(t)
        return p["delta"] - p["L1"]

    def umbra_fn(t: float) -> float:
        p = params_at(t)
        return p["delta"] - abs(p["L2"])

    c1 = find_root(penumbra_fn, t_min, t_max_ec) if is_eclipsed else None
    c4 = find_root(penumbra_fn, t_max_ec, t_max) if is_eclipsed else None
    c2 = find_root(umbra_fn, t_min, t_max_ec) if (is_total or is_annular) else None
    c3 = find_root(umbra_fn, t_max_ec, t_max) if (is_total or is_annular) else None

    def to_ut_hours(t_rel: Optional[float]) -> Optional[float]:
        if t_rel is None:
            return None
        return t0 + t_rel - dt_sec / 3600.0

    dur_sec = ((c3 - c2) * 3600.0) if (c2 is not None and c3 is not None) else 0.0

    return {
        "is_eclipsed": is_eclipsed,
        "is_total": is_total,
        "is_annular": is_annular,
        "max_mag": max_mag,
        "sun_alt_max": max_p["alt"],
        "c1_ut": to_ut_hours(c1),
        "c2_ut": to_ut_hours(c2),
        "max_ut": to_ut_hours(t_max_ec),
        "c3_ut": to_ut_hours(c3),
        "c4_ut": to_ut_hours(c4),
        "dur_sec": dur_sec,
    }


def haversine_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    r_km = 6371.0
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp = math.radians(lat2 - lat1)
    dl = math.radians(lon2 - lon1)
    a = math.sin(dp / 2.0) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2.0) ** 2
    return 2.0 * r_km * math.asin(min(1.0, math.sqrt(a)))


def format_hours_hms(hours: Optional[float], decimals: int = 1) -> str:
    if hours is None:
        return "--:--:--"
    total_sec = (hours % 24.0) * 3600.0
    hh = int(total_sec // 3600)
    rem = total_sec - hh * 3600
    mm = int(rem // 60)
    ss = rem - mm * 60
    if ss >= 60.0 - 0.5 * (10 ** (-decimals)):
        ss = 0.0
        mm += 1
        if mm >= 60:
            mm = 0
            hh = (hh + 1) % 24
    width = 3 + decimals if decimals > 0 else 2
    return f"{hh:02d}:{mm:02d}:{ss:0{width}.{decimals}f}"


def parse_hms_to_hours(hms_str: str) -> float:
    parts = [float(x) for x in hms_str.strip().split(":")]
    return parts[0] + parts[1] / 60.0 + parts[2] / 3600.0


def wrap_deg_diff(a: float, b: float) -> float:
    """Diferencia angular (a - b) envuelta en [-180, +180)."""
    return (a - b + 180.0) % 360.0 - 180.0


# =========================================================================
# Impresión de tablas comparativas
# =========================================================================

COEFF_FIELDS = [
    ("x0", 7), ("x1", 8), ("x2", 8), ("x3", 9),
    ("y0", 7), ("y1", 8), ("y2", 8), ("y3", 9),
    ("d0", 6), ("d1", 7), ("d2", 7),
    ("mu0", 6), ("mu1", 6), ("mu2", 6),
    ("l10", 7), ("l11", 8), ("l12", 8),
    ("l20", 7), ("l21", 8), ("l22", 8),
    ("tan_f1", 8), ("tan_f2", 8),
]


def print_single_eclipse_report(
    nasa_ec: Dict,
    spice_ec: Dict,
    kernel_name: str,
    observer: Optional[Tuple[str, float, float]] = None,
) -> None:
    date_str = f"{nasa_ec['year']:04d}-{nasa_ec['month']:02d}-{nasa_ec['day']:02d}"
    print("=" * 86)
    print(
        f"ECLIPSE #{nasa_ec['cat_no']} | {date_str} | Tipo: {nasa_ec['eclipse_type']} | "
        f"Saros: {nasa_ec['saros']} | t0 = {nasa_ec['t0']}h TT | Kernel: {kernel_name}"
    )
    print("=" * 86)
    print(f"{'Coef':<8} {'Catálogo NASA':>18} {'SPICE DE440':>18} {'Δ (SPICE - NASA)':>20}")
    print("-" * 70)

    for key, prec in COEFF_FIELDS:
        v_nasa = float(nasa_ec[key])
        v_spice = float(spice_ec[key])
        delta = wrap_deg_diff(v_spice, v_nasa) if key == "mu0" else (v_spice - v_nasa)
        s_nasa = f"{v_nasa:.{prec}f}"
        s_spice = f"{v_spice:.{prec}f}"
        s_delta = f"{delta:+.{prec}f}"
        print(f"{key:<8} {s_nasa:>18} {s_spice:>18} {s_delta:>20}")

    res = spice_ec["fit_residuals"]
    print("-" * 70)
    print(
        f"Residuos ajuste polinómico: max|Δx,Δy|={res['max_res_xy']:.2e} R⊕ | "
        f"max|Δd|={res['max_res_d']:.2e}° | max|Δμ|={res['max_res_mu']:.2e}° | "
        f"max|Δl|={res['max_res_l']:.2e} R⊕"
    )

    # Comparación de Greatest Eclipse (usando ΔT del catálogo para aislar efeméride)
    dt_cat = float(nasa_ec["dt"])
    dt_iers = float(spice_ec["dt_iers"])
    ge_nasa = compute_greatest_eclipse(nasa_ec, dt_cat)
    ge_spice_catdt = compute_greatest_eclipse(spice_ec, dt_cat)
    ge_spice_iers = compute_greatest_eclipse(spice_ec, dt_iers)

    td_ge_cat = parse_hms_to_hours(nasa_ec["td_ge"])
    delta_td_sec = (ge_spice_catdt["td_hours"] - td_ge_cat) * 3600.0
    delta_gamma = ge_spice_catdt["gamma"] - float(nasa_ec["gamma"])

    print("\n[Greatest Eclipse (GE)]")
    print(f"  Catálogo NASA (td_ge):   {nasa_ec['td_ge']} TT | gamma={float(nasa_ec['gamma']):+.5f} | "
          f"lat={float(nasa_ec['lat_dd_ge']):+.4f}°, lon={float(nasa_ec['lng_dd_ge']):+.4f}° | ΔT={dt_cat:.1f}s")
    print(f"  SPICE (con ΔT catálogo): {format_hours_hms(ge_spice_catdt['td_hours'], 1)} TT | "
          f"gamma={ge_spice_catdt['gamma']:+.5f} | "
          f"lat={ge_spice_catdt['lat']:+.4f}°, lon={ge_spice_catdt['lon']:+.4f}° "
          f"(Δtd={delta_td_sec:+.2f}s, Δγ={delta_gamma:+.6f})")
    if ge_spice_catdt["lat"] is not None:
        dist_eph = haversine_km(
            float(nasa_ec["lat_dd_ge"]), float(nasa_ec["lng_dd_ge"]),
            ge_spice_catdt["lat"], ge_spice_catdt["lon"],
        )
        print(f"    -> Desplazamiento geográfico puro de efeméride: {dist_eph:.2f} km")
    if ge_spice_iers["lat"] is not None:
        dist_iers = haversine_km(
            float(nasa_ec["lat_dd_ge"]), float(nasa_ec["lng_dd_ge"]),
            ge_spice_iers["lat"], ge_spice_iers["lon"],
        )
        print(f"  SPICE (con ΔT moderno):  {format_hours_hms(ge_spice_iers['td_hours'], 1)} TT | "
              f"ΔT_IERS={dt_iers:.2f}s | lat={ge_spice_iers['lat']:+.4f}°, lon={ge_spice_iers['lon']:+.4f}° "
              f"(Δpos total={dist_iers:.2f} km)")

    if observer is not None:
        obs_name, lat, lon = observer
        c_nasa = compute_local_circumstances(nasa_ec, lat, lon, dt_cat)
        c_spice_cat = compute_local_circumstances(spice_ec, lat, lon, dt_cat)
        c_spice_iers = compute_local_circumstances(spice_ec, lat, lon, dt_iers)

        print(f"\n[Circunstancias locales (h=0m) en {obs_name}: {lat:+.4f}°, {lon:+.4f}°]")
        print(f"  {'Contacto':<10} {'NASA (ΔT cat)':>14} {'SPICE (ΔT cat)':>15} {'Δ eph':>9} {'SPICE (ΔT mod)':>15} {'Δ tot':>9}")
        print("  " + "-" * 76)
        for label, field in [("C1 (UT)", "c1_ut"), ("C2 (UT)", "c2_ut"), ("Max (UT)", "max_ut"), ("C3 (UT)", "c3_ut"), ("C4 (UT)", "c4_ut")]:
            t_n = c_nasa[field]
            t_sc = c_spice_cat[field]
            t_si = c_spice_iers[field]
            d_eph = f"{(t_sc - t_n) * 3600.0:+.2f}s" if (t_n is not None and t_sc is not None) else "--"
            d_tot = f"{(t_si - t_n) * 3600.0:+.2f}s" if (t_n is not None and t_si is not None) else "--"
            print(
                f"  {label:<10} {format_hours_hms(t_n, 1):>14} {format_hours_hms(t_sc, 1):>15} "
                f"{d_eph:>9} {format_hours_hms(t_si, 1):>15} {d_tot:>9}"
            )
        print(
            f"  Duración central: NASA={c_nasa['dur_sec']:.2f}s | "
            f"SPICE(ΔT cat)={c_spice_cat['dur_sec']:.2f}s | "
            f"SPICE(ΔT mod)={c_spice_iers['dur_sec']:.2f}s | "
            f"Mag={c_spice_iers['max_mag']:.5f} | AltSol={c_spice_iers['sun_alt_max']:.1f}°"
        )
    print()


def print_batch_summary(results: List[Tuple[Dict, Dict]], kernel_name: str) -> None:
    print("=" * 86)
    print(f"RESUMEN EN LOTE ({len(results)} eclipses) | Kernel: {kernel_name}")
    print("=" * 86)

    metrics = ["x0", "y0", "d0", "mu0", "l10", "l20", "tan_f1", "tan_f2"]
    for m in metrics:
        diffs = np.array([
            wrap_deg_diff(sp[m], na[m]) if m == "mu0" else (float(sp[m]) - float(na[m]))
            for na, sp in results
        ])
        rms = float(np.sqrt(np.mean(diffs ** 2)))
        max_abs = float(np.max(np.abs(diffs)))
        worst_idx = int(np.argmax(np.abs(diffs)))
        worst_ec = results[worst_idx][0]
        print(
            f"  Δ{m:<7} RMS={rms:.3e} | Max|Δ|={max_abs:.3e} "
            f"(peor: #{worst_ec['cat_no']} {worst_ec['year']}-{worst_ec['month']:02d}-{worst_ec['day']:02d})"
        )

    dt_ge_diffs = []
    gamma_diffs = []
    for na, sp in results:
        ge_sp = compute_greatest_eclipse(sp, float(na["dt"]))
        dt_ge_diffs.append((ge_sp["td_hours"] - parse_hms_to_hours(na["td_ge"])) * 3600.0)
        gamma_diffs.append(ge_sp["gamma"] - float(na["gamma"]))

    dt_arr = np.array(dt_ge_diffs)
    gm_arr = np.array(gamma_diffs)
    w_td = results[int(np.argmax(np.abs(dt_arr)))][0]
    w_gm = results[int(np.argmax(np.abs(gm_arr)))][0]
    print("-" * 86)
    print(
        f"  Δtd_ge   RMS={np.sqrt(np.mean(dt_arr**2)):.3f} s | Max|Δ|={np.max(np.abs(dt_arr)):.3f} s "
        f"(peor: #{w_td['cat_no']} {w_td['year']}-{w_td['month']:02d}-{w_td['day']:02d})"
    )
    print(
        f"  Δgamma   RMS={np.sqrt(np.mean(gm_arr**2)):.3e} | Max|Δ|={np.max(np.abs(gm_arr)):.3e} "
        f"(peor: #{w_gm['cat_no']} {w_gm['year']}-{w_gm['month']:02d}-{w_gm['day']:02d})"
    )
    print("=" * 86)


# =========================================================================
# Exportación JSON en formato compatible con NASA_SOLAR_KEYS
# =========================================================================

def export_results_json(results: List[Tuple[Dict, Dict]], out_path: str, kernel_name: str, constants_key: str) -> None:
    payload = []
    for nasa_ec, spice_ec in results:
        rec = dict(nasa_ec)
        for key, _ in COEFF_FIELDS:
            rec[key] = round(float(spice_ec[key]), 8)
        rec["dt_catalog"] = nasa_ec["dt"]
        rec["dt_iers"] = spice_ec["dt_iers"]
        rec["kernel"] = kernel_name
        rec["constants"] = constants_key
        rec["fit_residuals"] = spice_ec["fit_residuals"]
        payload.append(rec)

    with open(out_path, "w", encoding="utf-8") as f:
        json.dump(payload, f, indent=2, ensure_ascii=False)
    print(f"[OK] Exportados {len(payload)} eclipses recalculados a: {out_path}")


# =========================================================================
# CLI principal
# =========================================================================

def parse_args():
    parser = argparse.ArgumentParser(
        description="Recalcula y compara elementos besselianos usando kernels SPICE JPL (.bsp) vs solar_eclipses_data.js."
    )
    parser.add_argument("--cat-no", type=int, default=None, help="Número de catálogo NASA (ej. 9566 para 2026-08-12)")
    parser.add_argument("--date", type=str, default=None, help="Fecha del eclipse en formato YYYY-MM-DD (ej. 2026-08-12)")
    parser.add_argument("--start-year", type=int, default=None, help="Año inicial para ejecución en lote")
    parser.add_argument("--end-year", type=int, default=None, help="Año final para ejecución en lote")
    parser.add_argument("--lat", type=float, default=None, help="Latitud del observador (grados) para contactos locales")
    parser.add_argument("--lon", type=float, default=None, help="Longitud del observador (grados) para contactos locales")
    parser.add_argument(
        "--kernel",
        type=str,
        default="de440s.bsp",
        help="Nombre del kernel SPICE SPK (.bsp) en ephemeris_cache/ (por defecto: de440s.bsp)",
    )
    parser.add_argument(
        "--constants",
        type=str,
        choices=list(CONSTANTS_PRESETS.keys()),
        default="espenak",
        help="Juego de radios solares/lunares: 'espenak' (comparación 1:1) o 'iau-lola' (IAU 2015 + LOLA)",
    )
    parser.add_argument("--export-json", type=str, default=None, help="Ruta JSON opcional para guardar los coeficientes recalculados")
    return parser.parse_args()


def main():
    args = parse_args()
    script_dir = os.path.dirname(os.path.abspath(__file__))
    data_path = os.path.join(script_dir, "solar_eclipses_data.js")
    cache_dir = os.path.join(script_dir, "ephemeris_cache")

    catalog = load_nasa_catalog(data_path)
    by_cat_no = {int(e["cat_no"]): e for e in catalog}
    constants = CONSTANTS_PRESETS[args.constants]

    print(f"Cargando kernel SPICE '{args.kernel}' desde {cache_dir} ...")
    ts, eph, coverage_jd = load_spice_kernel(args.kernel, cache_dir)
    print(f"Preset de constantes: {constants['label']}\n")

    # Selección de eclipses según los argumentos
    single_mode = False
    targets: List[Tuple[Dict, Optional[Tuple[str, float, float]]]] = []

    if args.cat_no is not None:
        single_mode = True
        if args.cat_no not in by_cat_no:
            print(f"[ERROR] No existe cat_no={args.cat_no} en solar_eclipses_data.js", file=sys.stderr)
            sys.exit(1)
        ec = by_cat_no[args.cat_no]
        obs = ("Observador", args.lat, args.lon) if (args.lat is not None and args.lon is not None) else None
        targets.append((ec, obs))
    elif args.date is not None:
        single_mode = True
        try:
            parts = [int(p) for p in args.date.split("-")]
            if len(parts) != 3:
                raise ValueError
            yr, mo, dy = parts
        except ValueError:
            print("[ERROR] Formato de --date inválido. Usa YYYY-MM-DD (ej. 2026-08-12).", file=sys.stderr)
            sys.exit(1)
        matches = [e for e in catalog if int(e["year"]) == yr and int(e["month"]) == mo and int(e["day"]) == dy]
        if not matches:
            print(f"[ERROR] No se encontró ningún eclipse el {args.date}.", file=sys.stderr)
            sys.exit(1)
        ec = matches[0]
        obs = ("Observador", args.lat, args.lon) if (args.lat is not None and args.lon is not None) else None
        targets.append((ec, obs))
    elif args.start_year is not None or args.end_year is not None:
        yr_start = args.start_year if args.start_year is not None else -1999
        yr_end = args.end_year if args.end_year is not None else 3000
        for ec in catalog:
            if yr_start <= int(ec["year"]) <= yr_end:
                targets.append((ec, None))
        if not targets:
            print(f"[AVISO] Ningún eclipse en el rango {yr_start}..{yr_end}.")
            sys.exit(0)
    else:
        # Modo por defecto: Trío Ibérico (2026, 2027, 2028)
        single_mode = True
        for cat_no, city, lat, lon in DEFAULT_IBERIAN_TRIO:
            ec = by_cat_no[cat_no]
            obs = ("Observador", args.lat, args.lon) if (args.lat is not None and args.lon is not None) else (city, lat, lon)
            targets.append((ec, obs))

    computed_pairs: List[Tuple[Dict, Dict]] = []
    for ec, obs in targets:
        try:
            check_eclipse_coverage(ts, ec, coverage_jd, args.kernel)
        except ValueError as err:
            print(f"[ERROR] {err}", file=sys.stderr)
            sys.exit(1)
        sp = compute_besselian_from_spice(ec, eph, ts, constants)
        computed_pairs.append((ec, sp))
        if single_mode:
            print_single_eclipse_report(ec, sp, args.kernel, obs)

    if not single_mode:
        print_batch_summary(computed_pairs, args.kernel)

    if args.export_json:
        export_results_json(computed_pairs, args.export_json, args.kernel, args.constants)


if __name__ == "__main__":
    main()
