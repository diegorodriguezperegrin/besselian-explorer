"""Extract 8 high-resolution (64 ppd, ~474 m/px) regional Moon patches via HTTP Range requests.

Reads only the required latitude bands from NASA SVS ldem_64_uint.tif (23040x11520,
uncompressed 16-bit TIFF) and matching crops from lroc_color_poles_8k.tif (8192x4096),
writing lossless RG16 DEM PNGs and JPEG albedo textures to assets/moon_poc/patches/
plus metadata to lunar_hd_patches.js.
"""

from __future__ import annotations

import json
import math
import os
import struct
import sys
from pathlib import Path

import numpy as np
import requests
from PIL import Image

Image.MAX_IMAGE_PIXELS = None

ROOT_DIR = Path(__file__).resolve().parent.parent
CACHE_DIR = ROOT_DIR / "ephemeris_cache" / "moon_kit"
RAW_PATCH_CACHE = CACHE_DIR / "patches_raw"
OUT_PATCH_DIR = ROOT_DIR / "assets" / "moon_poc" / "patches"

LDEM_64_URL = "https://svs.gsfc.nasa.gov/vis/a000000/a004700/a004720/ldem_64_uint.tif"
ALBEDO_8K_URL = "https://svs.gsfc.nasa.gov/vis/a000000/a004700/a004720/lroc_color_poles_8k.tif"

PPD_64 = 64
DEM_W = 23040
DEM_H = 11520

PATCH_SPECS = [
    {
        "id": "lunar_x_rupes_recta",
        "label": "X Lunar y Rupes Recta",
        "latMin": -29.0,
        "latMax": -18.0,
        "lonMin": -11.0,
        "lonMax": 4.0,
    },
    {
        "id": "sinus_iridum",
        "label": "Sinus Iridum (Mango Dorado)",
        "latMin": 41.0,
        "latMax": 51.0,
        "lonMin": -37.0,
        "lonMax": -25.0,
    },
    {
        "id": "plato_alpes",
        "label": "Plato y Vallis Alpes",
        "latMin": 44.0,
        "latMax": 54.0,
        "lonMin": -12.0,
        "lonMax": 5.0,
    },
    {
        "id": "clavius",
        "label": "Clavius",
        "latMin": -62.0,
        "latMax": -54.0,
        "lonMin": -20.0,
        "lonMax": -8.0,
    },
    {
        "id": "tycho",
        "label": "Tycho",
        "latMin": -47.0,
        "latMax": -39.0,
        "lonMin": -16.0,
        "lonMax": -6.0,
    },
    {
        "id": "copernicus",
        "label": "Copérnico",
        "latMin": 6.0,
        "latMax": 14.0,
        "lonMin": -24.0,
        "lonMax": -15.0,
    },
    {
        "id": "lunar_v_hyginus",
        "label": "V Lunar y Rima Hyginus",
        "latMin": 4.0,
        "latMax": 12.0,
        "lonMin": -1.0,
        "lonMax": 10.0,
    },
    {
        "id": "aristarchus_schroteri",
        "label": "Aristarco y Vallis Schröteri",
        "latMin": 21.0,
        "latMax": 29.0,
        "lonMin": -54.0,
        "lonMax": -44.0,
    },
]


def http_range(session: requests.Session, url: str, start: int, end: int) -> bytes:
    r = session.get(
        url,
        headers={"Range": f"bytes={start}-{end}", "User-Agent": "CosmosMataro-HD/1.0"},
        timeout=120,
    )
    if r.status_code not in (200, 206):
        r.raise_for_status()
    return r.content


def read_ldem64_strip_offsets(session: requests.Session) -> list[int]:
    hdr = http_range(session, LDEM_64_URL, 0, 15)
    if hdr[:4] != b"II*\x00":
        raise RuntimeError(f"Unexpected TIFF header: {hdr[:4]!r}")
    ifd_off = struct.unpack("<I", hdr[4:8])[0]
    ifd_buf = http_range(session, LDEM_64_URL, ifd_off, ifd_off + 2048)
    n_entries = struct.unpack("<H", ifd_buf[0:2])[0]
    tags = {}
    for i in range(n_entries):
        off = 2 + i * 12
        tag, typ, cnt, val = struct.unpack("<HHII", ifd_buf[off : off + 12])
        tags[tag] = (typ, cnt, val)

    assert tags[256][2] == DEM_W, f"Unexpected width {tags[256]}"
    assert tags[257][2] == DEM_H, f"Unexpected height {tags[257]}"
    assert tags[259][2] == 1, f"Expected uncompressed TIFF, got compression={tags[259]}"
    assert tags[278][2] == 1, f"Expected RowsPerStrip=1, got {tags[278]}"

    cnt = tags[273][1]
    arr_off = tags[273][2]
    raw_offsets = http_range(session, LDEM_64_URL, arr_off, arr_off + cnt * 4 - 1)
    return list(struct.unpack(f"<{cnt}I", raw_offsets))


