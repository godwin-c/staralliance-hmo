// Reports.jsx
import React, { useEffect, useMemo, useState } from "react";
import axios from "axios";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import * as XLSX from "xlsx";
import {
  DocumentArrowDownIcon,
  ArrowPathIcon,
  FunnelIcon,
  CalendarDaysIcon,
  Squares2X2Icon,
} from "@heroicons/react/24/outline";

// --- Column definitions (widths & formatters) ---
const ENCOUNTER_COLS = [
  { key: "encounter_dt",  label: "DATE/TIME",  width: "10rem", tdClass: "font-mono whitespace-nowrap" },
  { key: "enrollee_id",   label: "ENROLLEE ID", width: "8rem", tdClass: "whitespace-nowrap" },
  { key: "enrollee_name", label: "NAME",       width: "12rem", tdClass: "truncate whitespace-nowrap" },
  { key: "plan",          label: "PLAN",       width: "11rem", tdClass: "truncate whitespace-nowrap" },

  // 👇 allow wrapping
  { key: "benefits",      label: "BENEFITS",   width: "20rem", tdClass: "whitespace-normal break-words align-top" },
  { key: "notes",         label: "NOTES",      width: "22rem", tdClass: "whitespace-normal break-words align-top" },

  { key: "user_name",     label: "USER",       width: "11rem", tdClass: "truncate whitespace-nowrap" },
  { key: "facility",      label: "FACILITY",   width: "12rem", tdClass: "truncate whitespace-nowrap" },
];

const formatValue = (val) => {
  if (val == null) return "";
  if (typeof val === "number") return String(val);
  return String(val);
};

const Tabs = ({ value, onChange }) => {
  const tabs = [
    { key: "enrollees", label: "Enrollees" },
    { key: "encounters", label: "Encounters" },
    { key: "users", label: "Users" },
    { key: "plans", label: "Plans" },
  ];
  return (
    <div className="inline-flex rounded-xl border border-zinc-200 bg-white p-1">
      {tabs.map((t) => (
        <button
          key={t.key}
          onClick={() => onChange(t.key)}
          className={
            "px-3 py-1.5 text-sm rounded-lg " +
            (value === t.key
              ? "bg-red-600 text-white"
              : "text-zinc-700 hover:bg-zinc-50")
          }
        >
          {t.label}
        </button>
      ))}
    </div>
  );
};

