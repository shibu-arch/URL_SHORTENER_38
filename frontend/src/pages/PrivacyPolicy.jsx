import { Link } from "react-router-dom";
import { Link2, Shield } from "lucide-react";
import Footer from "../components/Footer";

function PrivacyPolicy() {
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
            <Shield className="w-8 h-8 text-orange-500" />
            <h1 className="text-3xl font-extrabold text-blue-900">
              Privacy Policy
            </h1>
          </div>

          <div className="prose max-w-none text-gray-650 flex flex-col gap-6">
            <p className="text-sm text-gray-500">
              Last updated: June 4, 2026
            </p>

            <section>
              <h2 className="text-lg font-bold text-blue-900 mb-2">
                1. Information We Collect
              </h2>
              <p className="text-sm leading-relaxed">
                We store account information (such as your full name, email address, and hashed password) when you sign up. We also store the shortened URLs you create, destination URLs, custom aliases, creation timestamps, and access click counts.
              </p>
            </section>

            <section>
              <h2 className="text-lg font-bold text-blue-900 mb-2">
                2. How We Use Information
              </h2>
              <p className="text-sm leading-relaxed">
                Your data is used to provide the URL shortening service, authenticate your login sessions, manage your custom URL list, and generate clicks/analytics for your links. We do not sell or share your personal information with third parties.
              </p>
            </section>

            <section>
              <h2 className="text-lg font-bold text-blue-900 mb-2">
                3. Cookies and Storage
              </h2>
              <p className="text-sm leading-relaxed">
                We use browser localStorage to maintain your secure authorization tokens and handle temporary guest usage metrics to limit guest usage correctly.
              </p>
            </section>

            <section>
              <h2 className="text-lg font-bold text-blue-900 mb-2">
                4. Security
              </h2>
              <p className="text-sm leading-relaxed">
                Passwords are safely hashed on our servers using industry-standard hashing algorithms (bcrypt). We take reasonable measures to protect your credentials, but please ensure you use a strong, unique password.
              </p>
            </section>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}

export default PrivacyPolicy;
