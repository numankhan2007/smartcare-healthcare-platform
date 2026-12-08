import { useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { ArrowLeft, Building2, ExternalLink, MapPin, Phone, Star, Video } from 'lucide-react';
import { DoctorItem, HospitalItem, smartcareApi } from '../../lib/api';
import { AlertBanner, EmptyState } from '../../components/ui/UiPrimitives';

function readCachedFacility(numId: number): HospitalItem | null {
  try {
    const raw = window.sessionStorage.getItem(`smartcare_facility_${numId}`);
    return raw ? (JSON.parse(raw) as HospitalItem) : null;
  } catch {
    return null;
  }
}

export function ProviderDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const location = useLocation();
  const stateHospital = (location.state as { hospital?: HospitalItem } | null)?.hospital ?? null;

  const [hospital, setHospital] = useState<HospitalItem | null>(() => {
    if (stateHospital) return stateHospital;
    const numId = Number(id);
    return !Number.isNaN(numId) ? readCachedFacility(numId) : null;
  });
  const [doctors, setDoctors] = useState<DoctorItem[]>([]);
  const [loading, setLoading] = useState(!hospital);
  const [loadingDoctors, setLoadingDoctors] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) {
      setLoading(false);
      setLoadingDoctors(false);
      return;
    }
    let active = true;
    const numId = Number(id);
    if (Number.isNaN(numId)) {
      setError('Invalid facility identifier.');
      setLoading(false);
      setLoadingDoctors(false);
      return;
    }

    const cachedOrState =
      stateHospital && stateHospital.id === numId ? stateHospital : readCachedFacility(numId);

    if (cachedOrState) {
      setHospital(cachedOrState);
      setLoading(false);
      setLoadingDoctors(true);
      smartcareApi
        .searchDoctors({})
        .then((allDocs) => {
          if (active) setDoctors(allDocs.filter((d) => d.hospitalId === cachedOrState.id));
        })
        .catch(() => {})
        .finally(() => {
          if (active) setLoadingDoctors(false);
        });
      return () => {
        active = false;
      };
    }

    setLoading(true);
    setLoadingDoctors(true);
    setError(null);

    Promise.all([smartcareApi.getHospitalById(numId), smartcareApi.searchDoctors({})])
      .then(([h, allDocs]) => {
        if (!active) return;
        setHospital(h);
        setDoctors(allDocs.filter((d) => d.hospitalId === h.id));
      })
      .catch(async () => {
        try {
          const [custom, allDocs] = await Promise.all([
            smartcareApi.listCustomProviders(),
            smartcareApi.searchDoctors({}).catch(() => [] as DoctorItem[]),
          ]);
          const match = custom.find((p) => p.id === numId) ?? null;
          if (active && match) {
            setHospital(match);
            setDoctors(allDocs.filter((d) => d.hospitalId === match.id));
            return;
          }
        } catch {
          // fall through to not-found message
        }
        if (active) setError('Facility details could not be loaded or this OpenStreetMap listing expired from session cache.');
      })
      .finally(() => {
        if (active) {
          setLoading(false);
          setLoadingDoctors(false);
        }
      });

    return () => {
      active = false;
    };
  }, [id, stateHospital]);

  if (loading) {
    return <div className="sc-card p-8 text-sm text-[var(--color-ink-muted)]">Loading facility record...</div>;
  }

  if (error || !hospital) {
    return (
      <div className="space-y-4">
        <EmptyState
          icon={Building2}
          title="Facility Not Found"
          description={error ?? 'This healthcare provider record could not be retrieved.'}
          actionLabel="Back to Find Care"
          actionTo="/find-care"
        />
      </div>
    );
  }

  const lat = Number(hospital.latitude ?? 0);
  const lng = Number(hospital.longitude ?? 0);
  const rating = Number(hospital.rating ?? 0);
  const specialties = Array.isArray(hospital.specialties) ? hospital.specialties : [];
  const directionsUrl = `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lng}#map=16/${lat}/${lng}`;

  return (
    <div className="space-y-6 w-full">
      <Link to="/find-care" className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--color-primary)] hover:underline">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        <span>Back to Find Care</span>
      </Link>

      <AlertBanner tone="info">
        Contact the hospital or clinic directly by phone to confirm specialist schedules, walk-in hours, and emergency intake availability before traveling.
      </AlertBanner>

      <section className="sc-card p-6 sm:p-8 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[var(--color-border)] pb-4">
          <div className="space-y-1">
            <span className="text-xs font-semibold uppercase tracking-wide text-[var(--color-primary)]">
              {hospital.facilityType || (hospital.source === 'OSM' ? 'OpenStreetMap Healthcare Listing' : 'Verified Healthcare Facility')}
            </span>
            <h1 className="text-2xl sm:text-3xl font-semibold text-[var(--color-navy)] m-0">{hospital.name}</h1>
            <p className="text-sm text-[var(--color-ink-muted)] flex items-center gap-1.5 m-0">
              <MapPin className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                {hospital.address}, {hospital.city}
              </span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {rating > 0 && (
              <span className="inline-flex items-center gap-1 rounded-full bg-[var(--color-primary-soft)] px-3 py-1 text-sm font-medium text-[var(--color-navy)]">
                <Star className="h-4 w-4 text-[var(--color-warning)]" aria-hidden="true" />
                <span className="font-mono-tabular">{rating.toFixed(1)}</span>
              </span>
            )}
            <span
              className={`rounded-full px-3 py-1 text-xs font-medium ${
                hospital.emergencyAvailable
                  ? 'bg-[var(--color-success-soft)] text-[var(--color-success)]'
                  : 'bg-[var(--color-bg)] text-[var(--color-ink-muted)] border border-[var(--color-border)]'
              }`}
            >
              {hospital.emergencyAvailable ? '24/7 Emergency Flagged' : 'Outpatient Hours'}
            </span>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 text-sm">
          <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] p-4 space-y-1">
            <span className="text-xs font-semibold text-[var(--color-ink-muted)]">Direct Contact Phone</span>
            <p className="text-base font-medium text-[var(--color-navy)] font-mono-tabular flex items-center gap-2 m-0">
              <Phone className="h-4 w-4 text-[var(--color-primary)]" aria-hidden="true" />
              <span>{hospital.phone || 'Not listed'}</span>
            </p>
          </div>
          <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] p-4 space-y-1">
            <span className="text-xs font-semibold text-[var(--color-ink-muted)]">Map Location</span>
            <p className="m-0">
              <a
                href={directionsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--color-primary)] hover:underline"
              >
                <span>
                  Open on OpenStreetMap ({lat.toFixed(4)}, {lng.toFixed(4)})
                </span>
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
            </p>
          </div>
        </div>

        {specialties.length > 0 && (
          <div className="space-y-2">
            <h2 className="text-base font-semibold text-[var(--color-navy)] m-0">Available Departments &amp; Specialties</h2>
            <div className="flex flex-wrap gap-2">
              {specialties.map((s) => (
                <span
                  key={s}
                  className="rounded-full border border-[var(--color-primary-border)] bg-[var(--color-primary-soft)] px-3 py-1 text-xs font-medium text-[var(--color-navy)]"
                >
                  {s}
                </span>
              ))}
            </div>
          </div>
        )}
      </section>

      <section aria-labelledby="facility-doctors-heading" className="space-y-3">
        <h2 id="facility-doctors-heading" className="text-xl font-semibold text-[var(--color-navy)] m-0">
          Specialists Listed at This Facility ({loadingDoctors ? 'Loading...' : doctors.length})
        </h2>
        {loadingDoctors ? (
          <div className="sc-card p-5 text-sm text-[var(--color-ink-muted)]">Loading affiliated specialists...</div>
        ) : doctors.length === 0 ? (
          <div className="sc-card p-5 text-sm text-[var(--color-ink-muted)]">
            No individual specialists are listed on file for this external map entry; contact the hospital desk above to confirm doctors on duty.
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {doctors.map((d) => (
              <article key={d.id} className="sc-card p-5 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-base font-semibold text-[var(--color-navy)] m-0">{d.fullName}</h3>
                    <p className="text-xs font-medium text-[var(--color-primary)] m-0">{d.specialization}</p>
                  </div>
                  <span className="font-mono-tabular text-sm font-semibold text-[var(--color-navy)]">
                    ₹{d.consultationFee}
                  </span>
                </div>
                <p className="text-xs text-[var(--color-ink-muted)] m-0">
                  {d.qualification} · {d.experienceYears} yrs experience · {d.availabilityHours}
                </p>
                {d.teleconsultAvailable && (
                  <span className="inline-flex items-center gap-1 text-xs font-medium text-[var(--color-success)]">
                    <Video className="h-3.5 w-3.5" aria-hidden="true" />
                    Teleconsultation Available
                  </span>
                )}
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
