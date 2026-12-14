import type { ReactElement } from 'react';

export type SwissIconName =
  | 'home'
  | 'users'
  | 'student'
  | 'faculty'
  | 'department'
  | 'finance'
  | 'academics'
  | 'calendar'
  | 'clock'
  | 'exam'
  | 'gatepass'
  | 'bell'
  | 'report'
  | 'settings'
  | 'audit'
  | 'search'
  | 'plus'
  | 'download'
  | 'menu'
  | 'close'
  | 'logout'
  | 'refresh'
  | 'arrowRight'
  | 'alert'
  | 'info'
  | 'check'
  | 'power';

/**
 * Purpose: Render a crisp 1.5px-stroke monochrome SVG icon aligned with the Swiss Academic Design System.
 * Inputs: name of the SwissIconName, optional pixel size (default 16), and optional CSS className.
 * Outputs: Accessible SVG element (aria-hidden).
 * Side Effects: None.
 */
export function SwissIcon({
  name,
  size = 16,
  className,
}: {
  name: SwissIconName;
  size?: number;
  className?: string;
}): ReactElement {
  const common = {
    width: size,
    height: size,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.5,
    strokeLinecap: 'square' as const,
    strokeLinejoin: 'miter' as const,
    'aria-hidden': true as const,
    className,
  };

  switch (name) {
    case 'home':
      return <svg {...common}><path d="M3 10.5 12 3l9 7.5" /><path d="M5 9.5V21h14V9.5" /><path d="M9.5 21v-6h5v6" /></svg>;
    case 'users':
      return <svg {...common}><circle cx="9" cy="8" r="3.2" /><path d="M3.5 19.5c.6-3.2 3-5 5.5-5s4.9 1.8 5.5 5" /><circle cx="17" cy="9" r="2.5" /><path d="M17.5 14.5c1.8.4 3.2 1.8 3.6 4.2" /></svg>;
    case 'student':
      return <svg {...common}><path d="M2 9.5 12 4.5l10 5-10 5-10-5Z" /><path d="M6 12v5.5c0 1.4 2.7 2.5 6 2.5s6-1.1 6-2.5V12" /></svg>;
    case 'faculty':
      return <svg {...common}><rect x="4" y="4" width="16" height="16" /><path d="M8 9h8M8 13h5M8 17h4" /></svg>;
    case 'department':
      return <svg {...common}><path d="M4 20h16M6 20V7l6-3 6 3v13" /><path d="M9.5 11h1M13.5 11h1M9.5 15h1M13.5 15h1" /></svg>;
    case 'finance':
      return <svg {...common}><path d="M6 5h12M6 9.5h12M6 5c4.5 0 6.5 2 6.5 4.5S10.5 14 6 14l9 6" /></svg>;
    case 'academics':
      return <svg {...common}><path d="M4 5.5h7a2 2 0 0 1 2 2V19a2 2 0 0 0-2-2H4V5.5Z" /><path d="M20 5.5h-7a2 2 0 0 0-2 2V19a2 2 0 0 1 2-2h7V5.5Z" /></svg>;
    case 'calendar':
      return <svg {...common}><rect x="3.5" y="5" width="17" height="15.5" /><path d="M3.5 10h17M8 3v4M16 3v4" /></svg>;
    case 'clock':
      return <svg {...common}><circle cx="12" cy="12" r="8.5" /><path d="M12 7.5V12l3 2" /></svg>;
    case 'exam':
      return <svg {...common}><path d="M5 4h10l4 4v12H5V4Z" /><path d="M15 4v4h4M8.5 12h7M8.5 16h5" /></svg>;
    case 'gatepass':
      return <svg {...common}><path d="M10 4H4v16h6M14 8l5 4-5 4M9 12h10" /></svg>;
    case 'bell':
      return <svg {...common}><path d="M6 16.5V11a6 6 0 1 1 12 0v5.5l1.5 2H4.5L6 16.5Z" /><path d="M10 18.5a2 2 0 0 0 4 0" /></svg>;
    case 'report':
      return <svg {...common}><path d="M4 20h16M7 16V11M12 16V6M17 16v-8" /></svg>;
    case 'settings':
      return <svg {...common}><circle cx="12" cy="12" r="3" /><path d="M12 3.5v2.2M12 18.3v2.2M3.5 12h2.2M18.3 12h2.2M6 6l1.5 1.5M16.5 16.5 18 18M18 6l-1.5 1.5M7.5 16.5 6 18" /></svg>;
    case 'audit':
      return <svg {...common}><path d="M12 3.5 5 6.5v5.5c0 4.5 3 7.5 7 8.5 4-1 7-4 7-8.5V6.5l-7-3Z" /><path d="M9.5 12.2 11.3 14l3.5-3.8" /></svg>;
    case 'search':
      return <svg {...common}><circle cx="10.5" cy="10.5" r="6.5" /><path d="m15.5 15.5 5 5" /></svg>;
    case 'plus':
      return <svg {...common}><path d="M12 5v14M5 12h14" /></svg>;
    case 'download':
      return <svg {...common}><path d="M12 4v11M7.5 10.5 12 15l4.5-4.5M5 19h14" /></svg>;
    case 'menu':
      return <svg {...common}><path d="M4 7h16M4 12h16M4 17h16" /></svg>;
    case 'close':
      return <svg {...common}><path d="m6 6 12 12M18 6 6 18" /></svg>;
    case 'logout':
      return <svg {...common}><path d="M10 4H4v16h6M15 8l4 4-4 4M9 12h10" /></svg>;
    case 'refresh':
      return <svg {...common}><path d="M20 5v5h-5" /><path d="M19.5 10A8 8 0 1 0 18 16.5" /></svg>;
    case 'arrowRight':
      return <svg {...common}><path d="M5 12h14M13.5 6.5 19 12l-5.5 5.5" /></svg>;
    case 'alert':
      return <svg {...common}><path d="M12 4 3.5 19h17L12 4Z" /><path d="M12 10v4.5M12 17.2v.3" /></svg>;
    case 'info':
      return <svg {...common}><circle cx="12" cy="12" r="8.5" /><path d="M12 11v5M12 8.2v.3" /></svg>;
    case 'check':
      return <svg {...common}><path d="m5 12.5 4.5 4.5L19 7" /></svg>;
    case 'power':
      return <svg {...common}><path d="M12 3.5v8M7.2 6.5a7.5 7.5 0 1 0 9.6 0" /></svg>;
  }
}
