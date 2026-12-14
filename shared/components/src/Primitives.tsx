import type { ReactNode } from 'react';
import { SwissIcon } from './Icons';

export type StatItem = {
  label: string;
  value: string | number;
  note: string;
  trend?: string;
};

/**
 * Purpose: Render the CampusOS monogram and institutional header block for sidebars and auth cards.
 * Inputs: portalLabel subtitle (e.g., "Administration"), optional short mark letter (default "C").
 * Outputs: Brand header JSX element.
 * Side Effects: None.
 */
export function SwissBrand({ portalLabel, mark = 'C' }: { portalLabel: string; mark?: string }) {
  return (
    <div className="brand">
      <div className="brand-mark" aria-hidden="true">{mark}</div>
      <div>
        <div className="brand-name">CampusOS</div>
        <div className="brand-sub">{portalLabel}</div>
      </div>
    </div>
  );
}

/**
 * Purpose: Render a standardized Swiss editorial page heading with eyebrow, display title, subtitle, and action controls.
 * Inputs: eyebrow text, title string, optional subtitle string, and optional actions ReactNode.
 * Outputs: PageHeader JSX element.
 * Side Effects: None.
 */
export function PageHeader({
  eyebrow,
  title,
  subtitle,
  actions,
}: {
  eyebrow: string;
  title: string;
  subtitle?: string;
  actions?: ReactNode;
}) {
  return (
    <header className="page-heading">
      <div>
        <div className="eyebrow">{eyebrow}</div>
        <h1 className="page-title">{title}</h1>
        {subtitle && <p className="page-subtitle">{subtitle}</p>}
      </div>
      {actions && <div className="heading-actions">{actions}</div>}
    </header>
  );
}

/**
 * Purpose: Render a horizontal hairline-divided metric strip in place of repetitive floating SaaS KPI cards.
 * Inputs: items array of StatItem objects.
 * Outputs: StatStrip JSX section.
 * Side Effects: None.
 */
export function StatStrip({ items }: { items: StatItem[] }) {
  return (
    <section className="stat-strip" aria-label="Key institutional metrics">
      {items.map((item) => (
        <article key={item.label} className="stat-cell">
          <div className="stat-label">{item.label}</div>
          <div className="stat-value tabular-nums">{item.value}</div>
          <div className="stat-note">
            {item.trend && <span className="stat-trend">{item.trend}</span>}
            <span>{item.note}</span>
          </div>
        </article>
      ))}
    </section>
  );
}

/**
 * Purpose: Render a disciplined Swiss content section with a ruled header and crisp 1px grid framing.
 * Inputs: title, optional caption, optional header action ReactNode, optional flushBody boolean, and children.
 * Outputs: SectionBlock JSX element.
 * Side Effects: None.
 */
export function SectionBlock({
  title,
  caption,
  action,
  flushBody = false,
  className = '',
  children,
}: {
  title: string;
  caption?: string;
  action?: ReactNode;
  flushBody?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section className={`section-block ${className}`.trim()}>
      <div className="section-head">
        <div>
          <h2 className="section-title">{title}</h2>
          {caption && <div className="section-caption">{caption}</div>}
        </div>
        {action && <div className="section-action">{action}</div>}
      </div>
      <div className={flushBody ? 'section-body-flush' : 'section-body'}>{children}</div>
    </section>
  );
}

/**
 * Purpose: Render a standardized filter/action toolbar above tables and directories.
 * Inputs: optional left ReactNode and optional right ReactNode.
 * Outputs: FilterToolbar JSX element.
 * Side Effects: None.
 */
export function FilterToolbar({ left, right }: { left?: ReactNode; right?: ReactNode }) {
  return (
    <div className="toolbar">
      <div className="toolbar-left">{left}</div>
      <div className="toolbar-right">{right}</div>
    </div>
  );
}

/**
 * Purpose: Render a standardized tabular pagination footer.
 * Inputs: summary label, current page, total pages, loading flag, and onPageChange callback.
 * Outputs: Pagination JSX footer.
 * Side Effects: Invokes onPageChange on button clicks.
 */
