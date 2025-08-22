import React, { useState } from "react";
import EnrolleeCard from "./forms/EnrolleeCard.jsx";
import NoteInput from "./forms/NoteInput.jsx";

export default function CreateEncounter() {
  const [enrolleeId, setEnrolleeId] = useState("");
  const [enrollee, setEnrollee] = useState(null);
  const [grouped, setGrouped] = useState({});
  const [note, setNote] = useState("");
  const [loadingSearch, setLoadingSearch] = useState(false);
  const [loadingSubmit, setLoadingSubmit] = useState(false);
  const [form, setForm] = useState({});
  const [errorsByBenefit, setErrorsByBenefit] = useState({});

  const APP_BASE_URL = import.meta.env.VITE_APP_BASE_URL;
  const email = localStorage.getItem("email") || "admin@staralliance.com";

  const isExhausted = (b) =>
    (b.visit_limit  != null && Number(b.visits_left  ?? 0) <= 0) ||
    (b.use_limit    != null && Number(b.uses_left    ?? 0) <= 0) ||
    (b.amount_limit != null && Number(b.amount_left  ?? 0) <= 0);

  const scopeLabel = (s) =>
    s === "per_lifetime" ? "Per lifetime" :
    s === "per_day"      ? "Per day" :
    s === "per_encounter"? "Per encounter" :
                           "Per policy year";

  const fetchEnrollee = async () => {
    const id = enrolleeId.trim();
    if (!id) return alert("Enter Enrollee ID");
    setLoadingSearch(true);
    setErrorsByBenefit({});
    try {
      const res = await fetch(`${APP_BASE_URL}auth/eligibility/${encodeURIComponent(id)}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Failed to fetch");
      setEnrollee(data.enrollee);
      setGrouped(data.benefits || {});
      setForm({});
    } catch (e) {
      alert(e.message);
      setEnrollee(null);
      setGrouped({});
    } finally {
      setLoadingSearch(false);
    }
  };

  const toggleBenefit = (b) => {
    if (isExhausted(b)) return;
    setForm((prev) => {
      const next = { ...prev };
      const existing = next[b.benefit_id] || {};
      const checked = !existing.checked;
      next[b.benefit_id] = {
        checked,
        quantity: b.use_limit    != null ? (existing.quantity ?? 1) : null,
        amount:   b.amount_limit != null ? (existing.amount   ?? 0) : null,
      };
      return next;
    });
    setErrorsByBenefit((p) => {
      const cp = { ...p };
      delete cp[b.benefit_id];
      return cp;
    });
  };

  const updateQty = (benefit_id, v) =>
    setForm((p) => ({ ...p, [benefit_id]: { ...p[benefit_id], quantity: v } }));

  const updateAmt = (benefit_id, v) =>
    setForm((p) => ({ ...p, [benefit_id]: { ...p[benefit_id], amount: v } }));

  const handleSubmit = async () => {
  if (!enrollee) return;

  const selected = [];
  // use for..of to allow early return
  for (const arr of Object.values(grouped)) {
    for (const b of arr) {
      const s = form[b.benefit_id];
      if (!s?.checked) continue;

      if (b.use_limit != null) {
        const q = Number(s.quantity);
        if (!Number.isFinite(q) || q < 1) {
          alert(`Enter a valid quantity (≥ 1) for "${b.benefit_name}".`);
          return;
        }
      }

      // amount validation (when amount limit applies)
     if (b.amount_limit != null) {
        const a = Number(s.amount);
        if (!Number.isFinite(a) || a <= 0) {
          alert(`Enter a valid amount (> 0) for "${b.benefit_name}".`);
          return; // stops submission
        }
      }

      selected.push({
        benefit_id: b.benefit_id,
        quantity: b.use_limit    != null ? Number(s.quantity) : null,
        amount:   b.amount_limit != null ? Number(s.amount)   : null,
      });
    }
  }

  if (!selected.length) {
    alert("Select at least one benefit.");
    return;
  }

  setLoadingSubmit(true);
  setErrorsByBenefit({});
  try {
    const payload = {
      enrolleeId: enrollee.enrollee_id,
      note,
      email: localStorage.getItem("email") || "admin@staralliance.com",
      benefits: selected,
    };

    const payloadJson = JSON.stringify(payload);
    console.log("Payload : " + payloadJson);

    const res = await fetch(`${APP_BASE_URL}auth/encounters`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: payloadJson,
    });
    const data = await res.json();

    if (res.status === 422 && data?.errors?.length) {
      const map = {};
      for (const e of data.errors) map[e.benefit_id] = e.code;
      setErrorsByBenefit(map);
      alert("Some limits were exceeded. Please review highlighted items.");
      return;
    }
    if (!res.ok) throw new Error(data.message || "Failed to save");

    alert("✅ Encounter saved");
    setNote("");
    setForm({});
    setErrorsByBenefit({});
    // refresh eligibility so balances update immediately
    await fetchEnrollee();
  } catch (e) {
    alert(`❌ ${e.message}`);
  } finally {
    setLoadingSubmit(false);
  }
};


  return (
    <div className="p-6 max-w-5xl mx-auto bg-white shadow-lg rounded-lg space-y-6">
      <h1 className="text-2xl font-bold text-gray-800 border-b pb-2">Create Encounter</h1>

      {/* Search */}
      <div className="bg-gray-50 p-5 rounded-lg shadow-sm space-y-3">
        <label className="block font-semibold text-gray-700">Enrollee ID</label>
        <div className="flex gap-3">
          <input
            className="flex-1 px-4 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500"
            value={enrolleeId}
            onChange={(e) => setEnrolleeId(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && fetchEnrollee()}
            placeholder="Enter Enrollee ID"
          />
          <button
            onClick={fetchEnrollee}
            disabled={loadingSearch}
            className={`px-5 py-2 rounded-lg text-white ${loadingSearch ? "bg-gray-400" : "bg-red-600 hover:bg-red-700"}`}
          >
            {loadingSearch ? "Searching..." : "Search"}
          </button>
        </div>
      </div>

      {/* Enrollee + Benefits */}
      {enrollee && (
        <div className="space-y-6">
          <EnrolleeCard enrollee={enrollee} />

          {Object.entries(grouped).map(([category, benefits]) => (
            <div key={category} className="bg-gray-50 p-5 rounded-lg shadow-sm">
              <h2 className="font-semibold text-gray-700 mb-3">{category}</h2>

              <div className="space-y-3">
                {benefits.map((b) => {
                  const sel = form[b.benefit_id] || {};
                  const checked = !!sel.checked;
                  const exhausted = isExhausted(b);
                  const errorCode = errorsByBenefit[b.benefit_id];

                  const wrapperClasses = exhausted
                    ? "bg-red-50 border-red-300"
                    : checked
                    ? "bg-green-50 border-green-400"
                    : "bg-white hover:bg-gray-100";
                  const errorClasses = errorCode ? "border-red-400 ring-1 ring-red-200" : "";

                  return (
                    <div
                      key={b.benefit_id}
                      className={`p-4 border rounded-lg ${wrapperClasses} ${errorClasses}`}
                    >
                      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-2">
                        <label
                          className={`flex items-center gap-3 ${exhausted ? "cursor-not-allowed opacity-60" : "cursor-pointer"}`}
                          onClick={() => !exhausted && toggleBenefit(b)}
                        >
                          <input type="checkbox" checked={checked} readOnly disabled={exhausted} />
                          <span className="font-medium">{b.benefit_name}</span>
                        </label>

                        <div className="flex flex-wrap gap-2">
                          {/* scope chip */}
                          {b.per_scope && (
                            <span className="inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium border bg-zinc-50 text-zinc-700 border-zinc-200">
                              {scopeLabel(b.per_scope)}
                            </span>
                          )}

                          {b.visit_limit != null && (
                            <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium border ${
                              (b.visits_left ?? null) === 0
                                ? "bg-red-50 text-red-700 border-red-200"
                                : "bg-zinc-50 text-zinc-700 border-zinc-200"
                            }`}>
                              Visits: {Number(b.visits_used || 0)}/{b.visit_limit}
                              {b.visits_left != null && ` • ${b.visits_left} left`}
                            </span>
                          )}
                          {b.use_limit != null && (
                            <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium border ${
                              (b.uses_left ?? null) === 0
                                ? "bg-red-50 text-red-700 border-red-200"
                                : "bg-zinc-50 text-zinc-700 border-zinc-200"
                            }`}>
                              Uses: {Number(b.uses_used || 0)}/{b.use_limit}
                              {b.uses_left != null && ` • ${b.uses_left} left`}
                            </span>
                          )}
                          {b.amount_limit != null && (
                            <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium border ${
                              (b.amount_left ?? null) === 0
                                ? "bg-red-50 text-red-700 border-red-200"
                                : "bg-zinc-50 text-zinc-700 border-zinc-200"
                            }`}>
                              ₦{Number(b.amount_used || 0).toLocaleString()} / ₦{Number(b.amount_limit).toLocaleString()}
                              {b.amount_left != null && ` • ₦${Number(b.amount_left).toLocaleString()} left`}
                            </span>
                          )}
                          {exhausted && (
                            <span className="inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium border bg-red-100 text-red-700 border-red-200">
                              Exhausted
                            </span>
                          )}
                          {errorCode && (
                            <span className="inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium border bg-red-50 text-red-700 border-red-200">
                              {errorCode === "VISIT_LIMIT_EXCEEDED" && "Visit limit exceeded"}
                              {errorCode === "USE_LIMIT_EXCEEDED" && "Use limit exceeded"}
                              {errorCode === "AMOUNT_LIMIT_EXCEEDED" && "Amount limit exceeded"}
                            </span>
                          )}
                        </div>
                      </div>

                      {checked && !exhausted && (
                        <div className="mt-3 grid grid-cols-1 md:grid-cols-3 gap-3">
                          {b.use_limit != null && (
                            <div>
                              <label className="block text-sm text-gray-600">Quantity</label>
                              <input
                                type="number"
                                min="1"
                                value={sel.quantity ?? 1}
                                onChange={(e) => updateQty(b.benefit_id, e.target.value)}
                                className="w-full px-3 py-2 border rounded"
                              />
                              <p className="text-xs text-gray-500 mt-1">
                                Limit: {b.use_limit} • {b.uses_left ?? 0} left
                              </p>
                            </div>
                          )}
                          {b.amount_limit != null && (
                            <div>
                              <label className="block text-sm text-gray-600">Amount (₦)</label>
                              <input
                                type="number"
                                min="0"
                                step="0.01"
                                value={sel.amount ?? 0}
                                onChange={(e) => updateAmt(b.benefit_id, e.target.value)}
                                className="w-full px-3 py-2 border rounded"
                              />
                              <p className="text-xs text-gray-500 mt-1">
                                Cap: ₦{Number(b.amount_limit).toLocaleString()} • ₦{Number(b.amount_left ?? 0).toLocaleString()} left
                              </p>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ))}

          <NoteInput value={note} onChange={setNote} />

          <div className="flex justify-end">
            <button
              onClick={handleSubmit}
              disabled={loadingSubmit}
              className={`px-6 py-2 rounded-lg text-white ${
                loadingSubmit ? "bg-gray-400" : "bg-green-600 hover:bg-green-700"
              }`}
            >
              {loadingSubmit ? "Saving..." : "Save Encounter"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
