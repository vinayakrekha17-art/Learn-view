import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import api from "../api/client";
import { useAuth } from "./AuthContext";
import { DEFAULT_PLANS } from "../config/plans";

const SubscriptionContext = createContext(null);

export function SubscriptionProvider({ children }) {
  const { isAuthenticated, ready: authReady } = useAuth();
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(false);

  const refreshSubscription = useCallback(async () => {
    if (!isAuthenticated) {
      setSummary(null);
      return null;
    }
    setLoading(true);
    try {
      const { data } = await api.get("/api/subscriptions/me");
      setSummary(data);
      return data;
    } catch {
      return null;
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated]);

  useEffect(() => {
    if (!authReady) return;
    if (isAuthenticated) {
      refreshSubscription();
    } else {
      setSummary(null);
    }
  }, [authReady, isAuthenticated, refreshSubscription]);

  const value = useMemo(
    () => ({
      summary,
      subscription: summary?.subscription || { planId: "free", planName: "Free", status: "active", billingCycle: "monthly" },
      plan: summary?.plan || DEFAULT_PLANS[0],
      usage: summary?.usage || null,
      gateway: summary?.gateway || { provider: "razorpay", configured: false, currency: "INR" },
      plans: summary?.plans || DEFAULT_PLANS,
      transactions: summary?.transactions || [],
      loading,
      refreshSubscription,
      setSummary,
    }),
    [summary, loading, refreshSubscription]
  );

  return (
    <SubscriptionContext.Provider value={value}>
      {children}
    </SubscriptionContext.Provider>
  );
}

export function useSubscription() {
  const ctx = useContext(SubscriptionContext);
  if (!ctx) {
    throw new Error("useSubscription must be used within SubscriptionProvider");
  }
  return ctx;
}
