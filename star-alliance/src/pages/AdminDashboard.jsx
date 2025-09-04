import { useEffect, useState } from "react";
import {
  FaUser, FaUsers, FaClipboardList, FaChartBar, FaCogs,
  FaSignOutAlt, FaHome, FaBell, Fa500Px
} from "react-icons/fa";
import Dashboard from "../components/admin/Dashboard";
import EnrolledMembers from "../components/admin/EnrolledMembers";
import Users from "../components/admin/Users";
import Plans from "../components/admin/Plans";
import Encounters from "../components/admin/Encounters";
import Reports from "../components/admin/Reports";
import Settings from "../components/admin/Settings";
import UserDropdown from "../components/common/UserDropdown";
import logo from "../assets/stiveslogo.png";
import { useNavigate } from "react-router-dom";

export default function AdminDashboard() {
  const [active, setActive] = useState("dashboard");
  const [adminName, setAdminName] = useState("Admin");
  const navigate = useNavigate();
  
  useEffect(() => {
    const storedName = localStorage.getItem("name");
    if (storedName) setAdminName(storedName);
  }, []);

  const menu = [
    { id: "dashboard", name: "Dashboard", icon: <FaHome /> },
    { id: "enrolled", name: "Enrolled Members", icon: <FaUsers /> },
    { id: "users", name: "Users", icon: <FaUser /> },
    { id: "plans", name: "Plans", icon: <FaClipboardList /> },
    { id: "encounters", name: "Encounters", icon: <FaClipboardList /> },
    { id: "reports", name: "Reports", icon: <FaChartBar /> },
    { id: "settings", name: "Settings", icon: <FaCogs /> },
    { id: "profile", name: "Profile", icon: <Fa500Px /> },
  ];

  const renderComponent = () => {
    switch (active) {
      case "dashboard": return <Dashboard onNavigate={setActive} />;
      case "enrolled": return <EnrolledMembers />;
      case "users": return <Users />;
      case "plans": return <Plans />;
      case "encounters": return <Encounters />;
      case "reports": return <Reports />;
      case "settings": return <Settings />;
      case "profile": return <div className="p-4">Profile content here</div>;
      default: return <Dashboard />;
    }
  };

  return (
    <div className="flex h-screen bg-slate-50">
      {/* Sidebar */}
      <aside className="w-64 bg-gradient-to-b from-red-700 to-red-600 text-white flex flex-col">
        <div className="flex items-center gap-3 px-6 py-4 border-b border-red-500">
          <img src={logo} alt="Logo" className="h-10 w-auto" />
          <span className="font-bold text-lg">Admin</span>
        </div>
        <nav className="flex-1 mt-4 space-y-1">
          {menu.map((item) => (
            <div
              key={item.id}
              onClick={() => setActive(item.id)}
              className={`flex items-center px-5 py-3 cursor-pointer rounded-r-full transition-all duration-200
                ${active === item.id
                  ? "bg-white text-red-600 font-semibold shadow-sm"
                  : "hover:bg-red-500 hover:text-white"
                }`}
            >
              <span className="mr-3 text-lg">{item.icon}</span>
              {item.name}
            </div>
          ))}
        </nav>
        <button
          onClick={() => { localStorage.clear(); navigate("/login"); }}
          className="flex items-center gap-2 px-5 py-3 mt-auto hover:bg-red-500 transition-colors"
        >
          <FaSignOutAlt /> Logout
        </button>
      </aside>

      {/* Main content */}
      <main className="flex-1 flex flex-col">
        {/* Top Bar */}
        <header className="flex items-center justify-between px-6 py-4 bg-white shadow-sm sticky top-0 z-10">
          <h1 className="text-xl font-semibold text-slate-800">
            {menu.find(m => m.id === active)?.name}
          </h1>
          <div className="flex items-center gap-4">
            <FaBell className="text-slate-500 cursor-pointer hover:text-red-600" size={18} />
            <UserDropdown name={adminName} onSelectMenu={setActive} />
          </div>
        </header>

        {/* Content */}
        <section className="flex-1 p-6 overflow-y-auto animate-fadeIn">
          {renderComponent()}
        </section>
      </main>
    </div>
  );
}
