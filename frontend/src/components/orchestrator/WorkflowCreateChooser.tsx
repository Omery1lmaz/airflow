import React, { useState } from 'react';
import { Card, CardHeader, CardContent, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Plus, Copy, FileText, ArrowRight, ArrowLeft } from 'lucide-react';
import { TEMPLATES } from './workflowTemplates';
import { Workflow } from '../../hooks/useOrchestrator';

interface WorkflowCreateChooserProps {
    onBack: () => void;
    onSelectBlank: () => void;
    onSelectTemplate: (template: Partial<Workflow>) => void;
    onSelectClone: (workflow: Workflow) => void;
    existingWorkflows: Workflow[];
}

export function WorkflowCreateChooser({ onBack, onSelectBlank, onSelectTemplate, onSelectClone, existingWorkflows }: WorkflowCreateChooserProps) {
    const [view, setView] = useState<'main' | 'templates' | 'clone'>('main');

    if (view === 'templates') {
        return (
            <div className="space-y-6 animate-in fade-in slide-in-from-right-4 duration-300">
                <div className="flex items-center gap-4">
                    <Button variant="ghost" size="icon" onClick={() => setView('main')} className="h-8 w-8 text-slate-500 hover:text-slate-900 dark:hover:text-white">
                        <ArrowLeft size={18} />
                    </Button>
                    <div>
                        <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">Choose a Template</h2>
                        <p className="text-sm text-slate-500">Pick a predefined pipeline to get started quickly.</p>
                    </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {TEMPLATES.map((tmpl, idx) => (
                        <Card
                            key={idx}
                            onClick={() => onSelectTemplate(tmpl)}
                            className="group cursor-pointer hover:border-blue-400/50 hover:shadow-md transition-all duration-200"
                        >
                            <CardHeader className="p-5 pb-4">
                                <div className="p-2.5 w-max rounded-lg bg-blue-50 text-blue-600 mb-3 group-hover:scale-110 group-hover:bg-blue-100 transition-all dark:bg-blue-950/50 dark:text-blue-400">
                                    <FileText size={20} />
                                </div>
                                <CardTitle className="text-base">{tmpl.title}</CardTitle>
                                <CardDescription className="text-xs line-clamp-2 mt-1">{tmpl.description}</CardDescription>
                            </CardHeader>
                            <CardContent className="p-5 pt-0">
                                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1 group-hover:text-blue-500 transition-colors">
                                    Use Template <ArrowRight size={12} />
                                </div>
                            </CardContent>
                        </Card>
                    ))}
                </div>
            </div>
        );
    }

    if (view === 'clone') {
        return (
            <div className="space-y-6 animate-in fade-in slide-in-from-right-4 duration-300">
                <div className="flex items-center gap-4">
                    <Button variant="ghost" size="icon" onClick={() => setView('main')} className="h-8 w-8 text-slate-500 hover:text-slate-900 dark:hover:text-white">
                        <ArrowLeft size={18} />
                    </Button>
                    <div>
                        <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">Clone Workflow</h2>
                        <p className="text-sm text-slate-500">Select an existing workflow to duplicate.</p>
                    </div>
                </div>

                {existingWorkflows.length === 0 ? (
                    <div className="py-12 bg-slate-50 rounded-xl border-2 border-dashed border-slate-200 text-center">
                        <p className="text-sm text-slate-500">No existing workflows to clone.</p>
                    </div>
                ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                        {existingWorkflows.map(w => (
                            <Card
                                key={w.id}
                                onClick={() => onSelectClone(w)}
                                className="group cursor-pointer hover:border-blue-400/50 hover:shadow-md transition-all duration-200"
                            >
                                <CardHeader className="p-5 pb-4">
                                    <div className="p-2.5 w-max rounded-lg bg-emerald-50 text-emerald-600 mb-3 group-hover:scale-110 group-hover:bg-emerald-100 transition-all dark:bg-emerald-950/50 dark:text-emerald-400">
                                        <Copy size={20} />
                                    </div>
                                    <CardTitle className="text-base">{w.title}</CardTitle>
                                    <CardDescription className="text-xs line-clamp-2 mt-1">{w.description || 'No description'}</CardDescription>
                                </CardHeader>
                                <CardContent className="p-5 pt-0">
                                    <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1 group-hover:text-blue-500 transition-colors">
                                        Clone Workflow <ArrowRight size={12} />
                                    </div>
                                </CardContent>
                            </Card>
                        ))}
                    </div>
                )}
            </div>
        );
    }

    return (
        <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-300 max-w-4xl mx-auto pt-8">
            <div className="text-center mb-10">
                <h2 className="text-3xl font-bold tracking-tight text-slate-900 dark:text-white mb-2">Create New Workflow</h2>
                <p className="text-slate-500">How would you like to start building?</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <Card
                    onClick={onSelectBlank}
                    className="group cursor-pointer border-2 hover:border-blue-500 hover:shadow-lg transition-all duration-300"
                >
                    <CardHeader className="text-center pb-4">
                        <div className="mx-auto p-4 w-max rounded-full bg-slate-50 text-slate-600 mb-4 group-hover:scale-110 group-hover:bg-blue-50 group-hover:text-blue-600 transition-all dark:bg-slate-900 dark:text-slate-300">
                            <Plus size={32} />
                        </div>
                        <CardTitle>Blank Workflow</CardTitle>
                        <CardDescription className="mt-2">Start from scratch. Manually connect definitions and tasks step-by-step.</CardDescription>
                    </CardHeader>
                </Card>

                <Card
                    onClick={() => setView('templates')}
                    className="group cursor-pointer border-2 hover:border-blue-500 hover:shadow-lg transition-all duration-300"
                >
                    <CardHeader className="text-center pb-4">
                        <div className="mx-auto p-4 w-max rounded-full bg-slate-50 text-slate-600 mb-4 group-hover:scale-110 group-hover:bg-blue-50 group-hover:text-blue-600 transition-all dark:bg-slate-900 dark:text-slate-300">
                            <FileText size={32} />
                        </div>
                        <CardTitle>Use Template</CardTitle>
                        <CardDescription className="mt-2">Pick from pre-configured best-practice pipelines that work out of the box.</CardDescription>
                    </CardHeader>
                </Card>

                <Card
                    onClick={() => setView('clone')}
                    className="group cursor-pointer border-2 hover:border-blue-500 hover:shadow-lg transition-all duration-300"
                >
                    <CardHeader className="text-center pb-4">
                        <div className="mx-auto p-4 w-max rounded-full bg-slate-50 text-slate-600 mb-4 group-hover:scale-110 group-hover:bg-blue-50 group-hover:text-blue-600 transition-all dark:bg-slate-900 dark:text-slate-300">
                            <Copy size={32} />
                        </div>
                        <CardTitle>Clone Existing</CardTitle>
                        <CardDescription className="mt-2">Duplicate a workflow from this workspace to use as a starting point.</CardDescription>
                    </CardHeader>
                </Card>
            </div>

            <div className="text-center mt-12">
                <Button variant="ghost" onClick={onBack} className="text-slate-500">Cancel</Button>
            </div>
        </div>
    );
}
