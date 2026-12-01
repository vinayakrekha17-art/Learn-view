import { createContext, useContext, useMemo, useState, useEffect } from "react";
import api from "../api/client";

const AuthContext = createContext(null);

const STORAGE_USER = "sa_user";
const STORAGE_TOKEN = "sa_token";

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const t = localStorage.getItem(STORAGE_TOKEN);
    const u = localStorage.getItem(STORAGE_USER);
    if (t && u) {
      try {
        setToken(t);
        setUser(JSON.parse(u));
        // Refresh profile in background to get latest fields (semester, institution)
        api
          .get("/api/auth/me")
          .then(({ data }) => {
            if (data?.user) {
              setUser(data.user);
              localStorage.setItem(STORAGE_USER, JSON.stringify(data.user));
            }
          })
          .catch(() => {});
      } catch {
        localStorage.removeItem(STORAGE_TOKEN);
        localStorage.removeItem(STORAGE_USER);
      }
    }
    setReady(true);
  }, []);

  const login = async (email, password, rememberMe = true) => {
    const { data } = await api.post("/api/auth/login", { email, password, rememberMe });
    localStorage.setItem(STORAGE_TOKEN, data.token);
    localStorage.setItem(STORAGE_USER, JSON.stringify(data.user));
    setToken(data.token);
    setUser(data.user);
    return data.user;
  };

  const signup = async ({ name, email, password, confirmPassword }) => {
    const { data } = await api.post("/api/auth/signup", { name, email, password, confirmPassword });
    localStorage.setItem(STORAGE_TOKEN, data.token);
    localStorage.setItem(STORAGE_USER, JSON.stringify(data.user));
    setToken(data.token);
    setUser(data.user);
    return data.user;
  };

  const forgotPassword = async (email) => {
    const { data } = await api.post("/api/auth/forgot", { email });
    return data;
  };

  const resetPassword = async ({ token, email, password, confirmPassword }) => {
    const { data } = await api.post("/api/auth/reset", { token, email, password, confirmPassword });
    if (data.token && data.user) {
      localStorage.setItem(STORAGE_TOKEN, data.token);
      localStorage.setItem(STORAGE_USER, JSON.stringify(data.user));
      setToken(data.token);
      setUser(data.user);
    }
    return data;
  };

  const updateProfile = async ({ name, semester, institution }) => {
    const { data } = await api.put("/api/auth/profile", { name, semester, institution });
    if (data?.user) {
      localStorage.setItem(STORAGE_USER, JSON.stringify(data.user));
      setUser(data.user);
    }
    return data;
  };

  const logout = () => {
    localStorage.removeItem(STORAGE_TOKEN);
    localStorage.removeItem(STORAGE_USER);
    setToken(null);
    setUser(null);
  };

  const value = useMemo(
    () => ({
      user,
      token,
      ready,
      isAuthenticated: Boolean(token && user),
      login,
      signup,
      forgotPassword,
      resetPassword,
      updateProfile,
      logout,
    }),
    [user, token, ready]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
