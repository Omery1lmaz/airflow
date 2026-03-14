import Link from "next/link";
import { ArrowRight, Activity, Database, Server, Layers, Settings, Search, Bell } from "lucide-react";
import { getSignupUrl } from "@/lib/appLinks";

export default function HeroSection() {
  return (
    <section className="relative pt-20 pb-24 lg:pt-32 lg:pb-32 overflow-hidden">
      {/* Background Decor */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-full h-full -z-10 bg-slate-50/50" />
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[120%] h-[500px] bg-gradient-to-b from-blue-50/50 to-transparent -z-10 blur-3xl opacity-60" />

      <div className="container mx-auto px-4">
        <div className="flex flex-col lg:flex-row items-center gap-16">
          <div className="flex-1 text-center lg:text-left">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-50 border border-blue-100 text-[11px] font-black uppercase tracking-widest text-blue-600 mb-6 shadow-sm">
              <span className="flex h-2 w-2 rounded-full bg-blue-600 animate-pulse" />
              Next Gen B2B Mailwise
            </div>
            
            <h1 className="text-5xl lg:text-7xl font-black tracking-tighter text-slate-900 leading-[0.9] mb-6 uppercase">
              Automate your <span className="text-blue-600">Enterprise</span> Growth
            </h1>
            
            <p className="text-lg text-slate-600 mb-10 max-w-2xl mx-auto lg:mx-0 font-medium leading-relaxed">
              Connect your CRM to powerful automated workflows. 
              The most deterministic way to handle lead data, enrich contacts, and scale your sales execution 
              without complex engineering overhead.
            </p>

            <div className="flex flex-col sm:flex-row items-center justify-center lg:justify-start gap-4 mb-12">
              <Link
                href={getSignupUrl()}
                className="group flex h-14 items-center justify-center rounded-2xl bg-blue-600 px-8 text-[14px] font-black uppercase tracking-widest text-white shadow-blue-200 shadow-2xl transition-all hover:bg-blue-700 hover:scale-[1.02] active:scale-95"
              >
                Start Building Free
                <ArrowRight className="ml-2 transition-transform group-hover:translate-x-1" size={18} />
              </Link>
              <Link
                href="#pricing"
                className="flex h-14 items-center justify-center rounded-2xl border-2 border-slate-200 bg-white px-8 text-[14px] font-black uppercase tracking-widest text-slate-900 transition-all hover:bg-slate-50 hover:border-slate-300"
              >
                View Plans
              </Link>
            </div>
          </div>

          <div className="flex-1 w-full max-w-2xl mx-auto lg:max-w-none">
            <div className="relative">
              <div className="absolute -inset-4 bg-gradient-to-tr from-blue-500/10 to-blue-500/10 blur-2xl opacity-50 -z-10" />
              
              {/* SaaS Dashboard Mockup */}
              <div className="rounded-3xl border border-slate-200/60 bg-white/70 p-2 shadow-2xl shadow-blue-900/10 backdrop-blur-md">
                <div className="rounded-2xl border border-slate-200/50 bg-white h-[400px] overflow-hidden flex shadow-inner">
                  {/* Sidebar */}
                  <div className="w-16 border-r border-slate-100 bg-slate-50/50 flex flex-col items-center py-6 gap-6">
                    <div className="h-8 w-8 rounded-lg bg-blue-600 shadow-md flex items-center justify-center text-white mb-2">
                      <Layers size={18} />
                    </div>
                    {[Activity, Database, Layers, Bell, Settings].map((Icon, i) => (
                      <div key={i} className={`h-8 w-8 rounded-lg flex items-center justify-center transition-colors ${i === 2 ? 'bg-blue-50 text-blue-600' : 'text-slate-400 hover:bg-slate-100'}`}>
                        <Icon size={18} />
                      </div>
                    ))}
                  </div>

                  {/* Main Content */}
                  <div className="flex-1 flex flex-col">
                    {/* Header */}
                    <div className="h-14 border-b border-slate-100 px-6 flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className="h-4 w-4 bg-slate-200 rounded" />
                        <div className="h-1 w-24 bg-slate-100 rounded" />
                      </div>
                      <div className="flex items-center gap-3">
                        <Search size={16} className="text-slate-300" />
                        <div className="h-8 w-8 rounded-full bg-slate-100 border border-slate-200" />
                      </div>
                    </div>

                    {/* Content / DAG View */}
                    <div className="flex-1 p-8 bg-slate-50/30 relative overflow-hidden">
                      <div className="mb-6 flex items-center justify-between">
                        <div>
                          <div className="text-[10px] font-black uppercase tracking-widest text-blue-500 mb-1">Active Workflow</div>
                          <div className="text-xl font-black text-slate-900 uppercase tracking-tighter">Lead Enrichment DAG</div>
                        </div>
                        <div className="h-8 px-4 rounded-xl bg-emerald-50 text-emerald-600 text-[10px] font-black uppercase tracking-widest border border-emerald-100 flex items-center">
                          Running
                        </div>
                      </div>

                      {/* Abstract Nodes */}
                      <div className="relative mt-12 flex justify-between items-center h-32">
                        {/* Connecting Lines */}
                        <div className="absolute top-1/2 left-0 w-full h-px bg-slate-200 border-dashed border-t" />
                        
                        <div className="relative h-16 w-16 rounded-2xl bg-white border border-slate-200 shadow-lg flex items-center justify-center animate-bounce-slow">
                          <Database size={24} className="text-slate-500" />
                        </div>
                        <div className="relative h-20 w-20 rounded-2xl bg-blue-600 shadow-2xl shadow-blue-200 text-white flex items-center justify-center scale-110 z-10">
                          <Activity size={28} />
                        </div>
                        <div className="relative h-16 w-16 rounded-2xl bg-white border border-slate-200 shadow-lg flex items-center justify-center animate-pulse">
                          <Server size={24} className="text-slate-500" />
                        </div>
                      </div>

                      {/* Grid background */}
                      <div className="absolute inset-0 -z-10 opacity-20" style={{ backgroundImage: 'radial-gradient(#6366f1 0.5px, transparent 0.5px)', backgroundSize: '24px 24px' }} />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
