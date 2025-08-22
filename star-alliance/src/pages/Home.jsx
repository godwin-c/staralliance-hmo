import React, { useEffect, useState, useRef } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import {
  FiCheckCircle,
  FiUserPlus,
  FiClipboard,
  FiMenu,
  FiX,
  FiLogOut,
} from "react-icons/fi";

import EnrolleeForm from "../components/EnrolleeForm.jsx";
import CheckEligibility from "../components/CheckEligibility.jsx";
import CreateEncounter from "../components/CreateEncounter.jsx";
import UserDropdown from "../components/common/UserDropdown.jsx"; // assuming it works for users

const Home = () => {
  const navigate = useNavigate();
  const [activeMenu, setActiveMenu] = useState("check");
  const [drawerOpen, setDrawerOpen] = useState(true);
  const [userName, setUserName] = useState("User");
  const APP_BASE_URL = import.meta.env.VITE_APP_BASE_URL;
  const dropdownRef = useRef(null);

  const menuItems = [
    {
      id: "check",
      title: "Check Eligibility",
      icon: <FiCheckCircle />,
      component: <CheckEligibility />,
    },
    {
      id: "register",
      title: "Register Enrolee",
      icon: <FiUserPlus />,
      component: <EnrolleeForm />,
    },
    {
      id: "encounter",
      title: "Create Encounter",
      icon: <FiClipboard />,
      component: <CreateEncounter />,
    },
  ];

  const fetchUser = async () => {
    try {
      const token = localStorage.getItem("token");
      const response = await axios.get(`${APP_BASE_URL}home`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (response.status !== 201) {
        navigate("/login");
      }
    } catch (error) {
      console.error("Authentication failed:", error);
      navigate("/login");
    }
  };

  useEffect(() => {
    fetchUser();
    const name = localStorage.getItem("name");
    if (name) setUserName(name);
  }, []);

  const current = menuItems.find((item) => item.id === activeMenu);

  return (
    <div className="flex h-screen bg-gray-100 font-sans">
      {/* Sidebar */}
      {/* <aside className="w-64 bg-white shadow-md p-4 flex flex-col fixed md:static h-full z-40"> */}
      <aside className="w-64 bg-white shadow-md p-4 flex flex-col h-full z-40">

        <h2 className="text-2xl font-bold text-red-600 mb-10">User Panel</h2>
        <nav className="flex-1 space-y-3">
          {menuItems.map((item) => (
            <div
              key={item.id}
              className={`flex items-center px-4 py-2 rounded-md cursor-pointer transition-colors duration-200 ${
                activeMenu === item.id
                  ? "bg-red-100 text-red-600 font-semibold"
                  : "text-gray-700 hover:bg-gray-100"
              }`}
              onClick={() => setActiveMenu(item.id)}
            >
              <span className="mr-3 text-lg">{item.icon}</span>
              <span>{item.title}</span>
            </div>
          ))}
        </nav>

        <button
          className="flex items-center justify-start mt-8 text-gray-500 hover:text-red-600 transition-colors"
          onClick={() => {
            localStorage.clear();
            navigate("/login");
          }}
        >
          <FiLogOut className="mr-2" />
          Logout
        </button>
      </aside>

      {/* Main Content */}
      {/* <main className="flex-1 p-6 md:ml-64 overflow-y-auto"> */}
      <main className="flex-1 p-6 overflow-y-auto">

        {/* Top Bar */}
        <header className="sticky top-0 z-10 bg-white shadow-md rounded-md px-6 py-4 mb-6 flex items-center justify-between">
          {/* Mobile toggle */}
          <div className="flex items-center space-x-4">
            <button
              className="md:hidden text-red-600"
              onClick={() => setDrawerOpen(!drawerOpen)}
            >
              {drawerOpen ? <FiX size={24} /> : <FiMenu size={24} />}
            </button>
            <h1 className="text-xl sm:text-2xl font-bold text-gray-800 capitalize">
              {current?.title}
            </h1>
          </div>

          <div className="flex items-center space-x-6">
            <UserDropdown name={userName} onSelectMenu={setActiveMenu} />
          </div>
        </header>

        {/* Component Area */}
        <section className="bg-white rounded-lg shadow p-6 min-h-[300px]">
          {current?.component}
        </section>
      </main>
    </div>
  );
};

export default Home;
