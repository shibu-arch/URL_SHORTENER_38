import { createContext, useContext, useState, useEffect } from "react";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [token, setToken] = useState(localStorage.getItem("token"));
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(!!localStorage.getItem("token"));

  const fetchUserData = async (authToken) => {
    if (!authToken) {
      setUser(null);
      setLoading(false);
      return;
    }
    try {
      const [profileRes, usageRes] = await Promise.all([
        fetch("http://localhost:5000/api/profile", {
          headers: { authorization: authToken },
        }),
        fetch("http://localhost:5000/api/user/usage", {
          headers: { authorization: authToken },
        }),
      ]);

      if (profileRes.ok && usageRes.ok) {
        const profileData = await profileRes.json();
        const usageData = await usageRes.json();
        setUser({
          id: profileData.id,
          fullName: profileData.full_name,
          email: profileData.email,
          plan: usageData.plan || "free",
          planName: usageData.plan_name || "Free",
          planExpiresAt: usageData.plan_expires_at || null,
          urlLimit: usageData.url_limit || 10,
        });
      } else {
        localStorage.removeItem("token");
        setToken(null);
        setUser(null);
      }
    } catch (err) {
      console.error("Error loading user profile in AuthContext:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUserData(token);
  }, [token]);

  const login = (newToken) => {
    localStorage.setItem("token", newToken);
    setToken(newToken);
  };

  const logout = () => {
    localStorage.removeItem("token");
    setToken(null);
    setUser(null);
  };

  const refreshUser = () => {
    fetchUserData(token);
  };

  return (
    <AuthContext.Provider value={{ token, isLoggedIn: !!token, user, loading, login, logout, refreshUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
