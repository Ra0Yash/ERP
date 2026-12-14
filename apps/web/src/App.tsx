import { useEffect, useState } from 'react';
import AdminPortal from '../../../modules/shivank-admin/frontend/src/AdminPortal';
import StudentPortal from '../../../modules/dev-student/frontend/src/StudentPortal';
import LibraryPortal from '../../../modules/saurabh-library/frontend/src/LibraryPortal';
import ParentPortal from '../../../modules/shivank-parent/frontend/src/ParentPortal';

type PortalMode = 'admin' | 'student' | 'library' | 'parent';
const ADMIN_ROLES = new Set(['IT_CELL_ADMIN', 'PRINCIPAL', 'DEAN', 'HOD', 'CLASS_MENTOR']);

/**
 * Purpose: Resolve explicit portal selection from browser pathname or URL hash.
 * Inputs: None.
 * Outputs: PortalMode when explicitly targeted (/admin, /student, /library, /parent, or hash), otherwise null.
 * Side Effects: Reads window.location.pathname and window.location.hash.
 */
function readExplicitPortal(): PortalMode | null {
  const pathname = window.location.pathname.toLowerCase();
  const hash = window.location.hash.toLowerCase();
  if (pathname === '/student' || pathname.startsWith('/student/') || hash.includes('student')) return 'student';
  if (pathname === '/library' || pathname.startsWith('/library/') || hash.includes('library')) return 'library';
  if (pathname === '/parent' || pathname.startsWith('/parent/') || hash.includes('parent')) return 'parent';
  if (pathname === '/admin' || pathname.startsWith('/admin/') || hash.includes('admin')) return 'admin';
  return null;
}

/**
 * Purpose: Root ERP portal shell routing users across Administration, Student, and Library portals using the shared session.
 * Inputs: None.
 * Outputs: Active portal React element.
 * Side Effects: Checks /api/auth/me once when URL does not specify a portal and updates URL on portal switches.
 */
export default function App() {
  const [portal, setPortal] = useState<PortalMode>(() => readExplicitPortal() ?? 'admin');
  const [checkedSession, setCheckedSession] = useState<boolean>(() => readExplicitPortal() !== null);

  useEffect(() => {
    const syncFromLocation = () => {
      const explicit = readExplicitPortal();
      setPortal(explicit ?? 'admin');
    };
    window.addEventListener('popstate', syncFromLocation);
    window.addEventListener('hashchange', syncFromLocation);
    return () => {
      window.removeEventListener('popstate', syncFromLocation);
      window.removeEventListener('hashchange', syncFromLocation);
    };
  }, []);

  useEffect(() => {
    if (checkedSession) return;
    fetch('/api/auth/me', { credentials: 'include' })
      .then((res) => (res.ok ? res.json() : null))
      .then((payload: { data?: { assignments?: Array<{ role: string }> } } | null) => {
        const assignments = payload?.data?.assignments ?? [];
        if (assignments.length > 0 && !assignments.some((entry) => ADMIN_ROLES.has(entry.role))) {
          if (assignments.some((entry) => entry.role === 'STUDENT')) setPortal('student');
          else if (assignments.some((entry) => entry.role === 'PARENT')) setPortal('parent');
          else setPortal('library');
        }
      })
      .catch(() => undefined)
      .finally(() => setCheckedSession(true));
  }, [checkedSession]);

  /**
   * Purpose: Switch the active portal view and synchronize browser URL.
   * Inputs: next target PortalMode.
   * Outputs: None.
   * Side Effects: Updates React state and browser history/hash.
   */
  function switchPortal(next: PortalMode) {
    if (next === 'student') {
      window.history.pushState(null, '', '/student');
    } else if (next === 'library') {
      window.history.pushState(null, '', '/library');
    } else if (next === 'parent') {
      window.history.pushState(null, '', '/parent');
    } else {
      window.history.pushState(null, '', '/admin');
    }
    setPortal(next);
  }

  if (portal === 'student') {
    return (
      <>
        <button
          type="button"
          className="btn btn-light"
          style={{ position: 'fixed', top: 14, right: 18, zIndex: 25, height: 30 }}
          onClick={() => switchPortal('library')}
        >
          Library Portal ↗
        </button>
        <StudentPortal />
      </>
    );
  }

  if (portal === 'library') {
    return <LibraryPortal onSwitchToAdmin={() => switchPortal('admin')} />;
  }

  if (portal === 'parent') {
    return <ParentPortal onSwitchToAdmin={() => switchPortal('admin')} />;
  }

  return (
    <>
      <div style={{ position: 'fixed', top: 20, left: '50%', transform: 'translateX(-50%)', zIndex: 15, display: 'flex', gap: 8 }}>
        <button type="button" className="btn btn-light" style={{ height: 32 }} onClick={() => switchPortal('student')}>
          Student Portal ↗
        </button>
        <button type="button" className="btn btn-light" style={{ height: 32 }} onClick={() => switchPortal('library')}>
          Library Portal ↗
        </button>
        <button type="button" className="btn btn-light" style={{ height: 32 }} onClick={() => switchPortal('parent')}>
          Parent Portal ↗
        </button>
      </div>
      <AdminPortal />
    </>
  );
}
