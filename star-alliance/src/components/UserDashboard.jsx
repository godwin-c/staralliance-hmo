// src/components/UserDashboard.jsx
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  BuildingOfficeIcon,
  UserCircleIcon,
  ArrowPathIcon,
  PlusCircleIcon,
  ClipboardDocumentCheckIcon,
  UserPlusIcon,
  CalendarDaysIcon,
  ClockIcon,
  ExclamationTriangleIcon,
} from "@heroicons/react/24/outline";
import MyRecentEncounters from "./MyRecentEncounters.jsx";
import MyRecentEnrolments from "./MyRecentEnrolments.jsx";

const Stat = ({ label, value, sub, loading }) => (
  <div className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm">
    <div className="text-xs uppercase tracking-wide text-zinc-500">{label}</div>
    <div className="mt-1 text-2xl font-semibold text-zinc-900">
      {loading ? (
        <span className="inline-block h-7 w-20 bg-zinc-200 animate-pulse rounded" />
      ) : (
        value
      )}
    </div>
    {sub && <div className="mt-1 text-sm text-zinc-600">{sub}</div>}
  </div>
);

const TinyBar = ({ pct = 0 }) => {
  const clamped = Math.max(0, Math.min(100, pct));
  const tone =
    clamped >= 85
      ? "bg-green-600"
      : clamped >= 60
      ? "bg-emerald-500"
      : clamped >= 35
      ? "bg-amber-500"
      : "bg-zinc-400";
  return (
    <div className="w-full h-2 rounded-full bg-zinc-100 overflow-hidden">
      <div className={`h-full ${tone}`} style={{ width: `${clamped}%` }} />
    </div>
  );
};

