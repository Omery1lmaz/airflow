import React, { useEffect, useState } from 'react';
import { Clock, History, RotateCcw, User, Layers, CheckCircle2, ChevronRight, Info } from 'lucide-react';
import {
    Sheet,
    SheetContent,
    SheetDescription,
    SheetHeader,
    SheetTitle,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { format } from 'date-fns';
import { Workflow, WorkflowVersion } from '../../hooks/useOrchestrator';

interface WorkflowPublishHistoryProps {
    isOpen: boolean;
    onClose: () => void;
    workflow: Workflow | null;
    fetchVersions: (id: string) => Promise<WorkflowVersion[]>;
    onRestore: (versionNumber: number) => void;
}

export function WorkflowPublishHistory({ 
    isOpen, 
    onClose, 
    workflow, 
    fetchVersions,
    onRestore
}: WorkflowPublishHistoryProps) {
    const [versions, setVersions] = useState<WorkflowVersion[]>([]);
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        if (isOpen && workflow) {
            setLoading(true);
            fetchVersions(workflow.id)
                .then(data => setVersions(data))
                .finally(() => setLoading(false));
        }
    }, [isOpen, workflow, fetchVersions]);

    if (!workflow) return null;

    return (
        <Sheet open={isOpen} onOpenChange={onClose}>
            <SheetContent className="sm:max-w-md w-full p-0 flex flex-col bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl border-l border-white/20 dark:border-slate-800/50 shadow-2xl">
                <div className="p-8 pb-4">
                    <SheetHeader>
                        <div className="flex items-center gap-3 text-slate-900 dark:text-slate-100 mb-6 group">
                            <div className="p-2.5 rounded-2xl bg-slate-100 dark:bg-slate-800 group-hover:bg-blue-50 dark:group-hover:bg-blue-900/30 transition-colors">
                                <RotateCcw size={22} className="text-slate-600 dark:text-slate-400 group-hover:text-blue-600 dark:group-hover:text-blue-400" />
                            </div>
                            <div>
                                <SheetTitle className="text-2xl font-bold tracking-tight">Workflow Version History</SheetTitle>
                                <p className="text-sm text-slate-500 font-medium">Current Version: v{workflow.latest_version_number || 1}</p>
                            </div>
                        </div>
                    </SheetHeader>
                </div>

                <ScrollArea className="flex-1 px-8 pb-8">
                    {loading ? (
                        <div className="space-y-4">
                            {[1, 2, 3].map(i => (
                                <div key={i} className="h-32 rounded-3xl bg-slate-100/50 dark:bg-slate-800/50 animate-pulse" />
                            ))}
                        </div>
                    ) : versions.length === 0 ? (
                        <div className="flex flex-col items-center justify-center py-20 text-center space-y-4">
                            <div className="p-4 rounded-full bg-slate-50 dark:bg-slate-800/50">
                                <History size={40} className="text-slate-300 dark:text-slate-700" />
                            </div>
                            <div className="space-y-1">
                                <p className="text-sm font-semibold text-slate-600 dark:text-slate-400">No publish history yet</p>
                                <p className="text-xs text-slate-400">Publish your first version to see it here.</p>
                            </div>
                        </div>
                    ) : (
                        <div className="space-y-5">
                            {versions.map((v) => {
                                const isLatest = v.version_number === workflow.latest_version_number;
                                return (
                                    <div 
                                        key={v.id}
                                        className={`relative overflow-hidden group rounded-[2rem] border transition-all duration-300 ${
                                            isLatest 
                                                ? 'bg-white dark:bg-slate-800 border-blue-200 dark:border-blue-900/50 shadow-blue-100/50 dark:shadow-blue-950/20 shadow-xl' 
                                                : 'bg-white/50 dark:bg-slate-800/30 border-slate-100 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-600 shadow-sm'
                                        }`}
                                    >
                                        <div className="p-6">
                                            <div className="flex items-start justify-between mb-4">
                                                <div className="space-y-1">
                                                    <div className="flex items-center gap-2">
                                                        <h4 className="text-lg font-bold text-slate-900 dark:text-slate-100">
                                                            v{v.version_number} (Published)
                                                        </h4>
                                                        <div className="w-2 h-2 rounded-full bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.5)]" />
                                                        {isLatest && (
                                                            <Badge variant="secondary" className="bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400 border-none px-2.5 py-0.5 rounded-full text-[10px] font-bold">
                                                                Current
                                                            </Badge>
                                                        )}
                                                    </div>
                                                    <p className="text-xs font-semibold text-slate-400 uppercase tracking-tight">
                                                        {format(new Date(v.published_at), 'MMM d, yyyy, HH:mm aa')}
                                                    </p>
                                                </div>
                                            </div>

                                            <div className="flex items-center justify-between">
                                                <div className="flex items-center gap-3">
                                                    <div className="h-10 w-10 rounded-2xl bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center border border-blue-200/50 dark:border-blue-800/30 overflow-hidden">
                                                        {v.published_by_name ? (
                                                            <div className="w-full h-full flex items-center justify-center bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300 text-xs font-bold uppercase transition-transform group-hover:scale-110">
                                                                {v.published_by_name.substring(0, 2)}
                                                            </div>
                                                        ) : (
                                                            <User size={18} className="text-blue-500" />
                                                        )}
                                                    </div>
                                                    <div className="space-y-0.5">
                                                        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest leading-none">Published by</p>
                                                        <p className="text-sm font-bold text-slate-700 dark:text-slate-200">
                                                            {v.published_by_name || 'System User'}
                                                        </p>
                                                    </div>
                                                </div>

                                                {!isLatest && (
                                                    <Button 
                                                        size="sm" 
                                                        variant="outline"
                                                        onClick={() => onRestore(v.version_number)}
                                                        className="h-9 px-5 rounded-2xl bg-blue-600 text-white border-none hover:bg-blue-700 shadow-lg shadow-blue-600/20 font-bold text-xs transition-all active:scale-95 translate-x-2 opacity-0 group-hover:opacity-100 group-hover:translate-x-0"
                                                    >
                                                        Restore
                                                    </Button>
                                                )}
                                            </div>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </ScrollArea>
            </SheetContent>
        </Sheet>
    );
}
