import { Link } from 'react-router-dom';
import { ClinicalDisclaimer } from '../../components/ui/UiPrimitives';

export function AboutPage() {
  return (
    <div className="space-y-8 w-full">
      <div className="space-y-2">
        <h1 className="text-3xl font-semibold text-[var(--color-navy)] m-0">About SmartCare</h1>
        <p className="text-base leading-relaxed text-[var(--color-ink-muted)] m-0">
          SmartCare is a healthcare navigation and patient support platform designed to reduce confusion when people experience health concerns and need structured next steps.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="sc-card p-6 space-y-3">
          <h2 className="text-xl font-semibold text-[var(--color-navy)] m-0">The Challenge We Address</h2>
          <p className="text-sm leading-relaxed text-[var(--color-ink)] m-0">
            When someone experiences unfamiliar symptoms, searching across disconnected websites often produces conflicting answers. Finding which department to visit, locating suitable nearby facilities, remembering allergies or medication context, and coordinating family caretakers usually requires separate apps.
          </p>
        </section>

        <section className="sc-card p-6 space-y-3">
          <h2 className="text-xl font-semibold text-[var(--color-navy)] m-0">AI Transparency &amp; Boundaries</h2>
          <p className="text-sm leading-relaxed text-[var(--color-ink)] m-0">
            SmartCare pairs clinical safety checks with symptom-triage classification models to suggest relevant medical specialists. Automated guidance never establishes a confirmed diagnosis, never overrides urgent warning signs, and clearly separates reported information from preliminary suggestions.
          </p>
        </section>
      </div>

      <section id="how-it-works" className="sc-card p-6 space-y-3">
        <h2 className="text-xl font-semibold text-[var(--color-navy)] m-0">How SmartCare Helps</h2>
        <ul className="m-0 list-disc space-y-2 pl-5 text-sm text-[var(--color-ink)]">
          <li>
            <strong>Guided Symptom Check:</strong> Collects clear details step-by-step and highlights specialist categories alongside transparent limitations.
          </li>
          <li>
            <strong>Open Facility Search:</strong> Connects verified clinic entries and OpenStreetMap location lookup without requiring an account.
          </li>
          <li>
            <strong>Caretaker Network:</strong> Helps patients associate eligible caretakers with safeguarding consent and send SOS check-in notes.
          </li>
          <li>
            <strong>Basic Health &amp; Meal Tracking:</strong> Tracks daily intake estimates and past lab panel explanations in one accessible place.
          </li>
        </ul>
      </section>

      <ClinicalDisclaimer />

      <div className="flex flex-wrap gap-3">
        <Link to="/find-care" className="sc-btn-primary text-sm inline-flex items-center">
          Explore Nearby Care
        </Link>
        <Link to="/help" className="sc-btn-secondary text-sm inline-flex items-center">
          Visit Help &amp; Support
        </Link>
      </div>
    </div>
  );
}
