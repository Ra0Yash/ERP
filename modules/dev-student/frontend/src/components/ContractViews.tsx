import { useEffect, useState } from 'react';
import { formatCurrencyInr, formatShortDate, studentRequest, type FeesResponse, type ResultsResponse } from '../api';

export function ResultsView({ csrf, onAuthError }: { csrf: string; onAuthError: (err: unknown) => void }) {
  const [data, setData] = useState<ResultsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    studentRequest<ResultsResponse>('/student/results', csrf)
      .then((payload) => {
        if (active) setData(payload);
      })
      .catch((cause) => {
        if (!active) return;
        onAuthError(cause);
        setError(cause instanceof Error ? cause.message : 'Unable to load exam results.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [csrf, onAuthError]);

  if (loading) return <div className="panel">Loading examination schedule and published marksheets…</div>;
  if (error) return <div className="notice-banner warn">{error}</div>;

  return (
    <div className="view-grid">
      <div className="page-heading">
        <div>
          <div className="eyebrow">EXAMINATION PORTAL CONTRACT (READ-ONLY)</div>
          <h1 className="page-title">Exam Results &amp; Schedule</h1>
          <p className="page-subtitle">{data?.note}</p>
        </div>
      </div>

      {!data?.available ? (
        <div className="notice-banner warn">No examination records have been published for your student ID yet.</div>
      ) : (
        <>
          <section className="panel table-panel">
            <div className="panel-heading">
              <div>
                <div className="panel-title">Upcoming Examinations</div>
                <div className="panel-caption">Schedule provided via read-only nishta-exam contract</div>
              </div>
            </div>
            {data.upcomingExams.length === 0 ? (
              <div className="empty-state">No upcoming exams scheduled.</div>
            ) : (
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Exam Code</th>
                      <th>Course</th>
                      <th>Type</th>
                      <th>Date</th>
                      <th>Time Slot</th>
                      <th>Venue</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.upcomingExams.map((exam) => (
                      <tr key={exam.examCode}>
                        <td className="primary-text">{exam.examCode}</td>
                        <td>{exam.courseCode} — {exam.courseTitle}</td>
                        <td>{exam.examType}</td>
                        <td>{formatShortDate(exam.examDate)}</td>
                        <td>{exam.timeSlot}</td>
                        <td>{exam.venue}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {data.publishedResults.map((sem) => (
            <section key={sem.semester} className="panel table-panel">
              <div className="panel-heading">
                <div>
                  <div className="panel-title">Semester {sem.semester} Marksheet ({sem.academicYear})</div>
                  <div className="panel-caption">Published on {formatShortDate(sem.publishedAt)}</div>
                </div>
                <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                  <span className="course-code-badge">SGPA: {sem.sgpa}</span>
                  <span className="course-code-badge">CGPA: {sem.cgpa}</span>
                  <span className="status-pill">{sem.resultStatus}</span>
                </div>
              </div>
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Code</th>
                      <th>Subject</th>
                      <th>Credits</th>
                      <th>Internal</th>
                      <th>External</th>
                      <th>Total</th>
                      <th>Grade</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {sem.subjects.map((subj) => (
                      <tr key={subj.courseCode}>
                        <td className="primary-text">{subj.courseCode}</td>
                        <td>{subj.courseTitle}</td>
                        <td>{subj.credits}</td>
                        <td>{subj.internalMarks}</td>
                        <td>{subj.externalMarks}</td>
                        <td><strong>{subj.totalMarks}</strong> / {subj.maxMarks}</td>
                        <td><strong>{subj.grade}</strong> ({subj.gradePoints})</td>
                        <td><span className="status-pill">{subj.status}</span></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          ))}
        </>
      )}
    </div>
  );
}

export function FeesView({ csrf, onAuthError }: { csrf: string; onAuthError: (err: unknown) => void }) {
  const [data, setData] = useState<FeesResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    studentRequest<FeesResponse>('/student/fees', csrf)
      .then((payload) => {
        if (active) setData(payload);
      })
      .catch((cause) => {
        if (!active) return;
        onAuthError(cause);
        setError(cause instanceof Error ? cause.message : 'Unable to load fee status.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [csrf, onAuthError]);

  if (loading) return <div className="panel">Loading read-only fee ledger…</div>;
  if (error) return <div className="notice-banner warn">{error}</div>;

  return (
    <div className="view-grid">
      <div className="page-heading">
        <div>
          <div className="eyebrow">FINANCE PORTAL CONTRACT (READ-ONLY)</div>
          <h1 className="page-title">Fee Status &amp; Receipts</h1>
          <p className="page-subtitle">{data?.note}</p>
        </div>
      </div>

      <div className="notice-banner">{data?.readOnlyOnlyNotice}</div>

      {!data?.available ? (
        <div className="notice-banner warn">No fee ledger has been published for your student ID yet.</div>
      ) : (
        <>
          <div className="metric-grid" style={{ gridTemplateColumns: 'repeat(3, minmax(0, 1fr))' }}>
            <article className="metric-card">
              <div className="metric-top"><span className="metric-label">Total Billed</span></div>
              <div className="metric-number">{formatCurrencyInr(data.totalBilled)}</div>
              <div className="metric-foot">Current academic cycle</div>
            </article>
            <article className="metric-card">
              <div className="metric-top"><span className="metric-label">Total Paid</span></div>
              <div className="metric-number">{formatCurrencyInr(data.totalPaid)}</div>
              <div className="metric-foot">Verified accounts receipts</div>
            </article>
            <article className="metric-card">
              <div className="metric-top"><span className="metric-label">Pending Balance</span></div>
              <div className="metric-number">{formatCurrencyInr(data.totalDue)}</div>
              <div className="metric-foot">Payable at college accounts office</div>
            </article>
          </div>

          <section className="panel table-panel">
            <div className="panel-heading">
              <div>
                <div className="panel-title">Fee Invoices (Read-Only)</div>
                <div className="panel-caption">Statement synced from yash-finance contract</div>
              </div>
            </div>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Invoice No</th>
                    <th>Description</th>
                    <th>Semester</th>
                    <th>Due Date</th>
                    <th>Billed</th>
                    <th>Paid</th>
                    <th>Balance</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {data.invoices.map((inv) => (
                    <tr key={inv.invoiceNo}>
                      <td className="primary-text">{inv.invoiceNo}</td>
                      <td>{inv.title}</td>
                      <td>Sem {inv.semester}</td>
                      <td>{formatShortDate(inv.dueDate)}</td>
                      <td>{formatCurrencyInr(inv.amount)}</td>
                      <td>{formatCurrencyInr(inv.paidAmount)}</td>
                      <td><strong>{formatCurrencyInr(inv.balanceAmount)}</strong></td>
                      <td>
                        <span className={`status-pill ${inv.status === 'DUE' ? 'pending' : ''}`}>{inv.status}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="panel table-panel">
            <div className="panel-heading">
              <div>
                <div className="panel-title">Issued Receipts</div>
                <div className="panel-caption">Historical payment acknowledgements</div>
              </div>
            </div>
            {data.receipts.length === 0 ? (
              <div className="empty-state">No fee receipts recorded yet.</div>
            ) : (
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Receipt No</th>
                      <th>Invoice</th>
                      <th>Issued On</th>
                      <th>Amount</th>
                      <th>Mode</th>
                      <th>Remarks</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.receipts.map((rcpt) => (
                      <tr key={rcpt.receiptNo}>
                        <td className="primary-text">{rcpt.receiptNo}</td>
                        <td>{rcpt.invoiceNo}</td>
                        <td>{formatShortDate(rcpt.issuedAt)}</td>
                        <td><strong>{formatCurrencyInr(rcpt.amount)}</strong></td>
                        <td>{rcpt.mode}</td>
                        <td>{rcpt.remarks}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
