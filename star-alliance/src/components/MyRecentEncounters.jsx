// src/components/MyRecentEncounters.jsx
import { useEffect, useMemo, useState } from "react";
import axios from "axios";
import {
  ArrowPathIcon,
  CalendarDaysIcon,
  ClipboardDocumentIcon,
  FaceSmileIcon,
  FunnelIcon,
} from "@heroicons/react/24/outline";

const ranges = [
  { key: "today", label: "Today" },
  { key: "last7", label: "Last 7 days" },
  { key: "last30", label: "Last 30 days" },
];

const SkeletonRow = () => (
  <div className="grid grid-cols-12 gap-3 items-center py-3">
    <div className="col-span-3 h-4 rounded bg-zinc-200 animate-pulse" />
    <div className="col-span-3 h-4 rounded bg-zinc-200 animate-pulse" />
    <div className="col-span-4 h-4 rounded bg-zinc-200 animate-pulse" />
    <div className="col-span-2 h-4 rounded bg-zinc-200 animate-pulse" />
  </div>
);

export default function MyRecentEncounters() {
  const API_BASE = import.meta.env.VITE_APP_BASE_URL || "http://localhost:5000/";
  const userId = Number(localStorage.getItem("id") || 0); // fallback only

  const [dateRange, setDateRange] = useState("last7");
  const [q, setQ] = useState("");
  const [encounters, setEncounters] = useState([]);
  const [loading, setLoading] = useState(true);
  const [fetching, setFetching] = useState(false);
  const [error, setError] = useState("");

  const filtered = useMemo(() => {
    if (!q.trim()) return encounters;
    const s = q.trim().toLowerCase();
    return encounters.filter(
      (r) =>
        String(r.encounter_id).includes(s) ||
        (r.enrollee_name || "").toLowerCase().includes(s) ||
        (r.service || "").toLowerCase().includes(s)
    );
  }, [q, encounters]);

  const load = async (opts = {}) => {
  setFetching(true);
  setError("");
  try {
    const params = { date_range: opts.dateRange ?? dateRange };
    const res = await axios.get(`${API_BASE}encounters/my`, {
      params,
      withCredentials: true, // send the cookie
    });
    setEncounters(Array.isArray(res.data) ? res.data : []);
  } catch (e) {
    // If token expired, bounce to login
    if (e?.response?.status === 401) {
      window.location.href = "/login?timeout=1";
      return;
    }
    setError(e?.response?.data?.message || e.message || "Failed to fetch encounters");
  } finally {
    setFetching(false);
    setLoading(false);
  }
};

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!loading) load({ dateRange });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dateRange]);

  return (
    <div className="bg-white border border-zinc-200 rounded-2xl shadow-sm p-5 md:p-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
        <div>
          <h2 className="text-xl md:text-2xl font-semibold text-zinc-900">
            My Recent Encounters
          </h2>
          <p className="text-sm text-zinc-600">
            Only encounters you created. Filter by time range or search by ID, enrollee, or service.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row gap-2">
          <div className="inline-flex items-center rounded-xl border border-zinc-200 p-1 bg-zinc-50">
            {ranges.map((r) => (
              <button
                key={r.key}
                onClick={() => setDateRange(r.key)}
                className={`px-3 py-1.5 text-sm rounded-lg transition ${
                  dateRange === r.key ? "bg-red-600 text-white" : "text-zinc-700 hover:bg-white"
                }`}
              >
                {r.label}
              </button>
            ))}
          </div>

          <div className="relative">
            <FunnelIcon className="h-5 w-5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search encounters…"
              className="w-full sm:w-64 pl-10 pr-10 py-2.5 rounded-xl border border-zinc-300 focus:outline-none focus:ring-2 focus:ring-red-600"
            />
            <button
              className="absolute right-2 top-1/2 -translate-y-1/2 p-2 rounded-lg hover:bg-zinc-100"
              title="Refresh"
              onClick={() => load()}
            >
              <ArrowPathIcon className={`h-5 w-5 ${fetching ? "animate-spin text-zinc-500" : "text-zinc-500"}`} />
            </button>
          </div>
        </div>
      </div>

      {/* Body */}
      <div className="mt-5">
        {loading ? (
          <div className="space-y-3">
            <SkeletonRow /><SkeletonRow /><SkeletonRow /><SkeletonRow />
          </div>
        ) : error ? (
          <div className="rounded-xl border border-red-200 bg-red-50 text-red-700 p-4">
            {error}
          </div>
        ) : filtered.length === 0 ? (
          <div className="rounded-2xl border border-zinc-200 bg-zinc-50 p-8 text-center">
            <FaceSmileIcon className="h-8 w-8 text-zinc-400 mx-auto mb-2" />
            <div className="text-zinc-800 font-medium">No encounters in this range</div>
            <div className="text-sm text-zinc-600">Try a different time range or search.</div>
          </div>
        ) : (
          <div className="divide-y divide-zinc-200">
            <div className="hidden md:grid grid-cols-12 gap-3 text-xs uppercase tracking-wide text-zinc-500 pb-2">
              <div className="col-span-3">Enrollee</div>
              <div className="col-span-4">Service</div>
              <div className="col-span-3">Encounter ID</div>
              <div className="col-span-2">Date</div>
            </div>

            {filtered.map((row) => (
              <div key={row.encounter_id} className="grid grid-cols-12 gap-3 items-start py-3">
                <div className="col-span-12 md:col-span-3">
                  <div className="font-medium text-zinc-900">{row.enrollee_name}</div>
                  <div className="text-xs text-zinc-500">Enrollee</div>
                </div>
                <div className="col-span-12 md:col-span-4">
                  <div className="text-zinc-800 line-clamp-2">{row.service || "—"}</div>
                  <div className="text-xs text-zinc-500">Service</div>
                </div>
                <div className="col-span-8 md:col-span-3">
                  <div className="inline-flex items-center gap-2">
                    <code className="px-2 py-1 rounded bg-zinc-100 border border-zinc-200 text-zinc-800">
                      #{row.encounter_id}
                    </code>
                    <button
                      className="p-1.5 rounded hover:bg-zinc-100"
                      title="Copy ID"
                      onClick={async () => {
                        try { await navigator.clipboard.writeText(String(row.encounter_id)); } catch {}
                      }}
                    >
                      <ClipboardDocumentIcon className="h-5 w-5 text-zinc-500" />
                    </button>
                  </div>
                  <div className="text-xs text-zinc-500">Encounter</div>
                </div>
                <div className="col-span-4 md:col-span-2">
                  <div className="inline-flex items-center gap-1 text-zinc-800">
                    <CalendarDaysIcon className="h-4 w-4 text-zinc-500" />
                    {row.created_at ? new Date(row.created_at).toLocaleString() : "—"}
                  </div>
                  <div className="text-xs text-zinc-500">Date</div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
