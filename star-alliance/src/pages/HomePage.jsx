import { useState } from "react";
import {
  ClipboardDocumentCheckIcon,
  UserPlusIcon,
  PencilSquareIcon,
  Bars3Icon,
  XMarkIcon,
  ChartBarIcon,
  DocumentTextIcon,
  HomeIcon,
  ArrowRightOnRectangleIcon,
} from "@heroicons/react/24/outline";
import logo from "../assets/stiveslogo.png";
import axios from "axios";

import CheckEligibility from "../components/CheckEligibility";
import RegisterEnrolee from "../components/EnrolleeForm";
import CreateEncounter from "../components/CreateEncounter";
import MyRecentEnrolments from "../components/MyRecentEnrolments";
import MyRecentEncounters from "../components/MyRecentEncounters";
import UserDashboard from "../components/UserDashboard";
import { useNavigate } from "react-router-dom";

export default function HomePage() {
  const APP_BASE_URL = import.meta.env.VITE_APP_BASE_URL || "http://localhost:5000/";
  const [pageTitle, setPageTitle] = useState("My Dashboard");
  const [activePage, setActivePage] = useState("userdashboard");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const navigate = useNavigate();

  const menuItems = [
    { name: "User Dashboard", key: "userdashboard", icon: HomeIcon, component: <UserDashboard /> },
    { name: "Check Eligibility", key: "checkEligibility", icon: ClipboardDocumentCheckIcon, component: <CheckEligibility /> },
    { name: "Register Enrollee", key: "registerEnrolee", icon: UserPlusIcon, component: <RegisterEnrolee /> },
    { name: "Create Encounter", key: "createEncounter", icon: PencilSquareIcon, component: <CreateEncounter /> },
    {
      name: "My Reports",
      key: "myReports",
      icon: ChartBarIcon,
      children: [
        { name: "My Recent Enrolments", key: "myRecentEnrolments", icon: DocumentTextIcon, component: <MyRecentEnrolments /> },
        { name: "My Recent Encounters", key: "myRecentEncounters", icon: DocumentTextIcon, component: <MyRecentEncounters /> },
      ],
    },
  ];

  const findMenuItemByKey = (key) => {
    for (let item of menuItems) {
      if (item.key === key) return item;
      if (item.children) {
        const child = item.children.find((c) => c.key === key);
        if (child) return child;
      }
    }
    return null;
  };

  const renderContent = () => {
    const selectedItem = findMenuItemByKey(activePage);
    return selectedItem ? selectedItem.component : null;
  };

  const handleLogout = async () => {
    try {
      await axios.post(`${APP_BASE_URL}auth/logout`, {}, { withCredentials: true });
    } catch {
      // ignore network/logout errors; still clear client state
    } finally {
      // Clear any cached profile bits
      ["name", "email", "role", "facility_name", "id", "token"].forEach((k) =>
        localStorage.removeItem(k)
      );
      navigate("/login");
    }
  };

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
          {menuItems.map(({ name, key, icon: Icon, children }) => (
            <div key={key}>
              <button
                onClick={() => {
                  if (!children) {
                    setActivePage(key);
                    setPageTitle(name);
                    setSidebarOpen(false);
                  }
                }}
                className={`flex items-center gap-3 px-5 py-3 rounded-r-full w-full text-left transition-all
                  ${
                    activePage === key
                      ? "bg-white text-red-600 shadow-sm"
                      : "hover:bg-red-500 hover:text-white"
                  }`}
              >
                <Icon className="h-5 w-5" />
                {name}
              </button>

              {children && (
                <div className="ml-8 mt-1 space-y-1">
                  {children.map((child) => (
                    <button
                      key={child.key}
                      onClick={() => {
                        setActivePage(child.key);
                        setPageTitle(child.name);
                        setSidebarOpen(false);
                      }}
                      className={`flex items-center gap-2 px-4 py-2 rounded w-full text-left text-sm transition-all
                        ${
                          activePage === child.key
                            ? "bg-red-500 text-white"
                            : "hover:bg-red-500 hover:text-white"
                        }`}
                    >
                      <child.icon className="h-4 w-4" />
                      {child.name}
                    </button>
                  ))}
                </div>
              )}
            </div>
          ))}
        </nav>
      </aside>

      {/* Main content */}
      <div className="flex flex-col flex-1">
        {/* Header */}
        <header className="flex items-center justify-between px-6 py-4 bg-white shadow-sm sticky top-0 z-10">
          <div className="flex items-center gap-4">
            <button
              className="md:hidden p-2 rounded hover:bg-gray-100"
              onClick={() => setSidebarOpen(!sidebarOpen)}
            >
              {sidebarOpen ? (
                <XMarkIcon className="h-6 w-6 text-gray-700" />
              ) : (
                <Bars3Icon className="h-6 w-6 text-gray-700" />
              )}
            </button>
            <h1 className="text-xl font-semibold text-slate-800">{pageTitle}</h1>
          </div>

          <div className="flex items-center gap-3">
            <img src={logo} alt="Star Alliance Logo" className="h-10 w-auto hidden sm:block" />
           
          </div>
        </header>

        {/* Content */}
        <main className="flex-1 p-6 overflow-auto animate-fadeIn">
          {renderContent()}
        </main>
      </div>
    </div>
  );
}
