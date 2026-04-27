import React from "react";

export const KpiCard = ({ icon: Icon, label, value, hint, testId }) => (
  <div className="kpi" data-testid={testId}>
    <div className="flex items-center justify-between">
      <span className="kpi-label text-[11px] uppercase tracking-widest font-semibold">{label}</span>
      {Icon ? (
        <span className="w-8 h-8 grid place-items-center rounded-lg" style={{ background: "var(--surface-2)" }}>
          <Icon size={15} />
        </span>
      ) : null}
    </div>
    <div className="font-display text-3xl font-semibold mt-3 mono">{value}</div>
    {hint ? <div className="kpi-hint text-xs mt-1">{hint}</div> : null}
  </div>
);

export default KpiCard;
