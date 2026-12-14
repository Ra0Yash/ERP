import React, { useCallback, useEffect, useState, type FormEvent } from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './styles.css';

type PortalActor = {
  id: string;
  loginId: string;
  displayName: string;
  studentId?: string;
  mustChangePassword: boolean;
  assignments: Array<{ role: string }>;
};

function isStudentPath(pathname: string): boolean {
  return pathname === '/student' || pathname.startsWith('/student/');
}

function isAdminPath(pathname: string): boolean {
  return pathname === '/admin' || pathname.startsWith('/admin/');
}

function isLibraryPath(pathname: string): boolean {
  return pathname === '/library' || pathname.startsWith('/library/');
}

/**
 * Purpose: Determine whether the current browser pathname targets the Parent Portal.
 * Inputs: Browser pathname string.
 * Outputs: Boolean true for /parent or /parent/*.
 * Side Effects: None.
 */
function isParentPath(pathname: string): boolean {
  return pathname === '/parent' || pathname.startsWith('/parent/');
}

function isStudentOnly(actor: PortalActor): boolean {
  const roles = actor.assignments.map((entry) => entry.role);
  const hasAdminOrMentor = roles.some((role) => ['IT_CELL_ADMIN', 'PRINCIPAL', 'DEAN', 'HOD', 'CLASS_MENTOR'].includes(role));
  return roles.includes('STUDENT') && Boolean(actor.studentId) && !hasAdminOrMentor;
}

/**
 * Purpose: Determine whether an authenticated actor should route automatically to the Parent Portal.
 * Inputs: Hydrated PortalActor from /api/auth/me.
 * Outputs: Boolean true when user holds PARENT role without administrative, mentor, or student roles.
 * Side Effects: None.
 */
function isParentOnly(actor: PortalActor): boolean {
  const roles = actor.assignments.map((entry) => entry.role);
  const hasAdminOrMentor = roles.some((role) => ['IT_CELL_ADMIN', 'PRINCIPAL', 'DEAN', 'HOD', 'CLASS_MENTOR'].includes(role));
  return roles.includes('PARENT') && !hasAdminOrMentor && !roles.includes('STUDENT');
}

/**
 * Purpose: Determine whether an authenticated non-admin faculty or staff user should route automatically to the Library Portal.
 * Inputs: Hydrated PortalActor from /api/auth/me.
 * Outputs: Boolean true when user holds FACULTY or STAFF without admin, mentor, student, or parent roles.
 * Side Effects: None.
 */
function isLibraryOnly(actor: PortalActor): boolean {
  const roles = actor.assignments.map((entry) => entry.role);
  const hasAdminOrMentor = roles.some((role) => ['IT_CELL_ADMIN', 'PRINCIPAL', 'DEAN', 'HOD', 'CLASS_MENTOR'].includes(role));
  return !hasAdminOrMentor && !roles.includes('STUDENT') && !roles.includes('PARENT') && roles.some((role) => ['FACULTY', 'STAFF'].includes(role));
}

