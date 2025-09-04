// import { BrowserRouter, Routes, Route } from "react-router-dom";
// import Home from "./pages/Home";
// import Register from "./pages/Register";
// import Login from "./pages/Login";
// import AdminDashboard from "./pages/AdminDashboard";

// import DashboardLayout from "./layouts/DashboardLayout";

// import CheckEligibility from "./components/CheckEligibility";
// import EnrolleeForm from "./components/EnrolleeForm";
// import CreateEncounter from "./components/CreateEncounter";
// import MyRecentEnrolments from "./components/MyRecentEnrolments";
// import MyRecentEncounters from "./components/MyRecentEncounters";

// import { AuthProvider } from "./middleware/AuthProvider";
// import UserDashboard from "./components/UserDashboard";
// import RequireAuth from "./middleware/RequireAuth";

// function App() {
//   return (
    
//       <BrowserRouter>
//       <AuthProvider>
//         <Routes>
//           <Route path="/" element={<Home />} />
//           <Route path="/register" element={<Register />} />
//           <Route path="/login" element={<Login />} />
//           <Route element={<RequireAuth roles={["admin"]} />}>
//             <Route path="/admin-dashboard" element={<AdminDashboard />} />
//           </Route>
          

//           {/* Staff Dashboard */}
//           <Route path="/homepage" element={<DashboardLayout />}>
//             <Route path="userdashboard" element={<UserDashboard />} />
//             <Route path="check-eligibility" element={<CheckEligibility />} />
//             <Route path="register-enrollee" element={<EnrolleeForm />} />
//             <Route path="create-encounter" element={<CreateEncounter />} />
//             <Route path="reports/recent-enrolments" element={<MyRecentEnrolments />} />
//             <Route path="reports/recent-encounters" element={<MyRecentEncounters />} />
//           </Route>
//         </Routes>
//         </AuthProvider>
//       </BrowserRouter>
   
//   );
// }

// export default App;
// App.jsx
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import Home from "./pages/Home";
import Register from "./pages/Register";
import Login from "./pages/Login";
import AdminDashboard from "./pages/AdminDashboard";

import DashboardLayout from "./layouts/DashboardLayout";

import CheckEligibility from "./components/CheckEligibility";
import EnrolleeForm from "./components/EnrolleeForm";
import CreateEncounter from "./components/CreateEncounter";
import MyRecentEnrolments from "./components/MyRecentEnrolments";
import MyRecentEncounters from "./components/MyRecentEncounters";

import { AuthProvider } from "./middleware/AuthProvider";
import UserDashboard from "./components/UserDashboard";
import RequireAuth from "./middleware/RequireAuth";

function App() {
  return (
    <BrowserRouter basename="/staralliance">
      <AuthProvider>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/register" element={<Register />} />
          <Route path="/login" element={<Login />} />

          <Route element={<RequireAuth roles={["admin"]} />}>
            <Route path="/admin-dashboard" element={<AdminDashboard />} />
          </Route>

          {/* Staff Dashboard */}
          <Route path="/homepage" element={<DashboardLayout />}>
            {/* ✅ default view inside /homepage */}
            <Route index element={<UserDashboard />} />
            {/* or: <Route index element={<Navigate to="userdashboard" replace />} /> */}
            <Route path="userdashboard" element={<UserDashboard />} />
            <Route path="check-eligibility" element={<CheckEligibility />} />
            <Route path="register-enrollee" element={<EnrolleeForm />} />
            <Route path="create-encounter" element={<CreateEncounter />} />
            <Route path="reports/recent-enrolments" element={<MyRecentEnrolments />} />
            <Route path="reports/recent-encounters" element={<MyRecentEncounters />} />
          </Route>
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;
