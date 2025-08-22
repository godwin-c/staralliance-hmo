import { useState } from "react";
import {
  CheckCircleIcon,
  ExclamationTriangleIcon,
  ArrowPathIcon,
  ClipboardDocumentIcon,
  MagnifyingGlassIcon,
  ChevronDownIcon,
  ChevronRightIcon,
} from "@heroicons/react/24/outline";

const Badge = ({ children, tone = "zinc" }) => (
  <span
    className={
      `inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium border ` +
      (tone === "green"
        ? "bg-green-50 text-green-700 border-green-200"
        : tone === "amber"
        ? "bg-amber-50 text-amber-700 border-amber-200"
        : tone === "red"
        ? "bg-red-50 text-red-700 border-red-200"
        : "bg-zinc-50 text-zinc-700 border-zinc-200")
    }
  >
    {children}
  </span>
);

const Progress = ({ used = 0, total = 0 }) => {
  const pct = total ? Math.min(100, Math.round((used / total) * 100)) : 0;
  const tone =
    pct >= 100 ? "bg-red-500" : pct >= 75 ? "bg-amber-500" : "bg-green-600";
  return (
    <div className="w-full h-2 rounded-full bg-zinc-100 overflow-hidden">
      <div className={`h-full ${tone}`} style={{ width: `${pct}%` }} />
    </div>
  );
};

function withSlash(base = "") {
  return base.endsWith("/") ? base : base + "/";
}
function fmt(dtStr) {
  if (!dtStr) return "—";
  const d = new Date(dtStr.replace(" ", "T"));
  return isNaN(d) ? dtStr : d.toLocaleString();
}

