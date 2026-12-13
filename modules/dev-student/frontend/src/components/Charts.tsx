import { formatCurrencyInr, type SubjectAttendancePoint } from '../api';

export function AttendanceSubjectPointGraph({ subjects }: { subjects: SubjectAttendancePoint[] }) {
  if (subjects.length === 0) {
    return <div className="empty-state">No subject attendance points available yet.</div>;
  }

  const width = 560;
  const height = 220;
  const padLeft = 42;
  const padRight = 28;
  const padTop = 24;
  const padBottom = 42;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const points = subjects.map((subj, idx) => {
    const x = subjects.length === 1
      ? padLeft + plotW / 2
      : padLeft + (idx / (subjects.length - 1)) * plotW;
    const clamped = Math.max(0, Math.min(100, subj.percentage));
    const y = padTop + ((100 - clamped) / 100) * plotH;
    return { ...subj, x, y, clamped };
  });

  const polylinePoints = points.map((p) => `${p.x},${p.y}`).join(' ');
  const y75 = padTop + ((100 - 75) / 100) * plotH;

  return (
    <div className="point-chart-wrap">
      <svg viewBox={`0 0 ${width} ${height}`} width="100%" role="img" aria-label="Subject-wise attendance percentage point graph">
        {[100, 75, 50, 25, 0].map((tick) => {
          const y = padTop + ((100 - tick) / 100) * plotH;
          const isThreshold = tick === 75;
          return (
            <g key={tick}>
              <line
                x1={padLeft}
                y1={y}
                x2={width - padRight}
                y2={y}
                stroke={isThreshold ? '#f0a25c' : '#edf1f6'}
                strokeDasharray={isThreshold ? '4 4' : undefined}
                strokeWidth={isThreshold ? 1.5 : 1}
              />
              <text x={padLeft - 8} y={y + 3} textAnchor="end" fontSize="10" fill={isThreshold ? '#c97b2c' : '#8b97a8'}>
                {tick}%
              </text>
            </g>
          );
        })}

        <text x={width - padRight} y={y75 - 5} textAnchor="end" fontSize="9" fill="#c97b2c" fontWeight="600">
          75% Min
        </text>

        {points.length > 1 && (
          <polyline
            fill="none"
            stroke="#2ca986"
            strokeWidth="2.5"
            strokeLinejoin="round"
            strokeLinecap="round"
            points={polylinePoints}
          />
        )}

        {points.map((pt) => {
          const low = pt.clamped < 75;
          const dotColor = low ? '#d9822b' : '#178f73';
          return (
            <g key={pt.courseCode}>
              <line x1={pt.x} y1={pt.y} x2={pt.x} y2={padTop + plotH} stroke="#eef3f8" strokeWidth="1" />
              <circle cx={pt.x} cy={pt.y} r="6" fill="#fff" stroke={dotColor} strokeWidth="3" />
              <text x={pt.x} y={pt.y - 11} textAnchor="middle" fontSize="10" fontWeight="700" fill={dotColor}>
                {pt.clamped}%
              </text>
              <text x={pt.x} y={height - 20} textAnchor="middle" fontSize="10" fontWeight="700" fill="#293c54">
                {pt.courseCode}
              </text>
              <text x={pt.x} y={height - 8} textAnchor="middle" fontSize="9" fill="#8b97a8">
                {pt.attendedClasses}/{pt.totalClasses}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

export function FeeDonutChart({
  totalBilled,
  totalPaid,
  totalDue,
}: {
  totalBilled: number;
  totalPaid: number;
  totalDue: number;
}) {
  const radius = 52;
  const circumference = 2 * Math.PI * radius;
  const safeTotal = totalBilled > 0 ? totalBilled : totalPaid + totalDue;
  const paidRatio = safeTotal > 0 ? Math.min(1, totalPaid / safeTotal) : 0;
  const paidDash = paidRatio * circumference;
  const dueDash = circumference - paidDash;
  const paidPct = safeTotal > 0 ? Math.round(paidRatio * 100) : 0;

  return (
    <div className="donut-wrap">
      <svg width="144" height="144" viewBox="0 0 144 144" role="img" aria-label="Fee breakdown chart">
        <circle cx="72" cy="72" r={radius} fill="none" stroke="#f2e6d8" strokeWidth="16" />
        {safeTotal > 0 && (
          <>
            <circle
              cx="72"
              cy="72"
              r={radius}
              fill="none"
              stroke="#f0a25c"
              strokeWidth="16"
              strokeDasharray={`${dueDash} ${circumference}`}
              strokeDashoffset={-paidDash}
              transform="rotate(-90 72 72)"
            />
            <circle
              cx="72"
              cy="72"
              r={radius}
              fill="none"
              stroke="#178f73"
              strokeWidth="16"
              strokeDasharray={`${paidDash} ${circumference}`}
              transform="rotate(-90 72 72)"
            />
          </>
        )}
        <text x="72" y="69" textAnchor="middle" fontSize="18" fontWeight="800" fill="#1b2d45">
          {paidPct}%
        </text>
        <text x="72" y="86" textAnchor="middle" fontSize="10" fill="#7c8b9e">
          Submitted
        </text>
      </svg>

      <div className="donut-legend">
        <div className="legend-row">
          <span><i className="legend-dot" style={{ background: '#36506e' }} />Total Fee</span>
          <strong>{formatCurrencyInr(totalBilled)}</strong>
        </div>
        <div className="legend-row">
          <span><i className="legend-dot" style={{ background: '#178f73' }} />Submitted Fee</span>
          <strong style={{ color: '#178f73' }}>{formatCurrencyInr(totalPaid)}</strong>
        </div>
        <div className="legend-row">
          <span><i className="legend-dot" style={{ background: '#f0a25c' }} />Due Fee</span>
          <strong style={{ color: totalDue > 0 ? '#c97b2c' : '#178f73' }}>{formatCurrencyInr(totalDue)}</strong>
        </div>
      </div>
    </div>
  );
}
