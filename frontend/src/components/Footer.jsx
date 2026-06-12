import { Link2 } from "lucide-react";
import { Link } from "react-router-dom";
import { useSettings } from "../context/SettingsContext";

function Footer() {
  const { settings } = useSettings();

  return (
    <footer className="border-t border-gray-300 bg-slate-900 py-10 mt-auto">
      <div className="max-w-6xl mx-auto px-6">

        <div className="grid md:grid-cols-3 gap-8 text-left">

          {/* Brand */}
          <div>
            <div className="flex items-center gap-2.5 mb-3">
              {settings.logo_url ? (
                <img src={settings.logo_url} alt="Logo" className="h-8 w-auto max-w-[120px] object-contain rounded" />
              ) : (
                <Link2 className="w-5 h-5 text-white" />
              )}

              <h3 className="text-white font-bold text-lg leading-none">
                {settings.site_name}
              </h3>
            </div>

            <p className="text-gray-400 text-sm leading-relaxed">
              {settings.footer_text}
            </p>
          </div>

          {/* Features */}
          <div>
            <h3 className="text-white font-bold mb-3">
              Features
            </h3>

            <ul className="space-y-2 text-sm text-gray-400">
              <li>URL Shortening</li>
              <li>Click Analytics</li>
              <li>Link Management</li>
              <li>Expiry Tracking</li>
            </ul>
          </div>

          {/* Contact */}
          <div>
            <h3 className="text-white font-bold mb-3">
              Contact & Support
            </h3>

            <ul className="space-y-2 text-sm text-gray-400">
              <li>Email: {settings.support_email}</li>
              <li>Phone: {settings.contact_number}</li>
            </ul>
          </div>

        </div>

        <div className="border-t border-slate-700 mt-8 pt-6 flex flex-col md:flex-row justify-between items-center gap-4">

          <p className="text-gray-500 text-sm">
            {settings.copyright_text}
          </p>

          <div className="flex gap-6 text-sm text-gray-400">
            <Link to="/privacy-policy" className="hover:text-white transition-colors">
              Privacy Policy
            </Link>

            <Link to="/terms-and-conditions" className="hover:text-white transition-colors">
              Terms & Conditions
            </Link>
          </div>

        </div>

      </div>
    </footer>
  );
}

export default Footer;