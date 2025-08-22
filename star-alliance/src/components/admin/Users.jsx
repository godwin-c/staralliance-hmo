// src/components/admin/Users.jsx
import React, { useEffect, useMemo, useState } from "react";
import axios from "axios";
import {
  PlusIcon,
  PencilSquareIcon,
  TrashIcon,
  KeyIcon,
  XMarkIcon,
  MagnifyingGlassIcon,
  BuildingOffice2Icon,
} from "@heroicons/react/24/outline";

const Badge = ({ children, tone = "zinc" }) => (
  <span
    className={
      "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium border " +
      (tone === "green"
        ? "bg-green-50 text-green-700 border-green-200"
        : tone === "red"
        ? "bg-red-50 text-red-700 border-red-200"
        : "bg-zinc-50 text-zinc-700 border-zinc-200")
    }
  >
    {children}
  </span>
);

const SkeletonRow = () => (
  <tr className="animate-pulse">
    <td className="px-4 py-3"><div className="h-4 w-10 bg-zinc-200 rounded" /></td>
    <td className="px-4 py-3"><div className="h-4 w-40 bg-zinc-200 rounded" /></td>
    <td className="px-4 py-3"><div className="h-4 w-56 bg-zinc-200 rounded" /></td>
    <td className="px-4 py-3"><div className="h-5 w-20 bg-zinc-200 rounded-full" /></td>
    <td className="px-4 py-3"><div className="h-4 w-28 bg-zinc-200 rounded" /></td>
  </tr>
);

