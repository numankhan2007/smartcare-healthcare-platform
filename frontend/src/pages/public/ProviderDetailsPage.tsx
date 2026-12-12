import { useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { ArrowLeft, Building2, Clock, ExternalLink, Globe, MapPin, Phone, Sparkles, Star, Video } from 'lucide-react';
import { DoctorItem, HospitalItem, ProviderEnrichmentResponse, resolveApiUrl, smartcareApi } from '../../lib/api';
import { AlertBanner, EmptyState } from '../../components/ui/UiPrimitives';
import { AiWorkingIndicator } from '../../components/ui/WorkingStatus';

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
  const [aiGuide, setAiGuide] = useState<ProviderEnrichmentResponse | null>(null);
  const [enrichingAi, setEnrichingAi] = useState(false);
  const [imgBroken, setImgBroken] = useState(false);

  async function loadFacilityGuide(target: HospitalItem) {
    setEnrichingAi(true);
    try {
      const res = await smartcareApi.enrichProviderWithAi({
        name: target.name,
        facilityType: target.facilityType,
        address: target.address,
        city: target.city,
        specialties: target.specialties,
        openingHours: target.openingHours,
        website: target.website,
        emergencyAvailable: target.emergencyAvailable,
        osmTags: target.osmTags,
      });
      setAiGuide(res);
    } catch {
      setAiGuide(null);
    } finally {
      setEnrichingAi(false);
    }
  }

  useEffect(() => {
    if (hospital) {
      setImgBroken(false);
      void loadFacilityGuide(hospital);
    }
  }, [hospital?.id]);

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

      <section className="sc-card overflow-hidden">
        {hospital.imageUrl && !imgBroken && (
          <div className="relative h-56 sm:h-72 w-full bg-slate-100">
            <img
              src={resolveApiUrl(hospital.imageUrl)}
              alt={`${hospital.name} exterior or practice`}
              onError={() => setImgBroken(true)}
              className="h-full w-full object-cover"
            />
            {hospital.osmTags?.imageCredit && (
              <span className="absolute bottom-3 right-3 rounded-lg bg-black/70 px-2.5 py-1 text-xs font-medium text-white">
                Photo source: {hospital.osmTags.imageCredit}
              </span>
            )}
          </div>
        )}
        <div className="p-6 sm:p-8 space-y-5">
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

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 text-sm">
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
          {(hospital.openingHours || hospital.website || hospital.osmTags?.wheelchair || hospital.osmTags?.operator) && (
            <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] p-4 space-y-1.5 sm:col-span-2 lg:col-span-1">
              <span className="text-xs font-semibold text-[var(--color-ink-muted)]">Directory Metadata</span>
              {hospital.openingHours && (
                <p className="text-xs text-[var(--color-navy)] flex items-center gap-1.5 m-0">
                  <Clock className="h-3.5 w-3.5 text-[var(--color-primary)] shrink-0" aria-hidden="true" />
                  <span>{hospital.openingHours}</span>
                </p>
              )}
              {hospital.website && (
                <p className="text-xs m-0">
                  <a
                    href={hospital.website.startsWith('http') ? hospital.website : `https://${hospital.website}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[var(--color-primary)] hover:underline break-all"
                  >
                    <Globe className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>Official website</span>
                  </a>
                </p>
              )}
              {hospital.osmTags?.wheelchair && (
                <p className="text-xs text-[var(--color-ink-muted)] m-0">Wheelchair access: {hospital.osmTags.wheelchair}</p>
              )}
              {hospital.osmTags?.operator && (
                <p className="text-xs text-[var(--color-ink-muted)] m-0">Operator: {hospital.osmTags.operator}</p>
              )}
            </div>
          )}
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
        </div>
      </section>

      <section aria-labelledby="ai-facility-guide-heading" className="sc-card p-6 sm:p-8 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 id="ai-facility-guide-heading" className="text-lg font-semibold text-[var(--color-navy)] flex items-center gap-2 m-0">
              <Sparkles className="h-4 w-4 text-[var(--color-primary)]" aria-hidden="true" />
              <span>AI Facility &amp; Visit Preparation Guide</span>
            </h2>
            <p className="text-xs text-[var(--color-ink-muted)] m-0 mt-0.5">
              Generated strictly from verified directory &amp; OpenStreetMap attributes ({aiGuide?.modelSource ?? 'analyzing...'}).
            </p>
          </div>
          <button
            type="button"
            disabled={enrichingAi}
            onClick={() => void loadFacilityGuide(hospital)}
            className="sc-btn-secondary !min-h-[36px] text-xs"
          >
            {enrichingAi ? 'Analyzing...' : 'Refresh AI Guide'}
          </button>
        </div>

        <AiWorkingIndicator
          active={enrichingAi}
          label="Extracting structured facility preparation guidance with Gemini AI..."
          detail="Reviewing OpenStreetMap attributes, listed departments, and accessibility tags."
          completedText={aiGuide ? aiGuide.overview : undefined}
        />

        {aiGuide && !enrichingAi && (
          <div className="grid gap-4 md:grid-cols-2 text-sm">
            <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] p-4 space-y-2">
              <h3 className="text-sm font-semibold text-[var(--color-navy)] m-0">Listed Services &amp; Hours</h3>
              <ul className="m-0 list-disc pl-4 space-y-1 text-xs text-[var(--color-ink)]">
                {aiGuide.servicesSummary.map((line, i) => (
                  <li key={i}>{line}</li>
                ))}
              </ul>
              <p className="text-xs text-[var(--color-ink-muted)] m-0">{aiGuide.openingHoursSummary}</p>
              <p className="text-xs text-[var(--color-ink-muted)] m-0">{aiGuide.accessibilityNote}</p>
            </div>
            <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] p-4 space-y-2">
              <h3 className="text-sm font-semibold text-[var(--color-navy)] m-0">Before You Visit</h3>
              <ul className="m-0 list-disc pl-4 space-y-1 text-xs text-[var(--color-ink)]">
                {aiGuide.preparationChecklist.map((item, i) => (
                  <li key={i}>{item}</li>
                ))}
              </ul>
              <h4 className="text-xs font-semibold text-[var(--color-navy)] m-0 pt-1">Questions for Desk Call</h4>
              <ul className="m-0 list-disc pl-4 space-y-1 text-xs text-[var(--color-ink-muted)]">
                {aiGuide.questionsForDesk.map((q, i) => (
                  <li key={i}>{q}</li>
                ))}
              </ul>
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
