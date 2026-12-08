import { Link } from "react-router-dom";
import LearnViewLogo from "../LearnViewLogo";

export default function LandingFooter() {
  const year = new Date().getFullYear();

  return (
    <footer className="border-t border-slate-200 dark:border-slate-800 bg-[#F8FAFC] dark:bg-[#0B1120] text-slate-600 dark:text-slate-400">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 grid grid-cols-1 md:grid-cols-12 gap-8">
        {/* Brand */}
        <div className="md:col-span-5 space-y-3">
          <Link to="/" className="inline-flex text-slate-900 dark:text-white group">
            <LearnViewLogo size="sm" tagline="Learn Smarter. Grow Faster." />
          </Link>
          <p className="text-xs leading-relaxed max-w-sm">
            LearnView brings AI Smart Notes (RAG + Gemini), AI Study Assistant, Practice Quizzes, Video Learning, Study Planner, Analytics, and Habits together in one student platform.
          </p>
        </div>

        {/* Product Links */}
        <div className="md:col-span-2 space-y-2.5">
          <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-900 dark:text-white">
            Product
          </h4>
          <ul className="space-y-2 text-xs">
            <li>
              <a href="/#features" className="hover:text-indigo-600 dark:hover:text-indigo-400 transition">
                Features
              </a>
            </li>
            <li>
              <a href="/#how-it-works" className="hover:text-indigo-600 dark:hover:text-indigo-400 transition">
                How It Works
              </a>
            </li>
            <li>
              <a href="/#pricing" className="hover:text-indigo-600 dark:hover:text-indigo-400 transition">
                Pricing (INR)
              </a>
            </li>
            <li>
              <a href="/#faq" className="hover:text-indigo-600 dark:hover:text-indigo-400 transition">
                FAQ
              </a>
            </li>
          </ul>
        </div>

        {/* Company Links */}
        <div className="md:col-span-2 space-y-2.5">
          <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-900 dark:text-white">
            Platform
          </h4>
          <ul className="space-y-2 text-xs">
            <li>
              <Link to="/about" className="hover:text-indigo-600 dark:hover:text-indigo-400 transition">
                About Us
              </Link>
            </li>
            <li>
              <Link to="/contact" className="hover:text-indigo-600 dark:hover:text-indigo-400 transition">
                Contact & Support
              </Link>
            </li>
            <li>
              <Link to="/login" className="hover:text-indigo-600 dark:hover:text-indigo-400 transition">
                Login
              </Link>
            </li>
            <li>
              <Link to="/signup" className="hover:text-indigo-600 dark:hover:text-indigo-400 transition">
                Create Account
              </Link>
            </li>
          </ul>
        </div>

        {/* Legal Links */}
        <div className="md:col-span-3 space-y-2.5">
          <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-900 dark:text-white">
            Legal & Policies
          </h4>
          <ul className="space-y-2 text-xs">
            <li>
              <Link to="/privacy" className="hover:text-indigo-600 dark:hover:text-indigo-400 transition">
                Privacy Policy
              </Link>
            </li>
            <li>
              <Link to="/terms" className="hover:text-indigo-600 dark:hover:text-indigo-400 transition">
                Terms & Conditions
              </Link>
            </li>
            <li>
              <Link to="/refund-policy" className="hover:text-indigo-600 dark:hover:text-indigo-400 transition">
                Refund & Cancellation Policy
              </Link>
            </li>
          </ul>
        </div>
      </div>

      <div className="border-t border-slate-200/80 dark:border-slate-800/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
          <span>© {year} LearnView. All rights reserved.</span>
          <span>Learn Smarter. Grow Faster.</span>
        </div>
      </div>
    </footer>
  );
}
