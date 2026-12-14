import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  parentRequest,
  type CurrentActor,
  type ParentContextData,
} from './parentApi';
import { GuardianLinkManager } from './components/GuardianLinkManager';
import {
  AllWardsOverviewView,
  ChildAcademicsView,
  ChildAttendanceView,
  ChildFeesView,
  ChildLibraryView,
  ChildOverviewView,
  ChildResultsView,
  GuardianLinksOverviewView,
  ParentInquiriesView,
  ParentNotificationsView,
  ParentProfilePreferencesView,
} from './components/ParentViews';
import './parent.css';

type ParentSection =
  | 'All Wards'
  | 'Overview'
  | 'Attendance'
  | 'Academic Progress'
  | 'Published Results'
  | 'Fee Status'
  | 'Library Summary'
  | 'Notifications'
  | 'Inquiries & PTM'
  | 'Guardian Links'
  | 'Contact Preferences';

const MENU_ITEMS: Array<{
  section: ParentSection;
  icon: string;
  group: 'ward' | 'records' | 'account';
}> = [
  { section: 'All Wards', icon: '▦', group: 'ward' },
  { section: 'Overview', icon: '⌂', group: 'ward' },
  { section: 'Attendance', icon: '◷', group: 'ward' },
  { section: 'Academic Progress', icon: '▤', group: 'ward' },
  { section: 'Published Results', icon: '✎', group: 'records' },
  { section: 'Fee Status', icon: '₹', group: 'records' },
  { section: 'Library Summary', icon: '▣', group: 'records' },
  { section: 'Notifications', icon: '♧', group: 'account' },
  { section: 'Inquiries & PTM', icon: '✎', group: 'account' },
  { section: 'Guardian Links', icon: '♙', group: 'account' },
  { section: 'Contact Preferences', icon: '⚙', group: 'account' },
];

const GUARDIAN_MANAGER_ROLES = new Set(['IT_CELL_ADMIN', 'PRINCIPAL', 'DEAN', 'HOD', 'CLASS_MENTOR']);

/**
 * Purpose: Render the CampusOS Parent Portal sidebar brand mark.
 * Inputs: None.
 * Outputs: Brand JSX element.
 * Side Effects: None.
 */
function ParentBrand() {
  return (
    <div className="brand">
      <div className="brand-mark">P</div>
      <div>
        <div className="brand-name">CampusOS</div>
        <div className="brand-sub">Parent Portal</div>
      </div>
    </div>
  );
}

/**
 * Purpose: Compute 1-2 uppercase initials from a user display name for avatar chips.
 * Inputs: Full name string.
 * Outputs: Initials string.
 * Side Effects: None.
 */
function initials(name: string): string {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
}

/**
 * Purpose: Render a mandatory password-change form when a newly provisioned parent signs in with a temporary password.
 * Inputs: CSRF token, onChanged callback, and onSignOut callback.
 * Outputs: Password change screen JSX.
 * Side Effects: Submits POST /api/auth/change-password.
 */
