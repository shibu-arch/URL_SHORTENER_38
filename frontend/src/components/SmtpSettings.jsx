import { useState, useEffect } from "react";
import {
  Eye,
  EyeOff,
  CheckCircle2,
  AlertCircle,
  RefreshCw
} from "lucide-react";

function SmtpSettings({ defaultTab = "smtp" }) {
  const [activeTab, setActiveTab] = useState(defaultTab); // "smtp" or "logs"
  const [smtpSettings, setSmtpSettings] = useState({
    email_enabled: true,
    provider: "SMTP",
    smtp_host: "",
    smtp_port: "",
    smtp_email: "",
    smtp_password: "",
    from_name: "",
    reply_email: "",
    resend_api_key: "",
    resend_from_email: "",
  });
  
  const [showPassword, setShowPassword] = useState(false);
  const [showApiKey, setShowApiKey] = useState(false);
  const [testEmail, setTestEmail] = useState("");
  const [testingEmail, setTestingEmail] = useState(false);
  const [saving, setSaving] = useState(false);
  
  // Logs states
  const [logs, setLogs] = useState([]);
  const [loadingLogs, setLoadingLogs] = useState(false);
  const [loadingSmtp, setLoadingSmtp] = useState(true);
  
  const [toast, setToast] = useState({ type: "", message: "" });

  const showToast = (type, message) => {
    setToast({ type, message });
    setTimeout(() => {
      setToast({ type: "", message: "" });
    }, 4000);
  };

  const fetchSmtpSettings = () => {
    setLoadingSmtp(true);
    const adminToken = localStorage.getItem("adminToken");
    fetch("http://localhost:5000/api/admin/email-settings", {
      headers: {
        authorization: adminToken,
      },
    })
      .then((res) => {
        if (!res.ok) throw new Error("Failed to load SMTP settings");
        return res.json();
      })
      .then((data) => {
        setSmtpSettings({
          email_enabled: data.email_enabled !== undefined ? data.email_enabled : true,
          provider: data.provider || "SMTP",
          smtp_host: data.smtp_host || "",
          smtp_port: data.smtp_port || "",
          smtp_email: data.smtp_email || "",
          smtp_password: data.smtp_password_masked || data.smtp_password || "",
          from_name: data.from_name || "",
          reply_email: data.reply_email || "",
          resend_api_key: data.resend_api_key_masked || data.resend_api_key || "",
          resend_from_email: data.resend_from_email || "",
        });
        setLoadingSmtp(false);
      })
      .catch((err) => {
        console.error(err);
        showToast("error", "Error loading SMTP configuration");
        setLoadingSmtp(false);
      });
  };

  const fetchLogs = () => {
    setLoadingLogs(true);
    const adminToken = localStorage.getItem("adminToken");
    fetch("http://localhost:5000/api/admin/email-logs", {
      headers: {
        authorization: adminToken,
      },
    })
      .then((res) => {
        if (!res.ok) throw new Error("Failed to fetch logs");
        return res.json();
      })
      .then((data) => {
        setLogs(Array.isArray(data) ? data : []);
        setLoadingLogs(false);
      })
      .catch((err) => {
        console.error(err);
        showToast("error", "Failed to retrieve recent email logs");
        setLoadingLogs(false);
      });
  };

  useEffect(() => {
    fetchSmtpSettings();
    fetchLogs();
  }, []);

  useEffect(() => {
    if (activeTab === "logs") {
      fetchLogs();
    }
  }, [activeTab]);

  useEffect(() => {
    if (defaultTab) {
      setActiveTab(defaultTab);
    }
  }, [defaultTab]);

  const handleSaveSmtp = (e) => {
    e.preventDefault();
    setSaving(true);
    const adminToken = localStorage.getItem("adminToken");

    fetch("http://localhost:5000/api/admin/email-settings", {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        authorization: adminToken,
      },
      body: JSON.stringify(smtpSettings),
    })
      .then((res) => {
        if (!res.ok) throw new Error("Failed to update email settings");
        return res.json();
      })
      .then(() => {
        showToast("success", "Email settings saved successfully!");
        setSaving(false);
        fetchSmtpSettings();
      })
      .catch((err) => {
        console.error(err);
        showToast("error", "Failed to save email settings");
        setSaving(false);
      });
  };

  const handleSendTestEmail = (e) => {
    e.preventDefault();
    if (!testEmail) return;

    setTestingEmail(true);
    const adminToken = localStorage.getItem("adminToken");

    fetch("http://localhost:5000/api/admin/email-settings/test", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        authorization: adminToken,
      },
      body: JSON.stringify({ test_email: testEmail }),
    })
      .then((res) => {
        if (!res.ok) return res.json().then(data => { throw new Error(data.error || "Failed test") });
        return res.json();
      })
      .then((data) => {
        showToast("success", data.message || "Test email sent successfully!");
        setTestingEmail(false);
        setTestEmail("");
        fetchLogs();
      })
      .catch((err) => {
        console.error(err);
        showToast("error", err.message || "Failed to send test email. Verify configuration.");
        setTestingEmail(false);
      });
  };

  const formatLogDate = (dateString) => {
    try {
      const date = new Date(dateString);
      const day = String(date.getDate()).padStart(2, '0');
      const month = date.toLocaleString('default', { month: 'short' });
      const year = date.getFullYear();
      const hours = String(date.getHours()).padStart(2, '0');
      const mins = String(date.getMinutes()).padStart(2, '0');
      return `${day}-${month}-${year} ${hours}:${mins}`;
    } catch {
      return dateString;
    }
  };

  return (
    <div className="space-y-6">
      {/* Toast Notification */}
      {toast.message && (
        <div
          className={`fixed top-5 right-5 flex items-center gap-3 px-5 py-3 rounded-lg shadow-lg transition-all duration-300 z-50 animate-bounce ${
            toast.type === "success"
              ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
              : "bg-rose-50 text-rose-800 border border-rose-200"
          }`}
        >
          {toast.type === "success" ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
          )}
          <span className="text-xs font-semibold">{toast.message}</span>
        </div>
      )}

      <div className="border-b border-gray-200 pb-6 mb-8 text-left">
        <h1 className="text-3xl font-extrabold text-blue-900">
          Email Provider Settings
        </h1>
        <p className="text-sm text-gray-500 mt-1">Configure SMTP/Resend credentials and monitor delivery logs.</p>
      </div>

      <div className="flex border-b border-slate-200">
        <button
          onClick={() => setActiveTab("smtp")}
          className={`px-4 py-2.5 text-sm font-semibold border-b-2 transition-all duration-150 cursor-pointer ${
            activeTab === "smtp"
              ? "border-orange-500 text-orange-600 font-bold"
              : "border-transparent text-slate-500 hover:text-slate-700 hover:border-slate-300"
          }`}
        >
          Email Provider
        </button>
        <button
          onClick={() => setActiveTab("logs")}
          className={`px-4 py-2.5 text-sm font-semibold border-b-2 transition-all duration-150 cursor-pointer ${
            activeTab === "logs"
              ? "border-orange-500 text-orange-600 font-bold"
              : "border-transparent text-slate-500 hover:text-slate-700 hover:border-slate-300"
          }`}
        >
          Recent Emails
        </button>
      </div>

      <div className="mt-6">
        {activeTab === "smtp" ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            <div className="lg:col-span-8">
              {loadingSmtp ? (
                <div className="flex items-center justify-center min-h-[300px] bg-white border border-slate-200 rounded-xl">
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-orange-500"></div>
                </div>
              ) : (
                <form
                  onSubmit={handleSaveSmtp}
                  className="bg-white border border-slate-200 rounded-xl shadow-sm p-6 space-y-5"
                >
                  {/* Email Sending Status Toggle */}
                  <div className="flex items-center justify-between p-4 bg-slate-50 border border-slate-200/50 rounded-xl mb-6">
                    <div className="space-y-0.5 text-left">
                      <span className="text-sm font-bold text-slate-800 block">
                        Email Sending Status
                      </span>
                      <span className="text-xs text-slate-500 block leading-normal">
                        Toggle to enable or disable all outgoing email messages from the platform.
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSmtpSettings({ ...smtpSettings, email_enabled: !smtpSettings.email_enabled })}
                      className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out outline-none ${
                        smtpSettings.email_enabled ? "bg-orange-500" : "bg-slate-200"
                      }`}
                    >
                      <span
                        className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                          smtpSettings.email_enabled ? "translate-x-5" : "translate-x-0"
                        }`}
                      />
                    </button>
                  </div>

                  {/* Email Provider Selector Dropdown */}
                  <div className="space-y-1.5 text-left mb-6">
                    <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider">
                      Email Provider
                    </label>
                    <select
                      value={smtpSettings.provider}
                      onChange={(e) => setSmtpSettings({ ...smtpSettings, provider: e.target.value })}
                      className="w-full max-w-xs px-3.5 py-2.5 rounded-lg border border-slate-200 bg-white focus:border-orange-500 focus:ring-1 focus:ring-orange-500 transition-all text-sm font-bold text-slate-800 outline-none cursor-pointer"
                    >
                      <option value="SMTP">SMTP (Standard Protocol)</option>
                      <option value="RESEND">Resend (Modern Email API)</option>
                    </select>
                  </div>

                  {smtpSettings.provider === "RESEND" ? (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                      <div className="space-y-1.5 md:col-span-2">
                        <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider">
                          Resend API Key
                        </label>
                        <div className="relative">
                          <input
                            type={showApiKey ? "text" : "password"}
                            required
                            placeholder="re_••••••••"
                            value={smtpSettings.resend_api_key}
                            onChange={(e) =>
                              setSmtpSettings({ ...smtpSettings, resend_api_key: e.target.value })
                            }
                            className="w-full pl-3 pr-10 py-2 rounded-lg border border-slate-200 focus:border-orange-500 focus:ring-1 focus:ring-orange-500 transition-all text-sm font-mono text-slate-800 outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => setShowApiKey(!showApiKey)}
                            className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-655 transition-all cursor-pointer"
                          >
                            {showApiKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                          </button>
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider">
                          From Email
                        </label>
                        <input
                          type="email"
                          required
                          placeholder="e.g. onboarding@resend.dev"
                          value={smtpSettings.resend_from_email}
                          onChange={(e) =>
                            setSmtpSettings({ ...smtpSettings, resend_from_email: e.target.value })
                          }
                          className="w-full px-3 py-2 rounded-lg border border-slate-200 focus:border-orange-500 focus:ring-1 focus:ring-orange-500 transition-all text-sm font-semibold text-slate-800 outline-none"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider">
                          From Name
                        </label>
                        <input
                          type="text"
                          required
                          placeholder="e.g. URL Shortener"
                          value={smtpSettings.from_name}
                          onChange={(e) =>
                            setSmtpSettings({ ...smtpSettings, from_name: e.target.value })
                          }
                          className="w-full px-3 py-2 rounded-lg border border-slate-200 focus:border-orange-500 focus:ring-1 focus:ring-orange-500 transition-all text-sm font-semibold text-slate-800 outline-none"
                        />
                      </div>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                      <div className="space-y-1.5">
                        <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider">
                          SMTP Host
                        </label>
                        <input
                          type="text"
                          required
                          placeholder="Enter SMTP host"
                          value={smtpSettings.smtp_host}
                          onChange={(e) =>
                            setSmtpSettings({ ...smtpSettings, smtp_host: e.target.value })
                          }
                          className="w-full px-3 py-2 rounded-lg border border-slate-200 focus:border-orange-500 focus:ring-1 focus:ring-orange-500 transition-all text-sm font-semibold text-slate-800 outline-none"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider">
                          SMTP Port
                        </label>
                        <input
                          type="number"
                          required
                          placeholder="Enter SMTP Port 587 or 465"
                          value={smtpSettings.smtp_port}
                          onChange={(e) =>
                            setSmtpSettings({ ...smtpSettings, smtp_port: e.target.value })
                          }
                          className="w-full px-3 py-2 rounded-lg border border-slate-200 focus:border-orange-500 focus:ring-1 focus:ring-orange-500 transition-all text-sm font-semibold text-slate-800 outline-none"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider">
                          SMTP Email
                        </label>
                        <input
                          type="email"
                          required
                          placeholder="Enter Email"
                          value={smtpSettings.smtp_email}
                          onChange={(e) =>
                            setSmtpSettings({ ...smtpSettings, smtp_email: e.target.value })
                          }
                          className="w-full px-3 py-2 rounded-lg border border-slate-200 focus:border-orange-500 focus:ring-1 focus:ring-orange-500 transition-all text-sm font-semibold text-slate-800 outline-none"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider">
                          SMTP Password
                        </label>
                        <div className="relative">
                          <input
                            type={showPassword ? "text" : "password"}
                            required
                            placeholder="••••••••"
                            value={smtpSettings.smtp_password}
                            onChange={(e) =>
                              setSmtpSettings({ ...smtpSettings, smtp_password: e.target.value })
                            }
                            className="w-full pl-3 pr-10 py-2 rounded-lg border border-slate-200 focus:border-orange-500 focus:ring-1 focus:ring-orange-500 transition-all text-sm font-mono text-slate-800 outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => setShowPassword(!showPassword)}
                            className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-655 transition-all cursor-pointer"
                          >
                            {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                          </button>
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider">
                          From Name
                        </label>
                        <input
                          type="text"
                          required
                          placeholder="Enter From Name"
                          value={smtpSettings.from_name}
                          onChange={(e) =>
                            setSmtpSettings({ ...smtpSettings, from_name: e.target.value })
                          }
                          className="w-full px-3 py-2 rounded-lg border border-slate-200 focus:border-orange-500 focus:ring-1 focus:ring-orange-500 transition-all text-sm font-semibold text-slate-800 outline-none"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider">
                          Reply To Email
                        </label>
                        <input
                          type="email"
                          required
                          placeholder="Enter reply to email"
                          value={smtpSettings.reply_email}
                          onChange={(e) =>
                            setSmtpSettings({ ...smtpSettings, reply_email: e.target.value })
                          }
                          className="w-full px-3 py-2 rounded-lg border border-slate-200 focus:border-orange-500 focus:ring-1 focus:ring-orange-500 transition-all text-sm font-semibold text-slate-800 outline-none"
                        />
                      </div>
                    </div>
                  )}

                  <div className="pt-4 border-t border-slate-100 flex justify-end">
                    <button
                      type="submit"
                      disabled={saving}
                      className="px-5 py-2 bg-orange-500 hover:bg-orange-600 text-white rounded-lg text-sm font-bold shadow-sm hover:shadow active:scale-95 transition-all cursor-pointer disabled:opacity-50"
                    >
                      {saving ? "Saving..." : "Save Settings"}
                    </button>
                  </div>
                </form>
              )}
            </div>

            {/* <div className="lg:col-span-4">
              <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-sm space-y-4">
                <span className="text-sm font-bold text-blue-900 uppercase tracking-wider block">
                  Test Connection
                </span>
                <p className="text-xs text-slate-500 leading-relaxed">
                  Send a test message using the active SMTP settings to verify host, port, and authentication.
                </p>

                <form onSubmit={handleSendTestEmail} className="space-y-3 pt-2">
                  <div className="space-y-1.5">
                    <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider">
                      Recipient Email
                    </label>
                    <input
                      type="email"
                      required
                      placeholder="Enter recipient email"
                      value={testEmail}
                      onChange={(e) => setTestEmail(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-slate-200 focus:border-orange-500 focus:ring-1 focus:ring-orange-500 transition-all text-sm font-semibold text-slate-800 outline-none"
                    /> 
                  </div>
                  <button
                    type="submit"
                    disabled={testingEmail || !testEmail}
                    className="w-full flex items-center justify-center px-4 py-2 bg-blue-900 hover:bg-blue-955 text-white rounded-lg text-xs font-bold transition-all shadow hover:shadow cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {testingEmail ? "Sending..." : "Send Test Email"}
                  </button>
                </form>
              </div>
            </div> */}
          </div>
        ) : (
          <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 flex justify-between items-center bg-slate-50">
              <span className="text-sm font-bold text-blue-900 uppercase tracking-wider">
                Logs
              </span>
              <button
                onClick={fetchLogs}
                disabled={loadingLogs}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 hover:border-slate-300 text-xs font-bold text-slate-600 bg-white shadow-sm hover:shadow active:scale-95 transition-all cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`w-3 h-3 ${loadingLogs ? "animate-spin" : ""}`} />
                Refresh Logs
              </button>
            </div>

            <div className="overflow-x-auto">
              {loadingLogs && logs.length === 0 ? (
                <div className="flex items-center justify-center min-h-[200px]">
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-orange-500"></div>
                </div>
              ) : logs.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-12 text-center text-slate-500">
                  <div className="font-semibold text-sm">No email activity found.</div>
                </div>
              ) : (
                <table className="w-full border-collapse text-left">
                  <thead>
                    <tr className="bg-slate-50 text-[10px] uppercase font-bold text-slate-400 tracking-wider border-b border-slate-100">
                      <th className="px-6 py-3.5">Recipient Email</th>
                      <th className="px-6 py-3.5">Template Used</th>
                      <th className="px-6 py-3.5">Subject</th>
                      <th className="px-6 py-3.5">Status</th>
                      <th className="px-6 py-3.5">Date & Time</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm font-semibold text-slate-700">
                    {logs.map((log) => (
                      <tr key={log.id} className="hover:bg-slate-50/50 transition-all duration-150">
                        <td className="px-6 py-4 font-bold text-blue-900">{log.recipient_email}</td>
                        <td className="px-6 py-4 font-normal text-slate-600">
                          {log.template_name || "Custom Test"}
                        </td>
                        <td className="px-6 py-4 font-normal text-slate-600">{log.subject}</td>
                        <td className="px-6 py-4">
                          <span className={`inline-block px-2 py-0.5 rounded text-xs font-bold ${
                            log.status === "Sent"
                              ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                              : "bg-rose-50 text-rose-700 border border-rose-200"
                          }`}>
                            {log.status}
                          </span>
                        </td>
                        <td className="px-6 py-4 text-xs font-bold text-slate-400">
                          {formatLogDate(log.created_at)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default SmtpSettings;
