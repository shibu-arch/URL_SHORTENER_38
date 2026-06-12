import { useState } from "react";
import UserSidebar from "./UserSidebar";
import Navbar from "./Navbar";

function UserLayout({ children }) {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  return (
    <div className="flex flex-col min-h-screen bg-slate-50">
      {/* Top Navbar */}
      <Navbar onToggleSidebar={() => setSidebarOpen(!sidebarOpen)} />

      {/* Sidebar */}
      <UserSidebar
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
      />

      {/* Main content area */}
      <div className="flex-1 md:ml-56 flex flex-col min-h-[calc(100vh-73px)]">
        <main className="flex-grow">{children}</main>
        
        {/* Simple centered minimal footer */}
        <footer className="py-6 text-center text-xs text-gray-400 font-medium">
          © 2026 URL Shortener Platform. All rights reserved.
        </footer>
      </div>
    </div>
  );
}

export default UserLayout;
