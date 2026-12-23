import { useState } from 'react';

const FUEL_COLOR = {
  Diesel: '#2563eb',
  Petrol: '#0ea5e9',
  Electric: '#10b981',
  Hybrid: '#8b5cf6',
};

export function FuelConsumptionChart({ records }) {
  const [hoveredIdx, setHoveredIdx] = useState(null);

  const groupedByVehicle = Object.values(
    records.reduce((acc, rec) => {
      if (!acc[rec.registrationNumber]) {
        acc[rec.registrationNumber] = {
          label: rec.registrationNumber,
          fuelType: rec.fuelType,
          litres: 0,
          cost: 0,
        };
      }
      acc[rec.registrationNumber].litres += rec.quantity;
      acc[rec.registrationNumber].cost += rec.quantity * rec.pricePerLitre;
      return acc;
    }, {})
  );

  const maxLitres = Math.max(
    ...groupedByVehicle.map((d) => d.litres),
    50
  );
  const niceMax = Math.ceil(maxLitres / 50) * 50;

  const width = 760;
  const height = 210;
  const padLeft = 48;
  const padRight = 18;
  const padTop = 18;
  const padBottom = 30;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const ticks = [0, 0.25, 0.5, 0.75, 1].map((t) => Math.round(niceMax * t));
  const colW =
    groupedByVehicle.length > 0 ? plotW / groupedByVehicle.length : plotW;
  const barW = Math.min(44, colW * 0.52);

  return (
    <section className="panel-card" aria-label="Fuel Consumption Chart">
      <div className="panel-header">
        <div>
          <h2 className="panel-title">Fuel Consumption by Vehicle</h2>
          <p className="panel-subtitle">
            Total litres consumed and spend per vehicle (updates live with records)
          </p>
        </div>
        <div className="map-legend">
          <span className="legend-item">
            <span className="legend-dot" style={{ background: '#2563eb' }} />
            Diesel
          </span>
          <span className="legend-item">
            <span className="legend-dot" style={{ background: '#0ea5e9' }} />
            Petrol
          </span>
          <span className="legend-item">
            <span className="legend-dot" style={{ background: '#10b981' }} />
            Electric
          </span>
        </div>
      </div>

      <div className="panel-body">
        {groupedByVehicle.length === 0 ? (
          <div className="empty-table-state">
            No fuel records available to chart.
          </div>
        ) : (
          <div className="chart-svg-container">
            {hoveredIdx !== null && groupedByVehicle[hoveredIdx] && (
              <div className="chart-tooltip">
                <span className="chart-tooltip-title">
                  {groupedByVehicle[hoveredIdx].label} (
                  {groupedByVehicle[hoveredIdx].fuelType})
                </span>
                <span>
                  Consumed: {groupedByVehicle[hoveredIdx].litres.toFixed(1)} L
                </span>
                <span>
                  Spend: ${groupedByVehicle[hoveredIdx].cost.toFixed(2)}
                </span>
              </div>
            )}

            <svg
              viewBox={`0 0 ${width} ${height}`}
              className="chart-svg"
              role="img"
              aria-label="Fuel consumption bar chart"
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
                      {tick} L
                    </text>
                  </g>
                );
              })}

              {groupedByVehicle.map((item, idx) => {
                const cx = padLeft + colW * idx + colW / 2;
                const barH = (item.litres / niceMax) * plotH;
                const isHovered = hoveredIdx === idx;
                const fill = FUEL_COLOR[item.fuelType] || '#2563eb';

                return (
                  <g
                    key={item.label}
                    onMouseEnter={() => setHoveredIdx(idx)}
                    onMouseLeave={() => setHoveredIdx(null)}
                    style={{ cursor: 'pointer' }}
                  >
                    <rect
                      x={cx - colW * 0.42}
                      y={padTop}
                      width={colW * 0.84}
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
                      fontSize="11"
                      fontWeight={isHovered ? '700' : '500'}
                      fill={isHovered ? '#0f172a' : '#64748b'}
                    >
                      {item.label}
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
