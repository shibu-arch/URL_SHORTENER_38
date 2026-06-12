import { Link } from "react-router-dom";
import { Link2, FileText } from "lucide-react";
import Footer from "../components/Footer";

function TermsAndConditions() {
  return (
    <div className="flex flex-col min-h-screen bg-gray-50">
      {/* Navbar */}
      <nav className="sticky top-0 z-50 bg-white border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-6 md:px-10 py-4 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2.5">
            <Link2 className="w-7 h-7 text-blue-900" />
            <span className="text-xl font-extrabold text-blue-900">
              <span className="text-orange-500">URL</span> Shortener
            </span>
          </Link>
          <div className="flex items-center gap-4">
            <Link
              to="/"
              className="text-blue-900 font-medium hover:text-orange-500 transition-colors"
            >
              Back to Home
            </Link>
          </div>
        </div>
      </nav>

      {/* Main Content */}
      <main className="flex-grow max-w-3xl w-full mx-auto mt-12 px-6 py-8">
        <div className="border border-gray-200 rounded-xl p-8 bg-white shadow-sm text-left">
          <div className="flex items-center gap-3 border-b border-gray-100 pb-6 mb-6">
            <FileText className="w-8 h-8 text-orange-500" />
            <h1 className="text-3xl font-extrabold text-blue-900">
              Terms & Conditions
            </h1>
          </div>

          <div className="prose max-w-none text-gray-650 flex flex-col gap-6">
            <p className="text-sm text-gray-500">
              Last updated: June 4, 2026
            </p>

            <section>
              <h2 className="text-lg font-bold text-blue-900 mb-2">
                1. Acceptable Use Policy
              </h2>
              <p className="text-sm leading-relaxed">
                Users are solely responsible for the URLs they create. You agree not to shorten links leading to spam, malware, phishing sites, illegal content, or intellectual property infringements.
              </p>
            </section>

            <section>
              <h2 className="text-lg font-bold text-blue-900 mb-2">
                2. Free Account Limits
              </h2>
              <p className="text-sm leading-relaxed">
                Free accounts are limited to a maximum of 10 active shortened URLs. Guest accounts can shorten up to 5 URLs. We reserve the right to modify these limits or prune inactive links.
              </p>
            </section>

            <section>
              <h2 className="text-lg font-bold text-blue-900 mb-2">
                3. Link Expiration
              </h2>
              <p className="text-sm leading-relaxed">
                Links can optionally be configured with an expiry date. Once expired, they return a 410 Expired status and will no longer redirect to the destination site.
              </p>
            </section>

            <section>
              <h2 className="text-lg font-bold text-blue-900 mb-2">
                4. Liability Disclaimer
              </h2>
              <p className="text-sm leading-relaxed">
                The URL Shortener Platform is provided "as is" without warranties of any kind. We are not responsible for link redirection availability or third-party web content safety.
              </p>
            </section>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}

export default TermsAndConditions;
