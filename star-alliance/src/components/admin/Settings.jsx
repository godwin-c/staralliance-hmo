import React, { useMemo, useState } from "react";
import {
  Cog6ToothIcon,
  UserCircleIcon,
  ShieldCheckIcon,
  AdjustmentsHorizontalIcon,
  UserGroupIcon,
} from "@heroicons/react/24/outline";

const Toggle = ({ checked, onChange, label, desc }) => (
  <label className="flex items-start gap-3 cursor-pointer">
    <span className="relative inline-flex items-center">
      <input
        type="checkbox"
        className="peer sr-only"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
      />
      <span className="h-6 w-11 rounded-full bg-zinc-300 peer-checked:bg-red-600 transition-colors" />
      <span className="absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow-sm translate-x-0 peer-checked:translate-x-5 transition-transform" />
    </span>
    <span>
      <span className="block text-sm font-medium text-zinc-900">{label}</span>
      {desc && <span className="block text-xs text-zinc-500">{desc}</span>}
    </span>
  </label>
);

const Field = ({ label, hint, children }) => (
  <div className="space-y-1.5">
    <label className="block text-sm font-medium text-zinc-800">{label}</label>
    {children}
    {hint ? <p className="text-xs text-zinc-500">{hint}</p> : null}
  </div>
);

const Card = ({ title, icon: Icon, children, actions }) => (
  <section className="bg-white border border-zinc-200 rounded-2xl shadow-sm">
    <div className="flex items-center gap-3 px-5 py-4 border-b border-zinc-200">
      {Icon ? <Icon className="h-5 w-5 text-zinc-500" /> : null}
      <h3 className="text-base font-semibold text-zinc-900">{title}</h3>
      {actions ? <div className="ml-auto">{actions}</div> : null}
    </div>
    <div className="p-5">{children}</div>
  </section>
);

const PasswordStrength = ({ value = "" }) => {
  const score = useMemo(() => {
    let s = 0;
    if (value.length >= 8) s++;
    if (/[A-Z]/.test(value)) s++;
    if (/[a-z]/.test(value)) s++;
    if (/\d/.test(value)) s++;
    if (/[^A-Za-z0-9]/.test(value)) s++;
    return Math.min(s, 4);
  }, [value]);

  const labels = ["Very weak", "Weak", "Good", "Strong", "Strong"];
  const widths = ["w-1/5", "w-2/5", "w-3/5", "w-4/5", "w-full"];
  const tones = ["bg-red-500", "bg-orange-500", "bg-amber-500", "bg-green-600", "bg-green-600"];

  return (
    <div>
      <div className="h-1.5 w-full rounded-full bg-zinc-200 overflow-hidden">
        <div className={`h-full ${tones[score]} ${widths[score]} transition-all`} />
      </div>
      <div className="mt-1 text-xs text-zinc-500">{labels[score]}</div>
    </div>
  );
};

