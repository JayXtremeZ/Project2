import React, { useState, useMemo } from "react";
import { Plus, Pencil, Trash2, Printer } from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import EmptyState from "@/components/EmptyState";

/**
 * Generic CRUD register component.
 * fields: [{ key, label, type ('text'|'number'|'date'|'select'|'textarea'), options?, currency?, width? }]
 */
export default function Register({
  title,
  rows,
  fields,
  emptyIcon,
  emptyTitle,
  onCreate,
  onUpdate,
  onDelete,
  testId = "register",
  renderRow,
  filters = null,
  toolbar = null,
  printKind = null,
}) {
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({});

  const startCreate = () => {
    const empty = {};
    fields.forEach((f) => (empty[f.key] = ""));
    setForm(empty);
    setEditing(null);
    setOpen(true);
  };
  const startEdit = (row) => {
    const f = {};
    fields.forEach((fl) => (f[fl.key] = row[fl.key] ?? ""));
    setForm(f);
    setEditing(row);
    setOpen(true);
  };

  const submit = async (e) => {
    e.preventDefault();
    const payload = { ...form };
    fields.forEach((f) => {
      if (f.type === "number") payload[f.key] = payload[f.key] === "" ? null : Number(payload[f.key]);
    });
    if (editing) await onUpdate(editing.id, payload);
    else await onCreate(payload);
    setOpen(false);
  };

  const cols = useMemo(() => fields.filter((f) => !f.hideInTable), [fields]);

  return (
    <div className="space-y-5" data-testid={testId}>
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <h2 className="section-title">{title}</h2>
        <div className="flex items-center gap-2">
          {toolbar}
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button onClick={startCreate} className="brand-btn" data-testid={`${testId}-add-btn`}>
                <Plus size={14} className="mr-1.5" /> Add
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-2xl">
              <DialogHeader>
                <DialogTitle>{editing ? "Edit" : "Add"} {title}</DialogTitle>
              </DialogHeader>
              <form onSubmit={submit} className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {fields.map((f) => (
                  <div key={f.key} className={f.full ? "md:col-span-2" : ""}>
                    <Label className="text-xs font-medium text-[var(--text-muted)]">{f.label}</Label>
                    {f.type === "textarea" ? (
                      <Textarea
                        rows={3}
                        value={form[f.key] ?? ""}
                        onChange={(e) => setForm({ ...form, [f.key]: e.target.value })}
                        data-testid={`${testId}-input-${f.key}`}
                      />
                    ) : f.type === "select" ? (
                      <select
                        className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                        value={form[f.key] ?? ""}
                        onChange={(e) => setForm({ ...form, [f.key]: e.target.value })}
                        data-testid={`${testId}-input-${f.key}`}
                      >
                        <option value="">— Select —</option>
                        {(f.options || []).map((o) => (
                          <option key={o} value={o}>{o}</option>
                        ))}
                      </select>
                    ) : (
                      <Input
                        type={f.type || "text"}
                        value={form[f.key] ?? ""}
                        onChange={(e) => setForm({ ...form, [f.key]: e.target.value })}
                        data-testid={`${testId}-input-${f.key}`}
                      />
                    )}
                  </div>
                ))}
                <DialogFooter className="md:col-span-2">
                  <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
                  <Button type="submit" className="brand-btn" data-testid={`${testId}-save-btn`}>
                    {editing ? "Update" : "Create"}
                  </Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      {filters}

      <div className="rounded-xl border border-[var(--border)] bg-[var(--bg)] overflow-hidden">
        {rows.length === 0 ? (
          <div className="p-6">
            <EmptyState icon={emptyIcon} title={emptyTitle || "No records yet"} hint="Click Add to create your first entry." />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="dt-table">
              <thead>
                <tr>
                  {cols.map((c) => (
                    <th key={c.key} className={c.numeric ? "text-right" : ""}>{c.label}</th>
                  ))}
                  <th className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.id}>
                    {renderRow ? renderRow(row, cols) : cols.map((c) => (
                      <td key={c.key} className={c.numeric ? "text-right mono" : ""}>
                        {row[c.key] ?? "—"}
                      </td>
                    ))}
                    <td className="text-right whitespace-nowrap">
                      {printKind ? (
                        <Link to={`/app/print/${printKind}/${row.id}`} className="inline-flex p-1.5 rounded-md hover:bg-[var(--surface-2)] mr-1" title="Print" data-testid={`${testId}-print-${row.id}`}>
                          <Printer size={14} />
                        </Link>
                      ) : null}
                      <button onClick={() => startEdit(row)} className="p-1.5 rounded-md hover:bg-[var(--surface-2)] mr-1" data-testid={`${testId}-edit-${row.id}`}>
                        <Pencil size={14} />
                      </button>
                      <button onClick={() => onDelete(row.id)} className="p-1.5 rounded-md hover:bg-[var(--surface-2)] text-red-600" data-testid={`${testId}-delete-${row.id}`}>
                        <Trash2 size={14} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
