import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  ApiHttpError,
  formatShortDate,
  studentRequest,
  type CurrentActor,
  type DashboardResponse,
} from './api';
import { AttendanceTimetableView, CoursesAssignmentsView, ProfileView } from './components/AcademicViews';
import { FeesView, ResultsView } from './components/ContractViews';
import './student.css';

type StudentRoute = 'dashboard' | 'profile' | 'attendance' | 'courses' | 'results' | 'fees';

const NAV_ITEMS: Array<{ route: StudentRoute; label: string; icon: string; group: 'overview' | 'academics' | 'records' }> = [
  { route: 'dashboard', label: 'Dashboard', icon: '⌂', group: 'overview' },
  { route: 'profile', label: 'Profile & Academics', icon: '♙', group: 'overview' },
  { route: 'attendance', label: 'Attendance & Timetable', icon: '◷', group: 'academics' },
  { route: 'courses', label: 'Courses & Assignments', icon: '▤', group: 'academics' },
  { route: 'results', label: 'Exam Results', icon: '✎', group: 'records' },
  { route: 'fees', label: 'Fee Status (Read-Only)', icon: '₹', group: 'records' },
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
          <p>Sign in with your college student login ID to view attendance, courses, and results.</p>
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
          <a className="portal-switch-link" href="/">Staff / Administration Portal →</a>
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
            <a className="btn btn-primary" href="/" style={{ display: 'inline-grid', placeItems: 'center' }}>Go to Admin Portal</a>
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

        <div className="sidebar-bottom">
          <div className="campus-chip">
            <div className="campus-avatar">✦</div>
            <div>
              <div className="campus-title">{actor.studentId}</div>
              <div className="campus-caption">Read-safe student workspace</div>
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
              <input aria-label="Filter current page" placeholder="Filter courses or slots" value={query} onChange={(e) => setQuery(e.target.value)} />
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
          {route === 'dashboard' && <DashboardView csrf={csrf} onNavigate={navigate} onAuthError={handleAuthError} />}
          {route === 'profile' && <ProfileView csrf={csrf} onSuccess={flash} onAuthError={handleAuthError} />}
          {route === 'attendance' && <AttendanceTimetableView csrf={csrf} query={query} onAuthError={handleAuthError} />}
          {route === 'courses' && <CoursesAssignmentsView csrf={csrf} query={query} onSuccess={flash} onAuthError={handleAuthError} />}
          {route === 'results' && <ResultsView csrf={csrf} onAuthError={handleAuthError} />}
          {route === 'fees' && <FeesView csrf={csrf} onAuthError={handleAuthError} />}
        </div>
      </main>

      {toast && <div className="toast" role="status">{toast}</div>}
    </div>
  );
}

function DashboardView({
  csrf,
  onNavigate,
  onAuthError,
}: {
  csrf: string;
  onNavigate: (route: StudentRoute) => void;
  onAuthError: (err: unknown) => void;
}) {
  const [data, setData] = useState<DashboardResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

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
        <div className="heading-actions">
          <button className="btn" type="button" onClick={() => onNavigate('profile')}>Edit Contact</button>
          <button className="btn btn-primary" type="button" onClick={() => onNavigate('courses')}>View Courses</button>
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
          <div className="metric-top"><span className="metric-label">Upcoming Exams</span><span className="metric-icon" style={{ background: '#f5effd' }}>★</span></div>
          <div className="metric-number">{data.metrics.upcomingExamsCount}</div>
          <div className="metric-foot">Synced from nishta-exam contract</div>
        </article>
      </div>

      <div className="dashboard-grid">
        <section className="panel">
          <div className="panel-heading">
            <div>
              <div className="panel-title">Classes for {data.activeDay}</div>
              <div className="panel-caption">Today&apos;s scheduled timetable slots for {data.profile.classId}</div>
            </div>
            <button className="btn btn-light" type="button" onClick={() => onNavigate('attendance')}>Full Timetable</button>
          </div>
          {data.todaySchedule.length === 0 ? (
            <div className="empty-state">No classes scheduled for {data.activeDay}.</div>
          ) : (
            <div className="slot-list">
              {data.todaySchedule.map((slot) => (
                <div key={slot.id} className="slot-item">
                  <div className="slot-time">{slot.startTime} – {slot.endTime} · {slot.slotType.toUpperCase()}</div>
                  <div className="slot-course">{slot.courseCode} — {slot.courseTitle}</div>
                  <div className="slot-meta">{slot.facultyName} · Room {slot.room}</div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="panel">
          <div className="panel-heading">
            <div>
              <div className="panel-title">Recent Announcements</div>
              <div className="panel-caption">Campus, department, and class notices</div>
            </div>
          </div>
          {data.announcements.length === 0 ? (
            <div className="empty-state">No recent announcements.</div>
          ) : (
            <div className="notifications">
              {data.announcements.map((notice) => (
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
      </div>

      <div className="student-two-col">
        <section className="panel">
          <div className="panel-heading">
            <div>
              <div className="panel-title">Pending Assignments</div>
              <div className="panel-caption">Next deadlines</div>
            </div>
            <button className="btn" type="button" onClick={() => onNavigate('courses')}>Open Assignments</button>
          </div>
          {data.upcomingAssignments.length === 0 ? (
            <div className="empty-state">All published assignments are submitted!</div>
          ) : (
            <div className="activity-list">
              {data.upcomingAssignments.map((item) => (
                <div key={item.id} className="activity-row">
                  <div className="activity-icon">▤</div>
                  <div>
                    <div className="activity-title"><strong>{item.courseCode}</strong> — {item.title}</div>
                    <div className="activity-time">Due {formatShortDate(item.dueDate)}</div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="panel">
          <div className="panel-heading">
            <div>
              <div className="panel-title">Upcoming Exams</div>
              <div className="panel-caption">Read-only examination schedule</div>
            </div>
            <button className="btn" type="button" onClick={() => onNavigate('results')}>Exam Results</button>
          </div>
          {data.upcomingExams.length === 0 ? (
            <div className="empty-state">No upcoming exams published yet.</div>
          ) : (
            <div className="activity-list">
              {data.upcomingExams.map((exam) => (
                <div key={exam.examCode} className="activity-row">
                  <div className="activity-icon">✎</div>
                  <div>
                    <div className="activity-title"><strong>{exam.courseCode}</strong> — {exam.courseTitle} ({exam.examType})</div>
                    <div className="activity-time">{formatShortDate(exam.examDate)} · {exam.timeSlot} · {exam.venue}</div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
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
