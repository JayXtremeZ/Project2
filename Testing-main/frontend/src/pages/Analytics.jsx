import React, { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { useBrand } from "@/contexts/BrandContext";
import { formatCurrency } from "@/lib/format";
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, BarChart, Bar, Cell, PieChart, Pie } from "recharts";
import { TrendingUp, PieChart as PieIcon, Building2 } from "lucide-react";

const COLORS = ["#0A34D9", "#BC8C37", "#10B981", "#F59E0B", "#EF4444", "#6B7280", "#A855F7", "#06B6D4"];

export default function Analytics() {
  const { brand } = useBrand();
  const [data, setData] = useState(null);

  useEffect(() => {
    api.get("/analytics/overview", { params: { months: 6 } }).then((r) => setData(r.data)).catch(() => {});
  }, []);

  return (
    <div className="space-y-6" data-testid="analytics-page">
      <div>
        <h2 className="section-title">Analytics</h2>
        <div className="text-sm text-[var(--text-muted)] mt-1">Income, outflow, and occupancy across the portfolio.</div>
      </div>

      <div className="grid lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 rounded-xl border border-[var(--border)] bg-[var(--bg)] p-6">
          <div className="flex items-center gap-2 mb-1">
            <TrendingUp size={16} className="brand-text" />
            <div className="font-display font-semibold">Income vs Outflow (last 6 months)</div>
          </div>
          <div className="text-xs text-[var(--text-muted)] mb-4">Currency: {brand?.currency || "PGK"}</div>
          <div className="h-64">
            {data?.trends?.length ? (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={data.trends} margin={{ top: 5, right: 16, left: 0, bottom: 0 }}>
                  <XAxis dataKey="month" stroke="#9AA3AE" fontSize={12} tickLine={false} />
                  <YAxis stroke="#9AA3AE" fontSize={12} tickLine={false} />
                  <Tooltip contentStyle={{ borderRadius: 8, border: "1px solid var(--border)" }} formatter={(v) => formatCurrency(v, brand?.currency)} />
                  <Line type="monotone" dataKey="income" stroke="var(--brand-primary)" strokeWidth={2.5} dot={{ r: 3 }} />
                  <Line type="monotone" dataKey="outflow" stroke="var(--brand-accent)" strokeWidth={2.5} dot={{ r: 3 }} strokeDasharray="4 4" />
                  <Line type="monotone" dataKey="net" stroke="var(--brand-success)" strokeWidth={1.5} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full grid place-items-center text-[var(--text-muted)] text-sm">No data yet</div>
            )}
          </div>
        </div>

        <div className="rounded-xl border border-[var(--border)] bg-[var(--bg)] p-6">
          <div className="flex items-center gap-2 mb-4">
            <Building2 size={16} className="brand-text" />
            <div className="font-display font-semibold">Occupancy</div>
          </div>
          {data?.occupancy ? (
            <div>
              <div className="font-display text-4xl font-semibold mono brand-text">{data.occupancy.rate}%</div>
              <div className="text-sm text-[var(--text-muted)] mt-1">
                {data.occupancy.occupied} occupied · {data.occupancy.vacant} vacant
              </div>
              <div className="mt-5 h-3 rounded-full bg-[var(--surface-2)] overflow-hidden">
                <div className="h-full brand-bg" style={{ width: `${data.occupancy.rate}%` }} />
              </div>
            </div>
          ) : null}
        </div>
      </div>

      <div className="grid lg:grid-cols-2 gap-5">
        <div className="rounded-xl border border-[var(--border)] bg-[var(--bg)] p-6">
          <div className="flex items-center gap-2 mb-4">
            <PieIcon size={16} className="brand-text" />
            <div className="font-display font-semibold">Expense mix</div>
          </div>
          {data?.expense_mix?.length ? (
            <div className="grid grid-cols-2 gap-4">
              <div className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={data.expense_mix} dataKey="amount" nameKey="category" outerRadius={80}>
                      {data.expense_mix.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                    </Pie>
                    <Tooltip formatter={(v) => formatCurrency(v, brand?.currency)} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="space-y-2 self-center">
                {data.expense_mix.slice(0, 6).map((c, i) => (
                  <div key={c.category} className="flex items-center gap-2 text-xs">
                    <span className="w-3 h-3 rounded" style={{ background: COLORS[i % COLORS.length] }} />
                    <span className="flex-1 truncate">{c.category}</span>
                    <span className="mono font-medium">{formatCurrency(c.amount, brand?.currency)}</span>
                  </div>
                ))}
              </div>
            </div>
          ) : <div className="text-sm text-[var(--text-muted)]">No expenses recorded yet.</div>}
        </div>

        <div className="rounded-xl border border-[var(--border)] bg-[var(--bg)] p-6">
          <div className="font-display font-semibold mb-4">Net cash flow</div>
          {data?.trends?.length ? (
            <ResponsiveContainer width="100%" height={224}>
              <BarChart data={data.trends}>
                <XAxis dataKey="month" stroke="#9AA3AE" fontSize={12} tickLine={false} />
                <YAxis stroke="#9AA3AE" fontSize={12} tickLine={false} />
                <Tooltip formatter={(v) => formatCurrency(v, brand?.currency)} />
                <Bar dataKey="net" fill="var(--brand-primary)" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          ) : <div className="text-sm text-[var(--text-muted)]">No data yet.</div>}
        </div>
      </div>
    </div>
  );
}
