import React, { useState, useEffect } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import Header from "../pages/Header";
import Footer from "../pages/Footer";
import { FaBars } from "react-icons/fa";

const PageLayout = ({ children, menuItems = [] }) => {
  const location = useLocation();
  const navigate = useNavigate();
  const [drawerOpen, setDrawerOpen] = useState(true);
  const isMobile = window.innerWidth < 768;

  useEffect(() => {
    if (isMobile) setDrawerOpen(false);
  }, [isMobile]);

  const handleMenuClick = (item) => {
    navigate(item.path);
    if (isMobile) setDrawerOpen(false); // collapse drawer on mobile after click
  };

  return (
    <div className="flex flex-col min-h-screen bg-gray-100">
      <Header />

      <div className="flex flex-1">
        {/* Sidebar — Rendered or Empty Spacer */}
        {menuItems.length > 0 ? (
          <aside
            className={`${
              drawerOpen ? "w-64" : isMobile ? "w-0" : "w-0"
            } bg-white transition-all duration-300 overflow-hidden shadow-md`}
          >
            <div className="p-4 font-bold text-red-700 border-b">Menu</div>
            <div className="flex flex-col p-4 space-y-2">
              {menuItems.map((item, idx) => {
                const active = location.pathname === item.path;
                return (
                  <button
                    key={idx}
                    onClick={() => handleMenuClick(item)}
                    className={`flex items-center space-x-2 px-3 py-2 rounded ${
                      active
                        ? "bg-red-100 text-red-700 font-semibold"
                        : "text-gray-800"
                    } hover:bg-red-50 transition`}
                  >
                    {item.icon}
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>
          </aside>
        ) : null}

        {/* Content */}
        <main className={`flex-1 p-6 transition-all duration-300`}>
          {isMobile && menuItems.length > 0 && (
            <button
              onClick={() => setDrawerOpen(!drawerOpen)}
              className="mb-4 text-xl text-gray-700"
            >
              <FaBars />
            </button>
          )}
          <div className="bg-white p-6 rounded shadow">{children}</div>
        </main>
      </div>

      <Footer />
    </div>
  );
};

export default PageLayout;
