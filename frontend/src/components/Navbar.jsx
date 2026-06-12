import { Link, useNavigate } from "react-router-dom";
import { Link2, Menu, LogOut } from "lucide-react";
import { useSettings } from "../context/SettingsContext";
import { useAuth } from "../context/AuthContext";

function Navbar({ onToggleSidebar }) {
  const { settings } = useSettings();
  const navigate = useNavigate();
  const { logout, token, user } = useAuth();

  const handleLogout = async () => {
    try {
      if (token) {
        await fetch("http://localhost:5000/api/logout", {
          method: "POST",
          headers: {
            authorization: token
          }
        });
      }
    } catch (err) {
      console.error("Logout API error:", err);
    }
    logout();
    navigate("/");
  };

  return (
    <nav className="sticky top-0 z-50 bg-blue-50 border-b border-slate-200 shadow-sm">
      <div className="w-full px-4 sm:px-6 py-4 flex items-center justify-between">
        
        {/* Left: Hamburger + Logo */}
        <div className="flex items-center gap-3">
          {onToggleSidebar && (
            <button
              onClick={onToggleSidebar}
              className="p-2 hover:bg-gray-100 rounded-lg transition-colors md:hidden"
              aria-label="Toggle Sidebar"
            >
              <Menu className="w-5 h-5 text-blue-900" />
            </button>
          )}

          <Link to="/home" className="flex items-center gap-3">
            {settings.logo_url ? (
              <img src={settings.logo_url} alt="Logo" className="h-10 w-auto max-w-[150px] object-contain rounded" />
            ) : (
              <Link2 className="w-7 h-7 text-blue-900" />
            )}
            <span className="text-xl font-extrabold text-blue-900 leading-none hidden sm:inline">
              {settings.site_name}
            </span>
          </Link>
        </div>

        {/* Right: User profile details and Logout */}
        <div className="flex items-center gap-4">
          {user && (
            <div className="flex flex-col items-end hidden sm:flex">
              <p className="text-sm font-bold text-blue-900 flex items-center gap-1.5 leading-none">
                {user.fullName}
              </p>
              {user.plan === "premium" ? (
                <span className="inline-flex items-center gap-1 bg-orange-50 text-orange-600 border border-orange-100 px-2 py-0.5 rounded-full text-[10px] font-extrabold mt-1">
                  Premium
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 bg-slate-100 text-slate-500 border border-slate-200 px-2 py-0.5 rounded-full text-[10px] font-extrabold mt-1">
                  Free
                </span>
              )}
            </div>
          )}
          <button
            onClick={handleLogout}
            className="px-4 py-2 sm:px-4 sm:py-2.5 rounded-xl bg-blue-900 hover:bg-rose-500/10 hover:text-rose-600 text-white font-extrabold transition-all shadow-sm flex items-center gap-2 text-xs"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Logout</span>
          </button>
        </div>

      </div>
    </nav>
  );
}

export default Navbar;