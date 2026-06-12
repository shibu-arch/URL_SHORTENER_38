import { useState, useEffect } from "react";
import {
  
  Eye,
  CheckCircle,
  XCircle,
  Clock,
  AlertTriangle,
  X,
  ExternalLink,
} from "lucide-react";

function Transactions() {
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState("all");
  const [proofModal, setProofModal] = useState(null);
  const [actionLoading, setActionLoading] = useState(null);

  const fetchTransactions = () => {
    const adminToken = localStorage.getItem("adminToken");
    fetch("http://localhost:5000/api/admin/transactions", {
      headers: { authorization: adminToken },
    })
      .then((res) => res.json())
      .then((data) => {
        setTransactions(Array.isArray(data) ? data : []);
        setLoading(false);
      })
      .catch((err) => {
        console.error("Error fetching transactions:", err);
        setLoading(false);
      });
  };

  useEffect(() => {
    fetchTransactions();
  }, []);

  const handleApprove = (id) => {
    setActionLoading(id);
    const adminToken = localStorage.getItem("adminToken");
    fetch(`http://localhost:5000/api/admin/transactions/${id}/approve`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        authorization: adminToken,
      },
    })
      .then((res) => res.json())
      .then(() => {
        setActionLoading(null);
        fetchTransactions();
      })
      .catch((err) => {
        console.error("Error approving:", err);
        setActionLoading(null);
      });
  };

  const handleReject = (id) => {
    setActionLoading(id);
    const adminToken = localStorage.getItem("adminToken");
    fetch(`http://localhost:5000/api/admin/transactions/${id}/reject`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        authorization: adminToken,
      },
      body: JSON.stringify({ admin_note: "Payment rejected by admin" }),
    })
      .then((res) => res.json())
      .then(() => {
        setActionLoading(null);
        fetchTransactions();
      })
      .catch((err) => {
        console.error("Error rejecting:", err);
        setActionLoading(null);
      });
  };

  const getStatusBadge = (status) => {
    const map = {
      pending: {
        bg: "bg-amber-50",
        text: "text-amber-600",
        border: "border-amber-200",
        icon: Clock,
      },
      completed: {
        bg: "bg-emerald-50",
        text: "text-emerald-600",
        border: "border-emerald-200",
        icon: CheckCircle,
      },
      approved: {
        bg: "bg-emerald-50",
        text: "text-emerald-600",
        border: "border-emerald-200",
        icon: CheckCircle,
      },
      rejected: {
        bg: "bg-red-50",
        text: "text-red-500",
        border: "border-red-200",
        icon: XCircle,
      },
      failed: {
        bg: "bg-red-50",
        text: "text-red-500",
        border: "border-red-200",
        icon: AlertTriangle,
      },
    };
    const config = map[status] || map.pending;
    const StatusIcon = config.icon;
    return (
      <span
        className={`inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-full border ${config.bg} ${config.text} ${config.border}`}
      >
        <StatusIcon className="w-3 h-3" />
        {status.charAt(0).toUpperCase() + status.slice(1)}
      </span>
    );
  };

  const getMethodBadge = (method) => {
    if (!method) return null;
    const colorMap = {
      razorpay: "bg-violet-50 text-violet-600 border-violet-200",
      upi: "bg-green-50 text-green-600 border-green-200",
      bank_transfer: "bg-blue-50 text-blue-600 border-blue-200",
    };
    const color = colorMap[method] || "bg-gray-50 text-gray-600 border-gray-200";
    const label =
      method === "bank_transfer"
        ? "Bank Transfer"
        : method === "upi"
          ? "Manual (upi)"
          : method.charAt(0).toUpperCase() + method.slice(1);

    return (
      <span
        className={`inline-flex text-[11px] font-bold px-2.5 py-1 rounded-full border ${color}`}
      >
        {label}
      </span>
    );
  };

  const pendingManual = transactions.filter(
    (t) =>
      t.status === "pending" &&
      (t.payment_method === "upi" || t.payment_method === "bank_transfer")
  );

  const allManualPayments = transactions.filter(
    (t) => t.payment_method === "upi" || t.payment_method === "bank_transfer"
  );

  const displayList = activeTab === "manual" ? allManualPayments : transactions;

  const formatDate = (dateStr) => {
    const d = new Date(dateStr);
    const now = new Date();
    const isToday = d.toDateString() === now.toDateString();
    const time = d.toLocaleTimeString(undefined, {
      hour: "2-digit",
      minute: "2-digit",
    });
    if (isToday) return `Today ${time}`;
    return `${d.toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" })} ${time}`;
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24">
        <div className="w-6 h-6 border-2 border-orange-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div>
      {/* Header */}
      <div className="border-b border-gray-200 pb-6 mb-8 text-left">
        <h1 className="text-3xl font-extrabold text-blue-900 flex items-center gap-2">
          
          Transactions
        </h1>
        <p className="text-sm text-gray-500 mt-1">
          View all payments and approve manual transactions.
        </p>
      </div>

      {/* Table Card */}
      <div className="border border-gray-200 rounded-xl bg-white shadow-sm overflow-hidden text-left">
        {/* Tabs + Header */}
        <div className="px-6 py-4 border-b border-gray-200 bg-gray-50 flex items-center justify-between flex-wrap gap-3">
          <div>
            <h2 className="text-lg font-extrabold text-blue-900">
              Transactions
            </h2>
            <p className="text-xs text-gray-500 mt-0.5">
              View all payments and approve manual transactions.
            </p>
          </div>
          <div className="flex border border-gray-300 rounded-lg overflow-hidden">
            <button
              onClick={() => setActiveTab("all")}
              className={`px-4 py-2 text-sm font-semibold transition-colors ${
                activeTab === "all"
                  ? "bg-blue-900 text-white"
                  : "bg-white text-gray-700 hover:bg-gray-50"
              }`}
            >
              All Payments
            </button>
            <button
              onClick={() => setActiveTab("manual")}
              className={`px-4 py-2 text-sm font-semibold transition-colors border-l border-gray-300 ${
                activeTab === "manual"
                  ? "bg-blue-900 text-white"
                  : "bg-white text-gray-700 hover:bg-gray-50"
              }`}
            >
              Manual Payments ({pendingManual.length})
            </button>
          </div>
        </div>

        {/* Table */}
        {displayList.length === 0 ? (
          <div className="p-16 text-center text-gray-400 flex flex-col items-center gap-2">
            <Receipt className="w-8 h-8 text-gray-300" />
            <p className="text-sm font-semibold">No transactions found.</p>
            <p className="text-xs text-gray-400">
              {activeTab === "manual"
                ? "No pending manual payments to review."
                : "Transactions will appear here after payments."}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-gray-50 border-b border-gray-200">
                  <th className="p-4 text-xs font-bold text-blue-900 uppercase tracking-wider">
                    User
                  </th>
                  <th className="p-4 text-xs font-bold text-blue-900 uppercase tracking-wider">
                    Type
                  </th>
                  <th className="p-4 text-xs font-bold text-blue-900 uppercase tracking-wider">
                    Amount
                  </th>
                  <th className="p-4 text-xs font-bold text-blue-900 uppercase tracking-wider">
                    Status
                  </th>
                  <th className="p-4 text-xs font-bold text-blue-900 uppercase tracking-wider">
                    Reference
                  </th>
                  <th className="p-4 text-xs font-bold text-blue-900 uppercase tracking-wider">
                    Date
                  </th>
                  {activeTab === "manual" && (
                    <th className="p-4 text-xs font-bold text-blue-900 uppercase tracking-wider text-right">
                      Actions
                    </th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {displayList.map((tx) => (
                  <tr
                    key={tx.id}
                    className="hover:bg-gray-50 transition-colors"
                  >
                    <td className="p-4">
                      <p className="text-sm font-bold text-gray-800">
                        {tx.user_name || "Unknown"}
                      </p>
                      <p className="text-xs text-gray-400">
                        {tx.user_email || ""}
                      </p>
                    </td>
                    <td className="p-4">{getMethodBadge(tx.payment_method)}</td>
                    <td className="p-4 text-sm font-bold text-gray-800">
                      ₹{parseFloat(tx.amount).toFixed(0)}
                    </td>
                    <td className="p-4">{getStatusBadge(tx.status)}</td>
                    <td className="p-4">
                      <p className="text-sm text-gray-600 font-mono truncate max-w-[180px]">
                        {tx.payment_reference || "—"}
                      </p>
                      {tx.proof_url && (
                        <button
                          onClick={() => setProofModal(tx.proof_url)}
                          className="text-xs text-orange-500 font-semibold hover:underline flex items-center gap-1 mt-1"
                        >
                          <Eye className="w-3 h-3" />
                          View Proof
                        </button>
                      )}
                    </td>
                    <td className="p-4 text-sm text-gray-500 whitespace-nowrap">
                      {formatDate(tx.created_at)}
                    </td>
                    {activeTab === "manual" && (
                      <td className="p-4 text-right">
                        {tx.status === "pending" ? (
                          <div className="flex items-center justify-end gap-2">
                            <button
                              onClick={() => handleApprove(tx.id)}
                              disabled={actionLoading === tx.id}
                              className="bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-bold px-3 py-1.5 rounded-md transition-colors flex items-center gap-1 disabled:opacity-75"
                            >
                              <CheckCircle className="w-3 h-3" />
                              Approve
                            </button>
                            <button
                              onClick={() => handleReject(tx.id)}
                              disabled={actionLoading === tx.id}
                              className="border border-red-200 hover:bg-red-50 text-red-500 text-xs font-bold px-3 py-1.5 rounded-md transition-colors flex items-center gap-1 disabled:opacity-75"
                            >
                              <XCircle className="w-3 h-3" />
                              Reject
                            </button>
                          </div>
                        ) : (
                          <span className="text-xs text-gray-400 italic font-semibold mr-4">Processed</span>
                        )}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Proof Modal */}
      {proofModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg mx-4 overflow-hidden">
            <div className="flex items-center justify-between p-5 border-b border-gray-200">
              <h3 className="font-extrabold text-blue-900 flex items-center gap-2">
                <Eye className="w-5 h-5 text-orange-500" />
                Payment Proof
              </h3>
              <button
                onClick={() => setProofModal(null)}
                className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
              >
                <X className="w-5 h-5 text-gray-500" />
              </button>
            </div>
            <div className="p-5">
              <img
                src={proofModal}
                alt="Payment Proof"
                className="w-full rounded-lg border border-gray-200"
              />
              <a
                href={proofModal}
                target="_blank"
                rel="noreferrer"
                className="mt-3 text-sm text-orange-500 font-semibold hover:underline flex items-center gap-1 justify-center"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                Open Full Size
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default Transactions;
