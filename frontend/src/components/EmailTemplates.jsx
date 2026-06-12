import { useState, useEffect } from "react";
import { CheckCircle2, AlertCircle } from "lucide-react";

function EmailTemplates() {
  const [templates, setTemplates] = useState([]);
  const [selectedTemplate, setSelectedTemplate] = useState(null);
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState({ type: "", message: "" });

  const fetchTemplates = () => {
    const adminToken = localStorage.getItem("adminToken");
    setLoading(true);
    fetch("http://localhost:5000/api/admin/email-templates", {
      headers: {
        authorization: adminToken,
      },
    })
      .then((res) => {
        if (!res.ok) throw new Error("Failed to fetch email templates");
        return res.json();
      })
      .then((data) => {
        setTemplates(data);
        if (data.length > 0) {
          handleSelectTemplate(data[0]);
        }
        setLoading(false);
      })
      .catch((err) => {
        console.error(err);
        showToast("error", "Error loading templates from server");
        setLoading(false);
      });
  };

  useEffect(() => {
    fetchTemplates();
  }, []);

  const handleSelectTemplate = (tpl) => {
    setSelectedTemplate(tpl);
    setSubject(tpl.subject);
    setBody(tpl.body);
  };

  const showToast = (type, message) => {
    setToast({ type, message });
    setTimeout(() => {
      setToast({ type: "", message: "" });
    }, 4000);
  };

  const handleSave = (e) => {
    e.preventDefault();
    if (!selectedTemplate) return;

    setSaving(true);
    const adminToken = localStorage.getItem("adminToken");

    fetch(`http://localhost:5000/api/admin/email-templates/${selectedTemplate.id}`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        authorization: adminToken,
      },
      body: JSON.stringify({
        template_name: selectedTemplate.template_name,
        subject,
        body,
      }),
    })
      .then((res) => {
        if (!res.ok) throw new Error("Failed to save template");
        return res.json();
      })
      .then((data) => {
        showToast("success", `Template updated successfully!`);
        setTemplates((prev) =>
          prev.map((tpl) => (tpl.id === selectedTemplate.id ? data.template : tpl))
        );
        setSelectedTemplate(data.template);
        setSaving(false);
      })
      .catch((err) => {
        console.error(err);
        showToast("error", "Failed to update email template");
        setSaving(false);
      });
  };

  const insertVariable = (variableName) => {
    const textarea = document.getElementById("template-body-textarea");
    if (!textarea) return;

    const startPos = textarea.selectionStart;
    const endPos = textarea.selectionEnd;
    const placeholder = `{{${variableName}}}`;
    
    const newBody = body.substring(0, startPos) + placeholder + body.substring(endPos);
    setBody(newBody);

    setTimeout(() => {
      textarea.focus();
      textarea.selectionStart = textarea.selectionEnd = startPos + placeholder.length;
    }, 50);
  };

  const availableVariables = [
    { key: "name", label: "Recipient Name", desc: "First/Last name of user" },
    { key: "site_name", label: "Site Name", desc: "Name of your shortener platform" },
    { key: "original_url", label: "Original URL", desc: "The long redirect destination URL" },
    { key: "short_url", label: "Shortened URL", desc: "The generated short URL link" },
    { key: "expiry_date", label: "Expiry Date", desc: "Expiration date of the link" },
    { key: "reset_link", label: "Reset Password Link", desc: "Security recovery link" },
    { key: "otp", label: "Login OTP", desc: "One-Time Password code" },
    { key: "new_expiry", label: "New Expiry Date", desc: "Premium plan expiry date" },
    { key: "amount", label: "Amount Paid", desc: "Subscription fee paid" }
  ];

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-orange-500"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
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
          Templates
        </h1>
        <p className="text-sm text-gray-500 mt-1">Manage email templates used by the platform.</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-3 space-y-2">
          <div className="flex flex-col space-y-1.5">
            {templates.map((tpl) => {
              const isSelected = selectedTemplate?.id === tpl.id;
              return (
                <button
                  key={tpl.id}
                  onClick={() => handleSelectTemplate(tpl)}
                  className={`w-full text-left py-2 px-3 rounded-lg text-sm font-semibold transition-all duration-150 cursor-pointer ${
                    isSelected
                      ? "text-orange-600 bg-orange-50/60 font-bold"
                      : "text-slate-600 hover:text-slate-900 hover:bg-slate-50"
                  }`}
                >
                  {isSelected ? "▶ " : ""}
                  {tpl.template_name}
                </button>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-9">
          {selectedTemplate ? (
            <form
              onSubmit={handleSave}
              className="bg-white border border-slate-200 rounded-xl shadow-sm p-6 space-y-5"
            >
              <div>
                <h4 className="text-lg font-bold text-slate-800">
                  {selectedTemplate.template_name} Template
                </h4>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider">
                  Subject
                </label>
                <input
                  type="text"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  required
                  placeholder="Enter email subject"
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 focus:border-orange-500 focus:ring-1 focus:ring-orange-500 transition-all text-sm font-semibold text-slate-800 outline-none"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider">
                  Body
                </label>
                <textarea
                  id="template-body-textarea"
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  required
                  rows={12}
                  placeholder="Enter email body text..."
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 focus:border-orange-500 focus:ring-1 focus:ring-orange-500 transition-all text-sm font-mono outline-none text-slate-700 leading-relaxed"
                />
              </div>

              <div className="text-xs space-y-1.5 pt-1">
                <span className="font-semibold text-slate-500">Variables:</span>
                <div className="flex flex-wrap gap-1.5">
                  {availableVariables.map((variable) => (
                    <button
                      type="button"
                      key={variable.key}
                      onClick={() => insertVariable(variable.key)}
                      title={variable.desc}
                      className="px-2 py-1 rounded bg-slate-100 hover:bg-slate-200 text-[10px] font-semibold text-slate-600 hover:text-slate-800 transition-all cursor-pointer"
                    >
                      {"{{"}{variable.key}{"}}"}
                    </button>
                  ))}
                </div>
              </div>

              <div className="pt-4 border-t border-slate-100 flex justify-end">
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 bg-orange-500 hover:bg-orange-600 text-white rounded-lg text-sm font-bold shadow-sm hover:shadow active:scale-95 transition-all cursor-pointer disabled:opacity-50"
                >
                  {saving ? "Saving..." : "Save Changes"}
                </button>
              </div>
            </form>
          ) : (
            <div className="h-full bg-slate-50 border border-dashed border-slate-300 rounded-xl flex flex-col items-center justify-center p-10 text-center">
              <div className="font-bold text-slate-600">No template selected</div>
              <p className="text-xs text-slate-400 mt-1">
                Select a template from the list on the left to start editing.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default EmailTemplates;
