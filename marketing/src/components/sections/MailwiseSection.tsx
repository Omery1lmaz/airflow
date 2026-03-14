import { Play, RotateCcw, ActivitySquare, CheckCircle2, Braces } from "lucide-react";

export default function MailwiseSection() {
    return (
        <section id="orchestration" className="py-16 md:py-24 bg-white">
            <div className="container mx-auto px-4 md:px-6">
                <div className="bg-slate-900 text-slate-50 rounded-[2.5rem] py-20 md:py-32 px-8 md:px-12 lg:px-20 relative overflow-hidden shadow-2xl border border-slate-800">
                    {/* Background styling for dark section */}
                    <div className="absolute inset-0 bg-[linear-gradient(to_right,#ffffff0a_1px,transparent_1px),linear-gradient(to_bottom,#ffffff0a_1px,transparent_1px)] bg-[size:32px_32px]"></div>
                    {/* Inner section background detail */}
                    <div className="absolute top-0 right-0 -translate-y-1/2 translate-x-1/2 h-64 w-64 rounded-full bg-blue-500/10 blur-[80px]"></div>

                    <div className="grid lg:grid-cols-2 gap-16 items-center relative z-10">

                        <div className="space-y-8 max-w-xl">
                            <div className="inline-flex items-center rounded-full border border-blue-500/30 bg-blue-500/10 px-3 py-1 text-sm font-medium text-blue-300">
                                Orchestration Control Plane
                            </div>

                            <h2 className="text-3xl font-bold tracking-tight sm:text-4xl lg:text-5xl text-white">
                                Airflow-style workflows, <br />
                                <span className="text-blue-400">without the CLI overhead.</span>
                            </h2>

                            <p className="text-lg text-slate-400 leading-relaxed">
                                Gain comprehensive visibility into pipeline orchestration. Watch your datasets transform through dependent execution steps modeled dynamically over your CRM ecosystem.
                            </p>

                            <ul className="space-y-6">
                                {[
                                    {
                                        icon: <ActivitySquare className="h-5 w-5 text-blue-400" />,
                                        title: "DAG Run Visibility",
                                        desc: "Visualize precise dependencies. Know instantly if a normalization task stalls subsequent data loaders."
                                    },
                                    {
                                        icon: <RotateCcw className="h-5 w-5 text-blue-400" />,
                                        title: "Compare and Restart",
                                        desc: "Pipelines break. Snapshot entire payload states and cleanly restart from the exact failed node transition securely."
                                    },
                                    {
                                        icon: <Braces className="h-5 w-5 text-emerald-400" />,
                                        title: "JSON Output Demystification",
                                        desc: "Say goodbye to terminal logs. We explicitly capture standard outputs into business metrics automatically mapped back to UI grids."
                                    }
                                ].map((item, idx) => (
                                    <li key={idx} className="flex gap-4">
                                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-800 border border-slate-700/50 shadow-inner">
                                            {item.icon}
                                        </div>
                                        <div>
                                            <h3 className="text-base font-semibold text-white">{item.title}</h3>
                                            <p className="mt-1 text-sm text-slate-400 leading-relaxed max-w-md">{item.desc}</p>
                                        </div>
                                    </li>
                                ))}
                            </ul>
                        </div>

                        {/* Mockup Right Pane */}
                        <div className="rounded-xl border border-slate-700/50 bg-[#0f172a]/95 shadow-2xl backdrop-blur-md overflow-hidden relative group transition-all">
                            <div className="absolute inset-0 bg-gradient-to-tr from-blue-900/20 to-blue-900/20 z-0"></div>

                            <div className="flex items-center border-b border-slate-800 bg-[#1e293b]/50 px-4 py-3 relative z-10">
                                <div className="flex gap-1.5">
                                    <div className="h-3 w-3 rounded-full bg-red-500/80"></div>
                                    <div className="h-3 w-3 rounded-full bg-amber-500/80"></div>
                                    <div className="h-3 w-3 rounded-full bg-emerald-500/80"></div>
                                </div>
                                <div className="mx-auto text-xs text-slate-400 font-mono flex items-center">
                                    <Play className="h-3 w-3 mr-2 text-blue-400 animate-pulse" /> workflow_run_ad3490
                                </div>
                            </div>

                            <div className="p-6 relative z-10 bg-[#0f172a]">
                                {/* Fake dashboard row */}
                                <div className="flex gap-4 mb-6">
                                    <div className="flex-1 rounded-lg border border-slate-800 bg-slate-900/50 p-4">
                                        <div className="text-xs text-slate-500 uppercase tracking-widest font-semibold mb-1">Status</div>
                                        <div className="flex items-center gap-2 text-emerald-400 font-medium">
                                            <CheckCircle2 className="h-4 w-4" /> SUCCESS
                                        </div>
                                    </div>
                                    <div className="flex-1 rounded-lg border border-slate-800 bg-slate-900/50 p-4">
                                        <div className="text-xs text-slate-500 uppercase tracking-widest font-semibold mb-1">Outputs</div>
                                        <div className="text-slate-200 font-medium font-mono">12,045 Records</div>
                                    </div>
                                </div>

                                {/* Fake JSON Parsed Block */}
                                <div className="rounded-lg border border-slate-800 bg-slate-900 p-4 font-mono text-sm shadow-inner">
                                    <div className="flex items-center justify-between mb-3 border-b border-slate-800 pb-2">
                                        <span className="text-slate-400 text-[10px] uppercase tracking-widest">transform_normalize_contacts.py</span>
                                        <span className="text-[10px] bg-slate-800 px-2 py-0.5 rounded text-blue-400 border border-slate-700">JSON EXPORT</span>
                                    </div>

                                    <div className="flex flex-col gap-2">
                                        <div className="flex justify-between bg-slate-800/40 px-3 py-1.5 rounded border border-slate-800/60 transition-colors hover:bg-slate-800/60">
                                            <span className="text-blue-300">records_extracted:</span> <span className="text-amber-300 font-bold">12045</span>
                                        </div>
                                        <div className="flex justify-between bg-slate-800/40 px-3 py-1.5 rounded border border-slate-800/60 transition-colors hover:bg-slate-800/60">
                                            <span className="text-blue-300">records_skipped:</span> <span className="text-slate-400 font-bold">0</span>
                                        </div>
                                        <div className="flex justify-between bg-slate-800/40 px-3 py-1.5 rounded border border-slate-800/60 transition-colors hover:bg-slate-800/60">
                                            <span className="text-blue-300">records_normalized:</span> <span className="text-emerald-400 font-bold">12045</span>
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
