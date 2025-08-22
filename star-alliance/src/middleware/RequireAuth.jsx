import React from "react";
import { Navigate, Outlet } from "react-router-dom";

export default function RequireAuth({ roles = [] }) {
  const role = localStorage.getItem("role");
  const email = localStorage.getItem("email");

  if (!email || !role) return <Navigate to="/login" replace />;

  if (roles.length && !roles.includes(role)) return <Navigate to="/homepage" replace />;

  return <Outlet />;
}