export function PaginationBar({
  summary,
  page,
  pages,
  loading = false,
  onPageChange,
}: {
  summary: string;
  page: number;
  pages: number;
  loading?: boolean;
  onPageChange: (nextPage: number) => void;
}) {
  return (
    <div className="table-footer">
      <span className="tabular-nums">{summary}</span>
      <div className="pagination">
        <button
          type="button"
          className="page-btn"
          disabled={page <= 1 || loading}
          onClick={() => onPageChange(Math.max(1, page - 1))}
        >
          Previous
        </button>
        <span className="page-btn current tabular-nums">{page} / {pages}</span>
        <button
          type="button"
          className="page-btn"
          disabled={page >= pages || loading}
          onClick={() => onPageChange(Math.min(pages, page + 1))}
        >
          Next
        </button>
      </div>
    </div>
  );
}

/**
 * Purpose: Render a consistent rectangular Swiss status badge with semantic tone mapping.
 * Inputs: status label string and optional explicit tone override.
 * Outputs: StatusBadge span element.
 * Side Effects: None.
 */
export function StatusBadge({
  status,
  tone,
}: {
  status: string;
  tone?: 'success' | 'warning' | 'danger' | 'neutral';
}) {
  const normalized = status.toLowerCase();
  const resolved =
    tone ??
    (['active', 'approved', 'connected', 'verified', 'fulfilled', 'paid_offline'].includes(normalized)
      ? 'success'
      : ['pending', 'unavailable', 'requested', 'waitlisted'].includes(normalized)
        ? 'warning'
        : ['rejected', 'revoked', 'overdue', 'lost', 'failed'].includes(normalized)
          ? 'danger'
          : 'neutral');
  return <span className={`status-pill tone-${resolved}`}>{status.replaceAll('_', ' ')}</span>;
}

/**
 * Purpose: Render an editorial inline notice banner with a 3px left rule.
 * Inputs: tone ('info' | 'warning' | 'error') and children content.
 * Outputs: InlineNotice div element.
 * Side Effects: None.
 */
export function InlineNotice({
  tone = 'info',
  children,
}: {
  tone?: 'info' | 'warning' | 'error';
  children: ReactNode;
}) {
  return (
    <div className={`notice-banner ${tone === 'warning' ? 'warn' : tone === 'error' ? 'error' : ''}`.trim()} role={tone === 'error' ? 'alert' : undefined}>
      {children}
    </div>
  );
}

/**
 * Purpose: Render a crisp Swiss modal dialog with backdrop dismissal and accessible labeling.
 * Inputs: title string, children body, and onClose callback.
 * Outputs: DialogModal JSX overlay.
 * Side Effects: Calls onClose when backdrop or close button is clicked.
 */
export function DialogModal({
  title,
  children,
  onClose,
}: {
  title: string;
  children: ReactNode;
  onClose: () => void;
}) {
  return (
    <div
      className="modal-backdrop"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section className="modal" role="dialog" aria-modal="true" aria-label={title}>
        <div className="modal-head">
          <h3 className="modal-title">{title}</h3>
          <button type="button" className="close-btn" onClick={onClose} aria-label="Close">
            <SwissIcon name="close" size={14} />
          </button>
        </div>
        {children}
      </section>
    </div>
  );
}

/**
 * Purpose: Render a standardized form field wrapper with uppercase/clean label.
 * Inputs: label string, optional fullWidth flag, and input children.
 * Outputs: FormField JSX div.
 * Side Effects: None.
 */
export function FormField({
  label,
  fullWidth = false,
  children,
}: {
  label: string;
  fullWidth?: boolean;
  children: ReactNode;
}) {
  return (
    <div className="field" style={fullWidth ? { gridColumn: '1 / -1' } : undefined}>
      <label>{label}</label>
      {children}
    </div>
  );
}

/**
 * Purpose: Render a clean typographic empty or loading state without decorative illustrations.
 * Inputs: message string and optional detail subtext.
 * Outputs: EmptyState div element.
 * Side Effects: None.
 */
export function EmptyState({ message, detail }: { message: string; detail?: string }) {
  return (
    <div className="empty-state">
      <div className="empty-title">{message}</div>
      {detail && <div className="empty-detail">{detail}</div>}
    </div>
  );
}

/**
 * Purpose: Render a centered Warm Paper Swiss authentication/status card container.
 * Inputs: portalLabel string, optional mark character, and children card body.
 * Outputs: SwissAuthCard JSX wrapper.
 * Side Effects: None.
 */
export function SwissAuthCard({
  portalLabel,
  mark = 'C',
  children,
}: {
  portalLabel: string;
  mark?: string;
  children: ReactNode;
}) {
  return (
    <div className="login-wrap">
      <div className="login-card">
        <SwissBrand portalLabel={portalLabel} mark={mark} />
        {children}
      </div>
    </div>
  );
}
