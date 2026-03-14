import { Filter, Search, Download, CheckSquare, MoreHorizontal, ArrowUpRight, ArrowDownRight, User } from "lucide-react";

export default function ProductPreview() {
    const dummyContacts = [
        { name: "Sarah Jenkins", email: "sarah@acmecorp.com", company: "Acme Corp", score: 92, status: "Active" },
        { name: "Michael Chen", email: "mchen@techflow.io", company: "TechFlow", score: 85, status: "Active" },
        { name: "Jessica Alba", email: "jessica@honest.co", company: "Honest Co", score: 45, status: "Churn Risk" },
        { name: "David Kim", email: "dkim@startup.inc", company: "Startup Inc", score: 78, status: "Active" },
        { name: "Elena Rodriguez", email: "elena@globalreach.net", company: "Global Reach", score: 12, status: "Inactive" },
    ];

    return (
        <section className="py-24 bg-slate-50 relative overflow-hidden">
            <div className="container mx-auto px-4 md:px-6">
                <div className="flex flex-col items-center justify-center space-y-4 text-center mb-12">
                    <h2 className="text-3xl font-bold tracking-tight sm:text-4xl text-slate-900">
                        A workspace that feels like home.
                    </h2>
                    <p className="max-w-[600px] text-lg text-slate-600">
                        Familiar CRM list views infused with intelligent scoring and direct hooks into orchestration workflows.
                    </p>
                </div>

                {/* Dashboard Mockup */}
                <div className="mx-auto w-full max-w-5xl rounded-xl border border-slate-200/60 bg-white shadow-xl shadow-slate-200/50 overflow-hidden">
                    {/* Top App Bar */}
                    <div className="flex items-center justify-between border-b border-slate-200 bg-white px-4 py-3">
                        <div className="flex items-center gap-4">
                            <div className="flex h-8 w-8 items-center justify-center rounded-md bg-blue-600 text-white font-bold text-sm shadow-sm">
                                O
                            </div>
                            <div className="h-4 w-32 rounded bg-slate-100 hidden sm:block"></div>
                        </div>
                        <div className="flex items-center gap-3">
                            <div className="h-8 w-8 rounded-full bg-slate-100 flex items-center justify-center border border-slate-200">
                                <User className="h-4 w-4 text-slate-500" />
                            </div>
                        </div>
                    </div>

                    <div className="flex flex-col md:flex-row h-[500px]">
                        {/* Sidebar */}
                        <div className="hidden md:flex flex-col w-56 border-r border-slate-200 bg-slate-50/50 p-4">
                            <div className="space-y-1">
                                <div className="text-xs font-semibold text-slate-400 uppercase tracking-widest px-2 py-1 mb-2">CRM</div>
                                <div className="flex items-center gap-2 rounded-md bg-blue-50 px-2 py-1.5 text-sm font-medium text-blue-700">Contacts</div>
                                <div className="flex items-center gap-2 rounded-md px-2 py-1.5 text-sm text-slate-600 hover:bg-slate-100">Companies</div>
                                <div className="flex items-center gap-2 rounded-md px-2 py-1.5 text-sm text-slate-600 hover:bg-slate-100">Opportunities</div>

                                <div className="text-xs font-semibold text-slate-400 uppercase tracking-widest px-2 py-1 mb-2 mt-6">Logic</div>
                                <div className="flex items-center gap-2 rounded-md px-2 py-1.5 text-sm text-slate-600 hover:bg-slate-100">Workflows</div>
                                <div className="flex items-center gap-2 rounded-md px-2 py-1.5 text-sm text-slate-600 hover:bg-slate-100">Runs</div>
                            </div>
                        </div>

                        {/* Main Content */}
                        <div className="flex-1 bg-white p-6 overflow-hidden flex flex-col">
                            <div className="flex justify-between items-center mb-6">
                                <h1 className="text-xl font-bold text-slate-800">Contacts</h1>
                                <div className="flex gap-2">
                                    <button className="h-8 px-3 rounded text-sm border border-slate-200 text-slate-600 flex items-center gap-2 bg-white shadow-sm hover:bg-slate-50 hidden sm:flex">
                                        <Download className="h-4 w-4" /> Export
                                    </button>
                                    <button className="h-8 px-3 mx-1 rounded text-sm bg-blue-600 text-white flex items-center shadow-sm hover:bg-blue-700">
                                        Import CSV
                                    </button>
                                </div>
                            </div>

                            {/* Table Toolbar */}
                            <div className="flex gap-2 mb-4">
                                <div className="relative flex-1 max-w-sm hidden sm:block">
                                    <Search className="absolute left-2.5 top-2 h-4 w-4 text-slate-400" />
                                    <input
                                        type="text"
                                        placeholder="Search contacts..."
                                        className="h-8 w-full rounded border border-slate-200 bg-white pl-9 pr-3 text-sm focus:outline-none focus:ring-1 focus:ring-blue-500"
                                        disabled
                                    />
                                </div>
                                <button className="h-8 px-2.5 rounded border border-slate-200 text-slate-600 flex items-center gap-2 bg-white shadow-sm">
                                    <Filter className="h-4 w-4" /> <span className="hidden sm:inline text-sm">Filter</span>
                                </button>
                            </div>

                            {/* Table */}
                            <div className="rounded border border-slate-200 overflow-hidden flex-1">
                                <table className="w-full text-sm text-left">
                                    <thead className="bg-slate-50 text-slate-500 font-medium border-b border-slate-200">
                                        <tr>
                                            <th className="px-4 py-3 w-10"><CheckSquare className="h-4 w-4 text-slate-300" /></th>
                                            <th className="px-4 py-3">Contact</th>
                                            <th className="px-4 py-3 hidden sm:table-cell">Company</th>
                                            <th className="px-4 py-3">Score <ArrowDownRight className="inline h-3 w-3" /></th>
                                            <th className="px-4 py-3 hidden md:table-cell">Status</th>
                                            <th className="px-4 py-3 w-10"></th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                        {dummyContacts.map((contact, i) => (
                                            <tr key={i} className="hover:bg-slate-50/50">
                                                <td className="px-4 py-3"><CheckSquare className="h-4 w-4 text-slate-200" /></td>
                                                <td className="px-4 py-3">
                                                    <div className="font-medium text-slate-900">{contact.name}</div>
                                                    <div className="text-xs text-slate-500">{contact.email}</div>
                                                </td>
                                                <td className="px-4 py-3 text-slate-600 hidden sm:table-cell">{contact.company}</td>
                                                <td className="px-4 py-3">
                                                    <div className="flex items-center gap-1.5">
                                                        <span className={`font-semibold ${contact.score > 80 ? 'text-emerald-600' :
                                                                contact.score > 40 ? 'text-amber-600' : 'text-red-600'
                                                            }`}>{contact.score}</span>
                                                        {contact.score > 80 && <ArrowUpRight className="h-3 w-3 text-emerald-500" />}
                                                    </div>
                                                </td>
                                                <td className="px-4 py-3 hidden md:table-cell">
                                                    <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${contact.status === 'Active' ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' :
                                                            contact.status === 'Churn Risk' ? 'bg-amber-50 text-amber-700 border border-amber-200' :
                                                                'bg-slate-100 text-slate-700 border border-slate-200'
                                                        }`}>
                                                        {contact.status}
                                                    </span>
                                                </td>
                                                <td className="px-4 py-3"><MoreHorizontal className="h-4 w-4 text-slate-400" /></td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>

                        </div>
                    </div>
                </div>

            </div>
        </section>
    );
}
