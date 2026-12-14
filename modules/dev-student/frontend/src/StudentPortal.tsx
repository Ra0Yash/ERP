import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  ApiHttpError,
  formatShortDate,
  studentRequest,
  type CurrentActor,
  type DashboardResponse,
} from './api';
import { AttendanceTimetableView, CoursesAssignmentsView, ProfileView } from './components/AcademicViews';
import { ServicesView } from './components/CampusServicesView';
import { AttendanceSubjectBarGraph, FeeDonutChart } from './components/Charts';
import { FeesView, LibraryView, PlacementView, ResultsView } from './components/ContractViews';
import './student.css';

type StudentRoute =
  | 'dashboard'
  | 'profile'
  | 'attendance'
  | 'courses'
  | 'results'
  | 'fees'
  | 'library'
  | 'placement'
  | 'services';

const NAV_ITEMS: Array<{
  route: StudentRoute;
  label: string;
  icon: string;
  group: 'overview' | 'academics' | 'records' | 'campus';
}> = [
  { route: 'dashboard', label: 'Dashboard', icon: '⌂', group: 'overview' },
  { route: 'profile', label: 'Profile & Academics', icon: '♙', group: 'overview' },
  { route: 'attendance', label: 'Attendance & Timetable', icon: '◷', group: 'academics' },
  { route: 'courses', label: 'Courses & Assignments', icon: '▤', group: 'academics' },
  { route: 'results', label: 'Exam Results & Forms', icon: '✎', group: 'records' },
  { route: 'fees', label: 'Fee Status & Receipts', icon: '₹', group: 'records' },
  { route: 'library', label: 'Library Management', icon: '▣', group: 'campus' },
  { route: 'placement', label: 'Placements', icon: '★', group: 'campus' },
  { route: 'services', label: 'Gatepass & Complaints', icon: '⇥', group: 'campus' },
];

function routeFromPathname(pathname: string): StudentRoute {
  const clean = pathname.replace(/\/+$/, '');
  const suffix = clean.replace(/^\/student\/?/, '');
  if (suffix === '' || suffix === 'dashboard') return 'dashboard';
  if (suffix === 'profile') return 'profile';
  if (suffix === 'attendance' || suffix === 'timetable') return 'attendance';
  if (suffix === 'courses' || suffix === 'assignments') return 'courses';
  if (suffix === 'results') return 'results';
  if (suffix === 'fees') return 'fees';
  if (suffix === 'library') return 'library';
  if (suffix === 'placement') return 'placement';
  if (suffix === 'services' || suffix === 'gatepass' || suffix === 'complaints') return 'services';
  return 'dashboard';
}

function initials(name: string) {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
}

function Brand() {
  return (
    <div className="brand">
      <div className="brand-mark">C</div>
      <div>
        <div className="brand-name">CampusOS</div>
        <div className="brand-sub">Student Portal</div>
      </div>
    </div>
  );
}

