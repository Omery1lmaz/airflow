import { CheckCircle2, X } from "lucide-react";

export default function ProblemSolution() {
    return (
        <section className="py-20 md:py-32 bg-slate-50 relative overflow-hidden">
            <div className="container mx-auto px-4 md:px-6">
                <div className="mx-auto max-w-[800px] text-center mb-16">
                    <h2 className="text-3xl font-bold tracking-tight sm:text-4xl text-slate-900 mb-4">
                        Data means nothing without controlled execution
                    </h2>
                    <p className="text-lg text-slate-600">
                        Most teams excel at collecting CRM data, but struggle to operationalize it.
                        When data sits idle, opportunities freeze.
                    </p>
                </div>

                <div className="grid md:grid-cols-2 gap-8 lg:gap-12 max-w-5xl mx-auto">
                    {/* The Problem */}
                    <div className="relative rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
                        <div className="absolute top-0 right-8 -translate-y-1/2 rounded-full bg-red-100 px-3 py-1 text-xs font-semibold text-red-700 border border-red-200">
                            The Old Way
                        </div>
                        <h3 className="text-xl font-bold text-slate-900 mb-6 flex items-center">
                            Black Box Data Stalls
                        </h3>

                        <ul className="space-y-4">
                            {[
                                "CRM contacts get dumped into massive static lists without context.",
                                "Engineers must manually write scripts to run cron jobs.",
                                "No one knows when a pipeline fails until a customer complains.",
                                "Outputs and logs are unreadable text blocks in CI runners."
                            ].map((item, i) => (
                                <li key={i} className="flex gap-3 text-slate-600">
                                    <div className="flex-shrink-0 mt-1">
                                        <X className="h-5 w-5 text-red-500" />
                                    </div>
                                    <span>{item}</span>
                                </li>
                            ))}
                        </ul>
                    </div>

                    {/* The Solution */}
                    <div className="relative rounded-2xl border border-blue-200 bg-gradient-to-br from-blue-50 to-white p-8 shadow-md">
                        <div className="absolute top-0 right-8 -translate-y-1/2 rounded-full bg-blue-100 px-3 py-1 text-xs font-semibold text-blue-700 border border-blue-200">
                            The Mailwise
                        </div>
                        <h3 className="text-xl font-bold text-slate-900 mb-6 flex items-center">
                            Active CRM Operations
                        </h3>

                        <ul className="space-y-4">
                            {[
                                "Score and classify entity datasets right alongside execution boundaries.",
                                "Trigger DAG-based operational logic linked directly to your active intelligence.",
                                "Instantly know if a job stalls through beautiful execution visibility.",
                                "Review structured metadata dictating exactly what changed and why."
                            ].map((item, i) => (
                                <li key={i} className="flex gap-3 text-slate-700">
                                    <div className="flex-shrink-0 mt-1">
                                        <CheckCircle2 className="h-5 w-5 text-emerald-500" />
                                    </div>
                                    <span>{item}</span>
                                </li>
                            ))}
                        </ul>
                    </div>
                </div>

            </div>
        </section>
    );
}
