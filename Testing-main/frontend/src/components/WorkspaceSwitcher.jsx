import React, { useState, useRef, useEffect } from "react";
import { useWorkspace } from "@/contexts/WorkspaceContext";
import { ChevronsUpDown, Check, Building2 } from "lucide-react";

export default function WorkspaceSwitcher() {
  const { workspaces, active, switchWorkspace } = useWorkspace();
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    const onDoc = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, []);

  if (!workspaces || workspaces.length === 0) return null;
  if (workspaces.length === 1 && active) {
    return (
      <div className="hidden md:flex items-center gap-2 px-3 py-1.5 text-xs border border-[var(--border)] rounded-lg bg-[var(--surface)]" data-testid="workspace-single">
        <Building2 size={12} />
        <span className="font-medium truncate max-w-[160px]">{active.name}</span>
        <span className="px-1.5 py-0.5 rounded bg-[var(--bg)] uppercase tracking-wider text-[10px] brand-text font-semibold">{active.role}</span>
      </div>
    );
  }
  return (
    <div className="relative" ref={ref} data-testid="workspace-switcher">
      <button
        onClick={() => setOpen((v) => !v)}
        className="flex items-center gap-2 px-3 py-1.5 text-xs border border-[var(--border)] rounded-lg hover:bg-[var(--surface)]"
        data-testid="workspace-switcher-btn"
      >
        <Building2 size={12} />
        <span className="font-medium truncate max-w-[160px]">{active?.name || "Workspace"}</span>
        <span className="px-1.5 py-0.5 rounded bg-[var(--surface-2)] uppercase tracking-wider text-[10px] brand-text font-semibold">{active?.role}</span>
        <ChevronsUpDown size={12} className="opacity-60" />
      </button>
      {open ? (
        <div className="absolute right-0 mt-2 w-72 bg-[var(--bg)] border border-[var(--border)] rounded-xl shadow-xl overflow-hidden z-50">
          <div className="px-3 py-2 text-[10px] uppercase tracking-widest text-[var(--text-muted)] border-b border-[var(--border)]">Switch workspace</div>
          <div className="max-h-72 overflow-y-auto">
            {workspaces.map((w) => (
              <button
                key={w.workspace_id}
                onClick={() => { switchWorkspace(w.workspace_id); setOpen(false); }}
                className="w-full text-left px-3 py-2.5 text-sm hover:bg-[var(--surface)] flex items-center gap-2"
                data-testid={`workspace-option-${w.workspace_id}`}
              >
                <Building2 size={14} />
                <div className="flex-1 min-w-0">
                  <div className="font-medium truncate">{w.name}</div>
                  <div className="text-[11px] text-[var(--text-muted)] uppercase tracking-wider">{w.role}</div>
                </div>
                {active?.workspace_id === w.workspace_id ? <Check size={14} className="brand-text" /> : null}
              </button>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}
