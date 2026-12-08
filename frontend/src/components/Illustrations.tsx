/** Minimal clinical SVG emblems aligned with SmartCare Deep Navy (#123B55) & Healthcare Blue (#1877B8). */

export function SmartCareLogoMark({ className = 'h-8 w-8' }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" fill="none" className={className} aria-hidden="true">
      <rect x="2" y="2" width="36" height="36" rx="10" fill="#123B55" />
      <path d="M20 11v18M11 20h18" stroke="#FFFFFF" strokeWidth="3.2" strokeLinecap="round" />
      <circle cx="29" cy="11" r="2.8" fill="#1877B8" />
    </svg>
  );
}

export function HeroClinicalVector({ className = 'w-full h-auto' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 420 260"
      fill="none"
      role="img"
      aria-label="Diagram connecting symptom assessment, nearby hospital search, caretaker support, and tracking"
      className={className}
    >
      <rect x="8" y="8" width="404" height="244" rx="16" fill="#FFFFFF" stroke="#E5EAF0" strokeWidth="1.5" />
      <circle cx="210" cy="130" r="88" stroke="#EAF4F8" strokeWidth="2" />
      <circle cx="210" cy="130" r="56" stroke="#C8E2F0" strokeWidth="1.5" strokeDasharray="4 5" />
      <circle cx="210" cy="130" r="26" fill="#123B55" />
      <path d="M210 119v22M199 130h22" stroke="#FFFFFF" strokeWidth="2.8" strokeLinecap="round" />

      <g>
        <rect x="44" y="42" width="112" height="44" rx="10" fill="#EAF4F8" stroke="#C8E2F0" />
        <text x="100" y="68" textAnchor="middle" fontSize="12" fontWeight="600" fill="#123B55">
          Symptom Check
        </text>
      </g>
      <g>
        <rect x="264" y="42" width="112" height="44" rx="10" fill="#EAF4F8" stroke="#C8E2F0" />
        <text x="320" y="68" textAnchor="middle" fontSize="12" fontWeight="600" fill="#123B55">
          Find Care
        </text>
      </g>
      <g>
        <rect x="44" y="174" width="112" height="44" rx="10" fill="#EAF4F8" stroke="#C8E2F0" />
        <text x="100" y="200" textAnchor="middle" fontSize="12" fontWeight="600" fill="#123B55">
          Caretaker Support
        </text>
      </g>
      <g>
        <rect x="264" y="174" width="112" height="44" rx="10" fill="#EAF4F8" stroke="#C8E2F0" />
        <text x="320" y="200" textAnchor="middle" fontSize="12" fontWeight="600" fill="#123B55">
          Health Tracking
        </text>
      </g>
    </svg>
  );
}

export function HospitalRadarSvg({
  hospitals,
  selectedId,
  onSelect,
}: {
  hospitals: { id: number; name: string; distanceKm: number | null; emergencyAvailable: boolean }[];
  selectedId: number | null;
  onSelect: (id: number) => void;
}) {
  const items = hospitals.slice(0, 8);
  const angles = [-52, 14, 78, 138, 198, 256, -15, 108];
  return (
    <figure className="sc-card p-4 m-0">
      <svg
        viewBox="0 0 360 220"
        fill="none"
        className="w-full h-auto"
        role="img"
        aria-label="Relative distance map of nearby hospitals around your selected location"
      >
        <rect x="0" y="0" width="360" height="220" rx="12" fill="#EAF4F8" />
        <circle cx="180" cy="110" r="90" stroke="#C8E2F0" strokeWidth="1.5" />
        <circle cx="180" cy="110" r="58" stroke="#C8E2F0" strokeWidth="1.5" />
        <circle cx="180" cy="110" r="26" stroke="#94A3B8" strokeWidth="1.2" strokeDasharray="3 3" />
        <circle cx="180" cy="110" r="7" fill="#123B55" />
        <text x="180" y="131" textAnchor="middle" fontSize="10" fill="#263746">
          You
        </text>
        {items.map((h, idx) => {
          const rad = (angles[idx % angles.length] * Math.PI) / 180;
          const distRatio = h.distanceKm != null ? Math.min(1, Math.max(0.28, h.distanceKm / 30)) : 0.52 + (idx % 2) * 0.2;
          const px = 180 + Math.cos(rad) * (82 * distRatio);
          const py = 110 + Math.sin(rad) * (72 * distRatio);
          const active = selectedId === h.id;
          return (
            <g key={h.id} className="cursor-pointer" onClick={() => onSelect(h.id)}>
              <line x1="180" y1="110" x2={px} y2={py} stroke="#CBD5E1" strokeWidth="1" strokeDasharray="3 3" />
              <circle
                cx={px}
                cy={py}
                r={active ? 9 : 7}
                fill={h.emergencyAvailable ? '#1E6B4B' : '#1877B8'}
                stroke="#FFFFFF"
                strokeWidth="2"
              />
              <text x={px} y={py - 12} textAnchor="middle" fontSize="9.5" fontWeight="600" fill="#123B55">
                {h.name.split(' ').slice(0, 2).join(' ')}
              </text>
            </g>
          );
        })}
      </svg>
      <figcaption className="mt-2.5 text-xs text-[var(--color-ink-muted)]">
        Proximity schematic — green markers indicate 24/7 emergency departments. Select a pin or facility card.
      </figcaption>
    </figure>
  );
}