export default function UserDashboard() {
  const API_BASE =
    (import.meta.env.VITE_APP_BASE_URL || "http://localhost:5000/").replace(
      /\/?$/,
      "/"
    );

  const [metrics, setMetrics] = useState(null);
  const [expiring, setExpiring] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadingExp, setLoadingExp] = useState(true);
  const [error, setError] = useState("");
  const [errorExp, setErrorExp] = useState("");

  // TEMP until auth is wired (fallbacks keep UI stable)
  const email = localStorage.getItem("email") || "admin@staralliance.com";
  const name = localStorage.getItem("name") || "Admin";
  const facility = localStorage.getItem("facility_name") || "Main Branch";
  const role = localStorage.getItem("role") || "staff";

  const fetchOverview = async () => {
    setError("");
    setLoading(true);
    try {
      const url = new URL(`${API_BASE}metrics/overview`);
      url.searchParams.set("email", email); // remove when using req.user
      url.searchParams.set("range", "last7");
      const res = await fetch(url.toString(), { credentials: "include" });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.message || "Failed to load metrics");
      setMetrics({
        encounters_today: Number(data?.encounters_today ?? 0),
        enrolments_today: Number(data?.enrolments_today ?? 0),
        encounters_last7: Number(data?.encounters_last7 ?? 0),
      });
    } catch (e) {
      setError(e.message || "Unable to load metrics");
      setMetrics({ encounters_today: 0, enrolments_today: 0, encounters_last7: 0 });
    } finally {
      setLoading(false);
    }
  };

  const fetchExpiring = async () => {
    setErrorExp("");
    setLoadingExp(true);
    try {
      const url = new URL(`${API_BASE}enrollees/expiring`);
      url.searchParams.set("within", "30");
      const res = await fetch(url.toString(), { credentials: "include" });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.message || "Failed to load expiring policies");
      setExpiring(Array.isArray(data) ? data : []);
    } catch (e) {
      setErrorExp(e.message || "Unable to load expiring policies");
      setExpiring([]);
    } finally {
      setLoadingExp(false);
    }
  };

  useEffect(() => {
    fetchOverview();
    fetchExpiring();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const activityPct = useMemo(() => {
    const denom = 40; // soft weekly target
    const val = Number(metrics?.encounters_last7 || 0);
    return Math.min(100, Math.round((val / denom) * 100));
  }, [metrics]);

  return (
    <div className="space-y-6">
      {/* Greeting / identity */}
      <div className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="h-12 w-12 rounded-2xl bg-red-600/10 flex items-center justify-center">
              <UserCircleIcon className="h-7 w-7 text-red-600" />
            </div>
            <div>
              <div className="text-sm text-zinc-500">Welcome back</div>
              <div className="text-xl md:text-2xl font-semibold text-zinc-900">
                {name}
              </div>
              <div className="text-sm text-zinc-600 capitalize">{role}</div>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden md:flex items-center gap-2 text-sm text-zinc-700">
              <BuildingOfficeIcon className="h-5 w-5 text-zinc-500" />
              {facility}
            </div>
            <button
              onClick={fetchOverview}
              className="inline-flex items-center gap-2 rounded-xl border border-zinc-200 bg-white px-4 py-2 text-sm hover:bg-zinc-50"
              title="Refresh"
            >
              <ArrowPathIcon
                className={`h-4 w-4 ${
                  loading ? "animate-spin text-zinc-500" : "text-zinc-600"
                }`}
              />
              Refresh
            </button>
          </div>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid gap-4 md:grid-cols-4">
        <Stat
          label="Today: Encounters"
          value={metrics?.encounters_today ?? 0}
          sub="Encounters you recorded"
          loading={loading}
        />
        <Stat
          label="Today: Enrolments"
          value={metrics?.enrolments_today ?? 0}
          sub="New enrollees you created"
          loading={loading}
        />
        <Stat
          label="Last 7 Days: Encounters"
          value={metrics?.encounters_last7 ?? 0}
          sub="Your total for the week"
          loading={loading}
        />
        <div className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm">
          <div className="text-xs uppercase tracking-wide text-zinc-500">
            Activity
          </div>
          <div className="mt-2">
            <TinyBar pct={activityPct} />
          </div>
          <div className="mt-1 text-sm text-zinc-600">
            {activityPct}% of weekly target
          </div>
        </div>
      </div>

      {/* Quick actions (use Link + your /homepage routes) */}
      <div className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap gap-3">
          <Link
            to="/homepage/check-eligibility"
            className="inline-flex items-center gap-2 rounded-xl border border-zinc-200 bg-zinc-50 px-4 py-2 hover:bg-white"
          >
            <ClipboardDocumentCheckIcon className="h-5 w-5 text-zinc-600" />
            Check Eligibility
          </Link>
        </div>
        <div className="mt-3 flex flex-wrap gap-3">
          <Link
            to="/homepage/register-enrollee"
            className="inline-flex items-center gap-2 rounded-xl border border-zinc-200 bg-zinc-50 px-4 py-2 hover:bg-white"
          >
            <UserPlusIcon className="h-5 w-5 text-zinc-600" />
            Register Enrollee
          </Link>
          <Link
            to="/homepage/create-encounter"
            className="inline-flex items-center gap-2 rounded-xl border border-zinc-200 bg-zinc-50 px-4 py-2 hover:bg-white"
          >
            <PlusCircleIcon className="h-5 w-5 text-zinc-600" />
            Register Encounter
          </Link>
        </div>
      </div>

      {/* Two-column: recent & expiring */}
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2 space-y-6">
          <MyRecentEncounters />
          <MyRecentEnrolments />
        </div>

        {/* Expiring soon */}
        <div className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-lg font-semibold text-zinc-900">
                Expiring Soon
              </div>
              <div className="text-sm text-zinc-600">
                Policies ending in the next 30 days
              </div>
            </div>
            <CalendarDaysIcon className="h-6 w-6 text-zinc-500" />
          </div>

          <div className="mt-4">
            {loadingExp ? (
              <div className="space-y-3">
                <div className="h-14 rounded-xl bg-zinc-100 animate-pulse" />
                <div className="h-14 rounded-xl bg-zinc-100 animate-pulse" />
                <div className="h-14 rounded-xl bg-zinc-100 animate-pulse" />
              </div>
            ) : errorExp ? (
              <div className="inline-flex items-center gap-2 text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                <ExclamationTriangleIcon className="h-5 w-5" />
                <span className="text-sm">{errorExp}</span>
              </div>
            ) : expiring.length === 0 ? (
              <div className="rounded-xl border border-zinc-200 bg-zinc-50 p-4 text-sm text-zinc-600">
                No policies expiring in the next 30 days.
              </div>
            ) : (
              <ul className="space-y-3">
                {expiring.map((r) => {
                  const end = r?.end_date ? new Date(r.end_date) : null;
                  const endStr = end ? end.toLocaleDateString() : "—";
                  const days = Number.isFinite(Number(r?.days_left))
                    ? Number(r.days_left)
                    : null;
                  return (
                    <li
                      key={r.enrollee_id || r.id || `${r.name}-${endStr}`}
                      className="rounded-xl border border-zinc-200 bg-white p-3"
                    >
                      <div className="flex items-center justify-between">
                        <div>
                          <div className="font-medium text-zinc-900">
                            {r.name || "—"}
                          </div>
                          <div className="text-xs text-zinc-600">
                            ID:{" "}
                            <span className="font-mono">
                              {r.enrollee_id || "—"}
                            </span>
                          </div>
                        </div>
                        <div className="text-right">
                          <div className="text-sm text-zinc-800">
                            {r.plan_name || r.plan || "—"}
                          </div>
                          <div className="text-xs text-zinc-500">
                            Ends: {endStr}
                          </div>
                        </div>
                      </div>
                      {Number.isFinite(days) ? (
                        days <= 7 ? (
                          <div className="mt-2 inline-flex items-center gap-2 rounded-lg bg-amber-50 border border-amber-200 px-2.5 py-1 text-xs text-amber-700">
                            <ClockIcon className="h-4 w-4" /> {days} day(s) left
                          </div>
                        ) : (
                          <div className="mt-2 text-xs text-zinc-600">
                            {days} day(s) left
                          </div>
                        )
                      ) : null}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      </div>

      {/* Page-level error */}
      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 text-red-700 p-4">
          {error}
        </div>
      )}
    </div>
  );
}
