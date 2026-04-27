import React, { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { useBrand } from "@/contexts/BrandContext";
import KpiCard from "@/components/KpiCard";
import { Building2, DoorOpen, CheckCircle2, Home, Coins, AlertTriangle, Wrench, Bell } from "lucide-react";
import { formatCurrency, formatNumber } from "@/lib/format";

export default function Dashboard() {
  const { brand } = useBrand();
  const [s, setS] = useState({});

  useEffect(() => {
    api.get("/dashboard/summary").then((r) => setS(r.data || {})).catch(() => {});
  }, []);

  return (
    <div className="space-y-8" data-testid="dashboard">
      <div className="hero-banner p-8 lg:p-12">
        <div className="max-w-3xl text-white">
          <div className="text-[11px] uppercase tracking-widest opacity-80">{brand?.tagline || "Landlord operations"}</div>
          <h1 className="font-display text-3xl lg:text-5xl font-semibold mt-2 leading-tight">
            {brand?.dashboard_title || "Portfolio command centre"}
          </h1>
          <p className="text-sm lg:text-base opacity-85 mt-4 max-w-2xl leading-relaxed">
            {brand?.dashboard_subtitle || "Monitor occupancy, rent, utilities, maintenance, and compliance from one branded control room."}
          </p>
          <div className="flex flex-wrap gap-2 mt-6 text-xs">
            <span className="px-3 py-1.5 rounded-full bg-white/15 backdrop-blur">{brand?.company_name || "My Properties"}</span>
            {brand?.support_email ? <span className="px-3 py-1.5 rounded-full bg-white/15 backdrop-blur mono">{brand.support_email}</span> : null}
            {brand?.support_phone ? <span className="px-3 py-1.5 rounded-full bg-white/15 backdrop-blur mono">{brand.support_phone}</span> : null}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard testId="kpi-properties" icon={Building2} label="Properties" value={formatNumber(s.properties)} hint="Total portfolio entries" />
        <KpiCard testId="kpi-units" icon={DoorOpen} label="Total Units" value={formatNumber(s.units)} hint="Across all properties" />
        <KpiCard testId="kpi-occupied" icon={CheckCircle2} label="Occupied" value={formatNumber(s.occupied)} hint={`${s.occupancy_rate ?? 0}% occupancy`} />
        <KpiCard testId="kpi-vacant" icon={Home} label="Vacant" value={formatNumber(s.vacant)} hint="Available to lease" />
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard testId="kpi-rent-roll" icon={Coins} label="Rent Roll" value={formatCurrency(s.rent_roll, brand?.currency)} hint="Monthly potential" />
        <KpiCard testId="kpi-overdue" icon={AlertTriangle} label="Overdue Rent" value={formatNumber(s.overdue)} hint="Outstanding entries" />
        <KpiCard testId="kpi-maintenance" icon={Wrench} label="Open Jobs" value={formatNumber(s.open_jobs)} hint="Active maintenance" />
        <KpiCard testId="kpi-alerts" icon={Bell} label="Alerts" value={formatNumber(s.alerts)} hint="Items needing attention" />
      </div>

      <div className="grid lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 rounded-xl border border-[var(--border)] bg-[var(--bg)] p-6">
          <div className="font-display text-lg font-semibold mb-1">Occupancy snapshot</div>
          <div className="text-sm text-[var(--text-muted)] mb-5">Real-time view across your portfolio.</div>
          <div className="space-y-4">
            <Bar label="Occupied" value={s.occupied || 0} total={s.units || 0} color="var(--brand-success)" />
            <Bar label="Vacant" value={s.vacant || 0} total={s.units || 0} color="var(--brand-warning)" />
          </div>
        </div>
        <div className="rounded-xl border border-[var(--border)] bg-[var(--bg)] p-6">
          <div className="font-display text-lg font-semibold mb-1">Workspace</div>
          <div className="text-sm text-[var(--text-muted)] mb-5">Brand & profile</div>
          <div className="space-y-3 text-sm">
            <Row k="Currency" v={brand?.currency || "PGK"} />
            <Row k="Visual style" v={brand?.visual_style || "modern"} />
            <Row k="Card style" v={brand?.card_style || "soft"} />
            <Row k="Theme" v={brand?.theme || "day"} />
          </div>
        </div>
      </div>
    </div>
  );
}

const Bar = ({ label, value, total, color }) => {
  const pct = total ? (value / total) * 100 : 0;
  return (
    <div>
      <div className="flex justify-between text-sm mb-1.5">
        <span className="text-[var(--text-muted)]">{label}</span>
        <span className="mono font-medium">{value} / {total}</span>
      </div>
      <div className="h-2 rounded-full bg-[var(--surface-2)] overflow-hidden">
        <div className="h-full rounded-full" style={{ width: `${pct}%`, background: color }} />
      </div>
    </div>
  );
};

const Row = ({ k, v }) => (
  <div className="flex justify-between border-b border-[var(--border)] pb-2 last:border-0">
    <span className="text-[var(--text-muted)]">{k}</span>
    <span className="font-medium capitalize">{v}</span>
  </div>
);
