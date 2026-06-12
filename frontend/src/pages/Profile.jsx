import { useState, useEffect } from "react";
import UserLayout from "../components/UserLayout";
import {
  User,
  Shield,
  Mail,
  Calendar,
  Edit3,
  Save,
  X,
  CheckCircle,
  AlertTriangle,
  Loader2,
  Clock,
  Lock,
  Eye,
  EyeOff,
} from "lucide-react";

function Profile() {
  const [profile, setProfile] = useState(null);
  const [lastLogin, setLastLogin] = useState(null);
  const [loading, setLoading] = useState(true);
  const [editingName, setEditingName] = useState(false);
  const [editName, setEditName] = useState("");
  const [saving, setSaving] = useState(false);
  const [mfaToggling, setMfaToggling] = useState(false);
  const [successMsg, setSuccessMsg] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [changingPassword, setChangingPassword] = useState(false);
  const [passwordForm, setPasswordForm] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });
  const [savingPassword, setSavingPassword] = useState(false);
  const [showCurrentPw, setShowCurrentPw] = useState(false);
  const [showNewPw, setShowNewPw] = useState(false);

  const token = localStorage.getItem("token");

  const showMessage = (type, msg) => {
    if (type === "success") {
      setSuccessMsg(msg);
      setErrorMsg("");
    } else {
      setErrorMsg(msg);
      setSuccessMsg("");
    }
    setTimeout(() => {
      setSuccessMsg("");
      setErrorMsg("");
    }, 4000);
  };

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [profileRes, sessionRes] = await Promise.all([
          fetch("http://localhost:5000/api/profile", {
            headers: { authorization: token },
          }),
          fetch("http://localhost:5000/api/profile/session/current", {
            headers: { authorization: token },
          }),
        ]);

        const profileData = await profileRes.json();
        if (profileRes.ok) {
          setProfile(profileData);
          setEditName(profileData.full_name);
        }

        const sessionData = await sessionRes.json();
        if (sessionRes.ok) {
          setLastLogin(sessionData.created_at);
        }
      } catch (err) {
        console.error("Error fetching profile data:", err);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, []);

  const handleSaveName = async () => {
    if (!editName.trim()) return;
    setSaving(true);
    try {
      const res = await fetch("http://localhost:5000/api/profile", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          authorization: token,
        },
        body: JSON.stringify({ full_name: editName.trim() }),
      });
      const data = await res.json();
      if (res.ok) {
        setProfile(data.user);
        setEditingName(false);
        showMessage("success", "Name updated successfully");
      } else {
        showMessage("error", data.error || "Failed to update name");
      }
    } catch (err) {
      showMessage("error", "Network error");
    } finally {
      setSaving(false);
    }
  };

  const handleToggleMfa = async () => {
    setMfaToggling(true);
    try {
      const res = await fetch("http://localhost:5000/api/profile/mfa", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          authorization: token,
        },
        body: JSON.stringify({ mfa_enabled: !profile.mfa_enabled }),
      });
      const data = await res.json();
      if (res.ok) {
        setProfile((prev) => ({ ...prev, mfa_enabled: data.user.mfa_enabled }));
        showMessage(
          "success",
          data.user.mfa_enabled
            ? "MFA enabled — OTP will be required during login"
            : "MFA disabled — direct login enabled"
        );
      } else {
        showMessage("error", data.error || "Failed to toggle MFA");
      }
    } catch (err) {
      showMessage("error", "Network error");
    } finally {
      setMfaToggling(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    if (passwordForm.newPassword.length < 6) {
      showMessage("error", "New password must be at least 6 characters");
      return;
    }
    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      showMessage("error", "New passwords do not match");
      return;
    }
    setSavingPassword(true);
    try {
      const res = await fetch("http://localhost:5000/api/profile/password", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          authorization: token,
        },
        body: JSON.stringify(passwordForm),
      });
      const data = await res.json();
      if (res.ok) {
        showMessage("success", "Password updated successfully");
        setChangingPassword(false);
        setPasswordForm({ currentPassword: "", newPassword: "", confirmPassword: "" });
        setShowCurrentPw(false);
        setShowNewPw(false);
      } else {
        showMessage("error", data.error || "Failed to change password");
      }
    } catch (err) {
      showMessage("error", "Network error");
    } finally {
      setSavingPassword(false);
    }
  };

  const formatDate = (dateStr) => {
    return new Date(dateStr).toLocaleDateString("en-US", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  if (loading) {
    return (
      <UserLayout>
        <div className="flex-grow flex items-center justify-center py-24">
          <Loader2 className="w-8 h-8 text-blue-900 animate-spin" />
        </div>
      </UserLayout>
    );
  }

  return (
    <UserLayout>
      <div className="px-4 sm:px-6 lg:px-8 py-8">
        <div className="max-w-2xl mx-auto">

          {/* Page Header */}
          <div className="flex items-center gap-3 border-b border-gray-200 pb-6 mb-8">
            <div className="w-12 h-12 rounded-full bg-gradient-to-br from-blue-900 to-blue-700 flex items-center justify-center text-white font-bold text-lg shadow-md">
              {profile?.full_name?.charAt(0)?.toUpperCase() || "U"}
            </div>
            <div>
              <h1 className="text-2xl sm:text-3xl font-extrabold text-blue-900">Profile</h1>
              <p className="text-sm text-gray-500 mt-0.5">
                Manage your account and security
              </p>
            </div>
          </div>

          {/* Toast Messages */}
          {successMsg && (
            <div className="mb-6 flex items-center gap-2 bg-emerald-50 border border-emerald-200 text-emerald-700 text-sm font-semibold px-4 py-3 rounded-lg">
              <CheckCircle className="w-4 h-4 shrink-0" />
              {successMsg}
            </div>
          )}
          {errorMsg && (
            <div className="mb-6 flex items-center gap-2 bg-red-50 border border-red-200 text-red-600 text-sm font-semibold px-4 py-3 rounded-lg">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              {errorMsg}
            </div>
          )}

          {/* ====== PROFILE CARD ====== */}
          {profile && (
            <div className="bg-white border border-gray-200 rounded-xl p-6 shadow-sm">

              {/* --- Name --- */}
              <div className="mb-6">
                <label className="block text-xs font-bold uppercase tracking-wider text-gray-400 mb-2">
                  Full Name
                </label>
                {editingName ? (
                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                    <input
                      type="text"
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      className="flex-1 border border-gray-300 focus:border-orange-500 focus:ring-1 focus:ring-orange-500 rounded-lg p-3 text-sm outline-none transition-all"
                      autoFocus
                    />
                    <div className="flex gap-2">
                      <button
                        onClick={handleSaveName}
                        disabled={saving}
                        className="bg-blue-900 hover:bg-blue-800 text-white px-4 py-3 rounded-lg text-sm font-semibold transition-all flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                      >
                        {saving ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Save className="w-3.5 h-3.5" />
                        )}
                        Save
                      </button>
                      <button
                        onClick={() => {
                          setEditingName(false);
                          setEditName(profile.full_name);
                        }}
                        className="border border-gray-300 hover:bg-gray-50 text-gray-600 px-4 py-3 rounded-lg text-sm font-semibold transition-all flex items-center gap-1.5 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center justify-between">
                    <p className="text-base font-semibold text-slate-800">
                      {profile.full_name}
                    </p>
                    <button
                      onClick={() => setEditingName(true)}
                      className="text-orange-500 hover:text-orange-600 text-xs font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      Edit
                    </button>
                  </div>
                )}
              </div>

              {/* --- Email --- */}
              <div className="mb-6">
                <label className="block text-xs font-bold uppercase tracking-wider text-gray-400 mb-2">
                  Email Address
                </label>
                <div className="flex items-center gap-2">
                  <Mail className="w-4 h-4 text-gray-400" />
                  <p className="text-base text-slate-800">{profile.email}</p>
                </div>
              </div>

              {/* --- Divider --- */}
              <hr className="border-gray-100 my-6" />

              {/* --- Change Password --- */}
              <div className="mb-6">
                <label className="block text-xs font-bold uppercase tracking-wider text-gray-400 mb-3">
                  Password
                </label>

                {!changingPassword ? (
                  <button
                    onClick={() => setChangingPassword(true)}
                    className="flex items-center gap-2 text-sm font-semibold text-orange-500 hover:text-orange-600 cursor-pointer transition-colors"
                  >
                    <Lock className="w-4 h-4" />
                    Change Password
                  </button>
                ) : (
                  <form onSubmit={handleChangePassword} className="space-y-3">
                    {/* Current Password */}
                    <div className="relative">
                      <input
                        type={showCurrentPw ? "text" : "password"}
                        placeholder="Current Password"
                        value={passwordForm.currentPassword}
                        onChange={(e) =>
                          setPasswordForm((p) => ({ ...p, currentPassword: e.target.value }))
                        }
                        className="w-full border border-gray-300 focus:border-orange-500 focus:ring-1 focus:ring-orange-500 rounded-lg p-3 pr-10 text-sm outline-none transition-all"
                        required
                      />
                      <button
                        type="button"
                        onClick={() => setShowCurrentPw(!showCurrentPw)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 cursor-pointer"
                      >
                        {showCurrentPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>

                    {/* New Password */}
                    <div className="relative">
                      <input
                        type={showNewPw ? "text" : "password"}
                        placeholder="New Password"
                        value={passwordForm.newPassword}
                        onChange={(e) =>
                          setPasswordForm((p) => ({ ...p, newPassword: e.target.value }))
                        }
                        className="w-full border border-gray-300 focus:border-orange-500 focus:ring-1 focus:ring-orange-500 rounded-lg p-3 pr-10 text-sm outline-none transition-all"
                        required
                        minLength={6}
                      />
                      <button
                        type="button"
                        onClick={() => setShowNewPw(!showNewPw)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 cursor-pointer"
                      >
                        {showNewPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>

                    {/* Confirm New Password */}
                    <input
                      type="password"
                      placeholder="Confirm New Password"
                      value={passwordForm.confirmPassword}
                      onChange={(e) =>
                        setPasswordForm((p) => ({ ...p, confirmPassword: e.target.value }))
                      }
                      className="w-full border border-gray-300 focus:border-orange-500 focus:ring-1 focus:ring-orange-500 rounded-lg p-3 text-sm outline-none transition-all"
                      required
                      minLength={6}
                    />

                    <div className="flex items-center gap-3 pt-1">
                      <button
                        type="submit"
                        disabled={savingPassword}
                        className="bg-blue-900 hover:bg-blue-800 text-white px-4 py-2.5 rounded-lg text-sm font-semibold transition-all flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                      >
                        {savingPassword ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Save className="w-3.5 h-3.5" />
                        )}
                        Update Password
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setChangingPassword(false);
                          setPasswordForm({ currentPassword: "", newPassword: "", confirmPassword: "" });
                          setShowCurrentPw(false);
                          setShowNewPw(false);
                        }}
                        className="border border-gray-300 hover:bg-gray-50 text-gray-600 px-4 py-2.5 rounded-lg text-sm font-semibold transition-all flex items-center gap-1.5 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                        Cancel
                      </button>
                    </div>
                  </form>
                )}
              </div>

              {/* --- Divider --- */}
              <hr className="border-gray-100 my-6" />

              {/* --- MFA Toggle --- */}
              <div className="mb-6">
                <label className="block text-xs font-bold uppercase tracking-wider text-gray-400 mb-3">
                  Email Verification (2FA)
                </label>

                <div className="flex items-center justify-between bg-gray-50 border border-gray-200 rounded-xl p-4">
                  <div className="flex items-center gap-3">
                    <div
                      className={`w-9 h-9 rounded-lg flex items-center justify-center ${
                        profile.mfa_enabled
                          ? "bg-emerald-100 text-emerald-600"
                          : "bg-gray-200 text-gray-400"
                      }`}
                    >
                      <Shield className="w-4.5 h-4.5" />
                    </div>
                    <div>
                      <p className="font-semibold text-slate-800 text-sm">
                        {profile.mfa_enabled ? "Enabled" : "Disabled"}
                      </p>
                      <p className="text-xs text-gray-500 mt-0.5">
                        {profile.mfa_enabled
                          ? "OTP required during login"
                          : "Direct login without OTP"}
                      </p>
                    </div>
                  </div>

                  <button
                    onClick={handleToggleMfa}
                    disabled={mfaToggling}
                    className={`relative inline-flex h-7 w-12 items-center rounded-full transition-colors duration-300 focus:outline-none cursor-pointer ${
                      profile.mfa_enabled ? "bg-emerald-500" : "bg-gray-300"
                    } ${mfaToggling ? "opacity-60" : ""}`}
                  >
                    <span
                      className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-md transition-transform duration-300 ${
                        profile.mfa_enabled ? "translate-x-6" : "translate-x-1"
                      }`}
                    />
                  </button>
                </div>
              </div>

              {/* --- Divider --- */}
              <hr className="border-gray-100 my-6" />

              {/* --- Last Login --- */}
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-gray-400 mb-2">
                    Last Login
                  </label>
                  <div className="flex items-center gap-2">
                    <Clock className="w-4 h-4 text-gray-400" />
                    <p className="text-base text-slate-800">
                      {lastLogin ? formatDate(lastLogin) : "—"}
                    </p>
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-gray-400 mb-2">
                    Member Since
                  </label>
                  <div className="flex items-center gap-2">
                    <Calendar className="w-4 h-4 text-gray-400" />
                    <p className="text-base text-slate-800">
                      {new Date(profile.created_at).toLocaleDateString("en-US", {
                        month: "short",
                        day: "numeric",
                        year: "numeric",
                      })}
                    </p>
                  </div>
                </div>
              </div>

            </div>
          )}
        </div>
      </div>
    </UserLayout>
  );
}

export default Profile;
