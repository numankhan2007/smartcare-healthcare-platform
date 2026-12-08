# SmartCare Design System Specification

## 1. Visual Identity & Palette

SmartCare follows a calm, high-contrast, clinical palette avoiding bright neon accents or decorative gradients:

| Token | Name | Hex | Role |
| --- | --- | --- | --- |
| `--color-navy` | Deep Navy | `#123B55` | Primary dark anchor, navigation headings, trust accents |
| `--color-primary` | Healthcare Blue | `#1877B8` | Primary CTAs, active navigation states, focus indicators |
| `--color-primary-hover` | Healthcare Blue Dark | `#135F94` | Interactive hover/pressed state |
| `--color-primary-soft` | Light Blue Tint | `#EAF4F8` | Soft callout backgrounds, active route tint, banners |
| `--color-bg` | White / Cool Canvas | `#FFFFFF` / `#F7FAFC` | Main surface and subtle page backdrop |
| `--color-ink` | Dark Slate | `#263746` | Primary readable text |
| `--color-ink-muted` | Muted Slate | `#516373` | Secondary descriptions & captions |
| `--color-border` | Soft Gray | `#E5EAF0` | Card borders, dividers, input framing |
| `--color-success` | Clinical Green | `#1E6B4B` | Normal biomarkers, verified status |
| `--color-warning` | Amber | `#945A00` | Mild elevations, missing backend notices |
| `--color-danger` | Alert Red | `#B42318` | Red-flag emergency escalation, validation errors, SOS actions |

All status communication pairs color with explicit icons and descriptive labels (never color alone).

## 2. Typography & Scale

- **Font Family:** `Inter` (`sans-serif`) across display, headings, forms, and UI copy; `JetBrains Mono` (`tabular-nums`) reserved strictly for numeric clinical markers, calories, and coordinates.
- **Fluid Base:** `clamp(16px, 15.2px + 0.14vw, 17px)` ensuring ~`16px` readable body text across mobile and desktop without cramped micro-copy.
- **Line Measure:** Narrative paragraphs constrained to `60ch–68ch` with `line-height: 1.55`.

## 3. Accessibility & Motion

- Target WCAG 2.2 AA contrast across `#123B55`, `#1877B8`, `#263746`, and `#FFFFFF` surfaces.
- Minimum interactive target size `44px` (`min-h-11`), visible `2.5px` focus rings on `:focus-visible`, zero continuous background animations, and explicit `@media (prefers-reduced-motion: reduce)` handling.
