import React, { createContext, useContext, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";

const AuthCtx = createContext({ logout: () => {} });
export const useAuth = () => useContext(AuthCtx);

const IDLE_MS = 20 * 60 * 1000; // 20 minutes

export function AuthProvider({ children }) {
  const navigate = useNavigate();
  const timerRef = useRef(null);

  const clearProfile = () => {
    // keep minimal profile if you want after logout? We'll clear.
    localStorage.removeItem("name");
    localStorage.removeItem("email");
    localStorage.removeItem("role");
    localStorage.removeItem("facility_name");
    // localStorage.removeItem("token"); // if you ever stored it
  };

  const logout = async (reason = "timeout") => {
    clearProfile();
    try {
      await fetch((import.meta.env.VITE_APP_BASE_URL || "http://localhost:5000/") + "logout", {
        method: "POST",
        credentials: "include",
      });
    } catch {}
    navigate(`/login?${reason}=1`, { replace: true });
  };

  const resetTimer = () => {
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => logout("timeout"), IDLE_MS);
  };

  useEffect(() => {
    // reset on activity
    const events = ["mousemove", "keydown", "click", "scroll", "touchstart"];
    const handler = () => resetTimer();
    events.forEach((e) => window.addEventListener(e, handler));
    resetTimer();
    return () => {
      events.forEach((e) => window.removeEventListener(e, handler));
      if (timerRef.current) clearTimeout(timerRef.current);
    };
    // eslint-disable-next-line
  }, []);

  return <AuthCtx.Provider value={{ logout }}>{children}</AuthCtx.Provider>;
}
