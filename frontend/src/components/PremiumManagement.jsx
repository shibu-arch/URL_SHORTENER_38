import { useState, useEffect } from "react";

function PremiumManagement() {
  // Plans section states
  const [plans, setPlans] = useState([]);
  const [loadingPlans, setLoadingPlans] = useState(true);
  const [savingPlans, setSavingPlans] = useState(false);
  const [successMsg, setSuccessMsg] = useState("");

  const fetchPlans = () => {
    const adminToken = localStorage.getItem("adminToken");
    fetch("http://localhost:5000/api/admin/plans", {
      headers: { authorization: adminToken },
    })
      .then((res) => res.json())
      .then((data) => {
        if (Array.isArray(data)) {
          const populated = data.map((plan) => ({
            ...plan,
            features: Array.isArray(plan.features) ? plan.features : [],
            price_label: plan.price_label || "",
          }));
          setPlans(populated);
        }
        setLoadingPlans(false);
      })
      .catch((err) => {
        console.error("Error fetching plans:", err);
        setLoadingPlans(false);
      });
  };

  useEffect(() => {
    fetchPlans();
  }, []);

  // Plan editing handlers
  const handlePlanFieldChange = (planId, field, value) => {
    setPlans((prev) =>
      prev.map((p) => (p.id === planId ? { ...p, [field]: value } : p))
    );
  };

  const handleFeatureChange = (planId, index, value) => {
    setPlans((prev) =>
      prev.map((p) => {
        if (p.id === planId) {
          const newFeatures = [...p.features];
          newFeatures[index] = value;
          return { ...p, features: newFeatures };
        }
        return p;
      })
    );
  };

  const handleAddFeature = (planId) => {
    setPlans((prev) =>
      prev.map((p) => {
        if (p.id === planId) {
          return { ...p, features: [...p.features, ""] };
        }
        return p;
      })
    );
  };

  const handleRemoveFeature = (planId, index) => {
    setPlans((prev) =>
      prev.map((p) => {
        if (p.id === planId) {
          const newFeatures = p.features.filter((_, i) => i !== index);
          return { ...p, features: newFeatures };
        }
        return p;
      })
    );
  };

  const handleSavePlans = () => {
    setSavingPlans(true);
    setSuccessMsg("");
    const adminToken = localStorage.getItem("adminToken");

    const promises = plans.map((plan) => {
      const filteredFeatures = plan.features.map((f) => f.trim()).filter(Boolean);
      return fetch(`http://localhost:5000/api/admin/plans/${plan.id}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          authorization: adminToken,
        },
        body: JSON.stringify({
          plan_name: plan.plan_name,
          price: parseFloat(plan.price) || 0,
          duration_days: parseInt(plan.duration_days) || 0,
          url_limit: parseInt(plan.url_limit) || 10,
          features: filteredFeatures,
          status: plan.status,
          price_label: plan.price_label,
        }),
      });
    });

    Promise.all(promises)
      .then(() => {
        setSavingPlans(false);
        setSuccessMsg("Plans saved successfully!");
        setTimeout(() => setSuccessMsg(""), 3000);
        fetchPlans();
      })
      .catch((err) => {
        console.error("Error saving plans:", err);
        setSavingPlans(false);
      });
  };

  if (loadingPlans) {
    return (
      <div className="flex items-center justify-center py-24">
        <div className="w-6 h-6 border-2 border-orange-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  // Find Free and Premium plans
  const freePlan = plans.find((p) => p.plan_code === "FREE" || p.plan_code === "free");
  const premiumPlan = plans.find((p) => p.plan_code === "PREMIUM" || p.plan_code === "premium");

  const renderPlanCard = (plan) => {
    if (!plan) return null;
    const isPremium = plan.plan_code === "PREMIUM" || plan.plan_code === "premium";
    return (
      <div
        key={plan.id}
        className={`bg-white border rounded-2xl p-6 shadow-sm flex flex-col space-y-4 text-left ${
          isPremium ? "border-amber-200" : "border-gray-150"
        }`}
      >
        {/* Plan badge */}
        <div className="flex items-center gap-2 mb-1">
          <span className={`text-[10px] font-extrabold uppercase tracking-widest px-2 py-0.5 rounded ${
            isPremium ? "bg-amber-50 text-amber-600" : "bg-slate-50 text-slate-500"
          }`}>
            {isPremium ? "Premium Plan" : "Free Plan"}
          </span>
        </div>

        <div>
          <label className="text-xs font-bold text-gray-400 uppercase tracking-wider block mb-1.5">
            Plan Name
          </label>
          <input
            type="text"
            value={plan.plan_name}
            onChange={(e) => handlePlanFieldChange(plan.id, "plan_name", e.target.value)}
            placeholder="Enter Plan Name"
            className="w-full border border-gray-200 bg-gray-50/30 focus:bg-white focus:border-orange-500 rounded-xl p-3 text-sm outline-none transition-all"
          />
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="text-xs font-bold text-gray-400 uppercase tracking-wider block mb-1.5">
              Price (₹)
            </label>
            <input
              type="text"
              value={plan.price}
              onChange={(e) => handlePlanFieldChange(plan.id, "price", e.target.value)}
              placeholder={isPremium ? "99" : "0"}
              className="w-full border border-gray-200 bg-gray-50/30 focus:bg-white focus:border-orange-500 rounded-xl p-3 text-sm outline-none transition-all font-mono"
            />
          </div>
          <div>
            <label className="text-xs font-bold text-gray-400 uppercase tracking-wider block mb-1.5">
              Price Label
            </label>
            <input
              type="text"
              value={plan.price_label}
              onChange={(e) => handlePlanFieldChange(plan.id, "price_label", e.target.value)}
              placeholder="e.g. forever / month"
              className="w-full border border-gray-200 bg-gray-50/30 focus:bg-white focus:border-orange-500 rounded-xl p-3 text-sm outline-none transition-all"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="text-xs font-bold text-gray-400 uppercase tracking-wider block mb-1.5">
              Duration (Days)
            </label>
            <input
              type="number"
              value={plan.duration_days}
              onChange={(e) => handlePlanFieldChange(plan.id, "duration_days", e.target.value)}
              placeholder={isPremium ? "30" : "0"}
              min="0"
              className="w-full border border-gray-200 bg-gray-50/30 focus:bg-white focus:border-orange-500 rounded-xl p-3 text-sm outline-none transition-all font-mono"
            />
            <p className="text-[10px] text-gray-400 mt-1 font-medium">
              {isPremium ? "0 = unlimited" : "0 = forever (free)"}
            </p>
          </div>
          <div>
            <label className="text-xs font-bold text-gray-400 uppercase tracking-wider block mb-1.5">
              URL Limit
            </label>
            <input
              type="number"
              value={plan.url_limit}
              onChange={(e) => handlePlanFieldChange(plan.id, "url_limit", e.target.value)}
              placeholder={isPremium ? "100" : "10"}
              min="1"
              className="w-full border border-gray-200 bg-gray-50/30 focus:bg-white focus:border-orange-500 rounded-xl p-3 text-sm outline-none transition-all font-mono"
            />
            <p className="text-[10px] text-gray-400 mt-1 font-medium">
              Max URLs a user can create
            </p>
          </div>
        </div>

        <div>
          <label className="text-xs font-bold text-gray-400 uppercase tracking-wider block mb-3">
            Features
          </label>
          <div className="space-y-2.5">
            {plan.features.map((feature, idx) => (
              <div key={idx} className="flex items-center gap-3">
                <input
                  type="text"
                  value={feature}
                  onChange={(e) => handleFeatureChange(plan.id, idx, e.target.value)}
                  placeholder="Enter feature name (e.g. Advanced Analytics)"
                  className="flex-grow border border-gray-200 bg-gray-50/30 focus:bg-white focus:border-orange-500 rounded-xl p-3 text-sm outline-none transition-all"
                />
                <button
                  type="button"
                  onClick={() => handleRemoveFeature(plan.id, idx)}
                  className="text-red-400 hover:text-red-600 text-lg font-bold shrink-0 px-2"
                  title="Remove feature"
                >
                  ×
                </button>
              </div>
            ))}
          </div>
          <button
            type="button"
            onClick={() => handleAddFeature(plan.id)}
            className="text-orange-500 hover:text-orange-600 text-xs font-bold mt-4 flex items-center gap-1"
          >
            + Add feature
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="max-w-5xl mx-auto text-left">
      {/* Header */}
      <div className="border-b border-gray-200 pb-6 mb-8">
        <h1 className="text-3xl font-extrabold text-blue-900">
          Premium Management
        </h1>
        <p className="text-sm text-gray-500 mt-1">
          Configure plan names, pricing, limits, and features. Changes are reflected on the landing page and upgrade page.
        </p>
      </div>

      {/* Grid Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-6">
        {renderPlanCard(freePlan)}
        {renderPlanCard(premiumPlan)}
      </div>

      {/* Save Button & Success Message */}
      <div className="space-y-4">
        {successMsg && (
          <div className="flex items-center gap-2 text-sm font-semibold text-emerald-600 bg-emerald-50 border border-emerald-200 px-4 py-3 rounded-xl max-w-xs">
            <span className="font-bold">✓</span> {successMsg}
          </div>
        )}

        <div className="flex justify-start">
          <button
            onClick={handleSavePlans}
            disabled={savingPlans}
            className="px-6 py-3 rounded-xl bg-orange-500 hover:bg-orange-600 text-white font-bold text-xs transition-colors shadow-lg shadow-orange-500/20 disabled:opacity-75"
          >
            {savingPlans ? (
              <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
            ) : (
              "Save Plan Features"
            )}
          </button>
        </div>
      </div>
    </div>
  );
}

export default PremiumManagement;
