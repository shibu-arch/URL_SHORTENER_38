import { useState, useEffect } from "react";
import UserLayout from "../components/UserLayout";
import { useSettings } from "../context/SettingsContext";
import {
  Link2,
  Activity,
  CheckCircle,
  AlertTriangle,
  Zap,
  Copy,
  Check
} from "lucide-react";


function Home({ links = [], onShorten }) {
  const { settings } = useSettings();
  const [longUrl, setLongUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const [shortUrl, setShortUrl] = useState("");
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState("");
  const [urlLimitUsed, setUrlLimitUsed] = useState(0);
  const [urlLimit, setUrlLimit] = useState(10);
  const [userPlan, setUserPlan] = useState("free");
  const [planExpiresAt, setPlanExpiresAt] = useState(null);
  const [loadingUsage, setLoadingUsage] = useState(true);

  const totalUrls = links.length;
  const totalClicks = links.reduce((acc, curr) => acc + curr.clicks, 0);
  const todayStr = new Date().toISOString().split("T")[0];
  const activeLinks = links.filter((l) => l.expiry === "No Expiry" || l.expiry >= todayStr).length;
  const expiredLinks = links.filter((l) => l.expiry !== "No Expiry" && l.expiry < todayStr).length;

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

  const handleShorten = (e) => {
    e.preventDefault();

    setError("");
    setShortUrl("");

    if (!longUrl.trim()) {
      setError("Please paste a valid URL.");
      return;
    }

    if (urlLimitUsed >= urlLimit) {
      setError(urlLimit <= 10 ? "Free plan limit reached. Upgrade to Premium to create more URLs." : "URL limit reached for your plan.");
      return;
    }

    setLoading(true);

    fetch("http://localhost:5000/api/shorten", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        authorization: localStorage.getItem("token"),
      },
      body: JSON.stringify({
        originalUrl: longUrl,
      }),
    })
      .then((res) => {
        if (!res.ok) {
          return res.json().then((data) => {
            throw new Error(data.error || "Failed to shorten URL");
          });
        }

        return res.json();
      })
      .then((newLink) => {
        setShortUrl(newLink.short);

        if (newLink.url_limit_used !== undefined && newLink.url_limit_used !== null) {
          setUrlLimitUsed(newLink.url_limit_used);
        }

        if (onShorten) {
          onShorten(newLink);
        }

        setLongUrl("");
        setLoading(false);
      })
      .catch((err) => {
        setError(err.message || "Failed to connect to backend");
        setLoading(false);
      });
  };
  const handleCopy = () => {
    navigator.clipboard.writeText(shortUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <UserLayout>
      <div className="px-4 sm:px-6 lg:px-8 py-8">

        {/* Hero / Shortener Input Section */}
        <section className="max-w-4xl mx-auto py-12 sm:py-20 text-center">
          <div>
            <h1 className="text-3xl sm:text-5xl font-extrabold text-blue-900 mt-6 leading-tight">
              {settings.site_name}
            </h1>
          </div>

          <div className="mt-12 flex flex-col items-center">
            <form onSubmit={handleShorten} className="w-full max-w-3xl flex flex-col sm:flex-row gap-3">
              <div className="flex-1 relative flex items-center">
                <Link2 className="absolute left-4 w-5 h-5 text-gray-400" />
                <input
                  type="text"
                  placeholder="Paste your long URL"
                  value={longUrl}
                  onChange={(e) => setLongUrl(e.target.value)}
                  className="w-full border border-gray-300 focus:border-orange-500 focus:ring-1 focus:ring-orange-500 rounded-lg p-4 pl-12 outline-none transition-all text-gray-800"
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="bg-blue-900 hover:bg-blue-950 text-white font-semibold px-8 py-4 rounded-lg transition-colors shrink-0 disabled:opacity-75 flex items-center justify-center gap-2"
              >
                {loading ? (
                  <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                ) : (
                  <Zap className="w-4 h-4 fill-white text-white" />
                )}
                <span>{loading ? "Shortening..." : "Shorten URL"}</span>
              </button>
            </form>

            {error && <p className="text-red-500 text-sm mt-3">{error}</p>}

            {/* Dynamic Results Card */}
            {shortUrl && (
              <div className="w-full max-w-3xl mt-6 p-4 border border-orange-200 bg-orange-50 rounded-lg flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-left animate-fade-in">
                <div className="overflow-hidden min-w-0">
                  <span className="text-xs font-semibold text-orange-600">Shortened URL:</span>
                  <p className="text-sm font-bold text-blue-900 truncate select-all">{shortUrl}</p>
                </div>
                <button
                  onClick={handleCopy}
                  className="bg-orange-500 hover:bg-orange-600 text-white font-semibold text-xs px-4 py-2.5 rounded-md transition-colors shrink-0 flex items-center gap-1.5"
                >
                  {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copied ? "Copied" : "Copy URL"}</span>
                </button>
              </div>
            )}


          </div>
        </section>


        {/* Analytics Overview Section */}
        <section className="py-12 sm:py-20">
          <div className="max-w-4xl mx-auto">
            <h2 className="text-3xl font-extrabold text-blue-900 text-center mb-12 flex items-center justify-center gap-2">

              Analytics Overview
            </h2>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6 text-left">
              <div className="border border-gray-300 rounded-lg p-4 sm:p-6 hover:border-orange-200 transition-colors flex flex-col gap-2 bg-white">
                <div className="flex items-center justify-between text-gray-500">
                  <span className="text-[10px] font-bold uppercase tracking-wider">Total URLs</span>

                </div>
                <p className="text-2xl sm:text-4xl font-extrabold text-orange-500 mt-2">
                  {totalUrls}
                </p>
              </div>

              <div className="border border-gray-300 rounded-lg p-4 sm:p-6 hover:border-orange-200 transition-colors flex flex-col gap-2 bg-white">
                <div className="flex items-center justify-between text-gray-500">
                  <span className="text-[10px] font-bold uppercase tracking-wider">Total Clicks</span>

                </div>
                <p className="text-2xl sm:text-4xl font-extrabold text-orange-500 mt-2">
                  {totalClicks}
                </p>
              </div>

              <div className="border border-gray-300 rounded-lg p-4 sm:p-6 hover:border-orange-200 transition-colors flex flex-col gap-2 bg-white">
                <div className="flex items-center justify-between text-gray-500">
                  <span className="text-[10px] font-bold uppercase tracking-wider">Active Links</span>

                </div>
                <p className="text-2xl sm:text-4xl font-extrabold text-emerald-500 mt-2">
                  {activeLinks}
                </p>
              </div>

              <div className="border border-gray-300 rounded-lg p-4 sm:p-6 hover:border-orange-200 transition-colors flex flex-col gap-2 bg-white">
                <div className="flex items-center justify-between text-gray-500">
                  <span className="text-[10px] font-bold uppercase tracking-wider">Expired Links</span>

                </div>
                <p className="text-2xl sm:text-4xl font-extrabold text-red-500 mt-2">
                  {expiredLinks}
                </p>
              </div>
            </div>
          </div>
        </section>

      </div>
    </UserLayout>
  );
}

export default Home;
