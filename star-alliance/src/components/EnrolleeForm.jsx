import { useEffect, useRef, useState } from "react";
import FormField from "./forms/FormField";
import SelectField from "./forms/SelectField";

const EnrolleeForm = () => {
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    phoneNumber: "",
    gender: "",
    companyName: "",
    address: "",
    plan: "",
    startDate: "",
  });

  const [existingIDs, setExistingIDs] = useState(new Set());
  const [plans, setPlans] = useState([]);
  const [loading, setLoading] = useState(false);

  // two‑step submit state
  const [showConfirm, setShowConfirm] = useState(false);
  const [generatedId, setGeneratedId] = useState("");
  const [copied, setCopied] = useState(false);

  // modal accessibility
  const dialogRef = useRef(null);
  const initialFocusRef = useRef(null);

  const APP_BASE_URL = import.meta.env.VITE_APP_BASE_URL;

  useEffect(() => {
    fetchExistingIDs();
    fetchPlans();
  }, []);

  useEffect(() => {
    if (showConfirm) {
      // focus first interactive element
      initialFocusRef.current?.focus();
      // basic focus trap
      const handleKey = (e) => {
        if (e.key === "Escape") closeDialog();
        if (e.key === "Tab") {
          const focusable = dialogRef.current?.querySelectorAll(
            'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
          );
          if (!focusable || focusable.length === 0) return;
          const first = focusable[0];
          const last = focusable[focusable.length - 1];
          if (e.shiftKey && document.activeElement === first) {
            e.preventDefault();
            last.focus();
          } else if (!e.shiftKey && document.activeElement === last) {
            e.preventDefault();
            first.focus();
          }
        }
      };
      document.addEventListener("keydown", handleKey);
      return () => document.removeEventListener("keydown", handleKey);
    }
  }, [showConfirm]);

  const fetchExistingIDs = async () => {
    try {
      const res = await fetch(`${APP_BASE_URL}auth/enrolleeIdsfetch`);
      const data = await res.json();
      if (Array.isArray(data.enrolleeIds)) {
        setExistingIDs(new Set(data.enrolleeIds));
      }
    } catch (error) {
      console.error("Error fetching existing IDs:", error);
    }
  };

  const fetchPlans = async () => {
    try {
      const response = await fetch(`${APP_BASE_URL}auth/plans`);
      if (!response.ok) throw new Error("Failed to fetch plans");
      const data = await response.json();
      setPlans(data.map((plan) => plan.plan_name));
    } catch (error) {
      console.error("Error fetching plans:", error);
    }
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  // ---------- Safe ID generation (only used on submit) ----------
  const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  const DIGITS = "0123456789";

  function getRandomIdChunk(lettersPool, length = 5, maxDigits = 2) {
    const pool =
      lettersPool && /[A-Z]/.test(lettersPool) ? lettersPool : ALPHABET;

    let out = "";
    let digitsUsed = 0;

    while (out.length < length) {
      const useDigit = Math.random() < 0.4 && digitsUsed < maxDigits;
      if (useDigit) {
        out += DIGITS[Math.floor(Math.random() * DIGITS.length)];
        digitsUsed++;
      } else {
        out += pool[Math.floor(Math.random() * pool.length)];
      }
    }
    return out;
  }

  function generateEnrolleeID() {
    const letters = (formData.name + formData.companyName)
      .replace(/\s/g, "")
      .toUpperCase()
      .replace(/[^A-Z]/g, "");

    let candidate;
    let guard = 0;
    do {
      candidate = `Star-${getRandomIdChunk(letters, 5, 2)}`;
      guard++;
      if (guard > 200) break;
    } while (existingIDs.has(candidate));

    return candidate;
  }
  // ---------------------------------------------------------------

  const handleSubmit = (e) => {
    e.preventDefault();

    const allFilled = Object.values(formData).every(Boolean);
    if (!allFilled) {
      alert("⚠️ Please fill in all fields.");
      return;
    }

    setGeneratedId(generateEnrolleeID());
    setCopied(false);
    setShowConfirm(true);
  };

  const closeDialog = () => {
    setShowConfirm(false);
    setGeneratedId("");
  };

  const confirmAndSubmit = async () => {
    setLoading(true);
    try {
      const payload = {
        ...formData,
        enrolleeId: generatedId,
        // NO end_date here; server computes it.
      };
       const token = localStorage.getItem("token");
    
  const res = await fetch(`${APP_BASE_URL}auth/enrol`, {
  method: "POST",
  // headers: { "Content-Type": "application/json" },  
  headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}), // ⬅️ add this
          },
      credentials: "include", //  <-- SEND THE COOKIE
      body: JSON.stringify(payload),
    });


      const result = await res.json();
      if (res.ok) {
        alert(`✅ ${result.message}\n\nEnrollee ID: ${generatedId}\nCoverage: ${result.startDate} → ${result.endDate}`);
        setExistingIDs((prev) => new Set(prev).add(generatedId));
        setFormData({
          name: "",
          email: "",
          phoneNumber: "",
          gender: "",
          companyName: "",
          address: "",
          plan: "",
          startDate: "",
        });
        closeDialog();
      } else {
        alert(`❌ ${result.message}`);
      }
    } catch (err) {
      console.error(err);
      alert("An error occurred while submitting. Try again.");
    } finally {
      setLoading(false);
    }
  };

  const copyId = async () => {
    try {
      await navigator.clipboard.writeText(generatedId);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = generatedId;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    }
  };

  return (
    <>
      <form
        onSubmit={handleSubmit}
        id="enrollee-form"
        className="max-w-3xl mx-auto p-6 bg-white shadow-lg rounded-2xl space-y-6"
        noValidate
      >
        <h2 className="text-2xl font-bold text-red-600">Register Enrollee</h2>

        <FormField id="name" label="Full Name" name="name" value={formData.name} onChange={handleChange} type="text" />
        <FormField id="email" label="Email Address" name="email" value={formData.email} onChange={handleChange} type="email" />
        <FormField id="phoneNumber" label="Phone Number" name="phoneNumber" value={formData.phoneNumber} onChange={handleChange} type="tel" />
        <SelectField id="gender" label="Gender" name="gender" value={formData.gender} onChange={handleChange} options={["Male", "Female"]} />
        <FormField id="companyName" label="Company Name / Family Name / Self" name="companyName" value={formData.companyName} onChange={handleChange} type="text" />
        <FormField id="address" label="Address" name="address" value={formData.address} onChange={handleChange} type="text" />
        <SelectField id="plan" label="Select Plan" name="plan" value={formData.plan} onChange={handleChange} options={plans} />
        <FormField id="startDate" label="Start Date" name="startDate" type="date" value={formData.startDate} onChange={handleChange} />

        <button
          type="submit"
          disabled={loading}
          className={`w-full ${loading ? "bg-gray-400" : "bg-red-600 hover:bg-red-700"} text-white py-2 px-4 rounded-md focus:outline-none focus:ring-2 focus:ring-red-500 focus:ring-offset-2 transition-all`}
        >
          {loading ? "Registering..." : "Submit"}
        </button>
      </form>

      {/* Accessible, styled modal */}
      {showConfirm && (
        <div
          className="fixed inset-0 z-50 grid place-items-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-title"
          aria-describedby="confirm-desc"
        >
          {/* backdrop */}
          <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={closeDialog} />
          {/* dialog */}
          <div
            ref={dialogRef}
            className="relative w-full max-w-md rounded-2xl shadow-2xl border border-zinc-200 bg-white overflow-hidden"
          >
            {/* top accent */}
            <div className="h-1 bg-gradient-to-r from-red-600 via-red-500 to-red-400" />
            <div className="p-6">
              <div className="flex items-start gap-3">
                <div className="mt-0.5 inline-flex h-9 w-9 items-center justify-center rounded-full bg-red-50 ring-1 ring-red-200">
                  <span className="text-red-600 text-lg">★</span>
                </div>
                <div className="flex-1">
                  <h3 id="confirm-title" className="text-lg font-semibold text-zinc-900">Generated Enrollee ID</h3>
                  <p id="confirm-desc" className="text-sm text-zinc-600 mt-1">
                    Please copy this ID and record it before continuing.
                  </p>
                </div>
              </div>

              <div className="mt-4 flex items-center gap-2">
                <code className="px-3 py-2 rounded-lg border border-zinc-200 bg-zinc-50 text-sm break-all flex-1">
                  {generatedId}
                </code>
                <button
                  ref={initialFocusRef}
                  onClick={copyId}
                  className="shrink-0 px-3 py-2 rounded-lg border border-zinc-200 hover:bg-zinc-50 active:scale-[0.99] transition"
                >
                  {copied ? "Copied!" : "Copy"}
                </button>
              </div>

              <div className="mt-4 rounded-lg bg-zinc-50 border border-zinc-200 p-3 text-sm text-zinc-700">
                <strong>Heads up:</strong> You’ll also see this ID in the success message after saving.
              </div>

              <div className="mt-6 flex justify-end gap-2">
                <button
                  onClick={closeDialog}
                  className="px-4 py-2 rounded-lg border border-zinc-200 hover:bg-zinc-50"
                >
                  Cancel
                </button>
                <button
                  onClick={confirmAndSubmit}
                  disabled={loading}
                  className={`px-4 py-2 rounded-lg text-white ${loading ? "bg-gray-400" : "bg-red-600 hover:bg-red-700"} active:scale-[0.99] transition`}
                >
                  OK
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default EnrolleeForm;
