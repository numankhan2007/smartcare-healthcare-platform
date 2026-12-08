"""OpenStreetMap Nominatim geocoding and Overpass/Nominatim nearby healthcare lookup with safe fallback."""

from __future__ import annotations

import math
import time
from typing import Any

import httpx

USER_AGENT = "SmartCare-Healthcare-Platform/1.0 (+https://github.com/numankhan2007/smartcare-healthcare-platform)"
NOMINATIM_URL = "https://nominatim.openstreetmap.org/search"
OVERPASS_URLS = (
    "https://overpass-api.de/api/interpreter",
    "https://overpass.kumi.systems/api/interpreter",
)

FALLBACK_CITIES: list[dict[str, Any]] = [
    {"label": "Bengaluru, Karnataka, India", "lat": 12.9716, "lng": 77.5946},
    {"label": "Chennai, Tamil Nadu, India", "lat": 13.0604, "lng": 80.2512},
    {"label": "Hyderabad, Telangana, India", "lat": 17.4326, "lng": 78.4071},
    {"label": "Mumbai, Maharashtra, India", "lat": 19.0760, "lng": 72.8777},
    {"label": "New Delhi, Delhi, India", "lat": 28.6139, "lng": 77.2090},
]

_CACHE_TTL_SECONDS = 600.0
_geocode_cache: dict[str, tuple[float, list[dict[str, Any]]]] = {}
_overpass_cache: dict[str, tuple[float, list[dict[str, Any]]]] = {}


