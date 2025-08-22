// src/pages/admin/AdminDashboard.jsx
import React, { useEffect, useMemo, useRef, useState } from "react";
import { ArrowPathIcon, UserGroupIcon, UserCircleIcon, ClipboardDocumentListIcon } from "@heroicons/react/24/outline";
import { saveAs } from "file-saver";
import Chart from "chart.js/auto";

const StatCard = ({ title, value, subtitle, icon: Icon, accent = "red", onClick }) => {
  const tones = {
    red:   "from-red-600 to-red-500",
    blue:  "from-blue-600 to-blue-500",
    zinc:  "from-zinc-600 to-zinc-500",
    green: "from-green-600 to-green-500",
  };
  return (
    <button
      onClick={onClick}
      className="group w-full text-left rounded-2xl border border-zinc-200 bg-white p-4 transition hover:shadow-md"
    >
      <div className="flex items-center gap-3">
        <div className={`rounded-xl p-3 text-white bg-gradient-to-br ${tones[accent]} shadow-sm`}>
          <Icon className="h-6 w-6" />
        </div>
        <div className="min-w-0">
          <div className="text-xs uppercase tracking-wide text-zinc-500">{title}</div>
          <div className="mt-0.5 text-2xl font-semibold text-zinc-900">{value}</div>
          {subtitle && <div className="text-xs text-zinc-500">{subtitle}</div>}
        </div>
      </div>
    </button>
  );
};

const Empty = ({ children }) => (
  <div className="text-sm text-zinc-600 bg-zinc-50 border border-zinc-200 rounded-xl py-10 text-center">
    {children}
  </div>
);

const Skeleton = () => (
  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
    {Array.from({ length: 4 }).map((_, i) => (
      <div key={i} className="h-28 rounded-2xl bg-zinc-100 animate-pulse" />
    ))}
  </div>
);