export function FacilityCardGraphic({
  facilityType = 'Hospital',
  emergency = false,
  verified = false,
}: {
  facilityType?: string;
  emergency?: boolean;
  verified?: boolean;
}) {
  if (verified) {
    return (
      <div className="relative h-36 w-full overflow-hidden bg-[var(--color-primary-soft)] border-b border-[var(--color-border)]">
        <img
          src="/images/hospital-compass.webp"
          alt={`${facilityType} campus preview`}
          className="h-full w-full object-cover object-center"
        />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#123B55]/35 via-transparent to-transparent" />
      </div>
    );
  }

  const accent = facilityType === 'Pharmacy' ? '#0E7490' : emergency ? '#1E6B4B' : '#1877B8';
  return (
    <div className="relative h-28 w-full overflow-hidden bg-[#EAF4F8] border-b border-[var(--color-border)] flex items-center justify-center">
      <svg viewBox="0 0 320 112" fill="none" className="h-full w-full" aria-hidden="true">
        <rect width="320" height="112" fill="#EAF4F8" />
        <rect x="44" y="28" width="232" height="84" rx="8" fill="#FFFFFF" stroke="#C8E2F0" />
        <rect x="130" y="16" width="60" height="96" rx="6" fill="#FFFFFF" stroke={accent} strokeWidth="1.5" />
        <path d="M160 28v16M152 36h16" stroke={accent} strokeWidth="3" strokeLinecap="round" />
        <rect x="64" y="46" width="24" height="16" rx="3" fill="#EAF4F8" />
        <rect x="96" y="46" width="24" height="16" rx="3" fill="#EAF4F8" />
        <rect x="200" y="46" width="24" height="16" rx="3" fill="#EAF4F8" />
        <rect x="232" y="46" width="24" height="16" rx="3" fill="#EAF4F8" />
        <rect x="64" y="72" width="24" height="16" rx="3" fill="#EAF4F8" />
        <rect x="96" y="72" width="24" height="16" rx="3" fill="#EAF4F8" />
        <rect x="200" y="72" width="24" height="16" rx="3" fill="#EAF4F8" />
        <rect x="232" y="72" width="24" height="16" rx="3" fill="#EAF4F8" />
        <rect x="148" y="80" width="24" height="32" rx="3" fill={accent} />
      </svg>
    </div>
  );
}

export function DoctorPortraitBadge({ name }: { name: string }) {
  const parts = name.replace(/^Dr\.?\s+/i, '').trim().split(/\s+/);
  const initials = parts
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('') || 'DR';
  return (
    <div
      className="relative inline-flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-[var(--color-primary-border)] bg-gradient-to-br from-[#EAF4F8] to-[#FFFFFF] text-base font-semibold text-[var(--color-navy)] shadow-xs"
      aria-hidden="true"
    >
      <span>{initials}</span>
      <span className="absolute -bottom-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full border-2 border-white bg-[#1877B8]">
        <svg viewBox="0 0 12 12" fill="none" className="h-3 w-3">
          <path d="M6 2.5v7M2.5 6h7" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      </span>
    </div>
  );
}
