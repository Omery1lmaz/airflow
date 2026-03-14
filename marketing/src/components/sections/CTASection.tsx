import { ArrowRight, Zap } from "lucide-react";
import Link from "next/link";
import { getSignupUrl, getDemoUrl } from "@/lib/appLinks";

export default function CTASection() {
    return (
        <section className="py-12 bg-white">
            <div className="container mx-auto px-4 md:px-6">
                <div className="py-24 bg-blue-600 rounded-[3rem] relative overflow-hidden shadow-2xl shadow-blue-200 border border-blue-500">
                    {/* Background glow effects */}
                    <div className="absolute top-0 right-0 -translate-y-12 translate-x-1/3">
                        <div className="h-[400px] w-[400px] rounded-full bg-blue-400 opacity-30 blur-[80px]"></div>
                    </div>
                    <div className="absolute bottom-0 left-0 translate-y-1/3 -translate-x-1/3">
                        <div className="h-[300px] w-[300px] rounded-full bg-blue-500 opacity-30 blur-[80px]"></div>
                    </div>

                    <div className="relative z-10 mx-auto max-w-3xl text-center space-y-8 px-8">
                        <div className="flex justify-center mb-6">
                            <div className="h-16 w-16 rounded-2xl bg-white/10 backdrop-blur-xl flex items-center justify-center border border-white/20">
                                <Zap className="text-white" size={32} fill="currentColor" />
                            </div>
                        </div>
                        
                        <h2 className="text-4xl font-black tracking-tighter sm:text-5xl lg:text-6xl text-white uppercase leading-[0.9]">
                            Unlock Absolute Clarity in Your CRM Operations
                        </h2>
                        
                        <p className="text-lg font-medium text-blue-100 max-w-2xl mx-auto leading-relaxed">
                            Stop guessing why your lead imports failed. Start orchestrating 
                            deterministic logic trees explicitly mapped to your intelligent entities.
                        </p>

                        <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-4">
                            <Link
                                href={getSignupUrl()}
                                className="w-full sm:w-auto inline-flex h-14 items-center justify-center rounded-2xl bg-white px-10 text-[14px] font-black uppercase tracking-widest text-blue-900 shadow-xl transition-all hover:bg-slate-50 hover:scale-[1.02] active:scale-95"
                            >
                                Get Started Now
                            </Link>
                            <Link
                                href={getDemoUrl()}
                                className="w-full sm:w-auto inline-flex h-14 items-center justify-center rounded-2xl border-2 border-blue-400/50 bg-blue-500/20 px-10 text-[14px] font-black uppercase tracking-widest text-white backdrop-blur-sm transition-all hover:bg-blue-500/40"
                            >
                                Book a Demo
                                <ArrowRight className="ml-2 h-5 w-5" />
                            </Link>
                        </div>

                        <p className="text-[11px] font-black uppercase tracking-widest text-blue-200 pt-6">
                            14-day unrestricted trial · No credit card required · Instant setup
                        </p>
                    </div>
                </div>
            </div>
        </section>
    );
}
