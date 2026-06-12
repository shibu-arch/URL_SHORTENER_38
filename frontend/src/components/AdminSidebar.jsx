import { useEffect, useState } from "react";
import {
  LayoutDashboard,
  Users,
  Link2,
  Settings,
  User,
  LogOut,
  Mail,
  Server,
  History,
  Crown,
  Receipt,
  CreditCard,
  ClipboardList,
  Menu,
  X,
} from "lucide-react";

function AdminSidebar({ activeSection, setActiveSection, handleLogout, isOpen, onToggle }) {
  const [settings, setSettings] = useState({
    site_name: "URL Shortener",
    logo_url: "",
  });

  const fetchSettings = () => {
    fetch("http://localhost:5000/api/settings")
      .then((res) => res.json())
      .then((data) => setSettings(data))
      .catch(console.error);
  };

  useEffect(() => {
    fetchSettings();

    window.addEventListener("settingsUpdated", fetchSettings);

    return () => {
      window.removeEventListener("settingsUpdated", fetchSettings);
    };
  }, []);

  const menuItems = [
    { type: "link", id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
    { type: "link", id: "users", label: "Users", icon: Users },
    { type: "link", id: "urls", label: "All URLs", icon: Link2 },

    { type: "header", label: "Premium" },
    { type: "link", id: "premium_management", label: "Premium Management", icon: Crown },
    { type: "link", id: "subscriptions", label: "Subscriptions", icon: ClipboardList },
    { type: "link", id: "transactions", label: "Transactions", icon: Receipt },
    { type: "link", id: "payment_config", label: "Payment Config", icon: CreditCard },

    { type: "link", id: "site_settings", label: "Website Settings", icon: Settings },
    
    { type: "header", label: "Email Settings" },
    { type: "link", id: "email_templates", label: "Templates", icon: Mail },
    
    { type: "header", label: "Email Provider" },
    { type: "link", id: "smtp", label: "Email Provider", icon: Server },
    { type: "link", id: "email_logs", label: "Recent Emails", icon: History },
    
    { type: "link", id: "admin_settings", label: "Admin Settings", icon: User },
  ];

  return (
    <>
      {/* Mobile backdrop */}
      {isOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/40 lg:hidden"
          onClick={onToggle}
        />
      )}

      <aside
        className={`fixed left-0 top-0 w-64 h-screen bg-blue-50 text-blue-900 flex flex-col border-r border-slate-200 z-50 transition-transform duration-200
          ${isOpen ? "translate-x-0" : "-translate-x-full"}
          lg:translate-x-0`}
      >
        {/* Title / Brand */}
        <div className="p-6 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-3">
            {settings.logo_url && (
              <img
                src={settings.logo_url}
                alt="Logo"
                className="w-10 h-10 object-contain rounded"
              />
            )}
            <div className="flex flex-col leading-none">
              <h1 className="text-xl font-extrabold text-blue-900 tracking-tight">
                {settings.site_name}
              </h1>
              <span className="text-[10px] font-bold tracking-widest text-slate-500 uppercase mt-1">
                Admin Panel
              </span>
            </div>
          </div>
          {/* Mobile close */}
          <button
            onClick={onToggle}
            className="p-1.5 hover:bg-blue-900/10 rounded-lg lg:hidden"
          >
            <X className="w-5 h-5 text-blue-900" />
          </button>
        </div>

        {/* Navigation */}
        <nav className="flex-grow p-4 space-y-1.5 overflow-y-auto">
          {menuItems.map((item, index) => {
            if (item.type === "header") {
              return (
                <div key={`header-${index}`} className="pt-4 pb-1.5 px-4">
                  <span className="text-[10px] font-bold tracking-widest text-slate-400 uppercase">
                    {item.label}
                  </span>
                </div>
              );
            }

            const Icon = item.icon;
            const isActive = activeSection === item.id;
            return (
              <button
                key={item.id}
                onClick={() => {
                  setActiveSection(item.id);
                  if (onToggle && window.innerWidth < 1024) onToggle();
                }}
                className={`w-full flex items-center gap-3 px-4 py-2.5 rounded-lg text-sm font-semibold transition-all duration-200 text-left ${
                  isActive
                    ? "bg-orange-500 text-white shadow-md shadow-orange-500/20"
                    : "hover:bg-blue-900/10 hover:text-blue-900"
                }`}
              >
                <Icon className="w-5 h-5 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Logout */}
        <div className="p-4 border-t border-slate-200">
          <button
            onClick={handleLogout}
            className="w-full flex items-center gap-3 px-4 py-2.5 rounded-lg text-sm font-semibold text-white bg-blue-900 hover:bg-rose-500/10 hover:text-rose-600 transition-all duration-200 text-left"
          >
            <LogOut className="w-5 h-5 shrink-0" />
            <span>Logout</span>
          </button>
        </div>
      </aside>
    </>
  );
}

export default AdminSidebar;
