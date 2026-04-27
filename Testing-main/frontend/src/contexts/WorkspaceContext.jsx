import React, { createContext, useContext, useEffect, useState, useCallback } from "react";
import { api } from "@/lib/api";
import { useAuth } from "@/contexts/AuthContext";

const WorkspaceContext = createContext(null);
const STORAGE_KEY = "landlord:active_workspace";

export const WorkspaceProvider = ({ children }) => {
  const { user, refreshMe } = useAuth();
  const [workspaces, setWorkspaces] = useState([]);
  const [activeId, setActiveId] = useState(() => {
    try { return localStorage.getItem(STORAGE_KEY); } catch { return null; }
  });

  const refresh = useCallback(async () => {
    if (!user) return;
    try {
      const { data } = await api.get("/workspaces");
      setWorkspaces(Array.isArray(data) ? data : []);
      if (!activeId && data?.length) {
        setActiveId(data[0].workspace_id);
        try { localStorage.setItem(STORAGE_KEY, data[0].workspace_id); } catch {}
      }
    } catch {}
  }, [user, activeId]);

  useEffect(() => { refresh(); }, [refresh]);

  // Inject X-Workspace-Id header on every request
  useEffect(() => {
    if (!activeId) return;
    const id = api.interceptors.request.use((cfg) => {
      cfg.headers = cfg.headers || {};
      cfg.headers["X-Workspace-Id"] = activeId;
      return cfg;
    });
    return () => api.interceptors.request.eject(id);
  }, [activeId]);

  const switchWorkspace = async (wid) => {
    setActiveId(wid);
    try { localStorage.setItem(STORAGE_KEY, wid); } catch {}
    await refreshMe();
  };

  const active = workspaces.find((w) => w.workspace_id === activeId) || workspaces[0] || null;

  return (
    <WorkspaceContext.Provider value={{ workspaces, active, activeId, switchWorkspace, refresh }}>
      {children}
    </WorkspaceContext.Provider>
  );
};

export const useWorkspace = () => useContext(WorkspaceContext);
