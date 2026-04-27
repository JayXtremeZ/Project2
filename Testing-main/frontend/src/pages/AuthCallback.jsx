import React, { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "@/lib/api";
import { useAuth } from "@/contexts/AuthContext";

/**
 * Handles the Emergent OAuth callback. Detects #session_id=... in the URL,
 * exchanges it via the backend, then routes to /app.
 *
 * REMINDER: DO NOT HARDCODE THE URL, OR ADD ANY FALLBACKS OR REDIRECT URLS, THIS BREAKS THE AUTH
 */
export default function AuthCallback() {
  const navigate = useNavigate();
  const { refreshMe } = useAuth();
  const processed = useRef(false);
  const [err, setErr] = useState("");

  useEffect(() => {
    if (processed.current) return;
    processed.current = true;
    (async () => {
      const hash = window.location.hash || "";
      const m = hash.match(/session_id=([^&]+)/);
      if (!m) {
        navigate("/login", { replace: true });
        return;
      }
      const sid = decodeURIComponent(m[1]);
      try {
        await api.post("/auth/emergent/session", { session_id: sid });
        // clear fragment
        window.history.replaceState(null, "", window.location.pathname + window.location.search);
        await refreshMe();
        navigate("/app", { replace: true });
      } catch (e) {
        setErr("Sign-in failed. Please try again.");
        setTimeout(() => navigate("/login", { replace: true }), 1500);
      }
    })();
  }, [navigate, refreshMe]);

  return (
    <div className="min-h-screen grid place-items-center text-sm text-[var(--text-muted)]" data-testid="auth-callback">
      {err || "Completing sign-in…"}
    </div>
  );
}
