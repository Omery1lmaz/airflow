import Link from "next/link";
import { Navbar } from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import { CheckCircle2, ArrowRight, Home } from "lucide-react";

export default function DemoSuccessPage() {
    return (
        <div className="flex min-h-screen flex-col bg-white">
            <Navbar />
            
            <main className="flex-1 flex items-center justify-center py-20">
                <div className="container mx-auto px-4 flex flex-col items-center text-center">
                    <div className="h-20 w-20 rounded-full bg-emerald-100 flex items-center justify-center mb-8 text-emerald-600 animate-in zoom-in duration-500">
                        <CheckCircle2 size={40} />
                    </div>
                    
                    <div className="max-w-xl space-y-6">
                        <h1 className="text-4xl font-extrabold tracking-tight text-slate-900 sm:text-5xl">
                            Request received!
                        </h1>
                        <p className="text-xl text-slate-600 leading-relaxed">
                            Thanks for your interest in Mailwise. One of our solution engineers will reach out to your work email shortly to schedule a platform demo.
                        </p>
                    </div>
                    
                    <div className="flex flex-col sm:flex-row items-center gap-4 mt-12 w-full max-w-md">
                        <Link 
                            href="/" 
                            className="w-full sm:flex-1 inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white px-8 py-4 text-sm font-bold text-slate-900 shadow-sm transition-colors hover:bg-slate-50"
                        >
                            <Home className="mr-2 h-4 w-4" />
                            Return Home
                        </Link>
                        <Link 
                            href="/#features" 
                            className="w-full sm:flex-1 inline-flex items-center justify-center rounded-lg bg-blue-600 px-8 py-4 text-sm font-bold text-white shadow-lg transition-all hover:bg-blue-700 hover:shadow-blue-600/20"
                        >
                            Explore Platform
                            <ArrowRight className="ml-2 h-4 w-4" />
                        </Link>
                    </div>
                    
                    <div className="mt-16 pt-8 border-t border-slate-100 w-full max-w-2xl">
                        <p className="text-sm text-slate-400">
                            Need immediate assistance? Email us at <span className="font-semibold text-slate-600">sales@mailwise.io</span>
                        </p>
                    </div>
                </div>
            </main>

            <Footer />
        </div>
    );
}
