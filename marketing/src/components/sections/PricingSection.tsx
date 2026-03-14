import Link from "next/link";
import { Check, Zap, Shield, Crown } from "lucide-react";
import { getSignupUrl } from "@/lib/appLinks";

const PLANS = [
  {
    name: "Free",
    price: "0",
    description: "Perfect for exploring basic email automation.",
    features: [
      "Manual workflows",
      "Basic CRM visibility",
      "Standard templates",
      "Community support",
      "Single workspace"
    ],
    cta: "Start for Free",
    planKey: "free",
    popular: false,
    color: "slate"
  },
  {
    name: "Pro",
    price: "29",
    description: "Advanced tools for high-performing teams.",
    features: [
      "Visual workflow builder",
      "Automated scheduling",
      "Template cloning",
      "Source/output insights",
      "Priority email support"
    ],
    cta: "Get Started",
    planKey: "pro",
    popular: true,
    color: "indigo"
  },
  {
    name: "Enterprise",
    price: "Custom",
    description: "Compliance and governance for large organizations.",
    features: [
      "Advanced lifecycle governance",
      "Audit history tracking",
      "SAML / SSO readiness",
      "Custom onboarding",
      "Dedicated account manager"
    ],
    cta: "Contact Sales",
    planKey: "enterprise",
    popular: false,
    color: "purple"
  }
];

export default function PricingSection() {
  return (
    <section id="pricing" className="py-24 bg-slate-50">
      <div className="container mx-auto px-4">
        <div className="text-center max-w-3xl mx-auto mb-16">
          <h2 className="text-4xl font-extrabold tracking-tight text-slate-900 mb-4 uppercase">
            Simple, Transparent Pricing
          </h2>
          <p className="text-lg text-slate-600 font-medium">
            Choose the plan that fits your execution volume and governance needs.
          </p>
        </div>

        <div className="grid md:grid-cols-3 gap-8 max-w-6xl mx-auto">
          {PLANS.map((plan) => (
            <div
              key={plan.name}
              className={`relative flex flex-col p-8 rounded-3xl bg-white transition-all duration-300 ${
                plan.popular
                  ? "ring-2 ring-blue-600 shadow-2xl scale-105 z-10"
                  : "border border-slate-200 shadow-sm hover:shadow-xl"
              }`}
            >
              {plan.popular && (
                <div className="absolute top-0 right-8 -translate-y-1/2 bg-blue-600 text-white text-[10px] font-black uppercase tracking-widest px-4 py-1 rounded-full shadow-lg">
                  Most Popular
                </div>
              )}

              <div className="mb-8">
                <h3 className="text-lg font-black uppercase tracking-widest text-slate-900 mb-2">
                  {plan.name}
                </h3>
                <div className="flex items-baseline gap-1 mb-4">
                  {plan.price !== "Custom" && (
                    <span className="text-sm font-bold text-slate-500">$</span>
                  )}
                  <span className="text-5xl font-black tracking-tighter text-slate-900">
                    {plan.price}
                  </span>
                  {plan.price !== "Custom" && (
                    <span className="text-sm font-bold text-slate-400">/mo</span>
                  )}
                </div>
                <p className="text-sm text-slate-500 font-medium leading-relaxed">
                  {plan.description}
                </p>
              </div>

              <ul className="space-y-4 mb-10 flex-1">
                {plan.features.map((feature) => (
                  <li key={feature} className="flex items-start gap-3">
                    <div className={`mt-0.5 rounded-full p-0.5 ${plan.popular ? 'bg-blue-100 text-blue-600' : 'bg-slate-100 text-slate-500'}`}>
                      <Check size={14} strokeWidth={3} />
                    </div>
                    <span className="text-[13px] font-bold text-slate-600 leading-tight">
                      {feature}
                    </span>
                  </li>
                ))}
              </ul>

              <Link
                href={plan.planKey === 'enterprise' ? '/demo-request' : getSignupUrl(plan.planKey)}
                className={`flex h-12 items-center justify-center rounded-xl text-[13px] font-bold uppercase tracking-widest transition-all ${
                  plan.popular
                    ? "bg-blue-600 text-white shadow-blue-100 shadow-xl hover:bg-blue-700 active:scale-95"
                    : "bg-slate-900 text-white hover:bg-slate-800 active:scale-95"
                }`}
              >
                {plan.cta}
              </Link>
            </div>
          ))}
        </div>
        
        <div className="mt-16 text-center">
          <p className="text-sm text-slate-400 font-semibold uppercase tracking-widest flex items-center justify-center gap-2">
             All plans include 14-day free trial on Pro features
          </p>
        </div>
      </div>
    </section>
  );
}
