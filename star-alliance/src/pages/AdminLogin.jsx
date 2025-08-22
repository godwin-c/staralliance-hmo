import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import PageLayout from '../components/PageLayout';

const AdminLogin = () => {
  const [formData, setFormData] = useState({ email: '', password: '' });
  const [errorMsg, setErrorMsg] = useState('');
  const navigate = useNavigate();
  const APP_BASE_URL = import.meta.env.VITE_APP_BASE_URL;

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
    setErrorMsg('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      const response = await axios.post(`${APP_BASE_URL}login`, formData);

      if (response.status === 200 || response.status === 201) {
        const token = response.data.token;

        // Decode JWT to check role (or assume you’ll receive role in response)
        const decoded = JSON.parse(atob(token.split('.')[1]));
        const role = decoded.role || 'user'; // default to user

        localStorage.setItem('token', token);
        localStorage.setItem('role', role);

        if (role === 'admin') {
          navigate('/admin-dashboard');
        } else {
          setErrorMsg('Access denied. This page is for admins only.');
        }
      }
    } catch (error) {
      if (error.response) {
        setErrorMsg(error.response.data.message || 'Login failed. Please try again.');
      } else {
        setErrorMsg('Network error. Please check your connection.');
      }
    }
  };

  return (
    <PageLayout>
      <div className="flex items-center justify-center min-h-screen bg-gray-100">
        <div className="w-full max-w-md bg-white shadow-md rounded-lg p-6">
          <h2 className="text-2xl font-bold text-center mb-6 text-red-600">Admin Login</h2>

          <form onSubmit={handleSubmit}>
            <div className="mb-4">
              <label htmlFor="email" className="block text-sm font-medium text-gray-700">
                Admin Email
              </label>
              <input
                type="email"
                id="email"
                name="email"
                value={formData.email}
                onChange={handleChange}
                className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm"
                required
              />
            </div>

            <div className="mb-4">
              <label htmlFor="password" className="block text-sm font-medium text-gray-700">
                Password
              </label>
              <input
                type="password"
                id="password"
                name="password"
                value={formData.password}
                onChange={handleChange}
                className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:ring-indigo-500 focus:border-indigo-500 sm:text-sm"
                required
              />
            </div>

            {errorMsg && (
              <div className="mb-4 text-red-600 text-sm font-medium bg-red-100 px-3 py-2 rounded-md">
                {errorMsg}
              </div>
            )}

            <button
              type="submit"
              className="w-full bg-red-600 text-white py-2 px-4 rounded-md hover:bg-red-300 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              Login as Admin
            </button>
          </form>
        </div>
      </div>
    </PageLayout>
  );
};

export default AdminLogin;
