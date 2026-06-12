import { useState } from "react";
import { X, AlertCircle } from "lucide-react";

function UrlsTable({ urls, users = [], onRefresh }) {
  const todayStr = new Date().toISOString().split("T")[0];

  const [selectedUrl, setSelectedUrl] = useState(null);
  const [activeModal, setActiveModal] = useState(null);
  const [activeDropdown, setActiveDropdown] = useState(null);

  const [searchTerm, setSearchTerm] = useState("");
  const [addUrlFormData, setAddUrlFormData] = useState({ original: "", alias: "", expiry: "", userId: "" });
  const [creatingUrl, setCreatingUrl] = useState(false);

  const [editFormData, setEditFormData] = useState({ original: "", alias: "", expiry: "" });
  const [savingUrl, setSavingUrl] = useState(false);
  const [deletingUrl, setDeletingUrl] = useState(false);
  const [message, setMessage] = useState({ type: "", text: "" });

  const openAddUrlModal = () => {
    setAddUrlFormData({ original: "", alias: "", expiry: "", userId: "" });
    setMessage({ type: "", text: "" });
    setActiveModal("add");
  };

  const handleAddSubmit = (e) => {
    e.preventDefault();
    setCreatingUrl(true);
    setMessage({ type: "", text: "" });

    const adminToken = localStorage.getItem("adminToken");
    fetch("http://localhost:5000/api/admin/urls", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        authorization: adminToken,
      },
      body: JSON.stringify(addUrlFormData),
    })
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Failed to create URL");
        return data;
      })
      .then(() => {
        setCreatingUrl(false);
        setMessage({ type: "success", text: "Short URL created successfully!" });
        if (onRefresh) onRefresh();
        setTimeout(closeModals, 1000);
      })
      .catch((err) => {
        console.error(err);
        setMessage({ type: "error", text: err.message || "Failed to create URL." });
        setCreatingUrl(false);
      });
  };

  const openEditModal = (url) => {
    setSelectedUrl(url);
    setEditFormData({
      original: url.original,
      alias: url.alias,
      expiry: url.expiry === "No Expiry" ? "" : url.expiry,
    });
    setMessage({ type: "", text: "" });
    setActiveModal("edit");
  };

  const openDeleteModal = (url) => {
    setSelectedUrl(url);
    setMessage({ type: "", text: "" });
    setActiveModal("delete");
  };

  const closeModals = () => {
    setSelectedUrl(null);
    setActiveModal(null);
    setMessage({ type: "", text: "" });
  };

  const handleEditSubmit = (e) => {
    e.preventDefault();
    setSavingUrl(true);
    setMessage({ type: "", text: "" });

    const adminToken = localStorage.getItem("adminToken");
    fetch(`http://localhost:5000/api/admin/urls/${selectedUrl.id}`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        authorization: adminToken,
      },
      body: JSON.stringify(editFormData),
    })
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Failed to update URL");
        return data;
      })
      .then(() => {
        setSavingUrl(false);
        setMessage({ type: "success", text: "Short URL details updated successfully!" });
        if (onRefresh) onRefresh();
        setTimeout(closeModals, 1000);
      })
      .catch((err) => {
        console.error(err);
        setMessage({ type: "error", text: err.message || "Failed to update URL." });
        setSavingUrl(false);
      });
  };

  const handleDeleteSubmit = () => {
    setDeletingUrl(true);
    setMessage({ type: "", text: "" });

    const adminToken = localStorage.getItem("adminToken");
    fetch(`http://localhost:5000/api/admin/urls/${selectedUrl.id}`, {
      method: "DELETE",
      headers: {
        authorization: adminToken,
      },
    })
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Failed to delete URL");
        return data;
      })
      .then(() => {
        setDeletingUrl(false);
        setMessage({ type: "success", text: "Shortened link deleted successfully!" });
        if (onRefresh) onRefresh();
        setTimeout(closeModals, 1000);
      })
      .catch((err) => {
        console.error(err);
        setMessage({ type: "error", text: err.message || "Failed to delete URL." });
        setDeletingUrl(false);
      });
  };

  const filteredUrls = urls.filter(
    (url) =>
      (url.original || "").toLowerCase().includes(searchTerm.toLowerCase()) ||
      (url.alias || "").toLowerCase().includes(searchTerm.toLowerCase()) ||
      (url.full_name || "").toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div>
      <div className="border-b border-gray-200 pb-6 mb-8 text-left">
        <h1 className="text-3xl font-extrabold text-blue-900">
          Platform URLs
        </h1>
        <p className="text-sm text-gray-500 mt-1">Monitor, edit, and delete shortened URLs active on the platform.</p>
      </div>
      <div className="flex flex-col md:flex-row justify-between items-center gap-4 mb-6">
        <input
          type="text"
          placeholder="Search URLs..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="border border-gray-350 focus:border-orange-500 focus:ring-1 focus:ring-orange-500 rounded-lg px-3 py-2 w-full md:w-80 outline-none text-sm font-semibold text-slate-700 bg-white"
        />
        <button
          onClick={openAddUrlModal}
          className="bg-orange-500 hover:bg-orange-600 text-white px-5 py-2 rounded-lg font-bold shadow-sm active:scale-95 transition-all text-sm cursor-pointer"
        >
          Add URL
        </button>
      </div>
      <div className="border border-gray-200 rounded-xl bg-white overflow-hidden shadow-sm text-left">
        {urls.length === 0 ? (
          <div className="p-16 text-center text-slate-500 flex flex-col items-center justify-center gap-2">
            <p className="text-sm font-semibold">No URLs found.</p>
          </div>
        ) : filteredUrls.length === 0 ? (
          <div className="p-16 text-center text-slate-500 flex flex-col items-center justify-center gap-2">
            <p className="text-sm font-semibold">No matching URLs found.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-gray-50 border-b border-gray-200">
                  <th className="p-4 text-xs font-bold text-blue-900 uppercase tracking-wider">Short URL</th>
                  <th className="p-4 text-xs font-bold text-blue-900 uppercase tracking-wider">Original URL</th>
                  <th className="p-4 text-xs font-bold text-blue-900 uppercase tracking-wider">Owner</th>
                  <th className="p-4 text-xs font-bold text-blue-900 uppercase tracking-wider text-center">Clicks</th>
                  <th className="p-4 text-xs font-bold text-blue-900 uppercase tracking-wider">Expiry</th>
                  <th className="p-4 text-xs font-bold text-blue-900 uppercase tracking-wider text-center">Status</th>
                  <th className="p-4 text-xs font-bold text-blue-900 uppercase tracking-wider text-center">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200 text-slate-700 font-semibold">
                {filteredUrls.map((url) => {
                  const isExpired =
                    url.expiry !== "No Expiry" &&
                    url.expiry < todayStr;

                  return (
                    <tr key={url.id} className="hover:bg-gray-50 transition-colors border-b border-gray-100 last:border-b-0">
                      <td className="p-4 text-sm font-bold text-blue-900 font-mono">
                        <a
                          href={url.short}
                          target="_blank"
                          rel="noreferrer"
                          className="hover:text-orange-500 hover:underline"
                        >
                          {url.alias}
                        </a>
                      </td>
                      <td className="p-4 text-sm text-slate-500 truncate max-w-xs font-normal" title={url.original}>
                        <a
                          href={url.original}
                          target="_blank"
                          rel="noreferrer"
                          className="hover:text-orange-500 hover:underline"
                        >
                          {url.original}
                        </a>
                      </td>
                      <td className="p-4 text-sm">
                        {url.full_name ? (
                          <div>
                            <p className="font-semibold text-gray-750 leading-none">{url.full_name}</p>
                            <span className="text-[10px] text-gray-400 font-bold mt-0.5 block">{url.email}</span>
                          </div>
                        ) : (
                          <span className="text-gray-400 italic font-medium">Guest User</span>
                        )}
                      </td>
                      <td className="p-4 text-sm font-bold text-blue-900 text-center font-mono">
                        {url.clicks}
                      </td>
                      <td className="p-4 text-sm text-slate-500 font-mono">
                        {url.expiry}
                      </td>
                      <td className="p-4 text-center">
                        <span className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold ${
                          isExpired
                            ? "bg-red-50 text-red-650 border border-red-200"
                            : "bg-emerald-50 text-emerald-650 border border-emerald-200"
                        }`}>
                          {isExpired ? "EXPIRED" : "ACTIVE"}
                        </span>
                      </td>
                      <td className="p-4 text-center relative">
                        <button
                          onClick={() => setActiveDropdown(activeDropdown === url.id ? null : url.id)}
                          className="px-2.5 py-1 rounded hover:bg-slate-100 text-slate-500 hover:text-slate-800 transition-all cursor-pointer font-bold text-sm outline-none"
                        >
                          •••
                        </button>
                        {activeDropdown === url.id && (
                          <>
                            <div className="fixed inset-0 z-10" onClick={() => setActiveDropdown(null)} />
                            <div className="absolute right-4 mt-1 w-28 bg-white border border-gray-200 rounded-lg shadow-lg py-1 z-20 text-left">
                              <button
                                type="button"
                                onClick={() => { setActiveDropdown(null); openEditModal(url); }}
                                className="w-full text-left px-4 py-2 text-xs font-semibold text-orange-500 hover:bg-slate-50 transition-colors cursor-pointer"
                              >
                                Edit
                              </button>
                              <button
                                type="button"
                                onClick={() => { setActiveDropdown(null); openDeleteModal(url); }}
                                className="w-full text-left px-4 py-2 text-xs font-semibold text-red-500 hover:bg-slate-50 transition-colors cursor-pointer"
                              >
                                Delete
                              </button>
                            </div>
                          </>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
      {activeModal === "add" && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-xs p-4">
          <div className="bg-white border border-gray-200 w-full max-w-md rounded-xl p-6 shadow-xl relative text-left">
            <button
              onClick={closeModals}
              className="absolute top-4 right-4 text-gray-400 hover:text-gray-600 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            <h3 className="text-lg font-bold text-blue-900 mb-6">Add URL</h3>

            <form onSubmit={handleAddSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider">Original URL</label>
                <input
                  type="text"
                  value={addUrlFormData.original}
                  onChange={(e) => setAddUrlFormData({ ...addUrlFormData, original: e.target.value })}
                  placeholder="Enter long destination URL"
                  className="w-full border border-gray-350 focus:border-orange-500 focus:ring-1 focus:ring-orange-500 rounded-lg px-3 py-2 outline-none text-sm text-gray-800"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider">Custom Alias</label>
                <input
                  type="text"
                  value={addUrlFormData.alias}
                  onChange={(e) => setAddUrlFormData({ ...addUrlFormData, alias: e.target.value })}
                  placeholder="Enter custom slug (optional)"
                  className="w-full border border-gray-350 focus:border-orange-500 focus:ring-1 focus:ring-orange-500 rounded-lg px-3 py-2 outline-none text-sm text-gray-800 font-mono"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider">Expiry Date</label>
                <input
                  type="date"
                  value={addUrlFormData.expiry}
                  onChange={(e) => setAddUrlFormData({ ...addUrlFormData, expiry: e.target.value })}
                  className="w-full border border-gray-355 focus:border-orange-500 focus:ring-1 focus:ring-orange-500 rounded-lg px-3 py-2 outline-none text-sm text-gray-850 font-mono bg-white"
                />
                <span className="text-[10px] text-gray-400 mt-1 block">Leave blank for "No Expiry".</span>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider">Owner</label>
                <select
                  value={addUrlFormData.userId}
                  onChange={(e) => setAddUrlFormData({ ...addUrlFormData, userId: e.target.value })}
                  className="w-full border border-gray-350 focus:border-orange-500 focus:ring-1 focus:ring-orange-500 rounded-lg px-3 py-2 outline-none text-sm text-gray-800 bg-white"
                >
                  <option value="">Guest User (No Owner)</option>
                  {users.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.full_name} ({u.email})
                    </option>
                  ))}
                </select>
              </div>

              <div className="pt-4 flex justify-end gap-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={closeModals}
                  className="px-4 py-2 border border-gray-300 rounded-lg text-xs font-bold hover:bg-gray-50 text-gray-700 transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creatingUrl}
                  className="px-4 py-2 bg-orange-500 text-white rounded-lg text-xs font-bold hover:bg-orange-600 transition-colors flex items-center gap-1.5 disabled:opacity-70 cursor-pointer"
                >
                  {creatingUrl ? "Creating..." : "Create URL"}
                </button>
              </div>
            </form>

            {message.text && (
              <div
                className={`mt-4 p-3 rounded-lg flex items-center gap-2 font-semibold text-xs border ${
                  message.type === "success"
                    ? "bg-emerald-50 text-emerald-600 border-emerald-250"
                    : "bg-red-50 text-red-500 border-red-200"
                }`}
              >
                <span>{message.text}</span>
              </div>
            )}
          </div>
        </div>
      )}
      {activeModal === "edit" && selectedUrl && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-xs p-4">
          <div className="bg-white border border-gray-200 w-full max-w-md rounded-xl p-6 shadow-xl relative text-left">
            <button
              onClick={closeModals}
              className="absolute top-4 right-4 text-gray-400 hover:text-gray-600 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            <h3 className="text-lg font-bold text-blue-900 mb-6">Edit shortened URL</h3>

            <form onSubmit={handleEditSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider">Original/Destination URL</label>
                <input
                  type="text"
                  value={editFormData.original}
                  onChange={(e) => setEditFormData({ ...editFormData, original: e.target.value })}
                  placeholder="Enter long destination URL"
                  className="w-full border border-gray-350 focus:border-orange-500 focus:ring-1 focus:ring-orange-500 rounded-lg px-3 py-2 outline-none text-sm text-gray-800"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider">Custom Alias (slug)</label>
                <input
                  type="text"
                  value={editFormData.alias}
                  onChange={(e) => setEditFormData({ ...editFormData, alias: e.target.value })}
                  placeholder="Enter alias"
                  className="w-full border border-gray-355 focus:border-orange-500 focus:ring-1 focus:ring-orange-500 rounded-lg px-3 py-2 outline-none text-sm text-gray-850 font-mono"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider">Expiry Date</label>
                <input
                  type="date"
                  value={editFormData.expiry}
                  onChange={(e) => setEditFormData({ ...editFormData, expiry: e.target.value })}
                  className="w-full border border-gray-350 focus:border-orange-500 focus:ring-1 focus:ring-orange-500 rounded-lg px-3 py-2 outline-none text-sm text-gray-800 font-mono bg-white"
                />
                <span className="text-[10px] text-gray-400 mt-1 block">Leave blank for "No Expiry".</span>
              </div>

              <div className="pt-4 flex justify-end gap-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={closeModals}
                  className="px-4 py-2 border border-gray-300 rounded-lg text-xs font-bold hover:bg-gray-50 text-gray-700 transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingUrl}
                  className="px-4 py-2 bg-orange-500 text-white rounded-lg text-xs font-bold hover:bg-orange-600 transition-colors cursor-pointer"
                >
                  {savingUrl ? "Saving..." : "Save Changes"}
                </button>
              </div>
            </form>

            {message.text && (
              <div
                className={`mt-4 p-3 rounded-lg flex items-center gap-2 font-semibold text-xs border ${
                  message.type === "success"
                    ? "bg-emerald-50 text-emerald-600 border-emerald-250"
                    : "bg-red-50 text-red-500 border-red-200"
                }`}
              >
                <span>{message.text}</span>
              </div>
            )}
          </div>
        </div>
      )}
      {activeModal === "delete" && selectedUrl && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-xs p-4">
          <div className="bg-white border border-gray-200 w-full max-w-md rounded-xl p-6 shadow-xl relative text-left">
            <button
              onClick={closeModals}
              className="absolute top-4 right-4 text-gray-400 hover:text-gray-600 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-3 mb-4 text-red-500">
              <AlertCircle className="w-6 h-6 shrink-0" />
              <h3 className="text-lg font-bold text-blue-900">Delete shortened link?</h3>
            </div>

            <div className="text-xs text-slate-500 mb-6 font-semibold leading-relaxed">
              Are you sure you want to permanently delete the short link <strong className="text-blue-900">/{selectedUrl.alias}</strong> routing to <span className="text-gray-500 break-all">{selectedUrl.original}</span>? This action is irreversible.
            </div>

            <div className="flex justify-end gap-3 border-t border-slate-100 pt-4">
              <button
                type="button"
                onClick={closeModals}
                className="px-4 py-2 border border-gray-300 rounded-lg text-xs font-bold hover:bg-gray-50 text-gray-700 transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDeleteSubmit}
                disabled={deletingUrl}
                className="px-4 py-2 bg-red-500 text-white rounded-lg text-xs font-bold hover:bg-red-600 transition-colors flex items-center gap-1.5 disabled:opacity-70 cursor-pointer"
              >
                {deletingUrl ? "Deleting..." : "Confirm Delete"}
              </button>
            </div>

            {message.text && (
              <div
                className={`mt-4 p-3 rounded-lg flex items-center gap-2 font-semibold text-xs border ${
                  message.type === "success"
                    ? "bg-emerald-50 text-emerald-600 border-emerald-250"
                    : "bg-red-50 text-red-500 border-red-200"
                }`}
              >
                <span>{message.text}</span>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default UrlsTable;
