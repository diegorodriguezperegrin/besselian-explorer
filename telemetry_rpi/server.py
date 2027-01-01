#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Servidor HTTP ligero de solo lectura para la estacion Allsky + SQM de Cosmos Mataro.
Compatible con Python 3.7+ (solo biblioteca estandar, sin dependencias externas).
Escucha unicamente en 127.0.0.1:8085 para ser publicado mediante Cloudflare Tunnel.
"""

import datetime
import json
import os
import re
import statistics
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlparse

HOST = os.environ.get("TELEMETRIA_HOST", "127.0.0.1")
PORT = int(os.environ.get("TELEMETRIA_PORT", "8085"))

ALLSKY_PATH = os.environ.get("ALLSKY_PATH", "/home/pi/Cosmos.jpg")
ROCIO_DIR = os.environ.get("ROCIO_DIR", "/home/pi/Rocio")
SQM_DIR = os.environ.get("SQM_DIR", "/tmp/sqm/SQM-RPI-D01")
SQM_CURRENT_DAT = os.path.join(SQM_DIR, "SQM_Cosmos-Mataro.dat")
SQM_CURRENT_PNG = os.path.join(SQM_DIR, "SQM_Cosmos-Mataro.png")
SQM_DATA_DIR = os.path.join(SQM_DIR, "data")

FRONTEND_URL = "https://diegorodriguezperegrin.github.io/besselian-explorer/telemetria.html"

ALLOWED_ORIGINS = (
    "https://diegorodriguezperegrin.github.io",
    "https://www.cosmosmataro.org",
    "https://cosmosmataro.org",
    "https://telemetria.cosmosmataro.org",
)

_img_lock = threading.Lock()
_last_good_img = None
_last_good_img_mtime = 0.0
_last_good_img_ctype = "image/jpeg"


def _iso_from_mtime(ts):
    return datetime.datetime.utcfromtimestamp(ts).strftime("%Y-%m-%dT%H:%M:%SZ")


def _file_info(path):
    try:
        st = os.stat(path)
        now = time.time()
        return {
            "available": True,
            "mtime": st.st_mtime,
            "mtimeIso": _iso_from_mtime(st.st_mtime),
            "ageSec": max(0, int(round(now - st.st_mtime))),
            "sizeBytes": st.st_size,
        }
    except OSError:
        return {"available": False, "mtime": None, "mtimeIso": None, "ageSec": None, "sizeBytes": 0}


def _read_safe_image(path):
    """Lee la imagen Allsky detectando su formato real (JPEG o PNG) y cacheando el ultimo fotograma valido."""
    global _last_good_img, _last_good_img_mtime, _last_good_img_ctype
    try:
        st = os.stat(path)
        with _img_lock:
            if _last_good_img is not None and st.st_mtime == _last_good_img_mtime:
                return _last_good_img, _last_good_img_mtime, _last_good_img_ctype
        with open(path, "rb") as f:
            data = f.read()
        if len(data) > 1024:
            if data[:8] == b"\x89PNG\r\n\x1a\n":
                ctype = "image/png"
            elif data[:2] == b"\xff\xd8":
                ctype = "image/jpeg"
            else:
                ctype = "image/jpeg"
            with _img_lock:
                _last_good_img = data
                _last_good_img_mtime = st.st_mtime
                _last_good_img_ctype = ctype
            return data, st.st_mtime, ctype
    except OSError:
        pass
    with _img_lock:
        return _last_good_img, _last_good_img_mtime, _last_good_img_ctype


def _msas_to_bortle(msas):
    """Estimacion estandar de clase Bortle a partir de mag/arcsec^2 en el cenit."""
    if msas is None or msas < 5.0:
        return None
    if msas >= 21.99:
        return 1
    if msas >= 21.89:
        return 2
    if msas >= 21.69:
        return 3
    if msas >= 20.49:
        return 4
    if msas >= 19.50:
        return 5
    if msas >= 18.94:
        return 6
    if msas >= 18.38:
        return 7
    if msas >= 17.80:
        return 8
    return 9


def _parse_sqm_file(path):
    """Parsea un fichero .dat de PySQM: UTC;Local;TempC;Counts;FreqHz;MSAS."""
    rows = []
    try:
        with open(path, "r", encoding="utf-8", errors="replace") as f:
            for line in f:
                s = line.strip()
                if not s or s.startswith("#"):
                    continue
                parts = s.split(";")
                if len(parts) < 6:
                    continue
                try:
                    utc_str = parts[0].strip()
                    local_str = parts[1].strip()
                    temp_c = float(parts[2].strip())
                    freq_hz = float(parts[4].strip())
                    msas = float(parts[5].strip())
                except ValueError:
                    continue
                rows.append({
                    "u": utc_str,
                    "t": local_str,
                    "c": round(temp_c, 2),
                    "f": round(freq_hz, 2),
                    "m": round(max(0.0, msas), 3),
                })
    except OSError:
        return []
    return rows


def _find_latest_rocio_log():
    """Devuelve el archivo *.log mas reciente dentro de /home/pi/Rocio."""
    try:
        candidates = []
        for name in os.listdir(ROCIO_DIR):
            if name.endswith(".log"):
                full = os.path.join(ROCIO_DIR, name)
                if os.path.isfile(full):
                    candidates.append((os.path.getmtime(full), full))
        if not candidates:
            return None
        candidates.sort(reverse=True)
        return candidates[0][1]
    except OSError:
        return None


def _extract_last_float(line):
    m = re.search(r"(-?\d+(?:\.\d+)?)", line)
    return float(m.group(1)) if m else None


def _build_environment_payload():
    """Lee el ultimo bloque completo de /home/pi/Rocio/*.log (temperatura, humedad, punto de rocio, control)."""
    log_path = _find_latest_rocio_log()
    if not log_path:
        return {"available": False, "mtimeIso": None, "ageSec": None, "sourceFile": None, "latest": None}
    info = _file_info(log_path)
    latest = None
    try:
        size = os.path.getsize(log_path)
        read_len = min(size, 4096)
        with open(log_path, "rb") as f:
            if size > read_len:
                f.seek(size - read_len)
            chunk = f.read().decode("utf-8", errors="replace")
        lines = chunk.splitlines()
        blocks = []
        cur = None
        for line in lines:
            stripped = line.strip()
            if not stripped:
                continue
            hdr = re.match(r"^(\d{4}-\d{2}-\d{2})\s+(\d{2}:\d{2}:\d{2})\s+(\S+)", stripped)
            if hdr:
                if cur is not None:
                    blocks.append(cur)
                cur = {
                    "utc": "%sT%sZ" % (hdr.group(1), hdr.group(2)),
                    "mode": hdr.group(3).upper(),
                    "tempC": None,
                    "humidityPct": None,
                    "dewPointC": None,
                    "heaterThresholdC": None,
                    "fanThresholdC": None,
                    "fanOn": None,
                    "heaterOn": None,
                }
                continue
            if cur is None:
                continue
            low = stripped.lower()
            if low.startswith("temperatura:"):
                cur["tempC"] = _extract_last_float(stripped)
            elif low.startswith("humedad:"):
                cur["humidityPct"] = _extract_last_float(stripped)
            elif low.startswith("punto de roc"):
                cur["dewPointC"] = _extract_last_float(stripped)
            elif low.startswith("temp. calefac"):
                cur["heaterThresholdC"] = _extract_last_float(stripped)
            elif low.startswith("temp. ventilador"):
                cur["fanThresholdC"] = _extract_last_float(stripped)
            elif low.startswith("ventilador"):
                cur["fanOn"] = ("on" in low.split()[-1])
            elif low.startswith("calefac"):
                cur["heaterOn"] = ("on" in low.split()[-1])
        if cur is not None:
            blocks.append(cur)
        for blk in reversed(blocks):
            if blk["tempC"] is not None or blk["humidityPct"] is not None:
                latest = blk
                break
    except OSError:
        pass
    return {
        "available": info["available"] and latest is not None,
        "mtimeIso": info["mtimeIso"],
        "ageSec": info["ageSec"],
        "sourceFile": os.path.basename(log_path),
        "latest": latest,
    }


def _find_latest_daily_sqm_file():
    """Busca el archivo diario mas reciente en /tmp/sqm/SQM-RPI-D01/data/."""
    try:
        candidates = []
        for name in os.listdir(SQM_DATA_DIR):
            if name.endswith(".dat"):
                full = os.path.join(SQM_DATA_DIR, name)
                if os.path.isfile(full):
                    candidates.append((os.path.getmtime(full), full))
        if not candidates:
            return None
        candidates.sort(reverse=True)
        return candidates[0][1]
    except OSError:
        return None


def _downsample(rows, max_points=260):
    n = len(rows)
    if n <= max_points:
        return rows
    step = float(n - 1) / float(max_points - 1)
    out = []
    for i in range(max_points):
        idx = int(round(i * step))
        if idx >= n:
            idx = n - 1
        out.append(rows[idx])
    return out


def _build_status_payload():
    allsky_info = _file_info(ALLSKY_PATH)
    sqm_info = _file_info(SQM_CURRENT_DAT)
    plot_info = _file_info(SQM_CURRENT_PNG)

    current_rows = _parse_sqm_file(SQM_CURRENT_DAT)
    latest = None
    if current_rows:
        last = current_rows[-1]
        latest = {
            "utc": last["u"],
            "local": last["t"],
            "tempC": last["c"],
            "freqHz": last["f"],
            "msas": last["m"],
            "isDaylight": last["m"] < 5.0,
            "bortle": _msas_to_bortle(last["m"]),
        }

    # Si el fichero actual tiene lecturas nocturnas (msas >= 5), usamos ese para la curva;
    # si no (p. ej. justo despues del cambio de fichero al mediodia), mostramos la ultima noche de data/.
    series_rows = current_rows
    series_source = os.path.basename(SQM_CURRENT_DAT) if current_rows else None
    night_rows = [r for r in current_rows if r["m"] >= 5.0]

    if len(night_rows) < 5:
        prev_file = _find_latest_daily_sqm_file()
        if prev_file:
            prev_rows = _parse_sqm_file(prev_file)
            prev_night = [r for r in prev_rows if r["m"] >= 5.0]
            if len(prev_night) >= 5:
                series_rows = prev_rows
                night_rows = prev_night
                series_source = os.path.basename(prev_file)

    night_summary = None
    if night_rows:
        msas_vals = [r["m"] for r in night_rows]
        temp_vals = [r["c"] for r in night_rows]
        darkest = max(msas_vals)
        brightest = min(msas_vals)
        med = statistics.median(msas_vals)
        avg_temp = sum(temp_vals) / float(len(temp_vals))
        night_summary = {
            "darkestMsas": round(darkest, 2),
            "brightestMsas": round(brightest, 2),
            "medianMsas": round(med, 2),
            "bortle": _msas_to_bortle(med),
            "avgTempC": round(avg_temp, 1),
            "samples": len(night_rows),
            "startLocal": night_rows[0]["t"],
            "endLocal": night_rows[-1]["t"],
            "sourceFile": series_source,
        }

    compact_series = [
        {"t": r["t"], "m": r["m"], "c": r["c"]}
        for r in _downsample(series_rows, 260)
    ]

    return {
        "ok": True,
        "generatedUtc": _iso_from_mtime(time.time()),
        "station": {
            "name": "Cosmos Mataró",
            "location": "Casal Nova Aliança · Mataró",
            "lat": 41.539,
            "lon": 2.445,
            "allskyHardware": "ZWO ASI224MC · 2.1 mm (150°) · MeteoroSMA",
            "sqmHardware": "SQM / PySQM · Cel Fosc",
        },
        "allsky": allsky_info,
        "environment": _build_environment_payload(),
        "sqm": {
            "available": sqm_info["available"],
            "mtimeIso": sqm_info["mtimeIso"],
            "ageSec": sqm_info["ageSec"],
            "latest": latest,
            "nightSummary": night_summary,
            "seriesSource": series_source,
            "series": compact_series,
            "plot": plot_info,
        },
    }


class TelemetryHandler(BaseHTTPRequestHandler):
    server_version = "CosmosTelemetria/1.0"

    def log_message(self, fmt, *args):
        # Logs silenciosos en produccion para no llenar la tarjeta SD de la Raspberry Pi
        return

    def _cors_origin(self):
        origin = self.headers.get("Origin", "")
        if not origin:
            return None
        if origin in ALLOWED_ORIGINS:
            return origin
        if origin.startswith("http://127.0.0.1:") or origin.startswith("http://localhost:"):
            return origin
        return None

    def _send_common_headers(self, content_type, content_length=None, cache_ctrl="no-store, no-cache, must-revalidate"):
        self.send_header("Content-Type", content_type)
        if content_length is not None:
            self.send_header("Content-Length", str(content_length))
        self.send_header("Cache-Control", cache_ctrl)
        cors = self._cors_origin()
        if cors:
            self.send_header("Access-Control-Allow-Origin", cors)
            self.send_header("Vary", "Origin")

    def do_OPTIONS(self):
        self.send_response(204)
        cors = self._cors_origin()
        if cors:
            self.send_header("Access-Control-Allow-Origin", cors)
            self.send_header("Access-Control-Allow-Methods", "GET, HEAD, OPTIONS")
            self.send_header("Access-Control-Allow-Headers", "Content-Type")
            self.send_header("Vary", "Origin")
        self.end_headers()

    def do_GET(self):
        parsed = urlparse(self.path)
        path = parsed.path

        if path == "/" or path == "":
            self.send_response(302)
            self.send_header("Location", FRONTEND_URL)
            self.end_headers()
            return

        if path == "/health":
            rocio_log = _find_latest_rocio_log()
            payload = {
                "ok": True,
                "service": "cosmos-telemetria",
                "allsky": _file_info(ALLSKY_PATH),
                "environment": _file_info(rocio_log) if rocio_log else {"available": False, "mtime": None, "mtimeIso": None, "ageSec": None, "sizeBytes": 0},
                "sqm": _file_info(SQM_CURRENT_DAT),
            }
            raw = json.dumps(payload).encode("utf-8")
            self.send_response(200)
            self._send_common_headers("application/json; charset=utf-8", len(raw))
            self.end_headers()
            self.wfile.write(raw)
            return

        if path == "/api/status":
            payload = _build_status_payload()
            raw = json.dumps(payload).encode("utf-8")
            self.send_response(200)
            self._send_common_headers("application/json; charset=utf-8", len(raw))
            self.end_headers()
            self.wfile.write(raw)
            return

        if path == "/api/allsky.jpg":
            data, mtime, ctype = _read_safe_image(ALLSKY_PATH)
            if not data:
                self.send_response(503)
                self._send_common_headers("application/json; charset=utf-8")
                self.end_headers()
                self.wfile.write(b'{"ok":false,"detail":"Allsky image unavailable"}')
                return
            self.send_response(200)
            self._send_common_headers(ctype, len(data), "no-cache, max-age=15")
            if mtime:
                self.send_header("X-Image-Mtime", _iso_from_mtime(mtime))
            self.end_headers()
            self.wfile.write(data)
            return

        if path == "/api/sqm.png":
            try:
                with open(SQM_CURRENT_PNG, "rb") as f:
                    data = f.read()
            except OSError:
                self.send_response(404)
                self._send_common_headers("application/json; charset=utf-8")
                self.end_headers()
                self.wfile.write(b'{"ok":false,"detail":"SQM plot unavailable"}')
                return
            self.send_response(200)
            self._send_common_headers("image/png", len(data), "no-cache, max-age=30")
            self.end_headers()
            self.wfile.write(data)
            return

        self.send_response(404)
        self._send_common_headers("application/json; charset=utf-8")
        self.end_headers()
        self.wfile.write(b'{"ok":false,"detail":"Not found"}')


def main():
    httpd = ThreadingHTTPServer((HOST, PORT), TelemetryHandler)
    print("Cosmos Telemetria escuchando en http://%s:%d" % (HOST, PORT), flush=True)
    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        httpd.server_close()


if __name__ == "__main__":
    main()
