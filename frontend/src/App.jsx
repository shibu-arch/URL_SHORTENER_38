import { useState, useEffect } from "react";
import {
  BrowserRouter,
  Routes,
  Route,
  Navigate
} from "react-router-dom";

import LandingPage from "./pages/LandingPage";
import Home from "./pages/Home";
import CreateUrl from "./pages/CreateUrl";
import Dashboard from "./pages/Dashboard";
import Login from "./pages/Login";
import Signup from "./pages/Signup";
import ForgotPassword from "./pages/ForgotPassword";
import ResetPassword from "./pages/ResetPassword";
import AdminLogin from "./pages/AdminLogin";
import AdminDashboard from "./pages/AdminDashboard";
import Profile from "./pages/Profile";
import Upgrade from "./pages/Upgrade";
import PrivacyPolicy from "./pages/PrivacyPolicy";
import TermsAndConditions from "./pages/TermsAndConditions";
import { useAuth } from "./context/AuthContext";

function App() {
  const { isLoggedIn, token } = useAuth();
  const [links, setLinks] = useState([]);

  const fetchUrls = () => {
    if (!token) {
      setLinks([]);
      return;
    }
    fetch("http://localhost:5000/api/urls", {
      headers: {
        authorization: token
      }
    })
      .then((res) => {
        if (!res.ok) {
          throw new Error("Network response was not ok");
        }
        return res.json();
      })
      .then((data) => {
        setLinks(Array.isArray(data) ? data : []);
      })
      .catch((err) => {
        console.error("Error fetching URLs from backend:", err);
        setLinks([]);
      });
  };

  useEffect(() => {
    fetchUrls();
  }, [token]);

  useEffect(() => {
    // Fetch site settings and apply metadata dynamically
    fetch("http://localhost:5000/api/settings")
      .then((res) => {
        if (!res.ok) throw new Error("Failed to fetch settings");
        return res.json();
      })
      .then((data) => {
        if (data.meta_title) {
          document.title = data.meta_title;
        }
        if (data.meta_description) {
          const metaTag = document.querySelector('meta[name="description"]');
          if (metaTag) {
            metaTag.content = data.meta_description;
          }
        }
      })
      .catch((err) => {
        console.error("Error loading site settings:", err);
      });
  }, []);

  const handleAddLink = (newLink) => {
    setLinks((prev) => [newLink, ...prev]);
    window.dispatchEvent(new Event("urlChanged"));
  };

  const handleDeleteLink = (id) => {
    if (!token) return;
    fetch(`http://localhost:5000/api/urls/${id}`, {
      method: "DELETE",
      headers: {
        authorization: token
      },
    })
      .then((res) => {
        if (!res.ok) {
          throw new Error("Delete failed");
        }
        return res.json();
      })
      .then(() => {
        setLinks((prev) => prev.filter((link) => link.id !== id));
        fetchUrls();
        window.dispatchEvent(new Event("urlChanged"));
      })
      .catch((err) => {
        console.error("Error deleting link from backend:", err);
      });
  };

  return (
    <BrowserRouter>
      <Routes>

        {/* Public Landing Page */}

        <Route
          path="/"
          element={<LandingPage />}
        />

        {/* Authentication Pages */}

        <Route
          path="/login"
          element={
            localStorage.getItem("adminToken") ? (
              <Navigate to="/admin/dashboard" />
            ) : isLoggedIn ? (
              <Navigate to="/home" />
            ) : (
              <Login />
            )
          }
        />

        <Route
          path="/signup"
          element={
            localStorage.getItem("adminToken") ? (
              <Navigate to="/admin/dashboard" />
            ) : isLoggedIn ? (
              <Navigate to="/home" />
            ) : (
              <Signup />
            )
          }
        />

        <Route
          path="/forgot-password"
          element={
            localStorage.getItem("adminToken") ? (
              <Navigate to="/admin/dashboard" />
            ) : isLoggedIn ? (
              <Navigate to="/home" />
            ) : (
              <ForgotPassword />
            )
          }
        />

        <Route
          path="/reset-password"
          element={
            localStorage.getItem("adminToken") ? (
              <Navigate to="/admin/dashboard" />
            ) : isLoggedIn ? (
              <Navigate to="/home" />
            ) : (
              <ResetPassword />
            )
          }
        />

        {/* Main Application Pages */}

        <Route
          path="/home"
          element={
            isLoggedIn ? (
              <Home
                links={links}
                onShorten={handleAddLink}
              />
            ) : (
              <Navigate to="/login" />
            )
          }
        />
        <Route
          path="/create"
          element={
            isLoggedIn ? (
              <CreateUrl
                onShorten={handleAddLink}
              />
            ) : (
              <Navigate to="/login" />
            )
          }
        />

        <Route
          path="/dashboard"
          element={
            isLoggedIn ? (
              <Dashboard
                links={links}
                onDelete={handleDeleteLink}
                onRefresh={fetchUrls}
              />
            ) : (
              <Navigate to="/login" />
            )
          }
        />

        <Route
          path="/profile"
          element={
            isLoggedIn ? (
              <Profile />
            ) : (
              <Navigate to="/login" />
            )
          }
        />

        <Route
          path="/upgrade"
          element={
            isLoggedIn ? (
              <Upgrade />
            ) : (
              <Navigate to="/login" />
            )
          }
        />

        {/* Admin Pages */}

        <Route
          path="/admin"
          element={
            localStorage.getItem("adminToken") ? (
              <Navigate to="/admin/dashboard" />
            ) : isLoggedIn ? (
              <Navigate to="/home" />
            ) : (
              <AdminLogin />
            )
          }
        />

        <Route
          path="/admin/dashboard"
          element={
            localStorage.getItem("adminToken") ? (
              <AdminDashboard />
            ) : (
              <Navigate to="/admin" />
            )
          }
        />

        <Route
          path="/privacy-policy"
          element={<PrivacyPolicy />}
        />

        <Route
          path="/terms-and-conditions"
          element={<TermsAndConditions />}
        />


      </Routes>
    </BrowserRouter>
  );
}

export default App;