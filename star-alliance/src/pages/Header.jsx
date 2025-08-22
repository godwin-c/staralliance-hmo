import React from 'react';

const Header = ({ menuItems = [], onMenuItemClick }) => {
  return (
    <header className="bg-white p-4 shadow-md sticky top-0 z-50 flex items-center justify-between">
      {/* Logo Section */}
      <div className="logo-container flex items-center">
        <img
          src="src/assets/stiveslogo.png" // Replace with your logo path
          alt="Logo"
          className="h-14 mr-4"
        />
        <span className="text-2xl font-bold text-red-600">Star Alliance</span>
      </div>

      {/* Navigation Menu */}
      {menuItems.length > 0 && (
        <nav className="flex-1">
          <ul className="flex justify-center space-x-6">
            {menuItems.map((item) => (
              <li
                key={item.id}
                className="text-md font-medium text-gray-700 cursor-pointer transition-all duration-300 hover:text-red-600 hover:underline hover:scale-105"
                onClick={() => onMenuItemClick(item)}
              >
                {item.title}
              </li>
            ))}
          </ul>
        </nav>
      )}
    </header>
  );
};

export default Header;
