import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  formatShortDate,
  studentRequest,
  type AttendanceResponse,
  type CoursesResponse,
  type StudentProfileData,
  type TimetableResponse,
} from '../api';

export function ProfileView({
  csrf,
  onSuccess,
  onAuthError,
}: {
  csrf: string;
  onSuccess: (msg: string) => void;
  onAuthError: (err: unknown) => void;
}) {
  const [profile, setProfile] = useState<StudentProfileData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const [phone, setPhone] = useState('');
  const [alternateEmail, setAlternateEmail] = useState('');
  const [guardianContactName, setGuardianContactName] = useState('');
  const [guardianPhone, setGuardianPhone] = useState('');
  const [currentAddress, setCurrentAddress] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await studentRequest<StudentProfileData>('/student/profile', csrf);
      setProfile(data);
      setPhone(data.phone);
      setAlternateEmail(data.alternateEmail);
      setGuardianContactName(data.guardianContactName);
      setGuardianPhone(data.guardianPhone);
      setCurrentAddress(data.currentAddress);
    } catch (cause) {
      onAuthError(cause);
      setError(cause instanceof Error ? cause.message : 'Could not load student profile.');
    } finally {
      setLoading(false);
    }
  }, [csrf, onAuthError]);

  useEffect(() => {
    void load();
  }, [load]);

  async function saveContact(event: FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError('');
    try {
      const updated = await studentRequest<StudentProfileData>('/student/profile/contact', csrf, {
        method: 'PATCH',
        body: JSON.stringify({
          phone,
          alternateEmail,
          guardianContactName,
          guardianPhone,
          currentAddress,
        }),
      });
      setProfile(updated);
      onSuccess('Contact details updated.');
    } catch (cause) {
      onAuthError(cause);
      setError(cause instanceof Error ? cause.message : 'Failed to update contact details.');
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <div className="panel">Loading your academic profile…</div>;
  if (!profile) return <div className="notice-banner warn">{error || 'Profile unavailable.'}</div>;

  return (
    <div className="view-grid">
      <div className="page-heading">
        <div>
          <div className="eyebrow">STUDENT RECORD</div>
          <h1 className="page-title">Profile &amp; Academic Details</h1>
          <p className="page-subtitle">Official academic fields are managed by Administration; you may update your contact details below.</p>
        </div>
      </div>

      {error && <div className="notice-banner warn">{error}</div>}

      <div className="student-split">
        <section className="panel">
          <div className="panel-heading">
            <div>
              <div className="panel-title">Academic Identity (Read-Only)</div>
              <div className="panel-caption">Canonical details verified by your department and IT Cell</div>
            </div>
            <span className="status-pill">{profile.status}</span>
          </div>
          <div className="kv-grid">
            <div className="kv-item"><div className="kv-label">Full Name</div><div className="kv-value">{profile.fullName}</div></div>
            <div className="kv-item"><div className="kv-label">Student ID</div><div className="kv-value">{profile.studentId}</div></div>
            <div className="kv-item"><div className="kv-label">Roll Number</div><div className="kv-value">{profile.rollNumber}</div></div>
            <div className="kv-item"><div className="kv-label">Department</div><div className="kv-value">{profile.departmentName} ({profile.departmentCode})</div></div>
            <div className="kv-item"><div className="kv-label">Class / Section</div><div className="kv-value">{profile.classId}</div></div>
            <div className="kv-item"><div className="kv-label">Current Semester</div><div className="kv-value">Semester {profile.semester}</div></div>
            <div className="kv-item"><div className="kv-label">Academic Year</div><div className="kv-value">{profile.academicYear}</div></div>
            <div className="kv-item"><div className="kv-label">Batch</div><div className="kv-value">{profile.admissionBatch}</div></div>
            <div className="kv-item"><div className="kv-label">Class Mentor</div><div className="kv-value">{profile.mentorName}</div></div>
            <div className="kv-item"><div className="kv-label">College Email</div><div className="kv-value">{profile.collegeEmail || '—'}</div></div>
          </div>
        </section>

        <section className="panel">
          <div className="panel-heading">
            <div>
              <div className="panel-title">Editable Contact Details</div>
              <div className="panel-caption">Validated and saved directly to your student record</div>
            </div>
          </div>
          <form className="view-grid" onSubmit={saveContact}>
            <div className="field">
              <label htmlFor="st-phone">Mobile Phone</label>
              <input id="st-phone" className="input" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="+91 98000 00000" />
            </div>
            <div className="field">
              <label htmlFor="st-alt-email">Alternate Email</label>
              <input id="st-alt-email" className="input" type="email" value={alternateEmail} onChange={(e) => setAlternateEmail(e.target.value)} placeholder="personal@example.test" />
            </div>
            <div className="field">
              <label htmlFor="st-guardian-name">Guardian Contact Name</label>
              <input id="st-guardian-name" className="input" value={guardianContactName} onChange={(e) => setGuardianContactName(e.target.value)} />
            </div>
            <div className="field">
              <label htmlFor="st-guardian-phone">Guardian Phone</label>
              <input id="st-guardian-phone" className="input" value={guardianPhone} onChange={(e) => setGuardianPhone(e.target.value)} />
            </div>
            <div className="field">
              <label htmlFor="st-address">Current Address</label>
              <textarea id="st-address" className="textarea" value={currentAddress} onChange={(e) => setCurrentAddress(e.target.value)} maxLength={300} />
            </div>
            <div>
              <button className="btn btn-primary" type="submit" disabled={saving}>
                {saving ? 'Saving…' : 'Save Contact Details'}
              </button>
            </div>
          </form>
        </section>
      </div>
    </div>
  );
}

export function AttendanceTimetableView({
  csrf,
  query,
  onAuthError,
}: {
  csrf: string;
  query: string;
  onAuthError: (err: unknown) => void;
}) {
  const [attendance, setAttendance] = useState<AttendanceResponse | null>(null);
  const [timetable, setTimetable] = useState<TimetableResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    Promise.all([
      studentRequest<AttendanceResponse>('/student/attendance', csrf),
      studentRequest<TimetableResponse>('/student/timetable', csrf),
    ])
      .then(([attData, ttData]) => {
        if (!active) return;
        setAttendance(attData);
        setTimetable(ttData);
      })
      .catch((cause) => {
        if (!active) return;
        onAuthError(cause);
        setError(cause instanceof Error ? cause.message : 'Unable to load attendance and timetable.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [csrf, onAuthError]);

  if (loading) return <div className="panel">Loading attendance and weekly timetable…</div>;
  if (error) return <div className="notice-banner warn">{error}</div>;

  const q = query.trim().toLowerCase();
  const filteredSubjects = (attendance?.subjects ?? []).filter(
    (s) => !q || s.courseCode.toLowerCase().includes(q) || s.courseTitle.toLowerCase().includes(q),
  );

  return (
    <div className="view-grid">
      <div className="page-heading">
        <div>
          <div className="eyebrow">ACADEMIC SCHEDULE</div>
          <h1 className="page-title">Attendance &amp; Timetable</h1>
          <p className="page-subtitle">
            Semester {attendance?.semester ?? '—'} · Overall attendance:{' '}
            <strong>{attendance?.overallPercentage !== null && attendance?.overallPercentage !== undefined ? `${attendance.overallPercentage}%` : '—'}</strong>{' '}
            ({attendance?.attendedClasses ?? 0}/{attendance?.totalClasses ?? 0} classes)
          </p>
        </div>
      </div>

      <section className="panel table-panel">
        <div className="panel-heading">
          <div>
            <div className="panel-title">Subject-wise Attendance</div>
            <div className="panel-caption">Minimum 75% attendance is recommended across all enrolled courses</div>
          </div>
        </div>
        {filteredSubjects.length === 0 ? (
          <div className="empty-state">No attendance records match your filter.</div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Course</th>
                  <th>Attended / Total</th>
                  <th>Percentage</th>
                  <th>Status</th>
                  <th>Latest Session</th>
                </tr>
              </thead>
              <tbody>
                {filteredSubjects.map((subject) => {
                  const pct = subject.percentage ?? 0;
                  const low = subject.percentage !== null && subject.percentage < 75;
                  const latest = subject.recentLogs[0];
                  return (
                    <tr key={subject.id}>
                      <td>
                        <div className="primary-text">{subject.courseCode} — {subject.courseTitle}</div>
                      </td>
                      <td>{subject.attendedClasses} / {subject.totalClasses}</td>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 150 }}>
                          <div className="progress-track" style={{ flex: 1 }}>
                            <div className={`progress-fill ${low ? 'orange' : ''}`} style={{ width: `${Math.min(100, pct)}%` }} />
                          </div>
                          <strong className={low ? 'attendance-warn' : ''}>{subject.percentage !== null ? `${subject.percentage}%` : '—'}</strong>
                        </div>
                      </td>
                      <td>
                        <span className={`status-pill ${low ? 'pending' : ''}`}>{low ? 'Below 75%' : 'On Track'}</span>
                      </td>
                      <td>
                        {latest ? `${formatShortDate(latest.date)} (${latest.status})` : '—'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="panel">
        <div className="panel-heading">
          <div>
            <div className="panel-title">Weekly Class Timetable ({timetable?.classId})</div>
            <div className="panel-caption">Monday through Saturday schedule for Semester {timetable?.semester}</div>
          </div>
        </div>
        {!timetable || timetable.slots.length === 0 ? (
          <div className="empty-state">No timetable slots published for your class yet.</div>
        ) : (
          <div className="timetable-grid">
            {timetable.days.map((day) => {
              const daySlots = timetable.slots.filter(
                (slot) =>
                  slot.dayOfWeek === day &&
                  (!q ||
                    slot.courseCode.toLowerCase().includes(q) ||
                    slot.courseTitle.toLowerCase().includes(q) ||
                    slot.room.toLowerCase().includes(q)),
              );
              return (
                <div key={day} className="day-card">
                  <div className="day-title">{day}</div>
                  {daySlots.length === 0 ? (
                    <div className="secondary-text">No classes scheduled</div>
                  ) : (
                    <div className="slot-list">
                      {daySlots.map((slot) => (
                        <div key={slot.id} className="slot-item">
                          <div className="slot-time">{slot.startTime} – {slot.endTime} · {slot.slotType.toUpperCase()}</div>
                          <div className="slot-course">{slot.courseCode}: {slot.courseTitle}</div>
                          <div className="slot-meta">{slot.facultyName} · Room {slot.room}</div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}

export function CoursesAssignmentsView({
  csrf,
  query,
  onSuccess,
  onAuthError,
}: {
  csrf: string;
  query: string;
  onSuccess: (msg: string) => void;
  onAuthError: (err: unknown) => void;
}) {
  const [data, setData] = useState<CoursesResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [activeAssignment, setActiveAssignment] = useState<CoursesResponse['assignments'][number] | null>(null);
  const [submissionText, setSubmissionText] = useState('');
  const [attachmentUrl, setAttachmentUrl] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setData(await studentRequest<CoursesResponse>('/student/courses', csrf));
    } catch (cause) {
      onAuthError(cause);
      setError(cause instanceof Error ? cause.message : 'Unable to load courses and assignments.');
    } finally {
      setLoading(false);
    }
  }, [csrf, onAuthError]);

  useEffect(() => {
    void load();
  }, [load]);

  function openSubmission(item: CoursesResponse['assignments'][number]) {
    setActiveAssignment(item);
    setSubmissionText(item.submission.submissionText || '');
    setAttachmentUrl(item.submission.attachmentUrl || '');
  }

  async function handleSubmitAssignment(event: FormEvent) {
    event.preventDefault();
    if (!activeAssignment) return;
    setSubmitting(true);
    setError('');
    try {
      await studentRequest(`/student/assignments/${activeAssignment.id}/submit`, csrf, {
        method: 'POST',
        body: JSON.stringify({ submissionText, attachmentUrl }),
      });
      setActiveAssignment(null);
      onSuccess(`Submission recorded for ${activeAssignment.courseCode}.`);
      await load();
    } catch (cause) {
      onAuthError(cause);
      setError(cause instanceof Error ? cause.message : 'Could not submit assignment.');
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) return <div className="panel">Loading enrolled courses and assignments…</div>;
  if (error && !data) return <div className="notice-banner warn">{error}</div>;

  const q = query.trim().toLowerCase();
  const courses = (data?.courses ?? []).filter(
    (c) => !q || c.courseCode.toLowerCase().includes(q) || c.title.toLowerCase().includes(q) || c.facultyName.toLowerCase().includes(q),
  );
  const assignments = (data?.assignments ?? []).filter(
    (a) => !q || a.courseCode.toLowerCase().includes(q) || a.title.toLowerCase().includes(q),
  );

  return (
    <div className="view-grid">
      <div className="page-heading">
        <div>
          <div className="eyebrow">LEARNING RESOURCES</div>
          <h1 className="page-title">Courses &amp; Assignments</h1>
          <p className="page-subtitle">Semester {data?.semester ?? '—'} enrolled subjects, syllabus links, and assignment submissions</p>
        </div>
      </div>

      {error && <div className="notice-banner warn">{error}</div>}

      <section className="panel">
        <div className="panel-heading">
          <div>
            <div className="panel-title">Enrolled Subjects ({courses.length})</div>
            <div className="panel-caption">Click any syllabus or reference material link to open resources</div>
          </div>
        </div>
        {courses.length === 0 ? (
          <div className="empty-state">No enrolled courses found.</div>
        ) : (
          <div className="course-cards">
            {courses.map((course) => (
              <article key={course.id} className="course-card">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span className="course-code-badge">{course.courseCode} · {course.credits} Credits</span>
                  <span className="status-pill">{course.enrollmentStatus}</span>
                </div>
                <div>
                  <div className="panel-title">{course.title}</div>
                  <div className="panel-caption">Faculty: {course.facultyName}</div>
                </div>
                <div className="material-links">
                  {course.syllabusUrl && (
                    <a className="material-chip" href={course.syllabusUrl} target="_blank" rel="noreferrer">
                      Syllabus ↗
                    </a>
                  )}
                  {course.materials.map((mat, idx) => (
                    <a key={idx} className="material-chip" href={mat.url} target="_blank" rel="noreferrer">
                      {mat.title} ({mat.kind}) ↗
                    </a>
                  ))}
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      <section className="panel table-panel">
        <div className="panel-heading">
          <div>
            <div className="panel-title">Assignments ({assignments.length})</div>
            <div className="panel-caption">Track deadlines, submit notes/links, and view graded feedback</div>
          </div>
        </div>
        {assignments.length === 0 ? (
          <div className="empty-state">No assignments published for this semester.</div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Assignment</th>
                  <th>Course</th>
                  <th>Due Date</th>
                  <th>Status</th>
                  <th>Marks / Feedback</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {assignments.map((item) => {
                  const status = item.submission.status;
                  const pillClass = status === 'pending' ? 'pending' : status === 'late' ? 'inactive' : '';
                  return (
                    <tr key={item.id}>
                      <td>
                        <div className="primary-text">{item.title}</div>
                        <div className="secondary-text">{item.description}</div>
                      </td>
                      <td>{item.courseCode}</td>
                      <td>{formatShortDate(item.dueDate)}</td>
                      <td><span className={`status-pill ${pillClass}`}>{status}</span></td>
                      <td>
                        {item.submission.marksObtained !== null
                          ? `${item.submission.marksObtained}/${item.maxMarks}${item.submission.feedback ? ` · ${item.submission.feedback}` : ''}`
                          : `Max ${item.maxMarks}`}
                      </td>
                      <td>
                        {status === 'graded' ? (
                          <span className="secondary-text">Graded</span>
                        ) : (
                          <button className="btn btn-light" type="button" onClick={() => openSubmission(item)}>
                            {status === 'pending' ? 'Submit' : 'Update'}
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {activeAssignment && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="submit-modal-title">
          <div className="modal">
            <div className="modal-head">
              <div>
                <div className="modal-title" id="submit-modal-title">Submit Assignment</div>
                <div className="panel-caption">{activeAssignment.courseCode} — {activeAssignment.title}</div>
              </div>
              <button className="close-btn" type="button" aria-label="Close" onClick={() => setActiveAssignment(null)}>×</button>
            </div>
            <form className="view-grid" onSubmit={handleSubmitAssignment}>
              <div className="field">
                <label htmlFor="sub-text">Submission Summary / Notes</label>
                <textarea
                  id="sub-text"
                  className="textarea"
                  value={submissionText}
                  onChange={(e) => setSubmissionText(e.target.value)}
                  minLength={5}
                  maxLength={2000}
                  required
                  placeholder="Describe your completed work or paste summary notes…"
                />
              </div>
              <div className="field">
                <label htmlFor="sub-url">Attachment URL (optional, https://)</label>
                <input
                  id="sub-url"
                  className="input"
                  type="url"
                  value={attachmentUrl}
                  onChange={(e) => setAttachmentUrl(e.target.value)}
                  placeholder="https://example.test/my-submission"
                />
              </div>
              <div className="modal-actions">
                <button className="btn" type="button" onClick={() => setActiveAssignment(null)}>Cancel</button>
                <button className="btn btn-primary" type="submit" disabled={submitting}>
                  {submitting ? 'Submitting…' : 'Submit Work'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
