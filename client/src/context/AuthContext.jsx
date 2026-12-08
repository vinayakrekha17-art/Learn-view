import { createContext, useContext, useMemo, useState, useEffect, useCallback } from "react";
import api from "../api/client";

const AuthContext = createContext(null);

const STORAGE_USER = "sa_user";
const STORAGE_TOKEN = "sa_token";

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let active = true;
    const t = localStorage.getItem(STORAGE_TOKEN);
    const u = localStorage.getItem(STORAGE_USER);

    if (!t || !u) {
      localStorage.removeItem(STORAGE_TOKEN);
      localStorage.removeItem(STORAGE_USER);
      setReady(true);
      return;
    }

    try {
      const parsedUser = JSON.parse(u);
      // Verify session token with backend before allowing protected routes
      api
        .get("/api/auth/me")
        .then(({ data }) => {
          if (!active) return;
          if (data?.user) {
            setToken(t);
            setUser(data.user);
            localStorage.setItem(STORAGE_USER, JSON.stringify(data.user));
          } else {
            localStorage.removeItem(STORAGE_TOKEN);
            localStorage.removeItem(STORAGE_USER);
            setToken(null);
            setUser(null);
          }
        })
        .catch((err) => {
          if (!active) return;
          const status = err?.response?.status;
          if (status === 401 || status === 403 || status === 404) {
            localStorage.removeItem(STORAGE_TOKEN);
            localStorage.removeItem(STORAGE_USER);
            setToken(null);
            setUser(null);
          } else {
            // Preserve valid local session only on transient network error
            setToken(t);
            setUser(parsedUser);
          }
        })
        .finally(() => {
          if (active) setReady(true);
        });
    } catch {
      localStorage.removeItem(STORAGE_TOKEN);
      localStorage.removeItem(STORAGE_USER);
      setReady(true);
    }

    return () => {
      active = false;
    };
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
    // Registration must NEVER auto-authenticate or store a session token
    localStorage.removeItem(STORAGE_TOKEN);
    localStorage.removeItem(STORAGE_USER);
    setToken(null);
    setUser(null);
    const { data } = await api.post("/api/auth/signup", {
      name,
      email,
      password,
      confirmPassword,
    });
    return data;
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

  const refreshProfile = useCallback(async () => {
    const { data } = await api.get("/api/auth/me");
    if (data?.user) {
      localStorage.setItem(STORAGE_USER, JSON.stringify(data.user));
      setUser(data.user);
    }
    return data?.user || null;
  }, []);

  const logout = () => {
    api.post("/api/auth/logout").catch(() => {});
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
      refreshProfile,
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
