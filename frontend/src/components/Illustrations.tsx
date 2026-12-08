/** Custom minimal clinical SVG illustrations matching SmartCare's serene palette. */

export function SmartCareLogoMark({ className = 'h-8 w-8' }: { className?: string }) {
  return (
    <svg viewBox="0 0 40 40" fill="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="scLogoGrad" x1="4" y1="4" x2="36" y2="36" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#196473" />
          <stop offset="100%" stopColor="#216E52" />
        </linearGradient>
      </defs>
      <rect x="2" y="2" width="36" height="36" rx="11" fill="url(#scLogoGrad)" />
      <path d="M20 11v18M11 20h18" stroke="#FFFFFF" strokeWidth="3.2" strokeLinecap="round" />
      <circle cx="29" cy="11" r="2.6" fill="#D8ECEF" />
    </svg>
  );
}

export function HeroClinicalVector({ className = 'w-full h-auto' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 420 280"
      fill="none"
      role="img"
      aria-label="Clinical navigation compass connecting symptom guidance, specialist discovery, reports, and caregiver support"
      className={className}
    >
      <defs>
        <linearGradient id="ringGrad" x1="80" y1="40" x2="340" y2="240" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#196473" stopOpacity="0.22" />
          <stop offset="100%" stopColor="#216E52" stopOpacity="0.16" />
        </linearGradient>
      </defs>
      <circle cx="210" cy="140" r="106" stroke="url(#ringGrad)" strokeWidth="1.5" strokeDasharray="5 6" />
      <circle cx="210" cy="140" r="68" stroke="#196473" strokeOpacity="0.2" strokeWidth="1.5" />
      <circle cx="210" cy="140" r="28" fill="#EDF6F7" stroke="#196473" strokeWidth="1.75" />
      <path d="M210 128v24M198 140h24" stroke="#196473" strokeWidth="2.8" strokeLinecap="round" />

      {/* Four subtle pillar nodes */}
      <g>
        <circle cx="116" cy="84" r="18" fill="#FFFFFF" stroke="#C3D2DC" strokeWidth="1.5" />
        <path d="M108 84h4l2.5-5 3.5 10 2.5-5H124" stroke="#196473" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
      </g>
      <g>
        <circle cx="304" cy="84" r="18" fill="#FFFFFF" stroke="#C3D2DC" strokeWidth="1.5" />
        <path d="M304 75c-4 0-7 3.2-7 7.1 0 5 7 11.4 7 11.4s7-6.4 7-11.4c0-3.9-3-7.1-7-7.1Z" stroke="#216E52" strokeWidth="1.8" />
        <circle cx="304" cy="82" r="2.2" fill="#216E52" />
      </g>
      <g>
        <circle cx="116" cy="196" r="18" fill="#FFFFFF" stroke="#C3D2DC" strokeWidth="1.5" />
        <rect x="109" y="188" width="14" height="16" rx="2" stroke="#196473" strokeWidth="1.7" />
        <path d="M113 194h6M113 198h4" stroke="#196473" strokeWidth="1.7" strokeLinecap="round" />
      </g>
      <g>
        <circle cx="304" cy="196" r="18" fill="#FFFFFF" stroke="#C3D2DC" strokeWidth="1.5" />
        <path d="M297 196.5l4.2 4.2 9.8-9.4" stroke="#216E52" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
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
  const items = hospitals.slice(0, 6);
  const angles = [-52, 18, 86, 148, 208, 265];
  return (
    <figure className="sc-card p-4">
      <svg
        viewBox="0 0 360 220"
        fill="none"
        className="w-full h-auto"
        role="img"
        aria-label="Relative distance map of nearby hospitals around your selected location"
      >
        <rect x="0" y="0" width="360" height="220" rx="14" fill="#F4F8FA" />
        <circle cx="180" cy="110" r="90" stroke="#D8ECEF" strokeWidth="1.5" />
        <circle cx="180" cy="110" r="58" stroke="#D8ECEF" strokeWidth="1.5" />
        <circle cx="180" cy="110" r="26" stroke="#C3D2DC" strokeWidth="1.2" strokeDasharray="3 3" />
        <circle cx="180" cy="110" r="7" fill="#196473" />
        <text x="180" y="131" textAnchor="middle" fontSize="10" fill="#4C6073">
          You
        </text>
        {items.map((h, idx) => {
          const rad = (angles[idx % angles.length] * Math.PI) / 180;
          const distRatio = h.distanceKm != null ? Math.min(1, Math.max(0.28, h.distanceKm / 30)) : 0.52 + (idx % 2) * 0.2;
          const px = 180 + Math.cos(rad) * (82 * distRatio);
          const py = 110 + Math.sin(rad) * (72 * distRatio);
          const active = selectedId === h.id;
          return (
            <g
              key={h.id}
              className="cursor-pointer"
              onClick={() => onSelect(h.id)}
            >
              <line x1="180" y1="110" x2={px} y2={py} stroke="#C3D2DC" strokeWidth="1" strokeDasharray="3 3" />
              <circle
                cx={px}
                cy={py}
                r={active ? 9 : 7}
                fill={h.emergencyAvailable ? '#216E52' : '#196473'}
                stroke="#FFFFFF"
                strokeWidth="2"
              />
              <text x={px} y={py - 12} textAnchor="middle" fontSize="9.5" fontWeight="600" fill="#132233">
                {h.name.split(' ').slice(0, 2).join(' ')}
              </text>
            </g>
          );
        })}
      </svg>
      <figcaption className="mt-2 text-xs text-[var(--color-ink-muted)]">
        Proximity schematic — green pins offer 24/7 emergency departments. Click a pin or select a facility below.
      </figcaption>
    </figure>
  );
}