export default function Users() {
  const APP_BASE_URL = import.meta.env.VITE_APP_BASE_URL;

  const [users, setUsers] = useState([]);
  const [facilities, setFacilities] = useState([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState("");
  const [facilityFilter, setFacilityFilter] = useState("");
  const [error, setError] = useState("");

  // modal / form
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    name: "",
    email: "",
    role: "",
    password: "",
    facility_id: "",
  });

  // ---------- Loaders ----------
  const fetchFacilities = async () => {
    try {
      const res = await axios.get(`${APP_BASE_URL}auth/facilities`);
      // Expecting [{id, facility_name}, ...]
      setFacilities(res.data || []);
    } catch (e) {
      console.warn("Facilities fetch failed (non-blocking):", e?.response?.data || e.message);
      setFacilities([]);
    }
  };

  const fetchUsers = async (opts = {}) => {
    setLoading(true);
    setError("");
    try {
      const params = {
        name: opts.name ?? query,
        role: opts.role ?? roleFilter,
      };
      const resolvedFacility = opts.facility_id ?? facilityFilter;
      if (resolvedFacility) {
        // avoid ?? with || mixing; add only if present
        params.facility_id = resolvedFacility;
      }

      const res = await axios.get(`${APP_BASE_URL}auth/users`, { params });
      setUsers(res.data || []);
    } catch (e) {
      console.error("Error fetching users:", e);
      setError("Could not load users.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchFacilities();
    fetchUsers();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // debounced search / filters
  useEffect(() => {
    const t = setTimeout(() => fetchUsers(), 350);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query, roleFilter, facilityFilter]);

  // ---------- Modal helpers ----------
  const openCreate = () => {
    setEditing(null);
    setForm({ name: "", email: "", role: "", password: "", facility_id: "" });
    setOpen(true);
  };

  const openEdit = (u) => {
    setEditing(u);
    setForm({
      name: u.name || "",
      email: u.email || "",
      role: u.role || "",
      password: "",
      facility_id: u.facility_id ?? "",
    });
    setOpen(true);
  };

  const close = () => {
    if (saving) return;
    setOpen(false);
    setEditing(null);
    setForm({ name: "", email: "", role: "", password: "", facility_id: "" });
  };

  const onChange = (e) => {
    const { name, value } = e.target;
    setForm((p) => ({ ...p, [name]: value }));
  };

  const validEmail = useMemo(
    () => /^\S+@\S+\.\S+$/.test(form.email || ""),
    [form.email]
  );

  // ---------- Actions ----------
  const save = async () => {
    if (!form.name.trim()) return alert("Enter a name.");
    if (!validEmail) return alert("Enter a valid email address.");
    if (!form.role) return alert("Select a role.");

    setSaving(true);
    try {
      if (editing) {
        await axios.put(`${APP_BASE_URL}auth/users/${editing.id}`, {
          name: form.name,
          email: form.email,
          role: form.role,
          facility_id: form.facility_id || null,
        });
      } else {
        await axios.post(`${APP_BASE_URL}auth/users`, {
          name: form.name,
          email: form.email,
          role: form.role,
          password: form.password || undefined, // optional; backend will generate if missing
          facility_id: form.facility_id || null,
        });
      }
      close();
      fetchUsers();
    } catch (e) {
      console.error("Error saving user:", e);
      alert(e?.response?.data?.message || "Failed to save user.");
    } finally {
      setSaving(false);
    }
  };

  const remove = async (id) => {
    if (!confirm("Delete this user?")) return;
    try {
      await axios.delete(`${APP_BASE_URL}auth/users/${id}`);
      fetchUsers();
    } catch (e) {
      console.error("Error deleting user:", e);
      alert(e?.response?.data?.error || "Failed to delete user.");
    }
  };

  const resetPassword = async (id) => {
    if (!confirm("Reset password to default for this user?")) return;
    try {
      const { data } = await axios.patch(`${APP_BASE_URL}auth/users/${id}/reset-password`);
      alert(
        data?.newPassword
          ? `Password reset. New temporary password: ${data.newPassword}`
          : "Password reset."
      );
    } catch (e) {
      console.error("Error resetting password:", e);
      alert(e?.response?.data?.error || "Failed to reset password.");
    }
  };

  // ---------- UI ----------
  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-zinc-900">User Accounts</h1>
          <p className="text-sm text-zinc-600">
            Manage staff and admins. Use search & filters to find people fast.
          </p>
        </div>
        <button
          onClick={openCreate}
          className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-4 py-2.5 text-white font-medium shadow-sm hover:bg-red-700"
        >
          <PlusIcon className="h-5 w-5" />
          Add User
        </button>
      </div>

      {/* Filters */}
      <div className="bg-white border border-zinc-200 rounded-2xl p-4 shadow-sm">
        <div className="flex flex-col md:flex-row gap-3">
          <div className="relative flex-1">
            <MagnifyingGlassIcon className="h-5 w-5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search by name…"
              className="w-full pl-10 pr-3 py-2.5 rounded-xl border border-zinc-300 focus:outline-none focus:ring-2 focus:ring-red-600"
            />
          </div>

          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className="w-full md:w-44 px-3 py-2.5 rounded-xl border border-zinc-300 focus:outline-none focus:ring-2 focus:ring-red-600"
          >
            <option value="">All roles</option>
            <option value="admin">Admin</option>
            <option value="staff">Staff</option>
          </select>

          <div className="relative w-full md:w-56">
            <BuildingOffice2Icon className="h-5 w-5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <select
              value={facilityFilter}
              onChange={(e) => setFacilityFilter(e.target.value)}
              className="w-full pl-10 pr-3 py-2.5 rounded-xl border border-zinc-300 focus:outline-none focus:ring-2 focus:ring-red-600"
            >
              <option value="">All facilities</option>
              {facilities.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.facility_name}
                </option>
              ))}
            </select>
          </div>

          <button
            onClick={() => {
              setQuery("");
              setRoleFilter("");
              setFacilityFilter("");
            }}
            className="rounded-xl px-3 py-2.5 border border-zinc-300 hover:bg-zinc-50"
          >
            Clear
          </button>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white border border-zinc-200 rounded-2xl shadow-sm overflow-x-auto">
        <table className="min-w-full text-sm">
          <thead className="bg-zinc-50 text-zinc-600">
            <tr>
              <th className="px-4 py-3 text-left font-medium">ID</th>
              <th className="px-4 py-3 text-left font-medium">Name</th>
              <th className="px-4 py-3 text-left font-medium">Email</th>
              <th className="px-4 py-3 text-left font-medium">Role</th>
              <th className="px-4 py-3 text-left font-medium">Facility</th>
              <th className="px-4 py-3 text-right font-medium">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-100">
            {loading && (
              <>
                <SkeletonRow />
                <SkeletonRow />
                <SkeletonRow />
              </>
            )}

            {!loading && users.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-10 text-center text-zinc-500">
                  No users found.
                </td>
              </tr>
            )}

            {!loading &&
              users.map((u) => {
                const facName =
                  facilities.find((f) => String(f.id) === String(u.facility_id))
                    ?.facility_name || "—";
                return (
                  <tr key={u.id} className="hover:bg-zinc-50">
                    <td className="px-4 py-3">{u.id}</td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-zinc-900">{u.name}</div>
                    </td>
                    <td className="px-4 py-3 text-zinc-700">{u.email}</td>
                    <td className="px-4 py-3">
                      <Badge tone={u.role === "admin" ? "green" : "zinc"}>{u.role}</Badge>
                    </td>
                    <td className="px-4 py-3 text-zinc-700">{facName}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          onClick={() => resetPassword(u.id)}
                          className="p-2 rounded-lg hover:bg-zinc-100"
                          title="Reset password"
                        >
                          <KeyIcon className="h-5 w-5 text-amber-600" />
                        </button>
                        <button
                          onClick={() => openEdit(u)}
                          className="p-2 rounded-lg hover:bg-zinc-100"
                          title="Edit"
                        >
                          <PencilSquareIcon className="h-5 w-5 text-blue-600" />
                        </button>
                        <button
                          onClick={() => remove(u.id)}
                          className="p-2 rounded-lg hover:bg-zinc-100"
                          title="Delete"
                        >
                          <TrashIcon className="h-5 w-5 text-red-600" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
          </tbody>
        </table>
      </div>

      {/* Slide-over modal */}
      {open && (
        <div className="fixed inset-0 z-50">
          <div
            className="absolute inset-0 bg-black/40"
            onClick={saving ? undefined : close}
          />
          <div className="absolute inset-y-0 right-0 w-full max-w-md bg-white shadow-2xl p-6 overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-semibold text-zinc-900">
                {editing ? "Edit User" : "Add User"}
              </h3>
              <button
                className="p-2 rounded-lg hover:bg-zinc-100"
                onClick={saving ? undefined : close}
                title="Close"
              >
                <XMarkIcon className="h-6 w-6 text-zinc-600" />
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-sm text-zinc-600 mb-1">Name</label>
                <input
                  name="name"
                  value={form.name}
                  onChange={onChange}
                  className="w-full px-3 py-2 rounded-xl border border-zinc-300 focus:outline-none focus:ring-2 focus:ring-red-600"
                  placeholder="Full name"
                />
              </div>

              <div>
                <label className="block text-sm text-zinc-600 mb-1">Email</label>
                <input
                  name="email"
                  type="email"
                  value={form.email}
                  onChange={onChange}
                  className={`w-full px-3 py-2 rounded-xl border ${
                    form.email
                      ? validEmail
                        ? "border-zinc-300"
                        : "border-red-300"
                      : "border-zinc-300"
                  } focus:outline-none focus:ring-2 focus:ring-red-600`}
                  placeholder="name@domain.com"
                />
                {form.email && !validEmail && (
                  <p className="text-xs text-red-600 mt-1">Invalid email</p>
                )}
              </div>

              {!editing && (
                <div>
                  <label className="block text-sm text-zinc-600 mb-1">
                    Temporary Password
                  </label>
                  <input
                    name="password"
                    type="password"
                    value={form.password || ""}
                    onChange={onChange}
                    className="w-full px-3 py-2 rounded-xl border border-zinc-300 focus:outline-none focus:ring-2 focus:ring-red-600"
                    placeholder="Optional: set an initial password"
                  />
                  <p className="text-xs text-zinc-500 mt-1">
                    Leave blank to auto-generate a secure temporary password.
                  </p>
                </div>
              )}

              <div>
                <label className="block text-sm text-zinc-600 mb-1">Role</label>
                <select
                  name="role"
                  value={form.role}
                  onChange={onChange}
                  className="w-full px-3 py-2 rounded-xl border border-zinc-300 focus:outline-none focus:ring-2 focus:ring-red-600"
                >
                  <option value="">Select role</option>
                  <option value="admin">Admin</option>
                  <option value="staff">Staff</option>
                </select>
              </div>

              <div>
                <label className="block text-sm text-zinc-600 mb-1">Facility</label>
                <select
                  name="facility_id"
                  value={form.facility_id || ""}
                  onChange={onChange}
                  className="w-full px-3 py-2 rounded-xl border border-zinc-300 focus:outline-none focus:ring-2 focus:ring-red-600"
                >
                  <option value="">— None —</option>
                  {facilities.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.facility_name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="pt-2 flex justify-end gap-2">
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
                  {saving ? "Saving…" : "Save"}
                </button>
              </div>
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
