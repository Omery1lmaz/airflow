import Link from "next/link";
import { ArrowRight, Menu, Zap } from "lucide-react";
import { getLoginUrl, getSignupUrl, getDemoUrl } from "@/lib/appLinks";

export function Navbar() {
    return (
        <header className="sticky top-0 z-50 w-full border-b border-slate-200/60 bg-white/80 backdrop-blur-md">
            <div className="container mx-auto px-4 h-16 flex items-center justify-between">
                <div className="flex shrink-0 items-center">
                    <Link href="/" className="flex items-center gap-2 group">
                        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-600 text-white shadow-blue-200 shadow-lg group-hover:scale-105 transition-transform">
                            <Zap size={20} fill="currentColor" />
                        </div>
                        <span className="font-extrabold text-xl tracking-tighter text-slate-900 hidden sm:inline-block">
                            MAILWISE
                        </span>
                    </Link>
                </div>

                <nav className="hidden md:flex items-center gap-8 text-[13px] font-bold uppercase tracking-widest text-slate-500">
                    <Link href="#features" className="hover:text-blue-600 transition-colors">
                        Features
                    </Link>
                    <Link href="#pricing" className="hover:text-blue-600 transition-colors">
                        Pricing
                    </Link>
                    <Link href={getDemoUrl()} className="hover:text-blue-600 transition-colors">
                        Request Demo
                    </Link>
                </nav>

                <div className="flex items-center justify-end gap-3">
                    <div className="hidden sm:flex items-center gap-3">
                        <Link 
                            href={getLoginUrl()} 
                            className="text-[13px] font-bold uppercase tracking-widest text-slate-600 hover:text-blue-600 px-4 py-2 transition-colors"
                        >
                            Log in
                        </Link>
                        <Link
                            href={getSignupUrl()}
                            className="inline-flex h-10 items-center justify-center rounded-xl bg-blue-600 px-6 text-[13px] font-bold uppercase tracking-widest text-white shadow-blue-100 shadow-xl transition-all hover:bg-blue-700 hover:scale-[1.02] active:scale-95"
                        >
                            Get Started
                        </Link>
                    </div>
                    <button className="flex items-center justify-center p-2 rounded-lg hover:bg-slate-100 md:hidden transition-colors">
                        <Menu className="h-5 w-5 text-slate-600" />
                        <span className="sr-only">Toggle menu</span>
                    </button>
                </div>
            </div>
        </header>
    );
}
