import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  BarChart3,
  Building2,
  ClipboardList,
  Download,
  FileSpreadsheet,
  HeartHandshake,
  ImagePlus,
  Plus,
  Printer,
  Search,
  Shield,
  Sparkles,
  Stethoscope,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react';
import {
  AdminReportSummary,
  AiHealthStatus,
  AuditLogEntry,
  DoctorItem,
  HealthArticle,
  HospitalItem,
  resolveApiUrl,
  RoleOnboardingApplication,
  smartcareApi,
  SupportTicket,
  UserProfile,
  UserSummary,
} from '../../lib/api';
import { useAuth } from '../../context/AuthContext';
import { AlertBanner, ConfirmDialog, EmptyState, StatusBadge } from '../../components/ui/UiPrimitives';
import { CustomChipAdder } from '../../components/ui/CustomChipAdder';

const MODULE_LABELS: Record<string, string> = {
  'user-service': 'Accounts & Identity',
  'patient-service': 'Patient Health Records',
  'hospital-service': 'Hospital & Doctor Directory',
  'caretaker-service': 'Caretaker & SOS Alerts',
  'health-service': 'Diet & Nutrition Estimator',
  'ai-service': 'Symptom & Report AI Engine',
};

const ROLE_BUCKETS: { role: UserSummary['role']; label: string; plural: string; tone: 'info' | 'success' | 'warning' | 'neutral' }[] = [
  { role: 'PATIENT', label: 'Patient', plural: 'Patients', tone: 'info' },
  { role: 'DOCTOR', label: 'Doctor', plural: 'Doctors', tone: 'success' },
  { role: 'CAREGIVER', label: 'Caretaker', plural: 'Caretakers', tone: 'warning' },
  { role: 'ADMIN', label: 'Administrator', plural: 'Administrators', tone: 'neutral' },
];

const ARTICLE_CATEGORIES = ['Emergency Preparedness', 'Symptom Awareness', 'Preventive Care', 'Nutrition', 'Chronic Support'];

function roleBadgeTone(role: UserSummary['role']): 'info' | 'success' | 'warning' | 'neutral' {
  return ROLE_BUCKETS.find((b) => b.role === role)?.tone ?? 'neutral';
}

