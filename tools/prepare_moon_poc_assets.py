"""Prepare web-ready 4K albedo and 16-bit RG-packed LOLA DEM assets for the 3D Moon Terminator PoC.

Downloads official NASA SVS CGI Moon Kit (SVS 4720) files into ephemeris_cache/moon_kit/
and converts them into assets/moon_poc/moon_albedo_4k.jpg and assets/moon_poc/moon_dem_4k_rg16.png.
"""

from __future__ import annotations

import os
import sys
from pathlib import Path

import numpy as np
import requests
from PIL import Image

Image.MAX_IMAGE_PIXELS = None

ROOT_DIR = Path(__file__).resolve().parent.parent
CACHE_DIR = ROOT_DIR / "ephemeris_cache" / "moon_kit"
OUT_DIR = ROOT_DIR / "assets" / "moon_poc"

ASSETS = {
    "albedo": {
        "url": "https://svs.gsfc.nasa.gov/vis/a000000/a004700/a004720/lroc_color_poles_4k.tif",
        "filename": "lroc_color_poles_4k.tif",
    },
    "dem": {
        "url": "https://svs.gsfc.nasa.gov/vis/a000000/a004700/a004720/ldem_16_uint.tif",
        "filename": "ldem_16_uint.tif",
    },
}

TARGET_W = 4096
TARGET_H = 2048


def download_if_needed(url: str, dest: Path) -> Path:
    dest.parent.mkdir(parents=True, exist_ok=True)
    if dest.exists() and dest.stat().st_size > 1_000_000:
        print(f"[cache] Reusing {dest.name} ({dest.stat().st_size / (1024 * 1024):.1f} MB)")
        return dest

    tmp_dest = dest.with_suffix(dest.suffix + ".part")
    print(f"[download] Fetching {url} ...")
    with requests.get(url, stream=True, timeout=120, headers={"User-Agent": "CosmosMataro-PoC/1.0"}) as r:
        r.raise_for_status()
        total = int(r.headers.get("Content-Length", 0))
        downloaded = 0
        with open(tmp_dest, "wb") as f:
            for chunk in r.iter_content(chunk_size=1024 * 256):
                if chunk:
                    f.write(chunk)
                    downloaded += len(chunk)
        if total and downloaded != total:
            raise IOError(f"Incomplete download for {dest.name}: {downloaded}/{total} bytes")
    os.replace(tmp_dest, dest)
    print(f"[download] Saved {dest.name} ({dest.stat().st_size / (1024 * 1024):.1f} MB)")
    return dest


def latlon_to_rowcol(lat_deg: float, lon_deg: float, width: int, height: int) -> tuple[int, int]:
    """Equirectangular centered at 0 deg lon: row 0 = +90N, u=0.5 = 0 deg lon."""
    u = ((lon_deg + 180.0) % 360.0) / 360.0
    v = (90.0 - lat_deg) / 180.0
    col = int(np.clip(round(u * (width - 1)), 0, width - 1))
    row = int(np.clip(round(v * (height - 1)), 0, height - 1))
    return row, col