export default function Reports() {
  const APP_BASE_URL = import.meta.env.VITE_APP_BASE_URL;

  const [type, setType] = useState("enrollees");
  const [data, setData] = useState([]);
  const [headers, setHeaders] = useState([]);
  const [loading, setLoading] = useState(false);
  const [sort, setSort] = useState({ field: "", direction: "asc" });

  const [filters, setFilters] = useState({
    start_date: "",
    end_date: "",
    date: "",
    enrollee_id: "",
    username: "",
    family_name: "",
    company_name: "",
    plan: "",
    status: "",
    name: "",
    role: "",
  });

  const [range, setRange] = useState("custom");

  const endpoints = useMemo(
    () => ({
      enrollees: `${APP_BASE_URL}auth/reports/enrollees`,
      encounters: `${APP_BASE_URL}auth/reports/encounters`,
      users: `${APP_BASE_URL}auth/users`,
      plans: `${APP_BASE_URL}auth/plans`,
    }),
    [APP_BASE_URL]
  );

  // Preset ranges for encounters/enrollees
  useEffect(() => {
    if (!["encounters", "enrollees"].includes(type)) return;
    if (range === "custom") return;

    const today = new Date();
    const toStr = (d) => d.toISOString().slice(0, 10);
    let start;
    const end = toStr(new Date());

    if (range === "last7") {
      const d = new Date();
      d.setDate(d.getDate() - 6);
      start = toStr(d);
    } else if (range === "last30") {
      const d = new Date();
      d.setDate(d.getDate() - 29);
      start = toStr(d);
    } else if (range === "month") {
      const d = new Date(today.getFullYear(), today.getMonth(), 1);
      start = toStr(d);
    }
    setFilters((p) => ({ ...p, start_date: start, end_date: end, date: "" }));
  }, [range, type]);

  const fetchData = async () => {
    setLoading(true);
    try {
      const url = endpoints[type];
      const params = {};
      Object.entries(filters).forEach(([k, v]) => {
        if (String(v ?? "").trim() !== "") params[k] = v;
      });

      const { data: res } = await axios.get(url, { params });

      let rows = [];
      if (Array.isArray(res)) rows = res;
      else if (Array.isArray(res?.data)) rows = res.data;
      else if (Array.isArray(res?.rows)) rows = res.rows;
      else if (Array.isArray(res?.enrollees)) rows = res.enrollees;
      else if (res?.data?.data && Array.isArray(res.data.data)) rows = res.data.data;

      setData(rows);

      if (type === "encounters") {
        setHeaders(ENCOUNTER_COLS.map((c) => c.key));
      } else {
        setHeaders(rows.length ? Object.keys(rows[0]) : []);
      }
    } catch (err) {
      console.error("Failed to load report", err);
      setData([]);
      setHeaders([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [type]);

  const onSort = (field) => {
    const direction =
      sort.field === field && sort.direction === "asc" ? "desc" : "asc";

    const sorted = [...data].sort((a, b) => {
      const av = a[field] ?? "";
      const bv = b[field] ?? "";
      if (av < bv) return direction === "asc" ? -1 : 1;
      if (av > bv) return direction === "asc" ? 1 : -1;
      return 0;
    });

    setData(sorted);
    setSort({ field, direction });
  };

  const downloadPDF = () => {
    const doc = new jsPDF({ unit: "pt", format: "a4" });
    doc.text(`${type.charAt(0).toUpperCase() + type.slice(1)} Report`, 40, 32);
    autoTable(doc, {
      startY: 48,
      head: [headers],
      body: data.map((row) => headers.map((h) => String(row[h] ?? ""))),
      styles: { fontSize: 9, cellPadding: 4 },
      headStyles: { fillColor: [220, 38, 38] },
    });
    doc.save(`${type}-report.pdf`);
  };

  const exportExcel = () => {
    const ws = XLSX.utils.json_to_sheet(data);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, `${type} Report`);
    XLSX.writeFile(wb, `${type}_report.xlsx`);
  };

  const isEnrollees = type === "enrollees";
  const isEncounters = type === "encounters";
  const isUsers = type === "users";

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
        <div className="flex items-center gap-3">
          <Squares2X2Icon className="h-6 w-6 text-zinc-500" />
          <div>
            <h1 className="text-2xl font-bold text-zinc-900">Reports</h1>
            <p className="text-sm text-zinc-600">
              Generate, filter, and export operational data.
            </p>
          </div>
        </div>
        <Tabs value={type} onChange={setType} />
      </div>

      {/* Table */}
      <div className="overflow-x-auto bg-white rounded-2xl border border-zinc-200 shadow-sm">
        {loading ? (
          <div className="p-6 text-sm text-zinc-500">Fetching data…</div>
        ) : (
          <table className="min-w-full text-sm table-fixed">
            <thead className="bg-zinc-50 sticky top-0">
              <tr>
                {(isEncounters ? ENCOUNTER_COLS.map((c) => c.key) : headers).map(
                  (h, idx) => {
                    const colDef = isEncounters ? ENCOUNTER_COLS[idx] : null;
                    const label =
                      colDef?.label || h.replace(/_/g, " ").toUpperCase();
                    const width = colDef?.width || "auto";
                    return (
                      <th
                        key={h}
                        onClick={() => onSort(h)}
                        className="px-4 py-3 text-left text-zinc-600 cursor-pointer select-none"
                        style={{ width }}
                      >
                        {label}
                        {sort.field === h &&
                          (sort.direction === "asc" ? " ▲" : " ▼")}
                      </th>
                    );
                  }
                )}
              </tr>
            </thead>

            <tbody>
              {data.length ? (
                data.map((row, i) => (
                  <tr key={i} className="border-t hover:bg-zinc-50">
                    {(isEncounters ? ENCOUNTER_COLS.map((c) => c.key) : headers).map(
                      (h, idx) => {
                        const colDef = isEncounters ? ENCOUNTER_COLS[idx] : null;
                        const tdClass = colDef?.tdClass || "";
                        const v = formatValue(row[h]);
                        return (
                          <td
                            key={h}
                            className={`px-4 py-2 ${tdClass}`}
                            title={v}
                          >
                            {v}
                          </td>
                        );
                      }
                    )}
                  </tr>
                ))
              ) : (
                <tr>
                  <td
                    className="px-4 py-10 text-center text-zinc-500"
                    colSpan={
                      isEncounters ? ENCOUNTER_COLS.length : headers.length || 1
                    }
                  >
                    No records found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
