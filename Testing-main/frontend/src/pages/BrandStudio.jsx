import React, { useEffect, useState } from "react";
import { useBrand } from "@/contexts/BrandContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { Building2 } from "lucide-react";

const TEXT_FIELDS = [
  { key: "company_name", label: "Company / Brand Name" },
  { key: "short_name", label: "Sidebar Short Name" },
  { key: "legal_suffix", label: "Legal Suffix" },
  { key: "tagline", label: "Tagline" },
  { key: "login_title", label: "Login Title" },
  { key: "login_subtitle", label: "Login Subtitle" },
  { key: "dashboard_title", label: "Dashboard Hero Title" },
  { key: "support_email", label: "Support Email" },
  { key: "support_phone", label: "Support Phone" },
  { key: "currency", label: "Currency Code (e.g. PGK, USD)" },
  { key: "logo_url", label: "Logo URL" },
  { key: "hero_banner_url", label: "Hero Banner URL" },
];

const PALETTE_KEYS = [
  ["primary", "Primary"],
  ["primary_hover", "Primary Hover"],
  ["accent", "Accent"],
  ["success", "Success"],
  ["warning", "Warning"],
  ["danger", "Danger"],
];

const SELECTS = [
  { key: "visual_style", label: "Visual Style", options: ["modern", "editorial", "studio"] },
  { key: "card_style", label: "Card Style", options: ["soft", "flat"] },
  { key: "image_style", label: "Image Style", options: ["rounded", "square", "portrait"] },
  { key: "theme", label: "Theme", options: ["day", "night"] },
];

export default function BrandStudio() {
  const { brand, saveBrand } = useBrand();
  const [form, setForm] = useState(brand || {});
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (brand) setForm(brand);
  }, [brand]);

  const save = async () => {
    setBusy(true);
    try {
      await saveBrand(form);
      toast.success("Brand updated");
    } catch (e) {
      toast.error("Save failed");
    } finally {
      setBusy(false);
    }
  };

  const setField = (k, v) => setForm({ ...form, [k]: v });
  const setPalette = (k, v) => setForm({ ...form, palette: { ...(form.palette || {}), [k]: v } });

  return (
    <div className="space-y-6" data-testid="brand-studio">
      <div className="flex items-end justify-between flex-wrap gap-3">
        <div>
          <h2 className="section-title">Brand Studio</h2>
          <div className="text-sm text-[var(--text-muted)] mt-1">Fully customise your white-label workspace.</div>
        </div>
        <Button onClick={save} disabled={busy} className="brand-btn" data-testid="brand-save">
          {busy ? "Saving…" : "Save Brand"}
        </Button>
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        <div className="space-y-6">
          <div className="rounded-xl border border-[var(--border)] bg-[var(--bg)] p-6">
            <div className="font-display font-semibold mb-4">Brand identity</div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {TEXT_FIELDS.map((f) => (
                <div key={f.key} className={f.key === "tagline" ? "md:col-span-2" : ""}>
                  <Label className="text-xs">{f.label}</Label>
                  <Input
                    value={form[f.key] ?? ""}
                    onChange={(e) => setField(f.key, e.target.value)}
                    data-testid={`brand-input-${f.key}`}
                  />
                </div>
              ))}
              <div className="md:col-span-2">
                <Label className="text-xs">Login Message</Label>
                <Textarea
                  rows={2}
                  value={form.login_message ?? ""}
                  onChange={(e) => setField("login_message", e.target.value)}
                  data-testid="brand-input-login_message"
                />
              </div>
              <div className="md:col-span-2">
                <Label className="text-xs">Dashboard Subtitle</Label>
                <Textarea
                  rows={2}
                  value={form.dashboard_subtitle ?? ""}
                  onChange={(e) => setField("dashboard_subtitle", e.target.value)}
                  data-testid="brand-input-dashboard_subtitle"
                />
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-[var(--border)] bg-[var(--bg)] p-6">
            <div className="font-display font-semibold mb-4">Visual treatment</div>
            <div className="grid grid-cols-2 gap-4">
              {SELECTS.map((s) => (
                <div key={s.key}>
                  <Label className="text-xs">{s.label}</Label>
                  <select
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                    value={form[s.key] ?? s.options[0]}
                    onChange={(e) => setField(s.key, e.target.value)}
                    data-testid={`brand-select-${s.key}`}
                  >
                    {s.options.map((o) => <option key={o} value={o}>{o}</option>)}
                  </select>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-[var(--border)] bg-[var(--bg)] p-6">
            <div className="font-display font-semibold mb-4">Brand palette</div>
            <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
              {PALETTE_KEYS.map(([k, label]) => (
                <div key={k}>
                  <Label className="text-xs">{label}</Label>
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={form?.palette?.[k] || "#000000"}
                      onChange={(e) => setPalette(k, e.target.value)}
                      className="w-10 h-10 rounded border border-[var(--border)] cursor-pointer"
                      data-testid={`brand-color-${k}`}
                    />
                    <Input
                      value={form?.palette?.[k] || ""}
                      onChange={(e) => setPalette(k, e.target.value)}
                      className="mono"
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="lg:sticky lg:top-24 lg:self-start space-y-4">
          <div className="rounded-xl overflow-hidden border border-[var(--border)]">
            <div className="hero-banner p-8 text-white">
              <div className="flex items-center gap-3">
                {form.logo_url ? (
                  <img src={form.logo_url} alt="logo" className="w-10 h-10 rounded-lg object-cover" />
                ) : (
                  <div className="w-10 h-10 rounded-lg grid place-items-center bg-white/20">
                    <Building2 size={18} />
                  </div>
                )}
                <div>
                  <div className="font-display font-semibold">{form.company_name || "Brand"}</div>
                  <div className="text-xs opacity-80">{form.legal_suffix || "Live preview"}</div>
                </div>
              </div>
              <div className="mt-6">
                <div className="text-[11px] uppercase tracking-widest opacity-80">{form.tagline || "Tagline preview"}</div>
                <div className="font-display text-2xl mt-1 font-semibold">{form.dashboard_title || "Portfolio command centre"}</div>
                <div className="text-sm opacity-85 mt-2">{form.dashboard_subtitle || "Subtitle preview"}</div>
              </div>
            </div>
            <div className="p-5 bg-[var(--bg)]">
              <div className="grid grid-cols-3 gap-2">
                {PALETTE_KEYS.map(([k]) => (
                  <div key={k} className="h-12 rounded" style={{ background: form?.palette?.[k] || "#fff", border: "1px solid var(--border)" }} title={k} />
                ))}
              </div>
              <div className="mt-4 text-xs text-[var(--text-muted)]">
                Support: <span className="mono">{form.support_email || "—"}</span> · <span className="mono">{form.support_phone || "—"}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
