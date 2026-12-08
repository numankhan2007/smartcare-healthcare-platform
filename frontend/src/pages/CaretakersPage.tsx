import React, { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { BellRing, Check, ExternalLink, HeartHandshake, MapPin, Plus, ShieldAlert, Trash2, X } from 'lucide-react';
import { Caregiver, smartcareApi, SosAlert } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { MotionBackdrop } from '../components/MotionBackdrop';
import { MedicalDisclaimer } from '../components/MedicalDisclaimer';
import { SignedOutShowcase } from '../components/SignedOutShowcase';
import { useDialogLightDismiss } from '../lib/useDialogLightDismiss';

export function CaretakersPage({ onAnnounce }: { onAnnounce: (msg: string) => void }) {
  const { token } = useAuth();
  const [searchParams] = useSearchParams();
  const [caregivers, setCaregivers] = useState<Caregiver[]>([]);
  const [alerts, setAlerts] = useState<SosAlert[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [sosMessage, setSosMessage] = useState('Requesting immediate check-in assistance via SmartCare.');
  const [sosLocation, setSosLocation] = useState('Home');
  const [sosCoords, setSosCoords] = useState<{ lat: number; lng: number } | null>(null);

  // Caregiver form state
  const [fullName, setFullName] = useState('');
  const [age, setAge] = useState('38');
  const [relationship, setRelationship] = useState('Family');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [email, setEmail] = useState('');
  const [consent, setConsent] = useState(false);
  const [primaryContact, setPrimaryContact] = useState(true);
  const [formError, setFormError] = useState<string | null>(null);
  const [sosFeedback, setSosFeedback] = useState<string | null>(null);

  const addDialogRef = useRef<HTMLDialogElement | null>(null);
  const sosDialogRef = useRef<HTMLDialogElement | null>(null);
  useDialogLightDismiss(addDialogRef);
  useDialogLightDismiss(sosDialogRef);

  useEffect(() => {
    if (!token) return;
    Promise.all([smartcareApi.listCaregivers(token), smartcareApi.listSosAlerts(token)])
      .then(([cg, al]) => {
        setCaregivers(cg);
        setAlerts(al);
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Unable to load caregiver data.'));
  }, [token]);

  useEffect(() => {
    if (searchParams.get('sos') === '1' && token && sosDialogRef.current && !sosDialogRef.current.open) {
      sosDialogRef.current.showModal();
    }
  }, [searchParams, token]);

  async function handleAddCaregiver(e: React.FormEvent) {
    e.preventDefault();
    if (!token) return;
    setFormError(null);
    const numAge = Number(age);
    if (Number.isNaN(numAge) || numAge < 15 || numAge > 75) {
      setFormError('Caregiver eligibility age must be between 15 and 75 years.');
      return;
    }
    if (!consent) {
      setFormError('Please confirm caregiver safeguarding & consent acknowledgment.');
      return;
    }
    try {
      const created = await smartcareApi.addCaregiver(
        {
          fullName: fullName.trim(),
          age: numAge,
          relationship: relationship.trim(),
          phoneNumber: phoneNumber.trim(),
          email: email.trim() || undefined,
          consentAcknowledged: consent,
          primaryContact,
        },
        token
      );
      setCaregivers((prev) => (primaryContact ? [created, ...prev.map((c) => ({ ...c, primaryContact: false }))] : [...prev, created]));
      setFullName('');
      setPhoneNumber('');
      setEmail('');
      setConsent(false);
      addDialogRef.current?.close();
      onAnnounce(`Caregiver ${created.fullName} added.`);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to add caregiver.');
    }
  }

  async function handleRemoveCaregiver(id: number) {
    if (!token) return;
    await smartcareApi.deleteCaregiver(id, token);
    setCaregivers((prev) => prev.filter((c) => c.id !== id));
    onAnnounce('Caregiver removed.');
  }

  async function confirmSosTrigger() {
    if (!token) return;
    try {
      const res = await smartcareApi.triggerSos(
        {
          message: sosMessage.trim(),
          locationLabel: sosLocation.trim(),
          latitude: sosCoords?.lat,
          longitude: sosCoords?.lng,
        },
        token
      );
      setAlerts((prev) => [res.alert, ...prev]);
      setSosFeedback(`SOS alert sent (${res.notifiedCount} registered caregiver(s) notified). ${res.disclaimer}`);
      onAnnounce('SOS assistance alert triggered.');
      sosDialogRef.current?.close();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to trigger SOS alert.');
    }
  }

  function attachGpsToSos() {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition((pos) => {
      const lat = Number(pos.coords.latitude.toFixed(4));
      const lng = Number(pos.coords.longitude.toFixed(4));
      setSosCoords({ lat, lng });
      setSosLocation((prev) => (prev === 'Home' || !prev.trim() ? `GPS (${lat}, ${lng})` : prev));
    });
  }

  async function resolveAlert(id: number) {
    if (!token) return;
    const updated = await smartcareApi.updateSosStatus(id, 'RESOLVED', token);
    setAlerts((prev) => prev.map((a) => (a.id === id ? updated : a)));
    onAnnounce('SOS alert marked resolved.');
  }

  if (!token) {
    return (
      <SignedOutShowcase
        eyebrow="Safety Network"
        title="Caregiver & SOS Support"
        subtitle="Associate eligible caregivers aged 15–75 with safeguarding consent and trigger quick check-in SOS notifications whenever assistance is needed."
        icon={HeartHandshake}
        imageSrc="/images/hero-navigation.webp"
        previewHeading="Safeguarding & Rapid Check-In"
        ctaLabel="Sign in to continue"
        disclaimerText="SOS assistance is intended as a caregiver communication support tool, not a replacement for official emergency services (112 / 911)."
        features={[
          {
            title: 'Age-Verified Eligibility (15–75)',
            detail: 'Caregiver onboarding validates age bounds and requires explicit safeguarding consent acknowledgment.',
          },
          {
            title: 'Primary & Backup Contacts',
            detail: 'Designate primary emergency family contacts or guardians with phone and relationship context.',
          },
          {
            title: 'One-Tap SOS Alert History',
            detail: 'Broadcast instant check-in requests with location notes and resolve active alerts in real time.',
          },
        ]}
      />
    );
  }

  return (
    <div className="space-y-6">
      {/* Calm SOS Header Panel with subtle ambient GIF */}
      <section className="sc-card-gradient relative overflow-hidden p-5 pb-14 sm:p-8 sm:pb-12">
        <MotionBackdrop
          gifSrc="/images/care-ambient-bg.gif"
          staticWebpSrc="/images/care-ambient-bg.webp"
          label="caregiver ambient waves"
          className="absolute inset-0 h-full w-full opacity-65"
        />

        <div className="relative z-10 flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1.5 max-w-[58ch]">
            <span className="text-xs sm:text-sm font-semibold uppercase tracking-wider text-[var(--color-primary)]">
              Safety Network
            </span>
            <h1 className="text-2xl font-semibold text-[var(--color-ink)] sm:text-4xl m-0">
              Caregiver Network &amp; SOS Assistance
            </h1>
            <p className="text-base leading-relaxed text-[var(--color-ink-muted)] m-0">
              Manage eligible caregivers (15–75 years with consent) and dispatch quick SOS notifications when you need help.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => addDialogRef.current?.showModal()}
              className="sc-btn-secondary inline-flex items-center gap-2 text-sm sm:text-base"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Add Caregiver</span>
            </button>
            <button
              type="button"
              onClick={() => sosDialogRef.current?.showModal()}
              className="inline-flex min-h-12 items-center gap-2 rounded-[var(--sc-radius-sm)] bg-[var(--color-danger)] px-5 py-2.5 text-sm sm:text-base font-semibold text-white transition-opacity hover:opacity-95"
            >
              <ShieldAlert className="h-4 w-4" aria-hidden="true" />
              <span>Trigger SOS Alert</span>
            </button>
          </div>
        </div>
      </section>

      {sosFeedback && (
        <div role="status" className="rounded-xl border border-[var(--color-danger)] bg-[var(--color-danger-soft)] p-4 text-sm text-[var(--color-danger)]">
          {sosFeedback}
        </div>
      )}
      {error && (
        <p role="alert" className="rounded-xl bg-[var(--color-danger-soft)] px-4 py-3 text-sm text-[var(--color-danger)]">
          {error}
        </p>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        <section className="lg:col-span-6 space-y-3.5" aria-labelledby="cg-list-heading">
          <h2 id="cg-list-heading" className="text-xl font-semibold text-[var(--color-ink)]">
            Registered Caregivers ({caregivers.length})
          </h2>
          {caregivers.length === 0 ? (
            <div className="sc-card p-6 text-base text-[var(--color-ink-muted)]">
              No caregivers added yet. Add a trusted family member or guardian aged 15–75.
            </div>
          ) : (
            caregivers.map((cg) => (
              <article key={cg.id} className="sc-card p-5 flex items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-base font-semibold text-[var(--color-ink)] m-0">{cg.fullName}</h3>
                    {cg.primaryContact && (
                      <span className="rounded-full bg-[var(--color-primary-soft)] px-2.5 py-0.5 text-xs font-medium text-[var(--color-primary)]">
                        Primary
                      </span>
                    )}
                  </div>
                  <p className="text-sm text-[var(--color-ink-muted)] m-0 mt-1">
                    {cg.relationship} · Age <span className="font-mono-tabular">{cg.age}</span> · {cg.phoneNumber}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleRemoveCaregiver(cg.id)}
                  aria-label={`Remove caregiver ${cg.fullName}`}
                  className="inline-flex min-h-10 min-w-10 items-center justify-center rounded-lg border border-[var(--color-border)] text-[var(--color-ink-muted)] hover:text-[var(--color-danger)]"
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </button>
              </article>
            ))
          )}
        </section>

        <section className="lg:col-span-6 space-y-3" aria-labelledby="sos-history-heading">
          <h2 id="sos-history-heading" className="text-lg font-semibold text-[var(--color-ink)]">
            SOS Alert History ({alerts.length})
          </h2>
          {alerts.length === 0 ? (
            <div className="sc-card p-6 text-sm text-[var(--color-ink-muted)]">
              No SOS alerts triggered yet.
            </div>
          ) : (
            alerts.map((al) => (
              <article key={al.id} className="sc-card p-4 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--color-ink)]">
                    <BellRing className="h-4 w-4 text-[var(--color-danger)]" aria-hidden="true" />
                    {al.caregiverName}
                  </span>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                      al.status === 'RESOLVED'
                        ? 'bg-[var(--color-success-soft)] text-[var(--color-success)]'
                        : 'bg-[var(--color-danger-soft)] text-[var(--color-danger)]'
                    }`}
                  >
                    {al.status}
                  </span>
                </div>
                <p className="text-xs text-[var(--color-ink-muted)] m-0">{al.message}</p>
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--color-ink-muted)]">
                  <div className="flex items-center gap-2">
                    <span>Location: {al.locationLabel || 'Unspecified'}</span>
                    {al.latitude != null && al.longitude != null && (
                      <a
                        href={`https://www.openstreetmap.org/?mlat=${al.latitude}&mlon=${al.longitude}#map=16/${al.latitude}/${al.longitude}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-medium text-[var(--color-primary)] hover:underline"
                      >
                        <span>Map</span>
                        <ExternalLink className="h-3 w-3" aria-hidden="true" />
                      </a>
                    )}
                  </div>
                  {al.status !== 'RESOLVED' && (
                    <button
                      type="button"
                      onClick={() => resolveAlert(al.id)}
                      className="inline-flex items-center gap-1 font-medium text-[var(--color-success)] hover:underline"
                    >
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      Mark Resolved
                    </button>
                  )}
                </div>
              </article>
            ))
          )}
        </section>
      </div>

      {/* Native <dialog> for Adding Caregiver */}
      <dialog ref={addDialogRef} {...({ closedby: 'any' } as Record<string, string>)} aria-labelledby="add-cg-title" className="p-0">
        <form onSubmit={handleAddCaregiver} className="p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-[var(--color-border)] pb-3">
            <h1 id="add-cg-title" className="text-lg font-semibold text-[var(--color-ink)] m-0">
              Register Caregiver
            </h1>
            <button
              type="button"
              onClick={() => addDialogRef.current?.close()}
              aria-label="Close caregiver modal"
              className="rounded-lg p-1.5 text-[var(--color-ink-muted)] hover:bg-[var(--sc-slate-100)]"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div className="space-y-1">
            <label htmlFor="cg-name" className="block text-sm font-medium text-[var(--color-ink)]">
              Full Name <span aria-hidden="true">*</span>
            </label>
            <input id="cg-name" required value={fullName} onChange={(e) => setFullName(e.target.value)} className="sc-input" />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <label htmlFor="cg-age" className="block text-sm font-medium text-[var(--color-ink)]">
                Age (15–75) <span aria-hidden="true">*</span>
              </label>
              <input
                id="cg-age"
                type="text"
                inputMode="numeric"
                required
                value={age}
                onChange={(e) => setAge(e.target.value)}
                className="sc-input"
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="cg-rel" className="block text-sm font-medium text-[var(--color-ink)]">
                Relationship <span aria-hidden="true">*</span>
              </label>
              <input
                id="cg-rel"
                required
                value={relationship}
                onChange={(e) => setRelationship(e.target.value)}
                className="sc-input"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <label htmlFor="cg-phone" className="block text-sm font-medium text-[var(--color-ink)]">
                Phone Number <span aria-hidden="true">*</span>
              </label>
              <input
                id="cg-phone"
                type="tel"
                required
                value={phoneNumber}
                onChange={(e) => setPhoneNumber(e.target.value)}
                placeholder="+91-9876543210"
                className="sc-input"
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="cg-email" className="block text-sm font-medium text-[var(--color-ink)]">
                Email (optional)
              </label>
              <input id="cg-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="sc-input" />
            </div>
          </div>

          <label className="flex items-start gap-2.5 text-xs text-[var(--color-ink)] cursor-pointer">
            <input
              type="checkbox"
              checked={primaryContact}
              onChange={(e) => setPrimaryContact(e.target.checked)}
              className="mt-0.5 accent-[var(--color-primary)]"
            />
            <span>Set as primary SOS notification contact</span>
          </label>

          <label className="flex items-start gap-2.5 text-xs text-[var(--color-ink)] cursor-pointer">
            <input
              type="checkbox"
              checked={consent}
              onChange={(e) => setConsent(e.target.checked)}
              required
              className="mt-0.5 accent-[var(--color-primary)]"
            />
            <span>
              I confirm this caregiver meets the 15–75 age eligibility and has consented to receive SmartCare safeguarding &amp; SOS notifications.
            </span>
          </label>

          {formError && (
            <p role="alert" className="rounded-lg bg-[var(--color-danger-soft)] px-3 py-2 text-xs text-[var(--color-danger)]">
              {formError}
            </p>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => addDialogRef.current?.close()} className="sc-btn-secondary text-sm">
              Cancel
            </button>
            <button type="submit" className="sc-btn-primary text-sm">
              Save Caregiver
            </button>
          </div>
        </form>
      </dialog>

      {/* Native <dialog> for SOS Confirmation */}
      <dialog ref={sosDialogRef} {...({ closedby: 'any' } as Record<string, string>)} aria-labelledby="sos-confirm-title" className="p-0">
        <div className="p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-[var(--color-border)] pb-3">
            <h1 id="sos-confirm-title" className="text-lg font-semibold text-[var(--color-danger)] m-0">
              Confirm SOS Caregiver Alert
            </h1>
            <button
              type="button"
              onClick={() => sosDialogRef.current?.close()}
              aria-label="Close SOS dialog"
              className="rounded-lg p-1.5 text-[var(--color-ink-muted)]"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <p className="text-xs text-[var(--color-ink-muted)] m-0">
            SOS notifies your registered caregiver(s) immediately. For life-threatening emergencies, contact official emergency services (112 / 911).
          </p>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="sos-loc" className="block text-sm font-medium text-[var(--color-ink)]">
                Current location note
              </label>
              <button
                type="button"
                onClick={attachGpsToSos}
                className="inline-flex items-center gap-1 text-xs font-medium text-[var(--color-primary)] hover:underline"
              >
                <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{sosCoords ? 'GPS attached' : 'Attach GPS'}</span>
              </button>
            </div>
            <input id="sos-loc" value={sosLocation} onChange={(e) => setSosLocation(e.target.value)} className="sc-input" />
          </div>

          <div className="space-y-1">
            <label htmlFor="sos-msg" className="block text-sm font-medium text-[var(--color-ink)]">
              Message for caregiver
            </label>
            <textarea id="sos-msg" rows={3} value={sosMessage} onChange={(e) => setSosMessage(e.target.value)} className="sc-input" />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" autoFocus onClick={() => sosDialogRef.current?.close()} className="sc-btn-secondary text-sm">
              Cancel
            </button>
            <button
              type="button"
              onClick={confirmSosTrigger}
              className="min-h-11 rounded-[var(--sc-radius-sm)] bg-[var(--color-danger)] px-4 py-2.5 text-sm font-semibold text-white"
            >
              Send SOS Alert Now
            </button>
          </div>
        </div>
      </dialog>

      <MedicalDisclaimer text="SOS assistance is intended as a caregiver communication support tool, not a replacement for official emergency services (112 / 911)." />
    </div>
  );
}
