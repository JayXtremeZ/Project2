import React from "react";

export default function EmptyState({ icon: Icon, title, hint, action }) {
  return (
    <div className="empty" data-testid="empty-state">
      {Icon ? <div className="mx-auto w-10 h-10 mb-3 grid place-items-center rounded-full bg-[var(--surface-2)]"><Icon size={18} /></div> : null}
      <div className="font-display text-base font-semibold text-[var(--text)]">{title}</div>
      {hint ? <div className="text-sm mt-1">{hint}</div> : null}
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}
