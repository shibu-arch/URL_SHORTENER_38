import { useState, useEffect } from "react";
import { CheckCircle2 } from "lucide-react";
import { useSettings } from "../context/SettingsContext";

function SiteSettings({ onSettingsUpdate }) {
  const { refreshSettings } = useSettings();
  const [formData, setFormData] = useState({
    site_name: "",
    logo_url: "",
    meta_title: "",
    meta_description: "",
    footer_text: "",
    support_email: "",
    contact_number: "",
    copyright_text: "",
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState({ type: "", text: "" });

  useEffect(() => {
    const adminToken = localStorage.getItem("adminToken");
    fetch("http://localhost:5000/api/admin/settings", {
      headers: {
        authorization: adminToken,
      },
    })
      .then((res) => {
        if (!res.ok) throw new Error("Failed to fetch settings");
        return res.json();
      })
      .then((data) => {
        setFormData({
          site_name: data.site_name || "",
          logo_url: data.logo_url || "",
          meta_title: data.meta_title || "",
          meta_description: data.meta_description || "",
          footer_text: data.footer_text || "",
          support_email: data.support_email || "",
          contact_number: data.contact_number || "",
          copyright_text: data.copyright_text || "",
        });
        setLoading(false);
      })
      .catch((err) => {
        console.error("Settings fetch error:", err);
        setMessage({ type: "error", text: "Failed to load site settings." });
        setLoading(false);
      });
  }, []);

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });
  };

  const handleLogoUpload = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    if (file.size > 2 * 1024 * 1024) {
      setMessage({ type: "error", text: "Image is too large. Please upload an image under 2MB." });
      return;
    }

    const reader = new FileReader();
    reader.onload = (uploadEvent) => {
      setFormData((prev) => ({
        ...prev,
        logo_url: uploadEvent.target.result,
      }));
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    setSaving(true);
    setMessage({ type: "", text: "" });

    const adminToken = localStorage.getItem("adminToken");
    fetch("http://localhost:5000/api/admin/settings", {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        authorization: adminToken,
      },
      body: JSON.stringify(formData),
    })
      .then((res) => {
        if (!res.ok) throw new Error("Failed to update settings");
        return res.json();
      })
      .then((data) => {
        setSaving(false);
        setMessage({ type: "success", text: "Website settings updated successfully!" });
        refreshSettings();
        window.dispatchEvent(new Event("settingsUpdated"));
        if (onSettingsUpdate) {
          onSettingsUpdate(data.settings);
        }
      })
      .catch((err) => {
        console.error("Settings update error:", err);
        setMessage({ type: "error", text: "Failed to save settings. Please try again." });
        setSaving(false);
      });
  };

  if (loading) {
    return (
      <div className="p-8 text-center">
        <div className="w-8 h-8 border-4 border-blue-900/30 border-t-blue-900 rounded-full animate-spin mx-auto"></div>
        <p className="text-sm text-gray-500 mt-3 font-semibold">Loading settings...</p>
      </div>
    );
  }

  return (
    <div>
      <div className="border-b border-gray-200 pb-6 mb-8 text-left">
        <h1 className="text-3xl font-extrabold text-blue-900">
          Website Settings
        </h1>
        <p className="text-sm text-gray-500 mt-1">Configure global platform details, metadata SEO, and site branding.</p>
      </div>

      <div className="max-w-6xl bg-white border border-gray-200 rounded-xl p-6 shadow-sm text-left">
        <form onSubmit={handleSubmit} className="space-y-6">
          <div>
            <label className="block text-sm font-bold text-blue-900 mb-2">
              Site Name
            </label>
            <input
              type="text"
              name="site_name"
              value={formData.site_name}
              onChange={handleChange}
              placeholder="Enter the Site Name"
              className="w-full border border-gray-300 focus:border-orange-500 focus:ring-1 focus:ring-orange-500 rounded-lg px-3 py-2 outline-none transition-all text-gray-800 text-sm"
              required
            />
          </div>

          <div>
            <label className="block text-sm font-bold text-blue-900 mb-2">
              Logo Image / Branding
            </label>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="flex flex-col">
                <span className="text-xs font-bold text-gray-500 mb-1.5">Enter Logo Image URL</span>
                <input
                  type="text"
                  name="logo_url"
                  value={formData.logo_url.startsWith("data:") ? "" : formData.logo_url}
                  onChange={handleChange}
                  placeholder="Enter the Logo link"
                  className="border border-gray-300 focus:border-orange-500 focus:ring-1 focus:ring-orange-500 rounded-lg px-3 py-2 outline-none transition-all text-gray-800 text-sm"
                />
              </div>

              <div className="flex flex-col">
                <span className="text-xs font-bold text-gray-500 mb-1.5">Upload Logo File</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleLogoUpload}
                  className="border border-gray-300 focus:border-orange-500 focus:ring-1 focus:ring-orange-500 rounded-lg px-3 py-2 outline-none transition-all text-gray-800 text-sm bg-white file:mr-4 file:py-1 file:px-3 file:rounded-md file:border-0 file:text-xs file:font-semibold file:bg-blue-50 file:text-blue-900 hover:file:bg-blue-100 cursor-pointer"
                />
              </div>
            </div>

            {formData.logo_url && (
              <div className="mt-4 flex items-center gap-3 bg-gray-50 border border-gray-200 rounded-lg p-3 w-max">
                <img
                  src={formData.logo_url}
                  alt="Logo Preview"
                  className="w-10 h-10 object-contain border border-gray-300 rounded bg-white"
                  onError={(e) => {
                    e.target.style.display = "none";
                  }}
                />
                <div className="text-left">
                  <p className="text-xs font-bold text-gray-700">Logo Preview</p>
                  <button
                    type="button"
                    onClick={() => setFormData({ ...formData, logo_url: "" })}
                    className="text-[10px] text-red-500 font-bold hover:underline cursor-pointer"
                  >
                    Remove Logo
                  </button>
                </div>
              </div>
            )}
            <span className="text-[10px] text-gray-400 mt-2 block">Choose either a remote URL or upload a local file (.png, .jpg, .svg).</span>
          </div>

          <div>
            <label className="block text-sm font-bold text-blue-900 mb-2">
              Meta Title
            </label>
            <input
              type="text"
              name="meta_title"
              value={formData.meta_title}
              onChange={handleChange}
              placeholder="Enter Meta Title"
              className="w-full border border-gray-300 focus:border-orange-500 focus:ring-1 focus:ring-orange-500 rounded-lg px-3 py-2 outline-none transition-all text-gray-800 text-sm"
              required
            />
            <span className="text-[10px] text-gray-400 mt-1 block">Updates the default tab title shown in web browsers.</span>
          </div>

          <div>
            <label className="block text-sm font-bold text-blue-900 mb-2">
              Meta Description
            </label>
            <textarea
              name="meta_description"
              value={formData.meta_description}
              onChange={handleChange}
              placeholder="Provide a description of this website for SEO benefits.."
              rows="4"
              className="w-full border border-gray-300 focus:border-orange-500 focus:ring-1 focus:ring-orange-500 rounded-lg px-3 py-2 outline-none transition-all text-gray-800 text-sm resize-none"
            />
            <span className="text-[10px] text-gray-400 mt-1 block">Updates the page description tag for search engines.</span>
          </div>

          <div>
            <label className="block text-sm font-bold text-blue-900 mb-2">
              Footer Description Text
            </label>
            <textarea
              name="footer_text"
              value={formData.footer_text}
              onChange={handleChange}
              placeholder="Enter Footer Description"
              rows="3"
              className="w-full border border-gray-300 focus:border-orange-500 focus:ring-1 focus:ring-orange-500 rounded-lg px-3 py-2 outline-none transition-all text-gray-800 text-sm resize-none"
              required
            />
            <span className="text-[10px] text-gray-400 mt-1 block">The description text displayed in the website footer.</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <label className="block text-sm font-bold text-blue-900 mb-2">
                Support Email
              </label>
              <input
                type="email"
                name="support_email"
                value={formData.support_email}
                onChange={handleChange}
                placeholder="Enter the Support Email"
                className="w-full border border-gray-300 focus:border-orange-500 focus:ring-1 focus:ring-orange-500 rounded-lg px-3 py-2 outline-none transition-all text-gray-800 text-sm"
                required
              />
              <span className="text-[10px] text-gray-400 mt-1 block">Support email displayed in the footer.</span>
            </div>

            <div>
              <label className="block text-sm font-bold text-blue-900 mb-2">
                Contact Number
              </label>
              <input
                type="text"
                name="contact_number"
                value={formData.contact_number}
                onChange={handleChange}
                placeholder="Enter the Contact Number"
                className="w-full border border-gray-300 focus:border-orange-500 focus:ring-1 focus:ring-orange-500 rounded-lg px-3 py-2 outline-none transition-all text-gray-800 text-sm"
                required
              />
              <span className="text-[10px] text-gray-400 mt-1 block">Contact phone number displayed in the footer.</span>
            </div>
          </div>

          <div>
            <label className="block text-sm font-bold text-blue-900 mb-2">
              Copyright Text
            </label>
            <input
              type="text"
              name="copyright_text"
              value={formData.copyright_text}
              onChange={handleChange}
              placeholder="© 2026 URL Shortener Platform. All rights reserved."
              className="w-full border border-gray-300 focus:border-orange-500 focus:ring-1 focus:ring-orange-500 rounded-lg px-3 py-2 outline-none transition-all text-gray-800 text-sm"
              required
            />
              <span className="text-[10px] text-gray-400 mt-1 block">Copyright text statement displayed at the bottom of pages.</span>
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
              <span>{saving ? "Saving Changes..." : "Save Changes"}</span>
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
  );
}

export default SiteSettings;
