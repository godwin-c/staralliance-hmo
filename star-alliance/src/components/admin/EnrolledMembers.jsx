// EnrolledMembers.jsx
import React, { useEffect, useMemo, useState } from "react";
import axios from "axios";
import {
  UsersIcon,
  MagnifyingGlassIcon,
  EllipsisHorizontalIcon,
  PencilSquareIcon,
  TrashIcon,
  PowerIcon,
  ArrowLeftIcon,
  ArrowRightIcon,
} from "@heroicons/react/24/outline";

export default function EnrolledMembers() {
  const [enrollees, setEnrollees] = useState([]);
  const [selected, setSelected] = useState(null);
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(false);
  const [menuOpenId, setMenuOpenId] = useState(null); // row action menu

  const APP_BASE_URL = import.meta.env.VITE_APP_BASE_URL;

  // 1) Safer fetch — coerce totals to a number and fall back to 0
const fetchEnrollees = async (pageNum = 1, searchTerm = "") => {
  setLoading(true);
  try {
    const res = await axios.get(
      `${APP_BASE_URL}auth/fetchAllEnrollees?page=${pageNum}&limit=10&search=${encodeURIComponent(
        searchTerm
      )}`
    );

    const payload = res?.data ?? {};
    const rows = Array.isArray(payload.enrollees) ? payload.enrollees : [];

    setEnrollees(rows);
    setTotalPages(Number(payload.totalPages ?? 1));
    setTotal(Number(payload.total ?? 0));       // <-- coerce to number
    setPage(Number(payload.page ?? pageNum));
  } catch (err) {
    console.error("Failed fetching enrollees", err);
    setTotalPages(1);
    setTotal(0);                                // <-- safe fallback
  } finally {
    setLoading(false);
  }
};


  // Debounced search
  useEffect(() => {
    const t = setTimeout(() => fetchEnrollees(1, search), 350);
    return () => clearTimeout(t);
  }, [search]);

  useEffect(() => {
    fetchEnrollees(1, "");
  }, []);

  const handlePrev = () => page > 1 && fetchEnrollees(page - 1, search);
  const handleNext = () => page < totalPages && fetchEnrollees(page + 1, search);

  const handleEditClick = (row) => {
    setSelected({ ...row });
    setIsEditOpen(true);
    setMenuOpenId(null);
  };
  const handleEditChange = (e) =>
    setSelected((p) => ({ ...p, [e.target.name]: e.target.value }));
  const handleEditSubmit = async () => {
    try {
      await axios.put(
        `${APP_BASE_URL}auth/updateEnrollee/${selected.enrollee_id}`,
        selected
      );
      setIsEditOpen(false);
      fetchEnrollees(page, search);
    } catch (err) {
      console.error("Error updating enrollee:", err);
    }
  };

  const handleDelete = async (id) => {
    setMenuOpenId(null);
    if (!confirm("Delete this enrollee?")) return;
    try {
      await axios.delete(`${APP_BASE_URL}auth/deleteEnrollee/${id}`);
      fetchEnrollees(page, search);
    } catch (err) {
      console.error("Error deleting enrollee:", err);
    }
  };

  const handleToggleStatus = async (id) => {
    setMenuOpenId(null);
    try {
      await axios.patch(`${APP_BASE_URL}auth/toggleEnrolleeStatus/${id}`);
      fetchEnrollees(page, search);
    } catch (err) {
      console.error("Failed to toggle status", err);
    }
  };

  const SkeletonRow = () => (
    <tr className="animate-pulse">
      {Array.from({ length: 9 }).map((_, i) => (
        <td key={i} className="px-4 py-3">
          <div className="h-3 w-24 bg-zinc-200 rounded" />
        </td>
      ))}
    </tr>
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div className="flex items-center gap-3">
          <div className="h-9 w-9 rounded-xl bg-red-100 text-red-700 grid place-items-center">
            <UsersIcon className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-zinc-900">Registered Enrollees</h1>
            <p className="text-sm text-zinc-600">
              Manage member records, update details, and control access.
            </p>
          </div>
        </div>
        
          <span className="text-sm text-zinc-600">
            {(Number.isFinite(Number(total)) ? Number(total) : 0).toLocaleString()} total
          </span>

      </div>

      {/* Search */}
      <div className="bg-white border border-zinc-200 rounded-2xl p-4 shadow-sm">
        <div className="relative max-w-lg">
          <MagnifyingGlassIcon className="h-5 w-5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name, email, or company…"
            className="w-full pl-10 pr-3 py-2.5 rounded-xl border border-zinc-300 focus:outline-none focus:ring-2 focus:ring-red-500"
          />
        </div>
      </div>

      {/* Table */}
      <div className="overflow-x-auto bg-white rounded-2xl border border-zinc-200 shadow-sm">
        <table className="min-w-[960px] w-full text-sm">
          <thead className="bg-zinc-50 sticky top-0 z-10">
            <tr>
              <Th>ID</Th>
              <Th>Name</Th>
              <Th>Email</Th>
              <Th>Phone</Th>
              <Th>Gender</Th>
              <Th>Plan</Th>
              <Th>Company</Th>
              <Th>Status</Th>
              <Th className="text-right pr-6">Actions</Th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <>
                <SkeletonRow />
                <SkeletonRow />
                <SkeletonRow />
              </>
            ) : enrollees.length ? (
              enrollees.map((e) => (
                <tr key={e.enrollee_id} className="border-t hover:bg-zinc-50">
                  <Td className="font-mono">{e.enrollee_id}</Td>
                  <Td className="font-medium">{e.name}</Td>
                  <Td className="text-zinc-700">{e.email}</Td>
                  <Td>{e.phone_number}</Td>
                  <Td className="capitalize">{e.gender}</Td>
                  <Td>{e.plan}</Td>
                  <Td className="truncate max-w-[14rem]" title={e.company_name}>
                    {e.company_name}
                  </Td>
                  <Td>
                    <span
                      className={
                        "inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium " +
                        (e.status === "active"
                          ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200"
                          : "bg-rose-50 text-rose-700 ring-1 ring-rose-200")
                      }
                    >
                      {e.status}
                    </span>
                  </Td>

                  {/* Row actions */}
                  <Td className="text-right">
                    <div className="relative inline-block text-left">
                      <button
                        onClick={() =>
                          setMenuOpenId((id) => (id === e.enrollee_id ? null : e.enrollee_id))
                        }
                        className="inline-flex items-center justify-center w-9 h-9 rounded-lg hover:bg-zinc-100"
                        title="Actions"
                      >
                        <EllipsisHorizontalIcon className="h-5 w-5 text-zinc-600" />
                      </button>

                      {menuOpenId === e.enrollee_id && (
                        <div
                          className="absolute right-0 mt-2 w-44 origin-top-right rounded-xl border border-zinc-200 bg-white shadow-lg ring-1 ring-black/5 z-20"
                          onMouseLeave={() => setMenuOpenId(null)}
                        >
                          <MenuItem onClick={() => handleEditClick(e)}>
                            <PencilSquareIcon className="h-4 w-4" />
                            Edit
                          </MenuItem>
                          <MenuItem onClick={() => handleToggleStatus(e.enrollee_id)}>
                            <PowerIcon className="h-4 w-4" />
                            {e.status === "active" ? "Deactivate" : "Activate"}
                          </MenuItem>
                          <MenuItem
                            danger
                            onClick={() => handleDelete(e.enrollee_id)}
                          >
                            <TrashIcon className="h-4 w-4" />
                            Delete
                          </MenuItem>
                        </div>
                      )}
                    </div>
                  </Td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={9} className="py-10 text-center text-zinc-500">
                  No results found.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      <div className="flex items-center justify-between">
        <button
          onClick={handlePrev}
          disabled={page === 1}
          className="inline-flex items-center gap-2 rounded-xl border border-zinc-300 px-3 py-2 text-sm hover:bg-zinc-50 disabled:opacity-50"
        >
          <ArrowLeftIcon className="h-4 w-4" />
          Previous
        </button>

        <div className="text-sm text-zinc-600">
          Page <span className="font-medium text-zinc-900">{page}</span> of{" "}
          <span className="font-medium text-zinc-900">{totalPages}</span>
        </div>

        <button
          onClick={handleNext}
          disabled={page === totalPages}
          className="inline-flex items-center gap-2 rounded-xl border border-zinc-300 px-3 py-2 text-sm hover:bg-zinc-50 disabled:opacity-50"
        >
          Next
          <ArrowRightIcon className="h-4 w-4" />
        </button>
      </div>

      {/* Edit Modal */}
      {isEditOpen && selected && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white shadow-xl">
            <div className="border-b px-6 py-4">
              <h3 className="text-lg font-semibold text-zinc-900">Edit Enrollee</h3>
              <p className="text-xs text-zinc-500">ID: {selected.enrollee_id}</p>
            </div>

            <div className="p-6 grid grid-cols-1 md:grid-cols-2 gap-4">
              <Input
                label="Name"
                name="name"
                value={selected.name}
                onChange={handleEditChange}
              />
              <Input
                label="Email"
                type="email"
                name="email"
                value={selected.email}
                onChange={handleEditChange}
              />
              <Input
                label="Phone"
                name="phone_number"
                value={selected.phone_number}
                onChange={handleEditChange}
              />
              <Input
                label="Company"
                name="company_name"
                value={selected.company_name}
                onChange={handleEditChange}
              />
            </div>

            <div className="flex items-center justify-end gap-3 px-6 pb-6">
              <button
                onClick={() => setIsEditOpen(false)}
                className="rounded-xl border border-zinc-300 px-4 py-2 text-sm hover:bg-zinc-50"
              >
                Cancel
              </button>
              <button
                onClick={handleEditSubmit}
                className="rounded-xl bg-red-600 px-4 py-2 text-sm text-white hover:bg-red-700"
              >
                Save Changes
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/* ---------- tiny UI helpers ---------- */

const Th = ({ children, className = "" }) => (
  <th className={`px-4 py-3 text-left text-zinc-600 font-medium ${className}`}>
    {children}
  </th>
);

const Td = ({ children, className = "" }) => (
  <td className={`px-4 py-3 align-middle ${className}`}>{children}</td>
);

const MenuItem = ({ children, onClick, danger }) => (
  <button
    onClick={onClick}
    className={
      "flex w-full items-center gap-2 px-3 py-2 text-left text-sm " +
      (danger
        ? "text-rose-600 hover:bg-rose-50"
        : "text-zinc-700 hover:bg-zinc-50")
    }
  >
    {children}
  </button>
);

const Input = ({ label, className = "", ...props }) => (
  <label className="space-y-1.5">
    <span className="text-sm text-zinc-600">{label}</span>
    <input
      {...props}
      className={
        "w-full rounded-xl border border-zinc-300 px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-red-500 " +
        className
      }
    />
  </label>
);