export default function Settings() {
  const [user, setUser] = useState({
    name: "Admin",
    email: "admin@example.com",
    password: "",
    role: "admin",
  });

  const [preferences, setPreferences] = useState({
    maintenanceMode: false,
    defaultFilter: "last7",
    sessionTimeoutMins: 20, // new
    darkMode: false,        // new
  });

  const [roleMgmt, setRoleMgmt] = useState({
    targetEmail: "",
    targetRole: "",
    error: "",
    success: "",
  });

  const [savingAccount, setSavingAccount] = useState(false);
  const [savingPrefs, setSavingPrefs] = useState(false);

  const handleAccountChange = (e) => {
    const { name, value } = e.target;
    setUser((prev) => ({ ...prev, [name]: value }));
  };

  const handlePrefChange = (key, value) => {
    setPreferences((prev) => ({ ...prev, [key]: value }));
  };

  const saveAccountSettings = async () => {
    // Minimal front-end validation
    if (!user.name.trim()) return alert("Please enter your name.");
    if (!user.email.trim()) return alert("Please enter a valid email.");

    setSavingAccount(true);
    try {
      // TODO: replace with API call
      // await axios.patch('/api/me', user)
      console.log("Saving account settings:", user);
      alert("Account settings updated.");
      setUser((p) => ({ ...p, password: "" })); // clear after save
    } catch (e) {
      alert("Failed to save account settings.");
    } finally {
      setSavingAccount(false);
    }
  };

  const savePreferences = async () => {
    // Best practice: enforce sane timeout range (e.g., 5–120 mins)
    const mins = Number(preferences.sessionTimeoutMins);
    if (!Number.isFinite(mins) || mins < 5 || mins > 240) {
      return alert("Session timeout should be between 5 and 240 minutes.");
    }

    setSavingPrefs(true);
    try {
      // TODO: replace with API call
      // await axios.patch('/api/settings', preferences)
      console.log("Saving preferences:", preferences);
      alert("Preferences updated.");
    } catch (e) {
      alert("Failed to save preferences.");
    } finally {
      setSavingPrefs(false);
    }
  };

  const assignRole = async () => {
    setRoleMgmt((p) => ({ ...p, error: "", success: "" }));
    const { targetEmail, targetRole } = roleMgmt;

    if (!targetEmail.trim() || !/^\S+@\S+\.\S+$/.test(targetEmail)) {
      return setRoleMgmt((p) => ({ ...p, error: "Enter a valid user email." }));
    }
    if (!targetRole) {
      return setRoleMgmt((p) => ({ ...p, error: "Select a role to assign." }));
    }

    try {
      // TODO: API call to assign role
      // await axios.post('/api/users/assign-role', { email: targetEmail, role: targetRole })
      setRoleMgmt((p) => ({
        ...p,
        success: `Role '${targetRole}' assigned to ${targetEmail}.`,
        targetEmail: "",
        targetRole: "",
      }));
    } catch (e) {
      setRoleMgmt((p) => ({ ...p, error: "Failed to assign role. Try again." }));
    }
  };

  return (
    <div className="space-y-8">
      {/* Title */}
      <header className="flex items-center gap-3">
        <Cog6ToothIcon className="h-6 w-6 text-zinc-500" />
        <div>
          <h2 className="text-2xl font-bold text-zinc-900">Settings</h2>
          <p className="text-sm text-zinc-600">
            Update your account, preferences, and administrative options.
          </p>
        </div>
      </header>

      {/* Account Settings */}
      <Card
        title="Account Settings"
        icon={UserCircleIcon}
        actions={
          <button
            onClick={saveAccountSettings}
            disabled={savingAccount}
            className={`rounded-xl px-4 py-2 text-white ${
              savingAccount ? "bg-zinc-400" : "bg-red-600 hover:bg-red-700"
            }`}
          >
            {savingAccount ? "Saving…" : "Save Changes"}
          </button>
        }
      >
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <Field label="Full Name">
            <input
              type="text"
              name="name"
              value={user.name}
              onChange={handleAccountChange}
              className="w-full rounded-xl border border-zinc-300 px-3 py-2.5"
              placeholder="Your name"
            />
          </Field>

          <Field label="Email Address" hint="We’ll use this for notifications and login.">
            <input
              type="email"
              name="email"
              value={user.email}
              onChange={handleAccountChange}
              className="w-full rounded-xl border border-zinc-300 px-3 py-2.5"
              placeholder="you@company.com"
            />
          </Field>

          <Field label="New Password" hint="Minimum 8 characters with numbers and symbols recommended.">
            <input
              type="password"
              name="password"
              value={user.password}
              onChange={handleAccountChange}
              className="w-full rounded-xl border border-zinc-300 px-3 py-2.5"
              placeholder="••••••••"
              autoComplete="new-password"
            />
            <div className="mt-2">
              <PasswordStrength value={user.password} />
            </div>
          </Field>

          <Field label="Role" hint="Your current role in the system.">
            <input
              disabled
              value={user.role}
              className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2.5 text-zinc-600"
            />
          </Field>
        </div>
      </Card>

      {/* System Preferences */}
      <Card
        title="System Preferences"
        icon={AdjustmentsHorizontalIcon}
        actions={
          <button
            onClick={savePreferences}
            disabled={savingPrefs}
            className={`rounded-xl px-4 py-2 text-white ${
              savingPrefs ? "bg-zinc-400" : "bg-red-600 hover:bg-red-700"
            }`}
          >
            {savingPrefs ? "Saving…" : "Save Preferences"}
          </button>
        }
      >
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <Field label="Default Date Filter">
            <select
              value={preferences.defaultFilter}
              onChange={(e) => handlePrefChange("defaultFilter", e.target.value)}
              className="w-full rounded-xl border border-zinc-300 px-3 py-2.5"
            >
              <option value="last7">Last 7 Days</option>
              <option value="last30">Last 30 Days</option>
              <option value="month">This Month</option>
            </select>
          </Field>

          <Field
            label="Session Timeout (minutes)"
            hint="Auto-logout if inactive. Recommended: 15–30 minutes."
          >
            <input
              type="number"
              min={5}
              max={240}
              value={preferences.sessionTimeoutMins}
              onChange={(e) =>
                handlePrefChange("sessionTimeoutMins", Number(e.target.value))
              }
              className="w-full rounded-xl border border-zinc-300 px-3 py-2.5"
            />
          </Field>

          <div className="space-y-4">
            <Toggle
              checked={preferences.maintenanceMode}
              onChange={(v) => handlePrefChange("maintenanceMode", v)}
              label="Enable Maintenance Mode"
              desc="Show a maintenance banner and restrict non-admin access."
            />
            <Toggle
              checked={preferences.darkMode}
              onChange={(v) => handlePrefChange("darkMode", v)}
              label="Dark Mode"
              desc="Use a dark color scheme across the app."
            />
          </div>
        </div>
      </Card>

      {/* Security (optional) */}
      <Card title="Security" icon={ShieldCheckIcon}>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <Toggle
            checked={false}
            onChange={() => alert("Wire this to your 2FA backend logic.")}
            label="Two-Factor Authentication"
            desc="Add an extra layer of protection to your account."
          />
          <div className="text-sm text-zinc-600">
            Tip: Make sure your recovery email is up to date.
          </div>
        </div>
      </Card>

      {/* Role Management */}
      <Card title="Role Management" icon={UserGroupIcon}>
        <p className="text-sm text-zinc-600 mb-4">
          Assign roles such as <strong>Admin</strong>, <strong>Manager</strong>, or{" "}
          <strong>Staff</strong> to users.
        </p>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Field label="User Email">
            <input
              type="email"
              value={roleMgmt.targetEmail}
              onChange={(e) =>
                setRoleMgmt((p) => ({ ...p, targetEmail: e.target.value }))
              }
              placeholder="user@company.com"
              className="w-full rounded-xl border border-zinc-300 px-3 py-2.5"
            />
          </Field>
          <Field label="Role">
            <select
              value={roleMgmt.targetRole}
              onChange={(e) =>
                setRoleMgmt((p) => ({ ...p, targetRole: e.target.value }))
              }
              className="w-full rounded-xl border border-zinc-300 px-3 py-2.5"
            >
              <option value="">Select Role</option>
              <option value="admin">Admin</option>
              <option value="manager">Manager</option>
              <option value="staff">Staff</option>
              <option value="user">User</option>
            </select>
          </Field>
          <div className="flex items-end">
            <button
              onClick={assignRole}
              className="w-full rounded-xl bg-red-600 px-4 py-2.5 text-white hover:bg-red-700"
            >
              Assign Role
            </button>
          </div>
        </div>

        {roleMgmt.error ? (
          <div className="mt-3 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
            {roleMgmt.error}
          </div>
        ) : null}
        {roleMgmt.success ? (
          <div className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700">
            {roleMgmt.success}
          </div>
        ) : null}
      </Card>
    </div>
  );
}
