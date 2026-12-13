import React, { useEffect, useState } from 'react';
import ReactDOM from 'react-dom/client';
import AdminPortal from '../../../modules/shivank-admin/frontend/src/AdminPortal';
import StudentPortal from '../../../modules/dev-student/frontend/src/StudentPortal';
import './styles.css';

function isStudentPath(pathname: string): boolean {
  return pathname === '/student' || pathname.startsWith('/student/');
}

function PortalRouter() {
  const [pathname, setPathname] = useState(() => window.location.pathname);

  useEffect(() => {
    const onPopState = () => setPathname(window.location.pathname);
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  return isStudentPath(pathname) ? <StudentPortal /> : <AdminPortal />;
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <PortalRouter />
  </React.StrictMode>,
);
