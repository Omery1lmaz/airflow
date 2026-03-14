import { Navbar } from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import DemoRequestForm from "@/components/forms/DemoRequestForm";
import { CheckCircle2, Shield, Zap, Layers } from "lucide-react";

export default function DemoRequestPage() {
    return (
        <div className="flex min-h-screen flex-col bg-slate-50">
            <Navbar />
            
            <main className="flex-1 py-16 md:py-24">
                <div className="container mx-auto px-4 md:px-6">
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-start max-w-6xl mx-auto">
                        
                        {/* Left Side: Context & Trust */}
                        <div className="space-y-10 lg:sticky lg:top-24">
                            <div className="space-y-4">
                                <h1 className="text-4xl font-extrabold tracking-tight text-slate-900 sm:text-5xl">
                                    See Mailwise <br className="hidden sm:inline" />
                                    <span className="text-blue-600">in action.</span>
                                </h1>
                                <p className="text-lg text-slate-600 max-w-md">
                                    Join forward-thinking RevOps and Data teams who use Mailwise to turn complex CRM logic into deterministic workflows.
                                </p>
                            </div>

                            <div className="space-y-8">
                                <div className="space-y-4">
                                    <h3 className="text-sm font-bold uppercase tracking-widest text-slate-400">What happens next?</h3>
                                    <ul className="space-y-4">
                                        {[
                                            { title: "Brief Discovery Call", text: "We'll reach out within 24 hours to schedule a 15-minute intro." },
                                            { title: "Tailored Demo", text: "A personalized demo focused on your specific CRM and workflow needs." },
                                            { title: "Guided Trial", text: "Get access to a private sandbox with pre-configured templates." }
                                        ].map((step, i) => (
                                            <li key={i} className="flex gap-4">
                                                <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-blue-100 text-blue-600 text-xs font-bold">
                                                    {i + 1}
                                                </div>
                                                <div className="space-y-1">
                                                    <p className="font-bold text-slate-800 text-sm leading-none">{step.title}</p>
                                                    <p className="text-slate-500 text-sm">{step.text}</p>
                                                </div>
                                            </li>
                                        ))}
                                    </ul>
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                    {[
                                        { icon: <Shield className="h-5 w-5" />, title: "Enterprise Ready", text: "RBAC and audit logs" },
                                        { icon: <Zap className="h-5 w-5" />, title: "Instant Sync", text: "Bidirectional CRM flows" },
                                        { icon: <Layers className="h-5 w-5" />, title: "Multi-Workspace", text: "Isolate staging vs prod" },
                                        { icon: <CheckCircle2 className="h-5 w-5" />, title: "SOC2 Compliant", text: "Coming soon early 2026" }
                                    ].map((item, i) => (
                                        <div key={i} className="flex items-center gap-3 p-3 rounded-xl bg-white border border-slate-200 shadow-sm">
                                            <div className="text-blue-600 shrink-0">
                                                {item.icon}
                                            </div>
                                            <div className="min-w-0">
                                                <p className="text-[11px] font-bold text-slate-900 truncate uppercase tracking-tighter">{item.title}</p>
                                                <p className="text-[10px] text-slate-500 truncate">{item.text}</p>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        </div>

                        {/* Right Side: Form */}
                        <div>
                            <DemoRequestForm />
                        </div>
                    </div>
                </div>
            </main>

            <Footer />
        </div>
    );
}
