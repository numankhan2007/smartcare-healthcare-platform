"""OpenStreetMap Nominatim geocoding and Overpass/Nominatim nearby healthcare lookup with safe fallback."""

from __future__ import annotations

import asyncio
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
    {"label": "Pune, Maharashtra, India", "lat": 18.5204, "lng": 73.8567},
    {"label": "Kolkata, West Bengal, India", "lat": 22.5726, "lng": 88.3639},
    {"label": "Kochi, Kerala, India", "lat": 9.9312, "lng": 76.2673},
    {"label": "Ahmedabad, Gujarat, India", "lat": 23.0225, "lng": 72.5714},
    {"label": "Jaipur, Rajasthan, India", "lat": 26.9124, "lng": 75.7873},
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

    if results:
        if len(_geocode_cache) >= 256:
            _geocode_cache.clear()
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
        amenity_raw = str(tags.get("amenity") or tags.get("healthcare") or "hospital").lower()
        facility_type = (
            "Pharmacy"
            if "pharmacy" in amenity_raw
            else "Clinic"
            if "clinic" in amenity_raw or "doctors" in amenity_raw
            else "Hospital"
        )

        elem_type = str(elem.get("type") or "node").lower()
        type_offset = 200_000_000_000 if elem_type == "way" else 300_000_000_000 if elem_type == "relation" else 100_000_000_000

        facilities.append(
            {
                "id": -(type_offset + (osm_id or len(facilities) + 1)),
                "name": name,
                "facilityType": facility_type,
                "address": address,
                "city": city,
                "latitude": f_lat,
                "longitude": f_lng,
                "rating": 0.0,
                "emergencyAvailable": emergency,
                "phone": phone,
                "openingHours": str(tags.get("opening_hours") or "").strip(),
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
            candidate = display.split(",")[0].strip()
            if candidate.lower() not in {"hospital", "clinic", "pharmacy", "doctors", "yes"}:
                name = candidate
        if not name or name.lower() in {"hospital", "clinic", "pharmacy", "doctors", "yes"}:
            addr_preview = item.get("address") or {}
            road_preview = str(addr_preview.get("road") or addr_preview.get("suburb") or "").strip()
            poi_label = str(item.get("type") or "hospital").replace("_", " ").title()
            if road_preview:
                name = f"{road_preview} {poi_label}"
            else:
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
        poi_raw = str(item.get("type") or "hospital").lower()
        poi_type = poi_raw.replace("_", " ").title()
        facility_type = "Pharmacy" if "pharmacy" in poi_raw else "Clinic" if "clinic" in poi_raw else "Hospital"
        address_text = road or (", ".join(part.strip() for part in display.split(",")[1:3]) or poi_type)

        elem_type = str(item.get("osm_type") or "node").lower()
        type_offset = 200_000_000_000 if elem_type == "way" else 300_000_000_000 if elem_type == "relation" else 100_000_000_000

        facilities.append(
            {
                "id": -(type_offset + (osm_id or len(facilities) + 1)),
                "name": name,
                "facilityType": facility_type,
                "address": address_text,
                "city": city or "OpenStreetMap Area",
                "latitude": f_lat,
                "longitude": f_lng,
                "rating": 0.0,
                "emergencyAvailable": poi_raw == "hospital",
                "phone": "Via OpenStreetMap listing",
                "openingHours": "",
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
    deg_lat = min(0.25, max(0.03, radius_km / 111.0))
    deg_lng = deg_lat / max(0.25, math.cos(math.radians(lat)))
    viewbox = f"{lng - deg_lng:.4f},{lat + deg_lat:.4f},{lng + deg_lng:.4f},{lat - deg_lat:.4f}"
    headers = {"User-Agent": USER_AGENT, "Accept": "application/json", "Accept-Language": "en"}

    combined_rows: list[dict[str, Any]] = []
    try:
        async with httpx.AsyncClient(timeout=4.0, headers=headers) as client:
            resps = await asyncio.gather(
                *(
                    client.get(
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
                    for term in ("hospital", "clinic", "pharmacy")
                ),
                return_exceptions=True,
            )
            for resp in resps:
                if isinstance(resp, httpx.Response) and resp.status_code == 200:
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
    """Query Overpass API (with parallel Nominatim POI fallback) for nearby hospitals, clinics, and pharmacies."""
    clamped_km = min(max(radius_km, 1.0), 50.0)
    query_meters = min(int(clamped_km * 1000), 35000)
    pharmacy_meters = min(query_meters, 15000)
    cache_key = f"{round(lat, 2)}:{round(lng, 2)}:{int(clamped_km)}"

    now = time.monotonic()
    cached = _overpass_cache.get(cache_key)
    if cached and (now - cached[0]) < _CACHE_TTL_SECONDS:
        return cached[1]

    overpass_query = (
        f"[out:json][timeout:4];"
        f"("
        f'nwr["amenity"~"^(hospital|clinic)$"]["name"](around:{query_meters},{lat},{lng});'
        f'node["amenity"="pharmacy"]["name"](around:{pharmacy_meters},{lat},{lng});'
        f");"
        f"out center 35;"
    )
    headers = {
        "User-Agent": USER_AGENT,
        "Accept": "application/json,text/plain,*/*",
    }

    for endpoint in OVERPASS_URLS:
        try:
            async with httpx.AsyncClient(timeout=4.5, headers=headers) as client:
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


async def reverse_geocode(lat: float, lng: float) -> dict[str, Any]:
    """Resolve latitude/longitude to a clean neighborhood/city label via Nominatim."""
    headers = {"User-Agent": USER_AGENT, "Accept": "application/json", "Accept-Language": "en"}
    try:
        async with httpx.AsyncClient(timeout=4.5, headers=headers) as client:
            resp = await client.get(
                "https://nominatim.openstreetmap.org/reverse",
                params={"lat": str(lat), "lon": str(lng), "format": "jsonv2", "addressdetails": "1"},
            )
            if resp.status_code == 200:
                data = resp.json()
                addr = data.get("address") or {}
                area = addr.get("suburb") or addr.get("neighbourhood") or addr.get("town") or ""
                city = addr.get("city") or addr.get("state_district") or addr.get("state") or ""
                label = ", ".join(p for p in (area, city) if p) or str(data.get("display_name") or "").split(",")[0]
                if label:
                    return {"label": label, "lat": lat, "lng": lng, "source": "OSM_REVERSE"}
    except Exception:
        pass
    return {"label": "Current GPS Location", "lat": lat, "lng": lng, "source": "GPS"}


_ip_geo_cache: dict[str, tuple[float, dict[str, Any]]] = {}


async def geolocate_ip(client_ip: str | None = None) -> dict[str, Any]:
    """Detect approximate live location via IP geolocation services when GPS is unavailable."""
    cache_key = str(client_ip or "self")
    now = time.monotonic()
    cached = _ip_geo_cache.get(cache_key)
    if cached and now - cached[0] < 300:
        return dict(cached[1])

    headers = {"User-Agent": USER_AGENT, "Accept": "application/json"}
    endpoints = [
        ("https://ipwho.is/", lambda d: (d.get("latitude"), d.get("longitude"), ", ".join(p for p in (d.get("city"), d.get("region")) if p)) if d.get("success", True) else (None, None, "")),
        ("https://ipapi.co/json/", lambda d: (d.get("latitude"), d.get("longitude"), ", ".join(p for p in (d.get("city"), d.get("region")) if p))),
    ]
    if client_ip and client_ip not in {"127.0.0.1", "::1", "localhost"} and not client_ip.startswith(("10.", "192.168.", "172.16.", "172.17.", "172.18.", "172.19.", "172.2", "172.3")):
        endpoints.insert(
            0,
            (f"https://ipapi.co/{client_ip}/json/", lambda d: (d.get("latitude"), d.get("longitude"), ", ".join(p for p in (d.get("city"), d.get("region")) if p))),
        )
    for url, extractor in endpoints:
        try:
            async with httpx.AsyncClient(timeout=4.0, headers=headers) as client:
                resp = await client.get(url)
                if resp.status_code == 200:
                    data = resp.json()
                    lat, lng, label = extractor(data)
                    if lat is not None and lng is not None:
                        result = {
                            "label": label or "Detected Live Region",
                            "lat": float(lat),
                            "lng": float(lng),
                            "source": "IP_GEOLOCATION",
                        }
                        _ip_geo_cache[cache_key] = (now, result)
                        return dict(result)
        except Exception:
            continue
    return {
        "label": "Location permission needed",
        "lat": 20.5937,
        "lng": 78.9629,
        "source": "DEFAULT_CENTER",
        "needsManualLocation": True,
    }