export default function AdminDashboard({ onNavigate }) {
  const APP_BASE_URL = import.meta.env.VITE_APP_BASE_URL;

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [totalEnrollees, setTotalEnrollees] = useState(0);
  const [totalUsers, setTotalUsers] = useState(0);
  const [recentEnrollees, setRecentEnrollees] = useState([]);
  const [recentEncounters, setRecentEncounters] = useState([]);
  const [range, setRange] = useState("last7"); // 'last7' | 'last30'
  const [series, setSeries] = useState({ enrolleeStats: [], encounterStats: [] });

  const chartRef = useRef(null);
  const chart = useRef(null);

  const load = async () => {
    setLoading(true);
    setError("");
    try {
      const qs = new URLSearchParams({ range }).toString();

      const [
        enrolleesRes,
        usersRes,
        recentEnrolleesRes,
        recentEncountersRes,
        statsRes,
      ] = await Promise.all([
        fetch(`${APP_BASE_URL}auth/dashboard/total-enrollees`, { credentials: "include" }),
        fetch(`${APP_BASE_URL}auth/dashboard/total-users`, { credentials: "include" }),
        fetch(`${APP_BASE_URL}auth/dashboard/recent-enrollees`, { credentials: "include" }),
        fetch(`${APP_BASE_URL}auth/dashboard/recent-encounters`, { credentials: "include" }),
        fetch(`${APP_BASE_URL}auth/dashboard/weekly-stats?${qs}`, { credentials: "include" }),
      ]);

      const [enrolleesJson, usersJson, recentEnrolleesJson, recentEncountersJson, statsJson] =
        await Promise.all([
          enrolleesRes.json(),
          usersRes.json(),
          recentEnrolleesRes.json(),
          recentEncountersRes.json(),
          statsRes.json(),
        ]);

      setTotalEnrollees(enrolleesJson.total ?? 0);
      setTotalUsers(usersJson.total ?? 0);
      setRecentEnrollees(recentEnrolleesJson ?? []);
      setRecentEncounters(recentEncountersJson ?? []);
      setSeries(statsJson ?? { enrolleeStats: [], encounterStats: [] });
    } catch (e) {
      setError("Failed to load dashboard. Please try again.");
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [range]);

  // prepare chart data (pad missing days)
  const chartData = useMemo(() => {
    const dates = Array.from(new Set([
      ...(series.enrolleeStats?.map(d => d.date) ?? []),
      ...(series.encounterStats?.map(d => d.date) ?? []),
    ])).sort();

    const enrolleeMap = new Map((series.enrolleeStats || []).map(d => [d.date, Number(d.count)]));
    const encounterMap = new Map((series.encounterStats || []).map(d => [d.date, Number(d.count)]));

    return {
      labels: dates,
      enrollees: dates.map(d => enrolleeMap.get(d) ?? 0),
      encounters: dates.map(d => encounterMap.get(d) ?? 0),
    };
  }, [series]);

  useEffect(() => {
    if (!chartRef.current) return;

    if (chart.current) chart.current.destroy();

    chart.current = new Chart(chartRef.current, {
      type: "line",
      data: {
        labels: chartData.labels,
        datasets: [
          {
            label: "Enrollees",
            data: chartData.enrollees,
            tension: 0.35,
            borderWidth: 2,
            pointRadius: 3,
            borderColor: "#dc2626",
            backgroundColor: "rgba(220,38,38,0.08)",
            fill: true,
          },
          {
            label: "Encounters",
            data: chartData.encounters,
            tension: 0.35,
            borderWidth: 2,
            pointRadius: 3,
            borderColor: "#2563eb",
            backgroundColor: "rgba(37,99,235,0.08)",
            fill: true,
          },
        ],
      },
      options: {
        responsive: true,
        plugins: {
          legend: { position: "top" },
          tooltip: { mode: "index", intersect: false },
        },
        interaction: { mode: "nearest", axis: "x", intersect: false },
        scales: {
          y: { beginAtZero: true, grid: { color: "rgba(0,0,0,0.05)" } },
          x: { grid: { display: false } },
        },
      },
    });
  }, [chartData]);

  const downloadCSV = (rows, filename) => {
    if (!rows?.length) return;
    const head = Object.keys(rows[0]).join(",");
    const body = rows.map(r => Object.values(r).map(v => `"${v ?? ""}"`).join(",")).join("\n");
    const blob = new Blob([head + "\n" + body], { type: "text/csv;charset=utf-8" });
    saveAs(blob, `${filename}.csv`);
  };

  return (
    <div className="p-6 space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-zinc-900">Admin Dashboard</h1>
          <p className="text-sm text-zinc-600">Overview of enrolments and encounters.</p>
        </div>
        <div className="flex items-center gap-2">
          <select
            value={range}
            onChange={(e) => setRange(e.target.value)}
            className="rounded-xl border border-zinc-300 bg-white px-3 py-2 text-sm"
          >
            <option value="last7">Last 7 days</option>
            <option value="last30">Last 30 days</option>
          </select>
          <button
            onClick={load}
            className="inline-flex items-center gap-2 rounded-xl border border-zinc-300 bg-white px-3 py-2 text-sm hover:bg-zinc-50"
          >
            <ArrowPathIcon className="h-4 w-4" /> Refresh
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </div>
      )}

      {/* Stat Cards */}
      {loading ? (
        <Skeleton />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          <StatCard
            title="Total Enrollees"
            value={totalEnrollees.toLocaleString()}
            subtitle="All-time"
            icon={UserGroupIcon}
            accent="red"
            onClick={() => onNavigate?.("enrolled")}
          />
          <StatCard
            title="System Users"
            value={totalUsers.toLocaleString()}
            subtitle="Active + inactive"
            icon={UserCircleIcon}
            accent="blue"
            onClick={() => onNavigate?.("users")}
          />
          <StatCard
            title="Recent Enrollee"
            value={recentEnrollees[0]?.name || "—"}
            subtitle={recentEnrollees[0]?.plan_name || ""}
            icon={ClipboardDocumentListIcon}
            accent="zinc"
            onClick={() => onNavigate?.("enrolled")}
          />
          <StatCard
            title="Last Encounter"
            value={recentEncounters[0]?.enrollee_id || "—"}
            subtitle={recentEncounters[0]?.when || ""}
            icon={ClipboardDocumentListIcon}
            accent="green"
            onClick={() => onNavigate?.("encounters")}
          />
        </div>
      )}

      {/* Chart */}
      <div className="rounded-2xl border border-zinc-200 bg-white p-6">
        <div className="flex items-center justify-between">
          <h3 className="text-lg font-semibold text-zinc-900">Activity</h3>
        </div>
        <div className="mt-4">
          <canvas ref={chartRef} height={110} />
        </div>
      </div>

      {/* Lists */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Recent Enrollees */}
        <div className="rounded-2xl border border-zinc-200 bg-white p-5">
          <div className="mb-3 flex items-center justify-between">
            <h4 className="text-base font-semibold text-zinc-900">Recent Enrollees</h4>
            <button
              onClick={() => downloadCSV(recentEnrollees, "recent_enrollees")}
              className="text-sm text-blue-600 hover:underline"
            >
              Export CSV
            </button>
          </div>
          {recentEnrollees.length === 0 ? (
            <Empty>No enrolments yet.</Empty>
          ) : (
            <ul className="divide-y divide-zinc-100">
              {recentEnrollees.map((e, i) => (
                <li
                  key={i}
                  className="flex items-center justify-between py-3 px-2 rounded-lg hover:bg-zinc-50 cursor-pointer"
                  onClick={() => onNavigate?.("enrolled")}
                >
                  <div className="min-w-0">
                    <div className="truncate font-medium text-zinc-900">{e.name}</div>
                    <div className="text-xs text-zinc-500">ID: {e.enrollee_id}</div>
                  </div>
                  <div className="text-xs text-zinc-600">{e.plan_name}</div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Recent Encounters */}
        <div className="rounded-2xl border border-zinc-200 bg-white p-5">
          <div className="mb-3 flex items-center justify-between">
            <h4 className="text-base font-semibold text-zinc-900">Recent Encounters</h4>
            <button
              onClick={() => downloadCSV(recentEncounters, "recent_encounters")}
              className="text-sm text-blue-600 hover:underline"
            >
              Export CSV
            </button>
          </div>
          {recentEncounters.length === 0 ? (
            <Empty>No encounters yet.</Empty>
          ) : (
            <ul className="divide-y divide-zinc-100">
              {recentEncounters.map((e, i) => (
                <li
                  key={i}
                  className="flex items-center justify-between py-3 px-2 rounded-lg hover:bg-zinc-50 cursor-pointer"
                  onClick={() => onNavigate?.("encounters")}
                >
                  <div className="min-w-0">
                    <div className="truncate font-medium text-zinc-900">
                      {e.enrollee_name || e.enrollee_id}
                    </div>
                    <div className="text-xs text-zinc-500">By {e.user_name}{e.facility ? ` • ${e.facility}` : ""}</div>
                  </div>
                  <div className="text-xs text-zinc-600">{e.occurred_at}</div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
