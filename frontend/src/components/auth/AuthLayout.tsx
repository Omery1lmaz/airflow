import React, { ReactNode } from 'react';
import { Activity, Layers, CheckCircle2 } from 'lucide-react';

interface AuthLayoutProps {
    children: ReactNode;
}

export function AuthLayout({ children }: AuthLayoutProps) {
    return (
        <div className="min-h-screen bg-white flex flex-col md:flex-row overflow-hidden font-sans">
            {/* Left side: Premium Branding */}
            <div className="hidden md:flex flex-col flex-1 bg-slate-950 p-16 text-white justify-between relative overflow-hidden">
                {/* Visual Interest / Gradients */}
                <div className="absolute top-0 right-0 w-[500px] h-[500px] bg-blue-600/20 rounded-full blur-[120px] -translate-y-1/2 translate-x-1/2" />
                <div className="absolute bottom-0 left-0 w-[500px] h-[500px] bg-blue-600/10 rounded-full blur-[120px] translate-y-1/2 -translate-x-1/2" />
                
                {/* Logo */}
                <div className="relative z-10 flex items-center space-x-3">
                    <div className="h-10 w-10 rounded-xl bg-blue-600 flex items-center justify-center shadow-blue-500/20 shadow-xl">
                        <Layers size={22} fill="currentColor" />
                    </div>
                    <span className="text-xl font-black uppercase tracking-widest">ORCHESTRATOR</span>
                </div>

                {/* Content */}
                <div className="relative z-10 max-w-lg mb-12">
                    <h2 className="text-5xl lg:text-6xl font-black mb-8 leading-[0.9] uppercase tracking-tighter">
                        Absolute <span className="text-blue-400">Deterministic</span> Execution.
                    </h2>
                    <p className="text-lg text-slate-400 font-medium mb-12 leading-relaxed">
                        Scale your B2B operations with a unified orchestration layer. 
                        No more fragmented lead data or manual workflow triggers.
                    </p>
                    
                    <div className="space-y-6">
                        {[
                            "SOC2 Type II Compliant Governance",
                            "99.99% Deterministic Uptime",
                            "Enterprise Data Integration Layer"
                        ].map((text, i) => (
                            <div key={i} className="flex items-center space-x-4 group">
                                <div className="h-6 w-6 rounded-full bg-blue-500/10 border border-blue-500/20 flex items-center justify-center text-blue-400 group-hover:bg-blue-500/20 transition-colors">
                                    <CheckCircle2 size={14} strokeWidth={3} />
                                </div>
                                <span className="text-[13px] font-black uppercase tracking-widest text-slate-300">{text}</span>
                            </div>
                        ))}
                    </div>
                </div>

                {/* Footer */}
                <div className="relative z-10 text-[11px] font-black uppercase tracking-[0.2em] text-slate-500">
                    © {new Date().getFullYear()} Orchestrator Technologies / System v4.0
                </div>
            </div>

            {/* Right side: Modern Auth Card Container */}
            <div className="flex-1 flex flex-col justify-center items-center p-8 bg-slate-50/50 relative">
                {/* Grid Background for Right Side */}
                <div className="absolute inset-0 z-0 opacity-[0.03]" style={{ backgroundImage: 'radial-gradient(#3b82f6 1px, transparent 1px)', backgroundSize: '32px 32px' }} />
                
                <div className="w-full max-w-md relative z-10">
                    <div className="bg-white/80 backdrop-blur-xl rounded-[2.5rem] border border-slate-200/60 p-10 shadow-2xl shadow-blue-900/5">
                        {children}
                    </div>
                </div>
            </div>
        </div>
    );
}
