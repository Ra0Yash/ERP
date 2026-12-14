import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  DialogModal,
  EmptyState,
  FilterToolbar,
  FormField,
  InlineNotice,
  PageHeader,
  SectionBlock,
  StatStrip,
  StatusBadge,
  SwissIcon,
} from '../../../../shared/components/src';

type GatepassRow = {
  id: string;
  studentId: string;
  studentName: string;
  studentRollNumber: string;
  studentClassId: string;
  studentDepartmentCode: string;
  passType: string;
  destination: string;
  reason: string;
  outDate: string;
  returnDate: string;
  status: 'pending' | 'approved' | 'rejected';
  remarks: string;
  createdAt: string;
};

type AdminDepartmentOption = {
  _id: string;
  code: string;
  name: string;
};

type AdminNotificationsPayload = {
  announcements: Array<{
    id: string;
    title: string;
    message: string;
    category: string;
    tone: string;
    audienceScope: string;
    classId: string | null;
    publishedAt: string;
  }>;
  parentNotices: Array<{
    id: string;
    title: string;
    message: string;
    category: string;
    tone: string;
    studentId: string | null;
    publishedAt: string;
  }>;
};

type AdminReportsPayload = {
  scope: 'college_wide' | 'department_scoped';
  metrics: {
    activeDepartments: number;
    activeAccounts: number;
    enrolledStudentProfiles: number;
    activeParentAccounts: number | null;
    courseOfferings: number;
    attendanceRatePercent: number | null;
    pendingGatepasses: number;
    approvedGatepasses: number;
    verifiedGuardianLinks: number;
    pendingGuardianLinks: number;
    auditEventsLast30d: number;
  };
  moduleConnections: Array<{
    module: string;
    status: 'connected' | 'unavailable';
    note: string;
  }>;
};

/**
 * Purpose: Execute a typed fetch request against the Admin API with credentials and CSRF header on mutating calls.
 * Inputs: API path relative to /api, CSRF token, and optional Fetch RequestInit.
 * Outputs: Unwrapped JSON envelope data payload typed as T.
 * Side Effects: Performs HTTP request to backend API.
 */