function ParentPasswordChange({
  csrf,
  onChanged,
  onSignOut,
}: {
  csrf: string;
  onChanged: () => void;
  onSignOut: () => void;
}) {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  /**
   * Purpose: Submit the password update request after client-side confirmation matching.
   * Inputs: React FormEvent.
   * Outputs: Promise<void>.
   * Side Effects: Calls /api/auth/change-password and triggers session refresh.
   */
  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError('');
    if (newPassword !== confirmPassword) {
      setError('The new passwords do not match.');
      return;
    }
    setSaving(true);
    try {
      await parentRequest('/auth/change-password', csrf, {
        method: 'POST',
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      onChanged();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Password update failed.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="login-wrap">
      <div className="login-card">
        <ParentBrand />
        <h1>Set a new password</h1>
        <p>Replace your temporary guardian password before viewing your ward’s portal.</p>
        <form className="login-form" onSubmit={handleSubmit}>
          <div className="field">
            <label>Temporary password</label>
            <input className="input" type="password" autoComplete="current-password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} required />
          </div>
          <div className="field">
            <label>New password</label>
            <input className="input" type="password" autoComplete="new-password" minLength={12} value={newPassword} onChange={(e) => setNewPassword(e.target.value)} required />
            <span className="helper">Use at least 12 characters with upper- and lower-case letters and a number.</span>
          </div>
          <div className="field">
            <label>Confirm new password</label>
            <input className="input" type="password" autoComplete="new-password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} required />
          </div>
          {error && <div className="login-error" role="alert">{error}</div>}
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? 'Updating…' : 'Update password'}
          </button>
          <button type="button" className="btn" onClick={onSignOut}>Sign out</button>
        </form>
      </div>
    </div>
  );
}

/**
 * Purpose: Main Parent Portal shell supporting read-only multi-child guardian views and authorized staff guardian-link verification.
 * Inputs: Optional onSwitchToAdmin callback when launched by administrative staff.
 * Outputs: Full Parent Portal React UI.
 * Side Effects: Manages session auth, CSRF token, selected ward state, and API queries.
 */
export default function ParentPortal({ onSwitchToAdmin }: { onSwitchToAdmin?: () => void }) {
  const [csrf, setCsrf] = useState('');
  const [actor, setActor] = useState<CurrentActor | null>(null);
  const [context, setContext] = useState<ParentContextData | null>(null);
  const [contextError, setContextError] = useState('');
  const [loadingSession, setLoadingSession] = useState(true);

  const [loginId, setLoginId] = useState('');
  const [password, setPassword] = useState('');
  const [loginError, setLoginError] = useState('');

  const [section, setSection] = useState<ParentSection>('Overview');
  const [selectedStudentId, setSelectedStudentId] = useState('');
  const [query, setQuery] = useState('');
  const [mobileOpen, setMobileOpen] = useState(false);
  const [refresh, setRefresh] = useState(0);

  const refreshSession = useCallback(async () => {
    setLoadingSession(true);
    setContextError('');
    try {
      const token = await parentRequest<{ token: string }>('/auth/csrf', '');
      setCsrf(token.token);
      const currentActor = await parentRequest<CurrentActor>('/auth/me', token.token);
      setActor(currentActor);

      const hasParentRole = currentActor.assignments.some((a) => a.role === 'PARENT');
      if (hasParentRole && !currentActor.mustChangePassword) {
        try {
          const ctx = await parentRequest<ParentContextData>('/parent/context', token.token);
          setContext(ctx);
          setSelectedStudentId((prev) =>
            prev && ctx.verifiedChildren.some((c) => c.studentId === prev)
              ? prev
              : ctx.verifiedChildren[0]?.studentId ?? '',
          );
        } catch (cause) {
          setContext(null);
          setContextError(cause instanceof Error ? cause.message : 'Unable to load guardian profile.');
        }
      } else {
        setContext(null);
      }
    } catch {
      setActor(null);
      setContext(null);
    } finally {
      setLoadingSession(false);
    }
  }, []);

  useEffect(() => {
    void refreshSession();
  }, [refreshSession]);

  /**
   * Purpose: Authenticate a guardian or staff user into the shared ERP session.
   * Inputs: React FormEvent.
   * Outputs: Promise<void>.
   * Side Effects: Calls POST /api/auth/login and refreshes session state.
   */
  async function handleLogin(event: FormEvent) {
    event.preventDefault();
    setLoginError('');
    try {
      await parentRequest('/auth/login', csrf, {
        method: 'POST',
        body: JSON.stringify({ loginId, password }),
      });
      setPassword('');
      await refreshSession();
    } catch (cause) {
      setLoginError(cause instanceof Error ? cause.message : 'Sign in failed.');
    }
  }

  /**
   * Purpose: Sign out the current ERP session cleanly and reset local portal state.
   * Inputs: None.
   * Outputs: Promise<void>.
   * Side Effects: Calls POST /api/auth/logout.
   */
  async function handleLogout() {
    try {
      await parentRequest('/auth/logout', csrf, { method: 'POST' });
    } finally {
      setActor(null);
      setContext(null);
      setSection('Overview');
    }
  }

  if (loadingSession) {
    return (
      <div className="login-wrap">
        <div className="login-card">
          <ParentBrand />
          <p>Checking your secure guardian session…</p>
        </div>
      </div>
    );
  }

  if (!actor) {
    return (
      <div className="login-wrap">
        <div className="login-card">
          <ParentBrand />
          <h1>Parent & Guardian Sign In</h1>
          <p>Sign in with your verified guardian login ID to view your ward’s academic progress, attendance, results, and fee status.</p>
          <form className="login-form" onSubmit={handleLogin}>
            <div className="field">
              <label htmlFor="parent-loginId">Login ID</label>
              <input id="parent-loginId" className="input" autoComplete="username" value={loginId} onChange={(e) => setLoginId(e.target.value)} required />
            </div>
            <div className="field">
              <label htmlFor="parent-password">Password</label>
              <input id="parent-password" className="input" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
            </div>
            {loginError && <div className="login-error" role="alert">{loginError}</div>}
            <button type="submit" className="btn btn-primary">Sign in securely</button>
          </form>
          <div className="helper">Guardian accounts are provisioned and verified by college administration or your ward’s Class Mentor.</div>
        </div>
      </div>
    );
  }

  if (actor.mustChangePassword) {
    return <ParentPasswordChange csrf={csrf} onChanged={() => void refreshSession()} onSignOut={() => void handleLogout()} />;
  }

  const isParent = actor.assignments.some((a) => a.role === 'PARENT');
  const isStaffManager = actor.assignments.some((a) => GUARDIAN_MANAGER_ROLES.has(a.role));

  if (!isParent && isStaffManager) {
    return (
      <div className="app-shell">
        <aside className={`sidebar ${mobileOpen ? 'open' : ''}`}>
          <ParentBrand />
          <div className="nav-label">Administration</div>
          <nav className="nav-list">
            <button type="button" className="nav-item active">
              <span className="nav-icon" aria-hidden="true">♙</span>
              Guardian Links
            </button>
          </nav>
          <div className="sidebar-bottom">
            {onSwitchToAdmin && (
              <button type="button" className="btn" style={{ width: '100%', marginBottom: 10 }} onClick={onSwitchToAdmin}>
                ← Admin Console
              </button>
            )}
            <div className="campus-chip">
              <div className="campus-avatar">✦</div>
              <div>
                <div className="campus-title">{actor.displayName}</div>
                <div className="campus-caption">Guardian Verification</div>
              </div>
            </div>
          </div>
        </aside>
        <main className="main">
          <header className="topbar">
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <button type="button" className="icon-button mobile-menu" aria-label="Open navigation" onClick={() => setMobileOpen(true)}>☰</button>
              <div className="crumb">Parent Portal <span style={{ color: '#c2cad4', padding: '0 7px' }}>/</span><strong>Guardian Verification</strong></div>
            </div>
            <div className="top-actions">
              <label className="searchbox">
                <span>⌕</span>
                <input aria-label="Search guardian links" placeholder="Search parent or student" value={query} onChange={(e) => setQuery(e.target.value)} />
              </label>
              <div className="user-menu">
                <div className="user-avatar">{initials(actor.displayName)}</div>
                <div className="user-copy">
                  <div className="user-name">{actor.displayName}</div>
                  <div className="user-role">{actor.assignments[0]?.role.replaceAll('_', ' ')}</div>
                </div>
                <button type="button" className="table-action" title="Sign out" onClick={() => void handleLogout()}>⌄</button>
              </div>
            </div>
          </header>
          <div className="content">
            <GuardianLinkManager csrf={csrf} query={query} />
          </div>
        </main>
      </div>
    );
  }

  if (!isParent) {
    return (
      <div className="login-wrap">
        <div className="login-card">
          <ParentBrand />
          <h1>Parent access unavailable</h1>
          <p>Your account does not hold a PARENT guardian role or guardian verification authority.</p>
          <button type="button" className="btn" onClick={() => void handleLogout()}>Sign out</button>
        </div>
      </div>
    );
  }

  const verifiedChildren = context?.verifiedChildren ?? [];
  const activeChild = verifiedChildren.find((c) => c.studentId === selectedStudentId) ?? verifiedChildren[0] ?? null;

  return (
    <div className="app-shell">
      <div className={`mobile-overlay ${mobileOpen ? 'show' : ''}`} onClick={() => setMobileOpen(false)} />
      <aside className={`sidebar ${mobileOpen ? 'open' : ''}`}>
        <ParentBrand />
        <div className="nav-label">Ward Progress</div>
        <nav className="nav-list">
          {MENU_ITEMS.filter((item) => item.group === 'ward').map((item) => (
            <button
              type="button"
              key={item.section}
              className={`nav-item ${section === item.section ? 'active' : ''}`}
              onClick={() => { setSection(item.section); setMobileOpen(false); }}
            >
              <span className="nav-icon" aria-hidden="true">{item.icon}</span>
              {item.section}
            </button>
          ))}
        </nav>

        <div className="nav-label">Records & Finance</div>
        <nav className="nav-list">
          {MENU_ITEMS.filter((item) => item.group === 'records').map((item) => (
            <button
              type="button"
              key={item.section}
              className={`nav-item ${section === item.section ? 'active' : ''}`}
              onClick={() => { setSection(item.section); setMobileOpen(false); }}
            >
              <span className="nav-icon" aria-hidden="true">{item.icon}</span>
              {item.section}
            </button>
          ))}
        </nav>

        <div className="nav-label">Guardian Account</div>
        <nav className="nav-list">
          {MENU_ITEMS.filter((item) => item.group === 'account').map((item) => (
            <button
              type="button"
              key={item.section}
              className={`nav-item ${section === item.section ? 'active' : ''}`}
              onClick={() => { setSection(item.section); setMobileOpen(false); }}
            >
              <span className="nav-icon" aria-hidden="true">{item.icon}</span>
              {item.section}
              {item.section === 'Notifications' && (context?.unreadNotifications ?? 0) > 0 && (
                <span className="unread-badge">{context?.unreadNotifications}</span>
              )}
            </button>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <div className="campus-chip">
            <div className="campus-avatar">✦</div>
            <div>
              <div className="campus-title">{context?.parentProfile.parentProfileId ?? 'Parent Portal'}</div>
              <div className="campus-caption">Read-only guardian mode</div>
            </div>
          </div>
        </div>
      </aside>

      <main className="main">
        <header className="topbar">
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <button type="button" className="icon-button mobile-menu" aria-label="Open navigation" onClick={() => setMobileOpen(true)}>☰</button>
            <div className="crumb">
              Parent Portal <span style={{ color: '#c2cad4', padding: '0 7px' }}>/</span>
              <strong>{section}</strong>
            </div>
          </div>
          <div className="top-actions">
            <button
              type="button"
              className="icon-button"
              aria-label="Notifications"
              onClick={() => setSection('Notifications')}
            >
              ♧
              {(context?.unreadNotifications ?? 0) > 0 && <i className="notify-dot" />}
            </button>
            <span className="top-divider" />
            <div className="user-menu">
              <div className="user-avatar">{initials(actor.displayName)}</div>
              <div className="user-copy">
                <div className="user-name">{actor.displayName}</div>
                <div className="user-role">VERIFIED GUARDIAN</div>
              </div>
              <button type="button" className="table-action" aria-label="Sign out" title="Sign out" onClick={() => void handleLogout()}>
                ⌄
              </button>
            </div>
          </div>
        </header>

        <div className="content">
          {contextError && <div className="notice-banner warn">{contextError}</div>}

          {verifiedChildren.length > 0 && section !== 'All Wards' && section !== 'Notifications' && section !== 'Inquiries & PTM' && section !== 'Guardian Links' && section !== 'Contact Preferences' && (
            <div className="child-switcher" role="tablist" aria-label="Select verified child">
              {verifiedChildren.map((child) => (
                <button
                  type="button"
                  key={child.studentId}
                  role="tab"
                  aria-selected={activeChild?.studentId === child.studentId}
                  className={`child-chip ${activeChild?.studentId === child.studentId ? 'active' : ''}`}
                  onClick={() => setSelectedStudentId(child.studentId)}
                >
                  <div className="child-chip-avatar">{initials(child.fullName)}</div>
                  <div>
                    <div className="child-chip-name">{child.fullName}</div>
                    <div className="child-chip-meta">
                      {child.rollNumber} · {child.classId} · Sem {child.semester}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          )}

          {context && verifiedChildren.length === 0 && section !== 'Guardian Links' && section !== 'Notifications' && section !== 'Contact Preferences' && (
            <section className="panel">
              <div className="empty-state">
                <div className="empty-icon">♙</div>
                <strong>No verified student links yet</strong>
                <p>
                  Your guardian profile ({context.parentProfile.parentProfileId}) does not have an active verified student link yet.
                  Check the Guardian Links tab for pending verification details.
                </p>
                <button type="button" className="btn btn-primary" onClick={() => setSection('Guardian Links')}>
                  View Guardian Links
                </button>
              </div>
            </section>
          )}

          {section === 'All Wards' && (
            <AllWardsOverviewView
              refresh={refresh}
              onSelectChild={(id) => {
                setSelectedStudentId(id);
                setSection('Overview');
              }}
            />
          )}
          {activeChild && section === 'Overview' && (
            <ChildOverviewView child={activeChild} refresh={refresh} onNavigate={(next) => setSection(next as ParentSection)} />
          )}
          {activeChild && section === 'Attendance' && (
            <ChildAttendanceView child={activeChild} refresh={refresh} />
          )}
          {activeChild && section === 'Academic Progress' && (
            <ChildAcademicsView child={activeChild} refresh={refresh} />
          )}
          {activeChild && section === 'Published Results' && (
            <ChildResultsView child={activeChild} refresh={refresh} />
          )}
          {activeChild && section === 'Fee Status' && (
            <ChildFeesView child={activeChild} refresh={refresh} />
          )}
          {activeChild && section === 'Library Summary' && (
            <ChildLibraryView child={activeChild} refresh={refresh} />
          )}
          {context && section === 'Notifications' && (
            <ParentNotificationsView
              csrf={csrf}
              context={context}
              refresh={refresh}
              onAcknowledged={() => {
                setRefresh((val) => val + 1);
                void refreshSession();
              }}
            />
          )}
          {context && section === 'Inquiries & PTM' && (
            <ParentInquiriesView
              csrf={csrf}
              context={context}
              refresh={refresh}
              onSubmitted={() => setRefresh((val) => val + 1)}
            />
          )}
          {context && section === 'Guardian Links' && (
            <GuardianLinksOverviewView context={context} />
          )}
          {context && section === 'Contact Preferences' && (
            <ParentProfilePreferencesView
              csrf={csrf}
              context={context}
              onUpdated={() => {
                setRefresh((val) => val + 1);
                void refreshSession();
              }}
            />
          )}
        </div>
      </main>
    </div>
  );
}
