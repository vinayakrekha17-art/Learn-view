import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import LandingNavbar from "../components/landing/LandingNavbar";
import HeroSection from "../components/landing/HeroSection";
import FeaturesSection from "../components/landing/FeaturesSection";
import HowItWorksSection from "../components/landing/HowItWorksSection";
import ProductShowcase from "../components/landing/ProductShowcase";
import PricingSection from "../components/landing/PricingSection";
import TrustAndFaqSection from "../components/landing/TrustAndFaqSection";
import FinalCtaSection from "../components/landing/FinalCtaSection";
import LandingFooter from "../components/landing/LandingFooter";

export default function LandingPage() {
  const location = useLocation();

  useEffect(() => {
    document.title = "LearnView — Learn Smarter. Grow Faster.";
  }, []);

  useEffect(() => {
    if (location.hash) {
      const id = location.hash.replace("#", "");
      const target = document.getElementById(id);
      if (target) {
        setTimeout(() => {
          target.scrollIntoView({ behavior: "smooth", block: "start" });
        }, 60);
      }
    } else {
      window.scrollTo({ top: 0, behavior: "instant" });
    }
  }, [location.hash]);

  return (
    <div className="min-h-screen bg-[#F8FAFC] dark:bg-[#0F172A] text-[#172033] dark:text-[#F8FAFC] transition-colors">
      <LandingNavbar />
      <main>
        <HeroSection />
        <FeaturesSection />
        <HowItWorksSection />
        <ProductShowcase />
        <PricingSection />
        <TrustAndFaqSection />
        <FinalCtaSection />
      </main>
      <LandingFooter />
    </div>
  );
}
