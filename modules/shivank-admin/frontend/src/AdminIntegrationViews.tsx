import { useCallback, useEffect, useState, type FormEvent } from 'react';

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
      <div className="page-heading">
        <div>
          <div className="eyebrow">COLLEGE ADMINISTRATION</div>
          <h1 className="page-title">Gate passes</h1>
          <p className="page-subtitle">Monitor and decide student gate-pass requests within your authorized scope.</p>
        </div>
      </div>

      {error && <div className="notice-banner warn">{error}</div>}

      <section className="panel table-panel">
        <div className="toolbar">
          <div className="toolbar-left">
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
          </div>
          <div className="toolbar-right">
            <span style={{ fontSize: 10, color: '#8c98a8' }}>{filtered.length} request(s)</span>
          </div>
        </div>

        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Student</th>
                <th>Type & Destination</th>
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
                    <div className="secondary-text">
                      {row.studentRollNumber} · {row.studentClassId}
                    </div>
                  </td>
                  <td>
                    <div className="primary-text">{row.passType.replaceAll('_', ' ')} → {row.destination}</div>
                    <div className="secondary-text">{row.reason}</div>
                  </td>
                  <td>{shortDate(row.outDate)} – {shortDate(row.returnDate)}</td>
                  <td>
                    <span className={`status-pill ${row.status === 'pending' ? 'pending' : row.status === 'rejected' ? 'inactive' : ''}`}>
                      {row.status}
                    </span>
                  </td>
                  <td>{row.remarks || '—'}</td>
                  <td>
                    {row.status === 'pending' ? (
                      <div style={{ display: 'flex', gap: 6 }}>
                        <button
                          type="button"
                          className="btn btn-primary"
                          onClick={() => {
                            setDecisionTarget({ row, decision: 'approved' });
                            setRemarks('');
                          }}
                        >
                          Approve
                        </button>
                        <button
                          type="button"
                          className="btn"
                          onClick={() => {
                            setDecisionTarget({ row, decision: 'rejected' });
                            setRemarks('');
                          }}
                        >
                          Reject
                        </button>
                      </div>
                    ) : (
                      'Decided'
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {loading && <div className="empty-state">Loading gate-pass requests…</div>}
          {!loading && filtered.length === 0 && <div className="empty-state">No gate-pass requests found for these filters.</div>}
        </div>
      </section>

      {decisionTarget && (
        <div className="modal-backdrop" onClick={() => setDecisionTarget(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-head">
              <div className="modal-title">
                {decisionTarget.decision === 'approved' ? 'Approve Gate Pass' : 'Reject Gate Pass'}
              </div>
              <button type="button" className="close-btn" onClick={() => setDecisionTarget(null)}>✕</button>
            </div>
            <form onSubmit={submitDecision} style={{ display: 'grid', gap: 12 }}>
              <div className="notice-banner">
                {decisionTarget.row.studentName} ({decisionTarget.row.studentRollNumber}) — {decisionTarget.row.destination}
              </div>
              <div className="field">
                <label>Remarks (optional)</label>
                <input
                  className="input"
                  value={remarks}
                  onChange={(e) => setRemarks(e.target.value)}
                  maxLength={300}
                  placeholder="Add verification or gate security note"
                />
              </div>
              <div className="modal-actions">
                <button type="button" className="btn" onClick={() => setDecisionTarget(null)}>Cancel</button>
                <button type="submit" className="btn btn-primary" disabled={busy}>
                  {busy ? 'Saving…' : decisionTarget.decision === 'approved' ? 'Confirm Approval' : 'Confirm Rejection'}
                </button>
              </div>
            </form>
          </div>
        </div>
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
      <div className="page-heading">
        <div>
          <div className="eyebrow">COLLEGE ADMINISTRATION</div>
          <h1 className="page-title">Notifications</h1>
          <p className="page-subtitle">Publish in-app announcements to Student and Parent portals (external SMS/WhatsApp providers remain unconfigured).</p>
        </div>
        <div className="heading-actions">
          <button type="button" className="btn btn-primary" onClick={() => setModalOpen(true)}>
            ＋ &nbsp;Publish Notice
          </button>
        </div>
      </div>

      {error && <div className="notice-banner warn">{error}</div>}

      <div className="lower-grid">
        <section className="panel">
          <div className="panel-heading">
            <div>
              <div className="panel-title">Student Portal Announcements</div>
              <div className="panel-caption">Scoped by college, department, or class</div>
            </div>
          </div>
          {!data ? (
            <div className="empty-state">Loading announcements…</div>
          ) : data.announcements.length === 0 ? (
            <div className="empty-state">No announcements published yet.</div>
          ) : (
            <div className="notifications">
              {data.announcements.map((item) => (
                <div key={item.id} className="notice">
                  <div className="notice-mark">{item.tone === 'warning' ? '!' : 'i'}</div>
                  <div>
                    <div className="notice-title">{item.title}</div>
                    <div className="notice-copy">{item.message}</div>
                    <div className="secondary-text">
                      {item.audienceScope}{item.classId ? ` (${item.classId})` : ''} · {item.category} · {shortDate(item.publishedAt)}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="panel">
          <div className="panel-heading">
            <div>
              <div className="panel-title">Parent Portal Notices</div>
              <div className="panel-caption">Delivered to verified guardian portals</div>
            </div>
          </div>
          {!data ? (
            <div className="empty-state">Loading parent notices…</div>
          ) : data.parentNotices.length === 0 ? (
            <div className="empty-state">No parent notices published yet.</div>
          ) : (
            <div className="notifications">
              {data.parentNotices.map((item) => (
                <div key={item.id} className="notice">
                  <div className="notice-mark">{item.tone === 'warning' ? '!' : 'i'}</div>
                  <div>
                    <div className="notice-title">{item.title}</div>
                    <div className="notice-copy">{item.message}</div>
                    <div className="secondary-text">
                      {item.studentId ? `Student ${item.studentId}` : 'College-wide'} · {item.category} · {shortDate(item.publishedAt)}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {modalOpen && (
        <div className="modal-backdrop" onClick={() => setModalOpen(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-head">
              <div className="modal-title">Publish Announcement</div>
              <button type="button" className="close-btn" onClick={() => setModalOpen(false)}>✕</button>
            </div>
            <form onSubmit={handlePublish} style={{ display: 'grid', gap: 12 }}>
              <div className="form-grid">
                <div className="field">
                  <label>Target Portals</label>
                  <select className="input" value={targetChannel} onChange={(e) => setTargetChannel(e.target.value as typeof targetChannel)}>
                    <option value="both">Both Students & Parents</option>
                    <option value="students">Students Only</option>
                    <option value="parents">Parents Only</option>
                  </select>
                </div>
                <div className="field">
                  <label>Audience Scope</label>
                  <select className="input" value={audienceScope} onChange={(e) => setAudienceScope(e.target.value as typeof audienceScope)}>
                    <option value="all">College-wide</option>
                    <option value="department">Department</option>
                    <option value="class">Specific Class</option>
                  </select>
                </div>
                {audienceScope === 'department' && (
                  <div className="field">
                    <label>Department</label>
                    <select className="input" value={departmentId} onChange={(e) => setDepartmentId(e.target.value)} required>
                      <option value="">Select department</option>
                      {departments.map((d) => (
                        <option key={d._id} value={d._id}>{d.name} ({d.code})</option>
                      ))}
                    </select>
                  </div>
                )}
                {audienceScope === 'class' && (
                  <div className="field">
                    <label>Class ID</label>
                    <input className="input" value={classId} onChange={(e) => setClassId(e.target.value.toUpperCase())} required placeholder="e.g. CSE-6A" />
                  </div>
                )}
                <div className="field">
                  <label>Category</label>
                  <select className="input" value={category} onChange={(e) => setCategory(e.target.value as typeof category)}>
                    <option value="general">General</option>
                    <option value="academic">Academic</option>
                    <option value="exam">Examination</option>
                    <option value="campus">Campus</option>
                  </select>
                </div>
                <div className="field">
                  <label>Tone</label>
                  <select className="input" value={tone} onChange={(e) => setTone(e.target.value as typeof tone)}>
                    <option value="info">Info</option>
                    <option value="warning">Warning</option>
                  </select>
                </div>
              </div>
              <div className="field">
                <label>Title</label>
                <input className="input" value={title} onChange={(e) => setTitle(e.target.value)} required minLength={4} maxLength={160} />
              </div>
              <div className="field">
                <label>Message</label>
                <textarea className="input" rows={4} style={{ height: 'auto', padding: 10 }} value={message} onChange={(e) => setMessage(e.target.value)} required minLength={8} maxLength={800} />
              </div>
              <div className="modal-actions">
                <button type="button" className="btn" onClick={() => setModalOpen(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? 'Publishing…' : 'Publish'}</button>
              </div>
            </form>
          </div>
        </div>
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
      <div className="page-heading">
        <div>
          <div className="eyebrow">COLLEGE ADMINISTRATION</div>
          <h1 className="page-title">Reports</h1>
          <p className="page-subtitle">Scoped operational metrics from connected modules.</p>
        </div>
        <div className="heading-actions">
          <button type="button" className="btn" onClick={() => window.print()}>
            ↧ &nbsp;Print Report
          </button>
        </div>
      </div>

      {error && <div className="notice-banner warn">{error}</div>}
      {!data && !error && <section className="panel"><div className="empty-state">Generating administrative report…</div></section>}

      {data && (
        <>
          <div className="metric-grid">
            <article className="metric-card">
              <div className="metric-top"><span className="metric-label">Enrolled Student Profiles</span></div>
              <div className="metric-number">{data.metrics.enrolledStudentProfiles}</div>
              <div className="metric-foot">Active accounts in scope: {data.metrics.activeAccounts}</div>
            </article>
            <article className="metric-card">
              <div className="metric-top"><span className="metric-label">Verified Guardian Links</span></div>
              <div className="metric-number">{data.metrics.verifiedGuardianLinks}</div>
              <div className="metric-foot">{data.metrics.pendingGuardianLinks} pending verification</div>
            </article>
            <article className="metric-card">
              <div className="metric-top"><span className="metric-label">Scoped Attendance Rate</span></div>
              <div className="metric-number">
                {data.metrics.attendanceRatePercent !== null ? `${data.metrics.attendanceRatePercent}%` : '—'}
              </div>
              <div className="metric-foot">{data.metrics.courseOfferings} active course offerings</div>
            </article>
            <article className="metric-card">
              <div className="metric-top"><span className="metric-label">Gate Passes & Audit (30d)</span></div>
              <div className="metric-number">{data.metrics.pendingGatepasses} pending</div>
              <div className="metric-foot">
                {data.metrics.approvedGatepasses} approved · {data.metrics.auditEventsLast30d} audit events
              </div>
            </article>
          </div>

          <section className="panel" style={{ marginTop: 15 }}>
            <div className="panel-heading">
              <div>
                <div className="panel-title">Module Integration Status</div>
                <div className="panel-caption">Scope: {data.scope.replaceAll('_', ' ')}</div>
              </div>
            </div>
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
                        <span className={`status-pill ${entry.status === 'connected' ? '' : 'pending'}`}>
                          {entry.status}
                        </span>
                      </td>
                      <td>{entry.note}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </>
  );
}