export default function CheckEligibility() {
  const [enrolleeId, setEnrolleeId] = useState("");
  const [data, setData] = useState(null); // server payload
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [expanded, setExpanded] = useState({}); // category -> bool
  const APP_BASE_RAW = import.meta.env.VITE_APP_BASE_URL || "http://localhost:5000/";
  const APP_BASE_URL = withSlash(APP_BASE_RAW);

  const fetchEligibility = async () => {
    const q = enrolleeId.trim();
    if (!q) {
      setError("Please enter an Enrollee ID");
      return;
    }
    setError("");
    setData(null);
    setExpanded({});
    setLoading(true);
    try {
      const res = await fetch(`${APP_BASE_URL}auth/eligibility/${encodeURIComponent(q)}`);
      const payload = await res.json();
      if (!res.ok) throw new Error(payload?.message || "Failed to fetch");

      setData(payload);

      // Expand categories only when eligible (there will be benefits)
      if (payload?.eligible && payload?.benefits) {
        const exp = {};
        Object.keys(payload.benefits || {}).forEach((c) => (exp[c] = true));
        setExpanded(exp);
      }
    } catch (e) {
      setError(e.message || "An error occurred while fetching enrollee data.");
    } finally {
      setLoading(false);
    }
  };

  const copyId = async () => {
    try {
      await navigator.clipboard.writeText(enrolleeId.trim());
    } catch {}
  };

  const categories = data?.benefits ? Object.entries(data.benefits) : [];
  const eligible = data?.eligible === true;
  const reason = data?.reason || null;

  return (
    <div className="mx-auto max-w-5xl w-full p-6 space-y-8">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-zinc-900">
            Check Eligibility
          </h2>
          <p className="text-sm text-zinc-600">
            Verify plan benefits, usage to date, and remaining balances.
          </p>
        </div>
      </div>

      {/* Search */}
      <div className="bg-white rounded-2xl border border-zinc-200 shadow-sm p-4 md:p-5">
        <div className="flex flex-col md:flex-row gap-3">
          <div className="relative flex-1">
            <MagnifyingGlassIcon className="h-5 w-5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Enter Enrollee ID (e.g., Star-AB123)"
              value={enrolleeId}
              onChange={(e) => setEnrolleeId(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && fetchEligibility()}
              className="w-full pl-10 pr-10 py-2.5 rounded-xl border border-zinc-300 focus:outline-none focus:ring-2 focus:ring-red-600"
            />
            {enrolleeId && (
              <button
                onClick={copyId}
                className="absolute right-2 top-1/2 -translate-y-1/2 p-2 rounded-lg hover:bg-zinc-100"
                title="Copy Enrollee ID"
              >
                <ClipboardDocumentIcon className="h-5 w-5 text-zinc-500" />
              </button>
            )}
          </div>
          <button
            onClick={fetchEligibility}
            disabled={loading}
            className={`inline-flex items-center justify-center rounded-xl px-5 py-2.5 text-white font-medium ${
              loading ? "bg-zinc-400" : "bg-red-600 hover:bg-red-700"
            }`}
          >
            {loading ? (
              <>
                <ArrowPathIcon className="h-5 w-5 mr-2 animate-spin" />
                Searching…
              </>
            ) : (
              "Search"
            )}
          </button>
        </div>
        {error && (
          <div className="mt-3 inline-flex items-center gap-2 text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
            <ExclamationTriangleIcon className="h-5 w-5" />
            <span className="text-sm">{error}</span>
          </div>
        )}
      </div>

      {/* Loading skeleton */}
      {loading && (
        <div className="space-y-4">
          <div className="h-28 rounded-2xl bg-zinc-100 animate-pulse" />
          <div className="h-16 rounded-2xl bg-zinc-100 animate-pulse" />
          <div className="h-40 rounded-2xl bg-zinc-100 animate-pulse" />
        </div>
      )}

      {/* Results */}
      {!loading && data && (
        <>
          {/* Enrollee card */}
          <div className="bg-white rounded-2xl border border-zinc-200 shadow-sm p-6">
            <div className="flex items-start justify-between">
              <div className="space-y-1">
                <div className="text-sm text-zinc-500">Enrollee</div>
                <div className="text-xl font-semibold text-zinc-900">
                  {data.enrollee?.name || "—"}
                </div>
                <div className="text-sm text-zinc-600">
                  ID:{" "}
                  <span className="font-medium">
                    {data.enrollee?.enrollee_id || "—"}
                  </span>
                </div>
              </div>
              <div className="text-right space-y-1">
                <Badge tone="zinc">{data.enrollee?.plan || "—"}</Badge>
                {!eligible && reason === "inactive" && (
                  <div className="mt-2">
                    <Badge tone="red">Deactivated</Badge>
                  </div>
                )}
                {!eligible && reason === "no_active_coverage" && (
                  <div className="mt-2">
                    <Badge tone="amber">No active coverage today</Badge>
                  </div>
                )}
                {eligible && <div className="mt-2"><Badge tone="green">Covered now</Badge></div>}
              </div>
            </div>

            {/* Reason banners */}
            {!eligible && reason === "inactive" && (
              <div className="mt-4 inline-flex items-center gap-2 text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                <ExclamationTriangleIcon className="h-5 w-5" />
                <span className="text-sm">This enrollee is deactivated and not eligible for services.</span>
              </div>
            )}

            {!eligible && reason === "no_active_coverage" && (
              <div className="mt-4 inline-flex items-center gap-2 text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
                <ExclamationTriangleIcon className="h-5 w-5" />
                <span className="text-sm">
                  No active coverage on today’s date. Policy window:{" "}
                  <strong>{fmt(data.policy_window?.start)}</strong> –{" "}
                  <strong>{fmt(data.policy_window?.end)}</strong>.
                </span>
              </div>
            )}
          </div>

          {/* Benefits grid (only when eligible) */}
          {eligible ? (
            <div className="bg-white rounded-2xl border border-zinc-200 shadow-sm">
              <div className="p-6 border-b border-zinc-200">
                <div className="flex items-center justify-between">
                  <h3 className="text-lg font-semibold text-zinc-900">
                    Plan Benefits & Usage
                  </h3>
                  {categories.length > 0 ? (
                    <Badge tone="green">
                      <CheckCircleIcon className="h-4 w-4 mr-1" />
                      {categories.length} categories
                    </Badge>
                  ) : (
                    <Badge tone="amber">No configured benefits</Badge>
                  )}
                </div>
              </div>

              {categories.length === 0 ? (
                <div className="p-6 text-sm text-zinc-600">
                  No benefits configured for this plan.
                </div>
              ) : (
                <div className="divide-y divide-zinc-200">
                  {categories.map(([category, items]) => {
                    const open = expanded[category];
                    return (
                      <section key={category} className="p-6">
                        <button
                          className="w-full flex items-center justify-between text-left"
                          onClick={() =>
                            setExpanded((p) => ({ ...p, [category]: !open }))
                          }
                        >
                          <div className="flex items-center gap-3">
                            {open ? (
                              <ChevronDownIcon className="h-5 w-5 text-zinc-400" />
                            ) : (
                              <ChevronRightIcon className="h-5 w-5 text-zinc-400" />
                            )}
                            <h4 className="text-base font-semibold text-zinc-900">
                              {category}
                            </h4>
                            <Badge>{items.length} items</Badge>
                          </div>
                        </button>

                        {open && (
                          <div className="mt-4 grid gap-4">
                            {items.map((b) => {
                              const visitLimited = b.visit_limit != null;
                              const useLimited = b.use_limit != null;
                              const amountLimited = b.amount_limit != null;

                              const visitsUsed = Number(b.visits_used || 0);
                              const usesUsed = Number(b.uses_used || 0);
                              const amountUsed = Number(b.amount_used || 0);

                              const exhausted =
                                (visitLimited && Math.max(0, b.visit_limit - visitsUsed) === 0) ||
                                (useLimited && Math.max(0, b.use_limit - usesUsed) === 0) ||
                                (amountLimited && Math.max(0, Number(b.amount_limit) - amountUsed) === 0);

                              return (
                                <div
                                  key={b.benefit_id}
                                  className={`rounded-xl border p-4 ${
                                    exhausted
                                      ? "bg-red-50 border-red-200"
                                      : "bg-zinc-50 border-zinc-200"
                                  }`}
                                >
                                  <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-2">
                                    <div className="font-medium text-zinc-900">
                                      {b.benefit_name}
                                    </div>
                                    <div className="flex flex-wrap gap-2">
                                      {visitLimited && (
                                        <Badge tone={Math.max(0, b.visit_limit - visitsUsed) === 0 ? "red" : "zinc"}>
                                          Visits: {visitsUsed}/{b.visit_limit}
                                        </Badge>
                                      )}
                                      {useLimited && (
                                        <Badge tone={Math.max(0, b.use_limit - usesUsed) === 0 ? "red" : "zinc"}>
                                          Uses: {usesUsed}/{b.use_limit}
                                        </Badge>
                                      )}
                                      {amountLimited && (
                                        <Badge tone={Math.max(0, Number(b.amount_limit) - amountUsed) === 0 ? "red" : "zinc"}>
                                          ₦{amountUsed.toLocaleString()} / ₦{Number(b.amount_limit).toLocaleString()}
                                        </Badge>
                                      )}
                                    </div>
                                  </div>

                                  {(visitLimited || useLimited || amountLimited) && (
                                    <div className="mt-3 grid gap-3 md:grid-cols-3">
                                      {visitLimited && (
                                        <div>
                                          <div className="text-xs text-zinc-500 mb-1">Visits usage</div>
                                          <Progress used={visitsUsed} total={b.visit_limit || 0} />
                                        </div>
                                      )}
                                      {useLimited && (
                                        <div>
                                          <div className="text-xs text-zinc-500 mb-1">Uses usage</div>
                                          <Progress used={usesUsed} total={b.use_limit || 0} />
                                        </div>
                                      )}
                                      {amountLimited && (
                                        <div>
                                          <div className="text-xs text-zinc-500 mb-1">Amount usage</div>
                                          <Progress used={amountUsed} total={Number(b.amount_limit) || 0} />
                                        </div>
                                      )}
                                    </div>
                                  )}

                                  {exhausted && (
                                    <div className="mt-3 inline-flex items-center gap-2 text-red-700 bg-red-100/70 border border-red-200 rounded-lg px-2.5 py-1 text-xs">
                                      <ExclamationTriangleIcon className="h-4 w-4" />
                                      Limit reached
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </section>
                    );
                  })}
                </div>
              )}
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}