def download_albedo_8k(session: requests.Session) -> Path:
    dest = CACHE_DIR / "lroc_color_poles_8k.tif"
    dest.parent.mkdir(parents=True, exist_ok=True)
    if dest.exists() and dest.stat().st_size > 10_000_000:
        print(f"[cache] Reusing {dest.name} ({dest.stat().st_size / (1024 * 1024):.1f} MB)")
        return dest

    tmp = dest.with_suffix(".tif.part")
    print(f"[download] Fetching {ALBEDO_8K_URL} ...")
    with session.get(ALBEDO_8K_URL, stream=True, timeout=180, headers={"User-Agent": "CosmosMataro-HD/1.0"}) as r:
        r.raise_for_status()
        total = int(r.headers.get("Content-Length", 0))
        got = 0
        with open(tmp, "wb") as f:
            for chunk in r.iter_content(chunk_size=1024 * 256):
                if chunk:
                    f.write(chunk)
                    got += len(chunk)
        if total and got != total:
            raise IOError(f"Incomplete download {dest.name}: {got}/{total}")
    os.replace(tmp, dest)
    print(f"[download] Saved {dest.name} ({dest.stat().st_size / (1024 * 1024):.1f} MB)")
    return dest


def merge_row_bands(specs: list[dict]) -> list[tuple[int, int, list[dict]]]:
    """Group overlapping latitude row bands so each DEM region is fetched once."""
    enriched = []
    for sp in specs:
        r0 = int(round((90.0 - sp["latMax"]) * PPD_64))
        r1 = int(round((90.0 - sp["latMin"]) * PPD_64))
        c0 = int(round((sp["lonMin"] + 180.0) * PPD_64))
        c1 = int(round((sp["lonMax"] + 180.0) * PPD_64))
        enriched.append((r0, r1, c0, c1, sp))
    enriched.sort(key=lambda x: x[0])

    groups: list[tuple[int, int, list[tuple]]] = []
    for item in enriched:
        r0, r1 = item[0], item[1]
        if groups and r0 <= groups[-1][1]:
            g_r0, g_r1, g_items = groups[-1]
            groups[-1] = (g_r0, max(g_r1, r1), g_items + [item])
        else:
            groups.append((r0, r1, [item]))
    return groups


