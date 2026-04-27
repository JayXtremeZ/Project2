import React, { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { api } from "@/lib/api";
import { useBrand } from "@/contexts/BrandContext";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Printer, ArrowLeft } from "lucide-react";
import { formatCurrency, formatDate } from "@/lib/format";

/**
 * Generic printable view. URL: /app/print/:kind/:id
 * kind: receipt | invoice | rent | maintenance | document
 * For 'document' kind, fetches /api/documents/:id; for the others, fetches the
 * matching collection record.
 */
const KIND_TO_API = {
  receipt: "invoices",
  invoice: "invoices",
  rent: "rental_register",
  maintenance: "maintenance",
  document: "documents",
};

export default function PrintReceipt() {
  const { kind, id } = useParams();
  const navigate = useNavigate();
  const { brand } = useBrand();
  const { user } = useAuth();
  const [rec, setRec] = useState(null);
  const [err, setErr] = useState("");

  useEffect(() => {
    const path = KIND_TO_API[kind];
    if (!path) { setErr("Unknown document type"); return; }
    const url = path === "documents" ? `/documents/${id}` : `/${path}`;
    api.get(url).then((r) => {
      if (path === "documents") setRec(r.data);
      else setRec((Array.isArray(r.data) ? r.data : []).find((x) => x.id === id));
    }).catch(() => setErr("Failed to load"));
  }, [kind, id]);

  const headingByKind = {
    receipt: "Receipt",
    invoice: "Invoice",
    rent: "Rent Notice",
    maintenance: "Maintenance Job",
    document: "Document",
  };

  if (err) return <div className="p-8 text-sm text-red-600">{err}</div>;
  if (!rec) return <div className="p-8 text-sm text-[var(--text-muted)]">Loading…</div>;

  const ccy = brand?.currency || "PGK";
  const amount = rec.amount || rec.amount_paid || rec.rental_amount || rec.actual_cost || rec.fields?.amount || 0;
  const docNo = rec.doc_no || rec.id?.slice(0, 8).toUpperCase();

  return (
    <div className="min-h-screen bg-[var(--surface)]">
      <div className="no-print sticky top-0 bg-[var(--bg)] border-b border-[var(--border)] px-6 py-3 flex items-center justify-between" data-testid="print-toolbar">
        <Button variant="outline" size="sm" onClick={() => navigate(-1)} data-testid="print-back">
          <ArrowLeft size={14} className="mr-1.5" /> Back
        </Button>
        <Button className="brand-btn" size="sm" onClick={() => window.print()} data-testid="print-button">
          <Printer size={14} className="mr-1.5" /> Print
        </Button>
      </div>

      <div className="max-w-3xl mx-auto p-8 md:p-12 my-6 bg-white text-black rounded-lg shadow print-page" data-testid="print-document">
        <header className="flex items-start justify-between gap-6 mb-10 pb-6 border-b border-gray-200">
          <div className="flex items-center gap-4">
            {brand?.logo_url ? (
              <img src={brand.logo_url} alt="logo" className="w-14 h-14 rounded-lg object-cover" />
            ) : (
              <div className="w-14 h-14 rounded-lg grid place-items-center font-display font-bold text-white text-xl" style={{ background: brand?.palette?.primary || "#0A34D9" }}>
                {(brand?.short_name || "L")[0]}
              </div>
            )}
            <div>
              <div className="font-display text-2xl font-semibold">{brand?.company_name || "Workspace"}</div>
              {brand?.legal_suffix ? <div className="text-sm text-gray-600">{brand.legal_suffix}</div> : null}
              {brand?.support_email ? <div className="text-xs text-gray-600 mono mt-0.5">{brand.support_email}</div> : null}
              {brand?.support_phone ? <div className="text-xs text-gray-600 mono">{brand.support_phone}</div> : null}
            </div>
          </div>
          <div className="text-right">
            <div className="text-[11px] uppercase tracking-widest text-gray-500">{headingByKind[kind] || "Document"}</div>
            <div className="font-display text-3xl font-semibold mt-1">#{docNo}</div>
            <div className="text-xs text-gray-500 mt-1">{formatDate(rec.created_at || rec.issue_date || rec.invoice_date || rec.due_date)}</div>
          </div>
        </header>

        {kind === "document" ? (
          <div className="space-y-4">
            <Section label="Filename">{rec.filename}</Section>
            <Section label="Classification">{rec.classification} · confidence {Math.round((rec.confidence || 0) * 100)}%</Section>
            {rec.summary ? <Section label="AI Summary">{rec.summary}</Section> : null}
            {rec.linked_entity_name ? <Section label="Linked to">{rec.linked_entity_type} · {rec.linked_entity_name}</Section> : null}
            <div>
              <div className="text-[11px] uppercase tracking-widest text-gray-500 mb-2">Extracted fields</div>
              <table className="w-full text-sm border border-gray-200 rounded">
                <tbody>
                  {Object.entries(rec.fields || {}).filter(([, v]) => v !== "" && v !== 0 && v !== null).map(([k, v]) => (
                    <tr key={k} className="border-b last:border-0">
                      <td className="px-3 py-2 text-gray-500 capitalize w-1/3">{k.replace(/_/g, " ")}</td>
                      <td className="px-3 py-2 mono">{String(v)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-6 mb-8">
              <div>
                <div className="text-[11px] uppercase tracking-widest text-gray-500 mb-1">{kind === "rent" || kind === "receipt" ? "Tenant" : "Recipient"}</div>
                <div className="font-medium">{rec.tenant_name || rec.full_name || rec.assigned_to || "—"}</div>
                {rec.unit_id ? <div className="text-sm text-gray-600">Unit {rec.unit_id}</div> : null}
                {rec.property_id ? <div className="text-sm text-gray-600">Property {rec.property_id}</div> : null}
              </div>
              <div className="text-right">
                <div className="text-[11px] uppercase tracking-widest text-gray-500 mb-1">Status</div>
                <div className="font-medium uppercase tracking-wide">{rec.status || "—"}</div>
                {rec.due_date ? <div className="text-sm text-gray-600 mt-2">Due {formatDate(rec.due_date)}</div> : null}
                {rec.period ? <div className="text-sm text-gray-600">Period {rec.period}</div> : null}
              </div>
            </div>

            <table className="w-full text-sm border border-gray-200" data-testid="print-line-items">
              <thead className="bg-gray-50">
                <tr>
                  <th className="text-left px-4 py-2 border-b">Description</th>
                  <th className="text-right px-4 py-2 border-b">Amount</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td className="px-4 py-3">{rec.description || rec.notes || (kind === "rent" ? `Rent for period ${rec.period || ""}` : (kind === "invoice" ? `Invoice ${docNo}` : "Charge"))}</td>
                  <td className="px-4 py-3 mono text-right">{formatCurrency(amount, ccy)}</td>
                </tr>
                {rec.amount_paid && rec.rental_amount && rec.amount_paid !== rec.rental_amount ? (
                  <tr><td className="px-4 py-3 text-gray-600 italic">Amount Paid</td><td className="px-4 py-3 mono text-right">{formatCurrency(rec.amount_paid, ccy)}</td></tr>
                ) : null}
              </tbody>
              <tfoot>
                <tr className="bg-gray-50">
                  <td className="px-4 py-3 font-semibold">Total</td>
                  <td className="px-4 py-3 mono text-right font-semibold">{formatCurrency(amount, ccy)}</td>
                </tr>
              </tfoot>
            </table>

            {rec.receipt_no ? <div className="text-sm text-gray-600 mt-6">Receipt No: <span className="mono">{rec.receipt_no}</span></div> : null}
          </>
        )}

        <footer className="mt-10 pt-6 border-t border-gray-200 text-xs text-gray-500 flex justify-between">
          <span>Generated by {brand?.company_name || "Landlord OS"}</span>
          <span>Issued {formatDate(rec.created_at || new Date().toISOString())} · by {user?.name || user?.email}</span>
        </footer>
      </div>
    </div>
  );
}

const Section = ({ label, children }) => (
  <div>
    <div className="text-[11px] uppercase tracking-widest text-gray-500 mb-1">{label}</div>
    <div className="text-sm">{children}</div>
  </div>
);
