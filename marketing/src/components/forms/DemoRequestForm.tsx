"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Loader2, CheckCircle2, AlertCircle } from "lucide-react";

export default function DemoRequestForm() {
    const router = useRouter();
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [error, setError] = useState<string | null>(null);

    // Form state
    const [formData, setFormData] = useState({
        fullName: "",
        email: "",
        company: "",
        role: "",
        teamSize: "",
        useCase: "",
        message: "",
        website: "", // Honeypot field
    });

    const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
        const { name, value } = e.target;
        setFormData((prev) => ({ ...prev, [name]: value }));
        if (error) setError(null);
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        
        // Simple honeypot check
        if (formData.website) {
            console.warn("Honeypot triggered");
            router.push("/demo-request/success");
            return;
        }

        setIsSubmitting(true);
        setError(null);

        try {
            const response = await fetch("/api/demo-request", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(formData),
            });

            if (!response.ok) {
                const data = await response.json();
                throw new Error(data.message || "Something went wrong. Please try again.");
            }

            router.push("/demo-request/success");
        } catch (err: any) {
            setError(err.message || "Failed to submit request.");
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-xl overflow-hidden">
            <div className="p-8">
                <form onSubmit={handleSubmit} className="space-y-5">
                    {/* Honeypot - Hidden from humans */}
                    <div className="hidden">
                        <label htmlFor="website">Website</label>
                        <input
                            type="text"
                            id="website"
                            name="website"
                            value={formData.website}
                            onChange={handleChange}
                            tabIndex={-1}
                            autoComplete="off"
                        />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                        <div className="space-y-2">
                            <label htmlFor="fullName" className="text-sm font-semibold text-slate-700">
                                Full Name <span className="text-blue-600">*</span>
                            </label>
                            <input
                                type="text"
                                id="fullName"
                                name="fullName"
                                required
                                value={formData.fullName}
                                onChange={handleChange}
                                placeholder="Jane Doe"
                                className="w-full rounded-lg border border-slate-300 px-4 py-2.5 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 transition-all"
                            />
                        </div>
                        <div className="space-y-2">
                            <label htmlFor="email" className="text-sm font-semibold text-slate-700">
                                Work Email <span className="text-blue-600">*</span>
                            </label>
                            <input
                                type="email"
                                id="email"
                                name="email"
                                required
                                value={formData.email}
                                onChange={handleChange}
                                placeholder="jane@company.com"
                                className="w-full rounded-lg border border-slate-300 px-4 py-2.5 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 transition-all"
                            />
                        </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                        <div className="space-y-2">
                            <label htmlFor="company" className="text-sm font-semibold text-slate-700">
                                Company Name <span className="text-blue-600">*</span>
                            </label>
                            <input
                                type="text"
                                id="company"
                                name="company"
                                required
                                value={formData.company}
                                onChange={handleChange}
                                placeholder="Acme Corp"
                                className="w-full rounded-lg border border-slate-300 px-4 py-2.5 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 transition-all"
                            />
                        </div>
                        <div className="space-y-2">
                            <label htmlFor="role" className="text-sm font-semibold text-slate-700">
                                Job Title <span className="text-blue-600">*</span>
                            </label>
                            <input
                                type="text"
                                id="role"
                                name="role"
                                required
                                value={formData.role}
                                onChange={handleChange}
                                placeholder="RevOps Manager"
                                className="w-full rounded-lg border border-slate-300 px-4 py-2.5 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 transition-all"
                            />
                        </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                        <div className="space-y-2">
                            <label htmlFor="teamSize" className="text-sm font-semibold text-slate-700">
                                Team Size <span className="text-blue-600">*</span>
                            </label>
                            <select
                                id="teamSize"
                                name="teamSize"
                                required
                                value={formData.teamSize}
                                onChange={handleChange}
                                className="w-full rounded-lg border border-slate-300 px-4 py-2.5 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 transition-all bg-white"
                            >
                                <option value="" disabled>Select size...</option>
                                <option value="1-10">1-10 members</option>
                                <option value="11-50">11-50 members</option>
                                <option value="51-200">51-200 members</option>
                                <option value="200+">200+ members</option>
                            </select>
                        </div>
                        <div className="space-y-2">
                            <label htmlFor="useCase" className="text-sm font-semibold text-slate-700">
                                Primary Use Case <span className="text-blue-600">*</span>
                            </label>
                            <select
                                id="useCase"
                                name="useCase"
                                required
                                value={formData.useCase}
                                onChange={handleChange}
                                className="w-full rounded-lg border border-slate-300 px-4 py-2.5 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 transition-all bg-white"
                            >
                                <option value="" disabled>Select use case...</option>
                                <option value="CRM visibility">CRM Visibility</option>
                                <option value="Workflow orchestration">Workflow Orchestration</option>
                                <option value="Data operations">Data Operations / RevOps</option>
                                <option value="Internal platform">Internal Platform Tooling</option>
                                <option value="Other">Other</option>
                            </select>
                        </div>
                    </div>

                    <div className="space-y-2">
                        <label htmlFor="message" className="text-sm font-semibold text-slate-700">
                            Notes / Additional Context
                        </label>
                        <textarea
                            id="message"
                            name="message"
                            rows={3}
                            value={formData.message}
                            onChange={handleChange}
                            placeholder="Tell us about your current challenges..."
                            className="w-full rounded-lg border border-slate-300 px-4 py-2.5 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 transition-all resize-none"
                        ></textarea>
                    </div>

                    {error && (
                        <div className="flex items-center gap-2 p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-sm">
                            <AlertCircle className="h-4 w-4 shrink-0" />
                            <span>{error}</span>
                        </div>
                    )}

                    <button
                        type="submit"
                        disabled={isSubmitting}
                        className="w-full inline-flex items-center justify-center rounded-lg bg-blue-600 px-8 py-4 text-sm font-bold text-white shadow-lg transition-all hover:bg-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 active:scale-[0.98] disabled:opacity-50 disabled:pointer-events-none"
                    >
                        {isSubmitting ? (
                            <>
                                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                Processing Request...
                            </>
                        ) : (
                            <>
                                Request Personal Demo
                                <ArrowRight className="ml-2 h-4 w-4" />
                            </>
                        )}
                    </button>

                    <p className="text-[11px] text-center text-slate-400 mt-4 leading-relaxed">
                        By submitting, you agree to our Terms of Service and Privacy Policy. We respect your inbox and will only contact you regarding your demo request.
                    </p>
                </form>
            </div>
        </div>
    );
}
