import { useCallback, useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import {
  CirculationDeskView,
  DepartmentLibrariansView,
  DepartmentRequestsView,
  formatShortDate,
  LibrarianOverviewView,
  LibraryField,
  LibraryHeading,
  LibraryModal,
  LibraryPill,
  ManageBooksView,
} from './LibrarianDeskViews';
import { ManageOnlineResourcesView, OnlineResourcesBrowseView } from './OnlineResourceViews';
import { LibrarianPolicyClearanceView, MyAlertsView, MyClearanceView } from './LibraryExtrasViews';
import {
  libraryRequest,
  type CatalogBook,
  type CurrentUser,
  type LibraryContextData,
  type MyIssuesData,
  type MyRequestRecord,
} from './libraryApi';

type LibrarySection =
  | 'Catalog'
  | 'Online Resources'
  | 'My Issued Books'
  | 'My Requests'
  | 'Alerts'
  | 'No-Dues Clearance'
  | 'Department Overview'
  | 'Manage Books'
  | 'Online Resources & Mapping'
  | 'Circulation & Fines'
  | 'Department Requests'
  | 'Policy & Clearance'
  | 'Faculty Subject Notes'
  | 'Department Librarians';

/**
 * Purpose: Render the CampusOS brand header for the Library Portal sidebar and login screen.
 * Inputs: None.
 * Outputs: Brand JSX element.
 * Side Effects: None.
 */
function LibraryBrand() {
  return (
    <div className="brand">
      <div className="brand-mark">L</div>
      <div>
        <div className="brand-name">CampusOS</div>
        <div className="brand-sub">Library Portal</div>
      </div>
    </div>
  );
}

/**
 * Purpose: Compute short 1-2 character initials from a display name for avatar chips.
 * Inputs: name user display name.
 * Outputs: Uppercase initials string.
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
 * Purpose: Main Library Portal entry component providing borrower self-service, cross-department catalog, librarian desk, and Dean/Admin appointment views.
 * Inputs: optional onSwitchToAdmin callback to switch to Administration console when user has admin roles.
 * Outputs: Full Library Portal React UI.
 * Side Effects: Manages session auth, CSRF tokens, and library API requests.
 */
export default function LibraryPortal({ onSwitchToAdmin }: { onSwitchToAdmin?: () => void }) {
  const [csrf, setCsrf] = useState('');
  const [user, setUser] = useState<CurrentUser | null>(null);
  const [context, setContext] = useState<LibraryContextData | null>(null);
  const [contextError, setContextError] = useState('');
  const [loadingSession, setLoadingSession] = useState(true);

  const [loginId, setLoginId] = useState('');
  const [password, setPassword] = useState('');
  const [loginError, setLoginError] = useState('');

  const [section, setSection] = useState<LibrarySection>('Catalog');
  const [activeDeptId, setActiveDeptId] = useState('');
  const [query, setQuery] = useState('');
  const [mobileOpen, setMobileOpen] = useState(false);
  const [toast, setToast] = useState('');
  const [dataRefresh, setDataRefresh] = useState(0);
  const [unreadAlerts, setUnreadAlerts] = useState(0);

  const flash = useCallback((message: string) => {
    setToast(message);
    window.setTimeout(() => setToast(''), 3400);
  }, []);

  const loadContext = useCallback(async (token: string) => {
    try {
      const [data, alertSummary] = await Promise.all([
        libraryRequest<LibraryContextData>('/library/context', token),
        libraryRequest<{ unreadCount: number }>('/library/my/alerts', token).catch(() => ({ unreadCount: 0 })),
      ]);
      setContext(data);
      setUnreadAlerts(alertSummary.unreadCount);
      setContextError('');
      setActiveDeptId((prev) => {
        const allowed = [...new Set([...data.capabilities.managedDepartmentIds, ...(data.capabilities.facultyDepartmentIds ?? [])])];
        if (prev && allowed.includes(prev)) return prev;
        return data.capabilities.managedDepartmentIds[0] ?? data.capabilities.facultyDepartmentIds?.[0] ?? '';
      });
    } catch (cause) {
      setContext(null);
      setContextError(cause instanceof Error ? cause.message : 'Unable to load library portal.');
    }
  }, []);

  const refreshSession = useCallback(async () => {
    const token = await libraryRequest<{ token: string }>('/auth/csrf', '');
    setCsrf(token.token);
    try {
      const me = await libraryRequest<CurrentUser>('/auth/me', token.token);
      setUser(me);
      if (!me.mustChangePassword) {
        await loadContext(token.token);
      }
    } catch {
      setUser(null);
      setContext(null);
    } finally {
      setLoadingSession(false);
    }
  }, [loadContext]);

  useEffect(() => {
    void refreshSession().catch(() => setLoadingSession(false));
  }, [refreshSession]);

  /**
   * Purpose: Authenticate user against shared /api/auth/login and refresh library context.
   * Inputs: event FormEvent.
   * Outputs: Promise<void>.
   * Side Effects: Signs in session cookie and loads user/library context.
   */
  async function handleLogin(event: FormEvent) {
    event.preventDefault();
    setLoginError('');
    try {
      await libraryRequest('/auth/login', csrf, {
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
   * Purpose: Destroy active user session and reset Library Portal state.
   * Inputs: None.
   * Outputs: Promise<void>.
   * Side Effects: Calls POST /api/auth/logout and clears local state.
   */
  async function handleLogout() {
    try {
      await libraryRequest('/auth/logout', csrf, { method: 'POST' });
    } finally {
      setUser(null);
      setContext(null);
      setSection('Catalog');
    }
  }

  /**
   * Purpose: Trigger toast feedback and refresh active views after a mutation.
   * Inputs: message toast message.
   * Outputs: None.
   * Side Effects: Updates toast and increments refresh counter.
   */
  function afterChange(message: string) {
    flash(message);
    setDataRefresh((value) => value + 1);
  }

  /**
   * Purpose: Navigate to a Library Portal section and reset search input on mobile/desktop.
   * Inputs: next target LibrarySection.
   * Outputs: None.
   * Side Effects: Updates section, clears query, closes mobile sidebar.
   */
  function changeSection(next: LibrarySection) {
    setSection(next);
    setQuery('');
    setMobileOpen(false);
  }

  if (loadingSession) {
    return (
      <div className="login-wrap">
        <div className="login-card">
          <LibraryBrand />
          <p>Checking your secure session…</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="login-wrap">
        <div className="login-card">
          <LibraryBrand />
          <h1>Library Sign In</h1>
          <p>Sign in with your college Login ID to browse books, borrow across departments, or manage your department library.</p>
          <form className="login-form" onSubmit={handleLogin}>
            <div className="field">
              <label htmlFor="libLoginId">Login ID</label>
              <input
                className="input"
                id="libLoginId"
                autoComplete="username"
                value={loginId}
                onChange={(e) => setLoginId(e.target.value)}
                required
              />
            </div>
            <div className="field">
              <label htmlFor="libPassword">Password</label>
              <input
                className="input"
                id="libPassword"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>
            {loginError && (
              <div className="login-error" role="alert">
                {loginError}
              </div>
            )}
            <button className="btn btn-primary" type="submit">
              Sign in securely
            </button>
            {onSwitchToAdmin && (
              <button type="button" className="btn" onClick={onSwitchToAdmin}>
                Go to Administration Sign In
              </button>
            )}
          </form>
        </div>
      </div>
    );
  }

  if (user.mustChangePassword) {
    return <LibraryPasswordChange csrf={csrf} onChanged={() => void refreshSession()} onSignOut={() => void handleLogout()} />;
  }

  if (!context) {
    return (
      <div className="login-wrap">
        <div className="login-card">
          <LibraryBrand />
          <h1>Library access unavailable</h1>
          <p>{contextError || 'Your account cannot access the Library Portal right now.'}</p>
          <div style={{ display: 'flex', gap: 8 }}>
            <button className="btn" onClick={() => void handleLogout()}>
              Sign out
            </button>
            {onSwitchToAdmin && (
              <button className="btn btn-primary" onClick={onSwitchToAdmin}>
                Administration
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  const canSwitchAdmin =
    Boolean(onSwitchToAdmin) &&
    user.assignments.some((entry) => ['IT_CELL_ADMIN', 'PRINCIPAL', 'DEAN', 'HOD', 'CLASS_MENTOR'].includes(entry.role));

  const managedDepartments = context.departments.filter((dept) => context.capabilities.managedDepartmentIds.includes(dept._id));
  const facultyDepartments = context.departments.filter((dept) =>
    (context.capabilities.facultyDepartmentIds ?? []).includes(dept._id),
  );
  const activeDept = managedDepartments.find((dept) => dept._id === activeDeptId) ?? managedDepartments[0] ?? null;
  const activeFacultyDept = facultyDepartments.find((dept) => dept._id === activeDeptId) ?? facultyDepartments[0] ?? null;
  const topRole = context.capabilities.isLibrarian
    ? 'FACULTY LIBRARIAN'
    : (user.assignments[0]?.role?.replaceAll('_', ' ') ?? 'MEMBER');

  return (
    <div className="app-shell">
      <div className={`mobile-overlay ${mobileOpen ? 'show' : ''}`} onClick={() => setMobileOpen(false)} />
      <aside className={`sidebar ${mobileOpen ? 'open' : ''}`}>
        <LibraryBrand />
        <div className="nav-label">Borrow & Explore</div>
        <nav className="nav-list">
          {(['Catalog', 'Online Resources', 'My Issued Books', 'My Requests', 'Alerts', 'No-Dues Clearance'] as LibrarySection[]).map((item) => (
            <button
              key={item}
              className={`nav-item ${section === item ? 'active' : ''}`}
              onClick={() => changeSection(item)}
            >
              <span className="nav-icon" aria-hidden="true">
                {item === 'Catalog'
                  ? '▤'
                  : item === 'Online Resources'
                    ? '⌁'
                    : item === 'My Issued Books'
                      ? '⇄'
                      : item === 'My Requests'
                        ? '◷'
                        : item === 'Alerts'
                          ? '!'
                          : '✓'}
              </span>
              {item}
              {item === 'Alerts' && unreadAlerts > 0 && (
                <span className="trend" style={{ marginLeft: 'auto' }}>
                  {unreadAlerts}
                </span>
              )}
            </button>
          ))}
        </nav>

        {context.capabilities.isLibrarian && (
          <>
            <div className="nav-label">Librarian Desk</div>
            {managedDepartments.length > 1 && (
              <div style={{ padding: '0 8px 8px' }}>
                <select
                  className="input"
                  style={{ width: '100%', height: 30, fontSize: 11 }}
                  value={activeDept?._id ?? ''}
                  onChange={(e) => setActiveDeptId(e.target.value)}
                >
                  {managedDepartments.map((dept) => (
                    <option key={dept._id} value={dept._id}>
                      {dept.name}
                    </option>
                  ))}
                </select>
              </div>
            )}
            <nav className="nav-list">
              {(
                [
                  'Department Overview',
                  'Manage Books',
                  'Online Resources & Mapping',
                  'Circulation & Fines',
                  'Department Requests',
                  'Policy & Clearance',
                ] as LibrarySection[]
              ).map((item) => (
                <button
                  key={item}
                  className={`nav-item ${section === item ? 'active' : ''}`}
                  onClick={() => changeSection(item)}
                >
                  <span className="nav-icon" aria-hidden="true">
                    {item === 'Department Overview'
                      ? '⌂'
                      : item === 'Manage Books'
                        ? '▦'
                        : item === 'Online Resources & Mapping'
                          ? '⌁'
                          : item === 'Circulation & Fines'
                            ? '₹'
                            : item === 'Department Requests'
                              ? '✎'
                              : '⚙'}
                  </span>
                  {item}
                </button>
              ))}
            </nav>
          </>
        )}

        {context.capabilities.isFacultyPublisher && !context.capabilities.isLibrarian && activeFacultyDept && (
          <>
            <div className="nav-label">Faculty Notes</div>
            <nav className="nav-list">
              <button
                className={`nav-item ${section === 'Faculty Subject Notes' ? 'active' : ''}`}
                onClick={() => changeSection('Faculty Subject Notes')}
              >
                <span className="nav-icon" aria-hidden="true">⌁</span>
                Subject Notes &amp; Material
              </button>
            </nav>
          </>
        )}

        <div className="nav-label">Governance</div>
        <nav className="nav-list">
          <button
            className={`nav-item ${section === 'Department Librarians' ? 'active' : ''}`}
            onClick={() => changeSection('Department Librarians')}
          >
            <span className="nav-icon" aria-hidden="true">♙</span>
            Department Librarians
          </button>
          {canSwitchAdmin && onSwitchToAdmin && (
            <button className="nav-item" onClick={onSwitchToAdmin}>
              <span className="nav-icon" aria-hidden="true">↗</span>
              Admin Portal
            </button>
          )}
        </nav>

        <div className="sidebar-bottom">
          <div className="campus-chip">
            <div className="campus-avatar">₹5</div>
            <div>
              <div className="campus-title">Overdue fine: ₹{context.policy.fineRatePerDay}/day</div>
              <div className="campus-caption">Default {context.policy.defaultLoanDays}d · Cross-dept enabled</div>
            </div>
          </div>
        </div>
      </aside>

      <main className="main">
        <header className="topbar">
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <button className="icon-button mobile-menu" aria-label="Open navigation" onClick={() => setMobileOpen(true)}>
              ☰
            </button>
            <div className="crumb">
              Library <span style={{ color: '#c2cad4', padding: '0 7px' }}>/</span>
              <strong>{section}</strong>
            </div>
          </div>
          <div className="top-actions">
            <label className="searchbox">
              <span>⌕</span>
              <input
                aria-label="Search current library view"
                placeholder="Search title, code, ID…"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </label>
            <span className="top-divider" />
            <div className="user-menu">
              <div className="user-avatar">{initials(user.displayName)}</div>
              <div className="user-copy">
                <div className="user-name">{user.displayName}</div>
                <div className="user-role">{topRole}</div>
              </div>
              <button className="table-action" aria-label="Sign out" title="Sign out" onClick={() => void handleLogout()}>
                ⌄
              </button>
            </div>
          </div>
        </header>

        <div className="content">
          {section === 'Catalog' && (
            <CatalogView
              csrf={csrf}
              context={context}
              query={query}
              refresh={dataRefresh}
              onRequested={afterChange}
            />
          )}
          {section === 'Online Resources' && (
            <OnlineResourcesBrowseView
              csrf={csrf}
              context={context}
              query={query}
              refresh={dataRefresh}
            />
          )}
          {section === 'My Issued Books' && <MyIssuesView csrf={csrf} refresh={dataRefresh} />}
          {section === 'My Requests' && <MyRequestsView csrf={csrf} refresh={dataRefresh} onChanged={afterChange} />}
          {section === 'Alerts' && <MyAlertsView csrf={csrf} refresh={dataRefresh} onUnreadChange={setUnreadAlerts} />}
          {section === 'No-Dues Clearance' && <MyClearanceView csrf={csrf} refresh={dataRefresh} />}
          {section === 'Department Overview' && activeDept && (
            <LibrarianOverviewView
              csrf={csrf}
              departmentId={activeDept._id}
              departmentName={activeDept.name}
              refresh={dataRefresh}
              onNavigate={(nextTab) => changeSection(nextTab)}
            />
          )}
          {section === 'Manage Books' && activeDept && (
            <ManageBooksView
              csrf={csrf}
              departmentId={activeDept._id}
              departmentName={activeDept.name}
              query={query}
              refresh={dataRefresh}
              onChanged={afterChange}
            />
          )}
          {section === 'Online Resources & Mapping' && activeDept && (
            <ManageOnlineResourcesView
              csrf={csrf}
              context={context}
              departmentId={activeDept._id}
              departmentName={activeDept.name}
              query={query}
              refresh={dataRefresh}
              onChanged={afterChange}
            />
          )}
          {section === 'Circulation & Fines' && activeDept && (
            <CirculationDeskView
              csrf={csrf}
              departmentId={activeDept._id}
              departmentName={activeDept.name}
              query={query}
              refresh={dataRefresh}
              onChanged={afterChange}
            />
          )}
          {section === 'Department Requests' && activeDept && (
            <DepartmentRequestsView
              csrf={csrf}
              departmentId={activeDept._id}
              departmentName={activeDept.name}
              refresh={dataRefresh}
              onChanged={afterChange}
            />
          )}
          {section === 'Policy & Clearance' && activeDept && (
            <LibrarianPolicyClearanceView
              csrf={csrf}
              departmentId={activeDept._id}
              departmentName={activeDept.name}
              refresh={dataRefresh}
              onChanged={afterChange}
            />
          )}
          {section === 'Faculty Subject Notes' && activeFacultyDept && (
            <ManageOnlineResourcesView
              csrf={csrf}
              context={context}
              departmentId={activeFacultyDept._id}
              departmentName={activeFacultyDept.name}
              query={query}
              refresh={dataRefresh}
              onChanged={afterChange}
              mode="faculty"
            />
          )}
          {section === 'Department Librarians' && (
            <DepartmentLibrariansView
              csrf={csrf}
              context={context}
              onReloadContext={() => loadContext(csrf)}
              onChanged={afterChange}
            />
          )}
        </div>
      </main>
      {toast && (
        <div className="toast" role="status">
          {toast}
        </div>
      )}
    </div>
  );
}

/**
 * Purpose: Enforce temporary password replacement on first login inside Library Portal.
 * Inputs: csrf CSRF token, onChanged callback, onSignOut callback.
 * Outputs: Password update form JSX.
 * Side Effects: Calls POST /api/auth/change-password.
 */
function LibraryPasswordChange({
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
   * Purpose: Submit password update form after matching confirmation password.
   * Inputs: event FormEvent.
   * Outputs: Promise<void>.
   * Side Effects: Calls /auth/change-password and triggers onChanged.
   */
  async function submit(event: FormEvent) {
    event.preventDefault();
    setError('');
    if (newPassword !== confirmPassword) {
      setError('The new passwords do not match.');
      return;
    }
    setSaving(true);
    try {
      await libraryRequest('/auth/change-password', csrf, {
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
        <LibraryBrand />
        <h1>Set a new password</h1>
        <p>Your temporary password must be replaced before using the Library Portal.</p>
        <form className="login-form" onSubmit={submit}>
          <LibraryField label="Temporary password">
            <input
              className="input"
              type="password"
              autoComplete="current-password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              required
            />
          </LibraryField>
          <LibraryField label="New password">
            <input
              className="input"
              type="password"
              autoComplete="new-password"
              minLength={12}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              required
            />
            <span className="helper">Use at least 12 characters with upper-case, lower-case, and a number.</span>
          </LibraryField>
          <LibraryField label="Confirm new password">
            <input
              className="input"
              type="password"
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              required
            />
          </LibraryField>
          {error && (
            <div className="login-error" role="alert">
              {error}
            </div>
          )}
          <button className="btn btn-primary" disabled={saving}>
            {saving ? 'Updating…' : 'Update password'}
          </button>
          <button type="button" className="btn" onClick={onSignOut}>
            Sign out
          </button>
        </form>
      </div>
    </div>
  );
}

/**
 * Purpose: Render cross-department book catalog with filters and borrow request modal.
 * Inputs: csrf CSRF token, context LibraryContextData, query search string, refresh counter, onRequested toast callback.
 * Outputs: Catalog JSX element.
 * Side Effects: Fetches GET /library/catalog and submits POST /library/requests.
 */
function CatalogView({
  csrf,
  context,
  query,
  refresh,
  onRequested,
}: {
  csrf: string;
  context: LibraryContextData;
  query: string;
  refresh: number;
  onRequested: (message: string) => void;
}) {
  const [items, setItems] = useState<CatalogBook[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [departmentId, setDepartmentId] = useState('');
  const [category, setCategory] = useState('');
  const [availableOnly, setAvailableOnly] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [requestBook, setRequestBook] = useState<CatalogBook | null>(null);
  const [requestedDays, setRequestedDays] = useState('14');
  const [remarks, setRemarks] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ page: String(page), limit: '20' });
      if (query.trim()) params.set('q', query.trim());
      if (departmentId) params.set('departmentId', departmentId);
      if (category) params.set('category', category);
      if (availableOnly) params.set('availableOnly', 'true');
      const result = await libraryRequest<{ items: CatalogBook[]; total: number; pages: number; categories: string[] }>(
        `/library/catalog?${params}`,
        csrf,
      );
      setItems(result.items);
      setTotal(result.total);
      setPages(result.pages);
      setCategories(result.categories);
      setError('');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to load catalog.');
    } finally {
      setLoading(false);
    }
  }, [csrf, page, query, departmentId, category, availableOnly]);

  useEffect(() => {
    setPage(1);
  }, [query, departmentId, category, availableOnly]);

  useEffect(() => {
    void load();
  }, [load, refresh]);

  /**
   * Purpose: Submit a cross-department borrow request for the selected catalog book.
   * Inputs: event FormEvent.
   * Outputs: Promise<void>.
   * Side Effects: Calls POST /library/requests and closes modal.
   */
  async function submitRequest(event: FormEvent) {
    event.preventDefault();
    if (!requestBook) return;
    setSubmitting(true);
    try {
      const created = await libraryRequest<{ requestCode: string; requestType?: 'borrow' | 'waitlist' }>('/library/requests', csrf, {
        method: 'POST',
        body: JSON.stringify({ bookId: requestBook._id, requestedDays: Number(requestedDays), remarks }),
      });
      setRequestBook(null);
      setRemarks('');
      onRequested(
        created.requestType === 'waitlist'
          ? `Joined waitlist (${created.requestCode}) for ${requestBook.title}. You will get an in-app alert when a copy returns.`
          : `Borrow request ${created.requestCode} sent to ${requestBook.departmentName} librarian.`,
      );
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not submit borrow request.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <>
      <LibraryHeading
        eyebrow="CROSS-DEPARTMENT CATALOG"
        title="College Book Catalog"
        subtitle="Browse books across all departments. Request any available copy; that department's Faculty Librarian will issue it."
      />
      {error && <div className="notice-banner warn">{error}</div>}
      <section className="panel table-panel">
        <div className="toolbar">
          <div className="toolbar-left">
            <select
              className="input select-input"
              aria-label="Filter catalog by department"
              value={departmentId}
              onChange={(e) => setDepartmentId(e.target.value)}
            >
              <option value="">All departments</option>
              {context.departments.map((dept) => (
                <option key={dept._id} value={dept._id}>
                  {dept.name} ({dept.code})
                </option>
              ))}
            </select>
            <select
              className="input select-input"
              aria-label="Filter catalog by category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            >
              <option value="">All categories</option>
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 11, color: '#58677c' }}>
              <input type="checkbox" checked={availableOnly} onChange={(e) => setAvailableOnly(e.target.checked)} />
              Available only
            </label>
          </div>
          <div className="toolbar-right">
            <span style={{ fontSize: 10, color: '#8c98a8' }}>{total} books</span>
          </div>
        </div>

        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Title & Author</th>
                <th>Department</th>
                <th>Category</th>
                <th>Code / Shelf</th>
                <th>Availability</th>
                <th>Borrow</th>
              </tr>
            </thead>
            <tbody>
              {items.map((book) => (
                <tr key={book._id}>
                  <td>
                    <div className="primary-text">{book.title}</div>
                    <div className="secondary-text">
                      {book.author}
                      {book.edition ? ` · ${book.edition}` : ''}
                    </div>
                  </td>
                  <td>
                    <div className="primary-text">{book.departmentName}</div>
                    <div className="secondary-text">{book.departmentCode}</div>
                  </td>
                  <td>{book.category}</td>
                  <td>
                    <div>{book.accessionCode}</div>
                    <div className="secondary-text">{book.shelfCode ? `Shelf ${book.shelfCode}` : book.isbn || '—'}</div>
                  </td>
                  <td>
                    <LibraryPill
                      status={book.availableCopies > 0 ? `${book.availableCopies}/${book.totalCopies} available` : 'Out of stock'}
                      tone={book.availableCopies > 0 ? 'active' : 'inactive'}
                    />
                  </td>
                  <td>
                    <button
                      className={`btn ${book.availableCopies > 0 ? 'btn-primary' : ''}`}
                      onClick={() => {
                        setRequestBook(book);
                        setRequestedDays(String(context.policy.defaultLoanDays));
                      }}
                    >
                      {book.availableCopies > 0 ? 'Request' : 'Join Waitlist'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {loading && <div className="empty-state">Loading catalog…</div>}
          {!loading && !items.length && <div className="empty-state">No books match your filters.</div>}
        </div>

        <div className="table-footer">
          <span>Showing {items.length} of {total} books</span>
          <div className="pagination">
            <button className="page-btn" disabled={page <= 1 || loading} onClick={() => setPage((p) => Math.max(1, p - 1))}>
              ‹
            </button>
            <span className="page-btn current">{page}/{pages}</span>
            <button className="page-btn" disabled={page >= pages || loading} onClick={() => setPage((p) => Math.min(pages, p + 1))}>
              ›
            </button>
          </div>
        </div>
      </section>

      {requestBook && (
        <LibraryModal
          title={requestBook.availableCopies > 0 ? `Request "${requestBook.title}"` : `Join Waitlist · "${requestBook.title}"`}
          onClose={() => setRequestBook(null)}
        >
          <form onSubmit={submitRequest}>
            <div className="notice-banner">
              {requestBook.availableCopies > 0 ? (
                <>
                  Owned by <strong>{requestBook.departmentName}</strong> library ({requestBook.availableCopies} copy available). Due date fine policy: <strong>₹{context.policy.fineRatePerDay}/day</strong> after due date.
                </>
              ) : (
                <>
                  All copies in <strong>{requestBook.departmentName}</strong> are currently issued. Submitting puts you in the FIFO waitlist and triggers an in-app alert when a copy returns.
                </>
              )}
            </div>
            <div className="form-grid">
              <LibraryField label="Requested loan days (1-30)">
                <input
                  className="input"
                  type="number"
                  min={1}
                  max={30}
                  value={requestedDays}
                  onChange={(e) => setRequestedDays(e.target.value)}
                  required
                />
              </LibraryField>
              <LibraryField label="Note for librarian (optional)">
                <input className="input" value={remarks} onChange={(e) => setRemarks(e.target.value)} maxLength={240} />
              </LibraryField>
            </div>
            <div className="modal-actions">
              <button type="button" className="btn" onClick={() => setRequestBook(null)}>
                Cancel
              </button>
              <button className="btn btn-primary" disabled={submitting}>
                {submitting ? 'Submitting…' : 'Submit request'}
              </button>
            </div>
          </form>
        </LibraryModal>
      )}
    </>
  );
}

/**
 * Purpose: Display the signed-in borrower's active/past issues, due dates, and live ₹5/day overdue fines.
 * Inputs: csrf CSRF token, refresh counter.
 * Outputs: My Issued Books JSX element.
 * Side Effects: Fetches GET /library/my/issues.
 */
function MyIssuesView({ csrf, refresh }: { csrf: string; refresh: number }) {
  const [data, setData] = useState<MyIssuesData | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    libraryRequest<MyIssuesData>('/library/my/issues', csrf)
      .then((result) => {
        setData(result);
        setError('');
      })
      .catch((cause) => setError(cause instanceof Error ? cause.message : 'Unable to load your issued books.'));
  }, [csrf, refresh]);

  return (
    <>
      <LibraryHeading
        eyebrow="BORROWER LEDGER"
        title="My Issued Books & Fines"
        subtitle="Track due dates across all departments. Overdue books incur ₹5 per day after the due date."
      />
      {error && <div className="notice-banner warn">{error}</div>}
      {!data ? (
        <div className="panel empty-state">Loading your borrowing history…</div>
      ) : (
        <>
          <div className="metric-grid">
            <article className="metric-card">
              <div className="metric-top">
                <span className="metric-label">Active issued books</span>
                <span className="metric-icon" style={{ background: '#e8f8f1' }}>⇄</span>
              </div>
              <div className="metric-number">{data.summary.activeCount} / {data.summary.maxActiveIssues}</div>
              <div className="metric-foot">Maximum active borrow limit</div>
            </article>
            <article className="metric-card">
              <div className="metric-top">
                <span className="metric-label">Overdue books</span>
                <span className="metric-icon" style={{ background: '#fff4e8' }}>◷</span>
              </div>
              <div className="metric-number">{data.summary.overdueCount}</div>
              <div className="metric-foot">Return immediately to stop daily ₹5 fine</div>
            </article>
            <article className="metric-card">
              <div className="metric-top">
                <span className="metric-label">Pending overdue fine</span>
                <span className="metric-icon" style={{ background: '#eff2ff' }}>₹</span>
              </div>
              <div className="metric-number">₹{data.summary.pendingFineTotal}</div>
              <div className="metric-foot">Settle at the issuing department desk</div>
            </article>
            <article className="metric-card">
              <div className="metric-top">
                <span className="metric-label">Total records</span>
                <span className="metric-icon" style={{ background: '#e8f4ff' }}>▤</span>
              </div>
              <div className="metric-number">{data.items.length}</div>
              <div className="metric-foot">Active + returned history</div>
            </article>
          </div>

          <section className="panel table-panel" style={{ marginTop: 16 }}>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Book</th>
                    <th>Issuing Department</th>
                    <th>Issued → Due Date</th>
                    <th>Fine (₹5/day)</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {data.items.map((item) => (
                    <tr key={item._id}>
                      <td>
                        <div className="primary-text">{item.bookTitle}</div>
                        <div className="secondary-text">{item.issueCode} · {item.accessionCode}</div>
                      </td>
                      <td>{item.departmentName}</td>
                      <td>
                        <div>{formatShortDate(item.issuedAt)} → <strong>{formatShortDate(item.dueAt)}</strong></div>
                        <div className="secondary-text">
                          {item.returnedAt ? `Returned ${formatShortDate(item.returnedAt)}` : `Renewals ${item.renewCount}/3`}
                        </div>
                      </td>
                      <td>
                        <div className="primary-text">₹{item.fineAmount}</div>
                        <div className="secondary-text">
                          {item.overdueDays > 0 ? `${item.overdueDays}d overdue · ${item.fineStatus.replaceAll('_', ' ')}` : 'No fine'}
                        </div>
                      </td>
                      <td>
                        <LibraryPill
                          status={item.isOverdue && item.status === 'issued' ? 'overdue' : item.status}
                          tone={item.isOverdue && item.status === 'issued' ? 'pending' : undefined}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {!data.items.length && <div className="empty-state">You have not borrowed any books yet.</div>}
            </div>
          </section>
        </>
      )}
    </>
  );
}

/**
 * Purpose: Display and manage the signed-in borrower's cross-department borrow requests.
 * Inputs: csrf CSRF token, refresh counter, onChanged toast callback.
 * Outputs: My Borrow Requests JSX element.
 * Side Effects: Calls GET /library/my/requests and POST /library/requests/:id/cancel.
 */
function MyRequestsView({
  csrf,
  refresh,
  onChanged,
}: {
  csrf: string;
  refresh: number;
  onChanged: (message: string) => void;
}) {
  const [items, setItems] = useState<MyRequestRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const result = await libraryRequest<{ items: MyRequestRecord[] }>('/library/my/requests', csrf);
      setItems(result.items);
      setError('');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to load requests.');
    } finally {
      setLoading(false);
    }
  }, [csrf]);

  useEffect(() => {
    void load();
  }, [load, refresh]);

  /**
   * Purpose: Cancel a pending borrow request created by the current user.
   * Inputs: item target MyRequestRecord.
   * Outputs: Promise<void>.
   * Side Effects: Calls POST /library/requests/:id/cancel and reloads table.
   */
  async function cancelRequest(item: MyRequestRecord) {
    try {
      await libraryRequest(`/library/requests/${item._id}/cancel`, csrf, { method: 'POST', body: '{}' });
      await load();
      onChanged('Borrow request cancelled.');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to cancel request.');
    }
  }

  return (
    <>
      <LibraryHeading
        eyebrow="CROSS-DEPARTMENT REQUESTS"
        title="My Borrow Requests"
        subtitle="Track pending and processed borrow requests across department libraries."
      />
      {error && <div className="notice-banner warn">{error}</div>}
      <section className="panel table-panel">
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Request</th>
                <th>Book</th>
                <th>Department</th>
                <th>Requested Days</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr key={item._id}>
                  <td>
                    <div className="primary-text">{item.requestCode}</div>
                    <div className="secondary-text">
                      {item.requestType === 'waitlist' ? 'WAITLIST' : 'BORROW'} · {formatShortDate(item.createdAt)}
                      {item.notifiedAt ? ' · Copy Ready!' : ''}
                    </div>
                  </td>
                  <td>
                    <div className="primary-text">{item.bookTitle}</div>
                    <div className="secondary-text">{item.accessionCode}</div>
                  </td>
                  <td>{item.departmentName}</td>
                  <td>{item.requestedDays} days</td>
                  <td>
                    <LibraryPill status={item.status} />
                  </td>
                  <td>
                    {item.status === 'pending' ? (
                      <button className="btn" onClick={() => void cancelRequest(item)}>
                        Cancel
                      </button>
                    ) : (
                      <span className="secondary-text">{item.remarks || formatShortDate(item.handledAt)}</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {loading && <div className="empty-state">Loading your requests…</div>}
          {!loading && !items.length && <div className="empty-state">No borrow requests submitted yet.</div>}
        </div>
      </section>
    </>
  );
}