def _haversine_km(lat1: float, lng1: float, lat2: float, lng2: float) -> float:
    r = 6371.0
    p1 = math.radians(lat1)
    p2 = math.radians(lat2)
    dp = math.radians(lat2 - lat1)
    dl = math.radians(lng2 - lng1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return round(r * 2 * math.atan2(math.sqrt(a), math.sqrt(max(0.0, 1.0 - a))), 2)


async def geocode_location(query: str, limit: int = 5) -> list[dict[str, Any]]:
    """Resolve city, neighborhood, or street text into coordinates via Nominatim."""
    normalized = query.strip().lower()
    if len(normalized) < 2:
        return []

    now = time.monotonic()
    cached = _geocode_cache.get(normalized)
    if cached and (now - cached[0]) < _CACHE_TTL_SECONDS:
        return cached[1]

    params = {
        "q": query.strip(),
        "format": "jsonv2",
        "limit": str(max(1, min(limit, 8))),
        "addressdetails": "1",
    }
    headers = {"User-Agent": USER_AGENT, "Accept": "application/json", "Accept-Language": "en"}

    results: list[dict[str, Any]] = []
    try:
        async with httpx.AsyncClient(timeout=5.0, headers=headers) as client:
            resp = await client.get(NOMINATIM_URL, params=params)
            resp.raise_for_status()
            rows = resp.json()
        if isinstance(rows, list):
            for item in rows:
                try:
                    results.append(
                        {
                            "label": str(item.get("display_name", "")).strip(),
                            "lat": float(item["lat"]),
                            "lng": float(item["lon"]),
                            "source": "OSM_NOMINATIM",
                        }
                    )
                except (KeyError, TypeError, ValueError):
                    continue
    except Exception:
        results = []

    if not results:
        results = [
            {**c, "source": "FALLBACK"}
            for c in FALLBACK_CITIES
            if normalized in c["label"].lower()
        ]

    _geocode_cache[normalized] = (now, results)
    return results


def _parse_overpass_elements(
    elements: list[dict[str, Any]],
    origin_lat: float,
    origin_lng: float,
) -> list[dict[str, Any]]:
    facilities: list[dict[str, Any]] = []
    seen_names: set[str] = set()

    for elem in elements:
        tags = elem.get("tags") or {}
        name = str(tags.get("name") or "").strip()
        if not name:
            continue

        lat = elem.get("lat")
        lon = elem.get("lon")
        if lat is None or lon is None:
            center = elem.get("center") or {}
            lat = center.get("lat")
            lon = center.get("lon")
        if lat is None or lon is None:
            continue

        try:
            f_lat = float(lat)
            f_lng = float(lon)
            osm_id = int(elem.get("id", 0))
        except (TypeError, ValueError):
            continue

        dedupe_key = f"{name.lower()}:{round(f_lat, 3)}:{round(f_lng, 3)}"
        if dedupe_key in seen_names:
            continue
        seen_names.add(dedupe_key)

        street = " ".join(
            part for part in (tags.get("addr:housenumber"), tags.get("addr:street")) if part
        ).strip()
        city = str(
            tags.get("addr:city")
            or tags.get("addr:suburb")
            or tags.get("addr:district")
            or tags.get("addr:state")
            or "OpenStreetMap Area"
        ).strip()
        address = street or str(tags.get("addr:full") or tags.get("amenity", "Healthcare Facility")).title()

        raw_spec = str(tags.get("healthcare:speciality") or tags.get("amenity") or "General Care")
        specialties = [
            part.replace("_", " ").strip().title()
            for part in raw_spec.replace(";", ",").split(",")
            if part.strip()
        ] or ["General Care"]

        emergency = str(tags.get("emergency", "")).lower() == "yes" or tags.get("amenity") == "hospital"
        phone = str(tags.get("phone") or tags.get("contact:phone") or "Via OpenStreetMap listing").strip()

        facilities.append(
            {
                "id": -(osm_id or len(facilities) + 1),
                "name": name,
                "address": address,
                "city": city,
                "latitude": f_lat,
                "longitude": f_lng,
                "rating": 0.0,
                "emergencyAvailable": emergency,
                "phone": phone,
                "specialties": specialties[:4],
                "distanceKm": _haversine_km(origin_lat, origin_lng, f_lat, f_lng),
                "source": "OSM",
            }
        )

    facilities.sort(key=lambda item: item["distanceKm"])
    return facilities


def _parse_nominatim_pois(
    rows: list[dict[str, Any]],
    origin_lat: float,
    origin_lng: float,
) -> list[dict[str, Any]]:
    facilities: list[dict[str, Any]] = []
    seen_names: set[str] = set()

    for item in rows:
        name = str(item.get("name") or "").strip()
        display = str(item.get("display_name") or "").strip()
        if not name and display:
            name = display.split(",")[0].strip()
        if not name:
            continue

        try:
            f_lat = float(item["lat"])
            f_lng = float(item["lon"])
            osm_id = int(item.get("osm_id") or item.get("place_id") or 0)
        except (KeyError, TypeError, ValueError):
            continue

        dedupe_key = f"{name.lower()}:{round(f_lat, 3)}:{round(f_lng, 3)}"
        if dedupe_key in seen_names:
            continue
        seen_names.add(dedupe_key)

        addr = item.get("address") or {}
        road = str(addr.get("road") or addr.get("suburb") or "").strip()
        city = str(addr.get("city") or addr.get("town") or addr.get("state_district") or addr.get("state") or "").strip()
        poi_type = str(item.get("type") or "hospital").replace("_", " ").title()
        address_text = road or (", ".join(part.strip() for part in display.split(",")[1:3]) or poi_type)

        facilities.append(
            {
                "id": -(osm_id or len(facilities) + 1),
                "name": name,
                "address": address_text,
                "city": city or "OpenStreetMap Area",
                "latitude": f_lat,
                "longitude": f_lng,
                "rating": 0.0,
                "emergencyAvailable": str(item.get("type") or "").lower() == "hospital",
                "phone": "Via OpenStreetMap listing",
                "specialties": [poi_type, "General Care"],
                "distanceKm": _haversine_km(origin_lat, origin_lng, f_lat, f_lng),
                "source": "OSM",
            }
        )

    facilities.sort(key=lambda item: item["distanceKm"])
    return facilities


async def _nominatim_nearby_healthcare(
    lat: float,
    lng: float,
    radius_km: float,
) -> list[dict[str, Any]]:
    deg_lat = min(0.3, max(0.03, radius_km / 111.0))
    deg_lng = deg_lat / max(0.25, math.cos(math.radians(lat)))
    viewbox = f"{lng - deg_lng:.4f},{lat + deg_lat:.4f},{lng + deg_lng:.4f},{lat - deg_lat:.4f}"
    headers = {"User-Agent": USER_AGENT, "Accept": "application/json", "Accept-Language": "en"}

    combined_rows: list[dict[str, Any]] = []
    try:
        async with httpx.AsyncClient(timeout=5.0, headers=headers) as client:
            for term in ("hospital", "clinic"):
                resp = await client.get(
                    NOMINATIM_URL,
                    params={
                        "q": term,
                        "format": "jsonv2",
                        "viewbox": viewbox,
                        "bounded": "1",
                        "limit": "12",
                        "addressdetails": "1",
                    },
                )
                if resp.status_code == 200:
                    data = resp.json()
                    if isinstance(data, list):
                        combined_rows.extend(data)
    except Exception:
        return []

    return _parse_nominatim_pois(combined_rows, lat, lng)


async def fetch_nearby_osm_hospitals(
    lat: float,
    lng: float,
    radius_km: float = 15.0,
) -> list[dict[str, Any]]:
    """Query Overpass API (with Nominatim POI fallback) for nearby hospitals and clinics."""
    clamped_km = min(max(radius_km, 1.0), 25.0)
    radius_meters = int(clamped_km * 1000)
    cache_key = f"{round(lat, 2)}:{round(lng, 2)}:{int(clamped_km)}"

    now = time.monotonic()
    cached = _overpass_cache.get(cache_key)
    if cached and (now - cached[0]) < _CACHE_TTL_SECONDS:
        return cached[1]

    overpass_query = (
        f"[out:json][timeout:6];"
        f"("
        f'nwr["amenity"="hospital"](around:{radius_meters},{lat},{lng});'
        f'nwr["amenity"="clinic"](around:{radius_meters},{lat},{lng});'
        f");"
        f"out center 30;"
    )
    headers = {
        "User-Agent": USER_AGENT,
        "Accept": "application/json,text/plain,*/*",
    }

    for endpoint in OVERPASS_URLS:
        try:
            async with httpx.AsyncClient(timeout=5.5, headers=headers) as client:
                resp = await client.post(endpoint, data={"data": overpass_query})
                resp.raise_for_status()
                payload = resp.json()
            elements = payload.get("elements")
            if isinstance(elements, list) and elements:
                parsed = _parse_overpass_elements(elements, lat, lng)
                _overpass_cache[cache_key] = (now, parsed)
                return parsed
        except Exception:
            continue

    fallback = await _nominatim_nearby_healthcare(lat, lng, clamped_km)
    if fallback:
        _overpass_cache[cache_key] = (now, fallback)
    return fallback
