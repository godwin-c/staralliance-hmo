import { useEffect, useRef, useState } from "react";
import { FaChevronDown } from "react-icons/fa";
import { useNavigate } from "react-router-dom";

const UserDropdown = ({ name = "Admin", onSelectMenu }) => {
  const [showDropdown, setShowDropdown] = useState(false);
  const dropdownRef = useRef(null);
  const navigate = useNavigate();

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setShowDropdown(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleLogout = () => {
    localStorage.clear();
    navigate("/login");
  };

  const handleMenuClick = (menuKey) => {
    setShowDropdown(false);
    if (menuKey === 'logout') {
      handleLogout();
    } else if (onSelectMenu) {
      onSelectMenu(menuKey);
    }
  };

  return (
    <div className="relative" ref={dropdownRef}>
      <button
        onClick={() => setShowDropdown(!showDropdown)}
        className="flex items-center space-x-2 px-3 py-2 bg-gray-100 rounded-md hover:bg-gray-200 focus:outline-none transition"
      >
        <img
          src={`https://ui-avatars.com/api/?name=${name}&background=random`}
          alt="Admin avatar"
          className="w-6 h-6 rounded-full"
        />
        <span className="text-sm text-gray-700 font-medium">{name}</span>
        <FaChevronDown className="text-xs text-gray-500" />
      </button>

      {showDropdown && (
        <ul className="absolute right-0 mt-2 w-44 bg-white border border-gray-200 rounded-md shadow-lg z-50">
          <li
            className="px-4 py-2 hover:bg-gray-100 cursor-pointer"
            onClick={() => handleMenuClick('profile')}
          >
            Profile
          </li>
          <li
            className="px-4 py-2 hover:bg-gray-100 cursor-pointer"
            onClick={() => handleMenuClick('settings')}
          >
            Settings
          </li>
          <li
            className="px-4 py-2 hover:bg-gray-100 cursor-pointer text-red-600"
            onClick={() => handleMenuClick('logout')}
          >
            Logout
          </li>
        </ul>
      )}
    </div>
  );
};

export default UserDropdown;
