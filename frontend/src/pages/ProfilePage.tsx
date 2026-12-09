import React, { useEffect, useState } from 'react';
import { Save } from 'lucide-react';
import { PatientMedicalProfile, smartcareApi } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { AlertBanner, ClinicalDisclaimer } from '../components/ui/UiPrimitives';
import { CustomChipAdder } from '../components/ui/CustomChipAdder';

const GENDER_OPTIONS = ['Female', 'Male', 'Non-binary', 'Prefer not to say'];
const BLOOD_GROUPS = ['O+', 'O-', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-'];
const COMMON_ALLERGIES = ['Penicillin', 'Peanuts', 'Shellfish', 'Dust / Pollen', 'Sulfa drugs', 'No known allergies'];
const COMMON_CONDITIONS = ['Hypertension', 'Type 2 Diabetes', 'Asthma', 'Hypothyroidism', 'Migraine', 'None'];

function appendUniqueTag(current: string, tag: string): string {
  if (tag.toLowerCase().includes('no known') || tag === 'None') return tag;
  const parts = current
    .split(',')
    .map((s) => s.trim())
    .filter((s) => s && !s.toLowerCase().includes('no known') && s !== 'None');
  if (parts.some((p) => p.toLowerCase() === tag.toLowerCase())) return parts.join(', ');
  return [...parts, tag].join(', ');
}

export function ProfilePage({ onAnnounce }: { onAnnounce: (msg: string) => void }) {
  const { token, user } = useAuth();
  const [profile, setProfile] = useState<Partial<PatientMedicalProfile>>({});
  const [ageStr, setAgeStr] = useState('');
  const [heightStr, setHeightStr] = useState('');
  const [weightStr, setWeightStr] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!token) {
      setLoading(false);
      return;
    }
    smartcareApi
      .getMedicalProfile(token)
      .then((loaded) => {
        setProfile(loaded);
        setAgeStr(loaded.age != null ? String(loaded.age) : '');
        setHeightStr(loaded.heightCm != null ? String(loaded.heightCm) : '');
        setWeightStr(loaded.weightKg != null ? String(loaded.weightKg) : '');
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Unable to load medical profile.'))
      .finally(() => setLoading(false));
  }, [token]);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!token) return;
    setError(null);
    setSavedMsg(null);

    let parsedAge: number | null = null;
    if (ageStr.trim()) {
      parsedAge = Number(ageStr.trim());
      if (Number.isNaN(parsedAge) || parsedAge < 0 || parsedAge > 120) {
        setError('Age must be a number between 0 and 120 years.');
        return;
      }
    }

    let parsedHeight: number | null = null;
    if (heightStr.trim()) {
      parsedHeight = Number(heightStr.trim());
      if (Number.isNaN(parsedHeight) || parsedHeight < 30 || parsedHeight > 260) {
        setError('Height must be a number between 30 and 260 cm.');
        return;
      }
    }

    let parsedWeight: number | null = null;
    if (weightStr.trim()) {
      parsedWeight = Number(weightStr.trim());
      if (Number.isNaN(parsedWeight) || parsedWeight < 2 || parsedWeight > 400) {
        setError('Weight must be a number between 2 and 400 kg.');
        return;
      }
    }

    setSaving(true);
    try {
      const cleanPayload: Partial<PatientMedicalProfile> = {
        age: parsedAge,
        gender: profile.gender || null,
        bloodGroup: profile.bloodGroup || null,
        heightCm: parsedHeight,
        weightKg: parsedWeight,
        allergies: (profile.allergies ?? '').trim() || null,
        chronicConditions: (profile.chronicConditions ?? '').trim() || null,
        emergencyNotes: (profile.emergencyNotes ?? '').trim() || null,
        preferredLanguage: profile.preferredLanguage || null,
      };
      const updated = await smartcareApi.updateMedicalProfile(cleanPayload, token);
      setProfile(updated);
      setAgeStr(updated.age != null ? String(updated.age) : '');
      setHeightStr(updated.heightCm != null ? String(updated.heightCm) : '');
      setWeightStr(updated.weightKg != null ? String(updated.weightKg) : '');

      void smartcareApi
        .syncPatientSnapshot(
          {
            bloodGroup: updated.bloodGroup ?? '',
            allergies: updated.allergies ?? '',
            emergencyNotes: updated.emergencyNotes ?? '',
            age: updated.age ?? null,
            gender: updated.gender ?? '',
            chronicConditions: updated.chronicConditions ?? '',
          },
          token
        )
        .catch(() => {});
      setSavedMsg('Patient health profile updated.');
      onAnnounce('Patient health profile updated.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save profile.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6 w-full">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold text-[var(--color-navy)] sm:text-3xl m-0">
          Patient Health Profile
        </h1>
        {user && (
          <p className="text-sm text-[var(--color-ink-muted)] m-0">
            Account: <strong>{user.fullName}</strong> ({user.email}) &middot; All fields are optional but help personalize diet &amp; triage context.
          </p>
        )}
      </div>

      {loading ? (
        <div className="sc-card p-6 text-sm text-[var(--color-ink-muted)]">Loading health profile...</div>
      ) : (
        <form onSubmit={handleSave} className="sc-card p-6 sm:p-7 space-y-5">
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-1.5">
              <label htmlFor="prof-age" className="block text-sm font-medium text-[var(--color-navy)]">
                Age (years, 0–120)
              </label>
              <input
                id="prof-age"
                type="text"
                inputMode="numeric"
                value={ageStr}
                onChange={(e) => setAgeStr(e.target.value)}
                placeholder="e.g., 34"
                className="sc-input text-sm"
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="prof-gender" className="block text-sm font-medium text-[var(--color-navy)]">
                Gender Category
              </label>
              <select
                id="prof-gender"
                value={profile.gender ?? ''}
                onChange={(e) => setProfile({ ...profile, gender: e.target.value })}
                className="sc-input text-sm"
              >
                <option value="">Select gender...</option>
                {GENDER_OPTIONS.map((g) => (
                  <option key={g} value={g}>
                    {g}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1.5">
              <label htmlFor="prof-blood" className="block text-sm font-medium text-[var(--color-navy)]">
                Blood Group Category
              </label>
              <select
                id="prof-blood"
                value={profile.bloodGroup ?? ''}
                onChange={(e) => setProfile({ ...profile, bloodGroup: e.target.value })}
                className="sc-input text-sm"
              >
                <option value="">Select blood group...</option>
                {BLOOD_GROUPS.map((bg) => (
                  <option key={bg} value={bg}>
                    {bg}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label htmlFor="prof-height" className="block text-sm font-medium text-[var(--color-navy)]">
                Height (cm, 30–260)
              </label>
              <input
                id="prof-height"
                type="text"
                inputMode="decimal"
                value={heightStr}
                onChange={(e) => setHeightStr(e.target.value)}
                placeholder="e.g., 170.5"
                className="sc-input text-sm"
              />
            </div>
            <div className="space-y-1.5">
              <label htmlFor="prof-weight" className="block text-sm font-medium text-[var(--color-navy)]">
                Weight (kg, 2–400)
              </label>
              <input
                id="prof-weight"
                type="text"
                inputMode="decimal"
                value={weightStr}
                onChange={(e) => setWeightStr(e.target.value)}
                placeholder="e.g., 68.2"
                className="sc-input text-sm"
              />
            </div>
          </div>

          <div className="space-y-2">
            <label htmlFor="prof-allergies" className="block text-sm font-medium text-[var(--color-navy)]">
              Known Allergies
            </label>
            <div className="flex flex-wrap gap-2">
              {COMMON_ALLERGIES.map((tag) => (
                <button
                  key={tag}
                  type="button"
                  onClick={() => setProfile({ ...profile, allergies: appendUniqueTag(profile.allergies ?? '', tag) })}
                  className="rounded-full border border-[var(--color-primary-border)] bg-[var(--color-primary-soft)] px-2.5 py-1 text-xs font-medium text-[var(--color-navy)] hover:bg-[var(--color-primary)] hover:text-white transition-colors"
                >
                  + {tag}
                </button>
              ))}
              <CustomChipAdder
                buttonLabel="Add your own"
                inputLabel="Add custom allergy"
                placeholder="e.g., Latex, Ibuprofen, Soy"
                existingValues={COMMON_ALLERGIES}
                onAdd={(val) => setProfile({ ...profile, allergies: appendUniqueTag(profile.allergies ?? '', val) })}
              />
            </div>
            <textarea
              id="prof-allergies"
              rows={2}
              maxLength={2000}
              value={profile.allergies ?? ''}
              onChange={(e) => setProfile({ ...profile, allergies: e.target.value })}
              placeholder="Tap tags above or enter allergies..."
              className="sc-input text-sm"
            />
          </div>

          <div className="space-y-2">
            <label htmlFor="prof-chronic" className="block text-sm font-medium text-[var(--color-navy)]">
              Chronic Conditions &amp; Ongoing Medications
            </label>
            <div className="flex flex-wrap gap-2">
              {COMMON_CONDITIONS.map((tag) => (
                <button
                  key={tag}
                  type="button"
                  onClick={() =>
                    setProfile({ ...profile, chronicConditions: appendUniqueTag(profile.chronicConditions ?? '', tag) })
                  }
                  className="rounded-full border border-[var(--color-border)] bg-[var(--color-bg)] px-2.5 py-1 text-xs font-medium text-[var(--color-navy)] hover:border-[var(--color-primary)]"
                >
                  + {tag}
                </button>
              ))}
              <CustomChipAdder
                buttonLabel="Add your own"
                inputLabel="Add custom medical condition or medication"
                placeholder="e.g., PCOS, Metformin 500mg"
                existingValues={COMMON_CONDITIONS}
                onAdd={(val) =>
                  setProfile({ ...profile, chronicConditions: appendUniqueTag(profile.chronicConditions ?? '', val) })
                }
              />
            </div>
            <textarea
              id="prof-chronic"
              rows={2}
              maxLength={2000}
              value={profile.chronicConditions ?? ''}
              onChange={(e) => setProfile({ ...profile, chronicConditions: e.target.value })}
              placeholder="Tap tags above or type conditions and medications..."
              className="sc-input text-sm"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="prof-notes" className="block text-sm font-medium text-[var(--color-navy)]">
              Emergency Caregiver Notes
            </label>
            <textarea
              id="prof-notes"
              rows={2}
              maxLength={2000}
              value={profile.emergencyNotes ?? ''}
              onChange={(e) => setProfile({ ...profile, emergencyNotes: e.target.value })}
              placeholder="Instructions for family contacts or clinicians in an emergency..."
              className="sc-input text-sm"
            />
          </div>

          {error && <AlertBanner tone="danger" role="alert">{error}</AlertBanner>}
          {savedMsg && <AlertBanner tone="success">{savedMsg}</AlertBanner>}

          <button type="submit" disabled={saving} className="sc-btn-primary inline-flex items-center gap-2 text-sm disabled:opacity-60">
            <Save className="h-4 w-4" aria-hidden="true" />
            <span>{saving ? 'Saving Profile...' : 'Save Health Profile'}</span>
          </button>
        </form>
      )}

      <ClinicalDisclaimer />
    </div>
  );
}
