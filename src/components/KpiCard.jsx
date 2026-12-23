import { Icon } from './Icons';

export function KpiCard({ metric }) {
  return (
    <article className="kpi-card">
      <div className="kpi-card-top">
        <span className="kpi-label">{metric.label}</span>
        <div className={`kpi-icon-box ${metric.tone}`}>
          <Icon name={metric.icon} size={18} />
        </div>
      </div>

      <div className="kpi-value-row">
        <span className="kpi-value">{metric.value}</span>
        <span className={`kpi-trend ${metric.trendTone}`}>{metric.trend}</span>
      </div>

      <p className="kpi-subtext">{metric.subtext}</p>
    </article>
  );
}
