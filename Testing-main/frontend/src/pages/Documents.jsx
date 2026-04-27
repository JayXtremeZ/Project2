import React, { useEffect, useState } from "react";
import { api } from "@/lib/api";
import useResource from "@/hooks/useResource";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog, DialogTrigger, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import { Upload, FileText, Tag, Trash2, RefreshCw, Sparkles, Eye, Printer, Link as LinkIcon } from "lucide-react";
import { Link } from "react-router-dom";
import { formatDate } from "@/lib/format";
import EmptyState from "@/components/EmptyState";

const CATEGORIES = ["Receipt", "Invoice", "Tenant Info", "Property Info", "Maintenance", "Unknown"];

const badgeColor = (cls) => ({
  "Receipt": "bg-emerald-100 text-emerald-800",
  "Invoice": "bg-amber-100 text-amber-800",
  "Tenant Info": "bg-blue-100 text-blue-800",
  "Property Info": "bg-purple-100 text-purple-800",
  "Maintenance": "bg-red-100 text-red-800",
  "Unknown": "bg-gray-100 text-gray-700",
}[cls] || "bg-gray-100 text-gray-700");

export default function Documents() {
  const [items, setItems] = useState([]);
  const [busy, setBusy] = useState(false);
  const [details, setDetails] = useState(null);

  const refresh = async () => {
    try {
      const { data } = await api.get("/documents");
      setItems(Array.isArray(data) ? data : []);
    } catch {
      toast.error("Failed to load documents");
    }
  };
  useEffect(() => { refresh(); }, []);

  const onUpload = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setBusy(true);
    const fd = new FormData();
    fd.append("file", file);
    try {
      const { data } = await api.post("/documents/upload?classify=true", fd, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      setItems((p) => [data, ...p]);
      toast.success(`Uploaded — auto-classified as ${data.classification}`);
    } catch (err) {
      toast.error(err.response?.data?.detail || "Upload failed");
    } finally {
      setBusy(false);
    }
  };

  const reclassify = async (doc, classification) => {
    try {
      const { data } = await api.put(`/documents/${doc.id}`, { classification });
      setItems((p) => p.map((x) => (x.id === doc.id ? data : x)));
      toast.success("Reclassified");
    } catch {
      toast.error("Update failed");
    }
  };

  const remove = async (doc) => {
    try {
      await api.delete(`/documents/${doc.id}`);
      setItems((p) => p.filter((x) => x.id !== doc.id));
      toast.success("Deleted");
    } catch {
      toast.error("Delete failed");
    }
  };

  return (
    <div className="space-y-5" data-testid="documents-page">
      <div className="flex items-end justify-between flex-wrap gap-3">
        <div>
          <h2 className="section-title">Documents</h2>
          <div className="text-sm text-[var(--text-muted)] mt-1">
            Upload PDFs, images or text. Claude Sonnet auto-classifies and extracts structured data.
          </div>
        </div>
        <label className="brand-btn rounded-md px-4 py-2 text-sm font-medium cursor-pointer flex items-center gap-2" data-testid="documents-upload-btn">
          <Upload size={14} />
          {busy ? "Uploading…" : "Upload Document"}
          <input
            type="file"
            accept=".pdf,.txt,.png,.jpg,.jpeg,.webp"
            onChange={onUpload}
            className="hidden"
            disabled={busy}
            data-testid="documents-upload-input"
          />
        </label>
      </div>

      {items.length === 0 ? (
        <EmptyState icon={FileText} title="No documents yet" hint="Upload your first receipt, invoice, or lease — it will be auto-classified." />
      ) : (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
          {items.map((d) => (
            <div key={d.id} className="rounded-xl border border-[var(--border)] bg-[var(--bg)] p-5 fade-in" data-testid={`doc-card-${d.id}`}>
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="font-display font-semibold truncate">{d.filename}</div>
                  <div className="text-xs text-[var(--text-muted)] mt-1">{formatDate(d.created_at)} · {(d.size/1024).toFixed(0)} KB</div>
                </div>
                <span className={`text-[10px] uppercase tracking-widest font-bold px-2 py-1 rounded-full ${badgeColor(d.classification)}`}>
                  {d.classification}
                </span>
              </div>
              {d.summary ? <div className="text-xs mt-3 text-[var(--text-muted)] line-clamp-2 flex items-start gap-1.5"><Sparkles size={12} className="mt-0.5 shrink-0" />{d.summary}</div> : null}
              <div className="grid grid-cols-2 gap-2 mt-4 text-xs">
                {d.fields?.party_name ? <Field k="Party" v={d.fields.party_name} /> : null}
                {d.fields?.amount ? <Field k="Amount" v={`${d.fields.currency || ""} ${d.fields.amount}`} /> : null}
                {d.fields?.date ? <Field k="Date" v={d.fields.date} /> : null}
                {d.fields?.address ? <Field k="Address" v={d.fields.address} /> : null}
              </div>
              <div className="flex items-center gap-2 mt-4 pt-3 border-t border-[var(--border)]">
                <select
                  value={d.classification}
                  onChange={(e) => reclassify(d, e.target.value)}
                  className="text-xs flex-1 h-8 rounded border border-[var(--border)] px-2 bg-[var(--bg)]"
                  data-testid={`doc-reclassify-${d.id}`}
                >
                  {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
                {d.linked_entity_name ? (
                  <span className="text-[10px] px-1.5 py-1 rounded bg-emerald-50 text-emerald-700 flex items-center gap-1" title={`Linked to ${d.linked_entity_type}: ${d.linked_entity_name}`}>
                    <LinkIcon size={10} />{d.linked_entity_name.split(" ")[0]}
                  </span>
                ) : null}
                <Link to={`/app/print/document/${d.id}`} className="p-1.5 rounded hover:bg-[var(--surface-2)]" title="Print" data-testid={`doc-print-${d.id}`}>
                  <Printer size={14} />
                </Link>
                <button onClick={() => setDetails(d)} className="p-1.5 rounded hover:bg-[var(--surface-2)]" title="View" data-testid={`doc-view-${d.id}`}>
                  <Eye size={14} />
                </button>
                <button onClick={() => remove(d)} className="p-1.5 rounded hover:bg-[var(--surface-2)] text-red-600" title="Delete" data-testid={`doc-delete-${d.id}`}>
                  <Trash2 size={14} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <Dialog open={!!details} onOpenChange={() => setDetails(null)}>
        <DialogContent className="max-w-2xl">
          {details ? (
            <>
              <DialogHeader>
                <DialogTitle>{details.filename}</DialogTitle>
              </DialogHeader>
              <div className="space-y-3 text-sm">
                <div><span className="text-[var(--text-muted)]">Classification:</span> <span className={`px-2 py-0.5 rounded ${badgeColor(details.classification)}`}>{details.classification}</span> <span className="text-xs text-[var(--text-muted)]">· confidence {(details.confidence*100).toFixed(0)}%</span></div>
                {details.summary ? <div className="text-sm"><span className="text-[var(--text-muted)]">Summary:</span> {details.summary}</div> : null}
                <div>
                  <div className="text-xs uppercase tracking-widest text-[var(--text-muted)] mb-2">Extracted fields</div>
                  <pre className="text-xs bg-[var(--surface)] rounded p-3 overflow-x-auto">{JSON.stringify(details.fields || {}, null, 2)}</pre>
                </div>
              </div>
            </>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}

const Field = ({ k, v }) => (
  <div>
    <div className="text-[10px] uppercase tracking-widest text-[var(--text-muted)]">{k}</div>
    <div className="font-medium truncate">{v}</div>
  </div>
);
