import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Building2 } from "lucide-react";
import { toast } from "sonner";

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    const r = await login(email, password);
    setBusy(false);
    if (r.ok) {
      toast.success("Welcome back");
      navigate("/app");
    } else {
      toast.error(r.error);
    }
  };

  return (
    <div className="min-h-screen grid lg:grid-cols-2" data-testid="login-page">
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
          <div className="text-[11px] uppercase tracking-widest opacity-80 mb-3">Portfolio command centre</div>
          <h1 className="font-display text-4xl lg:text-5xl font-semibold leading-tight">
            One workspace for properties, tenants, rent and compliance.
          </h1>
          <p className="text-sm opacity-85 mt-4 leading-relaxed">
            Run leasing, maintenance, utilities, and finance from a single branded control room — fully white-labelled to your business.
          </p>
        </div>
        <div className="text-xs text-white/70">© Landlord OS · Built for landlords</div>
      </div>

      <div className="flex items-center justify-center p-6 lg:p-12">
        <form onSubmit={submit} className="w-full max-w-sm space-y-5" data-testid="login-form">
          <div>
            <div className="font-display text-2xl font-semibold">Sign in</div>
            <div className="text-sm text-[var(--text-muted)] mt-1">Welcome back. Enter your credentials.</div>
          </div>
          <div className="space-y-3">
            <div>
              <Label htmlFor="login-email" className="text-xs">Email</Label>
              <Input id="login-email" data-testid="login-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" />
            </div>
            <div>
              <Label htmlFor="login-password" className="text-xs">Password</Label>
              <Input id="login-password" data-testid="login-password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} required autoComplete="current-password" />
            </div>
          </div>
          <Button type="submit" className="w-full brand-btn" disabled={busy} data-testid="login-submit-button">
            {busy ? "Signing in…" : "Enter Workspace"}
          </Button>

          <div className="relative my-1">
            <div className="absolute inset-0 flex items-center"><div className="w-full border-t border-[var(--border)]" /></div>
            <div className="relative flex justify-center text-[11px] uppercase tracking-widest">
              <span className="bg-[var(--bg)] px-3 text-[var(--text-muted)]">or</span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              // REMINDER: DO NOT HARDCODE THE URL, OR ADD ANY FALLBACKS OR REDIRECT URLS, THIS BREAKS THE AUTH
              const redirectUrl = window.location.origin + '/auth/callback';
              window.location.href = `https://auth.emergentagent.com/?redirect=${encodeURIComponent(redirectUrl)}`;
            }}
            className="w-full h-10 rounded-md border border-[var(--border)] bg-[var(--bg)] hover:bg-[var(--surface)] text-sm font-medium flex items-center justify-center gap-2"
            data-testid="login-google-button"
          >
            <svg width="16" height="16" viewBox="0 0 24 24"><path fill="#EA4335" d="M5.27 9.764A7.077 7.077 0 0 1 12 4.91c1.92 0 3.654.692 5.018 1.823L20.41 3.5C18.34 1.78 15.476.5 12 .5 6.7.5 2.187 3.6.16 8l4.075 3.05c.973-2.91 3.7-5.05 7.044-5.05" /><path fill="#34A853" d="M23.49 12.275c0-.852-.078-1.628-.224-2.395H12v4.275h6.466c-.275 1.5-1.106 2.776-2.366 3.625l3.875 2.99c2.29-2.114 3.515-5.226 3.515-8.495"/><path fill="#FBBC05" d="M5.255 14.495a7.115 7.115 0 0 1-.371-2.245c0-.78.13-1.535.36-2.245L1.17 6.95C.42 8.55 0 10.225 0 12.25c0 2.025.42 3.7 1.17 5.3z"/><path fill="#4285F4" d="M12 24c3.475 0 6.34-1.15 8.453-3.13l-3.875-2.99c-1.05.7-2.4 1.12-4.578 1.12-3.344 0-6.07-2.14-7.045-5.05L.16 16c2.027 4.4 6.54 8 11.84 8z"/></svg>
            Continue with Google
          </button>

          <div className="text-center text-sm text-[var(--text-muted)]">
            New here? <Link to="/register" className="brand-text font-medium" data-testid="login-go-register">Create account</Link>
          </div>
          <div className="text-[11px] text-center text-[var(--text-muted)] border-t border-[var(--border)] pt-4">
            Demo: <span className="mono">admin@landlord.app</span> / <span className="mono">admin123</span>
          </div>
        </form>
      </div>
    </div>
  );
}
