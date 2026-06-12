import { useState, useEffect } from "react";
import { Menu } from "lucide-react";
import AdminSidebar from "../components/AdminSidebar";
import DashboardOverview from "../components/DashboardOverview";
import UsersTable from "../components/UsersTable";
import UrlsTable from "../components/UrlsTable";
import SiteSettings from "../components/SiteSettings";
import AdminSettings from "../components/AdminSettings";
import EmailTemplates from "../components/EmailTemplates";
import SmtpSettings from "../components/SmtpSettings";
import PremiumManagement from "../components/PremiumManagement";
import Transactions from "../components/Transactions";
import PaymentConfig from "../components/PaymentConfig";
import Subscriptions from "../components/Subscriptions";

function AdminDashboard() {
  const [activeSection, setActiveSection] = useState("dashboard");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [users, setUsers] = useState([]);
  const [urls, setUrls] = useState([]);
  const [refreshToggle, setRefreshToggle] = useState(false);
  const [analytics, setAnalytics] = useState({
    users: 0,
    urls: 0,
    clicks: 0,
    activeUrls: 0,
    expiredUrls: 0,
    recentUsers: [],
    recentUrls: [],
  });
  const [adminEmail, setAdminEmail] = useState("");

  const handleRefresh = () => {
    setRefreshToggle(prev => !prev);
  };

  useEffect(() => {
    const adminToken = localStorage.getItem("adminToken");

    // Decode admin email from token
    if (adminToken) {
      try {
        const base64Url = adminToken.split(".")[1];
        const base64 = base64Url.replace(/-/g, "+").replace(/_/g, "/");
        const jsonPayload = decodeURIComponent(
          window
            .atob(base64)
            .split("")
            .map((c) => "%" + ("00" + c.charCodeAt(0).toString(16)).slice(-2))
            .join("")
        );
        const payload = JSON.parse(jsonPayload);
        setAdminEmail(payload.email || "");
      } catch (err) {
        console.error("Error decoding admin token:", err);
      }
    }

    // Fetch users list
    fetch("http://localhost:5000/api/admin/users", {
      headers: {
        authorization: adminToken,
      },
    })
      .then((res) => {
        if (!res.ok) throw new Error("Failed to fetch users");
        return res.json();
      })
      .then((data) => {
        setUsers(Array.isArray(data) ? data : []);
      })
      .catch((err) => {
        console.error("Users fetch error:", err);
        setUsers([]);
      });

    // Fetch analytics statistics
    fetch("http://localhost:5000/api/admin/analytics", {
      headers: {
        authorization: adminToken,
      },
    })
      .then((res) => {
        if (!res.ok) throw new Error("Failed to fetch analytics");
        return res.json();
      })
      .then((data) => {
        setAnalytics(
          data || {
            users: 0,
            urls: 0,
            clicks: 0,
            activeUrls: 0,
            expiredUrls: 0,
            recentUsers: [],
            recentUrls: [],
          }
        );
      })
      .catch((err) => {
        console.error("Analytics fetch error:", err);
        setAnalytics({
          users: 0,
          urls: 0,
          clicks: 0,
          activeUrls: 0,
          expiredUrls: 0,
          recentUsers: [],
          recentUrls: [],
        });
      });

    // Fetch all URLs active on platform
    fetch("http://localhost:5000/api/admin/urls", {
      headers: {
        authorization: adminToken,
      },
    })
      .then((res) => {
        if (!res.ok) throw new Error("Failed to fetch URLs");
        return res.json();
      })
      .then((data) => {
        setUrls(Array.isArray(data) ? data : []);
      })
      .catch((err) => {
        console.error("URLs fetch error:", err);
        setUrls([]);
      });
  }, [activeSection, refreshToggle]); // Refetch on switching tabs or refresh trigger to keep lists fresh

  const handleLogout = () => {
    localStorage.removeItem("adminToken");
    window.location.href = "/admin";
  };

  const handleSettingsUpdate = (updatedSettings) => {
    document.title = updatedSettings.meta_title || "Admin Panel";
    const metaTag = document.querySelector('meta[name="description"]');
    if (metaTag) {
      metaTag.content = updatedSettings.meta_description || "";
    }
  };

  const renderSectionContent = () => {
    switch (activeSection) {
      case "dashboard":
        return <DashboardOverview analytics={analytics} />;
      case "users":
        return <UsersTable users={users} onRefresh={handleRefresh} />;
      case "urls":
        return <UrlsTable urls={urls} users={users} onRefresh={handleRefresh} />;
      case "premium_management":
        return <PremiumManagement />;
      case "subscriptions":
        return <Subscriptions />;
      case "transactions":
        return <Transactions />;
      case "payment_config":
        return <PaymentConfig />;
      case "site_settings":
        return <SiteSettings onSettingsUpdate={handleSettingsUpdate} />;
      case "email_templates":
        return <EmailTemplates />;
      case "smtp":
        return <SmtpSettings defaultTab="smtp" />;
      case "email_logs":
        return <SmtpSettings defaultTab="logs" />;
      case "admin_settings":
        return <AdminSettings adminEmail={adminEmail} />;
      default:
        return <DashboardOverview analytics={analytics} />;
    }
  };

  return (
    <div className="flex min-h-screen bg-slate-50">
      {/* Sidebar Navigation */}
      <AdminSidebar
        activeSection={activeSection}
        setActiveSection={setActiveSection}
        handleLogout={handleLogout}
        isOpen={sidebarOpen}
        onToggle={() => setSidebarOpen(!sidebarOpen)}
      />

      {/* Main Content Area */}
      <main className="flex-1 lg:ml-64 min-h-screen">
        {/* Mobile top bar with hamburger */}
        <div className="sticky top-0 z-30 bg-blue-50 border-b border-slate-200 px-4 py-3 flex items-center gap-3 lg:hidden">
          <button
            onClick={() => setSidebarOpen(!sidebarOpen)}
            className="p-2 hover:bg-gray-100 rounded-lg"
          >
            <Menu className="w-5 h-5 text-blue-900" />
          </button>
          <span className="text-sm font-bold text-blue-900">Admin Panel</span>
        </div>

        <div className="p-4 sm:p-6 lg:p-10 bg-slate-50 min-h-full">
          {renderSectionContent()}
        </div>
      </main>
    </div>
  );
}

export default AdminDashboard;
