import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import Footer from "../components/Footer";
import { useSettings } from "../context/SettingsContext";
import {
  Link2,
  Menu,
  X,
  Check,
  Zap,
  Copy
} from "lucide-react";
import UsageCard from "../components/UsageCard";

function LandingPage() {
  const navigate = useNavigate();
  const { settings } = useSettings();
  const [longUrl, setLongUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const [shortUrl, setShortUrl] = useState("");
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState("");
  const [guestUrlIds, setGuestUrlIds] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("guestUrlIds")) || [];
    } catch (_) {
      return [];
    }
  });
  const guestUsage = Array.isArray(guestUrlIds) ? guestUrlIds.length : 0;

  const [stats, setStats] = useState({
    totalUrls: 25,
    totalClicks: 540,
    activeLinks: 18,
    registeredUsers: 9,
  });
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  
  useEffect(() => {
    fetch("http://localhost:5000/api/public/stats")
      .then((res) => {
        if (!res.ok) throw new Error("Failed to fetch stats");
        return res.json();
      })
      .then((data) => {
        setStats({
          totalUrls: data.totalUrls || 0,
          totalClicks: data.totalClicks || 0,
          activeLinks: data.activeLinks || 0,
          registeredUsers: data.registeredUsers || 0,
        });
      })
      .catch(() => {
        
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

    if (guestUsage >= 5) {
      navigate("/signup", { state: { message: "Free limit reached. Please create an account." } });
      return;
    }

    setLoading(true);

    fetch("http://localhost:5000/api/shorten", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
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

        const updatedIds = [...guestUrlIds, newLink.id];
        localStorage.setItem("guestUrlIds", JSON.stringify(updatedIds));
        setGuestUrlIds(updatedIds);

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
    <div className="flex flex-col min-h-screen bg-gray-50">

     {/* ─── Navbar ─── */}
<nav className="sticky top-0 z-50 bg-blue-50 border-b border-gray-200">
  <div className="max-w-7xl mx-auto px-6 md:px-10 py-4 flex items-center justify-between">

    {/* Logo */}
    <Link
      to="/"
      className="flex items-center gap-3"
    >
      {settings.logo_url ? (
        <img src={settings.logo_url} alt="Logo" className="h-10 w-auto max-w-[150px] object-contain rounded" />
      ) : (
        <Link2 className="w-7 h-7 text-blue-900" />
      )}

      <span className="text-xl font-extrabold text-blue-900 leading-none">
        {settings.site_name}
      </span>
    </Link>

    {/* Desktop Navigation */}
    <div className="hidden md:flex items-center gap-8 bg-gray-50 border border-gray-200 rounded-full px-8 py-3 shadow-sm">

      <a
        href="#features"
        className="text-blue-900 hover:text-orange-500 transition-colors"
      >
        Features
      </a>

      <a
        href="#how-it-works"
        className="text-blue-900 hover:text-orange-500 transition-colors"
      >
        How It Works
      </a>

      <a
        href="#analytics"
        className="text-blue-900 hover:text-orange-500 transition-colors"
      >
        Analytics
      </a>

    </div>

    {/* Right Side */}
    <div className="hidden md:flex items-center gap-4">

      <Link
        to="/login"
        className="text-blue-900 font-medium hover:text-orange-500 transition-colors"
      >
        Login
      </Link>

      <Link
        to="/signup"
        className="px-5 py-3 rounded-xl bg-blue-900 text-white font-semibold hover:bg-blue-800 transition-all shadow-sm"
      >
        Get Started
      </Link>

    </div>

    {/* Mobile Menu Button */}
    <button
      className="md:hidden text-blue-900"
      onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
    >
      {mobileMenuOpen ? (
        <X className="w-6 h-6" />
      ) : (
        <Menu className="w-6 h-6" />
      )}
    </button>

  </div>
</nav>

{/* Mobile Menu */}
{mobileMenuOpen && (
  <div className="md:hidden bg-white border-b border-gray-200 px-6 py-4 flex flex-col gap-4">

    <a
      href="#features"
      onClick={() => setMobileMenuOpen(false)}
      className="text-blue-900 hover:text-orange-500"
    >
      Features
    </a>

    <a
      href="#how-it-works"
      onClick={() => setMobileMenuOpen(false)}
      className="text-blue-900 hover:text-orange-500"
    >
      How It Works
    </a>

    <a
      href="#analytics"
      onClick={() => setMobileMenuOpen(false)}
      className="text-blue-900 hover:text-orange-500"
    >
      Analytics
    </a>

    <Link
      to="/login"
      onClick={() => setMobileMenuOpen(false)}
      className="text-blue-900 hover:text-orange-500"
    >
      Login
    </Link>

    <Link
      to="/signup"
      onClick={() => setMobileMenuOpen(false)}
      className="bg-blue-900 text-white px-4 py-3 rounded-lg text-center"
    >
      Get Started
    </Link>

  </div>
)}

      <main className="flex-grow">

       {/* ─── Hero Section ─── */}
<section className="max-w-7xl mx-auto px-6 pt-16 pb-16">

  <div className="grid lg:grid-cols-2 gap-12 items-center">

    {/* Left Side */}
    <div>

      <h1 className="text-5xl md:text-6xl font-extrabold text-blue-900 leading-tight">
        Shorten links.
        <br />
        Track performance.
        <br />
        Manage everything in one place.
      </h1>

      <p className="mt-6 text-lg text-gray-600 max-w-xl leading-relaxed">
        Create, organize and monitor your shortened links
        from a single dashboard.
      </p>

      <div className="mt-8 flex flex-col sm:flex-row gap-3">

        <Link
          to="/signup"
          className="px-8 py-3.5 rounded-lg bg-blue-900 text-white font-semibold hover:bg-blue-950 transition-colors text-center"
        >
          Get Started
        </Link>

        <Link
          to="/login"
          className="px-8 py-3.5 rounded-lg border border-gray-300 text-blue-900 font-semibold hover:border-orange-500 transition-colors bg-white text-center"
        >
          Login
        </Link>

      </div>

     

    </div>

    {/* Right Side */}
    <div>

      <form
        onSubmit={handleShorten}
        className="flex flex-col gap-4"
      >

        <div className="relative flex items-center">
          <Link2 className="absolute left-4 w-5 h-5 text-gray-400" />

          <input
            type="text"
            placeholder="Paste your long URL to shorten..."
            value={longUrl}
            onChange={(e) => setLongUrl(e.target.value)}
            className="w-full border border-gray-300 focus:border-orange-500 focus:ring-1 focus:ring-orange-500 rounded-lg p-4 pl-12 outline-none transition-all"
          />
        </div>

        <button
          type="submit"
          disabled={loading}
          className="bg-blue-900 hover:bg-blue-950 text-white font-semibold px-8 py-4 rounded-lg transition-colors flex items-center justify-center gap-2"
        >
          {loading ? (
            <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
          ) : (
            <Zap className="w-4 h-4 fill-white text-white" />
          )}

          <span>
            {loading ? "Shortening..." : "Shorten URL"}
          </span>
        </button>

      </form>

      {error && (
        <p className="text-red-500 text-sm mt-3">
          {error}
        </p>
      )}

      {shortUrl && (
        <div className="mt-4 p-4 border border-orange-200 bg-orange-50 rounded-lg flex items-center justify-between gap-4">
          <div className="overflow-hidden">
            <span className="text-xs font-semibold text-orange-600">
              Shortened URL:
            </span>

            <p className="text-sm font-bold text-blue-900 truncate select-all">
              {shortUrl}
            </p>
          </div>

          <button
            onClick={handleCopy}
            className="bg-orange-500 hover:bg-orange-600 text-white font-semibold text-xs px-4 py-2 rounded-md flex items-center gap-1"
          >
            {copied ? (
              <Check className="w-3.5 h-3.5" />
            ) : (
              <Copy className="w-3.5 h-3.5" />
            )}

            {copied ? "Copied" : "Copy URL"}
          </button>
        </div>
      )}

      <UsageCard
        used={guestUsage}
        limit={5}
        isLoggedIn={false}
      />

    </div>

  </div>

</section>

       {/* ─── Platform Highlights ─── */}
<section className="max-w-2xl mx-auto px-6 pb-20">

  <div className="bg-white border border-gray-200 rounded-2xl p-8 shadow-sm">

    <h3 className="text-center text-orange-500 font-bold uppercase tracking-wider mb-6">
      Everything You Need
    </h3>

    <div className="grid md:grid-cols-2 gap-5">

      <div className="flex items-center gap-3">
        <Check className="w-5 h-5 text-orange-500 shrink-0" />
        <span className="text-gray-700">
          Create custom short URLs
        </span>
      </div>

      <div className="flex items-center gap-3">
        <Check className="w-5 h-5 text-orange-500 shrink-0" />
        <span className="text-gray-700">
          Monitor clicks
        </span>
      </div>

      <div className="flex items-center gap-3">
        <Check className="w-5 h-5 text-orange-500 shrink-0" />
        <span className="text-gray-700">
          Manage links
        </span>
      </div>

      <div className="flex items-center gap-3">
        <Check className="w-5 h-5 text-orange-500 shrink-0" />
        <span className="text-gray-700">
          Track active & expired URLs
        </span>
      </div>

    </div>

  </div>

</section>

        {/* ─── Features Section ─── */}
        <section
  id="features"
  className="py-16 scroll-mt-24"
>
          
          <div className="max-w-5xl mx-auto px-6">
            <h2 className="text-3xl font-extrabold text-blue-900 text-center mb-10">
              Why Use URL Shortener?
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {[
                {
                  title: "URL Shortening",
                  desc: "Convert long URLs into short and shareable links.",
                },
                {
                  title: "Click Analytics",
                  desc: "Track the performance of your shortened URLs.",
                },
                {
                  title: "Link Management",
                  desc: "View, organize and manage all your shortened links.",
                },
              ].map((feature) => (
                <div
                  key={feature.title}
                  className="bg-white border border-gray-200 rounded-lg p-6 text-center hover:border-orange-300 transition-colors"
                >
                  <h3 className="text-lg font-bold text-blue-900 mb-2">
                    {feature.title}
                  </h3>
                  <p className="text-sm text-gray-600 leading-relaxed">
                    {feature.desc}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ─── How It Works ─── */}
       <section
  id="how-it-works"
  className="py-16 bg-white border-y border-gray-300 scroll-mt-24"
>
          <div className="max-w-3xl mx-auto px-6">
            <h2 className="text-3xl font-extrabold text-blue-900 text-center mb-12">
              How It Works
            </h2>
            <div className="flex flex-col gap-0">
              {[
                {
                  step: 1,
                  title: "Create Account",
                  desc: "Sign up and log in securely.",
                },
                {
                  step: 2,
                  title: "Shorten URL",
                  desc: "Paste a long URL and generate a short link.",
                },
                {
                  step: 3,
                  title: "Share Link",
                  desc: "Send the short URL anywhere.",
                },
                {
                  step: 4,
                  title: "Track Performance",
                  desc: "View clicks and analytics from the dashboard.",
                },
              ].map((item, index) => (
                <div key={item.step}>
                  <div className="flex gap-4 items-start">
                    <div className="flex flex-col items-center">
                      <div className="w-9 h-9 rounded-full bg-orange-500 text-white text-sm font-bold flex items-center justify-center shrink-0">
                        {item.step}
                      </div>
                      {index < 3 && (
                        <div className="w-px h-10 bg-gray-300 mt-1" />
                      )}
                    </div>
                    <div className="pb-6">
                      <div className="mb-1">
                        <h3 className="text-base font-bold text-blue-900">
                          {item.title}
                        </h3>
                      </div>
                      <p className="text-sm text-gray-600">{item.desc}</p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
        {/* ─── Analytics Section ─── */}
<section
  id="analytics"
  className="py-20 bg-gray-50 border-t border-gray-200 scroll-mt-24"
>
  <div className="max-w-6xl mx-auto px-6">

    <h2 className="text-4xl font-extrabold text-blue-900 text-center mb-4">
      Platform Analytics
    </h2>

    <p className="text-center text-gray-500 mb-12">
      Real-time insights from our URL shortening platform.
    </p>

    <div className="grid grid-cols-2 md:grid-cols-4 gap-6">

      <div className="bg-white border border-gray-200 rounded-xl p-6 text-center shadow-sm">
        <p className="text-xs font-bold uppercase tracking-wider text-gray-500 mb-2">
          Total URLs
        </p>

        <p className="text-4xl font-extrabold text-orange-500">
          {stats.totalUrls}
        </p>
      </div>

      <div className="bg-white border border-gray-200 rounded-xl p-6 text-center shadow-sm">
        <p className="text-xs font-bold uppercase tracking-wider text-gray-500 mb-2">
          Total Clicks
        </p>

        <p className="text-4xl font-extrabold text-orange-500">
          {stats.totalClicks}
        </p>
      </div>

      <div className="bg-white border border-gray-200 rounded-xl p-6 text-center shadow-sm">
        <p className="text-xs font-bold uppercase tracking-wider text-gray-500 mb-2">
          Active Links
        </p>

        <p className="text-4xl font-extrabold text-emerald-500">
          {stats.activeLinks}
        </p>
      </div>

      <div className="bg-white border border-gray-200 rounded-xl p-6 text-center shadow-sm">
        <p className="text-xs font-bold uppercase tracking-wider text-gray-500 mb-2">
          Registered Users
        </p>

        <p className="text-4xl font-extrabold text-blue-900">
          {stats.registeredUsers}
        </p>
      </div>

    </div>
  </div>
</section>


      </main>

      <Footer />
    </div>
  );
}

export default LandingPage;