async function fetchJson<T>(path: string, csrf: string, init: RequestInit = {}): Promise<T> {
  const method = (init.method ?? 'GET').toUpperCase();
  const headers = new Headers(init.headers);
  if (init.body && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json');
  if (!['GET', 'HEAD', 'OPTIONS'].includes(method) && csrf) headers.set('X-CSRF-Token', csrf);
  const res = await fetch(`/api${path}`, { ...init, method, headers, credentials: 'include' });
  const body = (await res.json().catch(() => ({}))) as { data?: T; error?: string; message?: string };
  if (!res.ok) throw new Error(body.error || body.message || `Request failed (${res.status})`);
  return body.data as T;
}

function RootGateway({ onRoute }: { onRoute: (path: string) => void }) {
  const [checking, setChecking] = useState(true);
  const [delegateToAdmin, setDelegateToAdmin] = useState(false);
  const [csrf, setCsrf] = useState('');
  const [loginId, setLoginId] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const checkSession = useCallback(async () => {
    setChecking(true);
    try {
      const token = await fetchJson<{ token: string }>('/auth/csrf', '');
      setCsrf(token.token);
      const actor = await fetchJson<PortalActor>('/auth/me', token.token);
      if (isStudentOnly(actor) && !actor.mustChangePassword) {
        onRoute('/student/dashboard');
        return;
      }
      if (isParentOnly(actor) && !actor.mustChangePassword) {
        onRoute('/parent/overview');
        return;
      }
      if (isLibraryOnly(actor) && !actor.mustChangePassword) {
        onRoute('/library');
        return;
      }
      setDelegateToAdmin(true);
    } catch {
      setDelegateToAdmin(false);
    } finally {
      setChecking(false);
    }
  }, [onRoute]);

  useEffect(() => {
    void checkSession();
  }, [checkSession]);

  async function handleLogin(event: FormEvent) {
    event.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await fetchJson('/auth/login', csrf, {
        method: 'POST',
        body: JSON.stringify({ loginId, password }),
      });
      setPassword('');
      await checkSession();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Sign in failed.');
    } finally {
      setSubmitting(false);
    }
  }

  if (delegateToAdmin) return <App />;

  if (checking) {
    return (
      <div className="login-wrap">
        <div className="login-card">
          <div className="brand">
            <div className="brand-mark">C</div>
            <div>
              <div className="brand-name">CampusOS</div>
              <div className="brand-sub">College ERP</div>
            </div>
          </div>
          <p>Checking your secure session…</p>
        </div>
      </div>
    );
  }

  return (
    <div className="login-wrap">
      <div className="login-card">
        <div className="brand">
          <div className="brand-mark">C</div>
          <div>
            <div className="brand-name">CampusOS</div>
            <div className="brand-sub">College ERP</div>
          </div>
        </div>
        <h1>Welcome back</h1>
        <p>Sign in with your college account. You will be routed to your assigned portal automatically.</p>
        <form className="login-form" onSubmit={handleLogin}>
          <div className="field">
            <label htmlFor="root-loginId">Login ID</label>
            <input
              className="input"
              id="root-loginId"
              autoComplete="username"
              value={loginId}
              onChange={(e) => setLoginId(e.target.value)}
              required
            />
          </div>
          <div className="field">
            <label htmlFor="root-password">Password</label>
            <input
              className="input"
              id="root-password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>
          {error && <div className="login-error" role="alert">{error}</div>}
          <button className="btn btn-primary" type="submit" disabled={submitting}>
            {submitting ? 'Signing in…' : 'Sign in securely'}
          </button>
        </form>
        <div className="helper">
          Direct portals: <a href="/student" style={{ color: '#178f73', fontWeight: 600 }}>/student</a>,{' '}
          <a href="/library" style={{ color: '#178f73', fontWeight: 600 }}>/library</a>,{' '}
          <a href="/parent" style={{ color: '#178f73', fontWeight: 600 }}>/parent</a>,{' '}
          <a href="/admin" style={{ color: '#178f73', fontWeight: 600 }}>/admin</a>.
        </div>
      </div>
    </div>
  );
}

function PortalRouter() {
  const [pathname, setPathname] = useState(() => window.location.pathname);

  useEffect(() => {
    const onPopState = () => setPathname(window.location.pathname);
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigate = useCallback((nextPath: string) => {
    if (window.location.pathname !== nextPath) {
      window.history.replaceState({}, '', nextPath);
    }
    setPathname(nextPath);
  }, []);

  if (isAdminPath(pathname) || isStudentPath(pathname) || isLibraryPath(pathname) || isParentPath(pathname) || window.location.hash) return <App />;
  return <RootGateway onRoute={navigate} />;
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <PortalRouter />
  </React.StrictMode>,
);