export function AdminDashboardPage() {
  const { token } = useAuth();
  const [gateway, setGateway] = useState<Record<string, string> | null>(null);
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [hospitalCount, setHospitalCount] = useState<number | null>(null);
  const [aiHealth, setAiHealth] = useState<AiHealthStatus | null>(null);
  const [openTickets, setOpenTickets] = useState<number>(0);
  const [report, setReport] = useState<AdminReportSummary | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!token) return;
    let active = true;
    Promise.allSettled([
      smartcareApi.gatewayStatus(),
      smartcareApi.adminListUsers(token),
      smartcareApi.searchHospitals({}),
      smartcareApi.listCustomProviders(undefined, token ?? undefined),
      smartcareApi.getAiHealth(),
      smartcareApi.listSupportRequests(token),
      smartcareApi.getAdminReports(token),
    ]).then(([gRes, uRes, hRes, cRes, aRes, tRes, rRes]) => {
      if (!active) return;
      if (gRes.status === 'fulfilled') setGateway(gRes.value.services);
      if (uRes.status === 'fulfilled') setUsers(uRes.value);
      const baseH = hRes.status === 'fulfilled' ? hRes.value.length : 0;
      const customH = cRes.status === 'fulfilled' ? cRes.value.length : 0;
      setHospitalCount(baseH + customH);
      if (aRes.status === 'fulfilled') setAiHealth(aRes.value);
      if (tRes.status === 'fulfilled') setOpenTickets(tRes.value.filter((t) => t.status === 'OPEN').length);
      if (rRes.status === 'fulfilled') setReport(rRes.value);
      if (uRes.status === 'rejected' || rRes.status === 'rejected') {
        setError('Unable to load all administrative metrics.');
      }
    });
    return () => {
      active = false;
    };
  }, [token]);

  return (
    <div className="space-y-6 w-full">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <h1 className="text-2xl sm:text-3xl font-semibold text-[var(--color-navy)] m-0">Administrator Dashboard</h1>
          <p className="text-sm text-[var(--color-ink-muted)] m-0">
            Platform directory metrics, role-categorized user totals, clinical AI telemetry, and service governance.
          </p>
        </div>

        <Link to="/admin/reports" className="sc-btn-primary inline-flex items-center gap-2 text-sm">
          <FileSpreadsheet className="h-4 w-4" aria-hidden="true" />
          <span>Open Detailed Report</span>
        </Link>
      </div>

      {error && <AlertBanner tone="warning">{error}</AlertBanner>}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Link to="/admin/users" className="sc-card p-5 space-y-1 no-underline hover:border-[var(--color-primary)]">
          <div className="flex items-center justify-between text-[var(--color-ink-muted)] text-xs font-medium">
            <span>Categorized Users</span>
            <Users className="h-4 w-4 text-[var(--color-primary)]" aria-hidden="true" />
          </div>
          <p className="text-2xl font-semibold font-mono-tabular text-[var(--color-navy)] m-0">{users.length || '—'}</p>
          <span className="text-xs text-[var(--color-primary)]">View by role, add, or remove</span>
        </Link>

        <Link to="/admin/providers" className="sc-card p-5 space-y-1 no-underline hover:border-[var(--color-primary)]">
          <div className="flex items-center justify-between text-[var(--color-ink-muted)] text-xs font-medium">
            <span>Verified Facilities</span>
            <Building2 className="h-4 w-4 text-[var(--color-primary)]" aria-hidden="true" />
          </div>
          <p className="text-2xl font-semibold font-mono-tabular text-[var(--color-navy)] m-0">{hospitalCount ?? '—'}</p>
          <span className="text-xs text-[var(--color-primary)]">Manage directory</span>
        </Link>

        <Link to="/admin/reports" className="sc-card p-5 space-y-1 no-underline hover:border-[var(--color-primary)]">
          <div className="flex items-center justify-between text-[var(--color-ink-muted)] text-xs font-medium">
            <span>AI Analyses Logged</span>
            <BarChart3 className="h-4 w-4 text-[var(--color-primary)]" aria-hidden="true" />
          </div>
          <p className="text-2xl font-semibold font-mono-tabular text-[var(--color-navy)] m-0">
            {report ? report.aiTelemetry.totalRuns : aiHealth ? aiHealth.status : '—'}
          </p>
          <span className="text-xs text-[var(--color-ink-muted)]">View full analytics report</span>
        </Link>

        <Link to="/admin/users" className="sc-card p-5 space-y-1 no-underline hover:border-[var(--color-primary)]">
          <div className="flex items-center justify-between text-[var(--color-ink-muted)] text-xs font-medium">
            <span>Open Onboarding / Tickets</span>
            <ClipboardList className="h-4 w-4 text-[var(--color-primary)]" aria-hidden="true" />
          </div>
          <p className="text-2xl font-semibold font-mono-tabular text-[var(--color-navy)] m-0">{openTickets}</p>
          <span className="text-xs text-[var(--color-primary)]">Review applications &amp; help desk</span>
        </Link>
      </div>

      <section aria-labelledby="svc-status-heading" className="sc-card p-6 space-y-3">
        <h2 id="svc-status-heading" className="text-lg font-semibold text-[var(--color-navy)] m-0">
          Platform Module Health
        </h2>
        {gateway ? (
          <ul className="m-0 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3 list-none p-0">
            {Object.entries(gateway).map(([svc, state]) => (
              <li
                key={svc}
                className="flex items-center justify-between rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)] px-3.5 py-2.5 text-sm"
              >
                <span className="font-medium text-[var(--color-navy)]">{MODULE_LABELS[svc] ?? svc}</span>
                <StatusBadge tone={state === 'UP' ? 'success' : 'warning'} label={state} />
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-[var(--color-ink-muted)] m-0">Module status could not be loaded right now.</p>
        )}
      </section>
    </div>
  );
}

export function AdminUsersPage({ onAnnounce }: { onAnnounce: (msg: string) => void }) {
  const { user: currentUser, token } = useAuth();
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [onboarding, setOnboarding] = useState<RoleOnboardingApplication[]>([]);
  const [query, setQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [showAddForm, setShowAddForm] = useState(false);

  const [newName, setNewName] = useState('');
  const [newEmail, setNewEmail] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newRole, setNewRole] = useState<UserSummary['role']>('PATIENT');
  const [creating, setCreating] = useState(false);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<UserProfile | null>(null);
  const [resolvingRef, setResolvingRef] = useState<string | null>(null);

  useEffect(() => {
    if (!token) return;
    Promise.allSettled([
      smartcareApi.adminListUsers(token),
      smartcareApi.listSupportRequests(token),
      smartcareApi.listOnboardingApplications(token),
    ])
      .then(([uRes, tRes, oRes]) => {
        if (uRes.status === 'fulfilled') setUsers(uRes.value);
        else setError('Unable to fetch user directory.');
        if (tRes.status === 'fulfilled') setTickets(tRes.value);
        if (oRes.status === 'fulfilled') setOnboarding(oRes.value);
      })
      .finally(() => setLoading(false));
  }, [token]);

  const roleCounts = useMemo(() => {
    const map: Record<UserSummary['role'], number> = { PATIENT: 0, DOCTOR: 0, CAREGIVER: 0, ADMIN: 0 };
    users.forEach((u) => {
      map[u.role] = (map[u.role] || 0) + 1;
    });
    return map;
  }, [users]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return users.filter((u) => {
      if (roleFilter && u.role !== roleFilter) return false;
      if (q && !u.fullName.toLowerCase().includes(q) && !u.email.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [users, query, roleFilter]);

  const categorizedGroups = useMemo(() => {
    const buckets = roleFilter ? ROLE_BUCKETS.filter((b) => b.role === roleFilter) : ROLE_BUCKETS;
    return buckets.map((bucket) => ({
      ...bucket,
      members: filtered.filter((u) => u.role === bucket.role),
    }));
  }, [filtered, roleFilter]);

  async function handleCreateUser(e: React.FormEvent) {
    e.preventDefault();
    if (!token) return;
    setError(null);
    setNotice(null);
    const trimmedPhone = newPhone.trim();
    if (trimmedPhone && !/^[+\d\s\-()]{7,20}$/.test(trimmedPhone)) {
      setError('Phone number must be 7-20 valid digits or formatting symbols.');
      return;
    }
    setCreating(true);
    try {
      const created = await smartcareApi.adminCreateUser(
        {
          fullName: newName.trim(),
          email: newEmail.trim(),
          phoneNumber: trimmedPhone || undefined,
          password: newPassword,
          role: newRole,
        },
        token
      );
      setUsers((prev) => [created, ...prev]);
      void smartcareApi
        .appendAuditLog(
          { action: 'USER_CREATED', target: created.email, details: `Provisioned fixed role: ${created.role}` },
          token
        )
        .catch(() => {});
      setNewName('');
      setNewEmail('');
      setNewPhone('');
      setNewPassword('');
      setShowAddForm(false);
      setNotice(`Added ${created.fullName} under locked role category ${created.role}.`);
      onAnnounce(`Created user ${created.email} as ${created.role}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create new user account.');
    } finally {
      setCreating(false);
    }
  }

  async function handleDeleteConfirm() {
    if (!token || !deleteTarget) return;
    try {
      await smartcareApi.adminDeleteUser(deleteTarget.id, token);
      setUsers((prev) => prev.filter((u) => u.id !== deleteTarget.id));
      void smartcareApi
        .appendAuditLog(
          { action: 'USER_DELETED', target: deleteTarget.email, details: `Removed ${deleteTarget.role} account` },
          token
        )
        .catch(() => {});
      onAnnounce(`Removed user ${deleteTarget.email}.`);
      setDeleteTarget(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to remove user.');
      setDeleteTarget(null);
    }
  }

  async function handleSupportStatus(referenceCode: string, status: 'IN_REVIEW' | 'RESOLVED') {
    if (!token) return;
    setResolvingRef(referenceCode);
    setError(null);
    setNotice(null);
    try {
      const updated = await smartcareApi.resolveSupportRequest(referenceCode, status, token);
      setTickets((prev) => prev.map((t) => (t.referenceCode === referenceCode ? updated : t)));
      setNotice(`Support ticket ${referenceCode} marked ${updated.status}.`);
      onAnnounce(`Support ticket ${referenceCode} marked ${updated.status}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update support ticket status.');
    } finally {
      setResolvingRef(null);
    }
  }

  return (
    <div className="space-y-6 w-full">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <h1 className="text-2xl sm:text-3xl font-semibold text-[var(--color-navy)] m-0">
            Users Categorized by Role
          </h1>
          <p className="text-sm text-[var(--color-ink-muted)] m-0">
            Inspect accounts grouped by their assigned role, add new users, or remove accounts. Existing account roles cannot be altered after onboarding.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowAddForm((s) => !s)}
          className="sc-btn-primary inline-flex items-center gap-1.5 text-sm shrink-0"
        >
          <UserPlus className="h-4 w-4" aria-hidden="true" />
          <span>{showAddForm ? 'Close Add User' : 'Add New User'}</span>
        </button>
      </div>

      {/* Role Category Cards */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {ROLE_BUCKETS.map((b) => {
          const active = roleFilter === b.role;
          return (
            <button
              key={b.role}
              type="button"
              onClick={() => setRoleFilter(active ? '' : b.role)}
              className={`sc-card p-4 text-left transition-all ${
                active ? 'border-[var(--color-primary)] ring-2 ring-[var(--color-primary)]/30 bg-[var(--color-primary-soft)]/30' : ''
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-[var(--color-ink-muted)]">{b.plural}</span>
                <StatusBadge tone={b.tone} label={b.role} />
              </div>
              <p className="text-2xl font-semibold font-mono-tabular text-[var(--color-navy)] m-0 mt-1.5">
                {roleCounts[b.role]}
              </p>
            </button>
          );
        })}
      </div>

      {showAddForm && (
        <form onSubmit={handleCreateUser} className="sc-card p-6 space-y-4 border-[var(--color-primary-border)]">
          <h2 className="text-base font-semibold text-[var(--color-navy)] m-0 flex items-center gap-2">
            <UserPlus className="h-4 w-4 text-[var(--color-primary)]" aria-hidden="true" />
            <span>Add New Platform Account</span>
          </h2>
          <p className="text-xs text-[var(--color-ink-muted)] m-0">
            Assign the permanent account role now. Once provisioned, the role stays locked for clinical and privacy integrity.
          </p>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <div className="space-y-1">
              <label htmlFor="add-name" className="block text-xs font-medium text-[var(--color-navy)]">
                Full Name *
              </label>
              <input id="add-name" required value={newName} onChange={(e) => setNewName(e.target.value)} className="sc-input text-sm" />
            </div>
            <div className="space-y-1">
              <label htmlFor="add-email" className="block text-xs font-medium text-[var(--color-navy)]">
                Email Address *
              </label>
              <input id="add-email" type="email" required value={newEmail} onChange={(e) => setNewEmail(e.target.value)} className="sc-input text-sm" />
            </div>
            <div className="space-y-1">
              <label htmlFor="add-phone" className="block text-xs font-medium text-[var(--color-navy)]">
                Phone
              </label>
              <input id="add-phone" value={newPhone} onChange={(e) => setNewPhone(e.target.value)} placeholder="+91..." className="sc-input text-sm" />
            </div>
            <div className="space-y-1">
              <label htmlFor="add-pwd" className="block text-xs font-medium text-[var(--color-navy)]">
                Temporary Password *
              </label>
              <input id="add-pwd" type="password" required minLength={8} value={newPassword} onChange={(e) => setNewPassword(e.target.value)} className="sc-input text-sm" />
            </div>
            <div className="space-y-1">
              <label htmlFor="add-role" className="block text-xs font-medium text-[var(--color-navy)]">
                Permanent Role Category *
              </label>
              <select
                id="add-role"
                value={newRole}
                onChange={(e) => setNewRole(e.target.value as UserSummary['role'])}
                className="sc-input text-sm"
              >
                <option value="PATIENT">Patient</option>
                <option value="DOCTOR">Doctor</option>
                <option value="CAREGIVER">Caretaker</option>
                <option value="ADMIN">Administrator</option>
              </select>
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setShowAddForm(false)} className="sc-btn-secondary text-xs">
              Cancel
            </button>
            <button type="submit" disabled={creating} className="sc-btn-primary text-xs">
              {creating ? 'Creating Account...' : 'Create Account'}
            </button>
          </div>
        </form>
      )}

      {/* Search & Role Category Filter */}
      <div className="sc-card p-4 flex flex-col sm:flex-row gap-3 items-center">
        <div className="relative flex-1 w-full">
          <label htmlFor="admin-user-search" className="visually-hidden">
            Search users
          </label>
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--color-ink-subtle)]" aria-hidden="true" />
          <input
            id="admin-user-search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search users by name or email..."
            className="sc-input pl-9 text-sm"
          />
        </div>
        <select
          aria-label="Filter by role category"
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value)}
          className="sc-input sm:w-52 text-sm"
        >
          <option value="">All Role Categories ({users.length})</option>
          {ROLE_BUCKETS.map((b) => (
            <option key={b.role} value={b.role}>
              {b.plural} ({roleCounts[b.role]})
            </option>
          ))}
        </select>
      </div>

      {notice && <AlertBanner tone="success">{notice}</AlertBanner>}
      {error && <AlertBanner tone="danger" role="alert">{error}</AlertBanner>}

      {loading ? (
        <div className="sc-card p-6 text-sm text-[var(--color-ink-muted)]">Loading role-categorized users...</div>
      ) : (
        <div className="space-y-5">
          {categorizedGroups.map((group) => (
            <section key={group.role} className="sc-card overflow-hidden" aria-label={`${group.plural} group`}>
              <header className="flex items-center justify-between border-b border-[var(--color-border)] bg-[var(--color-bg)] px-5 py-3">
                <div className="flex items-center gap-2">
                  <h2 className="text-base font-semibold text-[var(--color-navy)] m-0">{group.plural}</h2>
                  <StatusBadge tone={group.tone} label={`${group.members.length}`} />
                </div>
                <span className="text-xs text-[var(--color-ink-subtle)]">Locked {group.label} role</span>
              </header>

              {group.members.length === 0 ? (
                <p className="p-5 text-xs text-[var(--color-ink-muted)] m-0">No matching users in {group.plural}.</p>
              ) : (
                <div tabIndex={0} role="region" aria-label={`${group.plural} table`} className="sc-table-region overflow-hidden">
                  <table className="sc-table sc-table--responsive text-left text-sm">
                    <thead>
                      <tr className="border-b border-[var(--color-border)] text-[var(--color-navy)]">
                        <th scope="col" className="px-4 py-3 font-semibold">Name</th>
                        <th scope="col" className="px-4 py-3 font-semibold">Email</th>
                        <th scope="col" className="px-4 py-3 font-semibold">Phone</th>
                        <th scope="col" className="px-4 py-3 font-semibold">Assigned Role</th>
                        <th scope="col" className="px-4 py-3 font-semibold text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {group.members.map((u) => {
                        const isSelf = currentUser?.id === u.id;
                        return (
                          <tr key={u.id} className="border-b border-[var(--color-border)] last:border-none">
                            <th scope="row" className="px-4 py-3 font-medium text-[var(--color-navy)]">
                              {u.fullName}
                            </th>
                            <td data-label="Email" className="px-4 py-3 text-[var(--color-ink-muted)]">
                              {u.email}
                            </td>
                            <td data-label="Phone" className="px-4 py-3 font-mono-tabular text-xs text-[var(--color-ink-muted)]">
                              {u.phoneNumber || '—'}
                            </td>
                            <td data-label="Assigned Role" className="px-4 py-3">
                              <StatusBadge tone={roleBadgeTone(u.role)} label={`${u.role} (Fixed)`} />
                            </td>
                            <td data-label="Action" className="px-4 py-3 text-right">
                              <button
                                type="button"
                                disabled={isSelf}
                                onClick={() => setDeleteTarget(u)}
                                aria-label={`Delete user ${u.email}`}
                                className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-[var(--color-border)] px-2.5 text-xs text-[var(--color-danger)] hover:bg-[var(--color-danger-soft)] disabled:opacity-40"
                              >
                                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>{isSelf ? 'Self' : 'Remove'}</span>
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          ))}
        </div>
      )}

      {(onboarding.length > 0 || tickets.length > 0) && (
        <div className="grid gap-6 lg:grid-cols-2">
          {onboarding.length > 0 && (
            <section className="sc-card p-6 space-y-3" aria-labelledby="onboarding-heading">
              <h2 id="onboarding-heading" className="text-lg font-semibold text-[var(--color-navy)] m-0">
                Role Registration Applications ({onboarding.length})
              </h2>
              <ul className="m-0 list-none space-y-2 p-0">
                {onboarding.slice(0, 8).map((app) => (
                  <li key={app.id} className="rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)] px-3.5 py-2.5 text-xs space-y-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <strong className="text-[var(--color-navy)]">
                        {app.fullName} ({app.email})
                      </strong>
                      <StatusBadge tone="info" label={`Requested: ${app.requestedRole}`} />
                    </div>
                    <p className="m-0 text-[var(--color-ink-muted)]">
                      Ref <span className="font-mono-tabular">{app.referenceCode}</span> &middot;{' '}
                      {Object.entries(app.details)
                        .filter(([, v]) => Boolean(v))
                        .map(([k, v]) => `${k}: ${v}`)
                        .join(' | ') || 'Standard registration'}
                    </p>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {tickets.length > 0 && (
            <section className="sc-card p-6 space-y-3" aria-labelledby="tickets-heading">
              <h2 id="tickets-heading" className="text-lg font-semibold text-[var(--color-navy)] m-0">
                Support &amp; Recovery Requests ({tickets.length})
              </h2>
              <ul className="m-0 list-none space-y-2 p-0">
                {tickets.slice(0, 8).map((t) => (
                  <li
                    key={t.referenceCode}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)] px-3.5 py-2.5 text-xs"
                  >
                    <div>
                      <strong className="font-mono-tabular text-[var(--color-navy)]">{t.referenceCode}</strong> &middot;{' '}
                      <span className="font-medium text-[var(--color-navy)]">{t.email}</span>
                      <span className="block text-[var(--color-ink-muted)]">{t.notes || t.requestType}</span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusBadge
                        tone={t.status === 'RESOLVED' ? 'success' : t.status === 'IN_REVIEW' ? 'info' : 'warning'}
                        label={`${t.requestType} • ${t.status}`}
                      />
                      {t.status !== 'RESOLVED' && (
                        <button
                          type="button"
                          disabled={resolvingRef === t.referenceCode}
                          onClick={() => void handleSupportStatus(t.referenceCode, 'RESOLVED')}
                          className="rounded-lg border border-[var(--color-primary-border)] bg-white px-2.5 py-1 text-[11px] font-medium text-[var(--color-navy)] hover:bg-[var(--color-primary-soft)]"
                        >
                          {resolvingRef === t.referenceCode ? 'Updating...' : 'Resolve'}
                        </button>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Remove User Account"
        destructive
        confirmLabel="Remove Account"
        description={
          deleteTarget
            ? `Permanently remove ${deleteTarget.fullName} (${deleteTarget.email}) from SmartCare? This cannot be undone.`
            : ''
        }
        onConfirm={handleDeleteConfirm}
        onClose={() => setDeleteTarget(null)}
      />
    </div>
  );
}

export function AdminReportsPage() {
  const { token } = useAuth();
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [hospitals, setHospitals] = useState<HospitalItem[]>([]);
  const [customProviders, setCustomProviders] = useState<HospitalItem[]>([]);
  const [doctors, setDoctors] = useState<DoctorItem[]>([]);
  const [aiHealth, setAiHealth] = useState<AiHealthStatus | null>(null);
  const [report, setReport] = useState<AdminReportSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!token) {
      setLoading(false);
      return;
    }
    setError(null);
    Promise.allSettled([
      smartcareApi.adminListUsers(token),
      smartcareApi.searchHospitals({}),
      smartcareApi.listCustomProviders(undefined, token ?? undefined),
      smartcareApi.searchDoctors({}),
      smartcareApi.getAiHealth(),
      smartcareApi.getAdminReports(token),
    ])
      .then(([uRes, hRes, cRes, dRes, aRes, rRes]) => {
        if (uRes.status === 'fulfilled') setUsers(uRes.value);
        if (hRes.status === 'fulfilled') setHospitals(hRes.value);
        if (cRes.status === 'fulfilled') setCustomProviders(cRes.value);
        if (dRes.status === 'fulfilled') setDoctors(dRes.value);
        if (aRes.status === 'fulfilled') setAiHealth(aRes.value);
        if (rRes.status === 'fulfilled') setReport(rRes.value);
        if (uRes.status === 'rejected' || rRes.status === 'rejected') {
          setError('Unable to load all operational report figures right now.');
        }
      })
      .finally(() => setLoading(false));
  }, [token]);

  const roleBreakdown = useMemo(() => {
    const total = Math.max(users.length, 1);
    return ROLE_BUCKETS.map((b) => {
      const count = users.filter((u) => u.role === b.role).length;
      return { ...b, count, pct: Math.round((count / total) * 100) };
    });
  }, [users]);

  const allFacilities = [...customProviders, ...hospitals];
  const emergencyCount = allFacilities.filter((f) => f.emergencyAvailable).length;
  const teleconsultDocs = doctors.filter((d) => d.teleconsultAvailable).length;

  function handleExportCsv() {
    const lines = [
      'Section,Metric,Value',
      ...roleBreakdown.map((r) => `Users,${r.plural},${r.count}`),
      `Directory,Total Facilities,${allFacilities.length}`,
      `Directory,24/7 Emergency Facilities,${emergencyCount}`,
      `Directory,Total Specialists,${doctors.length}`,
      `Directory,Teleconsult Specialists,${teleconsultDocs}`,
      `Doctor Operations,Active Profiles,${report?.doctorOperations.activeProfiles ?? 0}`,
      `Doctor Operations,Open Clinic Slots,${report?.doctorOperations.openScheduleSlots ?? 0}`,
      `Caretaker Operations,Active Consented Connections,${report?.caretakerOperations.activeConnections ?? 0}`,
      `AI Engine,Total Logged Runs,${report?.aiTelemetry.totalRuns ?? 0}`,
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `smartcare-platform-report-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-6 w-full">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <h1 className="text-2xl sm:text-3xl font-semibold text-[var(--color-navy)] m-0">
            Detailed Platform Operations Report
          </h1>
          <p className="text-sm text-[var(--color-ink-muted)] m-0">
            Executive breakdown across user role categories, specialist coverage, AI clinical triage telemetry, caretaker links, and compliance audits.
          </p>
        </div>

        <div className="flex flex-wrap gap-2 print:hidden">
          <button type="button" onClick={handleExportCsv} className="sc-btn-secondary inline-flex items-center gap-1.5 text-sm">
            <Download className="h-4 w-4" aria-hidden="true" />
            <span>Export CSV</span>
          </button>
          <button type="button" onClick={() => window.print()} className="sc-btn-primary inline-flex items-center gap-1.5 text-sm">
            <Printer className="h-4 w-4" aria-hidden="true" />
            <span>Print Report</span>
          </button>
        </div>
      </div>

      {error && <AlertBanner tone="warning" role="alert">{error}</AlertBanner>}

      {loading ? (
        <div className="sc-card p-6 text-sm text-[var(--color-ink-muted)]">Compiling live platform metrics...</div>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="sc-card p-5 space-y-1">
              <span className="text-xs text-[var(--color-ink-muted)]">Registered Accounts</span>
              <p className="text-2xl font-semibold font-mono-tabular text-[var(--color-navy)] m-0">{users.length}</p>
              <span className="text-xs text-[var(--color-ink-subtle)]">Across 4 strict role tiers</span>
            </div>
            <div className="sc-card p-5 space-y-1">
              <span className="text-xs text-[var(--color-ink-muted)]">Care Facilities &amp; Specialists</span>
              <p className="text-2xl font-semibold font-mono-tabular text-[var(--color-navy)] m-0">
                {allFacilities.length} / {doctors.length}
              </p>
              <span className="text-xs text-[var(--color-success)]">
                {emergencyCount} 24/7 Emergency &middot; {teleconsultDocs} Teleconsult Docs
              </span>
            </div>
            <div className="sc-card p-5 space-y-1">
              <span className="text-xs text-[var(--color-ink-muted)]">AI Assistive Runs</span>
              <p className="text-2xl font-semibold font-mono-tabular text-[var(--color-navy)] m-0">
                {report?.aiTelemetry.totalRuns ?? 0}
              </p>
              <span className="text-xs text-[var(--color-primary)]">Symptoms, Lab Parser &amp; Doctor Briefs</span>
            </div>
            <div className="sc-card p-5 space-y-1">
              <span className="text-xs text-[var(--color-ink-muted)]">Active Caretaker Links</span>
              <p className="text-2xl font-semibold font-mono-tabular text-[var(--color-navy)] m-0">
                {report?.caretakerOperations.activeConnections ?? 0}
              </p>
              <span className="text-xs text-[var(--color-ink-subtle)]">Consented patient-caregiver pairs</span>
            </div>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            {/* User Categorization Report */}
            <section className="sc-card p-6 space-y-4">
              <h2 className="text-base font-semibold text-[var(--color-navy)] m-0 flex items-center gap-2">
                <Users className="h-4 w-4 text-[var(--color-primary)]" aria-hidden="true" />
                <span>Account Composition by Taken Role</span>
              </h2>
              <div className="space-y-3">
                {roleBreakdown.map((item) => (
                  <div key={item.role} className="space-y-1">
                    <div className="flex justify-between text-xs font-medium">
                      <span className="text-[var(--color-navy)]">{item.plural}</span>
                      <span className="font-mono-tabular text-[var(--color-ink-muted)]">
                        {item.count} ({item.pct}%)
                      </span>
                    </div>
                    <div className="h-2.5 w-full rounded-full bg-[var(--color-bg)] overflow-hidden">
                      <div className="h-full rounded-full bg-[var(--color-primary)]" style={{ width: `${item.pct}%` }} />
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {/* AI Telemetry & Benchmark Breakdown */}
            <section className="sc-card p-6 space-y-4">
              <h2 className="text-base font-semibold text-[var(--color-navy)] m-0 flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-[var(--color-primary)]" aria-hidden="true" />
                <span>AI Triage &amp; Clinical Brief Activity</span>
              </h2>
              <div className="grid gap-4 sm:grid-cols-2 text-xs">
                <div className="space-y-2">
                  <strong className="text-[var(--color-navy)] block">Invocations by AI Module</strong>
                  {report && Object.keys(report.aiTelemetry.byModule).length > 0 ? (
                    Object.entries(report.aiTelemetry.byModule).map(([mod, cnt]) => (
                      <div key={mod} className="flex justify-between border-b border-[var(--color-border)] pb-1">
                        <span className="text-[var(--color-ink-muted)]">{mod.replace(/_/g, ' ')}</span>
                        <span className="font-mono-tabular font-semibold text-[var(--color-navy)]">{cnt}</span>
                      </div>
                    ))
                  ) : (
                    <p className="text-[var(--color-ink-muted)] m-0">No telemetry recorded yet.</p>
                  )}
                </div>
                <div className="space-y-2">
                  <strong className="text-[var(--color-navy)] block">Urgency Escalation Mix</strong>
                  {report && Object.keys(report.aiTelemetry.byUrgency).length > 0 ? (
                    Object.entries(report.aiTelemetry.byUrgency).map(([urg, cnt]) => (
                      <div key={urg} className="flex justify-between border-b border-[var(--color-border)] pb-1">
                        <span className="text-[var(--color-ink-muted)]">{urg}</span>
                        <span className="font-mono-tabular font-semibold text-[var(--color-navy)]">{cnt}</span>
                      </div>
                    ))
                  ) : (
                    <p className="text-[var(--color-ink-muted)] m-0">No urgency distribution yet.</p>
                  )}
                  {aiHealth?.ml_benchmark && (
                    <p className="text-[var(--color-success)] font-medium m-0 pt-1">
                      Leave-One-Out Top-2 Accuracy: {(aiHealth.ml_benchmark.top2_accuracy * 100).toFixed(1)}%
                    </p>
                  )}
                </div>
              </div>
            </section>

            {/* Doctor & Caretaker Workflow Report */}
            <section className="sc-card p-6 space-y-4">
              <h2 className="text-base font-semibold text-[var(--color-navy)] m-0 flex items-center gap-2">
                <Stethoscope className="h-4 w-4 text-[var(--color-primary)]" aria-hidden="true" />
                <span>Doctor &amp; Caretaker Coordination Summary</span>
              </h2>
              <div className="grid gap-4 sm:grid-cols-2 text-xs">
                <div className="space-y-2">
                  <strong className="text-[var(--color-navy)] block">Physician Consultation Queue</strong>
                  {report && Object.entries(report.doctorOperations.consultationsByStatus).map(([k, v]) => (
                    <div key={k} className="flex justify-between border-b border-[var(--color-border)] pb-1">
                      <span className="text-[var(--color-ink-muted)]">{k.replace(/_/g, ' ')}</span>
                      <span className="font-mono-tabular font-semibold">{v}</span>
                    </div>
                  ))}
                  <p className="m-0 text-[var(--color-ink-subtle)]">
                    Open OPD / Teleconsult Windows: {report?.doctorOperations.openScheduleSlots ?? 0}
                  </p>
                </div>
                <div className="space-y-2">
                  <strong className="text-[var(--color-navy)] block">Caretaker Consents &amp; Invitations</strong>
                  {report && Object.entries(report.caretakerOperations.invitationsByStatus).map(([k, v]) => (
                    <div key={k} className="flex justify-between border-b border-[var(--color-border)] pb-1">
                      <span className="text-[var(--color-ink-muted)]">{k}</span>
                      <span className="font-mono-tabular font-semibold">{v}</span>
                    </div>
                  ))}
                </div>
              </div>
            </section>

            {/* Audit & Content Governance Summary */}
            <section className="sc-card p-6 space-y-4">
              <h2 className="text-base font-semibold text-[var(--color-navy)] m-0 flex items-center gap-2">
                <Shield className="h-4 w-4 text-[var(--color-primary)]" aria-hidden="true" />
                <span>Governance, Content &amp; Security Audit Summary</span>
              </h2>
              <div className="grid gap-4 sm:grid-cols-2 text-xs">
                <div className="space-y-2">
                  <strong className="text-[var(--color-navy)] block">Recent Audit Event Types</strong>
                  {report && Object.entries(report.governance.auditByAction).map(([act, cnt]) => (
                    <div key={act} className="flex justify-between border-b border-[var(--color-border)] pb-1">
                      <span className="font-mono-tabular text-[var(--color-ink-muted)]">{act}</span>
                      <span className="font-mono-tabular font-semibold">{cnt}</span>
                    </div>
                  ))}
                </div>
                <div className="space-y-2">
                  <strong className="text-[var(--color-navy)] block">Guides &amp; Support Desk</strong>
                  {report && Object.entries(report.governance.articlesByStatus).map(([st, cnt]) => (
                    <div key={st} className="flex justify-between border-b border-[var(--color-border)] pb-1">
                      <span className="text-[var(--color-ink-muted)]">Guides ({st})</span>
                      <span className="font-mono-tabular font-semibold">{cnt}</span>
                    </div>
                  ))}
                  {report && Object.entries(report.governance.supportByStatus).map(([st, cnt]) => (
                    <div key={st} className="flex justify-between border-b border-[var(--color-border)] pb-1">
                      <span className="text-[var(--color-ink-muted)]">Support ({st})</span>
                      <span className="font-mono-tabular font-semibold">{cnt}</span>
                    </div>
                  ))}
                </div>
              </div>
            </section>
          </div>
        </>
      )}
    </div>
  );
}

export function AdminProvidersPage() {
  const { token } = useAuth();
  const [hospitals, setHospitals] = useState<HospitalItem[]>([]);
  const [customProviders, setCustomProviders] = useState<HospitalItem[]>([]);
  const [doctors, setDoctors] = useState<DoctorItem[]>([]);
  const [name, setName] = useState('');
  const [facilityType, setFacilityType] = useState('Hospital');
  const [city, setCity] = useState('');
  const [address, setAddress] = useState('');
  const [phone, setPhone] = useState('');
  const [website, setWebsite] = useState('');
  const [openingHours, setOpeningHours] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [specialtiesText, setSpecialtiesText] = useState('General Physician, Cardiologist');
  const [emergencyAvailable, setEmergencyAvailable] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleFacilityPhotoUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !token) return;
    setUploadingPhoto(true);
    setError(null);
    try {
      const uploaded = await smartcareApi.uploadPortalMedia(file, token);
      setImageUrl(uploaded.url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to upload facility photograph.');
    } finally {
      setUploadingPhoto(false);
    }
  }

  useEffect(() => {
    Promise.all([
      smartcareApi.searchHospitals({}),
      smartcareApi.listCustomProviders(undefined, token ?? undefined),
      smartcareApi.searchDoctors({}),
    ])
      .then(([h, c, d]) => {
        setHospitals(h);
        setCustomProviders(c);
        setDoctors(d);
      })
      .catch((err) => {
        setError(err instanceof Error ? err.message : 'Unable to load provider directory.');
      });
  }, [token]);

  async function handleAddProvider(e: React.FormEvent) {
    e.preventDefault();
    if (!token) return;
    setSubmitting(true);
    setSavedMsg(null);
    setError(null);
    let lat = 20.5937;
    let lng = 78.9629;
    let geoMatched = false;
    try {
      const geo = await smartcareApi.geocodeLocation(`${address.trim()} ${city.trim()}`.trim());
      if (geo.length > 0) {
        lat = geo[0].lat;
        lng = geo[0].lng;
        geoMatched = true;
      }
    } catch {
      // Fall back safely below with a notice
    }

    try {
      const added = await smartcareApi.addCustomProvider(
        {
          name: name.trim(),
          facilityType,
          address: address.trim(),
          city: city.trim(),
          latitude: lat,
          longitude: lng,
          phone: phone.trim(),
          website: website.trim(),
          openingHours: openingHours.trim(),
          imageUrl: imageUrl.trim(),
          specialties: specialtiesText
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean),
          emergencyAvailable,
        },
        token
      );
      setCustomProviders((prev) => [added, ...prev]);
      setName('');
      setCity('');
      setAddress('');
      setPhone('');
      setWebsite('');
      setOpeningHours('');
      setImageUrl('');
      setSavedMsg(
        added.verified
          ? geoMatched
            ? `Added verified facility "${added.name}". It is now searchable in Find Care.`
            : `Added facility "${added.name}", though exact map coordinates could not be resolved for that street address.`
          : geoMatched
            ? `Submitted "${added.name}" (Pending Verification). Unverified facilities remain hidden from public Find Care until verified.`
            : `Submitted "${added.name}" (Pending Verification), and exact map coordinates could not be resolved for that street address.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to publish healthcare facility.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRemoveCustom(dbId: number) {
    if (!token) return;
    setError(null);
    try {
      await smartcareApi.deleteCustomProvider(dbId, token);
      setCustomProviders((prev) => prev.filter((p) => p.dbId !== dbId));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to remove custom provider.');
    }
  }

  return (
    <div className="space-y-6 w-full">
      <div className="space-y-1">
        <h1 className="text-2xl sm:text-3xl font-semibold text-[var(--color-navy)] m-0">
          Hospital &amp; Specialist Directory
        </h1>
        <p className="text-sm text-[var(--color-ink-muted)] m-0">
          Add new verified facilities in any city or inspect active hospitals and {doctors.length} specialists.
        </p>
      </div>

      <form onSubmit={handleAddProvider} className="sc-card p-6 space-y-4">
        <h2 className="text-base font-semibold text-[var(--color-navy)] m-0 flex items-center gap-2">
          <Plus className="h-4 w-4 text-[var(--color-primary)]" aria-hidden="true" />
          <span>Submit Healthcare Facility for Verification</span>
        </h2>

        <div className="grid gap-3 sm:grid-cols-3">
          <div className="space-y-1">
            <label htmlFor="prov-name" className="block text-xs font-medium text-[var(--color-navy)]">
              Facility Name *
            </label>
            <input id="prov-name" required value={name} onChange={(e) => setName(e.target.value)} className="sc-input text-sm" />
          </div>
          <div className="space-y-1">
            <label htmlFor="prov-type" className="block text-xs font-medium text-[var(--color-navy)]">
              Facility Category *
            </label>
            <select id="prov-type" value={facilityType} onChange={(e) => setFacilityType(e.target.value)} className="sc-input text-sm">
              <option value="Hospital">Hospital</option>
              <option value="Clinic">Clinic</option>
              <option value="Pharmacy">Pharmacy</option>
            </select>
          </div>
          <div className="space-y-1">
            <label htmlFor="prov-city" className="block text-xs font-medium text-[var(--color-navy)]">
              City *
            </label>
            <input
              id="prov-city"
              required
              value={city}
              onChange={(e) => setCity(e.target.value)}
              placeholder="e.g., Mumbai, Pune, Delhi, Kochi"
              className="sc-input text-sm"
            />
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <div className="space-y-1">
            <label htmlFor="prov-addr" className="block text-xs font-medium text-[var(--color-navy)]">
              Street Address *
            </label>
            <input id="prov-addr" required value={address} onChange={(e) => setAddress(e.target.value)} className="sc-input text-sm" />
          </div>
          <div className="space-y-1">
            <label htmlFor="prov-phone" className="block text-xs font-medium text-[var(--color-navy)]">
              Phone Number *
            </label>
            <input id="prov-phone" required value={phone} onChange={(e) => setPhone(e.target.value)} className="sc-input text-sm" />
          </div>
          <div className="space-y-1">
            <label htmlFor="prov-spec" className="block text-xs font-medium text-[var(--color-navy)]">
              Specialties (comma-separated)
            </label>
            <input id="prov-spec" value={specialtiesText} onChange={(e) => setSpecialtiesText(e.target.value)} className="sc-input text-sm" />
            <CustomChipAdder
              buttonLabel="Add your own specialty"
              inputLabel="Custom specialty or department"
              placeholder="e.g., Pediatrics, Dialysis"
              existingValues={specialtiesText.split(',').map((s) => s.trim()).filter(Boolean)}
              onAdd={(val) =>
                setSpecialtiesText((prev) => (prev.trim() ? `${prev.trim()}, ${val}` : val))
              }
            />
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <div className="space-y-1">
            <label htmlFor="prov-hours" className="block text-xs font-medium text-[var(--color-navy)]">
              Opening Hours (optional)
            </label>
            <input
              id="prov-hours"
              value={openingHours}
              onChange={(e) => setOpeningHours(e.target.value)}
              placeholder="e.g., 24/7 or Mon-Sat 08:00-20:00"
              className="sc-input text-sm"
            />
          </div>
          <div className="space-y-1">
            <label htmlFor="prov-web" className="block text-xs font-medium text-[var(--color-navy)]">
              Official Website (optional)
            </label>
            <input
              id="prov-web"
              value={website}
              onChange={(e) => setWebsite(e.target.value)}
              placeholder="https://hospital-example.org"
              className="sc-input text-sm"
            />
          </div>
          <div className="space-y-1">
            <span className="block text-xs font-medium text-[var(--color-navy)]">Facility Photo (PNG, JPG, WEBP)</span>
            <div className="flex items-center gap-2.5">
              {imageUrl && (
                <img
                  src={resolveApiUrl(imageUrl)}
                  alt="Uploaded facility preview"
                  className="h-10 w-14 rounded border border-[var(--color-border)] object-cover"
                />
              )}
              <label
                htmlFor="prov-photo-upload"
                className="sc-btn-secondary !min-h-[38px] cursor-pointer inline-flex items-center gap-1.5 text-xs"
              >
                <ImagePlus className="h-4 w-4 text-[var(--color-primary)]" aria-hidden="true" />
                <span>{uploadingPhoto ? 'Uploading...' : imageUrl ? 'Change Photo' : 'Upload Photo'}</span>
              </label>
              <input
                id="prov-photo-upload"
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={(e) => void handleFacilityPhotoUpload(e)}
                className="sr-only"
              />
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <label className="inline-flex items-center gap-2 text-xs text-[var(--color-navy)] cursor-pointer">
            <input
              type="checkbox"
              checked={emergencyAvailable}
              onChange={(e) => setEmergencyAvailable(e.target.checked)}
              className="h-4 w-4 accent-[var(--color-primary)]"
            />
            <span>24/7 Emergency Services Available</span>
          </label>
          <button type="submit" disabled={submitting} className="sc-btn-primary text-xs">
            {submitting ? 'Submitting...' : 'Submit for Verification'}
          </button>
        </div>
        {error && <AlertBanner tone="danger" role="alert">{error}</AlertBanner>}
        {savedMsg && <AlertBanner tone="success">{savedMsg}</AlertBanner>}
      </form>

      <div className="grid gap-4 sm:grid-cols-2">
        {customProviders.map((h) => (
          <article key={h.id} className="sc-card overflow-hidden border-[var(--color-primary-border)]">
            {h.imageUrl && (
              <img src={resolveApiUrl(h.imageUrl)} alt={`${h.name} facility photo`} className="h-32 w-full object-cover bg-slate-100" />
            )}
            <div className="p-5 space-y-2">
            <div className="flex items-start justify-between gap-2">
              <h2 className="text-base font-semibold text-[var(--color-navy)] m-0">{h.name}</h2>
              <div className="flex items-center gap-2">
                {h.verified ? (
                  <StatusBadge tone="success" label="Verified" />
                ) : (
                  <StatusBadge tone="warning" label="Pending Verification" />
                )}
                {h.dbId != null && (
                  <button
                    type="button"
                    onClick={() => void handleRemoveCustom(h.dbId!)}
                    aria-label={`Remove ${h.name}`}
                    className="text-xs text-[var(--color-danger)] hover:underline"
                  >
                    Remove
                  </button>
                )}
              </div>
            </div>
            <p className="text-xs text-[var(--color-ink-muted)] m-0">
              {h.address}, {h.city} &middot; {h.phone}
            </p>
            <p className="text-xs text-[var(--color-ink)] m-0">Specialties: {h.specialties.join(', ')}</p>
            </div>
          </article>
        ))}

        {hospitals.map((h) => (
          <article key={h.id} className="sc-card p-5 space-y-2">
            <div className="flex items-start justify-between gap-2">
              <h2 className="text-base font-semibold text-[var(--color-navy)] m-0">{h.name}</h2>
              <StatusBadge tone="info" label="Verified" />
            </div>
            <p className="text-xs text-[var(--color-ink-muted)] m-0">
              {h.address}, {h.city} &middot; {h.phone}
            </p>
            <p className="text-xs text-[var(--color-ink)] m-0">Specialties: {h.specialties.join(', ')}</p>
          </article>
        ))}
      </div>
    </div>
  );
}

export function AdminAiMonitoringPage() {
  const { token } = useAuth();
  const [aiHealth, setAiHealth] = useState<AiHealthStatus | null>(null);
  const [report, setReport] = useState<AdminReportSummary | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    smartcareApi
      .getAiHealth()
      .then(setAiHealth)
      .catch(() => setError('AI monitoring status could not be loaded right now.'));
    if (token) {
      smartcareApi.getAdminReports(token).then(setReport).catch(() => {});
    }
  }, [token]);

  return (
    <div className="space-y-6 w-full">
      <div className="space-y-1">
        <h1 className="text-2xl sm:text-3xl font-semibold text-[var(--color-navy)] m-0">AI Integration &amp; Health Monitoring</h1>
        <p className="text-sm text-[var(--color-ink-muted)] m-0">
          Where SmartCare responsibly integrates AI across user portals alongside live classifier telemetry and boundaries.
        </p>
      </div>

      {error && <AlertBanner tone="danger" role="alert">{error}</AlertBanner>}

      {aiHealth && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <section className="sc-card p-6 space-y-3">
            <h2 className="text-base font-semibold text-[var(--color-navy)] m-0 flex items-center gap-2">
              <Activity className="h-4 w-4 text-[var(--color-primary)]" aria-hidden="true" />
              <span>Engine Status</span>
            </h2>
            <dl className="m-0 space-y-2 text-sm">
              <div className="flex justify-between">
                <dt className="text-[var(--color-ink-muted)]">Availability</dt>
                <dd className="m-0 font-semibold text-[var(--color-success)]">{aiHealth.status}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[var(--color-ink-muted)]">Clinical Mode</dt>
                <dd className="m-0 font-medium text-[var(--color-navy)]">
                  {aiHealth.gemini_configured ? 'LLM + Clinical Triage' : 'Local Triage Classifier'}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[var(--color-ink-muted)]">Total AI Telemetry Runs</dt>
                <dd className="m-0 font-mono-tabular font-semibold text-[var(--color-navy)]">
                  {report?.aiTelemetry.totalRuns ?? 0}
                </dd>
              </div>
            </dl>
          </section>

          <section className="sc-card p-6 space-y-3">
            <h2 className="text-base font-semibold text-[var(--color-navy)] m-0">Evaluation Benchmarks</h2>
            <dl className="m-0 space-y-2 text-sm">
              {Object.entries(aiHealth.ml_benchmark ?? {}).map(([k, v]) => (
                <div key={k} className="flex justify-between">
                  <dt className="text-[var(--color-ink-muted)]">{k.replace(/_/g, ' ')}</dt>
                  <dd className="m-0 font-mono-tabular font-semibold text-[var(--color-navy)]">
                    {typeof v === 'number' && v <= 1 ? `${(v * 100).toFixed(1)}%` : String(v)}
                  </dd>
                </div>
              ))}
            </dl>
          </section>

          <section className="sc-card p-6 space-y-3">
            <h2 className="text-base font-semibold text-[var(--color-navy)] m-0">Top Triage Specialties</h2>
            <dl className="m-0 space-y-2 text-sm">
              {report && Object.keys(report.aiTelemetry.topCategories).length > 0 ? (
                Object.entries(report.aiTelemetry.topCategories)
                  .slice(0, 5)
                  .map(([cat, cnt]) => (
                    <div key={cat} className="flex justify-between">
                      <dt className="text-[var(--color-ink-muted)]">{cat}</dt>
                      <dd className="m-0 font-mono-tabular font-semibold text-[var(--color-navy)]">{cnt}</dd>
                    </div>
                  ))
              ) : (
                <p className="text-xs text-[var(--color-ink-muted)] m-0">Runs appear here as patients &amp; doctors use AI tools.</p>
              )}
            </dl>
          </section>
        </div>
      )}

      {/* AI Integration Architecture Map */}
      <section className="sc-card p-6 space-y-4" aria-labelledby="ai-placement-heading">
        <h2 id="ai-placement-heading" className="text-lg font-semibold text-[var(--color-navy)] m-0 flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-[var(--color-primary)]" aria-hidden="true" />
          <span>Where AI Should Be Integrated vs. Deterministic Boundaries</span>
        </h2>

        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] p-4 space-y-1.5">
            <strong className="text-sm text-[var(--color-navy)] flex items-center gap-1.5">
              <Users className="h-4 w-4 text-[var(--color-primary)]" aria-hidden="true" />
              <span>Patient Portal (Live)</span>
            </strong>
            <p className="text-xs text-[var(--color-ink-muted)] m-0">
              1. Symptom triage + urgent chest/breathing red-flag escalation. 2. Lab PDF/text biomarker explainer. 3. Natural-language meal nutrition estimator.
            </p>
          </div>

          <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] p-4 space-y-1.5">
            <strong className="text-sm text-[var(--color-navy)] flex items-center gap-1.5">
              <Stethoscope className="h-4 w-4 text-[var(--color-primary)]" aria-hidden="true" />
              <span>Doctor Portal (Live)</span>
            </strong>
            <p className="text-xs text-[var(--color-ink-muted)] m-0">
              Pre-visit clinical brief synthesizer that condenses chief complaint, symptom history, and abnormal biomarkers in 30 seconds before consultation.
            </p>
          </div>

          <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-bg)] p-4 space-y-1.5">
            <strong className="text-sm text-[var(--color-navy)] flex items-center gap-1.5">
              <HeartHandshake className="h-4 w-4 text-[var(--color-primary)]" aria-hidden="true" />
              <span>Caretaker &amp; Admin</span>
            </strong>
            <p className="text-xs text-[var(--color-ink-muted)] m-0">
              Caretaker plain-language alert summaries &amp; follow-up checklists; Admin drift/accuracy &amp; safety escalation analytics in Detailed Reports.
            </p>
          </div>

          <div className="rounded-xl border border-[var(--color-border)] bg-[var(--color-danger-soft)]/30 p-4 space-y-1.5">
            <strong className="text-sm text-[var(--color-navy)] flex items-center gap-1.5">
              <Shield className="h-4 w-4 text-[var(--color-danger)]" aria-hidden="true" />
              <span>Strict No-AI Boundaries</span>
            </strong>
            <p className="text-xs text-[var(--color-ink-muted)] m-0">
              Never use AI for auth/RBAC role decisions, prescription dosing, emergency ambulance dispatch, or fabricating live ER bed/doctor slot counts.
            </p>
          </div>
        </div>
      </section>

      <AlertBanner tone="info">
        Individual patient symptom entries and personal lab reports remain masked from administrator views to preserve patient privacy.
      </AlertBanner>
    </div>
  );
}

export function AdminHealthContentPage() {
  const { token } = useAuth();
  const [articles, setArticles] = useState<HealthArticle[]>([]);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState(ARTICLE_CATEGORIES[0]);
  const [summary, setSummary] = useState('');
  const [body, setBody] = useState('');
  const [status, setStatus] = useState<'PUBLISHED' | 'DRAFT'>('PUBLISHED');
  const [submitting, setSubmitting] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    smartcareApi
      .getHealthContent(true)
      .then(setArticles)
      .catch((err) => {
        setError(err instanceof Error ? err.message : 'Unable to load published health guides.');
      });
  }, []);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!token) return;
    setError(null);
    setSavedMsg(null);
    if (title.trim().length < 4 || summary.trim().length < 8 || body.trim().length < 12) {
      setError('Please enter at least 4 characters for the title, 8 for the summary, and 12 for guidance content.');
      return;
    }
    setSubmitting(true);
    try {
      const saved = await smartcareApi.saveHealthContent({ title: title.trim(), category, summary: summary.trim(), body: body.trim(), status }, token);
      setArticles((prev) => [saved, ...prev]);
      setTitle('');
      setSummary('');
      setBody('');
      setSavedMsg(`Saved "${saved.title}" under ${saved.category}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save health guide.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete(id: number) {
    if (!token) return;
    setError(null);
    try {
      await smartcareApi.deleteHealthContent(id, token);
      setArticles((prev) => prev.filter((a) => a.id !== id));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete health guide.');
    }
  }

  return (
    <div className="space-y-6 w-full">
      <div className="space-y-1">
        <h1 className="text-2xl sm:text-3xl font-semibold text-[var(--color-navy)] m-0">Health Content Governance</h1>
        <p className="text-sm text-[var(--color-ink-muted)] m-0">
          Author and publish patient-facing navigation guides displayed in the Help Center and patient library.
        </p>
      </div>

      <form onSubmit={handleSave} className="sc-card p-6 space-y-4">
        <h2 className="text-base font-semibold text-[var(--color-navy)] m-0">Publish New Health Guide</h2>
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="space-y-1 sm:col-span-2">
            <label htmlFor="art-title" className="block text-xs font-medium text-[var(--color-navy)]">
              Guide Title *
            </label>
            <input id="art-title" required minLength={4} value={title} onChange={(e) => setTitle(e.target.value)} className="sc-input text-sm" />
          </div>
          <div className="space-y-1">
            <label htmlFor="art-cat" className="block text-xs font-medium text-[var(--color-navy)]">
              Topic Category *
            </label>
            <select id="art-cat" value={category} onChange={(e) => setCategory(e.target.value)} className="sc-input text-sm">
              {ARTICLE_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div className="space-y-1">
          <label htmlFor="art-sum" className="block text-xs font-medium text-[var(--color-navy)]">
            Brief Summary *
          </label>
          <input id="art-sum" required minLength={8} value={summary} onChange={(e) => setSummary(e.target.value)} className="sc-input text-sm" />
        </div>
        <div className="space-y-1">
          <label htmlFor="art-body" className="block text-xs font-medium text-[var(--color-navy)]">
            Guidance Content *
          </label>
          <textarea id="art-body" required minLength={12} rows={3} value={body} onChange={(e) => setBody(e.target.value)} className="sc-input text-sm" />
        </div>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="space-y-1">
            <label htmlFor="art-status" className="block text-xs font-medium text-[var(--color-navy)]">
              Publication Status *
            </label>
            <select id="art-status" value={status} onChange={(e) => setStatus(e.target.value as 'PUBLISHED' | 'DRAFT')} className="sc-input w-44 text-xs">
              <option value="PUBLISHED">Publish Immediately</option>
              <option value="DRAFT">Save as Draft</option>
            </select>
          </div>
          <button type="submit" disabled={submitting} className="sc-btn-primary text-xs">
            {submitting ? 'Saving...' : 'Save Guide'}
          </button>
        </div>
        {error && <AlertBanner tone="danger" role="alert">{error}</AlertBanner>}
        {savedMsg && <AlertBanner tone="success">{savedMsg}</AlertBanner>}
      </form>

      <div className="space-y-3">
        {articles.map((art) => (
          <article key={art.id} className="sc-card p-5 flex items-start justify-between gap-4">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-base font-semibold text-[var(--color-navy)] m-0">{art.title}</h3>
                <StatusBadge tone={art.status === 'PUBLISHED' ? 'success' : 'neutral'} label={art.status} />
              </div>
              <p className="text-xs text-[var(--color-primary)] font-medium m-0">{art.category}</p>
              <p className="text-xs text-[var(--color-ink-muted)] m-0">{art.summary}</p>
            </div>
            <button
              type="button"
              onClick={() => void handleDelete(art.id)}
              className="text-xs font-medium text-[var(--color-danger)] hover:underline shrink-0"
            >
              Delete
            </button>
          </article>
        ))}
      </div>
    </div>
  );
}

export function AdminAuditLogsPage() {
  const { token } = useAuth();
  const [logs, setLogs] = useState<AuditLogEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!token) {
      setLoading(false);
      return;
    }
    setError(null);
    smartcareApi
      .listAuditLogs(token)
      .then(setLogs)
      .catch((err) => {
        setError(err instanceof Error ? err.message : 'Unable to fetch security audit logs.');
      })
      .finally(() => setLoading(false));
  }, [token]);

  return (
    <div className="space-y-6 w-full">
      <div className="space-y-1">
        <h1 className="text-2xl sm:text-3xl font-semibold text-[var(--color-navy)] m-0">Security Audit Logs</h1>
        <p className="text-sm text-[var(--color-ink-muted)] m-0">
          Chronological record of account additions/removals, doctor profile updates, caretaker consent events, and support requests.
        </p>
      </div>

      {error && <AlertBanner tone="danger" role="alert">{error}</AlertBanner>}

      {loading ? (
        <div className="sc-card p-6 text-sm text-[var(--color-ink-muted)]">Loading audit trail...</div>
      ) : logs.length === 0 ? (
        <EmptyState icon={Shield} title="No Audit Entries Yet" description="Administrative actions will be recorded here automatically." />
      ) : (
        <div tabIndex={0} role="region" aria-label="Audit logs" className="sc-card sc-table-region overflow-hidden">
          <table className="sc-table sc-table--responsive text-left text-xs">
            <thead>
              <tr className="border-b border-[var(--color-border)] text-[var(--color-navy)]">
                <th scope="col" className="px-4 py-3 font-semibold">Action</th>
                <th scope="col" className="px-4 py-3 font-semibold">Actor</th>
                <th scope="col" className="px-4 py-3 font-semibold">Target</th>
                <th scope="col" className="px-4 py-3 font-semibold">Details</th>
                <th scope="col" className="px-4 py-3 font-semibold">Timestamp</th>
              </tr>
            </thead>
            <tbody>
              {logs.map((entry) => (
                <tr key={entry.id} className="border-b border-[var(--color-border)] last:border-none">
                  <th scope="row" className="px-4 py-3 font-mono-tabular font-semibold text-[var(--color-navy)]">
                    {entry.action}
                  </th>
                  <td data-label="Actor" className="px-4 py-3 text-[var(--color-ink)]">
                    {entry.actorEmail} ({entry.actorRole})
                  </td>
                  <td data-label="Target" className="px-4 py-3 text-[var(--color-ink-muted)]">
                    {entry.target}
                  </td>
                  <td data-label="Details" className="px-4 py-3 text-[var(--color-ink-muted)]">
                    {entry.details}
                  </td>
                  <td data-label="Time" className="px-4 py-3 font-mono-tabular text-[var(--color-ink-subtle)]">
                    {new Date(entry.createdAt).toLocaleString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
