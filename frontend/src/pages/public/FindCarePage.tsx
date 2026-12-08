import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Building2,
  Clock,
  ExternalLink,
  LocateFixed,
  Map as MapIcon,
  MapPin,
  Phone,
  RefreshCw,
  Search,
  Star,
  Video,
} from 'lucide-react';
import { DoctorItem, HospitalItem, smartcareApi } from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import { DoctorPortraitBadge, FacilityCardGraphic } from '../../components/Illustrations';
import { OpenStreetMapView } from '../../components/OpenStreetMapView';
import { AlertBanner, EmptyState } from '../../components/ui/UiPrimitives';

const CARE_CATEGORIES = [
  { key: 'ALL', label: 'All Facilities' },
  { key: 'Hospital', label: 'Hospitals' },
  { key: 'EMERGENCY', label: '24/7 Emergency' },
  { key: 'Clinic', label: 'Clinics' },
  { key: 'Pharmacy', label: 'Pharmacies' },
] as const;

const RADIUS_OPTIONS = [10, 25, 50, 100];

export function FindCarePage() {
  const { token } = useAuth();
  const [searchParams] = useSearchParams();
  const initialSpecialty = searchParams.get('specialty') ?? '';

  const [specialty, setSpecialty] = useState(initialSpecialty);
  const [specializations, setSpecializations] = useState<string[]>([]);
  const [facilityCategory, setFacilityCategory] = useState<(typeof CARE_CATEGORIES)[number]['key']>('ALL');
  const [searchInput, setSearchInput] = useState('');
  const [filterText, setFilterText] = useState('');
  const [activeAreaLabel, setActiveAreaLabel] = useState('Detecting your area...');
  const [locationMode, setLocationMode] = useState<'DETECTING' | 'GPS' | 'IP' | 'SEARCHED' | 'PROMPT'>('DETECTING');

  const [geocoding, setGeocoding] = useState(false);
  const [locatingLive, setLocatingLive] = useState(true);
  const [locationNotice, setLocationNotice] = useState<string | null>(null);

  const [radiusKm, setRadiusKm] = useState(25);
  const [autoSync, setAutoSync] = useState(true);
  const [syncTick, setSyncTick] = useState(0);
  const [lastSyncedAt, setLastSyncedAt] = useState<string>('');

  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [curatedHospitals, setCuratedHospitals] = useState<HospitalItem[]>([]);
  const [customProviders, setCustomProviders] = useState<HospitalItem[]>([]);
  const [osmHospitals, setOsmHospitals] = useState<HospitalItem[]>([]);
  const [doctors, setDoctors] = useState<DoctorItem[]>([]);
  const [teleDoctors, setTeleDoctors] = useState<DoctorItem[]>([]);
  const [selectedHospitalId, setSelectedHospitalId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [apiError, setApiError] = useState<string | null>(null);
  const locationRunIdRef = useRef(0);

  const handleLiveLocation = useCallback(async () => {
    const runId = ++locationRunIdRef.current;
    setLocatingLive(true);
    setLocationNotice(null);

    let gpsResolved = false;
    let ipFallbackAttempted = false;
    let ipCached: Awaited<ReturnType<typeof smartcareApi.geolocateLiveIp>> | null = null;

    const applyIpFallback = async (showGpsPromptNotice: boolean) => {
      if (gpsResolved || runId !== locationRunIdRef.current) return;
      if (ipFallbackAttempted) {
        if (showGpsPromptNotice && ipCached && !ipCached.needsManualLocation && runId === locationRunIdRef.current) {
          setLocationNotice(`Centered on your live region (${ipCached.label}). Allow browser GPS for street-level accuracy.`);
        }
        if (runId === locationRunIdRef.current) setLocatingLive(false);
        return;
      }
      ipFallbackAttempted = true;
      try {
        const ipPlace = await smartcareApi.geolocateLiveIp();
        ipCached = ipPlace;
        if (gpsResolved || runId !== locationRunIdRef.current) return;
        setCoords({ lat: ipPlace.lat, lng: ipPlace.lng });
        setFilterText('');
        setSelectedHospitalId(null);
        if (ipPlace.needsManualLocation) {
          setLocationMode('PROMPT');
          setActiveAreaLabel('Choose your city');
          setLocationNotice('Allow browser location access or enter your city below to view hospitals near you.');
        } else {
          setLocationMode('IP');
          setSearchInput(ipPlace.label);
          setActiveAreaLabel(ipPlace.label);
          if (showGpsPromptNotice) {
            setLocationNotice(`Centered on your live region (${ipPlace.label}). Allow browser GPS for street-level accuracy.`);
          }
        }
      } catch {
        if (!gpsResolved && runId === locationRunIdRef.current) {
          setCoords({ lat: 20.5937, lng: 78.9629 });
          setLocationMode('PROMPT');
          setActiveAreaLabel('Location permission needed');
          setLocationNotice('Please allow browser location access or enter your city above to find nearby care.');
        }
      } finally {
        if (runId === locationRunIdRef.current) setLocatingLive(false);
      }
    };

    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      await applyIpFallback(true);
      return;
    }

    // Center rapidly via IP region while waiting for browser GPS permission
    void applyIpFallback(false);

    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        if (runId !== locationRunIdRef.current) return;
        gpsResolved = true;
        const lat = Number(pos.coords.latitude.toFixed(4));
        const lng = Number(pos.coords.longitude.toFixed(4));
        setCoords({ lat, lng });
        setFilterText('');
        setSelectedHospitalId(null);
        setLocationMode('GPS');
        setLocationNotice(null);
        try {
          const place = await smartcareApi.reverseGeocodeCoords(lat, lng);
          if (runId !== locationRunIdRef.current) return;
          setSearchInput(place.label);
          setActiveAreaLabel(place.label);
        } catch {
          if (runId !== locationRunIdRef.current) return;
          setSearchInput('Live GPS Location');
          setActiveAreaLabel('Live GPS Location');
        } finally {
          if (runId === locationRunIdRef.current) setLocatingLive(false);
        }
      },
      () => {
        if (!gpsResolved && runId === locationRunIdRef.current) {
          void applyIpFallback(true);
        }
      },
      { enableHighAccuracy: false, timeout: 4500, maximumAge: 60000 }
    );
  }, []);

  useEffect(() => {
    smartcareApi.getSpecializations().then(setSpecializations).catch(() => {});
  }, []);

  useEffect(() => {
    if (!token) return;
    smartcareApi
      .getPreferences(token)
      .then((prefs) => {
        if (prefs.preferredRadiusKm && RADIUS_OPTIONS.includes(prefs.preferredRadiusKm)) {
          setRadiusKm(prefs.preferredRadiusKm);
        }
      })
      .catch(() => {});
  }, [token]);

  useEffect(() => {
    void handleLiveLocation();
  }, [handleLiveLocation]);

  useEffect(() => {
    if (!autoSync) return;
    const intervalId = window.setInterval(() => {
      setSyncTick((t) => t + 1);
    }, 60000);
    return () => window.clearInterval(intervalId);
  }, [autoSync]);

  useEffect(() => {
    if (!coords) return;
    let active = true;
    setLoading(true);
    setApiError(null);

    const params: Record<string, string> = {
      lat: String(coords.lat),
      lng: String(coords.lng),
      radiusKm: String(radiusKm),
    };
    if (specialty) params.specialty = specialty;
    if (filterText.trim()) params.q = filterText.trim();
    if (facilityCategory === 'EMERGENCY') params.emergencyOnly = 'true';

    const curatedReq = Promise.all([
      smartcareApi.searchHospitals(params),
      smartcareApi.searchDoctors(params),
      smartcareApi.listCustomProviders(coords).catch(() => [] as HospitalItem[]),
    ]);

    const osmReq = smartcareApi
      .searchOsmHospitals(coords.lat, coords.lng, Math.min(Math.max(radiusKm, 5), 35))
      .catch(() => [] as HospitalItem[]);

    Promise.all([curatedReq, osmReq])
      .then(([[hList, dList, customList], osmList]) => {
        if (!active) return;
        setCuratedHospitals(hList.map((h) => ({ ...h, facilityType: h.facilityType || 'Hospital', source: 'CURATED' })));
        setCustomProviders(customList);
        setOsmHospitals(osmList);
        setDoctors(dList);
        setLastSyncedAt(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }));

        if (dList.length === 0) {
          smartcareApi
            .searchDoctors(specialty ? { specialty } : {})
            .then((allDocs) => {
              if (active) setTeleDoctors(allDocs.filter((d) => d.teleconsultAvailable));
            })
            .catch(() => {});
        } else {
          setTeleDoctors([]);
        }
      })
      .catch(() => {
        if (active) setApiError('Unable to load hospital and specialist records right now. Please try again.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [coords, radiusKm, specialty, filterText, facilityCategory, syncTick]);

  const combinedHospitals = useMemo(() => {
    const queryLower = filterText.trim().toLowerCase();
    const allBase = [
      ...curatedHospitals,
      ...customProviders.filter((p) => {
        if (!specialty) return true;
        return p.specialties.some((s) => s.toLowerCase().includes(specialty.toLowerCase()));
      }),
      ...osmHospitals,
    ];

    const filtered = allBase.filter((h) => {
      if (facilityCategory === 'EMERGENCY' && !h.emergencyAvailable) return false;
      if (
        (facilityCategory === 'Hospital' || facilityCategory === 'Clinic' || facilityCategory === 'Pharmacy') &&
        (h.facilityType || 'Hospital') !== facilityCategory
      ) {
        return false;
      }
      if (h.distanceKm != null && h.distanceKm > radiusKm) return false;
      if (
        queryLower &&
        !h.name.toLowerCase().includes(queryLower) &&
        !h.city.toLowerCase().includes(queryLower) &&
        !h.address.toLowerCase().includes(queryLower)
      ) {
        return false;
      }
      return true;
    });

    filtered.sort((a, b) => (a.distanceKm ?? 9999) - (b.distanceKm ?? 9999));
    return filtered;
  }, [curatedHospitals, customProviders, osmHospitals, filterText, facilityCategory, radiusKm, specialty]);

  useEffect(() => {
    if (typeof sessionStorage === 'undefined' || combinedHospitals.length === 0) return;
    try {
      combinedHospitals.slice(0, 30).forEach((h) => {
        sessionStorage.setItem(`smartcare_facility_${h.id}`, JSON.stringify(h));
      });
    } catch {
      // Ignore storage quota errors
    }
  }, [combinedHospitals]);

  const handleSelectHospital = useCallback((id: number) => {
    setSelectedHospitalId(id);
  }, []);

  async function handleUnifiedSearch(e: React.FormEvent) {
    e.preventDefault();
    const term = searchInput.trim();
    if (!term) {
      setFilterText('');
      setLocationNotice(null);
      return;
    }
    if (term.length < 2) return;

    const lower = term.toLowerCase();
    const matchesLoadedFacility = [...curatedHospitals, ...customProviders, ...osmHospitals].some((h) =>
      h.name.toLowerCase().includes(lower)
    );
    if (matchesLoadedFacility) {
      setFilterText(term);
      setLocationNotice(`Filtering visible listings matching "${term}".`);
      return;
    }

    setGeocoding(true);
    setLocationNotice(null);

    try {
      const places = await smartcareApi.geocodeLocation(term);
      if (places.length > 0) {
        setCoords({ lat: places[0].lat, lng: places[0].lng });
        setActiveAreaLabel(places[0].label.split(',')[0]);
        setLocationMode('SEARCHED');
        setFilterText('');
        setSelectedHospitalId(null);
      } else {
        setFilterText(term);
        setLocationNotice(`Filtering visible listings for "${term}".`);
      }
    } catch {
      setFilterText(term);
    } finally {
      setGeocoding(false);
    }
  }

  const activeCoords = coords ?? { lat: 20.5937, lng: 78.9629 };
  const displayedDoctors = doctors.length > 0 ? doctors : teleDoctors;

  return (
    <div className="space-y-6 w-full">
      {/* Header + Live Sync Controls */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div className="space-y-1">
          <h1 className="text-2xl sm:text-3xl font-semibold text-[var(--color-navy)] m-0">
            Find Hospitals &amp; Specialists Near You
          </h1>
          <p className="text-sm sm:text-base text-[var(--color-ink-muted)] m-0">
            Live OpenStreetMap locations detected around your area, with nearby facilities and specialists listed below.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => void handleLiveLocation()}
            disabled={locatingLive}
            className="sc-btn-primary inline-flex items-center gap-2 text-sm"
          >
            <LocateFixed className="h-4 w-4" aria-hidden="true" />
            <span>{locatingLive ? 'Detecting location...' : 'Use Live Location'}</span>
          </button>

          <button
            type="button"
            onClick={() => setSyncTick((t) => t + 1)}
            disabled={loading}
            className="sc-btn-secondary inline-flex items-center gap-1.5 text-sm"
            aria-label="Refresh live hospital and doctor data"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span>Refresh Live Data</span>
          </button>
        </div>
      </div>

      {/* Simplified Unified Search & Filter Row */}
      <div className="sc-card p-5 space-y-4 w-full">
        <form onSubmit={handleUnifiedSearch} className="grid gap-3 md:grid-cols-12 items-end">
          <div className="space-y-1 md:col-span-6">
            <label htmlFor="osm-place-input" className="block text-sm font-medium text-[var(--color-navy)]">
              Your city, neighborhood, or hospital name
            </label>
            <div className="flex gap-2">
              <input
                id="osm-place-input"
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Enter your city, area, or hospital name..."
                className="sc-input text-sm"
              />
              <button
                type="submit"
                disabled={geocoding}
                className="sc-btn-primary shrink-0 inline-flex items-center gap-1.5 text-sm"
              >
                <Search className="h-4 w-4" aria-hidden="true" />
                <span>{geocoding ? 'Searching...' : 'Search'}</span>
              </button>
            </div>
          </div>

          <div className="space-y-1 md:col-span-4">
            <label htmlFor="specialty-filter" className="block text-sm font-medium text-[var(--color-navy)]">
              Medical Specialty
            </label>
            <select
              id="specialty-filter"
              value={specialty}
              onChange={(e) => setSpecialty(e.target.value)}
              className="sc-input text-sm"
            >
              <option value="">All specialties</option>
              {specializations.map((spec) => (
                <option key={spec} value={spec}>
                  {spec}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1 md:col-span-2">
            <label htmlFor="radius-select" className="block text-sm font-medium text-[var(--color-navy)]">
              Distance
            </label>
            <select
              id="radius-select"
              value={radiusKm}
              onChange={(e) => setRadiusKm(Number(e.target.value))}
              className="sc-input text-sm"
            >
              {RADIUS_OPTIONS.map((km) => (
                <option key={km} value={km}>
                  Within {km} km
                </option>
              ))}
            </select>
          </div>
        </form>

        {/* Clean Category Pills + Auto-Sync */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex flex-wrap items-center gap-2">
            {CARE_CATEGORIES.map((cat) => {
              const active = facilityCategory === cat.key;
              return (
                <button
                  key={cat.key}
                  type="button"
                  onClick={() => setFacilityCategory(cat.key)}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors ${
                    active
                      ? 'bg-[var(--color-navy)] text-white'
                      : 'border border-[var(--color-border)] bg-white text-[var(--color-navy)] hover:border-[var(--color-primary)] hover:bg-[var(--color-primary-soft)]'
                  }`}
                >
                  {cat.label}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-4 text-xs text-[var(--color-ink-muted)]">
            <label className="inline-flex items-center gap-1.5 cursor-pointer text-[var(--color-navy)] font-medium">
              <input
                type="checkbox"
                checked={autoSync}
                onChange={(e) => setAutoSync(e.target.checked)}
                className="h-4 w-4 accent-[var(--color-primary)]"
              />
              <span>Auto-sync live updates (60s)</span>
            </label>
            {lastSyncedAt && (
              <span className="inline-flex items-center gap-1 font-mono-tabular">
                <Clock className="h-3.5 w-3.5 text-[var(--color-success)]" aria-hidden="true" />
                Updated {lastSyncedAt}
              </span>
            )}
          </div>
        </div>

        {locationNotice && (
          <AlertBanner tone={locationMode === 'PROMPT' ? 'warning' : 'info'}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span>{locationNotice}</span>
              {filterText && (
                <button
                  type="button"
                  onClick={() => {
                    setFilterText('');
                    setLocationNotice(null);
                  }}
                  className="text-xs font-semibold text-[var(--color-primary)] hover:underline"
                >
                  Clear text filter
                </button>
              )}
            </div>
          </AlertBanner>
        )}
        {apiError && <AlertBanner tone="danger" role="alert">{apiError}</AlertBanner>}
      </div>

      {/* WIDE RECTANGLE OPENSTREETMAP ON TOP */}
      <section aria-label="Interactive facility map" className="space-y-3 w-full">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-medium text-[var(--color-navy)]">
            <MapIcon className="h-4 w-4 text-[var(--color-primary)]" aria-hidden="true" />
            <span>Interactive OpenStreetMap</span>
          </span>

          <span className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-medium text-[var(--color-navy)]">
            <MapPin className="h-4 w-4 text-[var(--color-primary)]" aria-hidden="true" />
            <span>
              {locationMode === 'GPS' ? 'Live GPS: ' : locationMode === 'IP' ? 'Live Region: ' : 'Area: '}
              {activeAreaLabel}
            </span>
          </span>
        </div>

        <OpenStreetMapView
          userCoords={activeCoords}
          hospitals={combinedHospitals}
          selectedId={selectedHospitalId}
          onSelect={handleSelectHospital}
          heightClass="h-[380px] sm:h-[440px] lg:h-[480px]"
        />
      </section>

      {/* HOSPITAL & CLINIC DETAILS BELOW MAP */}
      <section aria-labelledby="hospitals-list-heading" className="space-y-4 w-full">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="hospitals-list-heading" className="text-xl font-semibold text-[var(--color-navy)] m-0">
            Nearby Hospitals &amp; Clinics ({loading ? 'Searching...' : combinedHospitals.length})
          </h2>
          <span className="text-xs text-[var(--color-ink-muted)]">
            Click any card to focus its pin on the map or inspect full contact information.
          </span>
        </div>

        {loading ? (
          <div className="sc-card p-6 text-sm text-[var(--color-ink-muted)]">
            Fetching live healthcare places around {activeAreaLabel}...
          </div>
        ) : combinedHospitals.length === 0 ? (
          <EmptyState
            icon={Building2}
            title="No facilities found in this radius"
            description="Try clicking Use Live Location, increasing Distance above, or switching back to All Facilities."
          />
        ) : (
          <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
            {combinedHospitals.slice(0, 18).map((h) => {
              const dirUrl = `https://www.openstreetmap.org/directions?engine=fossgis_osrm_car&route=${activeCoords.lat},${activeCoords.lng};${h.latitude},${h.longitude}`;
              const badgeLabel = h.facilityType || (h.source === 'OSM' ? 'OpenStreetMap' : 'Verified Facility');
              const isVerified = h.source !== 'OSM';

              return (
                <article
                  key={h.id}
                  onClick={() => setSelectedHospitalId(h.id)}
                  className={`sc-card cursor-pointer overflow-hidden flex flex-col justify-between transition-all ${
                    selectedHospitalId === h.id
                      ? 'border-[var(--color-primary)] ring-2 ring-[var(--color-primary)]/40'
                      : 'hover:border-[var(--color-border-strong)]'
                  }`}
                >
                  <div>
                    <FacilityCardGraphic
                      facilityType={h.facilityType}
                      emergency={h.emergencyAvailable}
                      verified={isVerified}
                    />
                    <div className="p-5 space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="rounded-full bg-[var(--color-primary-soft)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--color-navy)]">
                              {badgeLabel}
                            </span>
                            {h.emergencyAvailable && (
                              <span className="rounded-full bg-[var(--color-success-soft)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--color-success)]">
                                24/7 Emergency
                              </span>
                            )}
                          </div>
                          <h3 className="text-base font-semibold text-[var(--color-navy)] m-0">
                            <Link
                              to={`/find-care/${h.id}`}
                              state={{ hospital: h }}
                              onClick={(e) => e.stopPropagation()}
                              className="text-[var(--color-navy)] hover:text-[var(--color-primary)] hover:underline"
                            >
                              {h.name}
                            </Link>
                          </h3>
                        </div>

                        <div className="text-right shrink-0">
                          {h.rating > 0 && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-[var(--color-primary-soft)] px-2.5 py-0.5 text-xs font-medium text-[var(--color-navy)]">
                              <Star className="h-3 w-3 text-[var(--color-warning)]" aria-hidden="true" />
                              <span className="font-mono-tabular">{h.rating.toFixed(1)}</span>
                            </span>
                          )}
                          {h.distanceKm != null && (
                            <span className="block mt-1 font-mono-tabular text-xs font-semibold text-[var(--color-ink-muted)]">
                              {h.distanceKm} km
                            </span>
                          )}
                        </div>
                      </div>

                      <p className="text-xs sm:text-sm text-[var(--color-ink-muted)] m-0">
                        {h.address}, {h.city}
                      </p>
                      <p className="text-xs text-[var(--color-ink)] m-0">
                        {h.specialties.slice(0, 3).join(' · ')}
                      </p>
                    </div>
                  </div>

                  <div className="border-t border-[var(--color-border)] bg-[var(--color-bg)] px-5 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="inline-flex items-center gap-1 font-mono-tabular text-[var(--color-navy)]">
                      <Phone className="h-3.5 w-3.5 text-[var(--color-primary)]" aria-hidden="true" />
                      {h.phone}
                    </span>
                    <div className="flex items-center gap-3">
                      <Link
                        to={`/find-care/${h.id}`}
                        state={{ hospital: h }}
                        onClick={(e) => e.stopPropagation()}
                        className="font-medium text-[var(--color-navy)] hover:text-[var(--color-primary)] hover:underline"
                      >
                        Details
                      </Link>
                      <a
                        href={dirUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        className="inline-flex items-center gap-1 font-medium text-[var(--color-primary)] hover:underline"
                      >
                        <span>Directions</span>
                        <ExternalLink className="h-3 w-3" aria-hidden="true" />
                      </a>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* DOCTORS & SPECIALISTS BELOW HOSPITALS */}
      <section aria-labelledby="doctors-list-heading" className="space-y-4 w-full">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="doctors-list-heading" className="text-xl font-semibold text-[var(--color-navy)] m-0">
            {doctors.length === 0 && displayedDoctors.length > 0
              ? `Online Teleconsultation Specialists (${displayedDoctors.length})`
              : `Specialist Doctors Directory (${loading ? 'Loading...' : displayedDoctors.length})`}
          </h2>
          <span className="text-xs text-[var(--color-ink-muted)]">
            {doctors.length === 0 && displayedDoctors.length > 0
              ? 'Available nationwide via video consultation regardless of your city.'
              : 'Call the affiliated hospital directly to confirm live appointment slots.'}
          </span>
        </div>

        {loading ? (
          <div className="sc-card p-6 text-sm text-[var(--color-ink-muted)]">Loading specialist profiles...</div>
        ) : displayedDoctors.length === 0 ? (
          <EmptyState
            icon={Building2}
            title="No specialists matched this specialty"
            description="Switch Medical Specialty back to All specialties to view available teleconsultation doctors."
          />
        ) : (
          <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
            {displayedDoctors.map((d) => (
              <article key={d.id} className="sc-card p-5 flex flex-col justify-between gap-4">
                <div className="flex items-start gap-4">
                  <DoctorPortraitBadge name={d.fullName} />
                  <div className="flex-1 min-w-0 space-y-1">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="text-base font-semibold text-[var(--color-navy)] m-0">{d.fullName}</h3>
                        <p className="text-xs font-semibold text-[var(--color-primary)] m-0">{d.specialization}</p>
                      </div>
                      <span className="font-mono-tabular text-sm font-semibold text-[var(--color-navy)]">
                        ₹{d.consultationFee}
                      </span>
                    </div>
                    <p className="text-xs text-[var(--color-ink-muted)] m-0">
                      {d.qualification} · {d.experienceYears} yrs experience
                    </p>
                    <Link
                      to={`/find-care/${d.hospitalId}`}
                      className="inline-block text-xs font-medium text-[var(--color-navy)] hover:text-[var(--color-primary)] hover:underline"
                    >
                      {d.hospitalName} ({d.hospitalCity})
                    </Link>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--color-border)] pt-3 text-xs text-[var(--color-ink-muted)]">
                  <span>{d.availabilityHours}</span>
                  <div className="flex items-center gap-2">
                    {d.teleconsultAvailable && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[var(--color-success-soft)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--color-success)]">
                        <Video className="h-3 w-3" aria-hidden="true" />
                        Teleconsult
                      </span>
                    )}
                    {d.distanceKm != null && <span className="font-mono-tabular">{d.distanceKm} km</span>}
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      <AlertBanner tone="info" title="How Live Healthcare Updates Work">
        Hospital, clinic, and pharmacy markers sync live from OpenStreetMap around your GPS or searched area every 60 seconds, combined with verified SmartCare clinics published by administrators. Call clinic phone numbers directly before visiting to confirm walk-in doctor queues and live bed availability.
      </AlertBanner>
    </div>
  );
}
