import { createContext, useState, useEffect, useContext } from "react";

const SettingsContext = createContext(null);

export function SettingsProvider({ children }) {
  const [settings, setSettings] = useState({
    site_name: "URL Shortener Platform",
    logo_url: "",
    meta_title: "URL Shortener Platform",
    meta_description: "Create and manage shortened URLs",
    footer_text: "Create short URLs, track clicks, and manage links through a simple and secure platform.",
    support_email: "support@urlshortener.com",
    contact_number: "+91 9876567890",
    copyright_text: "© 2026 URL Shortener Platform. All rights reserved.",
  });

  const fetchSettings = () => {
    fetch("http://localhost:5000/api/settings")
      .then((res) => {
        if (!res.ok) throw new Error("Failed to fetch settings");
        return res.json();
      })
      .then((data) => {
        if (data && Object.keys(data).length > 0) {
          setSettings((prev) => ({
            ...prev,
            site_name: data.site_name || "URL Shortener Platform",
            logo_url: data.logo_url || "",
            meta_title: data.meta_title || "URL Shortener Platform",
            meta_description: data.meta_description || "Create and manage shortened URLs",
            footer_text: data.footer_text || "Create short URLs, track clicks, and manage links through a simple and secure platform.",
            support_email: data.support_email || "support@urlshortener.com",
            contact_number: data.contact_number || "+91 9876567890",
            copyright_text: data.copyright_text || "© 2026 URL Shortener Platform. All rights reserved.",
          }));

          if (data.meta_title) {
            document.title = data.meta_title;
          }
          if (data.meta_description) {
            const metaTag = document.querySelector('meta[name="description"]');
            if (metaTag) {
              metaTag.content = data.meta_description;
            }
          }
        }
      })
      .catch((err) => {
        console.error("Error fetching settings:", err);
      });
  };

  useEffect(() => {
    fetchSettings();
  }, []);

  return (
    <SettingsContext.Provider value={{ settings, refreshSettings: fetchSettings }}>
      {children}
    </SettingsContext.Provider>
  );
}

export function useSettings() {
  const context = useContext(SettingsContext);
  if (!context) {
    throw new Error("useSettings must be used within a SettingsProvider");
  }
  return context;
}
