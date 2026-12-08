import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { BookOpen, CheckCircle2, Send } from 'lucide-react';
import { HealthArticle, smartcareApi } from '../../lib/api';
import { AlertBanner, ClinicalDisclaimer, EmergencyBanner } from '../../components/ui/UiPrimitives';

const FAQS = [
  {
    q: 'Does SmartCare diagnose medical conditions?',
    a: 'No. SmartCare provides preliminary navigation information and highlights relevant specialist departments so you can seek qualified care faster.',
  },
  {
    q: 'Do I need an account to find hospitals?',
    a: 'No. The Find Care directory and OpenStreetMap search work publicly without signing in, and you can use live location right away.',
  },
  {
    q: 'How does caretaker sharing protect my privacy?',
    a: 'Caretakers must receive and accept an invitation with your chosen permissions before viewing summaries or acknowledging SOS check-ins.',
  },
  {
    q: 'How are calorie and nutrient figures calculated?',
    a: 'Nutrition estimates use SmartCare’s everyday meal reference database for personal dietary awareness and do not replace clinical nutrition counseling.',
  },
];

export function HelpPage() {
  const [articles, setArticles] = useState<HealthArticle[]>([]);
  const [email, setEmail] = useState('');
  const [notes, setNotes] = useState('');
  const [ticketRef, setTicketRef] = useState<string | null>(null);
  const [ticketErr, setTicketErr] = useState<string | null>(null);
  const [guidesErr, setGuidesErr] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    smartcareApi
      .getHealthContent(false)
      .then(setArticles)
      .catch(() => setGuidesErr('Health guides could not be loaded right now.'));
  }, []);

  async function submitHelpTicket(e: React.FormEvent) {
    e.preventDefault();
    if (!email.trim() || !notes.trim()) return;
    setTicketErr(null);
    setSubmitting(true);
    try {
      const ticket = await smartcareApi.submitSupportRequest({
        requestType: 'GENERAL_HELP',
        email: email.trim(),
        notes: notes.trim(),
      });
      setTicketRef(ticket.referenceCode);
      setNotes('');
    } catch (err) {
      setTicketErr(err instanceof Error ? err.message : 'Unable to send support message right now. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-8 w-full">
      <div className="space-y-1.5">
        <h1 className="text-3xl font-semibold text-[var(--color-navy)] m-0">Help &amp; Health Library</h1>
        <p className="text-base text-[var(--color-ink-muted)] m-0">
          Plain-language guidance on using SmartCare for symptom assessment, live hospital search, caretaker invitations, and support.
        </p>
      </div>

      <EmergencyBanner message="SmartCare is not an emergency dispatch service. If you experience chest pain, severe shortness of breath, sudden confusion, or severe bleeding, call local emergency services immediately." />

      {guidesErr && <AlertBanner tone="warning">{guidesErr}</AlertBanner>}

      {articles.length > 0 && (
        <section aria-labelledby="library-heading" className="space-y-4">
          <h2 id="library-heading" className="text-xl font-semibold text-[var(--color-navy)] m-0 flex items-center gap-2">
            <BookOpen className="h-5 w-5 text-[var(--color-primary)]" aria-hidden="true" />
            <span>Published Health Guides</span>
          </h2>
          <div className="grid gap-4 sm:grid-cols-2">
            {articles.map((art) => (
              <article key={art.id} className="sc-card p-5 space-y-2">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="rounded-full bg-[var(--color-primary-soft)] px-2.5 py-0.5 font-medium text-[var(--color-navy)]">
                    {art.category}
                  </span>
                  <span className="text-[var(--color-ink-subtle)]">{art.reviewer}</span>
                </div>
                <h3 className="text-base font-semibold text-[var(--color-navy)] m-0">{art.title}</h3>
                <p className="text-sm leading-relaxed text-[var(--color-ink-muted)] m-0">{art.body}</p>
              </article>
            ))}
          </div>
        </section>
      )}

      <section aria-labelledby="faq-heading" className="space-y-4">
        <h2 id="faq-heading" className="text-xl font-semibold text-[var(--color-navy)] m-0">
          Frequently Asked Questions
        </h2>
        <div className="space-y-3">
          {FAQS.map((item) => (
            <article key={item.q} className="sc-card p-5 space-y-1.5">
              <h3 className="text-base font-semibold text-[var(--color-navy)] m-0">{item.q}</h3>
              <p className="text-sm leading-relaxed text-[var(--color-ink-muted)] m-0">{item.a}</p>
            </article>
          ))}
        </div>
      </section>

      <section id="accessibility" className="sc-card p-6 space-y-2.5">
        <h2 className="text-xl font-semibold text-[var(--color-navy)] m-0">Accessibility Commitment</h2>
        <p className="text-sm leading-relaxed text-[var(--color-ink)] m-0">
          SmartCare follows WCAG 2.2 AA practices with full keyboard navigation, visible focus rings, screen-reader labels, readable typography, accessible touch targets, and optional voice input where supported by your browser.
        </p>
      </section>

      <section className="sc-card p-6 space-y-4">
        <h2 className="text-xl font-semibold text-[var(--color-navy)] m-0">Contact SmartCare Support</h2>
        {ticketRef ? (
          <AlertBanner tone="success" title="Message Received">
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              <span>Your inquiry reference is <strong className="font-mono-tabular">{ticketRef}</strong>.</span>
            </span>
          </AlertBanner>
        ) : (
          <form onSubmit={submitHelpTicket} className="space-y-3 max-w-xl">
            <div className="space-y-1">
              <label htmlFor="help-email" className="block text-sm font-medium text-[var(--color-navy)]">
                Your Email <span aria-hidden="true">*</span>
              </label>
              <input
                id="help-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="sc-input text-sm"
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="help-notes" className="block text-sm font-medium text-[var(--color-navy)]">
                How can we help? <span aria-hidden="true">*</span>
              </label>
              <textarea
                id="help-notes"
                required
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Ask a question or report an issue..."
                className="sc-input text-sm"
              />
            </div>
            {ticketErr && <AlertBanner tone="danger" role="alert">{ticketErr}</AlertBanner>}
            <button type="submit" disabled={submitting} className="sc-btn-primary inline-flex items-center gap-2 text-sm">
              <Send className="h-4 w-4" aria-hidden="true" />
              <span>{submitting ? 'Sending...' : 'Send Support Message'}</span>
            </button>
          </form>
        )}
        <div className="pt-1">
          <Link to="/medical-disclaimer" className="text-sm font-medium text-[var(--color-primary)] hover:underline">
            Read Medical Disclaimer
          </Link>
        </div>
      </section>

      <ClinicalDisclaimer />
    </div>
  );
}
