import React, { useEffect, useState } from 'react';
import { Save, UserCircle2 } from 'lucide-react';
import { PatientMedicalProfile, smartcareApi } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { SignedOutShowcase } from '../components/SignedOutShowcase';

export function ProfilePage({ onAnnounce }: { onAnnounce: (msg: string) => void }) {
  const { token, user } = useAuth();
  const [profile, setProfile] = useState<Partial<PatientMedicalProfile>>({});
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!token) return;
    smartcareApi
      .getMedicalProfile(token)
      .then(setProfile)
      .catch((err) => setError(err instanceof Error ? err.message : 'Unable to load medical profile.'));
  }, [token]);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!token) return;
    setError(null);
    setSavedMsg(null);
    try {
      const updated = await smartcareApi.updateMedicalProfile(profile, token);
      setProfile(updated);
      setSavedMsg('Patient health profile updated.');
      onAnnounce('Patient health profile updated.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save profile.');
    }
  }

  if (!token || !user) {
    return (
      <SignedOutShowcase
        eyebrow="Patient Record"
        title="Patient Health Profile"
        subtitle="Maintain your personal baseline health summary, allergies, chronic conditions, and emergency caregiver notes in one structured record."
        icon={UserCircle2}
        imageSrc="/images/hero-navigation.webp"
        previewHeading="What Your Health Profile Maintains"
        ctaLabel="Sign in to view profile"
        features={[
          {
            title: 'Core Vitals & Demographics',
            detail: 'Track age, gender, blood group, height, and weight alongside symptom triage history.',
          },
          {
            title: 'Allergies & Chronic Conditions',
            detail: 'Keep drug sensitivities and ongoing medications ready before visiting any new clinic.',
          },
          {
            title: 'Emergency Caregiver Notes',
            detail: 'Provide clear reference instructions accessible alongside your registered SOS network.',
          },
        ]}
      />
    );
  }

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="space-y-1.5">
        <span className="text-xs sm:text-sm font-semibold uppercase tracking-wider text-[var(--color-primary)]">
          Patient Record
        </span>
        <h1 className="text-2xl font-semibold text-[var(--color-ink)] sm:text-4xl m-0">
          Patient Health Profile
        </h1>
        <p className="mt-1 text-base text-[var(--color-ink-muted)] m-0">
          Account: <strong>{user.fullName}</strong> ({user.email}) &middot; Role: <span className="font-mono-tabular">{user.role}</span>
        </p>
      </div>

      <form onSubmit={handleSave} className="sc-card p-6 sm:p-7 space-y-5">
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="space-y-1.5">
            <label htmlFor="prof-age" className="block text-sm font-medium text-[var(--color-ink)]">
              Age
            </label>
            <input
              id="prof-age"
              type="text"
              inputMode="numeric"
              value={profile.age ?? ''}
              onChange={(e) => setProfile({ ...profile, age: e.target.value ? Number(e.target.value) : null })}
              className="sc-input text-base"
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="prof-gender" className="block text-sm font-medium text-[var(--color-ink)]">
              Gender
            </label>
            <input
              id="prof-gender"
              value={profile.gender ?? ''}
              onChange={(e) => setProfile({ ...profile, gender: e.target.value })}
              className="sc-input text-base"
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="prof-blood" className="block text-sm font-medium text-[var(--color-ink)]">
              Blood Group
            </label>
            <input
              id="prof-blood"
              value={profile.bloodGroup ?? ''}
              onChange={(e) => setProfile({ ...profile, bloodGroup: e.target.value })}
              placeholder="e.g., O+"
              className="sc-input text-base"
            />
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label htmlFor="prof-height" className="block text-sm font-medium text-[var(--color-ink)]">
              Height (cm)
            </label>
            <input
              id="prof-height"
              type="text"
              inputMode="decimal"
              value={profile.heightCm ?? ''}
              onChange={(e) => setProfile({ ...profile, heightCm: e.target.value ? Number(e.target.value) : null })}
              className="sc-input text-base"
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="prof-weight" className="block text-sm font-medium text-[var(--color-ink)]">
              Weight (kg)
            </label>
            <input
              id="prof-weight"
              type="text"
              inputMode="decimal"
              value={profile.weightKg ?? ''}
              onChange={(e) => setProfile({ ...profile, weightKg: e.target.value ? Number(e.target.value) : null })}
              className="sc-input text-base"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <label htmlFor="prof-allergies" className="block text-sm font-medium text-[var(--color-ink)]">
            Known Allergies
          </label>
          <textarea
            id="prof-allergies"
            rows={2}
            value={profile.allergies ?? ''}
            onChange={(e) => setProfile({ ...profile, allergies: e.target.value })}
            placeholder="e.g., Penicillin, peanuts"
            className="sc-input text-base"
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="prof-chronic" className="block text-sm font-medium text-[var(--color-ink)]">
            Chronic Conditions &amp; Medications
          </label>
          <textarea
            id="prof-chronic"
            rows={2}
            value={profile.chronicConditions ?? ''}
            onChange={(e) => setProfile({ ...profile, chronicConditions: e.target.value })}
            className="sc-input text-base"
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="prof-notes" className="block text-sm font-medium text-[var(--color-ink)]">
            Emergency Caregiver Notes
          </label>
          <textarea
            id="prof-notes"
            rows={2}
            value={profile.emergencyNotes ?? ''}
            onChange={(e) => setProfile({ ...profile, emergencyNotes: e.target.value })}
            className="sc-input text-base"
          />
        </div>

        {error && (
          <p role="alert" className="rounded-lg bg-[var(--color-danger-soft)] px-3.5 py-2.5 text-sm text-[var(--color-danger)]">
            {error}
          </p>
        )}
        {savedMsg && (
          <p role="status" className="rounded-lg bg-[var(--color-success-soft)] px-3.5 py-2.5 text-sm text-[var(--color-success)]">
            {savedMsg}
          </p>
        )}

        <button type="submit" className="sc-btn-primary inline-flex items-center gap-2 text-base">
          <Save className="h-4 w-4" aria-hidden="true" />
          <span>Save Health Profile</span>
        </button>
      </form>
    </div>
  );
}
