import { useState, useEffect } from "react";
import { NavLink, Link } from "react-router-dom";
import {
  Home,
  PlusCircle,
  LayoutDashboard,
  Crown,
  User,
  X,
} from "lucide-react";

function UserSidebar({ isOpen, onClose }) {
  const [usage, setUsage] = useState({
    url_limit_used: 0,
    url_limit: 10,
    plan: "free",
    plan_name: "Free",
    plan_expires_at: null,
    has_previous_subscription: false,
  });

  const fetchUsage = () => {
    const token = localStorage.getItem("token");
    if (!token) return;

    fetch("http://localhost:5000/api/user/usage", {
      headers: {
        authorization: token,
      },
    })
      .then((res) => res.json())
      .then((data) => {
        if (data && !data.error) {
          setUsage(data);
        }
      })
      .catch((err) => {
        console.error("Error fetching sidebar usage:", err);
      });
  };

  useEffect(() => {
    fetchUsage();
    window.addEventListener("urlChanged", fetchUsage);
    return () => {
      window.removeEventListener("urlChanged", fetchUsage);
    };
  }, []);

  const menuItems = [
    { to: "/home", label: "Home", icon: Home },
    { to: "/create", label: "Create URL", icon: PlusCircle },
    { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
    { to: "/profile", label: "Profile", icon: User },
    { to: "/upgrade", label: "My Plan", icon: Crown },
  ];

  const getDaysLeft = (expiryDate) => {
    if (!expiryDate) return "Unlimited Access";
    const diff = Math.ceil((new Date(expiryDate) - new Date()) / (1000 * 60 * 60 * 24));
    return diff > 0 ? `${diff} Days Left` : "Expired";
  };

  const percentUsed = Math.min(
    100,
    Math.round((usage.url_limit_used / (usage.url_limit || 10)) * 100)
  );

  return (
    <>
      {/* Mobile backdrop */}
      {isOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/40 backdrop-blur-sm md:hidden"
          onClick={onClose}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed left-0 top-[73px] w-56 h-[calc(100vh-73px)] bg-blue-50 text-blue-900 border-r border-slate-200 flex flex-col z-50 transition-transform duration-300 ease-in-out
          ${isOpen ? "translate-x-0" : "-translate-x-full"}
          md:translate-x-0`}
      >
        {/* Mobile close button */}
        <div className="flex items-center justify-between p-4 border-b border-slate-200 md:hidden">
          <span className="text-sm font-bold text-blue-900 uppercase tracking-wider">
            Navigation
          </span>
          <button
            onClick={onClose}
            className="p-1.5 hover:bg-blue-900/10 rounded-lg transition-colors"
          >
            <X className="w-5 h-5 text-blue-900" />
          </button>
        </div>

        {/* Navigation Links */}
        <nav className="flex-grow p-4 space-y-1.5 overflow-y-auto">
          {menuItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={onClose}
                className={({ isActive }) =>
                  `w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-semibold transition-all duration-200 ${
                    isActive
                      ? "bg-orange-500 text-white shadow-md shadow-orange-500/20"
                      : "text-blue-900 hover:bg-blue-900/10 hover:text-blue-900"
                  }`
                }
              >
                <Icon className="w-5 h-5 shrink-0" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        {/* Bottom dynamic SaaS usage card */}
        <div className="p-4 border-t border-slate-200">
          {usage.plan === "premium" ? (
            <div className="bg-orange-50/60 border border-orange-100 rounded-2xl p-4 flex flex-col text-left">
              <span className="text-[10px] font-extrabold text-orange-500 uppercase tracking-widest flex items-center gap-1">
                Premium
              </span>
              <div className="mt-2 flex items-center justify-between text-xs font-extrabold text-blue-900">
                <span>{usage.url_limit_used} / {usage.url_limit} URLs</span>
                <span className="text-orange-500">{percentUsed}%</span>
              </div>
              <div className="w-full bg-orange-100 rounded-full h-1.5 mt-1.5 overflow-hidden">
                <div
                  className="bg-orange-500 h-1.5 rounded-full transition-all duration-300"
                  style={{ width: `${percentUsed}%` }}
                />
              </div>
              <span className="mt-2.5 text-[10px] font-bold text-slate-500 text-center block">
                {getDaysLeft(usage.plan_expires_at)}
              </span>
              {/* Expiry warning badge */}
              {usage.plan_expires_at && (() => {
                const d = Math.ceil((new Date(usage.plan_expires_at) - new Date()) / (1000 * 60 * 60 * 24));
                if (d > 0 && d <= 7) {
                  return (
                    <Link
                      to="/upgrade"
                      onClick={onClose}
                      className={`mt-2 flex items-center gap-1.5 text-[10px] font-bold px-2.5 py-1.5 rounded-lg text-center justify-center transition-colors ${
                        d <= 3 ? "bg-red-50 text-red-600 hover:bg-red-100" : "bg-amber-50 text-amber-600 hover:bg-amber-100"
                      }`}
                    >
                      ⚠ Expires in {d} {d === 1 ? "day" : "days"}
                    </Link>
                  );
                }
                return null;
              })()}
            </div>
          ) : (
            <div className={`border rounded-2xl p-4 flex flex-col text-left ${
              usage.plan === "free" && usage.has_previous_subscription
                ? "bg-red-50/60 border-red-200"
                : "bg-slate-100/90 border-slate-200"
            }`}>
              <span className={`text-[10px] font-extrabold uppercase tracking-widest block ${
                usage.plan === "free" && usage.has_previous_subscription
                  ? "text-red-500"
                  : "text-slate-400"
              }`}>
                {usage.plan === "free" && usage.has_previous_subscription ? "Expired Plan" : "Free Plan"}
              </span>
              <div className="mt-2 flex items-center justify-between text-xs font-extrabold text-blue-900">
                <span>{usage.url_limit_used} / {usage.url_limit} URLs</span>
                <span className="text-orange-500">{percentUsed}%</span>
              </div>
              <div className={`w-full rounded-full h-1.5 mt-1.5 overflow-hidden ${
                usage.plan === "free" && usage.has_previous_subscription
                  ? "bg-red-100"
                  : "bg-slate-200"
              }`}>
                <div
                  className={`h-1.5 rounded-full transition-all duration-300 ${
                    usage.plan === "free" && usage.has_previous_subscription
                      ? "bg-red-500"
                      : "bg-orange-500"
                  }`}
                  style={{ width: `${percentUsed}%` }}
                />
              </div>
              <Link
                to="/upgrade"
                onClick={onClose}
                className={`mt-3 block text-center font-extrabold text-[10px] uppercase tracking-wider py-2 rounded-xl transition-colors shadow-md ${
                  usage.plan === "free" && usage.has_previous_subscription
                    ? "bg-red-500 hover:bg-red-600 text-white shadow-red-500/15"
                    : "bg-orange-500 hover:bg-orange-600 text-white shadow-orange-500/15"
                }`}
              >
                {usage.plan === "free" && usage.has_previous_subscription ? "Renew Plan" : "Upgrade"}
              </Link>
            </div>
          )}
        </div>
      </aside>
    </>
  );
}

export default UserSidebar;
