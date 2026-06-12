import { useState } from "react";
import { X, AlertCircle } from "lucide-react";

function UsersTable({ users, onRefresh }) {
  const [selectedUser, setSelectedUser] = useState(null);
  const [activeModal, setActiveModal] = useState(null);
  const [activeDropdown, setActiveDropdown] = useState(null);

  const [searchTerm, setSearchTerm] = useState("");
  const [addUserFormData, setAddUserFormData] = useState({ fullName: "", email: "", password: "" });
  const [creatingUser, setCreatingUser] = useState(false);

  const [editFormData, setEditFormData] = useState({ fullName: "", email: "" });
  const [savingUser, setSavingUser] = useState(false);
  const [userUrls, setUserUrls] = useState([]);
  const [loadingUrls, setLoadingUrls] = useState(false);
  const [deletingUser, setDeletingUser] = useState(false);
  const [message, setMessage] = useState({ type: "", text: "" });

  const openAddUserModal = () => {
    setAddUserFormData({ fullName: "", email: "", password: "" });
    setMessage({ type: "", text: "" });
    setActiveModal("add");
  };

  const handleAddSubmit = (e) => {
    e.preventDefault();
    setCreatingUser(true);
    setMessage({ type: "", text: "" });

    const adminToken = localStorage.getItem("adminToken");
    fetch("http://localhost:5000/api/admin/users", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        authorization: adminToken,
      },
      body: JSON.stringify(addUserFormData),
    })
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Failed to create user");
        return data;
      })
      .then(() => {
        setCreatingUser(false);
        setMessage({ type: "success", text: "User created successfully!" });
        if (onRefresh) onRefresh();
        setTimeout(closeModals, 1000);
      })
      .catch((err) => {
        console.error(err);
        setMessage({ type: "error", text: err.message || "Failed to create user." });
        setCreatingUser(false);
      });
  };

  const openEditModal = (user) => {
    setSelectedUser(user);
    setEditFormData({ fullName: user.full_name, email: user.email });
    setMessage({ type: "", text: "" });
    setActiveModal("edit");
  };

  const openDeleteModal = (user) => {
    setSelectedUser(user);
    setMessage({ type: "", text: "" });
    setActiveModal("delete");
  };

  const openViewUrlsModal = (user) => {
    setSelectedUser(user);
    setUserUrls([]);
    setLoadingUrls(true);
    setActiveModal("view_urls");

    const adminToken = localStorage.getItem("adminToken");
    fetch(`http://localhost:5000/api/admin/users/${user.id}/urls`, {
      headers: {
        authorization: adminToken,
      },
    })
      .then((res) => {
        if (!res.ok) throw new Error("Failed to fetch user URLs");
        return res.json();
      })
      .then((data) => {
        setUserUrls(data || []);
        setLoadingUrls(false);
      })
      .catch((err) => {
        console.error(err);
        setLoadingUrls(false);
      });
  };

  const closeModals = () => {
    setSelectedUser(null);
    setActiveModal(null);
    setMessage({ type: "", text: "" });
  };

  const handleEditSubmit = (e) => {
    e.preventDefault();
    setSavingUser(true);
    setMessage({ type: "", text: "" });

    const adminToken = localStorage.getItem("adminToken");
    fetch(`http://localhost:5000/api/admin/users/${selectedUser.id}`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        authorization: adminToken,
      },
      body: JSON.stringify(editFormData),
    })
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Failed to update user");
        return data;
      })
      .then(() => {
        setSavingUser(false);
        setMessage({ type: "success", text: "User details updated successfully!" });
        if (onRefresh) onRefresh();
        setTimeout(closeModals, 1000);
      })
      .catch((err) => {
        console.error(err);
        setMessage({ type: "error", text: err.message || "Failed to update user." });
        setSavingUser(false);
      });
  };

  const handleDeleteSubmit = () => {
    setDeletingUser(true);
    setMessage({ type: "", text: "" });

    const adminToken = localStorage.getItem("adminToken");
    fetch(`http://localhost:5000/api/admin/users/${selectedUser.id}`, {
      method: "DELETE",
      headers: {
        authorization: adminToken,
      },
    })
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Failed to delete user");
        return data;
      })
      .then(() => {
        setDeletingUser(false);
        setMessage({ type: "success", text: "User and their URLs deleted successfully!" });
        if (onRefresh) onRefresh();
        setTimeout(closeModals, 1000);
      })
      .catch((err) => {
        console.error(err);
        setMessage({ type: "error", text: err.message || "Failed to delete user." });
        setDeletingUser(false);
      });
  };

  const filteredUsers = users.filter(
    (user) =>
      (user.full_name || "").toLowerCase().includes(searchTerm.toLowerCase()) ||
      (user.email || "").toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div>
      <div className="border-b border-gray-200 pb-6 mb-8 text-left">
        <h1 className="text-3xl font-extrabold text-blue-900">
          Registered Users
        </h1>
        <p className="text-sm text-gray-500 mt-1">Manage registered users and inspect their shortened links.</p>
      </div>
      <div className="flex flex-col md:flex-row justify-between items-center gap-4 mb-6">
        <input
          type="text"
          placeholder="Search users..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="border border-gray-350 focus:border-orange-500 focus:ring-1 focus:ring-orange-500 rounded-lg px-3 py-2 w-full md:w-80 outline-none text-sm font-semibold text-slate-700 bg-white"
        />
        <button
          onClick={openAddUserModal}
          className="bg-orange-500 hover:bg-orange-600 text-white px-5 py-2 rounded-lg font-bold shadow-sm active:scale-95 transition-all text-sm cursor-pointer"
        >
          Add User
        </button>
      </div>
      <div className="border border-gray-200 rounded-xl bg-white overflow-hidden shadow-sm text-left">
        {users.length === 0 ? (
          <div className="p-16 text-center text-slate-500 flex flex-col items-center justify-center gap-2">
            <p className="text-sm font-semibold">No users found.</p>
          </div>
        ) : filteredUsers.length === 0 ? (
          <div className="p-16 text-center text-slate-500 flex flex-col items-center justify-center gap-2">
            <p className="text-sm font-semibold">No matching users found.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-gray-50 border-b border-gray-200">
                  <th className="p-4 text-xs font-bold text-blue-900 uppercase tracking-wider">Name</th>
                  <th className="p-4 text-xs font-bold text-blue-900 uppercase tracking-wider">Email</th>
                  <th className="p-4 text-xs font-bold text-blue-900 uppercase tracking-wider text-center">URLs Created</th>
                  <th className="p-4 text-xs font-bold text-blue-900 uppercase tracking-wider">Created Date</th>
                  <th className="p-4 text-xs font-bold text-blue-900 uppercase tracking-wider text-center">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-150">
                {filteredUsers.map((user) => (
                  <tr key={user.id} className="hover:bg-gray-50 transition-colors border-b border-gray-100 last:border-b-0">
                    <td className="p-4 text-sm font-semibold text-gray-700">{user.full_name}</td>
                    <td className="p-4 text-sm text-gray-600">{user.email}</td>
                    <td className="p-4 text-sm font-bold text-blue-900 text-center font-mono">{user.url_count || 0}</td>
                    <td className="p-4 text-sm text-gray-500 font-semibold font-mono">
                      {new Date(user.created_at).toLocaleDateString()}
                    </td>
                    <td className="p-4 text-center relative">
                      <button
                        onClick={() => setActiveDropdown(activeDropdown === user.id ? null : user.id)}
                        className="px-2.5 py-1 rounded hover:bg-slate-100 text-slate-500 hover:text-slate-800 transition-all cursor-pointer font-bold text-sm outline-none"
                      >
                        •••
                      </button>
                      {activeDropdown === user.id && (
                        <>
                          <div className="fixed inset-0 z-10" onClick={() => setActiveDropdown(null)} />
                          <div className="absolute right-4 mt-1 w-28 bg-white border border-gray-200 rounded-lg shadow-lg py-1 z-20 text-left">
                            <button
                              type="button"
                              onClick={() => { setActiveDropdown(null); openViewUrlsModal(user); }}
                              className="w-full text-left px-4 py-2 text-xs font-semibold text-gray-700 hover:bg-slate-50 transition-colors cursor-pointer"
                            >
                              View
                            </button>
                            <button
                              type="button"
                              onClick={() => { setActiveDropdown(null); openEditModal(user); }}
                              className="w-full text-left px-4 py-2 text-xs font-semibold text-orange-500 hover:bg-slate-50 transition-colors cursor-pointer"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => { setActiveDropdown(null); openDeleteModal(user); }}
                              className="w-full text-left px-4 py-2 text-xs font-semibold text-red-500 hover:bg-slate-50 transition-colors cursor-pointer"
                            >
                              Delete
                            </button>
                          </div>
                        </>
                      )}
                    </td>
                  </tr>
                ))}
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

            <h3 className="text-lg font-bold text-blue-900 mb-6">Add User</h3>

            <form onSubmit={handleAddSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider">Full Name</label>
                <input
                  type="text"
                  value={addUserFormData.fullName}
                  onChange={(e) => setAddUserFormData({ ...addUserFormData, fullName: e.target.value })}
                  placeholder="Enter full name"
                  className="w-full border border-gray-350 focus:border-orange-500 focus:ring-1 focus:ring-orange-500 rounded-lg px-3 py-2 outline-none text-sm text-gray-800"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider">Email Address</label>
                <input
                  type="email"
                  value={addUserFormData.email}
                  onChange={(e) => setAddUserFormData({ ...addUserFormData, email: e.target.value })}
                  placeholder="Enter email address"
                  className="w-full border border-gray-350 focus:border-orange-500 focus:ring-1 focus:ring-orange-500 rounded-lg px-3 py-2 outline-none text-sm text-gray-800"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider">Password</label>
                <input
                  type="password"
                  value={addUserFormData.password}
                  onChange={(e) => setAddUserFormData({ ...addUserFormData, password: e.target.value })}
                  placeholder="Enter password"
                  className="w-full border border-gray-350 focus:border-orange-500 focus:ring-1 focus:ring-orange-500 rounded-lg px-3 py-2 outline-none text-sm text-gray-800"
                  required
                />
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
                  disabled={creatingUser}
                  className="px-4 py-2 bg-orange-500 text-white rounded-lg text-xs font-bold hover:bg-orange-600 transition-colors flex items-center gap-1.5 disabled:opacity-70 cursor-pointer"
                >
                  {creatingUser ? "Creating..." : "Create User"}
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
      {activeModal === "edit" && selectedUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-xs p-4">
          <div className="bg-white border border-gray-200 w-full max-w-md rounded-xl p-6 shadow-xl relative text-left">
            <button
              onClick={closeModals}
              className="absolute top-4 right-4 text-gray-400 hover:text-gray-600 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            <h3 className="text-lg font-bold text-blue-900 mb-6">Edit User Profile</h3>

            <form onSubmit={handleEditSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider">Full Name</label>
                <input
                  type="text"
                  value={editFormData.fullName}
                  onChange={(e) => setEditFormData({ ...editFormData, fullName: e.target.value })}
                  placeholder="Enter full name"
                  className="w-full border border-gray-350 focus:border-orange-500 focus:ring-1 focus:ring-orange-500 rounded-lg px-3 py-2 outline-none text-sm text-gray-800"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider">Email Address</label>
                <input
                  type="email"
                  value={editFormData.email}
                  onChange={(e) => setEditFormData({ ...editFormData, email: e.target.value })}
                  placeholder="Enter email address"
                  className="w-full border border-gray-350 focus:border-orange-500 focus:ring-1 focus:ring-orange-500 rounded-lg px-3 py-2 outline-none text-sm text-gray-800"
                  required
                />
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
                  disabled={savingUser}
                  className="px-4 py-2 bg-orange-500 text-white rounded-lg text-xs font-bold hover:bg-orange-600 transition-all cursor-pointer"
                >
                  {savingUser ? "Saving..." : "Save Changes"}
                </button>
              </div>
            </form>

            {message.text && (
              <div
                className={`mt-4 p-3 rounded-lg flex items-center gap-2 font-semibold text-xs border ${
                  message.type === "success"
                    ? "bg-emerald-50 text-emerald-600 border-emerald-255"
                    : "bg-red-50 text-red-500 border-red-200"
                }`}
              >
                <span>{message.text}</span>
              </div>
            )}
          </div>
        </div>
      )}
      {activeModal === "delete" && selectedUser && (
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
              <h3 className="text-lg font-bold text-blue-900">Delete User Account?</h3>
            </div>

            <div className="bg-red-50 text-red-700 text-xs p-4 rounded-lg border border-red-200 font-semibold mb-6">
               Warning: This will permanently delete user <strong className="text-red-900">{selectedUser.full_name}</strong> ({selectedUser.email}) and ALL of their shortened URLs ({selectedUser.url_count} links) from the database.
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
                disabled={deletingUser}
                className="px-4 py-2 bg-red-500 text-white rounded-lg text-xs font-bold hover:bg-red-600 transition-colors flex items-center gap-1.5 disabled:opacity-70 cursor-pointer"
              >
                {deletingUser ? "Deleting..." : "Confirm Delete"}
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
      {activeModal === "view_urls" && selectedUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-xs p-4">
          <div className="bg-white border border-gray-200 w-full max-w-3xl rounded-xl p-6 shadow-xl relative text-left flex flex-col max-h-[80vh]">
            <button
              onClick={closeModals}
              className="absolute top-4 right-4 text-gray-400 hover:text-gray-600 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            <h3 className="text-lg font-bold text-blue-900 mb-1">URLs Created by {selectedUser.full_name}</h3>
            <p className="text-xs text-slate-400 mb-6 font-semibold">{selectedUser.email}</p>

            {loadingUrls ? (
              <div className="py-16 text-center flex-1">
                <div className="w-8 h-8 border-4 border-blue-900/30 border-t-blue-900 rounded-full animate-spin mx-auto"></div>
                <p className="text-xs text-gray-400 mt-2 font-semibold">Loading links...</p>
              </div>
            ) : (
              <div className="overflow-y-auto flex-1 border border-gray-200 rounded-lg">
                {userUrls.length === 0 ? (
                  <div className="py-16 text-center text-gray-400 font-semibold text-sm">
                    No shortened links found for this user.
                  </div>
                ) : (
                  <table className="w-full border-collapse text-left">
                    <thead className="bg-gray-50 border-b border-gray-200 sticky top-0">
                      <tr>
                        <th className="p-3 text-xs font-bold text-blue-900 uppercase">Alias</th>
                        <th className="p-3 text-xs font-bold text-blue-900 uppercase">Original URL</th>
                        <th className="p-3 text-xs font-bold text-blue-900 uppercase text-center">Clicks</th>
                        <th className="p-3 text-xs font-bold text-blue-900 uppercase">Expiry</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-200 text-sm">
                      {userUrls.map((url) => (
                        <tr key={url.id} className="hover:bg-gray-50">
                          <td className="p-3 font-bold text-blue-900 font-mono">
                            <a
                              href={url.short}
                              target="_blank"
                              rel="noreferrer"
                              className="hover:text-orange-500 flex items-center gap-1 hover:underline"
                            >
                              {url.alias}
                            </a>
                          </td>
                          <td className="p-3 text-gray-650 truncate max-w-xs" title={url.original}>
                            {url.original}
                          </td>
                          <td className="p-3 font-bold text-blue-900 text-center font-mono">{url.clicks}</td>
                          <td className="p-3 text-gray-500 font-medium font-mono">{url.expiry}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            )}

            <div className="pt-4 flex justify-end border-t border-slate-100 mt-4">
              <button
                type="button"
                onClick={closeModals}
                className="px-4 py-2 bg-blue-900 hover:bg-blue-950 text-white rounded-lg text-xs font-bold transition-all cursor-pointer"
              >
                Close Window
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default UsersTable;
