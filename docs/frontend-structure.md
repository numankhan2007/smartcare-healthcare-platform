# SmartCare Frontend Structure

The frontend follows a clean feature-oriented architecture preserving clear separation between layouts, reusable UI primitives, API adapters, and role-specific workspaces:

```text
frontend/src/
├── components/
│   ├── ui/               # Button, Card, FormField, AlertBanner, EmptyState, ConfirmDialog, StatusBadge
│   ├── layout/           # PublicLayout, PatientLayout, CaretakerLayout, AdminLayout, SiteFooter
│   ├── guards/           # RequireAuth (role-aware redirect & unauthorized screen)
│   └── healthcare/       # ClinicalDisclaimer, EmergencyEscalationBanner, OpenStreetMapView, HospitalRadarSvg, SmartCareLogoMark
├── context/              # AuthContext (JWT hydration, login, register, logout, session sync)
├── lib/                  # api.ts (centralized typed REST client), storage.ts (local lab report log & calorie helper)
├── pages/
│   ├── public/           # HomePage, AboutPage, FindCarePage, ProviderDetailsPage, HelpPage, AuthPages, LegalPage
│   ├── patient/          # DashboardPage, SymptomCheckPage, AssessmentResultPage, HistoryPage, SettingsPage (+ Profile, Caretakers, HealthTracking, Reports)
│   ├── caretaker/        # CaretakerDashboardPage, CaretakerPatientViewPage, CaretakerInvitationsPage, CaretakerSettingsPage
│   └── admin/            # AdminDashboardPage, AdminUsersPage, AdminProvidersPage, AdminHealthContentPage, AdminAiMonitoringPage, AdminAuditLogsPage
├── styles/               # tokens.css (#123B55 / #1877B8 / #EAF4F8 Healthcare Blue tokens)
└── test/                 # Vitest + Testing Library unit & journey specs
```
