import { useState, useEffect } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

function Signup() {
  const navigate = useNavigate();
  const location = useLocation();
  const { login } = useAuth();
  const infoMessage = location.state?.message || "";
  const [formData, setFormData] = useState({
    fullName: "",
    email: "",
    password: "",
  });
  const [otpRequired, setOtpRequired] = useState(false);
  const [otp, setOtp] = useState("");
  const [cooldown, setCooldown] = useState(0);
  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  useEffect(() => {
    let timer;
    if (cooldown > 0) {
      timer = setInterval(() => {
        setCooldown((prev) => prev - 1);
      }, 1000);
    }
    return () => clearInterval(timer);
  }, [cooldown]);

  useEffect(() => {
    const token = localStorage.getItem("token");
    const adminToken = localStorage.getItem("adminToken");

    if (adminToken) {
      navigate("/admin/dashboard");
    } else if (token) {
      navigate("/home");
    }
  }, [navigate]);

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSuccessMsg("");

    let guestUrlIds = [];
    try {
      guestUrlIds = JSON.parse(localStorage.getItem("guestUrlIds")) || [];
    } catch (_) {
      guestUrlIds = [];
    }

    try {
      const response = await fetch(
        "http://localhost:5000/api/signup",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            ...formData,
            guestUrlIds
          })
        }
      );

      const contentType = response.headers.get("content-type");
      let data = {};

      if (contentType && contentType.includes("application/json")) {
        data = await response.json();
      } else {
        throw new Error(`Server returned status ${response.status}`);
      }

      if (!response.ok) {
        setError(data.error || "Signup failed");
        return;
      }

      if (data.otpRequired) {
        setOtpRequired(true);
        setCooldown(60);
        return;
      }

    } catch (err) {
      console.error(err);
      setError(err.message || "An unexpected error occurred");
    }
  };

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    setError("");
    setSuccessMsg("");

    try {
      const response = await fetch(
        "http://localhost:5000/api/verify-signup-otp",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify({ email: formData.email, otp })
        }
      );

      const data = await response.json();

      if (!response.ok) {
        setError(data.error || "Verification failed");
        return;
      }

      // Clear guest storage on success confirmation from backend
      localStorage.removeItem("guestUsage");
      localStorage.removeItem("guestUrlIds");

      // Auto login
      localStorage.removeItem("adminToken");
      login(data.token);
      navigate("/home");
    } catch (err) {
      console.error(err);
      setError("An unexpected error occurred during verification");
    }
  };

  const handleResendOtp = async () => {
    if (cooldown > 0) return;
    setError("");
    setSuccessMsg("");

    try {
      const response = await fetch(
        "http://localhost:5000/api/resend-signup-otp",
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json"
          },
          body: JSON.stringify({ email: formData.email })
        }
      );

      const data = await response.json();

      if (!response.ok) {
        setError(data.error || "Failed to resend code");
        return;
      }

      setSuccessMsg("Verification code resent successfully!");
      setCooldown(60);
    } catch (err) {
      console.error(err);
      setError("Failed to resend verification code");
    }
  };

  const handleBackToSignup = () => {
    setOtpRequired(false);
    setOtp("");
    setError("");
    setSuccessMsg("");
  };



  if (otpRequired) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50 px-4">
        <div className="w-full max-w-md bg-white shadow-lg rounded-xl p-8 border border-slate-100">
          <h1 className="text-3xl font-bold text-center mb-2 text-blue-900">
            Verify Email
          </h1>
          <p className="text-gray-500 text-center text-sm mb-6">
            We've sent a 6-digit verification code to <span className="font-semibold text-slate-700">{formData.email}</span>
          </p>

          <form onSubmit={handleVerifyOtp} className="space-y-6">
            <div>
              <label className="block mb-2 text-xs font-bold uppercase tracking-wider text-slate-500">
                Verification Code
              </label>
              <input
                type="text"
                required
                maxLength={6}
                placeholder="Enter 6-digit code"
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))}
                className="w-full text-center border border-gray-300 rounded-lg p-3.5 text-2xl tracking-[0.5em] font-mono outline-none focus:border-orange-500 focus:ring-1 focus:ring-orange-500 transition-all font-bold text-slate-800"
              />
            </div>

            <button
              type="submit"
              className="w-full bg-orange-500 hover:bg-orange-600 text-white py-3.5 rounded-lg font-bold shadow-md shadow-orange-500/10 hover:shadow-orange-500/25 active:scale-95 transition-all outline-none cursor-pointer"
            >
              Verify & Create Account
            </button>

            {error && (
              <p className="text-red-500 text-sm text-center font-semibold">
                {error}
              </p>
            )}

            {successMsg && (
              <p className="text-emerald-600 text-sm text-center font-semibold">
                {successMsg}
              </p>
            )}

            <div className="flex justify-between items-center pt-2 text-xs font-semibold">
              <button
                type="button"
                onClick={handleBackToSignup}
                className="text-slate-500 hover:text-blue-900 hover:underline transition-all outline-none cursor-pointer"
              >
                ← Edit Info
              </button>
              
              <button
                type="button"
                disabled={cooldown > 0}
                onClick={handleResendOtp}
                className={`transition-all outline-none ${
                  cooldown > 0
                    ? "text-slate-400 cursor-not-allowed"
                    : "text-orange-500 hover:text-orange-655 hover:underline cursor-pointer"
                }`}
              >
                {cooldown > 0 ? `Resend in ${cooldown}s` : "Resend Code"}
              </button>
            </div>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 px-4">
      <div className="w-full max-w-md bg-white shadow-lg rounded-xl p-8">

        <h1 className="text-3xl font-bold text-center mb-2">
          Create Account
        </h1>

        <p className="text-gray-500 text-center mb-6">
          Sign up to manage your shortened URLs
        </p>

        {infoMessage && (
          <div className="mb-6 p-4 bg-orange-50 border border-orange-200 text-orange-800 rounded-lg text-sm text-center font-medium shadow-sm flex items-center justify-center gap-2">
            <svg className="w-5 h-5 text-orange-500 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <span>{infoMessage}</span>
          </div>
        )}

        <form onSubmit={handleSubmit}>

          <div className="mb-4">
            <label className="block mb-2 font-medium">
              Full Name
            </label>

            <input
              type="text"
              name="fullName"
              placeholder="Enter your full name"
              value={formData.fullName}
              onChange={handleChange}
              className="w-full border border-gray-300 rounded-lg p-3 outline-none focus:border-blue-900 transition-all"
              required
            />
          </div>

          <div className="mb-4">
            <label className="block mb-2 font-medium">
              Email
            </label>

            <input
              type="email"
              name="email"
              placeholder="Enter your email"
              value={formData.email}
              onChange={handleChange}
              className="w-full border border-gray-300 rounded-lg p-3 outline-none focus:border-blue-900 transition-all"
              required
            />
          </div>

          <div className="mb-6">
            <label className="block mb-2 font-medium">
              Password
            </label>

            <input
              type="password"
              name="password"
              placeholder="Enter your password"
              value={formData.password}
              onChange={handleChange}
              className="w-full border border-gray-300 rounded-lg p-3 outline-none focus:border-blue-900 transition-all"
              required
            />
          </div>

          <button
            type="submit"
            className="w-full bg-blue-900 text-white py-3 rounded-lg font-medium cursor-pointer hover:bg-blue-955 active:scale-95 transition-all shadow"
          >
            Sign Up
          </button>
          
          {error && (
            <p className="text-red-500 text-sm text-center mt-3 font-semibold">
              {error}
            </p>
          )}
          
          <div className="mt-4 text-center">
            <p className="text-sm text-gray-600">
              Already have an account?{" "}
              <Link
                to="/login"
                className="text-blue-900 font-medium hover:underline"
              >
                Login
              </Link>
            </p>
          </div>

        </form>

      </div>
    </div>
  );
}

export default Signup;