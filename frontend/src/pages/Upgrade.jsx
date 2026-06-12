import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import UserLayout from "../components/UserLayout";
import {
  Star,
  Check,
  Zap,
  ArrowRight,
  Shield,
  Upload,
  AlertCircle,
  Copy,
  CheckCircle2,
  Lock,
  Smartphone,
  Clock,
  CalendarCheck,
  RefreshCw,
  History,
  AlertTriangle,
} from "lucide-react";

function Upgrade() {
  const navigate = useNavigate();
  const [plans, setPlans] = useState([]);
  const [userPlan, setUserPlan] = useState(null);
  const [loading, setLoading] = useState(true);

  // Payment configuration and status states
  const [paymentConfig, setPaymentConfig] = useState(null);
  const [selectedMethod, setSelectedMethod] = useState("razorpay"); // "razorpay" or "manual"
  const [manualMethod, setManualMethod] = useState("upi"); // "upi" or "bank"
  const [utrNumber, setUtrNumber] = useState("");
  const [proofUrl, setProofUrl] = useState("");
  const [uploading, setUploading] = useState(false);
  const [submittingManual, setSubmittingManual] = useState(false);
  const [copiedField, setCopiedField] = useState("");
  
  // Feedback states
  const [paymentSuccess, setPaymentSuccess] = useState(false);
  const [successMessage, setSuccessMessage] = useState("");
  const [paymentError, setPaymentError] = useState("");
  const [initiatingRazorpay, setInitiatingRazorpay] = useState(false);

  // Renewal states
  const [renewalHistory, setRenewalHistory] = useState([]);
  const [showRenewForm, setShowRenewForm] = useState(false);
  const [historyLoading, setHistoryLoading] = useState(false);

  const loadRazorpayScript = () => {
    return new Promise((resolve) => {
      if (window.Razorpay) {
        resolve(true);
        return;
      }
      const script = document.createElement("script");
      script.src = "https://checkout.razorpay.com/v1/checkout.js";
      script.onload = () => resolve(true);
      script.onerror = () => resolve(false);
      document.body.appendChild(script);
    });
  };

  useEffect(() => {
    // Fetch available plans
    fetch("http://localhost:5000/api/plans")
      .then((res) => res.json())
      .then((data) => {
        setPlans(Array.isArray(data) ? data : []);
      })
      .catch(console.error);

    // Fetch public payment config
    fetch("http://localhost:5000/api/payment-config")
      .then((res) => res.json())
      .then((data) => {
        setPaymentConfig(data);
        if (data.razorpay_enabled) {
          setSelectedMethod("razorpay");
        } else if (data.manual_enabled) {
          setSelectedMethod("manual");
        }
      })
      .catch(console.error);

    // Fetch current user's plan
    const token = localStorage.getItem("token");
    if (token) {
      fetch("http://localhost:5000/api/user/plan", {
        headers: { authorization: token },
      })
        .then((res) => res.json())
        .then((data) => {
          setUserPlan(data);
          setLoading(false);
        })
        .catch(() => setLoading(false));

      // Fetch renewal history
      setHistoryLoading(true);
      fetch("http://localhost:5000/api/user/renewal-history", {
        headers: { authorization: token },
      })
        .then((res) => res.json())
        .then((data) => {
          setRenewalHistory(Array.isArray(data) ? data : []);
          setHistoryLoading(false);
        })
        .catch(() => setHistoryLoading(false));
    } else {
      setLoading(false);
    }
  }, []);

  const freePlan = plans.find(
    (p) => p.plan_code === "FREE" || p.plan_code === "free"
  );
  const premiumPlan = plans.find(
    (p) => p.plan_code === "PREMIUM" || p.plan_code === "premium"
  );

  const isCurrentPremium = userPlan?.plan === "premium";
  const hasPreviousSub = userPlan?.has_previous_subscription || false;
  const lastExpiryDate = userPlan?.last_expiry_date || null;
  const premiumExpiry = isCurrentPremium ? userPlan?.plan_expires_at : lastExpiryDate;

  const getDaysRemaining = (expiryDate) => {
    if (!expiryDate) return null;
    const now = new Date();
    const expiry = new Date(expiryDate);
    return Math.max(
      0,
      Math.ceil((expiry - now) / (1000 * 60 * 60 * 24))
    );
  };

  const daysLeft = getDaysRemaining(premiumExpiry);

  const handleCopy = (text, fieldName) => {
    navigator.clipboard.writeText(text);
    setCopiedField(fieldName);
    setTimeout(() => setCopiedField(""), 2000);
  };

  const handleFileChange = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    setUploading(true);
    setPaymentError("");

    const formData = new FormData();
    formData.append("file", file);

    const token = localStorage.getItem("token");
    try {
      const res = await fetch("http://localhost:5000/api/upload", {
        method: "POST",
        headers: {
          authorization: token,
        },
        body: formData,
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "File upload failed");
      }
      setProofUrl(data.url);
    } catch (err) {
      setPaymentError(err.message);
    } finally {
      setUploading(false);
    }
  };

  const handleManualSubmit = async (e) => {
    e.preventDefault();
    if (!utrNumber.trim()) {
      setPaymentError("Transaction reference / UTR is required.");
      return;
    }
    if (!proofUrl) {
      setPaymentError("Please upload payment receipt screenshot.");
      return;
    }

    setSubmittingManual(true);
    setPaymentError("");

    const token = localStorage.getItem("token");
    try {
      const res = await fetch("http://localhost:5000/api/payments/manual", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          authorization: token,
        },
        body: JSON.stringify({
          planId: premiumPlan.id,
          paymentMethod: manualMethod === "upi" ? "upi" : "bank_transfer",
          paymentReference: utrNumber,
          proofUrl: proofUrl,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to submit verification request");
      }

      setPaymentSuccess(true);
      setSuccessMessage(data.message || "Manual payment proof submitted successfully!");
    } catch (err) {
      setPaymentError(err.message);
    } finally {
      setSubmittingManual(false);
    }
  };

  const handleRazorpayPayment = async () => {
    setInitiatingRazorpay(true);
    setPaymentError("");

    try {
      const scriptLoaded = await loadRazorpayScript();
      if (!scriptLoaded) {
        throw new Error("Razorpay SDK failed to load. Please check your connection.");
      }

      const token = localStorage.getItem("token");
      if (!token) {
        throw new Error("You must be logged in to upgrade.");
      }

      // 1. Create order
      const res = await fetch("http://localhost:5000/api/payments/razorpay/order", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          authorization: token,
        },
        body: JSON.stringify({
          planId: premiumPlan.id,
        }),
      });

      const orderData = await res.json();
      if (!res.ok) {
        throw new Error(orderData.error || "Failed to create payment order");
      }

      let userEmail = "";
      let userName = "";
      try {
        const storedUser = localStorage.getItem("user");
        if (storedUser) {
          const u = JSON.parse(storedUser);
          userEmail = u.email || "";
          userName = u.fullName || u.full_name || "";
        }
      } catch (e) {
        console.error("Error reading user info", e);
      }

      // 2. Open Razorpay Checkout
      const options = {
        key: orderData.keyId,
        amount: orderData.amount,
        currency: orderData.currency,
        name: "URL Shortener Premium",
        description: isCurrentPremium ? `Renew ${orderData.planName}` : `Upgrade to ${orderData.planName}`,
        order_id: orderData.orderId,
        handler: async (response) => {
          // 3. Verify on backend
          setLoading(true);
          try {
            const verifyRes = await fetch("http://localhost:5000/api/payments/razorpay/verify", {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                authorization: token,
              },
              body: JSON.stringify({
                razorpay_order_id: response.razorpay_order_id,
                razorpay_payment_id: response.razorpay_payment_id,
                razorpay_signature: response.razorpay_signature,
              }),
            });

            const verifyData = await verifyRes.json();
            if (!verifyRes.ok) {
              throw new Error(verifyData.error || "Verification failed");
            }

            setPaymentSuccess(true);
            setSuccessMessage(isCurrentPremium ? "Premium plan renewed successfully!" : "Account upgraded to Premium successfully!");
            
            // Refresh userPlan and renewal history
            fetch("http://localhost:5000/api/user/plan", {
              headers: { authorization: token },
            })
              .then((res) => res.json())
              .then((data) => {
                setUserPlan(data);
                setLoading(false);
                setShowRenewForm(false);
              })
              .catch(() => setLoading(false));

            fetch("http://localhost:5000/api/user/renewal-history", {
              headers: { authorization: token },
            })
              .then((res) => res.json())
              .then((data) => setRenewalHistory(Array.isArray(data) ? data : []))
              .catch(console.error);
          } catch (err) {
            setPaymentError(err.message);
            setLoading(false);
          }
        },
        prefill: {
          name: userName,
          email: userEmail,
        },
        theme: {
          color: "#f97316",
        },
      };

      const rzp = new window.Razorpay(options);
      rzp.on("payment.failed", function (response) {
        setPaymentError(response.error.description || "Payment failed");
      });
      rzp.open();
    } catch (err) {
      setPaymentError(err.message);
    } finally {
      setInitiatingRazorpay(false);
    }
  };

  const formatDate = (dateStr) => {
    if (!dateStr) return "—";
    return new Date(dateStr).toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  };

  const getMethodLabel = (method) => {
    if (!method) return "—";
    const map = {
      razorpay: "Razorpay",
      upi: "UPI",
      bank_transfer: "Bank Transfer",
      admin_grant: "Admin Grant",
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

  if (loading) {
    return (
      <UserLayout>
        <div className="flex-grow flex items-center justify-center py-24">
          <div className="w-6 h-6 border-2 border-orange-500 border-t-transparent rounded-full animate-spin" />
        </div>
      </UserLayout>
    );
  }

  const activePlanObj = (isCurrentPremium || hasPreviousSub) ? premiumPlan : freePlan;

  // Payment form component (shared between upgrade and renewal)
  const PaymentForm = ({ isRenewal }) => (
    <>
      {paymentSuccess ? (
        <div className="bg-white border border-emerald-200 rounded-2xl p-8 text-center flex flex-col items-center justify-center shadow-sm">
          <div className="p-4 bg-emerald-50 rounded-full text-emerald-500 mb-4 animate-bounce">
            <CheckCircle2 className="w-12 h-12" />
          </div>
          <h4 className="text-2xl font-extrabold text-blue-900">
            {isRenewal ? "Renewal Submitted!" : "Payment Submitted!"}
          </h4>
          <p className="text-sm text-gray-600 mt-2 max-w-md mx-auto">
            {successMessage || "Your payment has been processed successfully."}
          </p>
          <button
            onClick={() => {
              setPaymentSuccess(false);
              setUtrNumber("");
              setProofUrl("");
              setPaymentError("");
              setShowRenewForm(false);
            }}
            className="mt-6 px-8 py-2.5 rounded-xl bg-blue-900 text-white font-bold text-sm hover:bg-blue-800 transition-all shadow-sm"
          >
            Done
          </button>
        </div>
      ) : (
        <div className="bg-white border border-gray-200 rounded-2xl p-6 shadow-sm text-left">
          <div className="border-b border-gray-100 pb-4 mb-6">
            <h2 className="text-xl font-bold text-blue-900">
              {isRenewal ? "Renew Premium Plan" : "Upgrade to Premium"}
            </h2>
            <p className="text-slate-700 text-sm mt-1">
              Amount: <span className="font-bold text-orange-500">₹{parseFloat(premiumPlan.price).toFixed(0)}</span>
              {isRenewal && daysLeft !== null && (
                <span className="text-xs text-gray-400 ml-2">
                   Extends from current expiry ({formatDate(premiumExpiry)})
                </span>
              )}
            </p>
          </div>

          {paymentError && (
            <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-xl flex items-start gap-3 text-red-600 text-sm font-semibold">
              <AlertCircle className="w-5 h-5 shrink-0 text-red-500" />
              <div>{paymentError}</div>
            </div>
          )}

          {/* Tabs Selector */}
          <div className="bg-slate-100 p-1 rounded-xl flex gap-1 w-fit max-w-full mb-6">
            {paymentConfig?.razorpay_enabled && (
              <button
                type="button"
                onClick={() => setSelectedMethod("razorpay")}
                className={`px-5 py-2.5 rounded-lg text-sm font-bold transition-all ${
                  selectedMethod === "razorpay"
                    ? "bg-white shadow-sm text-slate-800"
                    : "text-slate-500 hover:text-slate-700"
                }`}
              >
                Pay Online (Razorpay)
              </button>
            )}
            {paymentConfig?.manual_enabled && (
              <button
                type="button"
                onClick={() => setSelectedMethod("manual")}
                className={`px-5 py-2.5 rounded-lg text-sm font-bold transition-all ${
                  selectedMethod === "manual"
                    ? "bg-white shadow-sm text-slate-800"
                    : "text-slate-500 hover:text-slate-700"
                }`}
              >
                Manual Payment
              </button>
            )}
          </div>

          {/* Razorpay View */}
          {selectedMethod === "razorpay" && (
            <div className="border border-slate-100 rounded-xl p-6 bg-slate-50/50 text-center space-y-4">
              <p className="text-slate-600 text-sm max-w-md mx-auto">
                Pay securely using UPI, Credit/Debit Card, or Net Banking via Razorpay.
              </p>
              
              <button
                onClick={handleRazorpayPayment}
                disabled={initiatingRazorpay}
                className="w-full max-w-xs mx-auto py-3.5 rounded-xl bg-orange-500 hover:bg-orange-600 text-white font-bold text-sm transition-colors flex items-center justify-center gap-2 shadow-lg shadow-orange-500/20 disabled:opacity-70 cursor-pointer"
              >
                {initiatingRazorpay ? (
                  <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                ) : (
                  <Shield className="w-4 h-4" />
                )}
                {initiatingRazorpay ? "Initiating..." : `${isRenewal ? "Renew" : "Pay"} ₹${parseFloat(premiumPlan.price).toFixed(0)} Now`}
              </button>
              
              <p className="text-slate-400 text-xs">
                Powered by Razorpay • 100% Secure
              </p>
            </div>
          )}

          {/* Manual View */}
          {selectedMethod === "manual" && (
            <div className="space-y-6">
              {/* Sub-tabs */}
              <div className="flex border-b border-gray-100 pb-px">
                <button
                  type="button"
                  onClick={() => setManualMethod("upi")}
                  className={`pb-3 px-4 text-xs font-bold uppercase tracking-wider transition-all border-b-2 ${
                    manualMethod === "upi"
                      ? "border-orange-500 text-orange-500"
                      : "border-transparent text-slate-400 hover:text-slate-600"
                  }`}
                >
                  UPI
                </button>
                <button
                  type="button"
                  onClick={() => setManualMethod("bank")}
                  className={`pb-3 px-4 text-xs font-bold uppercase tracking-wider transition-all border-b-2 ${
                    manualMethod === "bank"
                      ? "border-orange-500 text-orange-500"
                      : "border-transparent text-slate-400 hover:text-slate-600"
                  }`}
                >
                  Bank Transfer
                </button>
              </div>

              {/* Manual payment main section */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
                
                {/* Details column */}
                <div className="space-y-4">
                  {manualMethod === "upi" ? (
                    <div className="bg-slate-50/50 border border-slate-100 rounded-xl p-4 flex flex-col items-center justify-center text-center space-y-3">
                      <span className="text-slate-700 font-bold text-sm">
                        UPI Payment Details
                      </span>
                      {paymentConfig?.upi_qr_url && (
                        <img
                          src={paymentConfig.upi_qr_url}
                          alt="UPI QR Code"
                          className="w-36 h-36 object-contain rounded-lg border border-slate-100 bg-white p-2 shadow-sm"
                        />
                      )}
                      <div className="w-full pt-1">
                        <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block">
                          UPI ID / VPA
                        </span>
                        <div className="flex items-center justify-center gap-1.5 mt-1 bg-white border border-slate-200 px-3 py-2 rounded-lg font-mono text-sm text-slate-800 shadow-sm w-fit mx-auto">
                          <span>{paymentConfig?.upi_id || "payments@upi"}</span>
                          <button
                            type="button"
                            onClick={() => handleCopy(paymentConfig?.upi_id, "upi")}
                            className="p-1 hover:bg-slate-100 rounded text-slate-500 transition-colors"
                          >
                            {copiedField === "upi" ? (
                              <span className="text-[10px] text-emerald-600 font-bold">Copied!</span>
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                          </button>
                        </div>
                      </div>
                      <span className="inline-block bg-orange-50 border border-orange-100 text-orange-600 text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full">
                        upload receipt
                      </span>
                    </div>
                  ) : (
                    <div className="bg-slate-50/50 border border-slate-100 rounded-xl p-5 space-y-4">
                      <span className="text-slate-700 font-bold text-sm block">
                        Bank Account Details
                      </span>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Bank Name</span>
                          <p className="font-bold text-slate-800 text-sm mt-0.5">{paymentConfig?.bank_name || "—"}</p>
                        </div>
                        <div>
                          <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Account Holder</span>
                          <p className="font-bold text-slate-800 text-sm mt-0.5">{paymentConfig?.account_holder || "—"}</p>
                        </div>
                        <div>
                          <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Account Number</span>
                          <div className="flex items-center gap-1.5 mt-0.5">
                            <span className="font-mono text-sm font-bold text-slate-800">{paymentConfig?.account_number || "—"}</span>
                            {paymentConfig?.account_number && (
                              <button
                                type="button"
                                onClick={() => handleCopy(paymentConfig.account_number, "acc")}
                                className="p-1 hover:bg-slate-100 rounded text-slate-500 transition-colors"
                              >
                                {copiedField === "acc" ? (
                                  <span className="text-[10px] text-emerald-600 font-bold">Copied!</span>
                                ) : (
                                  <Copy className="w-3.5 h-3.5" />
                                )}
                              </button>
                            )}
                          </div>
                        </div>
                        <div>
                          <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">IFSC Code</span>
                          <div className="flex items-center gap-1.5 mt-0.5">
                            <span className="font-mono text-sm font-bold text-slate-800">{paymentConfig?.ifsc || "—"}</span>
                            {paymentConfig?.ifsc && (
                              <button
                                type="button"
                                onClick={() => handleCopy(paymentConfig.ifsc, "ifsc")}
                                className="p-1 hover:bg-slate-100 rounded text-slate-500 transition-colors"
                              >
                                {copiedField === "ifsc" ? (
                                  <span className="text-[10px] text-emerald-600 font-bold">Copied!</span>
                                ) : (
                                  <Copy className="w-3.5 h-3.5" />
                                )}
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Instructions */}
                  {paymentConfig?.manual_instructions && (
                    <div className="p-4 bg-orange-50/50 border border-orange-100 rounded-xl flex gap-3 text-orange-800 text-xs">
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-orange-600" />
                      <div>
                        <span className="font-bold block mb-0.5">Instructions:</span>
                        {paymentConfig.manual_instructions}
                      </div>
                    </div>
                  )}
                </div>

                {/* Submission Form column */}
                <form onSubmit={handleManualSubmit} className="space-y-4">
                  <span className="text-slate-700 font-bold text-sm block">
                    Submit Payment Proof
                  </span>

                  <div className="space-y-1">
                    <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                      Transaction Reference / UTR *
                    </label>
                    <input
                      type="text"
                      value={utrNumber}
                      onChange={(e) => setUtrNumber(e.target.value)}
                      required
                      placeholder="Enter UTR or reference number"
                      className="w-full border border-slate-200 focus:border-orange-500 focus:ring-1 focus:ring-orange-500 rounded-lg p-3 text-sm outline-none transition-all font-mono bg-slate-50/50"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider">
                      Payment Screenshot (optional)
                    </label>
                    
                    <div className="relative border-2 border-dashed border-slate-200 hover:border-orange-400 rounded-xl p-6 transition-all flex flex-col items-center justify-center gap-2 bg-slate-50/50 cursor-pointer text-center min-h-[120px]">
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleFileChange}
                        className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                      />
                      {uploading ? (
                        <div className="flex flex-col items-center gap-2">
                          <div className="w-5 h-5 border-2 border-orange-500 border-t-transparent rounded-full animate-spin" />
                          <span className="text-[11px] text-slate-500 font-semibold">Uploading screenshot...</span>
                        </div>
                      ) : proofUrl ? (
                        <div className="flex flex-col items-center gap-1">
                          <CheckCircle2 className="w-6 h-6 text-emerald-500" />
                          <span className="text-xs font-bold text-emerald-700">File Uploaded</span>
                          <a
                            href={proofUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="text-[10px] text-orange-500 hover:underline mt-1 font-semibold block"
                            onClick={(e) => e.stopPropagation()}
                          >
                            View Screenshot
                          </a>
                        </div>
                      ) : (
                        <>
                          <Upload className="w-5 h-5 text-slate-400" />
                          <div className="text-xs font-bold text-slate-700">Click to upload screenshot</div>
                          <div className="text-[10px] text-slate-400">JPG, PNG, or PDF up to 10MB</div>
                        </>
                      )}
                    </div>
                  </div>

                  {proofUrl && (
                    <div className="border border-slate-100 rounded-xl p-2 bg-white flex items-center justify-center max-h-[100px] overflow-hidden">
                      <img
                        src={proofUrl}
                        alt="Payment Proof"
                        className="max-h-[85px] rounded object-contain border border-slate-200 shadow-sm"
                      />
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={submittingManual || uploading || !utrNumber.trim() || !proofUrl}
                    className="w-full py-3.5 rounded-xl bg-orange-500 hover:bg-orange-600 text-white font-bold text-sm transition-colors flex items-center justify-center gap-2 shadow-lg shadow-orange-500/20 disabled:opacity-50 cursor-pointer"
                  >
                    {submittingManual ? (
                      <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    ) : (
                      <ArrowRight className="w-4 h-4" />
                    )}
                    {submittingManual ? "Submitting Proof..." : "Submit for Review"}
                  </button>
                </form>

              </div>
            </div>
          )}

        </div>
      )}
    </>
  );

  return (
    <UserLayout>
      <div className="px-4 sm:px-6 lg:px-8 py-8">

      <div className="max-w-4xl mx-auto">
        
        {/* Title Section */}
        <div className="border-b border-gray-200 pb-6 mb-8 text-left">
          <span className="text-orange-500 font-bold uppercase tracking-wider text-xs block">
            MY PLAN
          </span>
          <h1 className="text-3xl font-extrabold text-blue-900 mt-1">
            Plan & Billing
          </h1>
          <p className="text-gray-500 text-sm mt-1">
            View your current plan, features, and {isCurrentPremium ? "renewal" : "upgrade"} options.
          </p>
        </div>

        <div className="space-y-6">
          
          {/* Card 1: Current Plan details */}
          {activePlanObj && (
            <div className="bg-white border border-gray-200 rounded-2xl p-6 shadow-sm text-left">
              <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                <div>
                  <div className="flex items-center gap-3">
                    <h2 className="text-xl font-bold text-blue-900">
                      {activePlanObj.plan_name} Plan
                    </h2>
                    <span className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full ${
                      isCurrentPremium 
                        ? "bg-slate-100 text-slate-500" 
                        : hasPreviousSub 
                          ? "bg-red-50 text-red-600 border border-red-100" 
                          : "bg-slate-100 text-slate-500"
                    }`}>
                      {isCurrentPremium ? "Current" : hasPreviousSub ? "Expired" : "Current"}
                    </span>
                  </div>
                  <p className="text-gray-500 text-sm mt-1">
                    {isCurrentPremium
                      ? "You're on the premium plan. Thank you for your support!"
                      : hasPreviousSub
                        ? "Your Premium subscription has expired. Renew to reactivate premium features."
                        : "You're on the free plan. Upgrade to unlock more features."}
                  </p>
                </div>
                <div className="text-right sm:text-right shrink-0">
                  <div className="text-3xl font-black text-blue-900 leading-none">
                    ₹{parseFloat(activePlanObj.price).toFixed(0)}
                  </div>
                  <span className="text-xs text-gray-400 mt-1 block">
                    {activePlanObj.price_label || "forever"}
                  </span>
                </div>
              </div>

              <hr className="border-gray-100 my-6" />

              {/* Expiry Info for Premium Users */}
              {(isCurrentPremium || hasPreviousSub) && premiumExpiry && (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
                    <div className="bg-slate-50 border border-slate-100 rounded-xl p-4">
                      <div className="flex items-center gap-2 mb-1">
                        <CalendarCheck className="w-4 h-4 text-slate-400" />
                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                          {isCurrentPremium ? "Expires" : "Expired On"}
                        </span>
                      </div>
                      <p className="text-sm font-bold text-blue-900">{formatDate(premiumExpiry)}</p>
                    </div>
                    <div className="bg-slate-50 border border-slate-100 rounded-xl p-4">
                      <div className="flex items-center gap-2 mb-1">
                        <Clock className="w-4 h-4 text-slate-400" />
                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Days Remaining</span>
                      </div>
                      <p className={`text-sm font-bold ${
                        isCurrentPremium && daysLeft !== null && daysLeft <= 3 ? "text-red-600" : 
                        isCurrentPremium && daysLeft !== null && daysLeft <= 7 ? "text-amber-600" : 
                        !isCurrentPremium ? "text-red-600" : "text-blue-900"
                      }`}>
                        {isCurrentPremium ? (daysLeft !== null ? (daysLeft > 0 ? `${daysLeft} Days Remaining` : "0 Days Remaining") : "∞") : "0 Days Remaining"}
                      </p>
                    </div>
                    <div className="bg-slate-50 border border-slate-100 rounded-xl p-4">
                      <div className="flex items-center gap-2 mb-1">
                        <RefreshCw className="w-4 h-4 text-slate-400" />
                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Status</span>
                      </div>
                      <p className={`text-sm font-bold ${
                        isCurrentPremium ? "text-emerald-600" : "text-red-600"
                      }`}>
                        {isCurrentPremium ? "Active" : "Expired"}
                      </p>
                    </div>
                  </div>

                  {/* Expiry Warning */}
                  {isCurrentPremium && daysLeft !== null && daysLeft <= 7 && (
                    <div className={`mb-6 p-4 rounded-xl flex items-start gap-3 text-sm font-semibold ${
                      daysLeft <= 3 
                        ? "bg-red-50 border border-red-200 text-red-700" 
                        : "bg-amber-50 border border-amber-200 text-amber-700"
                    }`}>
                      <AlertTriangle className={`w-5 h-5 shrink-0 ${daysLeft <= 3 ? "text-red-500" : "text-amber-500"}`} />
                      <div>
                        <span className="font-bold block flex items-center gap-1.5">
                          <span>Premium expires in {daysLeft} {daysLeft === 1 ? "day" : "days"}</span>
                        </span>
                        <span className="text-xs font-normal opacity-80">
                          Renew now to continue enjoying Premium benefits without interruption.
                        </span>
                      </div>
                    </div>
                  )}
                  {!isCurrentPremium && hasPreviousSub && (
                    <div className="mb-6 p-4 rounded-xl flex items-start gap-3 text-sm font-semibold bg-red-50 border border-red-200 text-red-700">
                      <AlertTriangle className="w-5 h-5 shrink-0 text-red-500" />
                      <div>
                        <span className="font-bold block flex items-center gap-1.5">
                          
                          <span>Premium Plan Expired</span>
                        </span>
                        <span className="text-xs font-normal opacity-80">
                          Your Premium subscription has expired. Renew your plan to reactivate premium features.
                        </span>
                      </div>
                    </div>
                  )}
                </>
              )}

              {/* Features List */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {(activePlanObj.features || []).map((f, i) => (
                  <div key={i} className="flex items-center gap-2.5 text-gray-700 text-sm">
                    <CheckCircle2 className="w-5 h-5 text-slate-300 shrink-0" />
                    <span>{f}</span>
                  </div>
                ))}
              </div>

              {/* Renew Button for Premium Users */}
              {(isCurrentPremium || hasPreviousSub) && premiumPlan && !showRenewForm && (
                <div className="mt-6 pt-6 border-t border-gray-100">
                  <button
                    onClick={() => {
                      setShowRenewForm(true);
                      setPaymentSuccess(false);
                      setPaymentError("");
                      setUtrNumber("");
                      setProofUrl("");
                    }}
                    className="px-6 py-3 rounded-xl bg-orange-500 hover:bg-orange-600 text-white font-bold text-sm transition-all flex items-center gap-2 shadow-lg shadow-orange-500/20"
                  >
                    <RefreshCw className="w-4 h-4" />
                    Renew Plan
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Renewal Payment Form (shown when Renew Plan is clicked) */}
          {(isCurrentPremium || hasPreviousSub) && showRenewForm && premiumPlan && (
            <PaymentForm isRenewal={true} />
          )}

          {/* Card 2: Premium Features Missing (Free users only) */}
          {!isCurrentPremium && premiumPlan && (
            <div className="bg-white border border-gray-200 rounded-2xl p-6 shadow-sm text-left">
              <div>
                <h2 className="text-lg font-bold text-blue-900">
                  Premium Features You're Missing
                </h2>
                <p className="text-gray-500 text-xs mt-1">
                  Upgrade to unlock everything below:
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-6">
                {(premiumPlan.features || []).map((f, i) => (
                  <div key={i} className="flex items-center gap-2.5 text-gray-700 text-sm">
                    <div className="w-5 h-5 rounded-full bg-orange-500 flex items-center justify-center text-white shrink-0">
                      <Check className="w-3.5 h-3.5 stroke-[3]" />
                    </div>
                    <span className="font-semibold text-slate-800">{f}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Card 3: Payment Selection & Forms (Free users - upgrade) */}
          {!isCurrentPremium && !hasPreviousSub && premiumPlan && (
            <PaymentForm isRenewal={false} />
          )}

          {/* Subscription History */}
          {renewalHistory.length > 0 && (
            <div className="bg-white border border-gray-200 rounded-2xl p-6 shadow-sm text-left">
              <div className="flex items-center gap-2 mb-4">
                <History className="w-5 h-5 text-orange-500" />
                <h2 className="text-lg font-bold text-blue-900">Subscription History</h2>
              </div>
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
            </div>
          )}

        </div>

      </div>
      </div>

    </UserLayout>
  );
}

export default Upgrade;
