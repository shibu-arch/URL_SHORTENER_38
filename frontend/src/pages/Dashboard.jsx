import { useState, useEffect, Fragment } from "react";
import UserLayout from "../components/UserLayout";

import { useAuth } from "../context/AuthContext";
import {
  Search,
  Link2,
  Activity,
  CheckCircle,
  ExternalLink,
  Calendar,
  Copy,
  Check,
  Trash2,
  LayoutDashboard,
  AlertTriangle,
  Lock,
  QrCode,
  Edit2,
  BarChart2,
  X,
} from "lucide-react";

function Dashboard({ links = [], onDelete, onRefresh }) {
  const { user } = useAuth();
  const [searchQuery, setSearchQuery] = useState("");
  const [copiedId, setCopiedId] = useState(null);
  const [toast, setToast] = useState("");

  // Usage and plan status
  const [usage, setUsage] = useState({
    plan: "free",
    url_limit: 10,
    url_limit_used: 0,
    plan_expires_at: null,
  });
  const [loadingUsage, setLoadingUsage] = useState(true);

  // Edit states
  const [editingLink, setEditingLink] = useState(null);
  const [editForm, setEditForm] = useState({
    originalUrl: "",
    customSlug: "",
    expiryDate: "",
    password: "",
  });
  const [editingError, setEditingError] = useState("");
  const [editingSuccess, setEditingSuccess] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);

  // Expanded analytics states (maps link.id -> analytics data or loading state)
  const [expandedId, setExpandedId] = useState(null);
  const [analyticsMap, setAnalyticsMap] = useState({});

  const fetchUsage = () => {
    const token = localStorage.getItem("token");
    if (!token) return;
    fetch("http://localhost:5000/api/user/usage", {
      headers: { authorization: token },
    })
      .then((res) => {
        if (!res.ok) throw new Error("Failed to fetch usage");
        return res.json();
      })
      .then((data) => {
        setUsage(data);
        setLoadingUsage(false);
      })
      .catch((err) => {
        console.error("Error fetching usage:", err);
        setLoadingUsage(false);
      });
  };

  useEffect(() => {
    fetchUsage();
  }, [links]);

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(""), 3000);
  };

  const handleCopy = (id, shortUrl) => {
    navigator.clipboard.writeText(shortUrl);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleQrDownload = async (shortUrl, alias) => {
    try {
      const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=500x500&data=${encodeURIComponent(shortUrl)}`;
      const response = await fetch(qrUrl);
      const blob = await response.blob();
      const blobUrl = URL.createObjectURL(blob);
      
      const link = document.createElement("a");
      link.href = blobUrl;
      link.download = `qr_${alias || "code"}.png`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(blobUrl);
    } catch (err) {
      console.error("Error downloading QR code:", err);
      // Fallback: open in new tab if fetch fails due to CORS or network issues
      const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=250x250&data=${encodeURIComponent(shortUrl)}`;
      const win = window.open(qrUrl, "_blank");
      if (win) win.focus();
    }
  };

  const handleEditClick = (link) => {
    setEditingLink(link);
    setEditForm({
      originalUrl: link.original,
      customSlug: link.alias,
      expiryDate: link.expiry === "No Expiry" ? "" : link.expiry,
      password: "", // do not populate current password for security
    });
    setEditingError("");
    setEditingSuccess("");
  };

  const handleEditSubmit = async (e) => {
    e.preventDefault();
    setSavingEdit(true);
    setEditingError("");
    setEditingSuccess("");

    const token = localStorage.getItem("token");
    try {
      const res = await fetch(`http://localhost:5000/api/urls/${editingLink.id}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          authorization: token,
        },
        body: JSON.stringify({
          originalUrl: editForm.originalUrl,
          customSlug: editForm.customSlug,
          expiryDate: editForm.expiryDate,
          password: editForm.password,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to update link");
      }

      setEditingSuccess("Link updated successfully!");
      if (onRefresh) onRefresh();
      fetchUsage();
      setTimeout(() => setEditingLink(null), 1000);
    } catch (err) {
      setEditingError(err.message);
    } finally {
      setSavingEdit(false);
    }
  };

  const toggleAnalytics = (id) => {
    if (expandedId === id) {
      setExpandedId(null);
      return;
    }
    setExpandedId(id);

    // If analytics are already loaded, skip fetching again
    if (analyticsMap[id]) return;

    // Set loading state
    setAnalyticsMap((prev) => ({ ...prev, [id]: { loading: true } }));

    const token = localStorage.getItem("token");
    fetch(`http://localhost:5000/api/urls/${id}/analytics`, {
      headers: { authorization: token },
    })
      .then((res) => res.json())
      .then((data) => {
        setAnalyticsMap((prev) => ({ ...prev, [id]: { loading: false, data } }));
      })
      .catch((err) => {
        console.error("Error loading analytics:", err);
        setAnalyticsMap((prev) => ({ ...prev, [id]: { loading: false, error: "Failed to load click stats" } }));
      });
  };

  const filteredLinks = links.filter(
    (link) =>
      link.original.toLowerCase().includes(searchQuery.toLowerCase()) ||
      link.short.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (link.alias || "").toLowerCase().includes(searchQuery.toLowerCase())
  );

  const totalClicks = links.reduce((acc, curr) => acc + curr.clicks, 0);
  const todayStr = new Date().toISOString().split("T")[0];

  const activeLinks = links.filter(
    (link) => link.expiry === "No Expiry" || link.expiry >= todayStr
  ).length;

  const expiredLinks = links.filter(
    (link) => link.expiry !== "No Expiry" && link.expiry < todayStr
  ).length;

  const isPremium = usage.plan === "premium";

  const formatDate = (dateStr) => {
    if (!dateStr) return "Never";
    return new Date(dateStr).toLocaleString("en-US", {
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit",
    });
  };

  return (
    <UserLayout>
      <div className="px-4 sm:px-6 lg:px-8 py-8">
        <div className="max-w-6xl mx-auto">
        


          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-gray-100 pb-6 mb-8 text-left">
            <div className="flex items-center gap-3">
              <LayoutDashboard className="w-8 h-8 text-orange-500" />
              <div>
                <h2 className="text-2xl sm:text-3xl font-extrabold text-blue-900">
                  Dashboard
                </h2>
                {user && (
                  <p className="text-sm text-gray-500 mt-0.5">
                    Welcome back, <span className="font-semibold text-blue-800">{user.fullName}</span>!
                  </p>
                )}
              </div>
            </div>

            <div className="shrink-0 relative flex items-center">
              <Search className="absolute left-3 w-4 h-4 text-gray-400" />
              <input
                type="text"
                placeholder="Search shortcuts..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="border border-gray-300 focus:border-orange-500 focus:ring-1 focus:ring-orange-500 rounded-lg pl-9 pr-4 py-2 text-sm outline-none w-full sm:w-64 transition-all"
              />
            </div>
          </div>

          {/* Stats Grid */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 mb-8 text-left">
            <div className="border border-gray-200 rounded-xl p-4 sm:p-5 bg-white flex items-center justify-between">
              <div>
                <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block">Total Links</span>
                <p className="text-xl sm:text-2xl font-extrabold text-blue-900 mt-1">{links.length}</p>
              </div>
              <Link2 className="w-7 h-7 sm:w-8 sm:h-8 text-orange-500 bg-orange-50 p-1.5 rounded-lg border border-orange-100" />
            </div>
            
            <div className="border border-gray-200 rounded-xl p-4 sm:p-5 bg-white flex items-center justify-between">
              <div>
                <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block">Total Clicks</span>
                <p className="text-xl sm:text-2xl font-extrabold text-blue-900 mt-1">{totalClicks}</p>
              </div>
              <Activity className="w-7 h-7 sm:w-8 sm:h-8 text-orange-500 bg-orange-50 p-1.5 rounded-lg border border-orange-100" />
            </div>
            
            <div className="border border-gray-200 rounded-xl p-4 sm:p-5 bg-white flex items-center justify-between">
              <div>
                <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block">Active Links</span>
                <p className="text-xl sm:text-2xl font-extrabold text-emerald-500 mt-1">{activeLinks}</p>
              </div>
              <CheckCircle className="w-7 h-7 sm:w-8 sm:h-8 text-emerald-500 bg-emerald-50 p-1.5 rounded-lg border border-emerald-100" />
            </div>
            
            <div className="border border-gray-200 rounded-xl p-4 sm:p-5 bg-white flex items-center justify-between">
              <div>
                <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block">Expired Links</span>
                <p className="text-xl sm:text-2xl font-extrabold text-red-500 mt-1">{expiredLinks}</p>
              </div>
              <AlertTriangle className="w-7 h-7 sm:w-8 sm:h-8 text-red-500 bg-red-50 p-1.5 rounded-lg border border-red-100" />
            </div>
          </div>

          {/* Links Table */}
          <div className="border border-gray-200 rounded-xl bg-white overflow-hidden shadow-sm text-left">
            {filteredLinks.length === 0 ? (
              <div className="p-16 text-center text-gray-500 flex flex-col items-center justify-center gap-2">
                <Link2 className="w-8 h-8 text-gray-300" />
                <p className="text-sm font-semibold">No shortcuts found.</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-gray-50 border-b border-gray-200">
                      <th className="p-4 text-xs font-bold text-blue-900 uppercase tracking-wider">Short Slug</th>
                      <th className="p-4 text-xs font-bold text-blue-900 uppercase tracking-wider">Original URL</th>
                      <th className="p-4 text-xs font-bold text-blue-900 uppercase tracking-wider text-center">Clicks</th>
                      <th className="p-4 text-xs font-bold text-blue-900 uppercase tracking-wider">Expiry</th>
                      <th className="p-4 text-xs font-bold text-blue-900 uppercase tracking-wider text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200">
                    {filteredLinks.map((link) => (
                      <Fragment key={link.id}>
                        <tr className="hover:bg-gray-50/50 transition-colors">
                          <td className="p-4 text-sm font-bold text-blue-900 select-all font-mono flex items-center gap-1.5">
                            <span>{link.alias}</span>
                            {link.password && <Lock className="w-3.5 h-3.5 text-slate-400" title="Password protected" />}
                          </td>
                          <td className="p-4 text-sm text-gray-600 truncate max-w-xs">
                            <a
                              href={link.original}
                              target="_blank"
                              rel="noreferrer"
                              className="hover:text-orange-500 hover:underline flex items-center gap-1 w-fit"
                            >
                              {link.original}
                              <ExternalLink className="w-3 h-3 shrink-0 text-gray-400" />
                            </a>
                          </td>
                          <td className="p-4 text-sm font-bold text-blue-900 text-center font-mono">
                            {link.clicks}
                          </td>
                          <td className="p-4 text-sm font-semibold">
                            <span className="inline-flex items-center gap-1 font-mono">
                              {link.expiry}
                              {link.expiry !== "No Expiry" && link.expiry < todayStr ? (
                                <span className="bg-red-50 border border-red-200 text-red-500 text-[9px] font-bold px-1.5 py-0.5 rounded ml-1">
                                  EXPIRED
                                </span>
                              ) : (
                                <span className="bg-emerald-50 border border-emerald-200 text-emerald-500 text-[9px] font-bold px-1.5 py-0.5 rounded ml-1">
                                  ACTIVE
                                </span>
                              )}
                            </span>
                          </td>
                          <td className="p-4 text-sm text-right flex items-center justify-end gap-2.5">
                            {/* Copy Link */}
                            <button
                              onClick={() => handleCopy(link.id, link.short)}
                              className="bg-orange-500 hover:bg-orange-600 text-white font-bold text-[10px] uppercase tracking-wider px-3 py-1.5 rounded transition-all cursor-pointer shadow-sm shadow-orange-500/10 active:scale-95"
                            >
                              {copiedId === link.id ? "Copied" : "Copy"}
                            </button>

                            {/* QR Download (Premium Lock) */}
                            <button
                              onClick={() => {
                                if (isPremium) {
                                  handleQrDownload(link.short, link.alias);
                                } else {
                                  showToast("Upgrade to Premium to download QR codes.");
                                }
                              }}
                              className={`px-3 py-1.5 text-[10px] uppercase tracking-wider font-bold rounded border transition-all cursor-pointer active:scale-95 ${
                                isPremium
                                  ? "bg-orange-50 hover:bg-orange-100 text-orange-600 border-orange-200 shadow-sm"
                                  : "bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed"
                              }`}
                            >
                              QR {!isPremium && " (Premium)"}
                            </button>

                            {/* Edit Link (Premium Lock) */}
                            <button
                              onClick={() => {
                                if (isPremium) {
                                  handleEditClick(link);
                                } else {
                                  showToast("Upgrade to Premium to edit link details.");
                                }
                              }}
                              className={`px-3 py-1.5 text-[10px] uppercase tracking-wider font-bold rounded border transition-all cursor-pointer active:scale-95 ${
                                isPremium
                                  ? "bg-orange-50 hover:bg-orange-100 text-orange-600 border-orange-200 shadow-sm"
                                  : "bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed"
                              }`}
                            >
                              Edit {!isPremium && " (Premium)"}
                            </button>

                            {/* Advanced Analytics */}
                            <button
                              onClick={() => toggleAnalytics(link.id)}
                              className={`p-1.5 rounded transition-all cursor-pointer ${
                                expandedId === link.id
                                  ? "bg-orange-500 text-white shadow-sm"
                                  : "hover:bg-slate-100 text-slate-500"
                              }`}
                              title="Analytics Details"
                            >
                              <BarChart2 className="w-4 h-4" />
                            </button>

                            {/* Delete Link */}
                            <button
                              onClick={() => onDelete(link.id)}
                              className="border border-red-200 hover:bg-red-50 text-red-500 font-semibold p-1.5 rounded transition-all cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </td>
                        </tr>

                        {/* Analytics details drawer */}
                        {expandedId === link.id && (
                          <tr className="bg-slate-50 border-t border-b border-slate-200">
                            <td colSpan={5} className="p-5 text-left">
                              <div className="max-w-xl">
                                <h4 className="text-xs font-bold text-blue-900 uppercase tracking-widest mb-3">
                                  Detailed Click Analytics
                                </h4>

                                {!isPremium ? (
                                  <div className="p-3 bg-orange-50 border border-orange-100 rounded-lg text-orange-850 text-xs">
                                    <span>Advanced stats (Daily, Weekly, Monthly click limits) are available for Premium users only. </span>
                                    <a href="/upgrade" className="font-bold underline text-orange-600 hover:text-orange-700 ml-1">
                                      Upgrade Plan
                                    </a>
                                  </div>
                                ) : (
                                  <>
                                    {analyticsMap[link.id]?.loading ? (
                                      <div className="flex items-center gap-2 text-xs text-slate-500 font-semibold py-2">
                                        <div className="w-3.5 h-3.5 border-2 border-orange-500 border-t-transparent rounded-full animate-spin" />
                                        Loading analytics details...
                                      </div>
                                    ) : analyticsMap[link.id]?.error ? (
                                      <p className="text-red-500 text-xs font-semibold py-2">
                                        {analyticsMap[link.id].error}
                                      </p>
                                    ) : (
                                      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-2">
                                        <div className="bg-white border border-slate-150 rounded-lg p-3 shadow-xs">
                                          <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wide">Today</span>
                                          <p className="text-lg font-black text-slate-800 mt-1 font-mono">
                                            {analyticsMap[link.id]?.data?.daily || 0}
                                          </p>
                                        </div>
                                        <div className="bg-white border border-slate-150 rounded-lg p-3 shadow-xs">
                                          <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wide">7 Days</span>
                                          <p className="text-lg font-black text-slate-800 mt-1 font-mono">
                                            {analyticsMap[link.id]?.data?.weekly || 0}
                                          </p>
                                        </div>
                                        <div className="bg-white border border-slate-150 rounded-lg p-3 shadow-xs">
                                          <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wide">30 Days</span>
                                          <p className="text-lg font-black text-slate-800 mt-1 font-mono">
                                            {analyticsMap[link.id]?.data?.monthly || 0}
                                          </p>
                                        </div>
                                        <div className="bg-white border border-slate-150 rounded-lg p-3 shadow-xs col-span-2 md:col-span-1">
                                          <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wide">Last Activity</span>
                                          <p className="text-[11px] font-bold text-slate-800 mt-1.5 leading-tight">
                                            {analyticsMap[link.id]?.data?.lastClicked
                                              ? formatDate(analyticsMap[link.id]?.data?.lastClicked)
                                              : "No clicks recorded"}
                                          </p>
                                        </div>
                                      </div>
                                    )}
                                  </>
                                )}
                              </div>
                            </td>
                          </tr>
                        )}
                      </Fragment>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Edit Link Modal (Premium Only) */}
      {editingLink && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-xs p-4">
          <div className="bg-white border border-gray-200 w-full max-w-md rounded-xl p-6 shadow-xl relative text-left">
            <button
              onClick={() => setEditingLink(null)}
              className="absolute top-4 right-4 text-gray-400 hover:text-gray-600 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            <h3 className="text-lg font-bold text-blue-900 mb-6 flex items-center gap-1.5">
              <Edit2 className="w-5 h-5 text-orange-500" />
              Edit Link Details
            </h3>

            {editingError && (
              <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg text-red-600 text-xs font-semibold">
                {editingError}
              </div>
            )}

            {editingSuccess && (
              <div className="mb-4 p-3 bg-emerald-50 border border-emerald-250 rounded-lg text-emerald-700 text-xs font-semibold">
                {editingSuccess}
              </div>
            )}

            <form onSubmit={handleEditSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider">
                  Original URL
                </label>
                <input
                  type="text"
                  value={editForm.originalUrl}
                  onChange={(e) => setEditForm({ ...editForm, originalUrl: e.target.value })}
                  placeholder="Enter long destination URL"
                  className="w-full border border-gray-300 focus:border-orange-500 focus:ring-1 focus:ring-orange-500 rounded-lg p-2.5 outline-none text-sm text-gray-800"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider">
                  Custom Slug / Alias
                </label>
                <input
                  type="text"
                  value={editForm.customSlug}
                  onChange={(e) => setEditForm({ ...editForm, customSlug: e.target.value })}
                  placeholder="Enter slug"
                  className="w-full border border-gray-300 focus:border-orange-500 focus:ring-1 focus:ring-orange-500 rounded-lg p-2.5 outline-none text-sm text-gray-800 font-mono"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider">
                  Expiry Date
                </label>
                <input
                  type="date"
                  value={editForm.expiryDate}
                  onChange={(e) => setEditForm({ ...editForm, expiryDate: e.target.value })}
                  className="w-full border border-gray-300 focus:border-orange-500 focus:ring-1 focus:ring-orange-500 rounded-lg p-2.5 outline-none text-sm text-gray-850 bg-white font-semibold text-gray-700"
                />
                <span className="text-[10px] text-gray-400 mt-1 block">Leave blank for "No Expiry".</span>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5 text-gray-400" />
                  Password Protection
                </label>
                <input
                  type="password"
                  placeholder="Enter password (leave blank to clear password)"
                  value={editForm.password}
                  onChange={(e) => setEditForm({ ...editForm, password: e.target.value })}
                  className="w-full border border-gray-300 focus:border-orange-500 focus:ring-1 focus:ring-orange-500 rounded-lg p-2.5 outline-none text-sm text-gray-800"
                />
              </div>

              <div className="pt-4 flex justify-end gap-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setEditingLink(null)}
                  className="px-4 py-2 border border-gray-300 rounded-lg text-xs font-bold hover:bg-gray-50 text-gray-700 transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingEdit}
                  className="px-4 py-2 bg-orange-500 text-white rounded-lg text-xs font-bold hover:bg-orange-600 transition-colors flex items-center gap-1.5 disabled:opacity-70 cursor-pointer"
                >
                  {savingEdit ? "Saving..." : "Save Changes"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Toast notifications */}
      {toast && (
        <div className="fixed bottom-6 right-6 z-50 bg-slate-900 text-white text-xs font-semibold px-4 py-3 rounded-xl shadow-lg transition-all animate-fade-in-up">
          {toast}
        </div>
      )}
    </UserLayout>
  );
}

export default Dashboard;
