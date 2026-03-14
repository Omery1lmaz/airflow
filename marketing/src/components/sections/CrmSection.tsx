import { Database, TrendingUp, Users, ArrowUpRight } from "lucide-react";

export default function CrmSection() {
    return (
        <section id="crm" className="py-24 bg-white relative overflow-hidden">
            <div className="container mx-auto px-4 md:px-6">
                <div className="flex flex-col items-center justify-center space-y-4 text-center mb-16 max-w-3xl mx-auto">
                    <div className="inline-flex items-center rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-sm font-medium text-emerald-800">
                        Intelligent Data Base
                    </div>
                    <h2 className="text-3xl font-bold tracking-tight sm:text-4xl lg:text-5xl">
                        More than just a staging table.
                    </h2>
                    <p className="text-lg text-slate-600">
                        Native structures for Contacts, Companies, and Opportunities.
                        Import messy flat files and watch them translate into structured, scored entities ready for logic.
                    </p>
                </div>

                <div className="grid lg:grid-cols-3 gap-8">
                    {/* Feature 1 */}
                    <div className="flex flex-col p-8 rounded-2xl border border-slate-200 bg-white shadow-sm hover:shadow-md transition-shadow">
                        <div className="h-12 w-12 rounded-xl bg-emerald-100 flex items-center justify-center mb-6">
                            <Database className="h-6 w-6 text-emerald-600" />
                        </div>
                        <h3 className="text-xl font-bold text-slate-900 mb-3">Structured Entities</h3>
                        <p className="text-slate-600 leading-relaxed">
                            Don't operate on generic JSON schemas. Our data model natively understands standard CRM definitions, separating people from the organizations they belong to.
                        </p>
                    </div>

                    {/* Feature 2 */}
                    <div className="flex flex-col p-8 rounded-2xl border border-slate-200 bg-gradient-to-br from-white to-slate-50 shadow-sm hover:shadow-md transition-shadow lg:-translate-y-4">
                        <div className="h-12 w-12 rounded-xl bg-blue-100 flex items-center justify-center mb-6">
                            <TrendingUp className="h-6 w-6 text-blue-600" />
                        </div>
                        <h3 className="text-xl font-bold text-slate-900 mb-3">Explainable Scoring</h3>
                        <p className="text-slate-600 leading-relaxed mb-6">
                            Automatically calculate entity quality based on customizable heuristics. Filter logic gates based on health scores spanning 0 to 100 before committing expensive automation sequences.
                        </p>
                        {/* Small Mock within the card */}
                        <div className="mt-auto rounded-lg border border-blue-100 bg-white p-3 shadow-sm flex items-center justify-between">
                            <div className="flex items-center gap-2">
                                <div className="h-8 w-8 rounded-full bg-slate-100 flex items-center justify-center text-xs font-bold text-slate-600">JS</div>
                                <div className="text-sm font-medium text-slate-900">John Smith</div>
                            </div>
                            <div className="flex items-center gap-1.5 px-2 py-1 bg-emerald-50 text-emerald-700 text-xs font-bold rounded border border-emerald-100">
                                <ArrowUpRight className="h-3 w-3" /> 84 Score
                            </div>
                        </div>
                    </div>

                    {/* Feature 3 */}
                    <div className="flex flex-col p-8 rounded-2xl border border-slate-200 bg-white shadow-sm hover:shadow-md transition-shadow">
                        <div className="h-12 w-12 rounded-xl bg-blue-100 flex items-center justify-center mb-6">
                            <Users className="h-6 w-6 text-blue-600" />
                        </div>
                        <h3 className="text-xl font-bold text-slate-900 mb-3">CSV Batch Imports</h3>
                        <p className="text-slate-600 leading-relaxed">
                            Incorporate new datasets rapidly. Our asynchronous import processors handle large payload files seamlessly without freezing your workspace operations.
                        </p>
                    </div>
                </div>

            </div>
        </section>
    );
}
