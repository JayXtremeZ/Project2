import React, { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { api } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { Cloud, RefreshCw, Download, Search, FileText, Unplug } from "lucide-react";
import { formatDate } from "@/lib/format";

export default function Settings() {
  const [params, setParams] = useSearchParams();
  const [status, setStatus] = useState({ configured: false, connected: false, redirect_uri: "" });
  const [files, setFiles] = useState([]);
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState(false);

  const refresh = async () => {
    try {
      const { data } = await api.get("/drive/status");
      setStatus(data);
      if (data.connected) loadFiles();
    } catch {}
  };
  useEffect(() => { refresh(); }, []);

  useEffect(() => {
    if (params.get("drive") === "connected") {
      toast.success("Google Drive connected");
      params.delete("drive");
      setParams(params, { replace: true });
      refresh();
    }
  }, [params, setParams]);

  const loadFiles = async (search = "") => {
    setBusy(true);
    try {
      const { data } = await api.get("/drive/files", { params: search ? { q: search } : {} });
      setFiles(data.files || []);
    } catch (e) {
      toast.error(e.response?.data?.detail || "Failed to list files");
    } finally {
      setBusy(false);
    }
  };

  const connect = async () => {
    try {
      const { data } = await api.get("/drive/connect");
      window.location.href = data.authorization_url;
    } catch (e) {
      toast.error(e.response?.data?.detail || "Cannot start Google connect");
    }
  };

  const disconnect = async () => {
    await api.post("/drive/disconnect");
    setStatus((s) => ({ ...s, connected: false }));
    setFiles([]);
    toast.success("Disconnected");
  };

  const importFile = async (f) => {
    setBusy(true);
    try {
      const { data } = await api.post(`/drive/import/${encodeURIComponent(f.id)}?classify=true`);
      toast.success(`Imported · classified as ${data.classification}`);
    } catch (e) {
      toast.error(e.response?.data?.detail || "Import failed");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6" data-testid="settings-page">
      <div>
        <h2 className="section-title">Settings & Integrations</h2>
        <div className="text-sm text-[var(--text-muted)] mt-1">Connect external services and manage workspace integrations.</div>
      </div>

      <div className="rounded-xl border border-[var(--border)] bg-[var(--bg)] p-6 space-y-4" data-testid="drive-card">
        <div className="flex items-start justify-between gap-4 flex-wrap">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-lg grid place-items-center bg-[var(--surface-2)]"><Cloud size={18} /></div>
            <div>
              <div className="font-display font-semibold">Google Drive</div>
              <div className="text-sm text-[var(--text-muted)]">Browse files in your Drive and import them as Documents (auto-classified by AI).</div>
              {status.redirect_uri ? (
                <div className="text-[11px] mt-2 text-[var(--text-muted)]">Redirect URI: <span className="mono">{status.redirect_uri}</span></div>
              ) : null}
            </div>
          </div>
          <div>
            {!status.configured ? (
              <span className="text-xs px-3 py-1.5 rounded-full bg-amber-100 text-amber-800 font-medium">Setup pending</span>
            ) : !status.connected ? (
              <Button onClick={connect} className="brand-btn" data-testid="drive-connect-btn"><Cloud size={14} className="mr-1.5" /> Connect Google Drive</Button>
            ) : (
              <Button variant="outline" onClick={disconnect} data-testid="drive-disconnect-btn"><Unplug size={14} className="mr-1.5" /> Disconnect</Button>
            )}
          </div>
        </div>

        {!status.configured ? (
          <div className="text-xs text-[var(--text-muted)] bg-[var(--surface)] rounded-lg p-3">
            Google Drive is not yet configured. Add <span className="mono">GOOGLE_CLIENT_ID</span> and <span className="mono">GOOGLE_CLIENT_SECRET</span> to <span className="mono">/app/backend/.env</span> and add the redirect URI above as an authorised URI in Google Cloud Console.
          </div>
        ) : null}

        {status.connected ? (
          <div className="space-y-3 pt-2 border-t border-[var(--border)]">
            <div className="flex gap-2">
              <Input placeholder="Search by filename" value={q} onChange={(e) => setQ(e.target.value)} data-testid="drive-search" />
              <Button variant="outline" onClick={() => loadFiles(q)} disabled={busy} data-testid="drive-search-btn"><Search size={14} className="mr-1" /> Search</Button>
              <Button variant="outline" onClick={() => loadFiles()} disabled={busy} data-testid="drive-refresh-btn"><RefreshCw size={14} /></Button>
            </div>
            <div className="grid md:grid-cols-2 gap-3 max-h-[480px] overflow-y-auto">
              {files.length === 0 ? <div className="text-sm text-[var(--text-muted)] col-span-full">No files match.</div> : files.map((f) => (
                <div key={f.id} className="rounded-lg border border-[var(--border)] p-3 flex items-center gap-3" data-testid={`drive-file-${f.id}`}>
                  <div className="w-9 h-9 rounded grid place-items-center bg-[var(--surface)]"><FileText size={14} /></div>
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-medium truncate">{f.name}</div>
                    <div className="text-[11px] text-[var(--text-muted)]">{(f.mimeType || "").replace("application/", "")} · {formatDate(f.modifiedTime)}</div>
                  </div>
                  <Button size="sm" className="brand-btn" onClick={() => importFile(f)} disabled={busy} data-testid={`drive-import-${f.id}`}>
                    <Download size={12} className="mr-1" /> Import
                  </Button>
                </div>
              ))}
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
