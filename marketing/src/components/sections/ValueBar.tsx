import { ShieldCheck, Workflow, Database, Users, LineChart, FileJson } from "lucide-react";

export default function ValueBar() {
    const values = [
        {
            icon: <Workflow className="h-5 w-5" />,
            title: "Airflow-style workflows",
        },
        {
            icon: <Database className="h-5 w-5" />,
            title: "Multi-workspace design",
        },
        {
            icon: <ShieldCheck className="h-5 w-5" />,
            title: "Role-aware governance",
        },
        {
            icon: <FileJson className="h-5 w-5" />,
            title: "Structured JSON outputs",
        },
        {
            icon: <Users className="h-5 w-5" />,
            title: "CRM intelligence base",
        },
        {
            icon: <LineChart className="h-5 w-5" />,
            title: "Clear run visibility",
        },
    ];

    return (
        <div className="border-y border-slate-200 bg-white py-8">
            <div className="container mx-auto px-4 md:px-6">
                <p className="text-center text-sm font-semibold text-slate-500 uppercase tracking-widest mb-6">
                    Enterprise operational features built-in
                </p>
                <div className="flex flex-wrap justify-center gap-6 md:gap-12 lg:gap-16">
                    {values.map((val, i) => (
                        <div key={i} className="flex items-center gap-2.5 text-slate-700">
                            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 text-slate-600">
                                {val.icon}
                            </div>
                            <span className="text-sm font-medium">{val.title}</span>
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
}