def main() -> int:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    albedo_tif = download_if_needed(ASSETS["albedo"]["url"], CACHE_DIR / ASSETS["albedo"]["filename"])
    dem_tif = download_if_needed(ASSETS["dem"]["url"], CACHE_DIR / ASSETS["dem"]["filename"])

    # 1. Albedo 4K RGB JPEG
    print("[albedo] Opening", albedo_tif.name)
    with Image.open(albedo_tif) as im:
        print(f"[albedo] Source mode={im.mode}, size={im.size}")
        rgb_im = im.convert("RGB")
        if rgb_im.size != (TARGET_W, TARGET_H):
            rgb_im = rgb_im.resize((TARGET_W, TARGET_H), Image.Resampling.LANCZOS)
        albedo_arr = np.asarray(rgb_im, dtype=np.uint8)
        albedo_out = OUT_DIR / "moon_albedo_4k.jpg"
        rgb_im.save(albedo_out, format="JPEG", quality=90, optimize=True)
        print(f"[albedo] Wrote {albedo_out} ({albedo_out.stat().st_size / (1024 * 1024):.2f} MB)")

    # 2. DEM 4K 16-bit RG-packed lossless PNG
    print("[dem] Opening", dem_tif.name)
    with Image.open(dem_tif) as dem_im:
        print(f"[dem] Source mode={dem_im.mode}, size={dem_im.size}")
        raw_arr = np.asarray(dem_im)
        if raw_arr.dtype != np.uint16:
            # Pillow sometimes opens 16-bit TIFF as int32 ('I') or uint16 ('I;16')
            raw_arr = raw_arr.astype(np.uint16)

    # Half-meters relative to 1,727,400 m -> km relative to 1,737.4 km
    elev_km = raw_arr.astype(np.float32) * 0.0005 - 10.0
    print(f"[dem] Source elev range: {elev_km.min():.3f} km to {elev_km.max():.3f} km")

    elev_4k_im = Image.fromarray(elev_km, mode="F").resize((TARGET_W, TARGET_H), Image.Resampling.BILINEAR)
    elev_4k = np.asarray(elev_4k_im, dtype=np.float32)

    # Re-quantize to uint16 half-meters relative to -10.0 km (0 .. 65535 -> -10 .. +22.7675 km)
    u16 = np.clip(np.round((elev_4k + 10.0) * 2000.0), 0, 65535).astype(np.uint16)
    rg_packed = np.zeros((TARGET_H, TARGET_W, 3), dtype=np.uint8)
    rg_packed[:, :, 0] = (u16 >> 8).astype(np.uint8)
    rg_packed[:, :, 1] = (u16 & 0xFF).astype(np.uint8)

    dem_out = OUT_DIR / "moon_dem_4k_rg16.png"
    Image.fromarray(rg_packed, mode="RGB").save(dem_out, format="PNG", optimize=True)
    print(f"[dem] Wrote {dem_out} ({dem_out.stat().st_size / (1024 * 1024):.2f} MB)")

    # Decode back from packed uint8 to verify exact round-trip
    decoded_u16 = (rg_packed[:, :, 0].astype(np.uint16) << 8) | rg_packed[:, :, 1].astype(np.uint16)
    decoded_km = decoded_u16.astype(np.float32) * 0.0005 - 10.0

    # 3. Orientation & data sanity assertions
    r_mc, c_mc = latlon_to_rowcol(17.0, 59.1, TARGET_W, TARGET_H)
    r_sh, c_sh = latlon_to_rowcol(-45.0, 15.0, TARGET_W, TARGET_H)
    r_spa, c_spa = latlon_to_rowcol(-55.0, -170.0, TARGET_W, TARGET_H)

    elev_mc = float(decoded_km[r_mc, c_mc])
    elev_sh = float(decoded_km[r_sh, c_sh])
    elev_spa = float(decoded_km[r_spa, c_spa])

    alb_mc = float(albedo_arr[r_mc, c_mc].mean())
    alb_sh = float(albedo_arr[r_sh, c_sh].mean())

    print(f"[check] Mare Crisium (17.0N, 59.1E): elev={elev_mc:.3f} km, albedo={alb_mc:.1f}")
    print(f"[check] Southern Highlands (45.0S, 15.0E): elev={elev_sh:.3f} km, albedo={alb_sh:.1f}")
    print(f"[check] South Pole-Aitken (55.0S, 170.0W): elev={elev_spa:.3f} km")

    assert elev_mc < -1.5, f"Mare Crisium elevation unexpectedly high: {elev_mc}"
    assert elev_mc < elev_sh, f"Mare Crisium ({elev_mc}) should be lower than Southern Highlands ({elev_sh})"
    assert alb_mc < alb_sh, f"Mare Crisium albedo ({alb_mc}) should be darker than Southern Highlands ({alb_sh})"
    assert elev_spa < -4.0, f"South Pole-Aitken elevation unexpectedly high: {elev_spa}"

    # Lunar X region stats (2x2 deg box around lat=-25.3, lon=+0.9)
    r1, c1 = latlon_to_rowcol(-24.3, -0.1, TARGET_W, TARGET_H)
    r2, c2 = latlon_to_rowcol(-26.3, 1.9, TARGET_W, TARGET_H)
    box = decoded_km[min(r1, r2):max(r1, r2) + 1, min(c1, c2):max(c1, c2) + 1]
    print(
        f"[check] Lunar X 2x2 deg box (-25.3N, +0.9E): shape={box.shape}, "
        f"min={box.min():.3f} km, max={box.max():.3f} km, relief={box.max() - box.min():.3f} km"
    )
    print("[ok] All sanity assertions passed.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
