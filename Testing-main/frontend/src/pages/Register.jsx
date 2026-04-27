import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Building2 } from "lucide-react";
import { toast } from "sonner";

export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: "", email: "", password: "", company_name: "" });
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    const r = await register(form);
    setBusy(false);
    if (r.ok) {
      toast.success("Workspace created");
      navigate("/app");
    } else {
      toast.error(r.error);
    }
  };

  return (
    <div className="min-h-screen grid lg:grid-cols-2" data-testid="register-page">
      <div className="hidden lg:flex flex-col justify-between p-12 hero-banner">
        <div className="flex items-center gap-3 text-white">
          <div className="w-10 h-10 rounded-lg bg-white/15 grid place-items-center backdrop-blur">
            <Building2 size={18} />
          </div>
          <div>
            <div className="font-display font-semibold">Landlord OS</div>
            <div className="text-xs opacity-80">White-label property platform</div>
          </div>
        </div>
        <div className="text-white max-w-md">
          <div className="text-[11px] uppercase tracking-widest opacity-80 mb-3">Set up your workspace</div>
          <h1 className="font-display text-4xl font-semibold leading-tight">
            Each client gets their own branded portfolio command centre.
          </h1>
          <p className="text-sm opacity-85 mt-4 leading-relaxed">
            Customise logo, colours, hero banner, login text and admin profile — fully isolated from every other tenant.
          </p>
        </div>
        <div className="text-xs text-white/70">© Landlord OS</div>
      </div>

      <div className="flex items-center justify-center p-6 lg:p-12">
        <form onSubmit={submit} className="w-full max-w-sm space-y-4" data-testid="register-form">
          <div>
            <div className="font-display text-2xl font-semibold">Create your workspace</div>
            <div className="text-sm text-[var(--text-muted)] mt-1">Start managing your portfolio in minutes.</div>
          </div>
          <div className="space-y-3">
            <div>
              <Label className="text-xs">Full name</Label>
              <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required data-testid="register-name" />
            </div>
            <div>
              <Label className="text-xs">Company / brand name</Label>
              <Input value={form.company_name} onChange={(e) => setForm({ ...form, company_name: e.target.value })} placeholder="My Properties Ltd" data-testid="register-company" />
            </div>
            <div>
              <Label className="text-xs">Email</Label>
              <Input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required data-testid="register-email" />
            </div>
            <div>
              <Label className="text-xs">Password</Label>
              <Input type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} required minLength={6} data-testid="register-password" />
            </div>
          </div>
          <Button type="submit" className="w-full brand-btn" disabled={busy} data-testid="register-submit-button">
            {busy ? "Creating…" : "Create workspace"}
          </Button>
          <div className="text-center text-sm text-[var(--text-muted)]">
            Already have an account? <Link to="/login" className="brand-text font-medium" data-testid="register-go-login">Sign in</Link>
          </div>
        </form>
      </div>
    </div>
  );
}
