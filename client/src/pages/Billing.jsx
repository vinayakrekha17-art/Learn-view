import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import {
  Check,
  CreditCard,
  Crown,
  AlertCircle,
  CheckCircle2,
  ShieldCheck,
  Clock,
  RefreshCw,
  Info,
} from "lucide-react";
import api from "../api/client";
import { useSubscription } from "../context/SubscriptionContext";
import { formatInr } from "../config/plans";

function loadRazorpayCheckoutScript() {
  return new Promise((resolve) => {
    if (window.Razorpay) {
      resolve(true);
      return;
    }
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

function formatDate(raw) {
  if (!raw) return "—";
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export default function Billing() {
  const [searchParams] = useSearchParams();
  const initialCycle = searchParams.get("cycle") === "yearly" ? "yearly" : "monthly";
  const highlightPlan = searchParams.get("plan") || "";

  const {
    subscription,
    plan,
    usage,
    gateway,
    plans,
    transactions,
    loading,
    refreshSubscription,
    setSummary,
  } = useSubscription();

  const [billingCycle, setBillingCycle] = useState(initialCycle);
  const [actionBusy, setActionBusy] = useState("");
  const [feedback, setFeedback] = useState(null);

  useEffect(() => {
    refreshSubscription();
  }, [refreshSubscription]);

  const activePlanId = subscription?.planId || "free";

  const handleDowngradeToFree = async () => {
    setFeedback(null);
    setActionBusy("cancel");
    try {
      const { data } = await api.post("/api/subscriptions/cancel", { immediate: false });
      setSummary(data);
      setFeedback({
        type: "success",
        text: data.message || "Cancellation scheduled cleanly.",
      });
    } catch (err) {
      setFeedback({
        type: "error",
        text: err.response?.data?.error || err.message || "Unable to update subscription.",
      });
    } finally {
      setActionBusy("");
    }
  };

  const handleResume = async () => {
    setFeedback(null);
    setActionBusy("resume");
    try {
      const { data } = await api.post("/api/subscriptions/resume");
      setSummary(data);
      setFeedback({
        type: "success",
        text: data.message || "Subscription renewal resumed.",
      });
    } catch (err) {
      setFeedback({
        type: "error",
        text: err.response?.data?.error || err.message || "Unable to resume subscription.",
      });
    } finally {
      setActionBusy("");
    }
  };

  const handleStartPaidCheckout = async (targetPlanId) => {
    setFeedback(null);
    setActionBusy(targetPlanId);

    try {
      const { data: orderData } = await api.post("/api/subscriptions/checkout/create-order", {
        planId: targetPlanId,
        billingCycle,
      });

      const loaded = await loadRazorpayCheckoutScript();
      if (!loaded || !window.Razorpay) {
        setFeedback({
          type: "error",
          text: "Unable to load Razorpay Checkout script. Please check your internet connection.",
        });
        setActionBusy("");
        return;
      }

      const rzp = new window.Razorpay({
        key: orderData.keyId,
        amount: orderData.amount,
        currency: orderData.currency || "INR",
        name: "LearnView",
        description: `${orderData.planName} Plan (${billingCycle === "yearly" ? "Yearly" : "Monthly"})`,
        order_id: orderData.orderId,
        prefill: orderData.prefill || {},
        theme: { color: "#4F46E5" },
        handler: async (response) => {
          try {
            const verifyRes = await api.post("/api/subscriptions/checkout/verify", {
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature,
              planId: targetPlanId,
              billingCycle,
            });
            setSummary(verifyRes.data);
            setFeedback({
              type: "success",
              text: verifyRes.data?.message || `${orderData.planName} plan activated!`,
            });
          } catch (verifyErr) {
            setFeedback({
              type: "error",
              text:
                verifyErr.response?.data?.error ||
                "Payment verification failed on server. Plan was not activated.",
            });
          } finally {
            setActionBusy("");
          }
        },
        modal: {
          ondismiss: async () => {
            await api
              .post("/api/subscriptions/checkout/failure", {
                orderId: orderData.orderId,
                reason: "Checkout closed before completion",
              })
              .catch(() => {});
            setActionBusy("");
          },
        },
      });

      rzp.on("payment.failed", async (resp) => {
        await api
          .post("/api/subscriptions/checkout/failure", {
            orderId: orderData.orderId,
            paymentId: resp?.error?.metadata?.payment_id || null,
            reason: resp?.error?.description || "Payment failed",
          })
          .catch(() => {});
        setFeedback({
          type: "error",
          text: resp?.error?.description || "Payment failed. Your plan was not modified.",
        });
        setActionBusy("");
      });

      rzp.open();
    } catch (err) {
      setFeedback({
        type: "error",
        text:
          err.response?.data?.error ||
          err.message ||
          "Could not start payment checkout.",
      });
      setActionBusy("");
    }
  };

  const quotaItems = usage?.quotas
    ? [
        { key: "aiNotes", label: "AI Smart Notes (RAG + Gemini)", data: usage.quotas.aiNotes },
        { key: "aiChat", label: "AI Study Assistant Messages", data: usage.quotas.aiChat },
        { key: "aiQuiz", label: "AI Practice Quizzes", data: usage.quotas.aiQuiz },
        { key: "documentUploads", label: "Study Document Uploads", data: usage.quotas.documentUploads },
      ]
    : [];

  return (
    <div className="space-y-8 animate-fade-in max-w-6xl mx-auto pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-5">
        <div>
          <div className="flex items-center gap-2">
            <span className="p-1.5 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400">
              <Crown className="w-5 h-5" />
            </span>
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Membership & Usage
            </span>
          </div>
          <h1 className="mt-1 text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            Subscription & Billing
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            View your active LearnView plan, monthly AI quotas, Razorpay INR checkout, and billing history.
          </p>
        </div>

        <button
          type="button"
          onClick={refreshSubscription}
          disabled={loading}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition self-start"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
          Refresh Status
        </button>
      </div>

      {feedback && (
        <div
          className={`p-4 rounded-2xl border text-xs font-semibold flex items-start gap-2.5 ${
            feedback.type === "success"
              ? "border-teal-300 dark:border-teal-800 bg-teal-50 dark:bg-teal-950/40 text-teal-800 dark:text-teal-200"
              : "border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/40 text-red-800 dark:text-red-200"
          }`}
        >
          {feedback.type === "success" ? (
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Current Plan & Usage Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Current Membership Summary */}
        <div className="lg:col-span-5 rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#1E293B] p-6 shadow-xs flex flex-col justify-between space-y-5">
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Active Membership
              </span>
              <span
                className={`px-2.5 py-1 rounded-full text-[10px] font-extrabold uppercase tracking-wider ${
                  subscription?.cancelAtPeriodEnd
                    ? "bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300"
                    : subscription?.status === "active"
                    ? "bg-teal-100 text-teal-800 dark:bg-teal-950/60 dark:text-teal-300"
                    : "bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300"
                }`}
              >
                {subscription?.cancelAtPeriodEnd
                  ? "Cancels at Period End"
                  : subscription?.status || "Active"}
              </span>
            </div>

            <div>
              <div className="flex items-baseline gap-2">
                <h2 className="text-2xl font-black text-slate-900 dark:text-white">
                  {plan?.name || "Free"} Plan
                </h2>
                <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  ({subscription?.billingCycle === "yearly" ? "Yearly" : "Monthly"})
                </span>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">
                {plan?.description}
              </p>
            </div>

            <div className="rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800 p-4 space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-500 dark:text-slate-400">Analytics Tier</span>
                <span className="font-bold uppercase text-slate-900 dark:text-white">
                  {usage?.studyAnalyticsLevel || "basic"}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500 dark:text-slate-400">Quota Window</span>
                <span className="font-bold text-slate-900 dark:text-white">
                  {usage?.periodKey || "Current Month"}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500 dark:text-slate-400">Quota Resets</span>
                <span className="font-bold text-slate-900 dark:text-white">
                  {formatDate(usage?.periodEnd)}
                </span>
              </div>
              {activePlanId !== "free" && (
                <div className="flex justify-between">
                  <span className="text-slate-500 dark:text-slate-400">
                    {subscription?.cancelAtPeriodEnd ? "Access Ends" : "Renewal Date"}
                  </span>
                  <span className="font-bold text-slate-900 dark:text-white">
                    {formatDate(subscription?.currentPeriodEnd)}
                  </span>
                </div>
              )}
            </div>
          </div>

          {activePlanId !== "free" && (
            <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex flex-wrap gap-2">
              {subscription?.cancelAtPeriodEnd ? (
                <button
                  type="button"
                  onClick={handleResume}
                  disabled={actionBusy === "resume"}
                  className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold transition disabled:opacity-50"
                >
                  {actionBusy === "resume" ? "Resuming..." : "Resume Paid Plan"}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleDowngradeToFree}
                  disabled={actionBusy === "cancel"}
                  className="px-4 py-2 rounded-xl border border-rose-300 dark:border-rose-800 text-rose-700 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-xs font-bold transition disabled:opacity-50"
                >
                  {actionBusy === "cancel" ? "Cancelling..." : "Cancel at Period End"}
                </button>
              )}
            </div>
          )}
        </div>

        {/* Live Usage Meters */}
        <div className="lg:col-span-7 rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#1E293B] p-6 shadow-xs space-y-5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-extrabold uppercase tracking-wider text-slate-900 dark:text-white">
                Monthly Entitlement Usage
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Server-enforced usage counters across LearnView AI tools.
              </p>
            </div>
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              <Clock className="w-3.5 h-3.5" />
              Resets {formatDate(usage?.periodEnd)}
            </span>
          </div>

          <div className="space-y-4">
            {quotaItems.map(({ key, label, data }) => {
              const pct = data?.unlimited ? 100 : data?.percentUsed || 0;
              return (
                <div key={key} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-slate-800 dark:text-slate-200">{label}</span>
                    <span className="font-extrabold text-slate-900 dark:text-white">
                      {data?.unlimited
                        ? `${data.used} used · Unlimited`
                        : `${data?.used || 0} / ${data?.limit || 0}`}
                    </span>
                  </div>
                  <div className="h-2.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        data?.unlimited
                          ? "bg-gradient-to-r from-indigo-500 to-teal-400"
                          : pct >= 90
                          ? "bg-amber-500"
                          : "bg-indigo-600"
                      }`}
                      style={{ width: `${data?.unlimited ? 100 : Math.min(100, pct)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Gateway Status Notice */}
      <div
        className={`rounded-2xl border p-4 flex items-start gap-3 text-xs ${
          gateway?.configured
            ? "border-teal-200 dark:border-teal-900/50 bg-teal-50/70 dark:bg-teal-950/30 text-teal-900 dark:text-teal-200"
            : "border-amber-200 dark:border-amber-800/60 bg-amber-50/80 dark:bg-amber-950/30 text-amber-900 dark:text-amber-200"
        }`}
      >
        <ShieldCheck className="w-5 h-5 shrink-0 mt-0.5" />
        <div className="space-y-0.5">
          <p className="font-extrabold">
            {gateway?.configured
              ? `Razorpay Payment Gateway Active (${gateway.mode === "live" ? "Live Mode" : "Test Mode"})`
              : "Razorpay Gateway Configuration Pending"}
          </p>
          <p className="opacity-90">
            {gateway?.message} Paid plans only activate after server-side HMAC SHA-256 signature verification.
          </p>
        </div>
      </div>

      {/* Plans Comparison & Upgrade */}
      <div className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
              Available Plans (INR)
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Suggested configurable INR pricing — choose monthly or yearly billing.
            </p>
          </div>

          <div className="inline-flex items-center p-1 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 w-fit">
            <button
              type="button"
              onClick={() => setBillingCycle("monthly")}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition ${
                billingCycle === "monthly"
                  ? "bg-indigo-600 text-white"
                  : "text-slate-600 dark:text-slate-300"
              }`}
            >
              Monthly
            </button>
            <button
              type="button"
              onClick={() => setBillingCycle("yearly")}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition ${
                billingCycle === "yearly"
                  ? "bg-indigo-600 text-white"
                  : "text-slate-600 dark:text-slate-300"
              }`}
            >
              Yearly (Save ~17%)
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {plans.map((item) => {
            const isCurrent = activePlanId === item.id;
            const isHighlighted = highlightPlan === item.id;
            const price =
              billingCycle === "yearly" ? item.priceYearlyInr : item.priceMonthlyInr;
            const paidDisabled = item.id !== "free" && !gateway?.configured;

            return (
              <div
                key={item.id}
                className={`rounded-3xl p-6 flex flex-col justify-between bg-white dark:bg-[#1E293B] border transition ${
                  isHighlighted || item.popular
                    ? "border-indigo-500 ring-1 ring-indigo-500/40 shadow-lg"
                    : "border-slate-200 dark:border-slate-800 shadow-xs"
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-base font-black text-slate-900 dark:text-white">
                      {item.name}
                    </h3>
                    {isCurrent ? (
                      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold bg-teal-100 text-teal-800 dark:bg-teal-950/60 dark:text-teal-300">
                        Current Plan
                      </span>
                    ) : (
                      item.badge && (
                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300">
                          {item.badge}
                        </span>
                      )
                    )}
                  </div>

                  <div className="mt-4 pb-4 border-b border-slate-100 dark:border-slate-800">
                    <span className="text-3xl font-black text-slate-900 dark:text-white">
                      {formatInr(price)}
                    </span>
                    <span className="text-xs font-semibold text-slate-500 ml-1">
                      {price === 0 ? "forever" : billingCycle === "yearly" ? "/ year" : "/ month"}
                    </span>
                  </div>

                  <ul className="mt-4 space-y-2">
                    {(item.highlights || []).map((h) => (
                      <li key={h} className="flex items-start gap-2 text-xs text-slate-700 dark:text-slate-300">
                        <Check className="w-3.5 h-3.5 text-teal-500 shrink-0 mt-0.5" />
                        <span>{h}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="mt-6 pt-2">
                  {isCurrent ? (
                    <button
                      type="button"
                      disabled
                      className="w-full py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 text-xs font-bold cursor-default"
                    >
                      Active on Account
                    </button>
                  ) : item.id === "free" ? (
                    <button
                      type="button"
                      onClick={handleDowngradeToFree}
                      disabled={actionBusy === "cancel"}
                      className="w-full py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-bold transition"
                    >
                      Switch to Free at Period End
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={paidDisabled || actionBusy === item.id}
                      onClick={() => handleStartPaidCheckout(item.id)}
                      className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:bg-slate-300 dark:disabled:bg-slate-800 disabled:text-slate-500 text-white text-xs font-bold transition inline-flex items-center justify-center gap-1.5"
                    >
                      <CreditCard className="w-3.5 h-3.5" />
                      {paidDisabled
                        ? "Gateway Setup Pending"
                        : actionBusy === item.id
                        ? "Opening Razorpay..."
                        : `Upgrade to ${item.name} (${formatInr(price)})`}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Billing & Transaction History */}
      <div className="rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#1E293B] p-6 shadow-xs space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-extrabold uppercase tracking-wider text-slate-900 dark:text-white">
            Payment History
          </h2>
          <span className="inline-flex items-center gap-1 text-[11px] text-slate-400">
            <Info className="w-3.5 h-3.5" />
            Verified server records only
          </span>
        </div>

        {transactions.length === 0 ? (
          <p className="text-xs text-slate-500 dark:text-slate-400 py-4 text-center">
            No payment transactions recorded on this account yet.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] uppercase text-slate-400">
                  <th className="py-2 pr-4">Date</th>
                  <th className="py-2 pr-4">Plan</th>
                  <th className="py-2 pr-4">Cycle</th>
                  <th className="py-2 pr-4">Amount</th>
                  <th className="py-2 pr-4">Status</th>
                  <th className="py-2">Order / Payment ID</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {transactions.map((tx) => (
                  <tr key={tx._id || tx.razorpayOrderId}>
                    <td className="py-2.5 pr-4 text-slate-600 dark:text-slate-300">
                      {formatDate(tx.createdAt)}
                    </td>
                    <td className="py-2.5 pr-4 font-bold uppercase text-slate-900 dark:text-white">
                      {tx.planId}
                    </td>
                    <td className="py-2.5 pr-4 capitalize text-slate-600 dark:text-slate-300">
                      {tx.billingCycle}
                    </td>
                    <td className="py-2.5 pr-4 font-bold text-slate-900 dark:text-white">
                      {formatInr(tx.amountInr)}
                    </td>
                    <td className="py-2.5 pr-4">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                          tx.status === "paid"
                            ? "bg-teal-100 text-teal-800 dark:bg-teal-950/60 dark:text-teal-300"
                            : tx.status === "failed"
                            ? "bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300"
                            : "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300"
                        }`}
                      >
                        {tx.status}
                      </span>
                    </td>
                    <td className="py-2.5 font-mono text-[11px] text-slate-500 dark:text-slate-400">
                      {tx.razorpayPaymentId || tx.razorpayOrderId || "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
