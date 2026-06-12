import { useState, useEffect } from "react";
import {
  Crown,
  Clock,
  IndianRupee,
  Eye,
  CalendarPlus,
  XCircle,
  X,
  CheckCircle,
  AlertTriangle,
  History,
} from "lucide-react";

function Subscriptions() {
  const [subscriptions, setSubscriptions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeFilter, setActiveFilter] = useState("all");
  const [actionLoading, setActionLoading] = useState(null);

  // Stats from backend
  const [stats, setStats] = useState({
    activePremium: 0,
    expired: 0,
    revoked: 0,
    totalRevenue: 0,
    thisMonthRevenue: 0,
    renewalsThisMonth: 0
  });

  // Extend modal
  const [extendModal, setExtendModal] = useState(null);
  const [extendDays, setExtendDays] = useState(30);
  const [extending, setExtending] = useState(false);

  // View modal
  const [viewModal, setViewModal] = useState(null);

  // Renewal history modal
  const [historyModal, setHistoryModal] = useState(null);
  const [renewalHistory, setRenewalHistory] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);

  // Success/error toast
  const [toast, setToast] = useState("");

  // Custom confirmation modal
  const [confirmModal, setConfirmModal] = useState(null);

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(""), 4000);
  };

  const fetchSubscriptions = () => {
    const adminToken = localStorage.getItem("adminToken");
    fetch("http://localhost:5000/api/admin/subscriptions", {
      headers: { authorization: adminToken },
    })
      .then((res) => res.json())
      .then((data) => {
        if (data && data.subscriptions) {
          setSubscriptions(data.subscriptions);
          setStats(data.stats || {
            activePremium: 0,
            expired: 0,
            revoked: 0,
            totalRevenue: 0,
            thisMonthRevenue: 0,
            renewalsThisMonth: 0
          });
        } else {
          setSubscriptions(Array.isArray(data) ? data : []);
        }
        setLoading(false);
      })
      .catch((err) => {
        console.error("Error fetching subscriptions:", err);
        setLoading(false);
      });
  };

  useEffect(() => {
    fetchSubscriptions();
  }, []);

  // Filtering
  const getFilteredSubscriptions = () => {
    const now = new Date();
    switch (activeFilter) {
      case "active":
        return subscriptions.filter(
          (s) => s.status === "active" && (!s.expiry_date || new Date(s.expiry_date) > now)
        );
      case "expired":
        return subscriptions.filter(
          (s) => s.status === "cancelled" || (s.expiry_date && new Date(s.expiry_date) <= now)
        );
      case "expiring_soon":
        return subscriptions.filter((s) => {
          if (s.status !== "active") return false;
          if (!s.expiry_date) return false;
          const expiry = new Date(s.expiry_date);
          const diffDays = Math.ceil((expiry - now) / (1000 * 60 * 60 * 24));
          return diffDays > 0 && diffDays <= 7;
        });
      default:
        return subscriptions;
    }
  };

  const displayList = getFilteredSubscriptions();

  const getDaysRemaining = (expiryDate) => {
    if (!expiryDate) return "∞";
    const now = new Date();
    const expiry = new Date(expiryDate);
    const diff = Math.ceil((expiry - now) / (1000 * 60 * 60 * 24));
    return diff;
  };

  const getStatusInfo = (sub) => {
    if (sub.status === "cancelled") {
      return { label: "Revoked", bg: "bg-red-50", text: "text-red-600", border: "border-red-200", icon: XCircle };
    }
    if (sub.expiry_date && new Date(sub.expiry_date) <= new Date()) {
      return { label: "Expired", bg: "bg-amber-50", text: "text-amber-600", border: "border-amber-200", icon: AlertTriangle };
    }
    return { label: "Active", bg: "bg-emerald-50", text: "text-emerald-600", border: "border-emerald-200", icon: CheckCircle };
  };

  const getMethodLabel = (method) => {
    if (!method) return "Admin Grant";
    const map = {
      razorpay: "Razorpay",
      upi: "UPI",
      bank_transfer: "Bank Transfer",
    };
    return map[method] || method;
  };

  const getRenewalTypeLabel = (r) => {
    if (r.payment_method === "admin_grant" && (r.renewal_type === "purchase" || r.renewal_type === "admin_grant")) {
      return "Admin Grant";
    }
    const map = {
      purchase: "Purchase",
      user_renewal: "Renewal",
      manual_renewal: "Renewal",
      admin_extension: "Extension",
      admin_grant: "Admin Grant",
    };
    return map[r.renewal_type] || "Renewal";
  };

  const getMethodColor = (method) => {
    const map = {
      razorpay: "bg-violet-50 text-violet-600 border-violet-200",
      upi: "bg-green-50 text-green-600 border-green-200",
      bank_transfer: "bg-blue-50 text-blue-600 border-blue-200",
    };
    return map[method] || "bg-gray-50 text-gray-600 border-gray-200";
  };

  const formatDate = (dateStr) => {
    if (!dateStr) return "—";
    return new Date(dateStr).toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  };

  // Actions
  const handleExtend = async () => {
    if (!extendModal || !extendDays || extendDays <= 0) return;
    setExtending(true);
    const adminToken = localStorage.getItem("adminToken");
    try {
      const res = await fetch(`http://localhost:5000/api/admin/subscriptions/${extendModal.id}/extend`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          authorization: adminToken,
        },
        body: JSON.stringify({ days: parseInt(extendDays) }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to extend");
      showToast(`Subscription extended by ${extendDays} days`);
      setExtendModal(null);
      setExtendDays(30);
      fetchSubscriptions();
    } catch (err) {
      showToast(`Error: ${err.message}`);
    } finally {
      setExtending(false);
    }
  };

  const handleRevoke = async (sub) => {
    setActionLoading(sub.id);
    const adminToken = localStorage.getItem("adminToken");
    try {
      const res = await fetch(`http://localhost:5000/api/admin/subscriptions/${sub.id}/revoke`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          authorization: adminToken,
        },
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to revoke");
      showToast("Subscription revoked, user downgraded to Free");
      fetchSubscriptions();
    } catch (err) {
      showToast(`Error: ${err.message}`);
    } finally {
      setActionLoading(null);
    }
  };

  const triggerRevokeConfirm = (sub) => {
    setConfirmModal({
      type: "revoke",
      title: "Revoke Subscription",
      message: `Revoke subscription for ${sub.user_name}? This will downgrade them to Free.`,
      onConfirm: () => {
        setConfirmModal(null);
        handleRevoke(sub);
      }
    });
  };

  const handleGrantPremium = async (sub) => {
    setActionLoading(sub.user_id);
    const adminToken = localStorage.getItem("adminToken");
    try {
      const res = await fetch(`http://localhost:5000/api/admin/users/${sub.user_id}/grant-premium`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          authorization: adminToken,
        },
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to grant Premium");
      showToast("Premium plan granted successfully");
      fetchSubscriptions();
    } catch (err) {
      showToast(`Error: ${err.message}`);
    } finally {
      setActionLoading(null);
    }
  };

  const triggerGrantConfirm = (sub) => {
    setConfirmModal({
      type: "grant",
      title: "Grant Premium Access",
      message: `Grant Premium access to ${sub.user_name}?`,
      onConfirm: () => {
        setConfirmModal(null);
        handleGrantPremium(sub);
      }
    });
  };

  const handleViewHistory = async (sub) => {
    if (!sub.id) return;
    setHistoryModal(sub);
    setHistoryLoading(true);
    const adminToken = localStorage.getItem("adminToken");
    try {
      const res = await fetch(`http://localhost:5000/api/admin/subscriptions/${sub.id}/history`, {
        headers: { authorization: adminToken },
      });
      const data = await res.json();
      setRenewalHistory(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error("Error fetching renewal history:", err);
      setRenewalHistory([]);
    } finally {
      setHistoryLoading(false);
    }
  };

  const filters = [
    { id: "all", label: "All Premium" },
    { id: "active", label: "Active" },
    { id: "expired", label: "Expired" },
    { id: "expiring_soon", label: "Expiring Soon" },
  ];

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24">
        <div className="w-6 h-6 border-2 border-orange-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="text-left">
      {/* Header */}
      <div className="border-b border-gray-200 pb-6 mb-8">
        <h1 className="text-3xl font-extrabold text-blue-900">Subscriptions</h1>
        <p className="text-sm text-gray-500 mt-1">
          View and manage all user subscriptions.
        </p>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6 mb-8">
        <div className="bg-white border border-gray-100 rounded-2xl p-6 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-3 mb-2">
              <div className="w-10 h-10 rounded-xl bg-emerald-50 flex items-center justify-center">
                <Crown className="w-5 h-5 text-emerald-600" />
              </div>
              <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">
                Active Premium
              </span>
            </div>
            <span className="text-3xl font-extrabold text-emerald-600">{stats.activePremium}</span>
          </div>
          <span className="text-xs text-gray-400 mt-3 font-semibold">All-time active</span>
        </div>

        <div className="bg-white border border-gray-100 rounded-2xl p-6 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-3 mb-2">
              <div className="w-10 h-10 rounded-xl bg-orange-50 flex items-center justify-center">
                <Clock className="w-5 h-5 text-orange-600" />
              </div>
              <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">
                Expired / Revoked
              </span>
            </div>
            <span className="text-3xl font-extrabold text-orange-600">{stats.expired + stats.revoked}</span>
          </div>
          <span className="text-xs text-gray-400 mt-3 font-semibold">
            {stats.expired} Expired • {stats.revoked} Revoked
          </span>
        </div>

        <div className="bg-white border border-gray-100 rounded-2xl p-6 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-3 mb-2">
              <div className="w-10 h-10 rounded-xl bg-blue-50 flex items-center justify-center">
                <IndianRupee className="w-5 h-5 text-blue-600" />
              </div>
              <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">
                Total Revenue
              </span>
            </div>
            <span className="text-3xl font-extrabold text-blue-900">₹{(stats.totalRevenue || 0).toFixed(0)}</span>
          </div>
          <span className="text-xs text-gray-400 mt-3 font-semibold">All approved payments</span>
        </div>

        <div className="bg-white border border-gray-100 rounded-2xl p-6 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-3 mb-2">
              <div className="w-10 h-10 rounded-xl bg-teal-50 flex items-center justify-center">
                <IndianRupee className="w-5 h-5 text-teal-600" />
              </div>
              <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">
                This Month Revenue
              </span>
            </div>
            <span className="text-3xl font-extrabold text-teal-600">₹{(stats.thisMonthRevenue || 0).toFixed(0)}</span>
          </div>
          <span className="text-xs text-gray-400 mt-3 font-semibold">
            {stats.renewalsThisMonth} Renewals this month
          </span>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-2 mb-6">
        {filters.map((f) => (
          <button
            key={f.id}
            onClick={() => setActiveFilter(f.id)}
            className={`px-4 py-2 text-xs font-bold rounded-lg transition-all ${
              activeFilter === f.id
                ? "bg-blue-900 text-white shadow-sm"
                : "bg-white border border-gray-200 text-gray-600 hover:bg-gray-50"
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {/* Table */}
      <div className="border border-gray-200 rounded-xl bg-white shadow-sm overflow-hidden">
        {displayList.length === 0 ? (
          <div className="p-16 text-center text-gray-400 flex flex-col items-center gap-2">
            <Crown className="w-8 h-8 text-gray-300" />
            <p className="text-sm font-semibold">No subscriptions found.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-gray-50 border-b border-gray-200">
                  <th className="p-4 text-xs font-bold text-blue-900 uppercase tracking-wider">User</th>
                  <th className="p-4 text-xs font-bold text-blue-900 uppercase tracking-wider">Plan</th>
                  <th className="p-4 text-xs font-bold text-blue-900 uppercase tracking-wider">Amount</th>
                  <th className="p-4 text-xs font-bold text-blue-900 uppercase tracking-wider">Method</th>
                  <th className="p-4 text-xs font-bold text-blue-900 uppercase tracking-wider">Purchased</th>
                  <th className="p-4 text-xs font-bold text-blue-900 uppercase tracking-wider">Expires</th>
                  <th className="p-4 text-xs font-bold text-blue-900 uppercase tracking-wider">Remaining</th>
                  <th className="p-4 text-xs font-bold text-blue-900 uppercase tracking-wider">Status</th>
                  <th className="p-4 text-xs font-bold text-blue-900 uppercase tracking-wider text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {displayList.map((sub) => {
                  const statusInfo = getStatusInfo(sub);
                  const StatusIcon = statusInfo.icon;
                  const days = getDaysRemaining(sub.expiry_date);
                  const isExpiredOrRevoked = statusInfo.label !== "Active";

                  return (
                    <tr key={sub.id || `free-${sub.user_id}`} className="hover:bg-gray-50 transition-colors">
                      <td className="p-4">
                        <p className="text-sm font-bold text-gray-800">{sub.user_name || "Unknown"}</p>
                        <p className="text-xs text-gray-400">{sub.user_email || ""}</p>
                      </td>
                      <td className="p-4">
                        <span className={`inline-flex text-[11px] font-bold px-2.5 py-1 rounded-full border ${
                          sub.plan_code === "PREMIUM" || sub.plan_code === "premium"
                            ? "bg-amber-50 text-amber-600 border-amber-200"
                            : "bg-slate-50 text-slate-500 border-slate-200"
                        }`}>
                          {sub.plan_name || (sub.current_plan === "free" ? "Free" : "—")}
                        </span>
                      </td>
                      <td className="p-4 text-sm font-bold text-gray-800">
                        {sub.id ? `₹${parseFloat(sub.amount_paid || sub.price || 0).toFixed(0)}` : "—"}
                      </td>
                      <td className="p-4">
                        {sub.id ? (
                          <span className={`inline-flex text-[11px] font-bold px-2.5 py-1 rounded-full border ${getMethodColor(sub.payment_method)}`}>
                            {getMethodLabel(sub.payment_method)}
                          </span>
                        ) : "—"}
                      </td>
                      <td className="p-4 text-sm text-gray-600 whitespace-nowrap">
                        {formatDate(sub.start_date)}
                      </td>
                      <td className="p-4 text-sm text-gray-600 whitespace-nowrap">
                        {formatDate(sub.expiry_date)}
                      </td>
                      <td className="p-4">
                        {sub.expiry_date ? (
                          <span className={`text-sm font-bold ${
                            days > 7 ? "text-emerald-600" : days > 0 ? "text-amber-600" : "text-red-500"
                          }`}>
                            {days > 0 ? `${days} Days` : "Expired"}
                          </span>
                        ) : (
                          <span className="text-sm font-bold text-gray-400">
                            {sub.current_plan === "free" || !sub.id ? "—" : "∞"}
                          </span>
                        )}
                      </td>
                      <td className="p-4">
                        {sub.id ? (
                          <span className={`inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-full border ${statusInfo.bg} ${statusInfo.text} ${statusInfo.border}`}>
                            <StatusIcon className="w-3 h-3" />
                            {statusInfo.label}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-full border bg-slate-50 text-slate-500 border-slate-200">
                            Free
                          </span>
                        )}
                      </td>
                      <td className="p-4 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            onClick={() => setViewModal(sub)}
                            className="p-1.5 hover:bg-slate-100 text-slate-500 rounded transition-colors"
                            title="View Details"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          {sub.id && (
                            <button
                              onClick={() => handleViewHistory(sub)}
                              className="p-1.5 hover:bg-slate-100 text-slate-500 rounded transition-colors"
                              title="Subscription History"
                            >
                              <History className="w-4 h-4" />
                            </button>
                          )}
                          {!sub.id ? (
                            <button
                              onClick={() => triggerGrantConfirm(sub)}
                              disabled={actionLoading === sub.user_id}
                              className="border border-orange-200 hover:bg-orange-50 text-orange-600 text-[10px] font-bold px-2.5 py-1.5 rounded-md transition-colors disabled:opacity-50"
                              title="Grant Premium Access"
                            >
                              {actionLoading === sub.user_id ? "..." : "Grant"}
                            </button>
                          ) : (
                            <>
                              {!isExpiredOrRevoked && (
                                <>
                                  <button
                                    onClick={() => setExtendModal(sub)}
                                    className="border border-emerald-200 hover:bg-emerald-50 text-emerald-600 text-[10px] font-bold px-2.5 py-1.5 rounded-md transition-colors"
                                    title="Extend Subscription"
                                  >
                                    Extend
                                  </button>
                                  <button
                                    onClick={() => triggerRevokeConfirm(sub)}
                                    disabled={actionLoading === sub.id}
                                    className="border border-red-200 hover:bg-red-50 text-red-500 text-[10px] font-bold px-2.5 py-1.5 rounded-md transition-colors disabled:opacity-50"
                                    title="Revoke Subscription"
                                  >
                                    {actionLoading === sub.id ? "..." : "Revoke"}
                                  </button>
                                </>
                              )}
                              {isExpiredOrRevoked && sub.status !== "cancelled" && (
                                <button
                                  onClick={() => setExtendModal(sub)}
                                  className="border border-emerald-200 hover:bg-emerald-50 text-emerald-600 text-[10px] font-bold px-2.5 py-1.5 rounded-md transition-colors"
                                  title="Reactivate"
                                >
                                  Reactivate
                                </button>
                              )}
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Extend Modal */}
      {extendModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm overflow-hidden">
            <div className="flex items-center justify-between p-5 border-b border-gray-200">
              <h3 className="font-extrabold text-blue-900 flex items-center gap-2">
                <CalendarPlus className="w-5 h-5 text-emerald-500" />
                Extend Subscription
              </h3>
              <button onClick={() => setExtendModal(null)} className="p-2 hover:bg-gray-100 rounded-lg">
                <X className="w-5 h-5 text-gray-500" />
              </button>
            </div>
            <div className="p-5 space-y-4">
              <div>
                <p className="text-sm font-bold text-gray-800">{extendModal.user_name}</p>
                <p className="text-xs text-gray-400">{extendModal.user_email}</p>
              </div>
              <div>
                <label className="block text-xs font-bold text-gray-400 uppercase tracking-wider mb-1.5">
                  Extend by (days)
                </label>
                <input
                  type="number"
                  min="1"
                  value={extendDays}
                  onChange={(e) => setExtendDays(e.target.value)}
                  className="w-full border border-gray-200 focus:border-orange-500 rounded-xl p-3 text-sm outline-none"
                />
                <p className="text-[10px] text-gray-400 mt-1">
                  {extendModal.expiry_date && new Date(extendModal.expiry_date) > new Date()
                    ? `Currently expires ${formatDate(extendModal.expiry_date)}. Will extend from expiry date.`
                    : "Expired or no expiry. Will extend from today."}
                </p>
              </div>
              <div className="flex gap-3 pt-2">
                <button
                  onClick={handleExtend}
                  disabled={extending}
                  className="flex-1 px-4 py-3 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white font-bold text-sm transition-colors disabled:opacity-70"
                >
                  {extending ? "Extending..." : "Confirm Extension"}
                </button>
                <button
                  onClick={() => setExtendModal(null)}
                  className="px-4 py-3 border border-gray-200 rounded-xl text-sm font-bold text-gray-600 hover:bg-gray-50 transition-colors"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* View Modal */}
      {viewModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden">
            <div className="flex items-center justify-between p-5 border-b border-gray-200">
              <h3 className="font-extrabold text-blue-900 flex items-center gap-2">
                <Eye className="w-5 h-5 text-orange-500" />
                Subscription Details
              </h3>
              <button onClick={() => setViewModal(null)} className="p-2 hover:bg-gray-100 rounded-lg">
                <X className="w-5 h-5 text-gray-500" />
              </button>
            </div>
            <div className="p-5 space-y-3">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <span className="text-[10px] text-gray-400 font-bold uppercase tracking-wider">User</span>
                  <p className="text-sm font-bold text-gray-800 mt-0.5">{viewModal.user_name}</p>
                </div>
                <div>
                  <span className="text-[10px] text-gray-400 font-bold uppercase tracking-wider">Email</span>
                  <p className="text-sm text-gray-600 mt-0.5">{viewModal.user_email}</p>
                </div>
                <div>
                  <span className="text-[10px] text-gray-400 font-bold uppercase tracking-wider">Plan</span>
                  <p className="text-sm font-bold text-gray-800 mt-0.5">{viewModal.plan_name}</p>
                </div>
                <div>
                  <span className="text-[10px] text-gray-400 font-bold uppercase tracking-wider">Amount Paid</span>
                  <p className="text-sm font-bold text-gray-800 mt-0.5">₹{parseFloat(viewModal.amount_paid || viewModal.price || 0).toFixed(0)}</p>
                </div>
                <div>
                  <span className="text-[10px] text-gray-400 font-bold uppercase tracking-wider">Payment Method</span>
                  <p className="text-sm font-bold text-gray-800 mt-0.5">{getMethodLabel(viewModal.payment_method)}</p>
                </div>
                <div>
                  <span className="text-[10px] text-gray-400 font-bold uppercase tracking-wider">Status</span>
                  <p className="text-sm font-bold mt-0.5">{getStatusInfo(viewModal).label}</p>
                </div>
                <div>
                  <span className="text-[10px] text-gray-400 font-bold uppercase tracking-wider">Purchase Date</span>
                  <p className="text-sm text-gray-600 mt-0.5">{formatDate(viewModal.start_date)}</p>
                </div>
                <div>
                  <span className="text-[10px] text-gray-400 font-bold uppercase tracking-wider">Expiry Date</span>
                  <p className="text-sm text-gray-600 mt-0.5">{formatDate(viewModal.expiry_date)}</p>
                </div>
                <div>
                  <span className="text-[10px] text-gray-400 font-bold uppercase tracking-wider">Days Remaining</span>
                  <p className="text-sm font-bold text-gray-800 mt-0.5">
                    {viewModal.expiry_date ? (getDaysRemaining(viewModal.expiry_date) > 0 ? `${getDaysRemaining(viewModal.expiry_date)} Days` : "Expired") : "∞"}
                  </p>
                </div>
                <div>
                  <span className="text-[10px] text-gray-400 font-bold uppercase tracking-wider">Created</span>
                  <p className="text-sm text-gray-600 mt-0.5">{formatDate(viewModal.created_at)}</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Toast */}
      {toast && (
        <div className="fixed bottom-6 right-6 z-50 bg-slate-900 text-white text-xs font-semibold px-4 py-3 rounded-xl shadow-lg animate-fade-in">
          {toast}
        </div>
      )}

      {/* Custom Confirmation Modal */}
      {confirmModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4 animate-fade-in">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm overflow-hidden border border-gray-100">
            <div className="flex items-center justify-between p-5 border-b border-gray-100">
              <h3 className="font-extrabold text-blue-900 flex items-center gap-2">
                <AlertTriangle className={`w-5 h-5 ${confirmModal.type === 'revoke' ? 'text-red-500' : 'text-orange-500'}`} />
                {confirmModal.title}
              </h3>
              <button onClick={() => setConfirmModal(null)} className="p-2 hover:bg-gray-100 rounded-lg transition-colors">
                <X className="w-5 h-5 text-gray-500" />
              </button>
            </div>
            <div className="p-5 space-y-4">
              <p className="text-sm text-gray-600 font-semibold leading-relaxed">
                {confirmModal.message}
              </p>
              <div className="flex gap-3 pt-2">
                <button
                  onClick={confirmModal.onConfirm}
                  className={`flex-1 px-4 py-3 rounded-xl text-white font-bold text-sm transition-colors shadow-sm ${
                    confirmModal.type === 'revoke'
                      ? 'bg-red-500 hover:bg-red-600'
                      : 'bg-orange-500 hover:bg-orange-600'
                  }`}
                >
                  {confirmModal.type === 'revoke' ? 'Confirm Revoke' : 'Confirm Grant'}
                </button>
                <button
                  onClick={() => setConfirmModal(null)}
                  className="px-5 py-3 border border-gray-200 rounded-xl text-sm font-bold text-gray-600 hover:bg-gray-50 transition-colors"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Subscription History Modal */}
      {historyModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl overflow-hidden">
            <div className="flex items-center justify-between p-5 border-b border-gray-200">
              <h3 className="font-extrabold text-blue-900 flex items-center gap-2">
                <History className="w-5 h-5 text-orange-500" />
                Subscription History — {historyModal.user_name}
              </h3>
              <button onClick={() => { setHistoryModal(null); setRenewalHistory([]); }} className="p-2 hover:bg-gray-100 rounded-lg">
                <X className="w-5 h-5 text-gray-500" />
              </button>
            </div>
            <div className="p-5">
              {historyLoading ? (
                <div className="flex items-center justify-center py-12">
                  <div className="w-5 h-5 border-2 border-orange-500 border-t-transparent rounded-full animate-spin" />
                </div>
              ) : renewalHistory.length === 0 ? (
                <div className="text-center py-12 text-gray-400">
                  <History className="w-8 h-8 mx-auto mb-2 text-gray-300" />
                  <p className="text-sm font-semibold">No subscription history found.</p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-gray-50 border-b border-gray-200">
                        <th className="p-3 text-[10px] font-bold text-blue-900 uppercase tracking-wider">Date</th>
                        <th className="p-3 text-[10px] font-bold text-blue-900 uppercase tracking-wider">Type</th>
                        <th className="p-3 text-[10px] font-bold text-blue-900 uppercase tracking-wider">Amount</th>
                        <th className="p-3 text-[10px] font-bold text-blue-900 uppercase tracking-wider">Method</th>
                        <th className="p-3 text-[10px] font-bold text-blue-900 uppercase tracking-wider">Expiry</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {renewalHistory.map((r) => (
                        <tr key={r.id} className="hover:bg-gray-50 transition-colors">
                          <td className="p-3 text-sm text-gray-600 whitespace-nowrap">{formatDate(r.renewed_on)}</td>
                          <td className="p-3 text-sm text-gray-600">{getRenewalTypeLabel(r)}</td>
                          <td className="p-3 text-sm font-bold text-gray-800">
                            {parseFloat(r.amount || 0) > 0 ? `₹${parseFloat(r.amount).toFixed(0)}` : "—"}
                          </td>
                          <td className="p-3 text-sm text-gray-600">{getMethodLabel(r.payment_method)}</td>
                          <td className="p-3 text-sm text-gray-600 whitespace-nowrap">{formatDate(r.new_expiry)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default Subscriptions;
