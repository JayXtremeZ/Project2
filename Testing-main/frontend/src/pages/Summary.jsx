import React, { useState } from "react";
import { api } from "@/lib/api";
import { useBrand } from "@/contexts/BrandContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatCurrency } from "@/lib/format";
import { CalendarRange } from "lucide-react";

export default function Summary() {
  const { brand } = useBrand();
  const [month, setMonth] = useState(new Date().toISOString().slice(0, 7));
  const [data, setData] = useState(null);
  const [busy, setBusy] = useState(false);

  const generate = async () => {
    setBusy(true);
    try {
      const r = await api.get(`/dashboard/monthly-summary`, { params: { month } });
      setData(r.data);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6" data-testid="summary">
      <div className="flex items-end justify-between flex-wrap gap-3">
        <div>
          <h2 className="section-title">Monthly Summary</h2>
          <div className="text-sm text-[var(--text-muted)] mt-1">Income vs outflow for the selected month.</div>
        </div>
        <div className="flex items-end gap-2">
          <div>
            <Label className="text-xs">Month</Label>
            <Input type="month" value={month} onChange={(e) => setMonth(e.target.value)} data-testid="summary-month" />
          </div>
          <Button onClick={generate} className="brand-btn" disabled={busy} data-testid="summary-generate">
            {busy ? "Generating…" : "Generate"}
          </Button>
        </div>
      </div>

      {data ? (
        <div className="grid md:grid-cols-3 gap-4">
          <Card label="Income" value={formatCurrency(data.income, brand?.currency)} />
          <Card label="Outflow" value={formatCurrency(data.outflow, brand?.currency)} />
          <Card label="Net" value={formatCurrency(data.net, brand?.currency)} accent />
          <div className="md:col-span-3 rounded-xl border border-[var(--border)] p-6 bg-[var(--bg)]">
            <div className="font-display font-semibold mb-2">Records counted</div>
            <div className="grid grid-cols-2 gap-3 text-sm">
              <Row k="Rent records" v={data.rent_records} />
              <Row k="Expense records" v={data.expense_records} />
            </div>
          </div>
        </div>
      ) : (
        <div className="empty">
          <CalendarRange size={20} className="mx-auto mb-2" />
          <div className="font-display font-semibold">Pick a month and generate</div>
          <div className="text-sm">Sums rent register income and expenses for the chosen period.</div>
        </div>
      )}
    </div>
  );
}

const Card = ({ label, value, accent }) => (
  <div className={`kpi ${accent ? "border-2" : ""}`} style={accent ? { borderColor: "var(--brand-primary)" } : {}}>
    <div className="text-[11px] uppercase tracking-widest text-[var(--text-muted)]">{label}</div>
    <div className="font-display text-3xl font-semibold mt-2 mono">{value}</div>
  </div>
);
const Row = ({ k, v }) => (
  <div className="flex justify-between border-b border-[var(--border)] pb-2">
    <span className="text-[var(--text-muted)]">{k}</span>
    <span className="mono font-medium">{v}</span>
  </div>
);
