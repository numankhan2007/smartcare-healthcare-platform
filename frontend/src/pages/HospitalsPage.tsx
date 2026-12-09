import React, { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Building2,
  Compass,
  ExternalLink,
  Map as MapIcon,
  MapPin,
  Phone,
  Search,
  Star,
  Video,
} from 'lucide-react';
import { DoctorItem, GeocodedPlace, HospitalItem, smartcareApi } from '../lib/api';
import { HospitalRadarSvg } from '../components/Illustrations';
import { OpenStreetMapView } from '../components/OpenStreetMapView';

const CITY_PRESETS = [
  { label: 'Bengaluru', lat: 12.9716, lng: 77.5946 },
  { label: 'Chennai', lat: 13.0604, lng: 80.2512 },
  { label: 'Hyderabad', lat: 17.4326, lng: 78.4071 },
];

export function HospitalsPage() {
  const [searchParams] = useSearchParams();
  const initialSpecialty = searchParams.get('specialty') ?? '';

  const [specialty, setSpecialty] = useState(initialSpecialty);
  const [specializations, setSpecializations] = useState<string[]>([]);
  const [query, setQuery] = useState('');
  const [locationInput, setLocationInput] = useState('Bengaluru');
  const [placeMatches, setPlaceMatches] = useState<GeocodedPlace[]>([]);
  const [geocoding, setGeocoding] = useState(false);

  const [radiusKm, setRadiusKm] = useState(50);
  const [minRating, setMinRating] = useState('4.0');
  const [emergencyOnly, setEmergencyOnly] = useState(false);
  const [includeOsm, setIncludeOsm] = useState(true);
  const [mapMode, setMapMode] = useState<'osm' | 'radar'>('osm');

  const [coords, setCoords] = useState<{ lat: number; lng: number }>({ lat: 12.9716, lng: 77.5946 });
  const [curatedHospitals, setCuratedHospitals] = useState<HospitalItem[]>([]);
  const [osmHospitals, setOsmHospitals] = useState<HospitalItem[]>([]);
  const [doctors, setDoctors] = useState<DoctorItem[]>([]);
  const [selectedHospitalId, setSelectedHospitalId] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    smartcareApi.getSpecializations().then(setSpecializations).catch(() => {});
  }, []);

  useEffect(() => {
    let active = true;
    setLoading(true);

    const params: Record<string, string> = {
      lat: String(coords.lat),
      lng: String(coords.lng),
      radiusKm: String(Math.max(radiusKm, 600)),
      minRating,
    };
    if (specialty) params.specialty = specialty;
    if (query.trim()) params.q = query.trim();
    if (emergencyOnly) params.emergencyOnly = 'true';

    const curatedReq = Promise.all([
      smartcareApi.searchHospitals({ ...params, radiusKm: String(radiusKm) }),
      smartcareApi.searchDoctors(params),
    ]);

    const osmReq = includeOsm
      ? smartcareApi.searchOsmHospitals(coords.lat, coords.lng, Math.min(Math.max(radiusKm, 5), 25)).catch(() => [])
      : Promise.resolve([] as HospitalItem[]);

    Promise.all([curatedReq, osmReq])
      .then(([[hList, dList], osmList]) => {
        if (!active) return;
        setCuratedHospitals(hList.map((h) => ({ ...h, source: 'CURATED' })));
        setOsmHospitals(osmList);
        setDoctors(dList);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [coords, radiusKm, minRating, specialty, query, emergencyOnly, includeOsm]);

  const combinedHospitals = useMemo(() => {
    const queryLower = query.trim().toLowerCase();
    const specLower = specialty.trim().toLowerCase();

    const filteredOsm = osmHospitals.filter((h) => {
      if (emergencyOnly && !h.emergencyAvailable) return false;
      if (h.distanceKm != null && h.distanceKm > radiusKm) return false;
      if (
        queryLower &&
        !h.name.toLowerCase().includes(queryLower) &&
        !h.city.toLowerCase().includes(queryLower) &&
        !h.address.toLowerCase().includes(queryLower)
      ) {
        return false;
      }
      if (
        specLower &&
        !h.specialties.some((s) => s.toLowerCase().includes(specLower)) &&
        !h.name.toLowerCase().includes(specLower)
      ) {
        return true; // keep general OSM hospitals visible while partner doctors filter tightly
      }
      return true;
    });

    const merged = [...curatedHospitals, ...filteredOsm];
    merged.sort((a, b) => (a.distanceKm ?? 9999) - (b.distanceKm ?? 9999));
    return merged;
  }, [curatedHospitals, osmHospitals, query, specialty, emergencyOnly, radiusKm]);

  async function handleGeocodeSearch(e: React.FormEvent) {
    e.preventDefault();
    const term = locationInput.trim();
    if (term.length < 2) return;
    setGeocoding(true);
    try {
      const places = await smartcareApi.geocodeLocation(term);
      setPlaceMatches(places);
      if (places.length > 0) {
        setCoords({ lat: places[0].lat, lng: places[0].lng });
        setSelectedHospitalId(null);
      }
    } catch {
      setPlaceMatches([]);
    } finally {
      setGeocoding(false);
    }
  }

  function useBrowserGps() {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition((pos) => {
      setCoords({
        lat: Number(pos.coords.latitude.toFixed(4)),
        lng: Number(pos.coords.longitude.toFixed(4)),
      });
      setLocationInput('My current GPS location');
      setPlaceMatches([]);
    });
  }

  return (
    <div className="space-y-6">
      <div className="space-y-1.5">
        <span className="text-xs sm:text-sm font-semibold uppercase tracking-wider text-[var(--color-primary)]">
          Facility Discovery
        </span>
        <h1 className="text-2xl font-semibold text-[var(--color-ink)] sm:text-4xl m-0">
          Nearby Hospitals &amp; Doctors
        </h1>
        <p className="mt-1 text-base leading-relaxed text-[var(--color-ink-muted)] max-w-[65ch] m-0">
          Search any city or neighborhood on OpenStreetMap to locate nearby hospitals, emergency centers, and specialist doctors.
        </p>
      </div>

      {/* Filter & Location Bar */}
      <div className="sc-card p-4 sm:p-6 space-y-3 sm:space-y-4">
        <form onSubmit={handleGeocodeSearch} className="grid gap-3 md:grid-cols-12 items-end">
          <div className="space-y-1.5 md:col-span-5">
            <label htmlFor="osm-place-input" className="block text-sm font-medium text-[var(--color-ink)]">
              Search any city, area, or postal code (OpenStreetMap)
            </label>
            <div className="flex gap-2">
              <input
                id="osm-place-input"
                type="text"
                value={locationInput}
                onChange={(e) => setLocationInput(e.target.value)}
                placeholder="e.g., Indiranagar Bengaluru, Mumbai, London..."
                className="sc-input text-base"
              />
              <button
                type="submit"
                disabled={geocoding}
                className="sc-btn-primary shrink-0 inline-flex items-center gap-1.5 text-sm"
              >
                <Search className="h-4 w-4" aria-hidden="true" />
                <span>{geocoding ? 'Finding...' : 'Locate'}</span>
              </button>
            </div>
          </div>

          <div className="space-y-1.5 md:col-span-3">
            <label htmlFor="hospital-query" className="block text-sm font-medium text-[var(--color-ink)]">
              Filter by facility or doctor name
            </label>
            <input
              id="hospital-query"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="e.g., ClearView or Nair"
              className="sc-input text-base"
            />
          </div>

          <div className="space-y-1.5 md:col-span-2">
            <label htmlFor="specialty-filter" className="block text-sm font-medium text-[var(--color-ink)]">
              Department
            </label>
            <select
              id="specialty-filter"
              value={specialty}
              onChange={(e) => setSpecialty(e.target.value)}
              className="sc-input text-base"
            >
              <option value="">All specialties</option>
              {specializations.map((spec) => (
                <option key={spec} value={spec}>
                  {spec}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <button type="button" onClick={useBrowserGps} className="sc-btn-secondary w-full text-sm">
              <MapPin className="inline h-4 w-4 mr-1.5 text-[var(--color-primary)]" aria-hidden="true" />
              Use my GPS
            </button>
          </div>
        </form>

        {/* Place matches or Quick City Presets + Secondary Filters */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--color-border)] pt-3.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium text-[var(--color-ink-subtle)]">Quick cities:</span>
            {CITY_PRESETS.map((c) => {
              const active = Math.abs(coords.lat - c.lat) < 0.01 && Math.abs(coords.lng - c.lng) < 0.01;
              return (
                <button
                  key={c.label}
                  type="button"
                  onClick={() => {
                    setCoords({ lat: c.lat, lng: c.lng });
                    setLocationInput(c.label);
                    setPlaceMatches([]);
                  }}
                  className={`rounded-full px-3 py-1 text-xs sm:text-sm font-medium transition-colors ${
                    active
                      ? 'bg-[var(--color-primary-soft)] text-[var(--color-primary)] border border-[var(--color-primary-border)]'
                      : 'border border-[var(--color-border)] bg-[var(--sc-slate-25)] text-[var(--color-ink-muted)] hover:border-[var(--color-primary)]'
                  }`}
                >
                  {c.label}
                </button>
              );
            })}
            {placeMatches.length > 1 && (
              <select
                aria-label="Select geocoded place"
                onChange={(e) => {
                  const idx = Number(e.target.value);
                  const chosen = placeMatches[idx];
                  if (chosen) {
                    setCoords({ lat: chosen.lat, lng: chosen.lng });
                    setLocationInput(chosen.label);
                  }
                }}
                className="rounded-lg border border-[var(--input-border)] bg-white px-2.5 py-1 text-xs sm:text-sm max-w-[260px]"
              >
                {placeMatches.map((p, idx) => (
                  <option key={`${p.lat}-${p.lng}`} value={idx}>
                    {p.label}
                  </option>
                ))}
              </select>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-4 text-sm">
            <div className="flex items-center gap-2">
              <label htmlFor="radius-range" className="text-xs sm:text-sm font-medium text-[var(--color-ink)] whitespace-nowrap">
                Radius <span className="font-mono-tabular">{radiusKm} km</span>
              </label>
              <input
                id="radius-range"
                type="range"
                min={5}
                max={200}
                step={5}
                value={radiusKm}
                onChange={(e) => setRadiusKm(Number(e.target.value))}
                className="w-24 accent-[var(--color-primary)]"
              />
            </div>

            <select
              aria-label="Minimum rating"
              value={minRating}
              onChange={(e) => setMinRating(e.target.value)}
              className="rounded-lg border border-[var(--input-border)] bg-white px-2.5 py-1.5 text-xs sm:text-sm"
            >
              <option value="4.0">4.0+ stars</option>
              <option value="4.5">4.5+ stars</option>
              <option value="4.8">4.8+ stars</option>
            </select>

            <label className="inline-flex items-center gap-1.5 text-xs sm:text-sm text-[var(--color-ink)] cursor-pointer">
              <input
                type="checkbox"
                checked={emergencyOnly}
                onChange={(e) => setEmergencyOnly(e.target.checked)}
                className="h-4 w-4 accent-[var(--color-primary)]"
              />
              <span>24/7 Emergency</span>
            </label>

            <label className="inline-flex items-center gap-1.5 text-xs sm:text-sm text-[var(--color-ink)] cursor-pointer">
              <input
                type="checkbox"
                checked={includeOsm}
                onChange={(e) => setIncludeOsm(e.target.checked)}
                className="h-4 w-4 accent-[var(--color-primary)]"
              />
              <span>OpenStreetMap clinics</span>
            </label>
          </div>
        </div>
      </div>

      {/* Main Discovery Split: Map + Facilities on Left, Matching Doctors on Right */}
      <div className="grid gap-6 lg:grid-cols-12 items-start">
        <div className="lg:col-span-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="inline-flex rounded-xl border border-[var(--color-border)] bg-white p-1 text-xs sm:text-sm font-medium">
              <button
                type="button"
                onClick={() => setMapMode('osm')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 transition-colors ${
                  mapMode === 'osm'
                    ? 'bg-[var(--color-primary-soft)] text-[var(--color-primary)]'
                    : 'text-[var(--color-ink-muted)] hover:text-[var(--color-ink)]'
                }`}
              >
                <MapIcon className="h-4 w-4" aria-hidden="true" />
                <span>OpenStreetMap</span>
              </button>
              <button
                type="button"
                onClick={() => setMapMode('radar')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 transition-colors ${
                  mapMode === 'radar'
                    ? 'bg-[var(--color-primary-soft)] text-[var(--color-primary)]'
                    : 'text-[var(--color-ink-muted)] hover:text-[var(--color-ink)]'
                }`}
              >
                <Compass className="h-4 w-4" aria-hidden="true" />
                <span>Proximity Radar</span>
              </button>
            </div>
            <span className="font-mono-tabular text-xs text-[var(--color-ink-subtle)]">
              {coords.lat.toFixed(3)}, {coords.lng.toFixed(3)}
            </span>
          </div>

          {mapMode === 'osm' ? (
            <OpenStreetMapView
              userCoords={coords}
              hospitals={combinedHospitals}
              selectedId={selectedHospitalId}
              onSelect={(id) => setSelectedHospitalId(id)}
            />
          ) : (
            <HospitalRadarSvg
              hospitals={combinedHospitals}
              selectedId={selectedHospitalId}
              onSelect={(id) => setSelectedHospitalId(id)}
            />
          )}

          <div className="space-y-3">
            <h2 className="text-xl font-semibold text-[var(--color-ink)] m-0">
              Nearby Facilities ({combinedHospitals.length})
            </h2>
            {loading && <p className="text-sm text-[var(--color-ink-muted)]">Searching nearby facilities...</p>}
            {combinedHospitals.length === 0 && !loading && (
              <div className="sc-card p-5 text-base text-[var(--color-ink-muted)]">
                No facilities found within {radiusKm} km. Try widening your radius or choosing a quick city above.
              </div>
            )}
            <div className="space-y-3 max-h-[520px] overflow-y-auto pr-1">
              {combinedHospitals.slice(0, 20).map((h) => {
                const dirUrl = `https://www.openstreetmap.org/directions?engine=fossgis_osrm_car&route=${coords.lat},${coords.lng};${h.latitude},${h.longitude}`;
                return (
                  <article
                    key={h.id}
                    onClick={() => setSelectedHospitalId(h.id)}
                    className={`sc-card cursor-pointer p-4 sm:p-5 space-y-2.5 transition-all ${
                      selectedHospitalId === h.id
                        ? 'border-[var(--color-primary)] ring-1 ring-[var(--color-primary)]'
                        : 'hover:border-[var(--color-border-strong)]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-base font-semibold text-[var(--color-ink)] m-0 flex items-center gap-1.5">
                            <Building2 className="h-4 w-4 text-[var(--color-primary)] shrink-0" aria-hidden="true" />
                            <span>{h.name}</span>
                          </h3>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                              h.source === 'OSM'
                                ? 'bg-[var(--sc-slate-100)] text-[var(--color-ink-muted)]'
                                : 'bg-[var(--color-primary-soft)] text-[var(--color-primary)]'
                            }`}
                          >
                            {h.source === 'OSM' ? 'OpenStreetMap' : 'SmartCare Partner'}
                          </span>
                        </div>
                        <p className="text-sm text-[var(--color-ink-muted)] m-0 mt-1">
                          {h.address}, {h.city}
                        </p>
                      </div>
                      <div className="text-right shrink-0">
                        {h.rating != null && h.rating > 0 && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-[var(--sc-slate-100)] px-2.5 py-0.5 text-xs sm:text-sm font-medium text-[var(--color-ink)]">
                            <Star className="h-3.5 w-3.5 text-[var(--color-warning)]" aria-hidden="true" />
                            <span className="font-mono-tabular">{h.rating.toFixed(1)}</span>
                          </span>
                        )}
                        {h.distanceKm != null && (
                          <span className="block mt-1 font-mono-tabular text-xs sm:text-sm text-[var(--color-ink-muted)]">
                            {h.distanceKm} km
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs sm:text-sm text-[var(--color-ink-muted)]">
                      <span>{h.specialties.slice(0, 3).join(' · ')}</span>
                      <div className="flex items-center gap-3">
                        <span className="inline-flex items-center gap-1 font-mono-tabular text-[var(--color-ink)]">
                          <Phone className="h-3.5 w-3.5" aria-hidden="true" />
                          {h.phone}
                        </span>
                        <a
                          href={dirUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(e) => e.stopPropagation()}
                          className="inline-flex items-center gap-1 font-medium text-[var(--color-primary)] hover:underline"
                        >
                          <span>Directions</span>
                          <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                        </a>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        </div>

        <div className="lg:col-span-6 space-y-3.5">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-xl font-semibold text-[var(--color-ink)] m-0">
              Verified Specialists ({doctors.length})
            </h2>
            <span className="text-xs text-[var(--color-ink-subtle)]">
              Sorted nearest to your selected location
            </span>
          </div>

          {doctors.length === 0 ? (
            <div className="sc-card p-6 text-base text-[var(--color-ink-muted)]">
              No specialist doctors match the active filters. Try clearing the department or rating filter.
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              {doctors.map((d) => (
                <article key={d.id} className="sc-card p-5 flex flex-col justify-between gap-3.5">
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="text-base font-semibold text-[var(--color-ink)] m-0">{d.fullName}</h3>
                        <p className="text-sm font-medium text-[var(--color-primary)] m-0 mt-0.5">{d.specialization}</p>
                      </div>
                      <span className="font-mono-tabular text-sm font-semibold text-[var(--color-ink)]">
                        ₹{d.consultationFee}
                      </span>
                    </div>
                    <p className="mt-2.5 text-sm text-[var(--color-ink-muted)] m-0">
                      {d.qualification} · {d.experienceYears} yrs exp
                    </p>
                    <p className="mt-1 text-sm text-[var(--color-ink-muted)] m-0">
                      {d.hospitalName} ({d.hospitalCity})
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--color-border)] pt-3 text-xs sm:text-sm text-[var(--color-ink-muted)]">
                    <span>{d.availabilityHours}</span>
                    <div className="flex items-center gap-2">
                      {d.teleconsultAvailable && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[var(--color-success-soft)] px-2.5 py-0.5 text-xs font-medium text-[var(--color-success)]">
                          <Video className="h-3.5 w-3.5" aria-hidden="true" />
                          Video
                        </span>
                      )}
                      {d.distanceKm != null && <span className="font-mono-tabular">{d.distanceKm} km</span>}
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
