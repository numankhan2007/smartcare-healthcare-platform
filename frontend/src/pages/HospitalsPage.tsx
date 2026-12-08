import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Building2, MapPin, Phone, Star, Video } from 'lucide-react';
import { DoctorItem, HospitalItem, smartcareApi } from '../lib/api';
import { HospitalRadarSvg } from '../components/Illustrations';

const CITY_PRESETS = [
  { label: 'Bengaluru (12.97, 77.59)', lat: 12.9716, lng: 77.5946 },
  { label: 'Chennai (13.06, 80.25)', lat: 13.0604, lng: 80.2512 },
  { label: 'Hyderabad (17.43, 78.41)', lat: 17.4326, lng: 78.4071 },
];

export function HospitalsPage() {
  const [searchParams] = useSearchParams();
  const initialSpecialty = searchParams.get('specialty') ?? '';

  const [specialty, setSpecialty] = useState(initialSpecialty);
  const [specializations, setSpecializations] = useState<string[]>([]);
  const [query, setQuery] = useState('');
  const [radiusKm, setRadiusKm] = useState(600);
  const [minRating, setMinRating] = useState('4.0');
  const [emergencyOnly, setEmergencyOnly] = useState(false);
  const [coords, setCoords] = useState<{ lat: number; lng: number }>({ lat: 12.9716, lng: 77.5946 });
  const [hospitals, setHospitals] = useState<HospitalItem[]>([]);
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
      radiusKm: String(radiusKm),
      minRating,
    };
    if (specialty) params.specialty = specialty;
    if (query.trim()) params.q = query.trim();
    if (emergencyOnly) params.emergencyOnly = 'true';

    Promise.all([smartcareApi.searchHospitals(params), smartcareApi.searchDoctors(params)])
      .then(([hList, dList]) => {
        if (!active) return;
        setHospitals(hList);
        setDoctors(dList);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [coords, radiusKm, minRating, specialty, query, emergencyOnly]);

  function useBrowserGps() {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition((pos) => {
      setCoords({
        lat: Number(pos.coords.latitude.toFixed(4)),
        lng: Number(pos.coords.longitude.toFixed(4)),
      });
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
          Discover verified clinics and specialists filtered by distance radius, rating, emergency availability, and specialty.
        </p>
      </div>

      {/* Filter Bar */}
      <search>
        <form
          onSubmit={(e) => e.preventDefault()}
          className="sc-card p-5 sm:p-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-12 items-end"
        >
          <div className="space-y-1.5 lg:col-span-3">
            <label htmlFor="hospital-query" className="block text-sm font-medium text-[var(--color-ink)]">
              Search clinic or doctor
            </label>
            <input
              id="hospital-query"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="e.g., ClearView, Bengaluru"
              className="sc-input text-base"
            />
          </div>

          <div className="space-y-1.5 lg:col-span-2">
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

          <div className="space-y-1.5 lg:col-span-2">
            <label htmlFor="city-preset" className="block text-sm font-medium text-[var(--color-ink)]">
              City
            </label>
            <select
              id="city-preset"
              value={`${coords.lat},${coords.lng}`}
              onChange={(e) => {
                const [lat, lng] = e.target.value.split(',').map(Number);
                if (!Number.isNaN(lat) && !Number.isNaN(lng)) setCoords({ lat, lng });
              }}
              className="sc-input text-base"
            >
              {CITY_PRESETS.map((c) => (
                <option key={c.label} value={`${c.lat},${c.lng}`}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5 lg:col-span-3">
            <label htmlFor="radius-range" className="block text-sm font-medium text-[var(--color-ink)] whitespace-nowrap">
              Within <span className="font-mono-tabular">{radiusKm} km</span> &middot; Rating {minRating}+
            </label>
            <div className="flex min-h-12 items-center gap-2.5">
              <input
                id="radius-range"
                type="range"
                min={10}
                max={1500}
                step={10}
                value={radiusKm}
                onChange={(e) => setRadiusKm(Number(e.target.value))}
                className="w-full accent-[var(--color-primary)]"
              />
              <select
                aria-label="Minimum rating"
                value={minRating}
                onChange={(e) => setMinRating(e.target.value)}
                className="h-12 shrink-0 rounded-lg border border-[var(--input-border)] bg-white px-2.5 text-sm"
              >
                <option value="4.0">4.0+</option>
                <option value="4.5">4.5+</option>
                <option value="4.8">4.8+</option>
              </select>
            </div>
          </div>

          <div className="flex flex-col gap-2 lg:col-span-2">
            <label className="inline-flex items-center gap-2 text-sm text-[var(--color-ink)] cursor-pointer whitespace-nowrap">
              <input
                type="checkbox"
                checked={emergencyOnly}
                onChange={(e) => setEmergencyOnly(e.target.checked)}
                className="h-4 w-4 accent-[var(--color-primary)]"
              />
              <span>24/7 emergency</span>
            </label>
            <button type="button" onClick={useBrowserGps} className="sc-btn-secondary w-full text-sm">
              <MapPin className="inline h-4 w-4 mr-1.5" aria-hidden="true" />
              Use my GPS
            </button>
          </div>
        </form>
      </search>

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-5 space-y-4">
          <HospitalRadarSvg
            hospitals={hospitals}
            selectedId={selectedHospitalId}
            onSelect={(id) => setSelectedHospitalId(id)}
          />
          <div className="space-y-3.5">
            <h2 className="text-lg font-semibold text-[var(--color-ink)]">
              Hospitals ({hospitals.length})
            </h2>
            {loading && <p className="text-sm text-[var(--color-ink-muted)]">Searching nearby facilities...</p>}
            {hospitals.map((h) => (
              <article
                key={h.id}
                onClick={() => setSelectedHospitalId(h.id)}
                className={`sc-card cursor-pointer p-5 space-y-2.5 transition-all ${
                  selectedHospitalId === h.id
                    ? 'border-[var(--color-primary)] ring-1 ring-[var(--color-primary)]'
                    : 'hover:border-[var(--color-border-strong)]'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-base font-semibold text-[var(--color-ink)] m-0 flex items-center gap-2">
                      <Building2 className="h-4 w-4 text-[var(--color-primary)]" aria-hidden="true" />
                      <span>{h.name}</span>
                    </h3>
                    <p className="text-sm text-[var(--color-ink-muted)] m-0 mt-1">
                      {h.address}, {h.city}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <span className="inline-flex items-center gap-1 rounded-full bg-[var(--sc-slate-100)] px-2.5 py-1 text-sm font-medium text-[var(--color-ink)]">
                      <Star className="h-3.5 w-3.5 text-[var(--color-warning)]" aria-hidden="true" />
                      <span className="font-mono-tabular">{h.rating.toFixed(1)}</span>
                    </span>
                    {h.distanceKm != null && (
                      <span className="block mt-1 font-mono-tabular text-xs text-[var(--color-ink-muted)]">
                        {h.distanceKm} km
                      </span>
                    )}
                  </div>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-[var(--color-ink-muted)]">
                  <span>{h.specialties.slice(0, 3).join(' · ')}</span>
                  <span className="inline-flex items-center gap-1.5 font-mono-tabular text-[var(--color-ink)]">
                    <Phone className="h-3.5 w-3.5" aria-hidden="true" />
                    {h.phone}
                  </span>
                </div>
              </article>
            ))}
          </div>
        </div>

        <div className="lg:col-span-7 space-y-3.5">
          <h2 className="text-lg font-semibold text-[var(--color-ink)]">
            Matching Specialists ({doctors.length})
          </h2>
          {doctors.length === 0 ? (
            <div className="sc-card p-6 text-base text-[var(--color-ink-muted)]">
              No doctors match the active filters. Try widening your search radius or clearing the specialty filter.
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
