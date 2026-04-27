import React, { createContext, useContext, useEffect, useState, useCallback } from "react";
import { api } from "@/lib/api";
import { useAuth } from "@/contexts/AuthContext";

const DEFAULT_BRAND = {
  company_name: "My Properties",
  short_name: "MyProps",
  legal_suffix: "",
  tagline: "Landlord operations, leasing, compliance, and finance.",
  login_title: "My Properties",
  login_subtitle: "Administrator Access",
  login_message: "Sign in to manage your portfolio.",
  dashboard_title: "Portfolio command centre",
  dashboard_subtitle: "Monitor occupancy, rent, utilities, maintenance, and compliance.",
  support_email: "",
  support_phone: "",
  hero_banner_url: "",
  logo_url: "",
  currency: "PGK",
  visual_style: "modern",
  card_style: "soft",
  image_style: "rounded",
  theme: "day",
  palette: {
    primary: "#0A34D9",
    primary_hover: "#0827A3",
    accent: "#BC8C37",
    success: "#10B981",
    warning: "#F59E0B",
    danger: "#EF4444",
  },
};

const BrandContext = createContext(null);

const applyBrandToDom = (brand) => {
  if (!brand) return;
  const root = document.documentElement;
  const p = brand.palette || {};
  if (p.primary) root.style.setProperty("--brand-primary", p.primary);
  if (p.primary_hover) root.style.setProperty("--brand-primary-hover", p.primary_hover);
  if (p.accent) root.style.setProperty("--brand-accent", p.accent);
  if (p.success) root.style.setProperty("--brand-success", p.success);
  if (p.warning) root.style.setProperty("--brand-warning", p.warning);
  if (p.danger) root.style.setProperty("--brand-danger", p.danger);
  if (brand.hero_banner_url) {
    root.style.setProperty("--brand-hero-banner", `url("${brand.hero_banner_url}")`);
  }
  root.setAttribute("data-theme", brand.theme || "day");
};

export const BrandProvider = ({ children }) => {
  const { user } = useAuth();
  const [brand, setBrand] = useState(DEFAULT_BRAND);
  const [loading, setLoading] = useState(false);

  const fetchBrand = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    try {
      const { data } = await api.get("/brand");
      const merged = { ...DEFAULT_BRAND, ...data, palette: { ...DEFAULT_BRAND.palette, ...(data?.palette || {}) } };
      setBrand(merged);
      applyBrandToDom(merged);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (user && user !== false) fetchBrand();
  }, [user, fetchBrand]);

  useEffect(() => {
    applyBrandToDom(brand);
  }, [brand]);

  const saveBrand = async (patch) => {
    const { data } = await api.put("/brand", patch);
    const merged = { ...DEFAULT_BRAND, ...data, palette: { ...DEFAULT_BRAND.palette, ...(data?.palette || {}) } };
    setBrand(merged);
    applyBrandToDom(merged);
    return merged;
  };

  const setTheme = (theme) => {
    const next = { ...brand, theme };
    setBrand(next);
    applyBrandToDom(next);
    saveBrand({ theme }).catch(() => {});
  };

  return (
    <BrandContext.Provider value={{ brand, loading, saveBrand, setTheme, refresh: fetchBrand }}>
      {children}
    </BrandContext.Provider>
  );
};

export const useBrand = () => useContext(BrandContext);
