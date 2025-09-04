// src/layouts/DashboardLayout.jsx
import { useState } from "react";
import { Outlet, Link, useLocation } from "react-router-dom";
import axios from "axios";
import {
  ClipboardDocumentCheckIcon,
  UserPlusIcon,
  PencilSquareIcon,
  Bars3Icon,
  XMarkIcon,
  ChartBarIcon,
  DocumentTextIcon,
  ArrowRightOnRectangleIcon,
} from "@heroicons/react/24/outline";
import logo from "../assets/stiveslogo.png";
import { useNavigate } from "react-router-dom";

export default function DashboardLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const location = useLocation();
const navigate = useNavigate();

  const APP_BASE_URL =
    import.meta.env.VITE_APP_BASE_URL || "http://localhost:5000/";

  const handleLogout = async () => {
    try {
      await axios.post(`${APP_BASE_URL}auth/logout`, {}, { withCredentials: true });
    } catch {
      // ignore logout errors
    } finally {
      ["name", "email", "role", "facility_name", "id", "token"].forEach((k) =>
        localStorage.removeItem(k)
      );
      navigate("/login");
    }
  };

  const menuItems = [
    { name: "Dashboard", path: "/homepage", icon: ChartBarIcon },
    { name: "Check Eligibility", path: "/homepage/check-eligibility", icon: ClipboardDocumentCheckIcon },
    { name: "Register Enrollee", path: "/homepage/register-enrollee", icon: UserPlusIcon },
    { name: "Create Encounter", path: "/homepage/create-encounter", icon: PencilSquareIcon },
    {
      name: "My Reports",
      icon: ChartBarIcon,
      children: [
        { name: "My Recent Enrolments", path: "/homepage/reports/recent-enrolments", icon: DocumentTextIcon },
        { name: "My Recent Encounters", path: "/homepage/reports/recent-encounters", icon: DocumentTextIcon },
      ],
    },
  ];

  return (
    <div className="flex h-screen bg-slate-50">
      {/* Sidebar */}
      <aside
        className={`fixed md:static z-50 h-full bg-gradient-to-b from-red-700 to-red-600 text-white flex flex-col w-64 transform transition-transform duration-300 
        ${sidebarOpen ? "translate-x-0" : "-translate-x-full md:translate-x-0"}`}
      >
        <div className="flex items-center gap-3 px-6 py-4 border-b border-red-500">
          <img src={logo} alt="Logo" className="h-10 w-auto" />
          <span className="font-bold text-lg">Staff Panel</span>
        </div>
        <nav className="flex-1 mt-4 space-y-1 overflow-y-auto">
          {menuItems.map((item) => (
            <div key={item.name}>
              {item.children ? (
                <div className="ml-0">
                  <button className="flex items-center gap-3 px-5 py-3 text-left w-full">
                    <item.icon className="h-5 w-5" />
                    {item.name}
                  </button>
                  <div className="ml-8">
                    {item.children.map((child) => (
                      <Link
                        key={child.name}
                        to={child.path}
                        className={`flex items-center gap-2 px-4 py-2 rounded w-full text-sm 
                          ${location.pathname === child.path ? "bg-red-500 text-white" : "hover:bg-red-500 hover:text-white"}`}
                      >
                        <child.icon className="h-4 w-4" />
                        {child.name}
                      </Link>
                    ))}
                  </div>
                </div>
              ) : (
                <Link
                  to={item.path}
                  className={`flex items-center gap-3 px-5 py-3 rounded-r-full w-full
                    ${location.pathname === item.path ? "bg-white text-red-600 shadow-sm" : "hover:bg-red-500 hover:text-white"}`}
                >
                  <item.icon className="h-5 w-5" />
                  {item.name}
                </Link>
              )}
            </div>
          ))}
        </nav>
      </aside>

      {/* Main content */}
      <div className="flex flex-col flex-1">
        {/* Header */}
        <header className="flex items-center justify-between px-6 py-4 bg-white shadow-sm sticky top-0 z-10">
          <button className="md:hidden p-2" onClick={() => setSidebarOpen(!sidebarOpen)}>
            {sidebarOpen ? <XMarkIcon className="h-6 w-6" /> : <Bars3Icon className="h-6 w-6" />}
          </button>
          <h1 className="text-xl font-semibold text-slate-800">
            {menuItems.flatMap(i => [i, ...(i.children || [])]).find(i => i.path === location.pathname)?.name || "Dashboard"}
          </h1>

          <div className="flex items-center gap-3">
            <img src={logo} alt="Star Alliance Logo" className="h-10 w-auto hidden sm:block" />
            <button
              onClick={handleLogout}
              className="inline-flex items-center gap-2 rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-700 hover:bg-zinc-50"
              title="Logout"
            >
              <ArrowRightOnRectangleIcon className="h-5 w-5" />
              Logout
            </button>
          </div>
        </header>

        {/* Content */}
        <main className="flex-1 p-6 overflow-auto animate-fadeIn">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
