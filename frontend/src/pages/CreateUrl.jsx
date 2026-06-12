import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import UserLayout from "../components/UserLayout";
import { Link2, Sparkles, Calendar, PlusCircle, Lock } from "lucide-react";

import { useAuth } from "../context/AuthContext";

function CreateUrl({ onShorten }) {
  const navigate = useNavigate();
  const [originalUrl, setOriginalUrl] = useState("");
  const [customSlug, setCustomSlug] = useState("");
  const [expiryDate, setExpiryDate] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [urlLimitUsed, setUrlLimitUsed] = useState(0);
  const [urlLimit, setUrlLimit] = useState(10);
  const [userPlan, setUserPlan] = useState("free");
  const [planExpiresAt, setPlanExpiresAt] = useState(null);
  const [loadingUsage, setLoadingUsage] = useState(true);

  const { refreshUser } = useAuth();

  useEffect(() => {
    fetch("http://localhost:5000/api/user/usage", {
      headers: {
        authorization: localStorage.getItem("token")
      }
    })
      .then((res) => {
        if (!res.ok) throw new Error("Failed to fetch usage");
        return res.json();
      })
      .then((data) => {
        setUrlLimitUsed(data.url_limit_used || 0);
        setUrlLimit(data.url_limit || 10);
        setUserPlan(data.plan || "free");
        setPlanExpiresAt(data.plan_expires_at || null);
        setLoadingUsage(false);
      })
      .catch((err) => {
        console.error("Error fetching usage:", err);
        setLoadingUsage(false);
      });
  }, []);

  const handleSubmit = (e) => {
    e.preventDefault();
    setError("");

    if (!originalUrl) {
      setError("Original URL is required.");
      return;
    }

    try {
      new URL(originalUrl.startsWith("http") ? originalUrl : `https://${originalUrl}`);
    } catch (_) {
      setError("Please enter a valid destination URL (e.g. https://example.com).");
      return;
    }

    const isPremium = userPlan === "premium";
    if (!isPremium && expiryDate) {
      const chosenDate = new Date(expiryDate);
      const maxExpiry = new Date();
      maxExpiry.setDate(maxExpiry.getDate() + 30);
      
      // Clear time components for fair date comparison
      chosenDate.setHours(0,0,0,0);
      maxExpiry.setHours(23,59,59,999);
      
      if (chosenDate > maxExpiry) {
        setError("Free plan allows a maximum of 30 days URL expiry. Please upgrade to Premium for unlimited expiry.");
        return;
      }
    }

    if (urlLimitUsed >= urlLimit) {
      setError(urlLimit <= 10 ? "Free plan limit reached. Upgrade to Premium to create more URLs." : "URL limit reached for your plan.");
      return;
    }

    setLoading(true);

    // Call the Express API on port 5000 to generate the short link
    fetch("http://localhost:5000/api/shorten", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        authorization: localStorage.getItem("token")
      },
      body: JSON.stringify({
        originalUrl: originalUrl,
        customSlug: customSlug,
        expiryDate: expiryDate,
        password: password
      })
    })
      .then((res) => {
        if (!res.ok) {
          return res.json().then((data) => {
            throw new Error(data.error || "Failed to generate link");
          });
        }
        return res.json();
      })
      .then((newLink) => {
        setLoading(false);

        setUrlLimitUsed(newLink.url_limit_used || urlLimitUsed + 1);

        if (onShorten) {
          onShorten(newLink);
        }

        refreshUser();
        navigate("/dashboard");
      })
      .catch((err) => {
        setError(err.message || "Failed to connect to backend server");
        setLoading(false);
      });
  };

  return (
    <UserLayout>
      <div className="px-4 sm:px-6 lg:px-8 py-8">
        <div className="max-w-3xl mx-auto">
          <div className="border border-gray-200 rounded-xl p-6 sm:p-8 bg-gray-50 shadow-sm text-left">
            <h2 className="text-2xl sm:text-3xl font-extrabold text-blue-900 mb-2 flex items-center gap-2">
              <PlusCircle className="w-7 h-7 sm:w-8 sm:h-8 text-orange-500" />
              Create URL
            </h2>

            <form onSubmit={handleSubmit} className="flex flex-col gap-6 sm:pl-10 mt-4">
              <div className="flex flex-col gap-2">
                <label className="text-xs font-bold uppercase tracking-wider text-blue-900 flex items-center gap-1.5">
                  <Link2 className="w-3.5 h-3.5 text-gray-400" />
                  Original URL *
                </label>
                <input
                  type="text"
                  placeholder="Paste your long URL"
                  value={originalUrl}
                  onChange={(e) => setOriginalUrl(e.target.value)}
                  className="border border-gray-300 focus:border-orange-500 focus:ring-1 focus:ring-orange-500 rounded-lg p-3 outline-none text-sm transition-all"
                />
              </div>

              <div className="flex flex-col gap-2">
                <label className="text-xs font-bold uppercase tracking-wider text-blue-900 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-gray-400" />
                  Custom Slug (Optional)
                </label>
                <input
                  type="text"
                  placeholder="my-custom-name"
                  value={customSlug}
                  onChange={(e) => setCustomSlug(e.target.value)}
                  className="border border-gray-300 focus:border-orange-500 focus:ring-1 focus:ring-orange-500 rounded-lg p-3 outline-none text-sm transition-all"
                />
              </div>

              <div className="flex flex-col gap-2">
                <label className="text-xs font-bold uppercase tracking-wider text-blue-900 flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-gray-400" />
                  Expiry Date (Optional)
                </label>
                <input
                  type="date"
                  value={expiryDate}
                  onChange={(e) => setExpiryDate(e.target.value)}
                  className="border border-gray-300 focus:border-orange-500 focus:ring-1 focus:ring-orange-500 rounded-lg p-3 outline-none text-sm transition-all text-gray-700 font-semibold"
                />
              </div>

              {userPlan === "premium" && (
                <div className="flex flex-col gap-2">
                  <label className="text-xs font-bold uppercase tracking-wider text-blue-900 flex items-center gap-1.5">
                    <Lock className="w-3.5 h-3.5 text-gray-400" />
                    Password Protection (Optional)
                  </label>
                  <input
                    type="password"
                    placeholder="Enter password to protect this URL"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="border border-gray-300 focus:border-orange-500 focus:ring-1 focus:ring-orange-500 rounded-lg p-3 outline-none text-sm transition-all text-gray-700"
                  />
                </div>
              )}

              {error && <p className="text-red-500 text-xs font-semibold">{error}</p>}

              <button
                type="submit"
                disabled={loading}
                className="bg-blue-900 hover:bg-blue-950 text-white font-bold py-3.5 px-6 rounded-lg transition-colors text-sm disabled:opacity-75"
              >
                {loading ? "Generating Link..." : "Generate URL"}
              </button>
            </form>
            

          </div>
        </div>
      </div>
    </UserLayout>
  );
}

export default CreateUrl;
