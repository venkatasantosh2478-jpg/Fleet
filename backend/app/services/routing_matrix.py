import hashlib
import json
import math
from pathlib import Path
from typing import List, Tuple
import httpx

CACHE_DIR = Path(__file__).resolve().parent.parent.parent / "data" / "matrix_cache"
CACHE_DIR.mkdir(parents=True, exist_ok=True)


def haversine_km(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    r = 6371.0
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp = math.radians(lat2 - lat1)
    dl = math.radians(lon2 - lon1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * r * math.asin(math.sqrt(a))


def build_haversine_matrix(coords: List[Tuple[float, float]], avg_speed_kmph: float = 28.0):
    n = len(coords)
    # Apply 1.28x urban road circuity estimate for fallback only (clearly labelled as estimate).
    dist_km = [[0.0] * n for _ in range(n)]
    dur_min = [[0.0] * n for _ in range(n)]
    for i in range(n):
        for j in range(n):
            if i == j:
                continue
            d = haversine_km(coords[i][0], coords[i][1], coords[j][0], coords[j][1]) * 1.28
            dist_km[i][j] = round(d, 3)
            dur_min[i][j] = round((d / max(avg_speed_kmph, 5.0)) * 60.0, 2)
    return dist_km, dur_min, "haversine_estimate"


def get_distance_time_matrix(
    coords: List[Tuple[float, float]],
    avg_speed_kmph: float = 28.0,
    prefer_osrm: bool = True,
    timeout_s: float = 6.0,
):
    """
    Priority:
    1. Disk-cached OSRM road matrix
    2. Public OSRM /table/v1/driving (demo only, cached immediately)
    3. Haversine road-estimate fallback (explicitly labelled 'haversine_estimate')
    """
    if not coords:
        return [], [], "empty"

    key_raw = json.dumps([[round(lat, 5), round(lon, 5)] for lat, lon in coords])
    cache_key = hashlib.sha256(key_raw.encode("utf-8")).hexdigest()[:16]
    cache_file = CACHE_DIR / f"osrm_{cache_key}.json"

    if cache_file.exists():
        try:
            payload = json.loads(cache_file.read_text(encoding="utf-8"))
            if len(payload.get("dist_km", [])) == len(coords):
                return payload["dist_km"], payload["dur_min"], "osrm_cached"
        except Exception:
            pass

    if prefer_osrm and len(coords) <= 60:
        coord_str = ";".join(f"{lon:.6f},{lat:.6f}" for lat, lon in coords)
        url = f"https://router.project-osrm.org/table/v1/driving/{coord_str}?annotations=distance,duration"
        try:
            with httpx.Client(timeout=timeout_s) as client:
                res = client.get(url)
            if res.status_code == 200:
                data = res.json()
                if data.get("code") == "Ok" and data.get("distances") and data.get("durations"):
                    dist_km = [
                        [round((d or 0.0) / 1000.0, 3) for d in row]
                        for row in data["distances"]
                    ]
                    dur_min = [
                        [round((t or 0.0) / 60.0, 2) for t in row]
                        for row in data["durations"]
                    ]
                    cache_file.write_text(
                        json.dumps({"dist_km": dist_km, "dur_min": dur_min}),
                        encoding="utf-8",
                    )
                    return dist_km, dur_min, "osrm_live"
        except Exception:
            pass

    return build_haversine_matrix(coords, avg_speed_kmph=avg_speed_kmph)


def fetch_route_geometry(points: List[Tuple[float, float]], timeout_s: float = 4.0) -> List[List[float]]:
    """Returns [[lat, lon], ...] polyline for Leaflet; falls back to straight segments."""
    if len(points) < 2:
        return [[p[0], p[1]] for p in points]

    key_raw = json.dumps([[round(lat, 5), round(lon, 5)] for lat, lon in points])
    cache_key = hashlib.sha256(key_raw.encode("utf-8")).hexdigest()[:16]
    cache_file = CACHE_DIR / f"geom_{cache_key}.json"
    if cache_file.exists():
        try:
            return json.loads(cache_file.read_text(encoding="utf-8"))
        except Exception:
            pass

    coord_str = ";".join(f"{lon:.6f},{lat:.6f}" for lat, lon in points)
    url = f"https://router.project-osrm.org/route/v1/driving/{coord_str}?overview=full&geometries=geojson"
    try:
        with httpx.Client(timeout=timeout_s) as client:
            res = client.get(url)
        if res.status_code == 200:
            data = res.json()
            routes = data.get("routes") or []
            if routes:
                coords_lonlat = routes[0]["geometry"]["coordinates"]
                coords_latlon = [[round(lat, 6), round(lon, 6)] for lon, lat in coords_lonlat]
                cache_file.write_text(json.dumps(coords_latlon), encoding="utf-8")
                return coords_latlon
    except Exception:
        pass

    return [[p[0], p[1]] for p in points]
