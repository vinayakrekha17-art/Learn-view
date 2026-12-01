import { useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { Mail, ArrowRight, ArrowLeft, CheckCircle2, AlertCircle } from "lucide-react";

export default function ForgotPassword() {
  const { forgotPassword } = useAuth();
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState(null);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!email.trim()) {
      setError("Please enter your registered email address.");
      return;
    }

    setError("");
    setLoading(true);
    setResult(null);

    try {
      const data = await forgotPassword(email.trim());
      setResult(data);
    } catch (err) {
      setError(err.response?.data?.error || err.message || "Failed to initiate password reset.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#F8FAFC] dark:bg-[#0F172A] p-4 transition-colors">
      <div className="w-full max-w-md space-y-6">
        {/* Brand Header */}
        <div className="text-center">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-[#243B80] dark:bg-[#6366F1] text-white font-black text-xl shadow-md shadow-indigo-600/20 mb-3">
            S
          </div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            Reset Your Password
          </h1>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Enter your email and we'll send you instructions to recover your StudySense account.
          </p>
        </div>

        {/* Card */}
        <div className="rounded-3xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-[#1E293B] p-7 sm:p-8 shadow-xl space-y-4">
          {error && (
            <div className="p-3.5 rounded-xl border border-red-500/30 bg-red-50 dark:bg-red-500/10 text-xs text-red-600 dark:text-red-300 font-medium flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-red-500 flex-shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {result ? (
            <div className="space-y-4">
              <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-xs text-emerald-300">
                <div className="font-bold flex items-center gap-1.5 mb-1.5 text-sm">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400" /> Password Reset Initiated
                </div>
                <p className="leading-relaxed">
                  {result.message || "If an account exists with this email, a reset link has been dispatched."}
                </p>
              </div>

              {/* Dev mode direct reset link if SMTP not configured */}
              {result.resetUrl && (
                <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 text-xs text-amber-200 space-y-2">
                  <div className="font-bold flex items-center gap-1.5 text-amber-300">
                    <span>⚡ Direct Reset Link (Development Mode)</span>
                  </div>
                  <p className="text-[11px] text-slate-300 leading-relaxed">
                    Click the button below to proceed to the password reset form:
                  </p>
                  <a
                    href={result.resetUrl}
                    className="inline-block mt-2 rounded-xl bg-amber-600 px-4 py-2 font-bold text-white hover:bg-amber-500 transition text-xs shadow"
                  >
                    Set New Password →
                  </a>
                </div>
              )}

              <div className="pt-2 text-center">
                <Link
                  to="/login"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-500 dark:text-indigo-400 hover:underline"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  Return to Sign In
                </Link>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Registered Email Address
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-3 pointer-events-none" />
                  <input
                    type="email"
                    autoComplete="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="student@university.edu"
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 pl-10 pr-3.5 py-2.5 text-xs text-slate-900 dark:text-white placeholder-slate-400 focus:bg-white dark:focus:bg-slate-900 focus:outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full mt-2 rounded-xl bg-[#243B80] dark:bg-[#6366F1] py-2.5 text-xs font-semibold text-white shadow-md shadow-indigo-600/20 hover:bg-[#1d3068] dark:hover:bg-[#4f46e5] disabled:opacity-50 transition flex items-center justify-center gap-1.5"
              >
                {loading ? "Sending link..." : "Send Reset Link"}
                <ArrowRight className="w-3.5 h-3.5" />
              </button>

              <div className="text-center pt-2">
                <Link
                  to="/login"
                  className="inline-flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  Back to Sign In
                </Link>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
