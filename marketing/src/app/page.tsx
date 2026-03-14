import { Navbar } from "@/components/layout/Navbar";
import HeroSection from "@/components/sections/HeroSection";
import ValueBar from "@/components/sections/ValueBar";
import ProblemSolution from "@/components/sections/ProblemSolution";
import FeatureGrid from "@/components/sections/FeatureGrid";
import ProductPreview from "@/components/sections/ProductPreview";
import MailwiseSection from "@/components/sections/MailwiseSection";
import CrmSection from "@/components/sections/CrmSection";
import SecurityGovernance from "@/components/sections/SecurityGovernance";
import PricingSection from "@/components/sections/PricingSection";
import CTASection from "@/components/sections/CTASection";
import Footer from "@/components/layout/Footer";

export default function Home() {
  return (
    <div className="flex min-h-screen flex-col bg-white">
      <Navbar />
      <main className="flex-1">
        <HeroSection />
        <ValueBar />
        <ProblemSolution />
        <FeatureGrid />
        <ProductPreview />
        <MailwiseSection />
        <CrmSection />
        <SecurityGovernance />
        <PricingSection />
        <CTASection />
      </main>
      <Footer />
    </div>
  );
}
