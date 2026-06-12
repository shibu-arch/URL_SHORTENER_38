import { useState, useEffect } from "react";
import { Check } from "lucide-react";

function PaymentConfig() {
  const [config, setConfig] = useState({
    razorpay_enabled: false,
    razorpay_key_id: "",
    razorpay_secret: "",
    manual_enabled: false,
    upi_id: "",
    upi_qr_url: "",
    bank_name: "",
    account_holder: "",
    account_number: "",
    ifsc: "",
    manual_instructions: "",
    plan_name: "",
    plan_amount: ""
  });
  const [premiumPlan, setPremiumPlan] = useState(null);
  const [activeTab, setActiveTab] = useState("razorpay"); // "razorpay" or "manual"
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [successMsg, setSuccessMsg] = useState("");
  const [uploadingQr, setUploadingQr] = useState(false);
  const [uploadError, setUploadError] = useState("");

  useEffect(() => {
    const adminToken = localStorage.getItem("adminToken");
    
    // Fetch payment config
    fetch("http://localhost:5000/api/admin/payment-config", {
      headers: { authorization: adminToken },
    })
      .then((res) => res.json())
      .then((data) => {
        if (data && data.id) {
          setConfig((prev) => ({
            ...prev,
            razorpay_enabled: data.razorpay_enabled || false,
            razorpay_key_id: data.razorpay_key_id || "",
            razorpay_secret: data.razorpay_secret_masked || data.razorpay_secret || "",
            manual_enabled: data.manual_enabled || false,
            upi_id: data.upi_id || "",
            upi_qr_url: data.upi_qr_url || "",
            bank_name: data.bank_name || "",
            account_holder: data.account_holder || "",
            account_number: data.account_number || "",
            ifsc: data.ifsc || "",
            // Set default instruction value if DB instructions are empty/default
            manual_instructions: data.manual_instructions || "After completing the payment, enter the UTR/Transaction Reference Number and upload the payment screenshot. Premium access will be activated after admin verification.",
          }));
        }
        
        // Fetch plans
        return fetch("http://localhost:5000/api/admin/plans", {
          headers: { authorization: adminToken },
        });
      })
      .then((res) => res.json())
      .then((data) => {
        if (Array.isArray(data)) {
          const prem = data.find((p) => p.plan_code.toLowerCase() === "premium");
          if (prem) {
            setPremiumPlan(prem);
            setConfig((prev) => ({
              ...prev,
              plan_name: prem.plan_name || "",
              plan_amount: prem.price || "",
            }));
          }
        }
        setLoading(false);
      })
      .catch((err) => {
        console.error("Error fetching admin config/plans:", err);
        setLoading(false);
      });
  }, []);

  const handleSave = () => {
    setSaving(true);
    setSuccessMsg("");
    const adminToken = localStorage.getItem("adminToken");

    // Save payment configuration
    fetch("http://localhost:5000/api/admin/payment-config", {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        authorization: adminToken,
      },
      body: JSON.stringify(config),
    })
      .then((res) => res.json())
      .then(() => {
        // Save plan configuration if premium plan is loaded
        if (premiumPlan) {
          return fetch(`http://localhost:5000/api/admin/plans/${premiumPlan.id}`, {
            method: "PUT",
            headers: {
              "Content-Type": "application/json",
              authorization: adminToken,
            },
            body: JSON.stringify({
              ...premiumPlan,
              plan_name: config.plan_name,
              price: parseFloat(config.plan_amount || 0),
            }),
          });
        }
      })
      .then(() => {
        setSaving(false);
        setSuccessMsg("Payment configuration saved successfully!");
        setTimeout(() => setSuccessMsg(""), 3000);
      })
      .catch((err) => {
        console.error("Error saving config:", err);
        setSaving(false);
      });
  };

  const updateField = (field, value) => {
    setConfig((prev) => ({ ...prev, [field]: value }));
  };

  const handleQrUploadChange = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    setUploadingQr(true);
    setUploadError("");

    const formData = new FormData();
    formData.append("file", file);

    const adminToken = localStorage.getItem("adminToken");
    try {
      const res = await fetch("http://localhost:5000/api/upload", {
        method: "POST",
        headers: {
          authorization: adminToken,
        },
        body: formData,
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "File upload failed");
      }
      updateField("upi_qr_url", data.url);
    } catch (err) {
      setUploadError(err.message);
    } finally {
      setUploadingQr(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24">
        <div className="w-6 h-6 border-2 border-orange-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto text-left">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between border-b border-gray-150 pb-6 mb-8 gap-4">
        <div>
          <h1 className="text-3xl font-extrabold text-blue-900">Payment Configuration</h1>
          <p className="text-sm text-gray-400 mt-1">Configure automatic and manual payment methods for premium upgrades.</p>
        </div>
        
        {/* Tab Pills */}
        <div className="flex bg-gray-100 p-1 rounded-xl shrink-0 self-start sm:self-center">
          <button
            type="button"
            onClick={() => setActiveTab("razorpay")}
            className={`px-4 py-2 text-xs font-bold transition-all rounded-lg ${
              activeTab === "razorpay"
                ? "bg-white text-blue-900 shadow-sm border border-gray-200/50"
                : "text-gray-400 hover:text-gray-600"
            }`}
          >
            Automatic (Razorpay)
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("manual")}
            className={`px-4 py-2 text-xs font-bold transition-all rounded-lg ${
              activeTab === "manual"
                ? "bg-white text-blue-900 shadow-sm border border-gray-200/50"
                : "text-gray-400 hover:text-gray-600"
            }`}
          >
            Manual Payments
          </button>
        </div>
      </div>

      {/* Configuration Card */}
      <div className="bg-white border border-gray-100 rounded-2xl p-6 md:p-8 shadow-sm space-y-6">
        
        {activeTab === "razorpay" && (
          <>
            {/* Toggle Card */}
            <div className="border border-gray-100 bg-slate-50/50 rounded-2xl p-6 flex justify-between items-center">
              <div>
                <h3 className="text-base font-extrabold text-blue-900">Enable Razorpay Payments</h3>
                <p className="text-xs text-gray-400 mt-0.5">Accept online payments via Razorpay gateway</p>
              </div>
              <button
                type="button"
                onClick={() => updateField("razorpay_enabled", !config.razorpay_enabled)}
                className={`w-14 h-8 rounded-full p-1 transition-all duration-300 flex items-center ${
                  config.razorpay_enabled ? "bg-orange-500 justify-end" : "bg-gray-200 justify-start"
                }`}
              >
                <div className="w-6 h-6 bg-white rounded-full shadow-md" />
              </button>
            </div>

            {/* Razorpay Form */}
            <div className={`space-y-6 transition-opacity duration-300 ${config.razorpay_enabled ? "opacity-100" : "opacity-40 pointer-events-none"}`}>
              <div>
                <label className="text-xs font-bold text-gray-500 uppercase tracking-wider block mb-1.5">Razorpay Key ID</label>
                <input
                  type="text"
                  value={config.razorpay_key_id}
                  onChange={(e) => updateField("razorpay_key_id", e.target.value)}
                  placeholder="Enter Razorpay Key ID"
                  className="w-full border border-gray-200 bg-gray-50/30 focus:bg-white focus:border-orange-500 focus:ring-1 focus:ring-orange-500 rounded-xl p-3 text-sm outline-none transition-all font-mono"
                />
                <p className="text-[11px] text-gray-400 mt-1.5 font-medium">e.g. rzp_test_SzQBnHpu9v26mi or rzp_live_xxxxxxxxxxxx</p>
              </div>

              <div>
                <label className="text-xs font-bold text-gray-500 uppercase tracking-wider block mb-1.5">Razorpay Key Secret</label>
                <input
                  type="password"
                  value={config.razorpay_secret}
                  onChange={(e) => updateField("razorpay_secret", e.target.value)}
                  placeholder="Enter Razorpay Secret Key"
                  className="w-full border border-gray-200 bg-gray-50/30 focus:bg-white focus:border-orange-500 focus:ring-1 focus:ring-orange-500 rounded-xl p-3 text-sm outline-none transition-all font-mono"
                />
                <p className="text-[11px] text-gray-400 mt-1.5 font-medium">Never shared with users. Used server-side only.</p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label className="text-xs font-bold text-gray-500 uppercase tracking-wider block mb-1.5">Plan Amount (₹)</label>
                  <input
                    type="number"
                    value={config.plan_amount}
                    onChange={(e) => updateField("plan_amount", e.target.value)}
                    placeholder="Enter Premium Plan Price"
                    className="w-full border border-gray-200 bg-gray-50/30 focus:bg-white focus:border-orange-500 focus:ring-1 focus:ring-orange-500 rounded-xl p-3 text-sm outline-none transition-all font-mono"
                  />
                  
                </div>
                <div>
                  <label className="text-xs font-bold text-gray-500 uppercase tracking-wider block mb-1.5">Plan Name</label>
                  <input
                    type="text"
                    value={config.plan_name}
                    onChange={(e) => updateField("plan_name", e.target.value)}
                    placeholder="Enter Plan Name"
                    className="w-full border border-gray-200 bg-gray-50/30 focus:bg-white focus:border-orange-500 focus:ring-1 focus:ring-orange-500 rounded-xl p-3 text-sm outline-none transition-all"
                  />
                  
                </div>
              </div>
            </div>
          </>
        )}

        {activeTab === "manual" && (
          <>
            {/* Toggle Card */}
            <div className="border border-gray-100 bg-slate-50/50 rounded-2xl p-6 flex justify-between items-center">
              <div>
                <h3 className="text-base font-extrabold text-blue-900">Enable Manual Payments</h3>
                <p className="text-xs text-gray-400 mt-0.5">Users pay via UPI/Bank and submit proof for admin approval</p>
              </div>
              <button
                type="button"
                onClick={() => updateField("manual_enabled", !config.manual_enabled)}
                className={`w-14 h-8 rounded-full p-1 transition-all duration-300 flex items-center ${
                  config.manual_enabled ? "bg-orange-500 justify-end" : "bg-gray-200 justify-start"
                }`}
              >
                <div className="w-6 h-6 bg-white rounded-full shadow-md" />
              </button>
            </div>

            {/* Manual Payments Form */}
            <div className={`space-y-6 transition-opacity duration-300 ${config.manual_enabled ? "opacity-100" : "opacity-40 pointer-events-none"}`}>
              {/* UPI SETTINGS */}
              <div>
                <h2 className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-4 mt-6">UPI Settings</h2>
                <div className="space-y-4">
                  <div>
                    <label className="text-xs font-bold text-gray-500 uppercase tracking-wider block mb-1.5">UPI ID</label>
                    <input
                      type="text"
                      value={config.upi_id}
                      onChange={(e) => updateField("upi_id", e.target.value)}
                      placeholder="Enter UPI ID (e.g. payments@upi)"
                      className="w-full border border-gray-200 bg-gray-50/30 focus:bg-white focus:border-orange-500 focus:ring-1 focus:ring-orange-500 rounded-xl p-3 text-sm outline-none transition-all font-mono"
                    />
                    <p className="text-[11px] text-gray-400 mt-1.5 font-medium">e.g. merchant@paytm</p>
                  </div>
                  <div>
                    <label className="text-xs font-bold text-gray-500 uppercase tracking-wider block mb-1.5">UPI QR Code</label>
                    <div className="flex items-center gap-4 mt-2">
                      <label className="bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-bold px-4 py-2.5 rounded-lg border border-gray-200/50 shadow-sm cursor-pointer transition-all shrink-0">
                        {uploadingQr ? "Uploading..." : "Upload QR"}
                        <input
                          type="file"
                          accept="image/*"
                          onChange={handleQrUploadChange}
                          className="hidden"
                          disabled={uploadingQr}
                        />
                      </label>
                      {config.upi_qr_url ? (
                        <img
                          src={config.upi_qr_url}
                          alt="UPI QR Code"
                          className="w-16 h-16 bg-white border border-gray-200 rounded-xl p-1.5 object-contain shadow-sm"
                        />
                      ) : (
                        <span className="text-xs text-gray-400 font-semibold italic">No QR Code Uploaded</span>
                      )}
                      {uploadError && <span className="text-xs text-red-500 font-bold">{uploadError}</span>}
                    </div>
                  </div>
                </div>
              </div>

              {/* BANK DETAILS */}
              <div>
                <h2 className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-4 mt-6">Bank Details</h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div>
                    <label className="text-xs font-bold text-gray-500 uppercase tracking-wider block mb-1.5">Bank Name</label>
                    <input
                      type="text"
                      value={config.bank_name}
                      onChange={(e) => updateField("bank_name", e.target.value)}
                      placeholder="Enter Bank Name"
                      className="w-full border border-gray-200 bg-gray-50/30 focus:bg-white focus:border-orange-500 focus:ring-1 focus:ring-orange-500 rounded-xl p-3 text-sm outline-none transition-all"
                    />
                    <p className="text-[11px] text-gray-400 mt-1.5 font-medium">e.g. State Bank of India</p>
                  </div>
                  <div>
                    <label className="text-xs font-bold text-gray-500 uppercase tracking-wider block mb-1.5">Account Holder</label>
                    <input
                      type="text"
                      value={config.account_holder}
                      onChange={(e) => updateField("account_holder", e.target.value)}
                      placeholder="Enter Account Holder Name"
                      className="w-full border border-gray-200 bg-gray-50/30 focus:bg-white focus:border-orange-500 focus:ring-1 focus:ring-orange-500 rounded-xl p-3 text-sm outline-none transition-all"
                    />
                    <p className="text-[11px] text-gray-400 mt-1.5 font-medium">e.g. URL Shortener Pvt Ltd</p>
                  </div>
                  <div>
                    <label className="text-xs font-bold text-gray-500 uppercase tracking-wider block mb-1.5">Account Number</label>
                    <input
                      type="text"
                      value={config.account_number}
                      onChange={(e) => updateField("account_number", e.target.value)}
                      placeholder="Enter Account Number"
                      className="w-full border border-gray-200 bg-gray-50/30 focus:bg-white focus:border-orange-500 focus:ring-1 focus:ring-orange-500 rounded-xl p-3 text-sm outline-none transition-all font-mono"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-gray-500 uppercase tracking-wider block mb-1.5">IFSC Code</label>
                    <input
                      type="text"
                      value={config.ifsc}
                      onChange={(e) => updateField("ifsc", e.target.value)}
                      placeholder="Enter IFSC Code"
                      className="w-full border border-gray-200 bg-gray-50/30 focus:bg-white focus:border-orange-500 focus:ring-1 focus:ring-orange-500 rounded-xl p-3 text-sm outline-none transition-all font-mono"
                    />
                    <p className="text-[11px] text-gray-400 mt-1.5 font-medium">e.g. SBIN0001234</p>
                  </div>
                </div>
              </div>

              {/* Instructions for Users */}
              <div>
                <h2 className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-4 mt-6">Instructions for Users</h2>
                <textarea
                  value={config.manual_instructions}
                  onChange={(e) => updateField("manual_instructions", e.target.value)}
                  rows={3}
                  placeholder="Enter payment instructions for users"
                  className="w-full border border-gray-200 bg-gray-50/30 focus:bg-white focus:border-orange-500 focus:ring-1 focus:ring-orange-500 rounded-xl p-3 text-sm outline-none transition-all resize-none font-sans"
                />
              </div>
            </div>
          </>
        )}

        {/* Save + Status */}
        {successMsg && (
          <div className="flex items-center gap-2 text-sm font-semibold text-emerald-600 bg-emerald-50 border border-emerald-200 px-4 py-3 rounded-xl">
            <Check className="w-4 h-4 text-emerald-500" />
            {successMsg}
          </div>
        )}

        <div className="flex justify-start pt-4 border-t border-gray-100">
          <button
            onClick={handleSave}
            disabled={saving}
            className="px-6 py-3 rounded-xl bg-orange-500 hover:bg-orange-600 text-white font-bold text-xs transition-colors flex items-center justify-center gap-2 disabled:opacity-75 shadow-lg shadow-orange-500/20"
          >
            {saving ? (
              <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
            ) : (
              "Save Configuration"
            )}
          </button>
        </div>
      </div>
    </div>
  );
}

export default PaymentConfig;
