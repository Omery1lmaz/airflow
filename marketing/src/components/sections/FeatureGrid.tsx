import { LayoutTemplate, Network, Braces, Lock, FileSpreadsheet, ListTree, RefreshCcw, ActivitySquare } from "lucide-react";

export default function FeatureGrid() {
    const features = [
        {
            title: "Workspace Architecture",
            description: "Strict isolation ensuring teams only orchestrate logic across data segments they completely control and authorize.",
            icon: <LayoutTemplate className="h-6 w-6 text-slate-700" />,
        },
        {
            title: "DAG Execution Trees",
            description: "Map out highly sophisticated task transitions visually. Trace input dependencies through beautiful relational graphs.",
            icon: <Network className="h-6 w-6 text-slate-700" />,
        },
        {
            title: "Human-Readable UX",
            description: "Say goodbye to tailing container logs. We parse raw job outputs into semantic, actionable JSON summaries instantly.",
            icon: <Braces className="h-6 w-6 text-slate-700" />,
        },
        {
            title: "CRM Scoring Engine",
            description: "Pre-process and classify raw contact, company, and opportunity imports automatically before pushing them to operators.",
            icon: <ListTree className="h-6 w-6 text-slate-700" />,
        },
        {
            title: "Robust Batch Processing",
            description: "Upload flat CSV files seamlessly against strict validation typing rules mapped beautifully across your relational logic.",
            icon: <FileSpreadsheet className="h-6 w-6 text-slate-700" />,
        },
        {
            title: "Snapshot State Recovery",
            description: "Jobs break. When they do, trace the exact task and payload parameter input. Restart safely from failed transitions without duplicity.",
            icon: <RefreshCcw className="h-6 w-6 text-slate-700" />,
        },
        {
            title: "Granular Traceability",
            description: "Track exactly who triggered what pipeline, what data was transformed, and how resulting metrics scaled your targets.",
            icon: <ActivitySquare className="h-6 w-6 text-slate-700" />,
        },
        {
            title: "Role-Based Governance",
            description: "Protect environments by restricting destructive operator transitions uniquely to administrator-classed identities natively.",
            icon: <Lock className="h-6 w-6 text-slate-700" />,
        },
    ];

    return (
        <section id="features" className="py-24 bg-white">
            <div className="container mx-auto px-4 md:px-6">
                <div className="flex flex-col items-center justify-center space-y-4 text-center mb-16">
                    <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">Platform Capabilities</h2>
                    <p className="max-w-[700px] text-lg text-slate-600">
                        A comprehensive suite scaling raw technical pipeline foundations up to explicit business intelligence observability.
                    </p>
                </div>

                <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6 max-w-7xl mx-auto">
                    {features.map((feature, idx) => (
                        <div
                            key={idx}
                            className="group relative flex flex-col rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition-all hover:shadow-md hover:border-blue-200"
                        >
                            <div className="mb-4 inline-flex h-12 w-12 items-center justify-center rounded-xl bg-slate-100 transition-colors group-hover:bg-blue-50 group-hover:text-blue-600">
                                {feature.icon}
                            </div>
                            <h3 className="mb-2 text-lg font-bold text-slate-900 group-hover:text-blue-900 transition-colors">{feature.title}</h3>
                            <p className="text-sm text-slate-600 leading-relaxed max-w-sm">
                                {feature.description}
                            </p>
                        </div>
                    ))}
                </div>
            </div>
        </section>
    );
}
