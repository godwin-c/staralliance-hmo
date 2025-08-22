import React, { useEffect, useMemo, useState } from "react";
import axios from "axios";
import { saveAs } from "file-saver";
import Papa from "papaparse";
import * as XLSX from "xlsx";
import {
  FunnelIcon,
  ArrowPathIcon,
  MagnifyingGlassIcon,
  CalendarDaysIcon,
  DocumentArrowDownIcon,
} from "@heroicons/react/24/outline";

export default function Encounters() {
  const APP_BASE_URL = import.meta.env.VITE_APP_BASE_URL;

  const [encounters, setEncounters] = useState([]);
  const [loading, setLoading] = useState(false);

  const [filters, setFilters] = useState({
    date: "",
    enrollee_id: "",
    username: "",
    start_date: "",
    end_date: "",
  });
  const [quickRange, setQuickRange] = useState("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  // Debounce key filters to avoid spamming the API
  const debounced = useMemo(() => filters, [filters]);

  useEffect(() => {
    fetchEncounters();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, debounced.date, debounced.enrollee_id, debounced.username, debounced.start_date, debounced.end_date]);

  const fetchEncounters = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ page, limit: 10 });
      Object.entries(filters).forEach(([k, v]) => {
        if (String(v || "").trim() !== "") params.append(k, v.trim());
      });

      const { data } = await axios.get(`${APP_BASE_URL}auth/encounters?${params.toString()}`);
      setEncounters(data.data || []);
      setTotalPages(data.totalPages || 1);
    } catch (err) {
      console.error("Error fetching encounters:", err);
    } finally {
      setLoading(false);
    }
  };

  const handleFilter = (e) => {
    const { name, value } = e.target;
    setFilters((p) => ({ ...p, [name]: value }));
  };

  const applyQuickRange = (range) => {
    setQuickRange(range);
    const today = new Date();
    const yyyy = today.getFullYear();
    const mm = String(today.getMonth() + 1).padStart(2, "0");
    const dd = String(today.getDate()).padStart(2, "0");
    const todayStr = `${yyyy}-${mm}-${dd}`;

    let start;
    if (range === "last7") {
      const d = new Date(today);
      d.setDate(d.getDate() - 7);
      start = d.toISOString().slice(0, 10);
    } else if (range === "last30") {
      const d = new Date(today);
      d.setDate(d.getDate() - 30);
      start = d.toISOString().slice(0, 10);
    } else if (range === "thisMonth") {
      start = `${yyyy}-${mm}-01`;
    } else {
      start = "";
    }

    setFilters((p) => ({
      ...p,
      start_date: start,
      end_date: todayStr,
      date: "", // ensure single-day filter isn’t fighting date range
    }));
    setPage(1);
  };

  const clearFilters = () => {
    setFilters({ date: "", enrollee_id: "", username: "", start_date: "", end_date: "" });
    setQuickRange("");
    setPage(1);
  };

  const exportToCSV = () => {
    if (!encounters.length) return alert("No data to export.");
    const mapped = encounters.map((e) => ({
      EncounterID: e.encounter_id,
      DateTime: e.encounter_dt,
      EnrolleeID: e.enrollee_id,
      EnrolleeName: e.enrollee_name,
      Plan: e.plan,
      Benefits: e.benefits || "",
      Notes: e.notes || "",
      User: e.user_name || "",
      Facility: e.facility || "",
    }));
    const csv = Papa.unparse(mapped);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    saveAs(blob, `encounters_${Date.now()}.csv`);
  };

  const exportToExcel = () => {
    if (!encounters.length) return alert("No data to export.");
    const ws = XLSX.utils.json_to_sheet(encounters);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Encounters");
    const buffer = XLSX.write(wb, { bookType: "xlsx", type: "array" });
    const blob = new Blob([buffer], { type: "application/octet-stream" });
    saveAs(blob, `encounters_${Date.now()}.xlsx`);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-zinc-900">Encounter Records</h1>
          <p className="text-sm text-zinc-600">Search, filter, and export encounter logs.</p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={exportToCSV}
            className="inline-flex items-center gap-2 rounded-xl border border-zinc-300 px-3 py-2 hover:bg-zinc-50"
          >
            <DocumentArrowDownIcon className="h-5 w-5 text-zinc-600" />
            CSV
          </button>
          <button
            onClick={exportToExcel}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-3 py-2 text-white hover:bg-indigo-700"
          >
            <DocumentArrowDownIcon className="h-5 w-5" />
            Excel
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white border border-zinc-200 rounded-2xl p-4 shadow-sm">
        <div className="flex items-center gap-2 mb-3 text-zinc-700">
          <FunnelIcon className="h-5 w-5" />
          <span className="text-sm font-medium">Filters</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
          {/* Enrollee ID */}
          <div className="relative">
            <MagnifyingGlassIcon className="h-5 w-5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              name="enrollee_id"
              value={filters.enrollee_id}
              onChange={handleFilter}
              placeholder="Enrollee ID"
              className="w-full pl-10 pr-3 py-2.5 rounded-xl border border-zinc-300 focus:outline-none focus:ring-2 focus:ring-red-600"
            />
          </div>

          {/* Username (created by) */}
          <input
            name="username"
            value={filters.username}
            onChange={handleFilter}
            placeholder="User (name/email)"
            className="w-full px-3 py-2.5 rounded-xl border border-zinc-300 focus:outline-none focus:ring-2 focus:ring-red-600"
          />

          {/* Single date */}
          <div className="relative">
            <CalendarDaysIcon className="h-5 w-5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="date"
              name="date"
              value={filters.date}
              onChange={handleFilter}
              className="w-full pl-10 pr-3 py-2.5 rounded-xl border border-zinc-300 focus:outline-none focus:ring-2 focus:ring-red-600"
            />
          </div>

          {/* Start date */}
          <input
            type="date"
            name="start_date"
            value={filters.start_date}
            onChange={handleFilter}
            className="w-full px-3 py-2.5 rounded-xl border border-zinc-300 focus:outline-none focus:ring-2 focus:ring-red-600"
          />
          {/* End date */}
          <input
            type="date"
            name="end_date"
            value={filters.end_date}
            onChange={handleFilter}
            className="w-full px-3 py-2.5 rounded-xl border border-zinc-300 focus:outline-none focus:ring-2 focus:ring-red-600"
          />
        </div>

        {/* Actions */}
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button
            onClick={() => {
              setPage(1);
              fetchEncounters();
            }}
            className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-white hover:bg-blue-700"
          >
            <ArrowPathIcon className="h-5 w-5" />
            Apply
          </button>
          <button
            onClick={clearFilters}
            className="rounded-xl px-3 py-2 border border-zinc-300 hover:bg-zinc-50"
          >
            Clear
          </button>

          <div className="ml-auto flex gap-2">
            {[
              { label: "Last 7 Days", value: "last7" },
              { label: "Last 30 Days", value: "last30" },
              { label: "This Month", value: "thisMonth" },
            ].map((r) => (
              <button
                key={r.value}
                onClick={() => applyQuickRange(r.value)}
                className={`px-3 py-2 text-sm rounded-xl border ${
                  quickRange === r.value
                    ? "bg-red-600 text-white border-red-600"
                    : "border-zinc-300 hover:bg-zinc-50"
                }`}
              >
                {r.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="overflow-x-auto bg-white rounded-2xl border border-zinc-200 shadow-sm">
        <table className="min-w-full text-sm text-left">
          <thead className="bg-zinc-50 text-zinc-600">
            <tr>
              <th className="px-4 py-3">Date/Time</th>
              <th className="px-4 py-3">Enrollee</th>
              <th className="px-4 py-3">Plan</th>
              <th className="px-4 py-3">Benefits</th>
              <th className="px-4 py-3">Notes</th>
              <th className="px-4 py-3">User</th>
              <th className="px-4 py-3">Facility</th>
            </tr>
          </thead>
          <tbody>
            {loading &&
              Array.from({ length: 8 }).map((_, i) => (
                <tr key={i} className="border-t">
                  <td className="px-4 py-3">
                    <div className="h-4 w-40 bg-zinc-100 rounded animate-pulse" />
                  </td>
                  <td className="px-4 py-3">
                    <div className="h-4 w-36 bg-zinc-100 rounded animate-pulse" />
                  </td>
                  <td className="px-4 py-3">
                    <div className="h-4 w-28 bg-zinc-100 rounded animate-pulse" />
                  </td>
                  <td className="px-4 py-3">
                    <div className="h-4 w-56 bg-zinc-100 rounded animate-pulse" />
                  </td>
                  <td className="px-4 py-3">
                    <div className="h-4 w-48 bg-zinc-100 rounded animate-pulse" />
                  </td>
                  <td className="px-4 py-3">
                    <div className="h-4 w-28 bg-zinc-100 rounded animate-pulse" />
                  </td>
                  <td className="px-4 py-3">
                    <div className="h-4 w-28 bg-zinc-100 rounded animate-pulse" />
                  </td>
                </tr>
              ))}

            {!loading && encounters.length === 0 && (
              <tr>
                <td colSpan="7" className="px-4 py-8 text-center text-zinc-500">
                  No encounters found for the selected filters.
                </td>
              </tr>
            )}

            {!loading &&
              encounters.map((e) => (
                <tr key={e.encounter_id} className="border-t hover:bg-zinc-50">
                  <td className="px-4 py-3">{e.encounter_dt}</td>
                  <td className="px-4 py-3">
                    <div className="font-medium text-zinc-900">{e.enrollee_id}</div>
                    <div className="text-xs text-zinc-500">{e.enrollee_name}</div>
                  </td>
                  <td className="px-4 py-3">{e.plan}</td>
                  <td className="px-4 py-3">
                    {e.benefits
                      ?.split(",")
                      .map((b) => b.trim())
                      .filter(Boolean)
                      .slice(0, 4)
                      .map((b, idx) => (
                        <span
                          key={`${e.encounter_id}-${idx}-${b}`}
                          className="inline-block rounded-full px-2 py-0.5 mr-1 mb-1 text-xs border border-zinc-200 bg-zinc-50"
                        >
                          {b}
                        </span>
                      ))}
                    {e.benefits && e.benefits.split(",").length > 4 && (
                      <span className="text-xs text-zinc-500">
                        +{e.benefits.split(",").length - 4} more
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <div className="truncate max-w-[18rem]" title={e.notes || ""}>
                      {e.notes || "—"}
                    </div>
                  </td>
                  <td className="px-4 py-3">{e.user_name || "—"}</td>
                  <td className="px-4 py-3">{e.facility || "—"}</td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      <div className="flex flex-wrap justify-between items-center gap-3">
        <div className="text-sm text-zinc-600">Page {page} of {totalPages}</div>
        <div className="space-x-2">
          <button
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            disabled={page === 1}
            className="rounded-xl px-4 py-2 border border-zinc-300 hover:bg-zinc-50 disabled:opacity-50"
          >
            Previous
          </button>
          <button
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            disabled={page === totalPages}
            className="rounded-xl px-4 py-2 border border-zinc-300 hover:bg-zinc-50 disabled:opacity-50"
          >
            Next
          </button>
        </div>
      </div>
    </div>
  );
}