def main() -> int:
    RAW_PATCH_CACHE.mkdir(parents=True, exist_ok=True)
    OUT_PATCH_DIR.mkdir(parents=True, exist_ok=True)

    session = requests.Session()
    albedo_8k_path = download_albedo_8k(session)

    # Check if all raw DEM .npy crops are already cached
    need_dem_fetch = any(not (RAW_PATCH_CACHE / f"{sp['id']}.npy").exists() for sp in PATCH_SPECS)
    if need_dem_fetch:
        print("[tiff] Reading StripOffsets from ldem_64_uint.tif via HTTP Range...")
        strip_offsets = read_ldem64_strip_offsets(session)
        row_bytes = DEM_W * 2
        groups = merge_row_bands(PATCH_SPECS)

        for g_r0, g_r1, items in groups:
            uncached = [it for it in items if not (RAW_PATCH_CACHE / f"{it[4]['id']}.npy").exists()]
            if not uncached:
                continue
            byte_start = strip_offsets[g_r0]
            byte_end = strip_offsets[g_r1 - 1] + row_bytes - 1
            mb = (byte_end - byte_start + 1) / (1024 * 1024)
            print(f"[range] Fetching rows {g_r0}..{g_r1} ({mb:.1f} MB) for {[x[4]['id'] for x in uncached]}")
            buf = http_range(session, LDEM_64_URL, byte_start, byte_end)

            for r0, r1, c0, c1, sp in uncached:
                h = r1 - r0
                w = c1 - c0
                patch_u16 = np.empty((h, w), dtype=np.uint16)
                for local_r in range(h):
                    abs_r = r0 + local_r
                    rel_off = strip_offsets[abs_r] - byte_start + c0 * 2
                    row_slice = np.frombuffer(buf, dtype="<u2", count=w, offset=rel_off)
                    patch_u16[local_r, :] = row_slice
                np.save(RAW_PATCH_CACHE / f"{sp['id']}.npy", patch_u16)
                print(f"[cache] Saved raw DEM patch {sp['id']}.npy ({w}x{h})")
    else:
        print("[cache] All 8 raw 64-ppd DEM patches already cached.")

    print(f"[albedo] Opening {albedo_8k_path.name} ...")
    albedo_im = Image.open(albedo_8k_path).convert("RGB")
    alb_w, alb_h = albedo_im.size
    print(f"[albedo] Size={alb_w}x{alb_h}")

    manifest = []
    total_bytes = 0

    for sp in PATCH_SPECS:
        pid = sp["id"]
        r0 = int(round((90.0 - sp["latMax"]) * PPD_64))
        r1 = int(round((90.0 - sp["latMin"]) * PPD_64))
        c0 = int(round((sp["lonMin"] + 180.0) * PPD_64))
        c1 = int(round((sp["lonMax"] + 180.0) * PPD_64))
        w = c1 - c0
        h = r1 - r0

        patch_u16 = np.load(RAW_PATCH_CACHE / f"{pid}.npy")
        assert patch_u16.shape == (h, w), f"Shape mismatch for {pid}: {patch_u16.shape} != {(h, w)}"
        elev_km = patch_u16.astype(np.float32) * 0.0005 - 10.0
        relief_km = float(elev_km.max() - elev_km.min())
        assert relief_km > 1.5, f"Unexpectedly flat relief for {pid}: {relief_km:.3f} km"

        rg_packed = np.zeros((h, w, 3), dtype=np.uint8)
        rg_packed[:, :, 0] = (patch_u16 >> 8).astype(np.uint8)
        rg_packed[:, :, 1] = (patch_u16 & 0xFF).astype(np.uint8)

        dem_out = OUT_PATCH_DIR / f"{pid}_dem_rg16.png"
        Image.fromarray(rg_packed, mode="RGB").save(dem_out, format="PNG", optimize=True)

        # Matching crop from 8K albedo resized to patch aspect
        ax0 = int(round(((sp["lonMin"] + 180.0) / 360.0) * alb_w))
        ax1 = int(round(((sp["lonMax"] + 180.0) / 360.0) * alb_w))
        ay0 = int(round(((90.0 - sp["latMax"]) / 180.0) * alb_h))
        ay1 = int(round(((90.0 - sp["latMin"]) / 180.0) * alb_h))
        crop_alb = albedo_im.crop((ax0, ay0, ax1, ay1)).resize((w, h), Image.Resampling.LANCZOS)
        alb_out = OUT_PATCH_DIR / f"{pid}_albedo.jpg"
        crop_alb.save(alb_out, format="JPEG", quality=90, optimize=True)

        sz = dem_out.stat().st_size + alb_out.stat().st_size
        total_bytes += sz
        mid_lat = 0.5 * (sp["latMin"] + sp["latMax"])
        mpp = int(round((1737400.0 * math.pi / 180.0 / PPD_64) * math.cos(math.radians(mid_lat))))

        print(
            f"[patch] {pid}: {w}x{h} (~{mpp} m/px), elev=[{elev_km.min():.2f}, {elev_km.max():.2f}] km "
            f"(relief {relief_km:.2f} km), size={sz / 1024:.0f} KB"
        )

        manifest.append(
            {
                "id": pid,
                "label": sp["label"],
                "latMin": sp["latMin"],
                "latMax": sp["latMax"],
                "lonMin": sp["lonMin"],
                "lonMax": sp["lonMax"],
                "width": w,
                "height": h,
                "metersPerPixel": mpp,
                "demUrl": f"assets/moon_poc/patches/{pid}_dem_rg16.png",
                "albedoUrl": f"assets/moon_poc/patches/{pid}_albedo.jpg",
            }
        )

    js_path = ROOT_DIR / "lunar_hd_patches.js"
    js_content = (
        "/* =========================================================================\n"
        "   COSMOS MATARÓ - PARCHES REGIONALES LOLA 64 PPD (lunar_hd_patches.js)\n"
        "   Generado automáticamente por tools/extract_moon_hd_patches.py\n"
        "   ========================================================================= */\n"
        "(function (global) {\n"
        "    'use strict';\n"
        f"    global.LUNAR_HD_PATCHES = {json.dumps(manifest, ensure_ascii=False, indent=4)};\n"
        "})(typeof window !== 'undefined' ? window : globalThis);\n"
    )
    js_path.write_text(js_content, encoding="utf-8")
    print(f"[ok] Wrote {len(manifest)} patches ({total_bytes / (1024 * 1024):.2f} MB total) and {js_path.name}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
