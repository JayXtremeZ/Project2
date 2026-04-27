import React, { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Trash2, UserPlus, Shield } from "lucide-react";
import { toast } from "sonner";
import EmptyState from "@/components/EmptyState";
import { useAuth } from "@/contexts/AuthContext";

const ROLES = ["admin", "staff", "viewer"];

export default function Members() {
  const { user } = useAuth();
  const [items, setItems] = useState([]);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState("viewer");
  const [busy, setBusy] = useState(false);
  const isOwner = user?.role === "owner";

  const refresh = async () => {
    try {
      const { data } = await api.get("/members");
      setItems(Array.isArray(data) ? data : []);
    } catch (e) {
      if (e.response?.status === 403) {
        setItems([]);
      } else {
        toast.error("Failed to load members");
      }
    }
  };
  useEffect(() => { refresh(); }, []);

  const invite = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const { data } = await api.post("/members", { email: email.trim().toLowerCase(), role });
      setItems((p) => [...p, data]);
      setEmail("");
      setRole("viewer");
      toast.success(`Invited ${data.user_email}`);
    } catch (err) {
      toast.error(err.response?.data?.detail || "Invite failed");
    } finally {
      setBusy(false);
    }
  };

  const updateRole = async (m, newRole) => {
    try {
      const { data } = await api.put(`/members/${m.id}`, { role: newRole });
      setItems((p) => p.map((x) => (x.id === m.id ? data : x)));
      toast.success("Role updated");
    } catch {
      toast.error("Update failed");
    }
  };

  const remove = async (m) => {
    try {
      await api.delete(`/members/${m.id}`);
      setItems((p) => p.filter((x) => x.id !== m.id));
      toast.success("Removed");
    } catch {
      toast.error("Remove failed");
    }
  };

  if (!isOwner) {
    return (
      <div className="space-y-5" data-testid="members-page">
        <h2 className="section-title">Members</h2>
        <EmptyState icon={Shield} title="Owner-only area" hint="Only the workspace owner can manage members." />
      </div>
    );
  }

  return (
    <div className="space-y-5" data-testid="members-page">
      <div>
        <h2 className="section-title">Members & Roles</h2>
        <div className="text-sm text-[var(--text-muted)] mt-1">Invite staff by email and assign access. Members will inherit the assigned role next time they sign in.</div>
      </div>

      <form onSubmit={invite} className="rounded-xl border border-[var(--border)] bg-[var(--bg)] p-5 grid md:grid-cols-[1fr_auto_auto] gap-3 items-end" data-testid="members-invite-form">
        <div>
          <Label className="text-xs">Email</Label>
          <Input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="staff@example.com" data-testid="member-email" />
        </div>
        <div>
          <Label className="text-xs">Role</Label>
          <select className="flex h-10 rounded-md border border-input bg-background px-3 text-sm" value={role} onChange={(e) => setRole(e.target.value)} data-testid="member-role">
            {ROLES.map((r) => <option key={r} value={r}>{r}</option>)}
          </select>
        </div>
        <Button type="submit" className="brand-btn" disabled={busy} data-testid="member-invite-btn">
          <UserPlus size={14} className="mr-1.5" /> Invite
        </Button>
      </form>

      <div className="rounded-xl border border-[var(--border)] bg-[var(--bg)] overflow-hidden">
        {items.length === 0 ? (
          <div className="p-6"><EmptyState icon={Shield} title="No members yet" hint="Invite your team using the form above." /></div>
        ) : (
          <div className="overflow-x-auto">
            <table className="dt-table">
              <thead>
                <tr><th>Email</th><th>Role</th><th>Status</th><th>Invited</th><th className="text-right">Actions</th></tr>
              </thead>
              <tbody>
                {items.map((m) => (
                  <tr key={m.id} data-testid={`member-row-${m.id}`}>
                    <td>{m.user_email}</td>
                    <td>
                      <select value={m.role} onChange={(e) => updateRole(m, e.target.value)} className="text-xs h-8 px-2 rounded border border-[var(--border)] bg-[var(--bg)]">
                        {ROLES.map((r) => <option key={r} value={r}>{r}</option>)}
                      </select>
                    </td>
                    <td className="capitalize">{m.status}</td>
                    <td className="text-xs text-[var(--text-muted)]">{m.created_at?.slice(0, 10)}</td>
                    <td className="text-right">
                      <button onClick={() => remove(m)} className="p-1.5 rounded hover:bg-[var(--surface-2)] text-red-600" title="Remove">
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

      <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5 text-xs text-[var(--text-muted)]">
        <strong className="text-[var(--text)] block mb-1">Role permissions</strong>
        <ul className="space-y-1 list-disc ml-5">
          <li><strong className="text-[var(--text)]">Owner</strong> — full access; manages members + brand</li>
          <li><strong className="text-[var(--text)]">Admin</strong> — full data CRUD + brand updates</li>
          <li><strong className="text-[var(--text)]">Staff</strong> — full data CRUD, no brand/member changes</li>
          <li><strong className="text-[var(--text)]">Viewer</strong> — read-only access</li>
        </ul>
      </div>
    </div>
  );
}