async function adminApi<T>(path: string, csrf: string, init: RequestInit = {}): Promise<T> {
  const method = (init.method ?? 'GET').toUpperCase();
  const headers = new Headers(init.headers);
  if (init.body && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json');
  if (!['GET', 'HEAD', 'OPTIONS'].includes(method) && csrf) headers.set('X-CSRF-Token', csrf);
  const res = await fetch(`/api${path}`, { ...init, method, headers, credentials: 'include' });
  const body = (await res.json().catch(() => ({}))) as { data?: T; error?: string; message?: string };
  if (!res.ok) throw new Error(body.error || body.message || `Request failed (${res.status})`);
  return body.data as T;
}

/**
 * Purpose: Format an ISO timestamp into a readable local date string.
 * Inputs: ISO string.
 * Outputs: Short formatted date string.
 * Side Effects: None.
 */
function shortDate(value: string): string {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
}

/**
 * Purpose: Render scoped student gate-pass monitoring and audited approve/reject controls for Admin and Class Mentors.
 * Inputs: CSRF token, search query string, refresh counter, and onChanged callback.
 * Outputs: GatePassesView JSX element.
 * Side Effects: Fetches /api/admin/gatepasses and submits PATCH /api/admin/gatepasses/:id/decision.
 */
export function GatePassesView({
  csrf,
  query,
  refresh,
  onChanged,
}: {
  csrf: string;
  query: string;
  refresh: number;
  onChanged: (message: string) => void;
}) {
  const [items, setItems] = useState<GatepassRow[]>([]);
  const [statusFilter, setStatusFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [decisionTarget, setDecisionTarget] = useState<{ row: GatepassRow; decision: 'approved' | 'rejected' } | null>(null);
  const [remarks, setRemarks] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await adminApi<{ items: GatepassRow[] }>(`/admin/gatepasses?status=${encodeURIComponent(statusFilter)}`, csrf);
      setItems(res.items);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to load gate-pass requests.');
    } finally {
      setLoading(false);
    }
  }, [csrf, statusFilter]);

  useEffect(() => {
    void load();
  }, [load, refresh]);

  const filtered = items.filter((item) =>
    `${item.studentName} ${item.studentId} ${item.studentRollNumber} ${item.destination} ${item.passType}`
      .toLowerCase()
      .includes(query.toLowerCase()),
  );

  /**
   * Purpose: Submit an audited approve or reject decision for a student gate-pass request.
   * Inputs: React FormEvent.
   * Outputs: Promise<void>.
   * Side Effects: Calls PATCH /api/admin/gatepasses/:id/decision and refreshes table.
   */
  async function submitDecision(event: FormEvent) {
    event.preventDefault();
    if (!decisionTarget) return;
    setBusy(true);
    setError('');
    try {
      await adminApi(`/admin/gatepasses/${encodeURIComponent(decisionTarget.row.id)}/decision`, csrf, {
        method: 'PATCH',
        body: JSON.stringify({ status: decisionTarget.decision, remarks }),
      });
      const verb = decisionTarget.decision === 'approved' ? 'approved' : 'rejected';
      setDecisionTarget(null);
      setRemarks('');
      await load();
      onChanged(`Gate pass ${verb}.`);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not update gate-pass request.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <PageHeader
        eyebrow="CAMPUS OPERATIONS"
        title="Gate passes"
        subtitle="Monitor and decide student gate-pass requests within your authorized scope."
      />

      {error && <InlineNotice tone="warning">{error}</InlineNotice>}

      <SectionBlock title="Gate-pass registry" caption="Audited decisions synced with Student Portal" flushBody>
        <FilterToolbar
          left={
            <select
              className="input select-input"
              aria-label="Filter gate-pass status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="all">All statuses</option>
              <option value="pending">Pending</option>
              <option value="approved">Approved</option>
              <option value="rejected">Rejected</option>
            </select>
          }
          right={<span className="secondary-text tabular-nums">{filtered.length} request(s)</span>}
        />

        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Student</th>
                <th>Type &amp; Destination</th>
                <th>Schedule</th>
                <th>Status</th>
                <th>Remarks</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((row) => (
                <tr key={row.id}>
                  <td>
                    <div className="primary-text">{row.studentName}</div>
                    <div className="secondary-text tabular-nums">
                      {row.studentRollNumber} · {row.studentClassId}
                    </div>
                  </td>
                  <td>
                    <div className="primary-text">{row.passType.replaceAll('_', ' ')} — {row.destination}</div>
                    <div className="secondary-text">{row.reason}</div>
                  </td>
                  <td>{shortDate(row.outDate)} – {shortDate(row.returnDate)}</td>
                  <td>
                    <StatusBadge status={row.status} />
                  </td>
                  <td>{row.remarks || '—'}</td>
                  <td>
                    {row.status === 'pending' ? (
                      <div style={{ display: 'flex', gap: 6 }}>
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          onClick={() => {
                            setDecisionTarget({ row, decision: 'approved' });
                            setRemarks('');
                          }}
                        >
                          Approve
                        </button>
                        <button
                          type="button"
                          className="btn btn-sm"
                          onClick={() => {
                            setDecisionTarget({ row, decision: 'rejected' });
                            setRemarks('');
                          }}
                        >
                          Reject
                        </button>
                      </div>
                    ) : (
                      <span className="secondary-text">Decided</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {loading && <EmptyState message="Loading gate-pass requests…" />}
          {!loading && filtered.length === 0 && (
            <EmptyState message="No gate-pass requests match these filters." />
          )}
        </div>
      </SectionBlock>

      {decisionTarget && (
        <DialogModal
          title={decisionTarget.decision === 'approved' ? 'Approve gate pass' : 'Reject gate pass'}
          onClose={() => setDecisionTarget(null)}
        >
          <form onSubmit={submitDecision} style={{ display: 'grid', gap: 14 }}>
            <InlineNotice tone={decisionTarget.decision === 'rejected' ? 'warning' : 'info'}>
              {decisionTarget.row.studentName} ({decisionTarget.row.studentRollNumber}) — {decisionTarget.row.destination}
            </InlineNotice>
            <FormField label="Remarks (optional)">
              <input
                className="input"
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
                maxLength={300}
                placeholder="Add verification or gate security note"
              />
            </FormField>
            <div className="modal-actions">
              <button type="button" className="btn" onClick={() => setDecisionTarget(null)}>Cancel</button>
              <button type="submit" className="btn btn-primary" disabled={busy}>
                {busy ? 'Saving…' : decisionTarget.decision === 'approved' ? 'Confirm approval' : 'Confirm rejection'}
              </button>
            </div>
          </form>
        </DialogModal>
      )}
    </>
  );
}

/**
 * Purpose: Provide Admin and Class Mentors with an integrated portal notice board and announcement publisher targeting students and/or parents.
 * Inputs: CSRF token, refresh counter, and onChanged callback.
 * Outputs: AdminNotificationsView JSX element.
 * Side Effects: Fetches /api/admin/notifications and /api/admin/departments, and posts new notices.
 */
export function AdminNotificationsView({
  csrf,
  refresh,
  onChanged,
}: {
  csrf: string;
  refresh: number;
  onChanged: (message: string) => void;
}) {
  const [data, setData] = useState<AdminNotificationsPayload | null>(null);
  const [departments, setDepartments] = useState<AdminDepartmentOption[]>([]);
  const [error, setError] = useState('');
  const [modalOpen, setModalOpen] = useState(false);

  const [targetChannel, setTargetChannel] = useState<'both' | 'students' | 'parents'>('both');
  const [audienceScope, setAudienceScope] = useState<'all' | 'department' | 'class'>('all');
  const [departmentId, setDepartmentId] = useState('');
  const [classId, setClassId] = useState('');
  const [category, setCategory] = useState<'academic' | 'exam' | 'campus' | 'general'>('general');
  const [tone, setTone] = useState<'info' | 'warning'>('info');
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setError('');
    try {
      const [noticesRes, deptsRes] = await Promise.all([
        adminApi<AdminNotificationsPayload>('/admin/notifications', csrf),
        adminApi<{ items: AdminDepartmentOption[] }>('/admin/departments?limit=100', csrf).catch(() => ({ items: [] })),
      ]);
      setData(noticesRes);
      setDepartments(deptsRes.items);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Unable to load announcements.');
    }
  }, [csrf]);

  useEffect(() => {
    void load();
  }, [load, refresh]);

  /**
   * Purpose: Publish an in-app announcement to students and/or verified parent portals within the actor's scope.
   * Inputs: React FormEvent.
   * Outputs: Promise<void>.
   * Side Effects: Sends POST /api/admin/notifications and reloads published items.
   */
  async function handlePublish(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      await adminApi('/admin/notifications', csrf, {
        method: 'POST',
        body: JSON.stringify({
          targetChannel,
          audienceScope,
          departmentId: audienceScope === 'department' && departmentId ? departmentId : undefined,
          classId: audienceScope === 'class' && classId ? classId : undefined,
          category,
          tone,
          title,
          message,
        }),
      });
      setModalOpen(false);
      setTitle('');
      setMessage('');
      await load();
      onChanged('Notice published.');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not publish notice.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <PageHeader
        eyebrow="INSTITUTIONAL COMMUNICATIONS"
        title="Notifications"
        subtitle="Publish in-app announcements to Student and Parent portals (external SMS/WhatsApp providers remain unconfigured)."
        actions={
          <button type="button" className="btn btn-primary" onClick={() => setModalOpen(true)}>
            <SwissIcon name="plus" size={14} />
            Publish notice
          </button>
        }
      />

      {error && <InlineNotice tone="warning">{error}</InlineNotice>}

      <div className="swiss-grid-12">
        <div className="col-6">
          <SectionBlock title="Student Portal announcements" caption="Scoped by college, department, or class">
            {!data ? (
              <EmptyState message="Loading announcements…" />
            ) : data.announcements.length === 0 ? (
              <EmptyState message="No announcements published yet." />
            ) : (
              <div className="notifications">
                {data.announcements.map((item) => (
                  <div key={item.id} className={`notice ${item.tone === 'warning' ? 'warning' : ''}`}>
                    <div className="notice-mark" aria-hidden="true">
                      <SwissIcon name={item.tone === 'warning' ? 'alert' : 'info'} size={13} />
                    </div>
                    <div>
                      <div className="notice-title">{item.title}</div>
                      <div className="notice-copy">{item.message}</div>
                      <div className="secondary-text tabular-nums">
                        {item.audienceScope}{item.classId ? ` (${item.classId})` : ''} · {item.category} · {shortDate(item.publishedAt)}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </SectionBlock>
        </div>

        <div className="col-6">
          <SectionBlock title="Parent Portal notices" caption="Delivered to verified guardian portals">
            {!data ? (
              <EmptyState message="Loading parent notices…" />
            ) : data.parentNotices.length === 0 ? (
              <EmptyState message="No parent notices published yet." />
            ) : (
              <div className="notifications">
                {data.parentNotices.map((item) => (
                  <div key={item.id} className={`notice ${item.tone === 'warning' ? 'warning' : ''}`}>
                    <div className="notice-mark" aria-hidden="true">
                      <SwissIcon name={item.tone === 'warning' ? 'alert' : 'info'} size={13} />
                    </div>
                    <div>
                      <div className="notice-title">{item.title}</div>
                      <div className="notice-copy">{item.message}</div>
                      <div className="secondary-text tabular-nums">
                        {item.studentId ? `Student ${item.studentId}` : 'College-wide'} · {item.category} · {shortDate(item.publishedAt)}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </SectionBlock>
        </div>
      </div>

      {modalOpen && (
        <DialogModal title="Publish announcement" onClose={() => setModalOpen(false)}>
          <form onSubmit={handlePublish} style={{ display: 'grid', gap: 14 }}>
            <div className="form-grid">
              <FormField label="Target portals">
                <select className="input" value={targetChannel} onChange={(e) => setTargetChannel(e.target.value as typeof targetChannel)}>
                  <option value="both">Both Students &amp; Parents</option>
                  <option value="students">Students Only</option>
                  <option value="parents">Parents Only</option>
                </select>
              </FormField>
              <FormField label="Audience scope">
                <select className="input" value={audienceScope} onChange={(e) => setAudienceScope(e.target.value as typeof audienceScope)}>
                  <option value="all">College-wide</option>
                  <option value="department">Department</option>
                  <option value="class">Specific Class</option>
                </select>
              </FormField>
              {audienceScope === 'department' && (
                <FormField label="Department">
                  <select className="input" value={departmentId} onChange={(e) => setDepartmentId(e.target.value)} required>
                    <option value="">Select department</option>
                    {departments.map((d) => (
                      <option key={d._id} value={d._id}>{d.name} ({d.code})</option>
                    ))}
                  </select>
                </FormField>
              )}
              {audienceScope === 'class' && (
                <FormField label="Class ID">
                  <input className="input" value={classId} onChange={(e) => setClassId(e.target.value.toUpperCase())} required placeholder="e.g. CSE-6A" />
                </FormField>
              )}
              <FormField label="Category">
                <select className="input" value={category} onChange={(e) => setCategory(e.target.value as typeof category)}>
                  <option value="general">General</option>
                  <option value="academic">Academic</option>
                  <option value="exam">Examination</option>
                  <option value="campus">Campus</option>
                </select>
              </FormField>
              <FormField label="Tone">
                <select className="input" value={tone} onChange={(e) => setTone(e.target.value as typeof tone)}>
                  <option value="info">Info</option>
                  <option value="warning">Warning</option>
                </select>
              </FormField>
            </div>
            <FormField label="Title">
              <input className="input" value={title} onChange={(e) => setTitle(e.target.value)} required minLength={4} maxLength={160} />
            </FormField>
            <FormField label="Message">
              <textarea className="input" rows={4} value={message} onChange={(e) => setMessage(e.target.value)} required minLength={8} maxLength={800} />
            </FormField>
            <div className="modal-actions">
              <button type="button" className="btn" onClick={() => setModalOpen(false)}>Cancel</button>
              <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? 'Publishing…' : 'Publish'}</button>
            </div>
          </form>
        </DialogModal>
      )}
    </>
  );
}

/**
 * Purpose: Render scoped administrative operational reports across connected modules while keeping unconnected modules honestly labeled.
 * Inputs: CSRF token and refresh counter.
 * Outputs: AdminReportsView JSX element.
 * Side Effects: Fetches /api/admin/reports.
 */
export function AdminReportsView({ csrf, refresh }: { csrf: string; refresh: number }) {
  const [data, setData] = useState<AdminReportsPayload | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setError('');
    adminApi<AdminReportsPayload>('/admin/reports', csrf)
      .then((res) => {
        if (active) setData(res);
      })
      .catch((cause) => {
        if (active) setError(cause instanceof Error ? cause.message : 'Unable to load reports.');
      });
    return () => {
      active = false;
    };
  }, [csrf, refresh]);

  return (
    <>
      <PageHeader
        eyebrow="INSTITUTIONAL ANALYTICS"
        title="Reports"
        subtitle="Scoped operational metrics from connected modules."
        actions={
          <button type="button" className="btn" onClick={() => window.print()}>
            <SwissIcon name="download" size={14} />
            Print report
          </button>
        }
      />

      {error && <InlineNotice tone="warning">{error}</InlineNotice>}
      {!data && !error && (
        <SectionBlock title="Operational summary">
          <EmptyState message="Generating administrative report…" />
        </SectionBlock>
      )}

      {data && (
        <>
          <StatStrip
            items={[
              {
                label: 'Enrolled Student Profiles',
                value: data.metrics.enrolledStudentProfiles.toLocaleString(),
                note: `Active accounts in scope: ${data.metrics.activeAccounts}`,
              },
              {
                label: 'Verified Guardian Links',
                value: data.metrics.verifiedGuardianLinks.toLocaleString(),
                note: `${data.metrics.pendingGuardianLinks} pending verification`,
              },
              {
                label: 'Scoped Attendance Rate',
                value: data.metrics.attendanceRatePercent !== null ? `${data.metrics.attendanceRatePercent}%` : '—',
                note: `${data.metrics.courseOfferings} active course offerings`,
              },
              {
                label: 'Gate Passes & Audit (30d)',
                value: `${data.metrics.pendingGatepasses} pending`,
                note: `${data.metrics.approvedGatepasses} approved · ${data.metrics.auditEventsLast30d} audit events`,
              },
            ]}
          />

          <SectionBlock
            title="Module integration status"
            caption={`Scope: ${data.scope.replaceAll('_', ' ')}`}
            flushBody
          >
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Module</th>
                    <th>Status</th>
                    <th>Details</th>
                  </tr>
                </thead>
                <tbody>
                  {data.moduleConnections.map((entry) => (
                    <tr key={entry.module}>
                      <td className="primary-text">{entry.module}</td>
                      <td>
                        <StatusBadge status={entry.status} />
                      </td>
                      <td>{entry.note}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </SectionBlock>
        </>
      )}
    </>
  );
}
