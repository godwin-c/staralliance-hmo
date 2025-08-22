import React, { useState } from "react";
import axios from "axios";

const ChangePasswordModal = ({ userId, onPasswordChanged }) => {
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");
  const [loading, setLoading] = useState(false);

  const APP_BASE_URL =
    import.meta.env.VITE_APP_BASE_URL || "http://localhost:5000/";

  const validatePassword = (password) => {
    if (password.length < 8) {
      return "Password must be at least 8 characters long.";
    }
    if (!/[A-Z]/.test(password)) {
      return "Password must contain at least one uppercase letter.";
    }
    if (!/\d/.test(password)) {
      return "Password must contain at least one number.";
    }
    return null;
  };

  const handlePasswordChange = async () => {
    if (!newPassword || !confirmPassword) {
      return setError("Both fields are required.");
    }

    const validationError = validatePassword(newPassword);
    if (validationError) {
      return setError(validationError);
    }

    if (newPassword !== confirmPassword) {
      return setError("Passwords do not match.");
    }

    setLoading(true);
    try {
      await axios.patch(`${APP_BASE_URL}users/${userId}/change-password`, {
        newPassword,
      });

      setSuccessMsg("Password changed successfully!");
      setNewPassword("");
      setConfirmPassword("");

      setTimeout(() => {
        setSuccessMsg("");
        setError("");
        onPasswordChanged();
      }, 2000);
    } catch (err) {
      setError("Failed to update password. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 flex items-center justify-center bg-black bg-opacity-40 z-50">
      <div className="bg-white p-6 rounded shadow-md w-full max-w-md">
        <h2 className="text-lg font-semibold mb-4 text-gray-700">
          Change Your Password
        </h2>

        <div className="mb-3">
          <label className="block text-sm text-gray-700 mb-1">
            New Password
          </label>
          <input
            type="password"
            className="w-full border px-3 py-2 rounded-md"
            value={newPassword}
            onChange={(e) => {
              setNewPassword(e.target.value);
              setError("");
              setSuccessMsg("");
            }}
          />
        </div>

        <div className="mb-3">
          <label className="block text-sm text-gray-700 mb-1">
            Confirm New Password
          </label>
          <input
            type="password"
            className="w-full border px-3 py-2 rounded-md"
            value={confirmPassword}
            onChange={(e) => {
              setConfirmPassword(e.target.value);
              setError("");
              setSuccessMsg("");
            }}
          />
        </div>

        {error && <p className="text-red-600 text-sm mb-3">{error}</p>}
        {successMsg && (
          <p className="text-green-600 text-sm mb-3">{successMsg}</p>
        )}

        <button
          onClick={handlePasswordChange}
          disabled={loading}
          className={`w-full py-2 px-4 rounded-md ${
            loading ? "bg-gray-400" : "bg-indigo-600 hover:bg-indigo-500"
          } text-white font-medium`}
        >
          {loading ? "Updating..." : "Update Password"}
        </button>
      </div>
    </div>
  );
};

export default ChangePasswordModal;
