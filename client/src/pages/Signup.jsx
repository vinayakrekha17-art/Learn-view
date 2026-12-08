import { useState, useEffect, useMemo } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { User, Mail, Lock, Eye, EyeOff, ArrowRight, CheckCircle2, AlertCircle } from "lucide-react";
import { LearnViewMark } from "../components/LearnViewLogo";

export default function Signup() {
  const { signup, isAuthenticated, ready } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const selectedPlan = searchParams.get("plan");
  const selectedCycle = searchParams.get("cycle") === "yearly" ? "yearly" : "monthly";

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!ready || !isAuthenticated) return;
    navigate("/dashboard", { replace: true });
  }, [ready, isAuthenticated, navigate]);

  // Password strength and validation rules
  const passwordRules = useMemo(() => {
    return {
      length: password.length >= 8,
      uppercase: /[A-Z]/.test(password),
      lowercase: /[a-z]/.test(password),
      number: /[0-9]/.test(password),
      special: /[!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?]/.test(password),
    };
  }, [password]);

  const strengthScore = useMemo(() => {
    let score = 0;
    if (passwordRules.length) score += 25;
    if (passwordRules.uppercase) score += 25;
    if (passwordRules.number) score += 25;
    if (passwordRules.special) score += 25;
    return score;
  }, [passwordRules]);

  const passwordsMatch = useMemo(() => {
    if (!confirmPassword) return true;
    return password === confirmPassword;
  }, [password, confirmPassword]);

  const isValidEmail = (str) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(str.trim());

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");

    if (!name.trim()) {
      setError("Full Name is required.");
      return;
    }

    if (!isValidEmail(email)) {
      setError("Please enter a valid email address.");
      return;
    }

    if (password.length < 8) {
      setError("Password must be at least 8 characters long.");
      return;
    }

    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setLoading(true);
    try {
      const data = await signup({
        name: name.trim(),
        email: email.trim(),
        password,
        confirmPassword,
      });
      const isPaidIntent = selectedPlan === "pro" || selectedPlan === "premium";
      navigate("/login", {
        replace: true,
        state: {
          registrationSuccess:
            data?.message || "Registration successful! Please log in with your credentials.",
          ...(isPaidIntent
            ? { from: `/billing?plan=${selectedPlan}&cycle=${selectedCycle}` }
            : {}),
        },
      });
    } catch (err) {
      const msg =
        err.response?.data?.error ||
        err.message ||
        "Signup failed. Please try again.";
      setError(msg);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#F8FAFC] dark:bg-[#0F172A] p-4 transition-colors">
      <div className="w-full max-w-md space-y-6">
        {/* Brand Header */}
        <div className="text-center">
          <LearnViewMark size="lg" className="mb-3" />
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            Create Your LearnView Account
          </h1>
          <p className="mt-1 text-xs font-semibold text-indigo-600 dark:text-indigo-400">
            Learn Smarter. Grow Faster.
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Join LearnView to generate academic notes, practice quizzes, watch educational videos, and track your study progress.
          </p>
          {(selectedPlan === "pro" || selectedPlan === "premium") && (
            <div className="mt-3 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200 dark:border-indigo-800 text-[11px] font-bold text-indigo-700 dark:text-indigo-300">
              Selected Plan: <span className="uppercase">{selectedPlan}</span> ({selectedCycle}) — activate after login
            </div>
          )}
        </div>

        {/* Form Card */}
        <form
          onSubmit={handleSubmit}
          className="rounded-3xl border border-slate-200/90 dark:border-slate-800 bg-white dark:bg-[#1E293B] p-7 sm:p-8 shadow-xl space-y-4"
        >
          {error && (
            <div className="p-3.5 rounded-xl border border-red-500/30 bg-red-50 dark:bg-red-500/10 text-xs text-red-600 dark:text-red-300 font-medium flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-red-500 flex-shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {/* Full Name */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Full Name
            </label>
            <div className="relative">
              <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-3 pointer-events-none" />
              <input
                type="text"
                autoComplete="name"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Enter your full name"
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 pl-10 pr-3.5 py-2.5 text-xs text-slate-900 dark:text-white placeholder-slate-400 focus:bg-white dark:focus:bg-slate-900 focus:outline-none focus:border-indigo-500"
              />
            </div>
          </div>

          {/* Email */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Institutional or Personal Email
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-3 pointer-events-none" />
              <input
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 pl-10 pr-3.5 py-2.5 text-xs text-slate-900 dark:text-white placeholder-slate-400 focus:bg-white dark:focus:bg-slate-900 focus:outline-none focus:border-indigo-500"
              />
            </div>
          </div>

          {/* Password */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Password (min. 8 characters)
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3 pointer-events-none" />
              <input
                type={showPassword ? "text" : "password"}
                autoComplete="new-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 pl-10 pr-10 py-2.5 text-xs text-slate-900 dark:text-white placeholder-slate-400 focus:bg-white dark:focus:bg-slate-900 focus:outline-none focus:border-indigo-500"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-3 top-3 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>

            {/* Password strength bar */}
            {password.length > 0 && (
              <div className="mt-2 space-y-1.5">
                <div className="flex items-center justify-between text-[10px]">
                  <span className="text-slate-500 dark:text-slate-400">Password Strength:</span>
                  <span
                    className={`font-semibold ${
                      strengthScore <= 25
                        ? "text-red-500"
                        : strengthScore <= 50
                        ? "text-amber-500"
                        : strengthScore <= 75
                        ? "text-blue-500"
                        : "text-emerald-500"
                    }`}
                  >
                    {strengthScore <= 25
                      ? "Weak"
                      : strengthScore <= 50
                      ? "Fair"
                      : strengthScore <= 75
                      ? "Good"
                      : "Strong"}
                  </span>
                </div>
                <div className="h-1.5 w-full bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden">
                  <div
                    className={`h-full transition-all duration-300 ${
                      strengthScore <= 25
                        ? "bg-red-500 w-1/4"
                        : strengthScore <= 50
                        ? "bg-amber-500 w-2/4"
                        : strengthScore <= 75
                        ? "bg-blue-500 w-3/4"
                        : "bg-emerald-500 w-full"
                    }`}
                  />
                </div>
              </div>
            )}
          </div>

          {/* Confirm Password */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Confirm Password
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3 pointer-events-none" />
              <input
                type={showConfirmPassword ? "text" : "password"}
                autoComplete="new-password"
                required
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="••••••••"
                className={`w-full rounded-xl border bg-slate-50 dark:bg-slate-950 pl-10 pr-10 py-2.5 text-xs text-slate-900 dark:text-white placeholder-slate-400 focus:bg-white dark:focus:bg-slate-900 focus:outline-none ${
                  !passwordsMatch && confirmPassword
                    ? "border-red-500 focus:border-red-500"
                    : "border-slate-200 dark:border-slate-700 focus:border-indigo-500"
                }`}
              />
              <button
                type="button"
                onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                className="absolute right-3 top-3 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            {!passwordsMatch && confirmPassword && (
              <p className="mt-1 text-[11px] text-red-500 flex items-center gap-1">
                <span>⚠️ Passwords do not match</span>
              </p>
            )}
          </div>

          {/* Submit Button */}
          <button
            type="submit"
            disabled={loading}
            className="w-full mt-2 rounded-xl bg-[#243B80] dark:bg-[#6366F1] py-2.5 text-xs font-semibold text-white shadow-md shadow-indigo-600/20 hover:bg-[#1d3068] dark:hover:bg-[#4f46e5] disabled:opacity-50 transition flex items-center justify-center gap-1.5"
          >
            {loading ? "Creating Account..." : "Create Account"}
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </form>

        {/* Footer Link */}
        <p className="text-center text-xs text-slate-500 dark:text-slate-400">
          Already have an account?{" "}
          <Link
            to="/login"
            className="font-bold text-[#243B80] dark:text-[#818CF8] hover:underline"
          >
            Sign In
          </Link>
        </p>
      </div>
    </div>
  );
}
