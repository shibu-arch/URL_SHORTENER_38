import { useState } from "react";
import { CheckCircle2 } from "lucide-react";

function AdminSettings({ adminEmail }) {
  const [formData, setFormData] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState({ type: "", text: "" });

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    setMessage({ type: "", text: "" });

    if (formData.newPassword !== formData.confirmPassword) {
      setMessage({ type: "error", text: "New password and confirmation do not match." });
      return;
    }

    if (formData.newPassword.length < 6) {
      setMessage({ type: "error", text: "New password must be at least 6 characters long." });
      return;
    }

    setSaving(true);
    const adminToken = localStorage.getItem("adminToken");

    fetch("http://localhost:5000/api/admin/change-password", {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        authorization: adminToken,
      },
      body: JSON.stringify({
        currentPassword: formData.currentPassword,
        newPassword: formData.newPassword,
        confirmPassword: formData.confirmPassword,
      }),
    })
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Failed to update password");
        return data;
      })
      .then(() => {
        setSaving(false);
        setMessage({ type: "success", text: "Password changed successfully!" });
        setFormData({
          currentPassword: "",
          newPassword: "",
          confirmPassword: "",
        });
      })
      .catch((err) => {
        console.error("Change password error:", err);
        setMessage({ type: "error", text: err.message || "Failed to change password. Please check your credentials." });
        setSaving(false);
      });
  };

  return (
    <div>
      <div className="border-b border-gray-200 pb-6 mb-8 text-left">
        <h1 className="text-3xl font-extrabold text-blue-900">
          Admin Settings
        </h1>
        <p className="text-sm text-gray-500 mt-1">Manage admin account preferences and security credentials.</p>
      </div>

      <div className="flex justify-center text-left">
        <div className="w-full max-w-3xl mx-auto bg-white border border-gray-200 rounded-xl p-6 shadow-sm">
          <div className="mb-6 border-b border-gray-100 pb-4">
            <h2 className="text-lg font-bold text-blue-900">Security & Password</h2>
          </div>

          <form onSubmit={handleSubmit} className="space-y-6">
            <div>
              <label className="block text-sm font-bold text-blue-900 mb-2">
                Current Password
              </label>
              <input
                type="password"
                name="currentPassword"
                value={formData.currentPassword}
                onChange={handleChange}
                placeholder="Enter current password"
                className="w-full border border-gray-300 focus:border-orange-500 focus:ring-1 focus:ring-orange-500 rounded-lg px-3 py-2 outline-none transition-all text-gray-800 text-sm"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-bold text-blue-900 mb-2">
                New Password
              </label>
              <input
                type="password"
                name="newPassword"
                value={formData.newPassword}
                onChange={handleChange}
                placeholder="Enter new password"
                className="w-full border border-gray-300 focus:border-orange-500 focus:ring-1 focus:ring-orange-500 rounded-lg px-3 py-2 outline-none transition-all text-gray-800 text-sm"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-bold text-blue-900 mb-2">
                Confirm New Password
              </label>
              <input
                type="password"
                name="confirmPassword"
                value={formData.confirmPassword}
                onChange={handleChange}
                placeholder="Re-enter new password"
                className="w-full border border-gray-300 focus:border-orange-500 focus:ring-1 focus:ring-orange-500 rounded-lg px-3 py-2 outline-none transition-all text-gray-800 text-sm"
                required
              />
            </div>

            <div className="pt-2">
              <button
                type="submit"
                disabled={saving}
                className="bg-orange-500 hover:bg-orange-600 text-white font-bold px-5 py-2 rounded-lg transition-all active:scale-95 text-sm cursor-pointer disabled:opacity-70 flex items-center gap-1.5"
              >
                {saving && (
                  <div className="w-4.5 h-4.5 border-2 border-white/30 border-t-white rounded-full animate-spin shrink-0" />
                )}
                <span>{saving ? "Updating Password..." : "Update Password"}</span>
              </button>
            </div>
          </form>

          {message.text && (
            <div
              className={`mt-6 p-4 rounded-lg flex items-center gap-2.5 font-semibold text-sm ${
                message.type === "success"
                  ? "bg-emerald-50 text-emerald-600 border border-emerald-250"
                  : "bg-red-50 text-red-500 border border-red-200"
              }`}
            >
              {message.type === "success" && <CheckCircle2 className="w-4 h-4 shrink-0" />}
              <span>{message.text}</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default AdminSettings;
