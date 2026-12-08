import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";

export default function FinalCtaSection() {
  const scrollToPricing = (e) => {
    const el = document.getElementById("pricing");
    if (el) {
      e.preventDefault();
      el.scrollIntoView({ behavior: "smooth" });
    }
  };

  return (
    <section className="py-16 sm:py-24 bg-white dark:bg-[#0F172A]">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#243B80] via-indigo-700 to-indigo-600 p-8 sm:p-14 text-center text-white shadow-2xl shadow-indigo-900/20">
          <div className="max-w-2xl mx-auto space-y-5">
            <h2 className="text-3xl sm:text-4xl font-black tracking-tight leading-tight">
              Your Smarter Learning Journey Starts Here.
            </h2>
            <p className="text-sm sm:text-base text-indigo-100 leading-relaxed">
              Create your free LearnView account in seconds — upload your study files, generate RAG-grounded notes, practice adaptive quizzes, and build lasting focus habits.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <Link
                to="/signup"
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-2xl bg-white text-[#243B80] hover:bg-indigo-50 text-sm font-extrabold shadow-lg transition active:scale-95"
              >
                Create Free Account
                <ArrowRight className="w-4 h-4" />
              </Link>
              <a
                href="/#pricing"
                onClick={scrollToPricing}
                className="inline-flex items-center gap-2 px-6 py-3.5 rounded-2xl border border-white/30 bg-white/10 hover:bg-white/20 text-white text-sm font-bold transition"
              >
                View Plans
              </a>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
