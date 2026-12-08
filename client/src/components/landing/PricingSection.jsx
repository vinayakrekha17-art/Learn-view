import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Check, Sparkles, Info } from "lucide-react";
import api from "../../api/client";
import { useAuth } from "../../context/AuthContext";
import { DEFAULT_PLANS, formatInr } from "../../config/plans";

export default function PricingSection() {
  const { isAuthenticated } = useAuth();
  const [billingCycle, setBillingCycle] = useState("monthly");
  const [plans, setPlans] = useState(DEFAULT_PLANS);
  const [gateway, setGateway] = useState(null);

  useEffect(() => {
    let active = true;
    api
      .get("/api/subscriptions/plans")
      .then(({ data }) => {
        if (!active) return;
        if (Array.isArray(data?.plans) && data.plans.length) {
          setPlans(data.plans);
        }
        if (data?.gateway) {
          setGateway(data.gateway);
        }
      })
      .catch(() => {
        // Keep DEFAULT_PLANS fallback silently
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <section
      id="pricing"
      className="py-16 sm:py-24 bg-[#F8FAFC] dark:bg-[#111827]/70 border-y border-slate-200/70 dark:border-slate-800"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl mx-auto text-center space-y-4 mb-10">
          <span className="inline-block text-xs font-extrabold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
            Simple, Student-First Pricing (INR)
          </span>
          <h2 className="text-3xl sm:text-4xl font-black tracking-tight text-slate-900 dark:text-white">
            Start free. Upgrade only when you need more capacity.
          </h2>
          <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400">
            Transparent monthly and yearly plans priced in Indian Rupees (₹). Switch or cancel anytime from your LearnView Billing page.
          </p>

          {/* Monthly / Yearly Toggle */}
          <div className="inline-flex items-center p-1 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-xs">
            <button
              type="button"
              onClick={() => setBillingCycle("monthly")}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition ${
                billingCycle === "monthly"
                  ? "bg-[#243B80] dark:bg-indigo-600 text-white shadow-xs"
                  : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
              }`}
            >
              Monthly Billing
            </button>
            <button
              type="button"
              onClick={() => setBillingCycle("yearly")}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition inline-flex items-center gap-1.5 ${
                billingCycle === "yearly"
                  ? "bg-[#243B80] dark:bg-indigo-600 text-white shadow-xs"
                  : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
              }`}
            >
              Yearly Billing
              <span className="px-1.5 py-0.5 rounded-full text-[10px] font-extrabold bg-teal-500/15 text-teal-600 dark:text-teal-300">
                Save ~17%
              </span>
            </button>
          </div>
        </div>

        {/* Pricing Cards */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-stretch">
          {plans.map((plan) => {
            const isPopular = Boolean(plan.popular);
            const price =
              billingCycle === "yearly" ? plan.priceYearlyInr : plan.priceMonthlyInr;
            const targetHref = isAuthenticated
              ? `/billing?plan=${plan.id}&cycle=${billingCycle}`
              : `/signup?plan=${plan.id}&cycle=${billingCycle}`;

            return (
              <div
                key={plan.id}
                className={`relative rounded-3xl p-7 flex flex-col justify-between transition ${
                  isPopular
                    ? "border-2 border-indigo-600 dark:border-indigo-500 bg-white dark:bg-[#1E293B] shadow-2xl shadow-indigo-600/10"
                    : "border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#1E293B]/90 shadow-sm"
                }`}
              >
                {isPopular && (
                  <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 inline-flex items-center gap-1 px-3 py-1 rounded-full bg-gradient-to-r from-[#243B80] to-indigo-600 text-white text-[10px] font-extrabold uppercase tracking-wider shadow-md">
                    <Sparkles className="w-3 h-3" />
                    {plan.badge || "Most Popular"}
                  </div>
                )}

                <div>
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <h3 className="text-lg font-black text-slate-900 dark:text-white">
                      {plan.name}
                    </h3>
                    {!isPopular && (
                      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                        {plan.badge}
                      </span>
                    )}
                  </div>

                  <p className="text-xs text-slate-600 dark:text-slate-400 min-h-[36px]">
                    {plan.description}
                  </p>

                  <div className="mt-5 pb-5 border-b border-slate-200/80 dark:border-slate-700/70">
                    <div className="flex items-baseline gap-1.5">
                      <span className="text-4xl font-black tracking-tight text-slate-900 dark:text-white">
                        {formatInr(price)}
                      </span>
                      <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                        {price === 0
                          ? "forever"
                          : billingCycle === "yearly"
                          ? "/ year"
                          : "/ month"}
                      </span>
                    </div>
                    {price > 0 && billingCycle === "yearly" && (
                      <p className="text-[11px] font-semibold text-teal-600 dark:text-teal-400 mt-1">
                        ≈ {formatInr(plan.monthlyEquivalentYearlyInr)}/mo · Save{" "}
                        {formatInr(plan.yearlySavingsInr)}/year
                      </p>
                    )}
                    {price > 0 && billingCycle === "monthly" && (
                      <p className="text-[11px] text-slate-400 mt-1">
                        Or {formatInr(plan.priceYearlyInr)}/year with annual billing
                      </p>
                    )}
                  </div>

                  <ul className="mt-5 space-y-2.5">
                    {(plan.highlights || []).map((feat) => (
                      <li
                        key={feat}
                        className="flex items-start gap-2.5 text-xs text-slate-700 dark:text-slate-200"
                      >
                        <Check className="w-4 h-4 text-teal-500 shrink-0 mt-0.5" />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="mt-7 pt-2">
                  <Link
                    to={targetHref}
                    className={`block w-full text-center px-5 py-3 rounded-2xl text-xs font-bold transition active:scale-95 ${
                      isPopular
                        ? "bg-gradient-to-r from-[#243B80] to-indigo-600 hover:from-indigo-700 hover:to-indigo-500 text-white shadow-lg shadow-indigo-600/20"
                        : plan.id === "free"
                        ? "border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-900 dark:text-white"
                        : "bg-slate-900 dark:bg-indigo-600 hover:bg-slate-800 dark:hover:bg-indigo-500 text-white"
                    }`}
                  >
                    {isAuthenticated
                      ? plan.id === "free"
                        ? "Manage Current Plan"
                        : `Choose ${plan.name}`
                      : plan.id === "free"
                      ? "Get Started Free"
                      : `Start with ${plan.name}`}
                  </Link>
                </div>
              </div>
            );
          })}
        </div>

        {/* Transparent Configuration & Gateway Note */}
        <div className="mt-8 max-w-3xl mx-auto rounded-2xl border border-slate-200/90 dark:border-slate-800 bg-white/80 dark:bg-slate-900/70 px-4 py-3 text-[11px] text-slate-600 dark:text-slate-400 flex items-start gap-2.5">
          <Info className="w-4 h-4 text-indigo-500 shrink-0 mt-0.5" />
          <span>
            Paid plan prices shown above (Pro {formatInr(plans[1]?.priceMonthlyInr)}/mo, Premium{" "}
            {formatInr(plans[2]?.priceMonthlyInr)}/mo) are suggested introductory INR defaults configurable centrally in{" "}
            <code className="font-mono text-[10px]">subscriptionPlans.js</code>.{" "}
            {gateway?.configured
              ? "Razorpay INR checkout is active and cryptographically verified."
              : "Online paid upgrades use Razorpay INR checkout and remain safely disabled until merchant Razorpay credentials are configured."}
          </span>
        </div>
      </div>
    </section>
  );
}
