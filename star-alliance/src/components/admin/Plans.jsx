import React, { useEffect, useMemo, useState } from "react";
import axios from "axios";
import {
  PlusIcon,
  PencilSquareIcon,
  XMarkIcon,
  MagnifyingGlassIcon,
} from "@heroicons/react/24/outline";

const Stat = ({ label, value }) => (
  <div className="flex flex-col">
    <div className="text-xs text-zinc-500">{label}</div>
    <div className="text-sm font-medium text-zinc-900">{value}</div>
  </div>
);

export default function Plans() {
  const APP_BASE_URL = import.meta.env.VITE_APP_BASE_URL;
  const [plans, setPlans] = useState([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState("");
  const [sort, setSort] = useState("plan_name");
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState(null);
  const [error, setError] = useState("");

  // form state (matches DB columns)
  const [form, setForm] = useState({
    code: "",
    plan_name: "",
    premium_naira: "",
    value_accrued: "",
    min_members: "",
    max_members: "",
    age_min: 0,
    age_max: 59,
    active: 1,
  });

  const fetchPlans = async () => {
    setLoading(true);
    setError("");
    try {
      const { data } = await axios.get(`${APP_BASE_URL}auth/plans`);
      setPlans(data || []);
    } catch (e) {
      console.error("Failed to fetch plans:", e);
      setError("Could not load plans.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPlans();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    const base = term
      ? plans.filter(
          (p) =>
            String(p.plan_name || "").toLowerCase().includes(term) ||
            String(p.code || "").toLowerCase().includes(term)
        )
      : plans;

    const by = (a, b, k) =>
      String(a[k] ?? "").localeCompare(String(b[k] ?? ""), undefined, {
        numeric: true,
      });

    return [...base].sort((a, b) => by(a, b, sort));
  }, [plans, q, sort]);

  const openCreate = () => {
    setEditing(null);
    setForm({
      code: "",
      plan_name: "",
      premium_naira: "",
      value_accrued: "",
      min_members: "",
      max_members: "",
      age_min: 0,
      age_max: 59,
      active: 1,
    });
    setOpen(true);
  };

  const openEdit = (p) => {
    setEditing(p);
    setForm({
      code: p.code ?? "",
      plan_name: p.plan_name ?? "",
      premium_naira: p.premium_naira ?? "",
      value_accrued: p.value_accrued ?? "",
      min_members: p.min_members ?? "",
      max_members: p.max_members ?? "",
      age_min: p.age_min ?? 0,
      age_max: p.age_max ?? 59,
      active: p.active ?? 1,
    });
    setOpen(true);
  };

  const close = () => {
    if (saving) return;
    setOpen(false);
    setEditing(null);
  };

  const onChange = (e) => {
    const { name, value, type } = e.target;
    setForm((p) => ({
      ...p,
      [name]:
        type === "number"
          ? value === "" ? "" : Number(value)
          : name === "active"
          ? Number(value)
          : value,
    }));
  };

  const save = async () => {
    // basic validation
    if (!form.code.trim()) return alert("Enter a unique plan code.");
    if (!form.plan_name.trim()) return alert("Enter a plan name.");

    setSaving(true);
    try {
      if (editing) {
        await axios.put(`${APP_BASE_URL}auth/plans/${editing.id}`, form);
      } else {
        await axios.post(`${APP_BASE_URL}auth/plans`, form);
      }
      close();
      fetchPlans();
    } catch (e) {
      console.error("Failed to save plan:", e);
      alert(
        e?.response?.data?.message || "Failed to save plan. Please try again."
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-zinc-900">Healthcare Plans</h1>
          <p className="text-sm text-zinc-600">
            Configure plan pricing, member limits, and enrollment age ranges.
          </p>
        </div>
        <button
          onClick={openCreate}
          className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-4 py-2.5 text-white font-medium shadow-sm hover:bg-red-700"
        >
          <PlusIcon className="h-5 w-5" />
          Add Plan
        </button>
      </div>

      {/* Toolbar */}
      <div className="bg-white border border-zinc-200 rounded-2xl p-4 shadow-sm">
        <div className="flex flex-col md:flex-row gap-3">
          <div className="relative flex-1">
            <MagnifyingGlassIcon className="h-5 w-5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search by plan name or code…"
              className="w-full pl-10 pr-3 py-2.5 rounded-xl border border-zinc-300 focus:outline-none focus:ring-2 focus:ring-red-600"
            />
          </div>
          <select
            value={sort}
            onChange={(e) => setSort(e.target.value)}
            className="w-full md:w-56 px-3 py-2.5 rounded-xl border border-zinc-300 focus:outline-none focus:ring-2 focus:ring-red-600"
          >
            <option value="plan_name">Sort: Name</option>
            <option value="code">Sort: Code</option>
            <option value="premium_naira">Sort: Premium</option>
          </select>
          <button
            onClick={() => {
              setQ("");
              setSort("plan_name");
            }}
            className="rounded-xl px-3 py-2.5 border border-zinc-300 hover:bg-zinc-50"
          >
            Clear
          </button>
        </div>
      </div>

      {/* Grid */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {loading &&
          Array.from({ length: 6 }).map((_, i) => (
            <div
              key={i}
              className="h-40 bg-zinc-100 rounded-2xl animate-pulse"
            />
          ))}

        {!loading && filtered.length === 0 && (
          <div className="col-span-full text-center text-zinc-500 py-10 border border-dashed border-zinc-300 rounded-2xl">
            No plans found.
          </div>
        )}

        {!loading &&
          filtered.map((p) => (
            <div
              key={p.id}
              className="bg-white border border-zinc-200 rounded-2xl shadow-sm p-5 hover:shadow-md transition"
            >
              <div className="flex items-start justify-between">
                <div>
                  <div className="text-sm text-zinc-500">{p.code}</div>
                  <div className="text-lg font-semibold text-zinc-900">
                    {p.plan_name}
                  </div>
                </div>
                <button
                  onClick={() => openEdit(p)}
                  className="p-2 rounded-lg hover:bg-zinc-100"
                  title="Edit plan"
                >
                  <PencilSquareIcon className="h-5 w-5 text-blue-600" />
                </button>
              </div>

              <div className="mt-4 grid grid-cols-2 gap-3">
                <Stat
                  label="Premium (₦)"
                  value={Number(p.premium_naira || 0).toLocaleString()}
                />
                <Stat
                  label="Value Accrued (₦)"
                  value={Number(p.value_accrued || 0).toLocaleString()}
                />
                <Stat label="Min Members" value={p.min_members ?? "—"} />
                <Stat label="Max Members" value={p.max_members ?? "—"} />
                <Stat label="Age Min" value={p.age_min ?? 0} />
                <Stat label="Age Max" value={p.age_max ?? 59} />
                <Stat label="Active" value={p.active ? "Yes" : "No"} />
              </div>
            </div>
          ))}
      </div>

      {/* Slide-over (Add/Edit) */}
      {open && (
        <div className="fixed inset-0 z-50">
          <div className="absolute inset-0 bg-black/40" onClick={close} />
          <div className="absolute inset-y-0 right-0 w-full max-w-xl bg-white shadow-2xl p-6 overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-zinc-900">
                {editing ? "Edit Plan" : "Add Plan"}
              </h3>
              <button
                className="p-2 rounded-lg hover:bg-zinc-100"
                onClick={close}
              >
                <XMarkIcon className="h-6 w-6 text-zinc-600" />
              </button>
            </div>

            <div className="grid md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm text-zinc-600 mb-1">Code</label>
                <input
                  name="code"
                  value={form.code}
                  onChange={onChange}
                  placeholder="e.g. GROUP, FAMILY"
                  className="w-full px-3 py-2 rounded-xl border border-zinc-300 focus:outline-none focus:ring-2 focus:ring-red-600"
                />
              </div>
              <div>
                <label className="block text-sm text-zinc-600 mb-1">
                  Plan Name
                </label>
                <input
                  name="plan_name"
                  value={form.plan_name}
                  onChange={onChange}
                  placeholder="Display name"
                  className="w-full px-3 py-2 rounded-xl border border-zinc-300 focus:outline-none focus:ring-2 focus:ring-red-600"
                />
              </div>

              <div>
                <label className="block text-sm text-zinc-600 mb-1">
                  Premium (₦)
                </label>
                <input
                  type="number"
                  name="premium_naira"
                  value={form.premium_naira}
                  onChange={onChange}
                  min="0"
                  step="0.01"
                  className="w-full px-3 py-2 rounded-xl border border-zinc-300 focus:outline-none focus:ring-2 focus:ring-red-600"
                />
              </div>
              <div>
                <label className="block text-sm text-zinc-600 mb-1">
                  Value Accrued (₦)
                </label>
                <input
                  type="number"
                  name="value_accrued"
                  value={form.value_accrued}
                  onChange={onChange}
                  min="0"
                  step="0.01"
                  className="w-full px-3 py-2 rounded-xl border border-zinc-300 focus:outline-none focus:ring-2 focus:ring-red-600"
                />
              </div>

              <div>
                <label className="block text-sm text-zinc-600 mb-1">
                  Min Members
                </label>
                <input
                  type="number"
                  name="min_members"
                  value={form.min_members}
                  onChange={onChange}
                  min="0"
                  className="w-full px-3 py-2 rounded-xl border border-zinc-300 focus:outline-none focus:ring-2 focus:ring-red-600"
                />
              </div>
              <div>
                <label className="block text-sm text-zinc-600 mb-1">
                  Max Members
                </label>
                <input
                  type="number"
                  name="max_members"
                  value={form.max_members}
                  onChange={onChange}
                  min="0"
                  className="w-full px-3 py-2 rounded-xl border border-zinc-300 focus:outline-none focus:ring-2 focus:ring-red-600"
                />
              </div>

              <div>
                <label className="block text-sm text-zinc-600 mb-1">
                  Age Min
                </label>
                <input
                  type="number"
                  name="age_min"
                  value={form.age_min}
                  onChange={onChange}
                  min="0"
                  className="w-full px-3 py-2 rounded-xl border border-zinc-300 focus:outline-none focus:ring-2 focus:ring-red-600"
                />
              </div>
              <div>
                <label className="block text-sm text-zinc-600 mb-1">
                  Age Max
                </label>
                <input
                  type="number"
                  name="age_max"
                  value={form.age_max}
                  onChange={onChange}
                  min="0"
                  className="w-full px-3 py-2 rounded-xl border border-zinc-300 focus:outline-none focus:ring-2 focus:ring-red-600"
                />
              </div>

              <div>
                <label className="block text-sm text-zinc-600 mb-1">
                  Active
                </label>
                <select
                  name="active"
                  value={form.active}
                  onChange={onChange}
                  className="w-full px-3 py-2 rounded-xl border border-zinc-300 focus:outline-none focus:ring-2 focus:ring-red-600"
                >
                  <option value={1}>Yes</option>
                  <option value={0}>No</option>
                </select>
              </div>
            </div>

            <div className="mt-6 flex justify-end gap-2">
              <button
                onClick={close}
                disabled={saving}
                className="rounded-xl px-4 py-2 border border-zinc-300 hover:bg-zinc-50 disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                onClick={save}
                disabled={saving}
                className="rounded-xl px-4 py-2 bg-red-600 text-white font-medium hover:bg-red-700 disabled:opacity-50"
              >
                {saving ? "Saving…" : "Save Plan"}
              </button>
            </div>
          </div>
        </div>
      )}

      {error && (
        <div className="fixed bottom-4 right-4 rounded-lg bg-red-600 text-white px-4 py-2 shadow-lg">
          {error}
        </div>
      )}
    </div>
  );
}
