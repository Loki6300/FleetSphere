import { useState } from 'react';

const STATUS_COLORS = {
  Completed: '#059669',
  'In Transit': '#2563eb',
  Scheduled: '#0ea5e9',
  Delayed: '#f59e0b',
  Cancelled: '#64748b',
};

export function TripStatsChart({ tripStats = [], loading = false }) {
  const [hoveredIdx, setHoveredIdx] = useState(null);

  const totalTrips = tripStats.reduce((sum, item) => sum + item.count, 0);
  const completedCount =
    tripStats.find((item) => item.status === 'Completed')?.count ?? 0;
  const delayedCount =
    tripStats.find((item) => item.status === 'Delayed')?.count ?? 0;

  const maxVal = Math.max(...tripStats.map((d) => d.count), 5);
  const niceMax = Math.ceil(maxVal / 5) * 5;

  const width = 560;
  const height = 220;
  const padLeft = 40;
  const padRight = 16;
  const padTop = 18;
  const padBottom = 30;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const ticks = [0, 0.25, 0.5, 0.75, 1].map((t) => Math.round(niceMax * t));
  const groupW = tripStats.length > 0 ? plotW / tripStats.length : plotW;
  const barW = Math.min(44, groupW * 0.48);

  return (
    <section className="panel-card" aria-label="Trip Statistics">
      <div className="panel-header">
        <div>
          <h2 className="panel-title">Trip Statistics</h2>
          <p className="panel-subtitle">
            Trip counts grouped by operational status
          </p>
        </div>
        <span className="kpi-trend is-neutral">Live API</span>
      </div>

      <div className="panel-body">
        <div className="chart-summary-strip">
          <div className="chart-stat-item">
            <span className="chart-stat-label">
              <span className="legend-dot" style={{ background: '#2563eb' }} />
              Total Trips
            </span>
            <span className="chart-stat-value">
              {loading ? '—' : totalTrips.toLocaleString()}
            </span>
          </div>
          <div className="chart-stat-item">
            <span className="chart-stat-label">
              <span className="legend-dot" style={{ background: '#059669' }} />
              Completed
            </span>
            <span className="chart-stat-value" style={{ color: '#059669' }}>
              {loading ? '—' : completedCount.toLocaleString()}
            </span>
          </div>
          <div className="chart-stat-item">
            <span className="chart-stat-label">
              <span className="legend-dot" style={{ background: '#f59e0b' }} />
              Delayed
            </span>
            <span className="chart-stat-value">
              {loading ? '—' : delayedCount.toLocaleString()}
            </span>
          </div>
        </div>

        {loading ? (
          <div className="empty-table-state">Loading trip statistics...</div>
        ) : tripStats.length === 0 ? (
          <div className="empty-table-state">
            No trip statistics available yet.
          </div>
        ) : (
          <div className="chart-svg-container">
            {hoveredIdx !== null && tripStats[hoveredIdx] && (
              <div className="chart-tooltip">
                <span className="chart-tooltip-title">
                  {tripStats[hoveredIdx].status}
                </span>
                <span>Trips: {tripStats[hoveredIdx].count}</span>
              </div>
            )}

            <svg
              viewBox={`0 0 ${width} ${height}`}
              className="chart-svg"
              role="img"
              aria-label="Trip statistics bar chart"
            >
              {ticks.map((tick) => {
                const y = padTop + plotH - (tick / niceMax) * plotH;
                return (
                  <g key={tick}>
                    <line
                      x1={padLeft}
                      y1={y}
                      x2={width - padRight}
                      y2={y}
                      stroke="#e2e8f0"
                      strokeDasharray={tick === 0 ? undefined : '4 4'}
                    />
                    <text
                      x={padLeft - 8}
                      y={y + 4}
                      textAnchor="end"
                      fontSize="11"
                      fill="#64748b"
                    >
                      {tick}
                    </text>
                  </g>
                );
              })}

              {tripStats.map((d, idx) => {
                const cx = padLeft + groupW * idx + groupW / 2;
                const barH = (d.count / niceMax) * plotH;
                const isHovered = hoveredIdx === idx;
                const fill = STATUS_COLORS[d.status] || '#2563eb';

                return (
                  <g
                    key={d.status}
                    onMouseEnter={() => setHoveredIdx(idx)}
                    onMouseLeave={() => setHoveredIdx(null)}
                    style={{ cursor: 'pointer' }}
                  >
                    <rect
                      x={cx - groupW * 0.42}
                      y={padTop}
                      width={groupW * 0.84}
                      height={plotH}
                      rx="6"
                      fill={
                        isHovered ? 'rgba(37, 99, 235, 0.06)' : 'transparent'
                      }
                    />
                    <rect
                      x={cx - barW / 2}
                      y={padTop + plotH - barH}
                      width={barW}
                      height={barH}
                      rx="6"
                      fill={fill}
                      opacity={isHovered ? 1 : 0.88}
                    />
                    <text
                      x={cx}
                      y={height - 8}
                      textAnchor="middle"
                      fontSize="11.5"
                      fontWeight={isHovered ? '700' : '500'}
                      fill={isHovered ? '#0f172a' : '#64748b'}
                    >
                      {d.status}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        )}
      </div>
    </section>
  );
}
