import { Shield, Lock, Users, Server } from "lucide-react";

export default function SecurityGovernance() {
    const features = [
        {
            title: "Role-Based Access Control",
            description: "Assign 'Viewer', 'Operator', or 'Admin' roles to team members. Restrict pipeline execution and configuration changes to authorized personnel only.",
            icon: <Users className="h-6 w-6 text-blue-600" />
        },
        {
            title: "Workspace Isolation",
            description: "Data and logic are strictly partitioned into tenant workspaces. Ensure different departments or clients never cross-pollinate sensitive CRM datasets.",
            icon: <Lock className="h-6 w-6 text-blue-600" />
        },
        {
            title: "Audit Logging",
            description: "Every manual workflow trigger, every user invitation, and every configuration update is tracked seamlessly guaranteeing operational compliance.",
            icon: <Shield className="h-6 w-6 text-blue-600" />
        },
        {
            title: "Infrastructure Security",
            description: "Robust Celery-backed worker queues abstract execution load safely away from API gateways. Data is handled defensively via parameterized ORM structures.",
            icon: <Server className="h-6 w-6 text-blue-600" />
        }
    ];

    return (
        <section id="security" className="py-12 bg-white">
            <div className="container mx-auto px-4 md:px-6">
                <div className="py-24 bg-slate-50 border border-slate-200 rounded-[2.5rem] px-8 md:px-12 lg:px-16 shadow-sm overflow-hidden relative">
                    {/* Perspective detail */}
                    <div className="absolute top-0 right-0 -translate-y-1/2 translate-x-1/2 h-64 w-64 rounded-full bg-blue-500/5 blur-[80px]"></div>

                    <div className="relative z-10 flex flex-col md:flex-row gap-12 lg:gap-24 items-center">
                        <div className="md:w-1/3 lg:w-1/4">
                            <h2 className="text-3xl font-bold tracking-tight text-slate-900 mb-4 text-center md:text-left">
                                Enterprise Governance
                            </h2>
                            <p className="text-lg text-slate-600 mb-8 text-center md:text-left leading-relaxed">
                                Control your data destiny. Powerful orchestration requires powerful boundaries.
                            </p>
                            <div className="hidden md:flex justify-center md:justify-start">
                                <div className="h-32 w-32 rounded-full border-8 border-blue-100 flex items-center justify-center bg-white shadow-sm relative">
                                    <Shield className="h-12 w-12 text-blue-600" />
                                    <div className="absolute top-0 right-0 h-4 w-4 bg-emerald-400 rounded-full border-2 border-white"></div>
                                </div>
                            </div>
                        </div>

                        <div className="md:w-2/3 lg:w-3/4">
                            <div className="grid sm:grid-cols-2 gap-8">
                                {features.map((feature, idx) => (
                                    <div key={idx} className="flex gap-4 p-4 rounded-2xl transition-colors hover:bg-white hover:shadow-sm">
                                        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-blue-50 border border-blue-100/50 shadow-inner">
                                            {feature.icon}
                                        </div>
                                        <div>
                                            <h3 className="text-lg font-bold text-slate-900 tracking-tight">{feature.title}</h3>
                                            <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                                                {feature.description}
                                            </p>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </section>
    );
}