export default function StudentPortal() {
  const [csrf, setCsrf] = useState('');
  const [actor, setActor] = useState<CurrentActor | null>(null);
  const [loadingSession, setLoadingSession] = useState(true);
  const [route, setRoute] = useState<StudentRoute>(() => routeFromPathname(window.location.pathname));

  const [loginId, setLoginId] = useState('');
  const [password, setPassword] = useState('');
  const [loginError, setLoginError] = useState('');
  const [authNotice, setAuthNotice] = useState('');
  const [toast, setToast] = useState('');
  const [mobileOpen, setMobileOpen] = useState(false);
  const [query, setQuery] = useState('');

  const flash = useCallback((message: string) => {
    setToast(message);
    window.setTimeout(() => setToast(''), 3200);
  }, []);

  const refreshSession = useCallback(async () => {
    const token = await studentRequest<{ token: string }>('/auth/csrf', '');
    setCsrf(token.token);
    try {
      const me = await studentRequest<CurrentActor>('/auth/me', token.token);
      setActor(me);
      setAuthNotice('');
    } catch {
      setActor(null);
    } finally {
      setLoadingSession(false);
    }
  }, []);

  useEffect(() => {
    document.title = 'CampusOS | Student Portal';
    void refreshSession().catch(() => setLoadingSession(false));
  }, [refreshSession]);

  useEffect(() => {
    const onPopState = () => setRoute(routeFromPathname(window.location.pathname));
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigate = useCallback((nextRoute: StudentRoute) => {
    const targetPath = `/student/${nextRoute}`;
    if (window.location.pathname !== targetPath) {
      window.history.pushState({}, '', targetPath);
    }
    setRoute(nextRoute);
    setQuery('');
    setMobileOpen(false);
  }, []);

  const handleAuthError = useCallback((cause: unknown) => {
    if (cause instanceof ApiHttpError) {
      if (cause.status === 401) {
        setActor(null);
        setAuthNotice('Your session expired. Sign in again to continue.');
      } else if (cause.status === 403) {
        setAuthNotice(cause.message);
      }
    }
  }, []);

  async function handleLogin(event: FormEvent) {
    event.preventDefault();
    setLoginError('');
    try {
      await studentRequest('/auth/login', csrf, {
        method: 'POST',
        body: JSON.stringify({ loginId, password }),
      });
      setPassword('');
      await refreshSession();
      if (window.location.pathname === '/student' || window.location.pathname === '/student/') {
        window.history.replaceState({}, '', '/student/dashboard');
        setRoute('dashboard');
      }
    } catch (cause) {
      setLoginError(cause instanceof Error ? cause.message : 'Sign in failed.');
    }
  }

  async function handleLogout() {
    try {
      await studentRequest('/auth/logout', csrf, { method: 'POST' });
    } finally {
      setActor(null);
      setAuthNotice('');
    }
  }

  if (loadingSession) {
    return (
      <div className="login-wrap">
        <div className="login-card">
          <Brand />
          <p>Checking your secure student session…</p>
        </div>
      </div>
    );
  }

  if (!actor) {
    return (
      <div className="login-wrap">
        <div className="login-card">
          <Brand />
          <h1>Student Sign In</h1>
          <p>Sign in with your college student login ID to view attendance, courses, library, placements, and results.</p>
          {authNotice && <div className="login-error" role="alert" style={{ marginBottom: 14 }}>{authNotice}</div>}
          <form className="login-form" onSubmit={handleLogin}>
            <div className="field">
              <label htmlFor="st-loginId">Login ID</label>
              <input
                className="input"
                id="st-loginId"
                autoComplete="username"
                value={loginId}
                onChange={(e) => setLoginId(e.target.value)}
                required
              />
            </div>
            <div className="field">
              <label htmlFor="st-password">Password</label>
              <input
                className="input"
                id="st-password"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>
            {loginError && <div className="login-error" role="alert">{loginError}</div>}
            <button className="btn btn-primary" type="submit">Sign in securely</button>
          </form>
          <a className="portal-switch-link" href="/admin">Staff / Administration Portal →</a>
        </div>
      </div>
    );
  }

  if (actor.mustChangePassword) {
    return <StudentPasswordChange csrf={csrf} onChanged={() => void refreshSession()} onSignOut={() => void handleLogout()} />;
  }

  const isStudent = actor.assignments.some((a) => a.role === 'STUDENT') && Boolean(actor.studentId);
  if (!isStudent) {
    return (
      <div className="login-wrap">
        <div className="login-card">
          <Brand />
          <h1>403 — Student access unavailable</h1>
          <p>
            Your account ({actor.loginId}) does not have an active <code>STUDENT</code> assignment with a linked Student ID.
          </p>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <a className="btn btn-primary" href="/admin" style={{ display: 'inline-grid', placeItems: 'center' }}>Go to Admin Portal</a>
            <button className="btn" type="button" onClick={() => void handleLogout()}>Sign out</button>
          </div>
        </div>
      </div>
    );
  }

  const currentLabel = NAV_ITEMS.find((item) => item.route === route)?.label ?? 'Dashboard';

  return (
    <div className="app-shell">
      <div className={`mobile-overlay ${mobileOpen ? 'show' : ''}`} onClick={() => setMobileOpen(false)} />
      <aside className={`sidebar ${mobileOpen ? 'open' : ''}`}>
        <Brand />
        <div className="nav-label">Overview</div>
        <nav className="nav-list">
          {NAV_ITEMS.filter((i) => i.group === 'overview').map((item) => (
            <button key={item.route} className={`nav-item ${route === item.route ? 'active' : ''}`} onClick={() => navigate(item.route)}>
              <span className="nav-icon" aria-hidden="true">{item.icon}</span>
              {item.label}
            </button>
          ))}
        </nav>

        <div className="nav-label">Academics</div>
        <nav className="nav-list">
          {NAV_ITEMS.filter((i) => i.group === 'academics').map((item) => (
            <button key={item.route} className={`nav-item ${route === item.route ? 'active' : ''}`} onClick={() => navigate(item.route)}>
              <span className="nav-icon" aria-hidden="true">{item.icon}</span>
              {item.label}
            </button>
          ))}
        </nav>

        <div className="nav-label">Exams &amp; Fees</div>
        <nav className="nav-list">
          {NAV_ITEMS.filter((i) => i.group === 'records').map((item) => (
            <button key={item.route} className={`nav-item ${route === item.route ? 'active' : ''}`} onClick={() => navigate(item.route)}>
              <span className="nav-icon" aria-hidden="true">{item.icon}</span>
              {item.label}
            </button>
          ))}
        </nav>

        <div className="nav-label">Campus &amp; Career</div>
        <nav className="nav-list">
          {NAV_ITEMS.filter((i) => i.group === 'campus').map((item) => (
            <button key={item.route} className={`nav-item ${route === item.route ? 'active' : ''}`} onClick={() => navigate(item.route)}>
              <span className="nav-icon" aria-hidden="true">{item.icon}</span>
              {item.label}
            </button>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <div className="campus-chip">
            <div className="campus-avatar">✦</div>
            <div>
              <div className="campus-title">{actor.studentId}</div>
              <div className="campus-caption">Student Portal workspace</div>
            </div>
          </div>
        </div>
      </aside>

      <main className="main">
        <header className="topbar">
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <button className="icon-button mobile-menu" aria-label="Open navigation" onClick={() => setMobileOpen(true)}>☰</button>
            <div className="crumb">
              Student Portal <span style={{ color: '#c2cad4', padding: '0 7px' }}>/</span>
              <strong>{currentLabel}</strong>
            </div>
          </div>
          <div className="top-actions">
            <label className="searchbox">
              <span>⌕</span>
              <input aria-label="Search current page" placeholder="Search this page…" value={query} onChange={(e) => setQuery(e.target.value)} />
              {query && (
                <button
                  type="button"
                  aria-label="Clear search"
                  onClick={() => setQuery('')}
                  style={{ border: 0, background: 'transparent', color: '#7a8799', padding: 0, fontSize: 13 }}
                >
                  ×
                </button>
              )}
            </label>
            <span className="top-divider" />
            <div className="user-menu">
              <div className="user-avatar">{initials(actor.displayName)}</div>
              <div className="user-copy">
                <div className="user-name">{actor.displayName}</div>
                <div className="user-role">STUDENT · {actor.studentId}</div>
              </div>
              <button className="btn" type="button" onClick={() => void handleLogout()}>Sign out</button>
            </div>
          </div>
        </header>

        <div className="content">
          {authNotice && <div className="notice-banner warn">{authNotice}</div>}
          {route === 'dashboard' && <DashboardView csrf={csrf} query={query} onNavigate={navigate} onAuthError={handleAuthError} />}
          {route === 'profile' && <ProfileView csrf={csrf} query={query} onSuccess={flash} onAuthError={handleAuthError} />}
          {route === 'attendance' && <AttendanceTimetableView csrf={csrf} query={query} onAuthError={handleAuthError} />}
          {route === 'courses' && <CoursesAssignmentsView csrf={csrf} query={query} onSuccess={flash} onAuthError={handleAuthError} />}
          {route === 'results' && <ResultsView csrf={csrf} query={query} onSuccess={flash} onAuthError={handleAuthError} />}
          {route === 'fees' && <FeesView csrf={csrf} query={query} studentName={actor.displayName} studentId={actor.studentId ?? ''} onSuccess={flash} onAuthError={handleAuthError} />}
          {route === 'library' && <LibraryView csrf={csrf} query={query} studentName={actor.displayName} studentId={actor.studentId ?? ''} onSuccess={flash} onAuthError={handleAuthError} />}
          {route === 'placement' && <PlacementView csrf={csrf} query={query} onSuccess={flash} onAuthError={handleAuthError} />}
          {route === 'services' && <ServicesView csrf={csrf} query={query} onSuccess={flash} onAuthError={handleAuthError} />}
        </div>
      </main>

      {toast && <div className="toast" role="status">{toast}</div>}
    </div>
  );
}

function DashboardView({
  csrf,
  query,
  onNavigate,
  onAuthError,
}: {
  csrf: string;
  query: string;
  onNavigate: (route: StudentRoute) => void;
  onAuthError: (err: unknown) => void;
}) {
  const [data, setData] = useState<DashboardResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [noticeTab, setNoticeTab] = useState<'all' | 'exam'>('all');

  useEffect(() => {
    let active = true;
    setLoading(true);
    studentRequest<DashboardResponse>('/student/dashboard', csrf)
      .then((payload) => {
        if (active) setData(payload);
      })
      .catch((cause) => {
        if (!active) return;
        onAuthError(cause);
        setError(cause instanceof Error ? cause.message : 'Could not load dashboard.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [csrf, onAuthError]);

  if (loading) return <div className="panel">Loading student dashboard…</div>;
  if (error || !data) return <div className="notice-banner warn">{error || 'Dashboard unavailable.'}</div>;

  const q = query.trim().toLowerCase();
  const filteredAttendance = data.subjectAttendance.filter(
    (s) => !q || s.courseCode.toLowerCase().includes(q) || s.courseTitle.toLowerCase().includes(q),
  );
  const filteredSchedule = data.todaySchedule.filter(
    (s) => !q || s.courseCode.toLowerCase().includes(q) || s.courseTitle.toLowerCase().includes(q) || s.room.toLowerCase().includes(q),
  );
  const filteredNotices = data.announcements.filter((item) => {
    const tabMatch = noticeTab === 'exam' ? item.category === 'exam' : item.category !== 'exam';
    const queryMatch = !q || item.title.toLowerCase().includes(q) || item.message.toLowerCase().includes(q);
    return tabMatch && queryMatch;
  });

  return (
    <div className="view-grid">
      <div className="page-heading">
        <div>
          <div className="eyebrow">{data.profile.departmentName} · {data.profile.classId}</div>
          <h1 className="page-title">Welcome, {data.profile.fullName}</h1>
          <p className="page-subtitle">
            Roll No {data.profile.rollNumber} · Semester {data.profile.semester} ({data.profile.academicYear}) · Mentor: {data.profile.mentorName}
          </p>
        </div>
        <div className="heading-actions" style={{ flexWrap: 'wrap' }}>
          <button className="btn" type="button" onClick={() => onNavigate('services')}>Request Gatepass</button>
          <button className="btn" type="button" onClick={() => onNavigate('services')}>File Complaint</button>
          <button className="btn btn-primary" type="button" onClick={() => onNavigate('courses')}>Courses &amp; Assignments</button>
        </div>
      </div>

      <div className="metric-grid">
        <article className="metric-card">
          <div className="metric-top"><span className="metric-label">Enrolled Courses</span><span className="metric-icon" style={{ background: '#e9f7f3' }}>▤</span></div>
          <div className="metric-number">{data.metrics.enrolledCourses}</div>
          <div className="metric-foot">Active in Semester {data.profile.semester}</div>
        </article>
        <article className="metric-card">
          <div className="metric-top"><span className="metric-label">Overall Attendance</span><span className="metric-icon" style={{ background: '#eef3ff' }}>◷</span></div>
          <div className="metric-number">{data.metrics.overallAttendancePercent !== null ? `${data.metrics.overallAttendancePercent}%` : '—'}</div>
          <div className="metric-foot">{data.metrics.attendedClasses} / {data.metrics.totalClasses} classes attended</div>
        </article>
        <article className="metric-card">
          <div className="metric-top"><span className="metric-label">Pending Assignments</span><span className="metric-icon" style={{ background: '#fff4e8' }}>✎</span></div>
          <div className="metric-number">{data.metrics.pendingAssignments}</div>
          <div className="metric-foot">Open submissions this term</div>
        </article>
        <article className="metric-card">
          <div className="metric-top"><span className="metric-label">Gatepasses &amp; Complaints</span><span className="metric-icon" style={{ background: '#f5effd' }}>⇥</span></div>
          <div className="metric-number">{data.metrics.gatepassesCount} / {data.metrics.complaintsCount}</div>
          <div className="metric-foot">Active requests &amp; tickets</div>
        </article>
      </div>

      <div className="dashboard-grid">
        <section className="panel">
          <div className="panel-heading">
            <div>
              <div className="panel-title">Attendance % by Subject (Bar Graph)</div>
              <div className="panel-caption">Each subject shown with exact attendance percentage</div>
            </div>
            <button className="btn btn-light" type="button" onClick={() => onNavigate('attendance')}>Detailed View</button>
          </div>
          <AttendanceSubjectBarGraph subjects={filteredAttendance} />
        </section>

        <section className="panel">
          <div className="panel-heading">
            <div>
              <div className="panel-title">Total vs Submitted / Due Fee</div>
              <div className="panel-caption">Read-only fee breakdown from Finance</div>
            </div>
            <button className="btn" type="button" onClick={() => onNavigate('fees')}>View Invoices</button>
          </div>
          {data.feeSummary.available ? (
            <FeeDonutChart
              totalBilled={data.feeSummary.totalBilled}
              totalPaid={data.feeSummary.totalPaid}
              totalDue={data.feeSummary.totalDue}
            />
          ) : (
            <div className="empty-state">Fee ledger not published yet.</div>
          )}
        </section>
      </div>

      <div className="student-two-col">
        <section className="panel">
          <div className="panel-heading">
            <div>
              <div className="panel-title">Notices &amp; Exam Notifications</div>
              <div className="panel-caption">Switch between general campus notices and exam notifications</div>
            </div>
            <div className="tab-strip">
              <button type="button" className={`tab-btn ${noticeTab === 'all' ? 'active' : ''}`} onClick={() => setNoticeTab('all')}>Notices</button>
              <button type="button" className={`tab-btn ${noticeTab === 'exam' ? 'active' : ''}`} onClick={() => setNoticeTab('exam')}>Exam Notifications</button>
            </div>
          </div>
          {filteredNotices.length === 0 ? (
            <div className="empty-state">No {noticeTab === 'exam' ? 'exam notifications' : 'general notices'} right now.</div>
          ) : (
            <div className="notifications">
              {filteredNotices.map((notice) => (
                <div key={notice.id} className="notice">
                  <div className="notice-mark">{notice.tone === 'warning' ? '!' : 'i'}</div>
                  <div>
                    <div className="notice-title">{notice.title}</div>
                    <div className="notice-copy">{notice.message}</div>
                    <div className="activity-time">{notice.category.toUpperCase()} · {formatShortDate(notice.publishedAt)}</div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="panel">
          <div className="panel-heading">
            <div>
              <div className="panel-title">Classes for {data.activeDay} &amp; Quick Services</div>
              <div className="panel-caption">Scheduled timetable slots and campus support</div>
            </div>
            <button className="btn btn-light" type="button" onClick={() => onNavigate('attendance')}>Weekly Table</button>
          </div>
          {filteredSchedule.length === 0 ? (
            <div className="empty-state">No classes match for {data.activeDay}.</div>
          ) : (
            <div className="slot-list">
              {filteredSchedule.map((slot) => (
                <div key={slot.id} className="slot-item">
                  <div className="slot-time">{slot.startTime} – {slot.endTime} · {slot.slotType.toUpperCase()}</div>
                  <div className="slot-course">{slot.courseCode} — {slot.courseTitle}</div>
                  <div className="slot-meta">{slot.facultyName} · Room {slot.room}</div>
                </div>
              ))}
            </div>
          )}

          <div style={{ display: 'flex', gap: 8, marginTop: 14, flexWrap: 'wrap' }}>
            <button className="btn btn-light" type="button" onClick={() => onNavigate('services')}>Gatepass Portal</button>
            <button className="btn btn-light" type="button" onClick={() => onNavigate('services')}>Student Complaint</button>
            <button className="btn" type="button" onClick={() => onNavigate('library')}>Library Books</button>
            <button className="btn" type="button" onClick={() => onNavigate('placement')}>Placements</button>
          </div>
        </section>
      </div>

      <StudentLibraryDashboardCard csrf={csrf} onOpenLibrary={() => onNavigate('library')} />
    </div>
  );
}

/**
 * Purpose: Read-only Student Portal dashboard card showing active library issues, ₹5/day pending fine, and No-Dues clearance status.
 * Inputs: csrf CSRF token, onOpenLibrary callback to switch to StudentPortal Library tab.
 * Outputs: Read-only summary card JSX.
 * Side Effects: Fetches GET /api/library/clearance once on mount.
 */
function StudentLibraryDashboardCard({ csrf, onOpenLibrary }: { csrf: string; onOpenLibrary: () => void }) {
  const [clearance, setClearance] = useState<{
    cleared: boolean;
    activeIssuesCount: number;
    pendingFinesTotal: number;
  } | null>(null);
  const [unavailable, setUnavailable] = useState(false);

  useEffect(() => {
    let active = true;
    studentRequest<{ cleared: boolean; activeIssuesCount: number; pendingFinesTotal: number }>('/library/clearance', csrf)
      .then((res) => {
        if (active) {
          setClearance(res);
          setUnavailable(false);
        }
      })
      .catch(() => {
        if (active) setUnavailable(true);
      });
    return () => {
      active = false;
    };
  }, [csrf]);

  return (
    <section className="panel">
      <div className="panel-heading">
        <div>
          <div className="panel-title">Library Summary &amp; No-Dues Status (Read-Only)</div>
          <div className="panel-caption">Live circulation, ₹5/day overdue fines, and targeted online resources via saurabh-library</div>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button className="btn btn-light" type="button" onClick={onOpenLibrary}>
            Issued Books
          </button>
          <a className="btn btn-primary" href="/library" style={{ display: 'inline-flex', alignItems: 'center' }}>
            Full Library &amp; Notes ↗
          </a>
        </div>
      </div>
      {unavailable || !clearance ? (
        <div className="empty-state" style={{ padding: '16px 8px' }}>
          {unavailable ? 'Library summary unavailable right now.' : 'Loading library clearance summary…'}
        </div>
      ) : (
        <div className="kv-grid">
          <div className="kv-item">
            <div className="kv-label">Active Issued Books</div>
            <div className="kv-value" style={{ fontSize: 18 }}>{clearance.activeIssuesCount}</div>
          </div>
          <div className="kv-item">
            <div className="kv-label">Pending Overdue Fine</div>
            <div className="kv-value" style={{ fontSize: 18, color: clearance.pendingFinesTotal > 0 ? '#c97b2c' : '#178f73' }}>
              ₹{clearance.pendingFinesTotal}
            </div>
          </div>
          <div className="kv-item">
            <div className="kv-label">Library No-Dues Status</div>
            <div className="kv-value">
              <span className={`status-pill ${clearance.cleared ? '' : 'pending'}`}>
                {clearance.cleared ? 'CLEARED' : 'PENDING DUES'}
              </span>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

function StudentPasswordChange({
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

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError('');
    if (newPassword !== confirmPassword) {
      setError('The new passwords do not match.');
      return;
    }
    setSaving(true);
    try {
      await studentRequest('/auth/change-password', csrf, {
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
        <Brand />
        <h1>Set a new password</h1>
        <p>Your temporary password must be replaced before using the Student Portal.</p>
        <form className="login-form" onSubmit={submit}>
          <div className="field">
            <label>Temporary password</label>
            <input className="input" type="password" autoComplete="current-password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} required />
          </div>
          <div className="field">
            <label>New password</label>
            <input className="input" type="password" autoComplete="new-password" minLength={12} value={newPassword} onChange={(e) => setNewPassword(e.target.value)} required />
            <span className="helper">Use at least 12 characters, including upper- and lower-case letters and a number.</span>
          </div>
          <div className="field">
            <label>Confirm new password</label>
            <input className="input" type="password" autoComplete="new-password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} required />
          </div>
          {error && <div className="login-error" role="alert">{error}</div>}
          <button className="btn btn-primary" disabled={saving}>{saving ? 'Updating…' : 'Update password'}</button>
          <button type="button" className="btn" onClick={onSignOut}>Sign out</button>
        </form>
      </div>
    </div>
  );
}
