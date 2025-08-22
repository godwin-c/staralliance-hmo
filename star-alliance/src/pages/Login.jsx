import { useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import axios from "axios";

// If you placed the logo in /public
import logo from "../assets/stiveslogo.png"; // or a direct import if in src/assets

export default function Login() {
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ email: "", password: "" });
  const [showPwd, setShowPwd] = useState(false);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState(location.search.includes("timeout")
    ? "Session timed out due to inactivity. Please login again."
    : "");

  const APP_BASE_URL = import.meta.env.VITE_APP_BASE_URL || "http://localhost:5000/";

  const onChange = (e) => {
    setForm((p) => ({ ...p, [e.target.name]: e.target.value }));
    setErr("");
  };

  // src/pages/Login.jsx
// ...
const onSubmit = async (e) => {
  e.preventDefault();
  setLoading(true);
  setErr("");

  try {
    const res = await axios.post(
      `${APP_BASE_URL}auth/login`,   // ← fix: include /auth/
      { email: form.email.trim(), password: form.password },
      { withCredentials: true }      // ← send & receive httpOnly cookie
    );

    const payload = res.data || {};
    if (!payload.user) throw new Error(payload.message || "Invalid response");

    // Login.jsx (inside onSubmit success)
const { id, name, email, role, facility_name } = payload.user;

localStorage.setItem("id", String(id));     // <-- add this
localStorage.setItem("name", name || "");
localStorage.setItem("email", email || "");
localStorage.setItem("role", role || "");
if (facility_name) localStorage.setItem("facility_name", facility_name);
// ⬇️ NEW: save the token for Authorization header on POSTs
if (payload.token) localStorage.setItem("token", payload.token);

    if (payload.mustChangePassword) {
      navigate("/change-password");
      return;
    }

    if (role === "admin") navigate("/admin-dashboard");
    else navigate("/homepage");
  } catch (e2) {
    setErr(
      e2?.response?.data?.message ||
      e2?.message ||
      "Login failed. Please try again."
    );
  } finally {
    setLoading(false);
  }
};
// ...


  return (
    <div className="min-h-screen relative flex items-center justify-center bg-gradient-to-br from-red-50 via-white to-red-50">
      {/* Decorative blobs */}
      <div className="absolute -top-20 -left-20 h-72 w-72 rounded-full bg-red-200/40 blur-3xl" />
      <div className="absolute -bottom-24 -right-16 h-96 w-96 rounded-full bg-red-300/30 blur-3xl" />

      <div className="relative z-10 w-full max-w-md">
        <div className="bg-white/80 backdrop-blur rounded-2xl shadow-xl border border-zinc-100 p-6 md:p-8">
          {/* Brand */}
          <div className="flex items-center gap-3 mb-6">
            <img src={logo} alt="St. Ives" className="h-10 w-10 rounded-md object-contain" />
            <div>
              <h1 className="text-xl font-semibold text-zinc-900">Staff Login</h1>
              <p className="text-sm text-zinc-600">St. Ives Specialist Hospital</p>
            </div>
          </div>

          <form onSubmit={onSubmit} className="space-y-4">
            <div>
              <label htmlFor="email" className="block text-sm font-medium text-zinc-700">
                Email address
              </label>
              <input
                id="email"
                name="email"
                type="email"
                autoComplete="username"
                required
                value={form.email}
                onChange={onChange}
                className="mt-1 w-full rounded-xl border border-zinc-300 px-3 py-2 focus:ring-2 focus:ring-red-600 focus:outline-none"
                placeholder="name@staralliance.com"
              />
            </div>

            <div>
              <label htmlFor="password" className="block text-sm font-medium text-zinc-700">
                Password
              </label>
              <div className="mt-1 relative">
                <input
                  id="password"
                  name="password"
                  type={showPwd ? "text" : "password"}
                  autoComplete="current-password"
                  required
                  value={form.password}
                  onChange={onChange}
                  className="w-full rounded-xl border border-zinc-300 px-3 py-2 pr-10 focus:ring-2 focus:ring-red-600 focus:outline-none"
                  placeholder="••••••••"
                />
                <button
                  type="button"
                  onClick={() => setShowPwd((v) => !v)}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-zinc-500 text-xs px-2 py-1 rounded-md hover:bg-zinc-100"
                  aria-label={showPwd ? "Hide password" : "Show password"}
                >
                  {showPwd ? "Hide" : "Show"}
                </button>
              </div>
            </div>

            {err && (
              <div className="rounded-lg border border-red-200 bg-red-50 text-red-700 px-3 py-2 text-sm">
                {err}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className={`w-full inline-flex justify-center rounded-xl px-4 py-2.5 text-white font-medium shadow-sm transition
                ${loading ? "bg-zinc-400" : "bg-red-600 hover:bg-red-700"}`}
            >
              {loading ? "Signing in…" : "Login"}
            </button>

            <p className="text-xs text-zinc-500 text-center">
              Protected login • You’ll be signed out after 20 minutes of inactivity
            </p>
          </form>
        </div>
      </div>
    </div>
  );
}
