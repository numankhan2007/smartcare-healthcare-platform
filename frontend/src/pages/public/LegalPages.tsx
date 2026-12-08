import { ClinicalDisclaimer } from '../../components/ui/UiPrimitives';

export function PrivacyPage() {
  return (
    <div className="space-y-6 w-full">
      <h1 className="text-3xl font-semibold text-[var(--color-navy)] m-0">Privacy Policy</h1>
      <div className="sc-card p-6 space-y-4 text-sm leading-relaxed text-[var(--color-ink)]">
        <p className="m-0">
          <strong>Data Minimization:</strong> SmartCare collects only information needed to support authentication, your optional health profile, symptom history, caretaker contacts, and meal tracking.
        </p>
        <p className="m-0">
          <strong>Access Control:</strong> Account data is scoped to authenticated user IDs across backend microservices. Caretakers cannot access patient profiles automatically without explicit backend authorization rules.
        </p>
        <p className="m-0">
          <strong>AI Processing:</strong> Symptom checks forward only the clinical symptom description, age, duration, and severity to the AI service — without your name or account identifiers.
        </p>
      </div>
    </div>
  );
}

export function TermsPage() {
  return (
    <div className="space-y-6 w-full">
      <h1 className="text-3xl font-semibold text-[var(--color-navy)] m-0">Terms and Conditions</h1>
      <div className="sc-card p-6 space-y-4 text-sm leading-relaxed text-[var(--color-ink)]">
        <p className="m-0">
          By using SmartCare, you acknowledge that all guidance, specialist categories, calorie estimates, and lab explanations are informational support tools rather than licensed healthcare advice.
        </p>
        <p className="m-0">
          You remain responsible for seeking in-person or emergency clinical care whenever symptoms are severe, worsening, or uncertain.
        </p>
      </div>
    </div>
  );
}

export function MedicalDisclaimerPage() {
  return (
    <div className="space-y-6 w-full">
      <h1 className="text-3xl font-semibold text-[var(--color-navy)] m-0">Medical Disclaimer</h1>
      <ClinicalDisclaimer />
      <div className="sc-card p-6 space-y-3 text-sm leading-relaxed text-[var(--color-ink)]">
        <p className="m-0">
          AI-generated symptom outputs carry uncertainty and may be incomplete. A non-urgent response must never be interpreted as ruling out a medical condition.
        </p>
        <p className="m-0">
          Caregiver SOS alerts log check-in notifications inside SmartCare and do not summon government emergency medical services.
        </p>
      </div>
    </div>
  );
}
