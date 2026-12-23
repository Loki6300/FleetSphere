import { useState } from 'react';

export function FuelExpensesChart({ fuelExpenses = [], loading = false }) {
  const [hoveredIdx, setHoveredIdx] = useState(null);

  const totalSpend = fuelExpenses.reduce(
    (sum, item) => sum + item.total_cost,
    0
  );
  const totalLitres = fuelExpenses.reduce(
    (sum, item) => sum + item.total_litres,
    0
  );

  const maxVal = Math.max(...fuelExpenses.map((m) => m.total_cost), 100);
  const niceMax = Math.ceil(maxVal / 100) * 100;

  const width = 440;
  const height = 210;
  const padLeft = 52;
  const padRight = 14;
  const padTop = 16;
  const padBottom = 28;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const ticks = [0, 0.25, 0.5, 0.75, 1].map((t) => Math.round(niceMax * t));
  const colW = fuelExpenses.length > 0 ? plotW / fuelExpenses.length : plotW;
  const barW = Math.min(40, colW * 0.52);

  return (
    <section className="panel-card" aria-label="Fuel Expenses">
      <div className="panel-header">
        <div>
          <h2 className="panel-title">Fuel Expenses</h2>
          <p className="panel-subtitle">
            Monthly fuel spend and litres consumed
          </p>
        </div>
        <span className="kpi-trend is-neutral">
          {loading ? '—' : `${fuelExpenses.length} period(s)`}
        </span>
      </div>

      <div className="panel-body">
        <div className="chart-summary-strip">
          <div className="chart-stat-item">
            <span className="chart-stat-label">Total Fuel Spend</span>
            <span className="chart-stat-value">
              {loading
                ? '—'
                : `$${totalSpend.toLocaleString(undefined, {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}`}
            </span>
          </div>
          <div className="chart-stat-item">
            <span className="chart-stat-label">Total Volume</span>
            <span className="chart-stat-value">
              {loading ? '—' : `${totalLitres.toLocaleString()} L`}
            </span>
          </div>
        </div>

        {loading ? (
          <div className="empty-table-state">Loading fuel expenses...</div>
        ) : fuelExpenses.length === 0 ? (
          <div className="empty-table-state">
            No fuel expense records available yet.
          </div>
        ) : (
          <div className="chart-svg-container">
            {hoveredIdx !== null && fuelExpenses[hoveredIdx] && (
              <div className="chart-tooltip">
                <span className="chart-tooltip-title">
                  {fuelExpenses[hoveredIdx].period}
                </span>
                <span>
                  Cost: ${fuelExpenses[hoveredIdx].total_cost.toFixed(2)}
                </span>
                <span>
                  Volume: {fuelExpenses[hoveredIdx].total_litres.toFixed(1)} L
                </span>
              </div>
            )}

            <svg
              viewBox={`0 0 ${width} ${height}`}
              className="chart-svg"
              role="img"
              aria-label="Fuel expenses bar chart"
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
                      ${tick >= 1000 ? `${(tick / 1000).toFixed(1)}k` : tick}
                    </text>
                  </g>
                );
              })}

              {fuelExpenses.map((m, idx) => {
                const cx = padLeft + colW * idx + colW / 2;
                const x = cx - barW / 2;
                const barH = (m.total_cost / niceMax) * plotH;
                const isHovered = hoveredIdx === idx;

                return (
                  <g
                    key={m.period}
                    onMouseEnter={() => setHoveredIdx(idx)}
                    onMouseLeave={() => setHoveredIdx(null)}
                    style={{ cursor: 'pointer' }}
                  >
                    <rect
                      x={cx - colW * 0.44}
                      y={padTop}
                      width={colW * 0.88}
                      height={plotH}
                      rx="6"
                      fill={
                        isHovered ? 'rgba(15, 23, 42, 0.04)' : 'transparent'
                      }
                    />
                    <rect
                      x={x}
                      y={padTop + plotH - barH}
                      width={barW}
                      height={barH}
                      rx="5"
                      fill={isHovered ? '#1d4ed8' : '#2563eb'}
                    />
                    <text
                      x={cx}
                      y={height - 8}
                      textAnchor="middle"
                      fontSize="11.5"
                      fontWeight={isHovered ? '700' : '500'}
                      fill={isHovered ? '#0f172a' : '#64748b'}
                    >
                      {m.period}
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
