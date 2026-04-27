import React from "react";
import "@/App.css";
import { BrowserRouter, Routes, Route, Navigate, useLocation } from "react-router-dom";
import { Toaster } from "sonner";

import { AuthProvider, useAuth } from "@/contexts/AuthContext";
import { BrandProvider } from "@/contexts/BrandContext";
import { WorkspaceProvider } from "@/contexts/WorkspaceContext";

import Login from "@/pages/Login";
import RegisterPage from "@/pages/Register";
import AuthCallback from "@/pages/AuthCallback";
import Layout from "@/components/Layout";
import Dashboard from "@/pages/Dashboard";
import Properties from "@/pages/Properties";
import Units from "@/pages/Units";
import Tenants from "@/pages/Tenants";
import RentalRegister from "@/pages/RentalRegister";
import Maintenance from "@/pages/Maintenance";
import Insurance from "@/pages/Insurance";
import Valuation from "@/pages/Valuation";
import Utilities from "@/pages/Utilities";
import Expenses from "@/pages/Expenses";
import Invoices from "@/pages/Invoices";
import Summary from "@/pages/Summary";
import BrandStudio from "@/pages/BrandStudio";
import Documents from "@/pages/Documents";
import Analytics from "@/pages/Analytics";
import Members from "@/pages/Members";
import Settings from "@/pages/Settings";
import PrintDocument from "@/pages/PrintDocument";

const Protected = ({ children }) => {
  const { user, loading } = useAuth();
  if (loading) return <div className="min-h-screen grid place-items-center text-sm text-[var(--text-muted)]">Loading…</div>;
  if (!user) return <Navigate to="/login" replace />;
  return children;
};

const PublicOnly = ({ children }) => {
  const { user, loading } = useAuth();
  if (loading) return <div className="min-h-screen grid place-items-center text-sm text-[var(--text-muted)]">Loading…</div>;
  if (user) return <Navigate to="/app" replace />;
  return children;
};

function AppRouter() {
  const location = useLocation();
  // Process Emergent OAuth fragment FIRST, before any auth check
  if (location.hash?.includes("session_id=")) {
    return <AuthCallback />;
  }
  return (
    <BrandProvider>
      <WorkspaceProvider>
        <Routes>
          <Route path="/login" element={<PublicOnly><Login /></PublicOnly>} />
          <Route path="/register" element={<PublicOnly><RegisterPage /></PublicOnly>} />
          <Route path="/auth/callback" element={<AuthCallback />} />
          <Route path="/app/print/:kind/:id" element={<Protected><PrintDocument /></Protected>} />
          <Route path="/app" element={<Protected><Layout /></Protected>}>
            <Route index element={<Dashboard />} />
            <Route path="analytics" element={<Analytics />} />
            <Route path="properties" element={<Properties />} />
            <Route path="units" element={<Units />} />
            <Route path="tenants" element={<Tenants />} />
            <Route path="rental-register" element={<RentalRegister />} />
            <Route path="maintenance" element={<Maintenance />} />
            <Route path="insurance" element={<Insurance />} />
            <Route path="valuation" element={<Valuation />} />
            <Route path="utilities" element={<Utilities />} />
            <Route path="expenses" element={<Expenses />} />
            <Route path="invoices" element={<Invoices />} />
            <Route path="documents" element={<Documents />} />
            <Route path="summary" element={<Summary />} />
            <Route path="members" element={<Members />} />
            <Route path="settings" element={<Settings />} />
            <Route path="brand-studio" element={<BrandStudio />} />
          </Route>
          <Route path="*" element={<Navigate to="/app" replace />} />
        </Routes>
      </WorkspaceProvider>
    </BrandProvider>
  );
}

function App() {
  return (
    <div className="App">
      <BrowserRouter>
        <AuthProvider>
          <AppRouter />
        </AuthProvider>
        <Toaster position="top-right" richColors />
      </BrowserRouter>
    </div>
  );
}

export default App;
