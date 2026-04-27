import React, { useEffect, useRef, useState } from "react";
import { Bell, CheckCheck, Trash2 } from "lucide-react";
import { api } from "@/lib/api";
import { formatDate } from "@/lib/format";
import { toast } from "sonner";

const KIND_COLORS = {
  "rent.overdue": "bg-red-100 text-red-800",
  "rent.due_soon": "bg-amber-100 text-amber-800",
  "document.uploaded": "bg-blue-100 text-blue-800",
  "document.imported": "bg-purple-100 text-purple-800",
};

export default function NotificationBell() {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState([]);
  const [unread, setUnread] = useState(0);
  const ref = useRef(null);

  const refresh = async () => {
    try {
      const [{ data: list }, { data: c }] = await Promise.all([
        api.get("/notifications"),
        api.get("/notifications/unread-count"),
      ]);
      setItems(Array.isArray(list) ? list : []);
      setUnread(c?.count || 0);
    } catch {}
  };

  useEffect(() => {
    refresh();
    const t = setInterval(refresh, 60000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    const onDoc = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, []);

  const markAll = async () => {
    try {
      await api.post("/notifications/mark-all-read");
      setItems((p) => p.map((n) => ({ ...n, read: true })));
      setUnread(0);
      toast.success("All marked as read");
    } catch {
      toast.error("Failed");
    }
  };

  const remove = async (n) => {
    try {
      await api.delete(`/notifications/${n.id}`);
      setItems((p) => p.filter((x) => x.id !== n.id));
      if (!n.read) setUnread((u) => Math.max(0, u - 1));
    } catch {}
  };

  const scan = async () => {
    try {
      const { data } = await api.post("/notifications/scan-rent-due");
      toast.success(`Generated ${data.created} notification(s)`);
      refresh();
    } catch {
      toast.error("Scan failed");
    }
  };

  return (
    <div className="relative" ref={ref} data-testid="notification-bell">
      <button
        onClick={() => setOpen((v) => !v)}
        className="relative p-2 rounded-lg border border-[var(--border)] hover:bg-[var(--surface)]"
        data-testid="notification-bell-btn"
        title="Notifications"
      >
        <Bell size={14} />
        {unread > 0 ? (
          <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-red-500 text-white text-[10px] font-bold grid place-items-center" data-testid="notification-bell-badge">
            {unread > 9 ? "9+" : unread}
          </span>
        ) : null}
      </button>
      {open ? (
        <div className="absolute right-0 mt-2 w-96 max-w-[92vw] bg-[var(--bg)] border border-[var(--border)] rounded-xl shadow-xl overflow-hidden z-50">
          <div className="px-4 py-3 border-b border-[var(--border)] flex items-center justify-between">
            <div className="font-display text-sm font-semibold">Notifications</div>
            <div className="flex items-center gap-2">
              <button onClick={scan} className="text-[11px] text-[var(--text-muted)] hover:text-[var(--text)]" data-testid="notification-scan">Scan rent due</button>
              <button onClick={markAll} className="text-[11px] text-[var(--text-muted)] hover:text-[var(--text)] flex items-center gap-1" data-testid="notification-markall">
                <CheckCheck size={11} /> Mark all
              </button>
            </div>
          </div>
          <div className="max-h-96 overflow-y-auto">
            {items.length === 0 ? (
              <div className="px-4 py-12 text-center text-sm text-[var(--text-muted)]">All caught up.</div>
            ) : (
              items.map((n) => (
                <div key={n.id} className={`px-4 py-3 border-b border-[var(--border)] last:border-0 ${n.read ? "" : "bg-[var(--surface)]"}`} data-testid={`notification-${n.id}`}>
                  <div className="flex items-start gap-2">
                    <span className={`text-[10px] uppercase tracking-widest font-bold px-2 py-0.5 rounded ${KIND_COLORS[n.kind] || "bg-gray-100 text-gray-700"}`}>
                      {n.kind.split(".")[0]}
                    </span>
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-medium truncate">{n.title}</div>
                      {n.body ? <div className="text-xs text-[var(--text-muted)] mt-0.5">{n.body}</div> : null}
                      <div className="text-[10px] text-[var(--text-muted)] mt-1">{formatDate(n.created_at)}</div>
                    </div>
                    <button onClick={() => remove(n)} className="p-1 rounded hover:bg-[var(--surface-2)] text-[var(--text-muted)]">
                      <Trash2 size={12} />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}
