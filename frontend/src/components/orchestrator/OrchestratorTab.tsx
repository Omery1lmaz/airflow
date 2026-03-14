import React, { useState, useMemo } from 'react';
import axios from 'axios';
import { Activity, Play, CheckCircle2, XCircle, Clock, RotateCcw, Layers, Copy, Trash2, FolderArchive, Filter } from 'lucide-react';
import { useOrchestrator, Workflow, WorkflowRun, TaskRun, RunEvent } from '../../hooks/useOrchestrator';
import { DagViewer } from './DagViewer';
import { RestartConfirmDialog } from './RestartConfirmDialog';
import { WorkflowBuilder } from './WorkflowBuilder';
import { WorkflowCreateChooser } from './WorkflowCreateChooser';

import { Card, CardHeader, CardContent, CardTitle, CardDescription, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";

interface OrchestratorTabProps {
    token: string | null;
    selectedWorkspace: string | null;
    activeRole: string | null;
    subView: 'workflows' | 'runs';
}

const getStatusIcon = (status: string) => {
    switch (status) {
        case 'success': return (
            <div className="p-1.5 bg-emerald-50 rounded-lg text-emerald-500 shadow-inner border border-emerald-100 dark:bg-emerald-950/20 dark:border-emerald-800">
                <CheckCircle2 size={16} />
            </div>
        );
        case 'failed': return (
            <div className="p-1.5 bg-rose-50 rounded-lg text-rose-500 shadow-inner border border-rose-100 dark:bg-rose-950/20 dark:border-rose-800">
                <XCircle size={16} />
            </div>
        );
        case 'running': return (
            <div className="p-1.5 bg-blue-50 rounded-lg text-blue-500 shadow-inner border border-blue-100 dark:bg-blue-950/30 dark:border-blue-800">
                <Activity size={16} className="animate-pulse" />
            </div>
        );
        case 'queued':
        case 'pending': return (
            <div className="p-1.5 bg-slate-50 rounded-lg text-slate-400 shadow-inner border border-slate-100 dark:bg-slate-900/50 dark:border-slate-800">
                <Clock size={16} />
            </div>
        );
        default: return (
            <div className="p-1.5 bg-slate-50 rounded-lg text-slate-400 shadow-inner border border-slate-100 dark:bg-slate-900/50 dark:border-slate-800">
                <Clock size={16} />
            </div>
        );
    }
};

const formatSourceLabel = (sourceType: string | null | undefined): string => {
    if (!sourceType || sourceType === 'none') return 'System Core';
    return sourceType.split('_').map((word: string) => word.charAt(0).toUpperCase() + word.slice(1)).join(' ');
};

const formatScheduleLabel = (type: string | undefined, cron: string | null | undefined): string => {
    if (type === 'cron') return `Scheduled (${cron || '* * * * *'})`;
    return 'Manual Trigger';
};

export function OrchestratorTab({ token, selectedWorkspace, activeRole, subView }: OrchestratorTabProps) {
    const {
        workflows,
        runs,
        expandedRunId,
        runEvents,
        triggerRun,
        toggleEvents,
        restartTask,
        restartAllFailed,
        fetchState,
        updateWorkflowSchedule,
        createWorkflow,
        updateWorkflow,
        archiveWorkflow,
        unarchiveWorkflow,
        deleteWorkflow,
        duplicateWorkflow,
        fetchVersions,
        restoreVersion
    } = useOrchestrator(token, selectedWorkspace);

    const [showArchived, setShowArchived] = useState(false);

    const [workflowDraft, setWorkflowDraft] = useState<Workflow | Partial<Workflow> | null | 'new' | 'chooser'>(null);
    const [draftMode, setDraftMode] = useState<'create' | 'edit' | 'clone' | 'template'>('create');

    const [editingScheduleId, setEditingScheduleId] = useState<string | null>(null);
    const [scheduleEditForm, setScheduleEditForm] = useState({ schedule_type: 'manual', cron_expression: '', is_paused: false });

    const [selectedWorkflowId, setSelectedWorkflowId] = useState<string | null>(null);
    const [loadingStarter, setLoadingStarter] = useState(false);
    const [runSearch, setRunSearch] = useState('');

    // Restart dialog state
    const [restartDialog, setRestartDialog] = useState<{
        taskRunId: string;
        taskKey: string;
        taskName: string;
        runId: string;
    } | null>(null);
    const [dialogCascade, setDialogCascade] = useState(true);

    // Compute downstream skipped count for the dialog
    const downstreamSkippedCount = useMemo(() => {
        if (!restartDialog) return 0;
        const run = runs.find((r: WorkflowRun) => r.id === restartDialog.runId);
        if (!run?.task_runs) return 0;
        return run.task_runs.filter((tr: TaskRun) => tr.status === 'skipped').length;
    }, [restartDialog, runs]);

    const openRestartDialog = (taskRunId: string, taskKey: string, taskName: string, runId: string) => {
        setRestartDialog({ taskRunId, taskKey, taskName, runId });
        setDialogCascade(true);
    };

    const handleRestartConfirm = () => {
        if (restartDialog) {
            restartTask(restartDialog.taskRunId, dialogCascade);
            setRestartDialog(null);
        }
    };

    // Restart All Failed dialog state
    const [restartAllDialog, setRestartAllDialog] = useState<{ runId: string } | null>(null);
    const [restartAllCascade, setRestartAllCascade] = useState(true);

    const restartAllFailedCount = useMemo(() => {
        if (!restartAllDialog) return 0;
        const run = runs.find((r: WorkflowRun) => r.id === restartAllDialog.runId);
        if (!run?.task_runs) return 0;
        return run.task_runs.filter((tr: TaskRun) => tr.status === 'failed').length;
    }, [restartAllDialog, runs]);

    const restartAllSkippedCount = useMemo(() => {
        if (!restartAllDialog) return 0;
        const run = runs.find((r: WorkflowRun) => r.id === restartAllDialog.runId);
        if (!run?.task_runs) return 0;
        return run.task_runs.filter((tr: TaskRun) => tr.status === 'skipped').length;
    }, [restartAllDialog, runs]);

    const handleRestartAllConfirm = () => {
        if (restartAllDialog) {
            restartAllFailed(restartAllDialog.runId, restartAllCascade);
            setRestartAllDialog(null);
        }
    };

    return (
        <div className="max-w-[1280px] w-full mx-auto animate-in fade-in duration-500">
            {subView === 'workflows' && workflowDraft === 'chooser' && (
                <WorkflowCreateChooser
                    existingWorkflows={workflows}
                    onBack={() => setWorkflowDraft(null)}
                    onSelectBlank={() => {
                        setDraftMode('create');
                        setWorkflowDraft('new');
                    }}
                    onSelectTemplate={(template) => {
                        setDraftMode('template');
                        setWorkflowDraft(template);
                    }}
                    onSelectClone={(workflow) => {
                        setDraftMode('clone');
                        // Strip ID and update title
                        const clone: Partial<Workflow> = {
                            ...workflow,
                            id: undefined,
                            title: `Copy of ${workflow.title}`
                        };
                        // We also need to strip task IDs if they exist
                        if (clone.task_definitions) {
                            clone.task_definitions = clone.task_definitions.map(t => ({ ...t, id: undefined })) as any;
                        }
                        setWorkflowDraft(clone);
                    }}
                />
            )}

            {subView === 'workflows' && workflowDraft && workflowDraft !== 'chooser' && (
                <WorkflowBuilder
                    mode={draftMode}
                    initialWorkflow={workflowDraft !== 'new' ? workflowDraft as Workflow : undefined}
                    onBack={() => setWorkflowDraft(null)}
                    onSave={async (payload, isEdit, action) => {
                        if (isEdit && typeof workflowDraft !== 'string' && workflowDraft.id) {
                            return updateWorkflow(workflowDraft.id, payload, action);
                        }
                        return createWorkflow(payload);
                    }}
                    fetchVersions={fetchVersions}
                    restoreVersion={restoreVersion}
                />
            )}

            {subView === 'workflows' && !workflowDraft && (
                <div className="space-y-4">
                    <div className="flex items-center justify-between mb-6">
                        <div className="flex items-center gap-4">
                            <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">Workflows</h2>
                            <Button 
                                variant={showArchived ? 'secondary' : 'outline'} 
                                size="sm" 
                                onClick={() => setShowArchived(!showArchived)}
                                className="h-8 text-xs font-semibold"
                            >
                                <Filter size={14} className="mr-2" />
                                {showArchived ? 'Hide Archived' : 'Show Archived'}
                            </Button>
                        </div>
                        <Button onClick={() => setWorkflowDraft('chooser')} className="bg-blue-600 hover:bg-blue-700 text-white shadow-sm shadow-blue-500/20">
                            Create Workflow
                        </Button>
                    </div>

                    <div className="flex flex-col lg:flex-row gap-6 items-start">
                        {/* Left Panel: Workflow List */}
                        <div className="w-full lg:w-1/3 flex flex-col gap-4">
                            {workflows.filter((w: Workflow) => showArchived || w.status !== 'archived').map((w: Workflow) => {
                                const isSelected = selectedWorkflowId === w.id;
                                const lastRun = runs.find((r: WorkflowRun) => r.workflow === w.id);
                                return (
                                    <Card
                                        key={w.id}
                                        className={`group overflow-hidden shadow-sm transition-all duration-200 cursor-pointer border-slate-200 hover:border-blue-400/50 hover:shadow-md dark:hover:border-blue-800 rounded-xl ${isSelected ? 'ring-2 ring-blue-500 border-blue-500 bg-blue-50/10 dark:bg-blue-950/20' : 'bg-white dark:bg-slate-950'}`}
                                        onClick={() => setSelectedWorkflowId(w.id === selectedWorkflowId ? null : w.id)}
                                    >
                                        <CardHeader className="p-4">
                                            <div className="flex justify-between items-start gap-4">
                                                <div className="min-w-0 flex-1">
                                                    <div className="flex items-center gap-2 mb-1 flex-wrap">
                                                        <Badge variant="outline" className={`text-[8px] font-bold uppercase tracking-wider h-4 bg-slate-50 border-slate-200 ${w.status === 'published' ? 'text-emerald-600 bg-emerald-50 border-emerald-100' : w.status === 'draft' ? 'text-amber-600 bg-amber-50 border-amber-100' : 'text-slate-400'}`}>
                                                            {w.status}
                                                        </Badge>
                                                        <span className="text-[10px] text-slate-400 font-bold uppercase tracking-tighter">{formatSourceLabel(w.source_type)}</span>
                                                    </div>
                                                    <CardTitle className={`text-sm font-bold truncate tracking-tight transition-colors ${isSelected ? 'text-blue-700 dark:text-blue-300' : 'text-slate-900 dark:text-white'}`}>{w.title}</CardTitle>
                                                    <CardDescription className="text-xs line-clamp-1 mt-1 font-medium text-slate-500">{w.description || 'No description'}</CardDescription>
                                                </div>
                                                {lastRun && (
                                                    <div className="shrink-0 scale-75 origin-top-right">
                                                        {getStatusIcon(lastRun.status)}
                                                    </div>
                                                )}
                                            </div>
                                            <div className="flex items-center justify-between mt-3 pt-3 border-t border-slate-100 dark:border-slate-900">
                                                <div className="flex items-center gap-2 text-[10px] text-slate-400 font-semibold">
                                                    <Clock size={12} className="shrink-0" />
                                                    <span className="truncate max-w-[100px]">{w.schedule_type === 'cron' ? w.cron_expression : 'Manual'}</span>
                                                </div>
                                                <span className="text-[10px] text-slate-400 font-semibold shrink-0">{w.task_definitions?.length || 0} Tasks</span>
                                            </div>
                                        </CardHeader>
                                    </Card>
                                );
                            })}
                            {workflows.length === 0 && (
                                <div className="py-12 bg-slate-50 rounded-xl border-2 border-dashed border-slate-200 flex flex-col items-center justify-center text-center px-4">
                                    <Layers size={32} className="text-slate-300 mb-3" />
                                    <h3 className="text-sm font-bold text-slate-800">No workflows yet</h3>
                                    <p className="text-xs text-slate-500 mb-4 mt-1">Initialize your templates.</p>
                                    <Button size="sm" onClick={async () => {
                                        setLoadingStarter(true);
                                        try {
                                            await axios.post('http://localhost:8000/api/workflows/load_starter/');
                                            fetchState();
                                        } catch (err) { console.error(err); }
                                        finally { setLoadingStarter(false); }
                                    }} disabled={loadingStarter}>
                                        {loadingStarter ? 'Loading...' : 'Load Starter'}
                                    </Button>
                                </div>
                            )}
                        </div>

                        {/* Right Panel: Detail View */}
                        <div className="w-full lg:w-2/3 max-w-full">
                            {selectedWorkflowId ? (() => {
                                const w = workflows.find((wf: Workflow) => wf.id === selectedWorkflowId);
                                if (!w) return null;
                                return (
                                    <Card className="shadow-sm border-slate-200 dark:border-slate-800 rounded-xl bg-white dark:bg-slate-950 overflow-hidden lg:sticky lg:top-6">
                                        <CardHeader className="bg-slate-50/50 dark:bg-slate-900/50 border-b border-slate-100 dark:border-slate-800 p-6 pb-0">
                                            <div className="flex justify-between items-start gap-6 mb-4">
                                                <div>
                                                    <h3 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">{w.title}</h3>
                                                    <p className="text-sm text-slate-500 mt-1 max-w-2xl">{w.description || 'No description provided'}</p>
                                                </div>
                                                {['operator', 'admin'].includes(activeRole || '') && (
                                                    <div className="flex items-center gap-2 flex-wrap justify-end">
                                                        <Button
                                                            variant="outline"
                                                            onClick={(e: React.MouseEvent) => {
                                                                e.stopPropagation();
                                                                setDraftMode('edit');
                                                                setWorkflowDraft(w);
                                                            }}
                                                            className="text-[11px] font-bold uppercase tracking-widest h-9 px-4 rounded-lg shrink-0 border-slate-200 bg-white dark:bg-slate-950"
                                                        >
                                                            Edit
                                                        </Button>
                                                        {(w.status === 'published' || w.status === 'draft') && (
                                                            <Button
                                                                onClick={(e: React.MouseEvent) => {
                                                                    e.stopPropagation();
                                                                    triggerRun(w.id);
                                                                }}
                                                                className="bg-blue-600 hover:bg-blue-700 text-[11px] font-bold uppercase tracking-widest h-9 px-4 rounded-lg shadow-sm shrink-0"
                                                            >
                                                                <Play size={14} className="mr-2 fill-current" /> Run Pipeline
                                                            </Button>
                                                        )}
                                                        <div className="h-9 w-[1px] bg-slate-200 dark:bg-slate-800 mx-1" />
                                                        <Button
                                                            variant="outline"
                                                            onClick={async (e: React.MouseEvent) => {
                                                                e.stopPropagation();
                                                                const newWf = await duplicateWorkflow(w.id);
                                                                if (newWf) setSelectedWorkflowId(newWf.id);
                                                            }}
                                                            title="Duplicate"
                                                            className="text-[11px] h-9 px-3 shrink-0"
                                                        >
                                                            <Copy size={16} />
                                                        </Button>
                                                        {w.status === 'archived' ? (
                                                            <Button
                                                                variant="outline"
                                                                onClick={(e: React.MouseEvent) => {
                                                                    e.stopPropagation();
                                                                    unarchiveWorkflow(w.id);
                                                                }}
                                                                title="Restore to Draft"
                                                                className="text-[11px] h-9 px-3 shrink-0"
                                                            >
                                                                <RotateCcw size={16} />
                                                            </Button>
                                                        ) : (
                                                            <Button
                                                                variant="outline"
                                                                onClick={(e: React.MouseEvent) => {
                                                                    e.stopPropagation();
                                                                    archiveWorkflow(w.id);
                                                                }}
                                                                title="Archive"
                                                                className="text-[11px] h-9 px-3 shrink-0 text-amber-600 hover:bg-amber-50 hover:text-amber-700"
                                                            >
                                                                <FolderArchive size={16} />
                                                            </Button>
                                                        )}
                                                        <Button
                                                            variant="outline"
                                                            onClick={async (e: React.MouseEvent) => {
                                                                e.stopPropagation();
                                                                if (window.confirm("Delete this workflow permanently?")) {
                                                                    const ok = await deleteWorkflow(w.id);
                                                                    if (ok) setSelectedWorkflowId(null);
                                                                }
                                                            }}
                                                            title="Delete permanently"
                                                            className="text-[11px] h-9 px-3 shrink-0 text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                                                        >
                                                            <Trash2 size={16} />
                                                        </Button>
                                                    </div>
                                                )}
                                            </div>

                                            {/* Powerful Summary Row */}
                                            <div className="flex flex-wrap items-center gap-x-8 gap-y-3 py-4 border-t border-slate-100 dark:border-slate-800">
                                                <div className="flex flex-col gap-1">
                                                    <span className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">Status</span>
                                                    <div className="flex items-center gap-2">
                                                        <Badge variant="outline" className={`text-[10px] font-bold uppercase h-5 ${w.status === 'published' ? 'text-emerald-600 bg-emerald-50 border-emerald-100' : w.status === 'draft' ? 'text-amber-600 bg-amber-50 border-amber-100' : 'text-slate-500'}`}>
                                                            {w.status}
                                                        </Badge>
                                                        {w.status === 'published' && (
                                                            <span className={`text-[10px] font-bold uppercase ${w.is_paused ? 'text-slate-400' : 'text-blue-600'}`}>
                                                                {w.is_paused ? 'Paused' : 'Active'}
                                                            </span>
                                                        )}
                                                    </div>
                                                </div>
                                                <div className="flex flex-col gap-1">
                                                    <span className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">Source</span>
                                                    <span className="text-xs font-bold text-slate-700 dark:text-slate-300">{formatSourceLabel(w.source_type)}</span>
                                                </div>
                                                <div className="flex flex-col gap-1">
                                                    <span className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">Schedule</span>
                                                    <span className="text-xs font-bold text-slate-700 dark:text-slate-300">{formatScheduleLabel(w.schedule_type, w.cron_expression)}</span>
                                                </div>
                                                <div className="flex flex-col gap-1">
                                                    <span className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">Topology</span>
                                                    <span className="text-xs font-bold text-slate-700 dark:text-slate-300">{w.task_definitions?.length || 0} Tasks</span>
                                                </div>
                                                {w.last_published_at && (
                                                    <div className="flex flex-col gap-1">
                                                        <span className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">Last Published</span>
                                                        <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
                                                            v{w.latest_version_number} · {new Date(w.last_published_at).toLocaleDateString()}
                                                        </span>
                                                    </div>
                                                )}
                                                {runs.find((r: WorkflowRun) => r.workflow === w.id) && (
                                                    <div className="flex flex-col gap-1">
                                                        <span className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">Last Run</span>
                                                        <div className="flex items-center gap-1.5">
                                                            <div className="scale-50 origin-left">
                                                                {getStatusIcon(runs.find((r: WorkflowRun) => r.workflow === w.id)!.status)}
                                                            </div>
                                                            <span className="text-xs font-bold text-slate-700 dark:text-slate-300 capitalize">
                                                                {runs.find((r: WorkflowRun) => r.workflow === w.id)!.status}
                                                            </span>
                                                        </div>
                                                    </div>
                                                )}
                                            </div>
                                        </CardHeader>
                                        <CardContent className="p-6 space-y-6">
                                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                                <div className="bg-slate-50 dark:bg-slate-900 p-4 rounded-xl border border-slate-100 dark:border-slate-800">
                                                    <div className="text-[10px] text-slate-400 font-bold uppercase tracking-widest mb-1">Source logic</div>
                                                    <div className="text-sm font-semibold text-slate-700 dark:text-slate-300">
                                                        {formatSourceLabel(w.source_type)}
                                                    </div>
                                                </div>
                                                <div className="bg-slate-50 dark:bg-slate-900 p-4 rounded-xl border border-slate-100 dark:border-slate-800 relative group">
                                                    <div className="text-[10px] text-slate-400 font-bold uppercase tracking-widest mb-1">Schedule</div>
                                                    <div className="text-sm font-semibold text-slate-700 dark:text-slate-300 capitalize">
                                                        {w.schedule_type === 'cron' ? `Cron (${w.cron_expression})` : 'Manual Trigger'}
                                                    </div>
                                                    {['operator', 'admin'].includes(activeRole || '') && !editingScheduleId && (
                                                        <Button variant="ghost" size="sm" className="absolute top-2 right-2 h-6 px-2 text-[10px] opacity-0 group-hover:opacity-100 transition-opacity" onClick={() => {
                                                            setScheduleEditForm({ schedule_type: w.schedule_type || 'manual', cron_expression: w.cron_expression || '', is_paused: !!w.is_paused });
                                                            setEditingScheduleId(w.id);
                                                        }}>Edit</Button>
                                                    )}
                                                </div>
                                            </div>

                                            {editingScheduleId === w.id && (
                                                <div className="bg-blue-50/50 dark:bg-blue-950/20 border border-blue-100 dark:border-blue-900/50 p-4 rounded-xl text-sm flex flex-col gap-3 animate-in fade-in zoom-in-95">
                                                    <div className="font-semibold text-blue-900 dark:text-blue-300">Update Schedule</div>
                                                    <div className="flex flex-wrap gap-3 items-center">
                                                        <select
                                                            className="border border-blue-200 dark:border-blue-800/50 dark:bg-slate-900 dark:text-slate-200 rounded-md px-3 py-1.5 bg-white text-sm"
                                                            value={scheduleEditForm.schedule_type}
                                                            onChange={(e: React.ChangeEvent<HTMLSelectElement>) => setScheduleEditForm({ ...scheduleEditForm, schedule_type: e.target.value })}
                                                        >
                                                            <option value="manual">Manual</option>
                                                            <option value="cron">Cron</option>
                                                        </select>
                                                        {scheduleEditForm.schedule_type === 'cron' && (
                                                            <input
                                                                className="border border-blue-200 dark:border-blue-800/50 dark:bg-slate-900 dark:text-slate-200 rounded-md px-3 py-1.5 w-40 bg-white text-sm font-mono"
                                                                placeholder="* * * * *"
                                                                value={scheduleEditForm.cron_expression || ''}
                                                                onChange={(e: React.ChangeEvent<HTMLInputElement>) => setScheduleEditForm({ ...scheduleEditForm, cron_expression: e.target.value })}
                                                            />
                                                        )}
                                                    </div>
                                                    <div className="flex justify-end gap-2 mt-2">
                                                        <Button variant="ghost" size="sm" onClick={() => setEditingScheduleId(null)}>Cancel</Button>
                                                        <Button size="sm" className="bg-blue-600 hover:bg-blue-700 text-white" onClick={() => {
                                                            updateWorkflowSchedule(w.id, scheduleEditForm);
                                                            setEditingScheduleId(null);
                                                        }}>Save Schedule</Button>
                                                    </div>
                                                </div>
                                            )}

                                            <div>
                                                <div className="flex justify-between items-center text-[10px] text-slate-500 font-bold uppercase tracking-widest mb-3 px-1">
                                                    <span>DAG Preview ({w.task_definitions?.length || 0} tasks)</span>
                                                </div>
                                                {w.task_definitions && (
                                                    <div className="rounded-xl overflow-hidden shadow-sm ring-1 ring-slate-200 dark:ring-slate-800 bg-slate-50/50 dark:bg-slate-900/20">
                                                        <DagViewer tasks={w.task_definitions} />
                                                    </div>
                                                )}
                                            </div>
                                        </CardContent>
                                    </Card>
                                );
                            })() : (
                                <Card className="shadow-none border-dashed border-2 border-slate-200 dark:border-slate-800 bg-slate-50/40 dark:bg-slate-900/40 h-[400px] flex items-center justify-center text-center lg:sticky lg:top-6">
                                    <div className="max-w-xs">
                                        <Layers size={48} className="mx-auto text-slate-300 mb-4" />
                                        <h3 className="text-lg font-bold text-slate-700 dark:text-slate-300">Select a Workflow</h3>
                                        <p className="text-sm text-slate-500 mt-2">Click on a workflow from the list to inspect its DAG, source metadata, and execution schedule.</p>
                                    </div>
                                </Card>
                            )}
                        </div>
                    </div>
                </div>
            )}

            {subView === 'runs' && (
                <div className="space-y-4">
                    <div className="flex flex-col md:flex-row md:items-center justify-between mb-6 gap-4">
                        <div>
                            <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">Execution Runs</h2>
                            <p className="text-sm text-slate-500">History of all workflow executions across the workspace.</p>
                        </div>
                        <div className="flex items-center gap-2">
                            <div className="relative group">
                                <Filter size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                                <input
                                    type="text"
                                    placeholder="Filter by workflow name..."
                                    value={runSearch}
                                    onChange={(e: React.ChangeEvent<HTMLInputElement>) => setRunSearch(e.target.value)}
                                    className="pl-9 pr-4 py-2 text-sm border border-slate-200 dark:border-slate-800 rounded-lg bg-white dark:bg-slate-900 w-64 focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition-all"
                                />
                            </div>
                            <Button variant="outline" size="sm" onClick={() => fetchState()} className="h-10">
                                <RotateCcw size={14} className="mr-2" /> Refresh
                            </Button>
                        </div>
                    </div>
                    <div className="flex flex-col gap-6">
                        {runs
                            .filter((run: WorkflowRun) => {
                                if (!runSearch) return true;
                                const workflow = workflows.find((w: Workflow) => w.id === run.workflow);
                                return workflow?.title.toLowerCase().includes(runSearch.toLowerCase());
                            })
                            .map((run: WorkflowRun) => {
                            const workflow = workflows.find((w: Workflow) => w.id === run.workflow);
                            return (
                                <Card key={run.id} className="shadow-sm overflow-hidden border border-slate-200 rounded-xl">
                                    <CardHeader className="bg-slate-50/50 dark:bg-slate-900/50 p-5 border-b border-slate-100 dark:border-slate-800">
                                        <div className="flex items-center justify-between gap-4">
                                            <div className="flex items-center gap-5 min-w-0">
                                                <div className="shrink-0">
                                                    {getStatusIcon(run.status)}
                                                </div>
                                                <div className="min-w-0">
                                                    <div className="flex items-center gap-2 mb-1">
                                                        <span className="text-[10px] uppercase font-black tracking-widest text-slate-400">Workflow</span>
                                                        <Badge variant="outline" className={`text-[9px] font-black uppercase h-4 px-1.5 ${workflow?.status === 'published' ? 'text-emerald-600 bg-emerald-50/50 border-emerald-100' : 'text-slate-400'}`}>
                                                            {workflow?.status || 'unknown'}
                                                        </Badge>
                                                    </div>
                                                    <div className="flex items-center gap-3">
                                                        <h3 className="font-extrabold text-xl text-slate-900 dark:text-white tracking-tight truncate">
                                                            {workflow?.title || 'Unknown Workflow'}
                                                        </h3>
                                                        <Button 
                                                            variant="link" 
                                                            className="p-0 h-auto text-[10px] font-bold text-blue-600 uppercase tracking-tighter hover:text-blue-700"
                                                            onClick={() => {
                                                                // Navigate to this workflow
                                                                // Since this component handles subViews, we'd need to change subView and selectedWorkflowId
                                                                // However, subView is passed as a prop from parent component normally in this architecture
                                                                // For now, let's just make the ID prominent and identity clear.
                                                                setSelectedWorkflowId(run.workflow);
                                                            }}
                                                        >
                                                            Inspect Details →
                                                        </Button>
                                                    </div>
                                                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-1 text-[11px] text-slate-500 font-medium">
                                                        <Badge variant="secondary" className="text-[9px] h-4 font-mono font-bold bg-slate-200/50 text-slate-600">RUN #{String(run.id).slice(0, 8)}</Badge>
                                                        <span className="text-slate-300 dark:text-slate-700 font-light">|</span>
                                                        <span className="font-bold text-slate-700 dark:text-slate-300 uppercase tracking-tighter">{formatSourceLabel(run.source_type)}</span>
                                                        <span className="text-slate-300 dark:text-slate-700 font-light">|</span>
                                                        <span>{new Date(run.created_at).toLocaleString()}</span>
                                                        <span className="text-slate-300 dark:text-slate-700 font-light">|</span>
                                                        <span className="capitalize">{run.trigger_type}</span>
                                                        <span className="text-slate-300 dark:text-slate-700 font-light">|</span>
                                                        <span>By {run.actor_name || 'System'}</span>
                                                    </div>
                                                </div>
                                            </div>
                                            <div className="flex flex-col items-end gap-2 shrink-0">
                                                <Badge variant={run.status === 'failed' ? 'destructive' : run.status === 'success' ? 'default' : 'secondary'} className="uppercase text-[10px] tracking-widest font-black px-3 py-0.5">
                                                    {run.status}
                                                </Badge>
                                                {run.duration != null && (
                                                    <span className="text-xs font-mono font-bold text-slate-500 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded border border-slate-200 dark:border-slate-700">
                                                        {run.duration.toFixed(1)}s
                                                    </span>
                                                )}
                                            </div>
                                        </div>
                                    </CardHeader>
                                    <CardContent className="p-0">
                                        <div className="p-4 grid grid-cols-2 md:grid-cols-4 gap-4 border-b bg-white">
                                            <div className="flex flex-col">
                                                <span className="text-[10px] uppercase font-bold text-slate-400 tracking-widest">Tasks</span>
                                                <span className="text-lg font-mono font-bold text-slate-800">{run.success_tasks}/{run.total_tasks}</span>
                                            </div>
                                            <div className="flex flex-col">
                                                <span className="text-[10px] uppercase font-bold text-slate-400 tracking-widest">Failed</span>
                                                <span className="text-lg font-mono font-bold text-rose-600">{run.failed_tasks}</span>
                                            </div>
                                            <div className="flex flex-col">
                                                <span className="text-[10px] uppercase font-bold text-slate-400 tracking-widest">Extracted</span>
                                                <span className="text-lg font-mono font-bold text-blue-600">{run.total_input_records || 0}</span>
                                            </div>
                                            <div className="flex flex-col">
                                                <span className="text-[10px] uppercase font-bold text-slate-400 tracking-widest">Loaded</span>
                                                <span className="text-lg font-mono font-bold text-emerald-600">{run.total_output_records || 0}</span>
                                            </div>
                                        </div>
                                        <div className="divide-y divide-slate-100">
                                            {run.task_runs?.map((tr: TaskRun) => {
                                                const stdout = tr.outputs?.filter((o: any) => o.kind === 'stdout').map((o: any) => o.content).join('\n');
                                                const stderr = tr.outputs?.filter((o: any) => o.kind === 'stderr').map((o: any) => o.content).join('\n');

                                                return (
                                                    <div key={tr.id} className="p-4 hover:bg-slate-50 transition-colors">
                                                        <div className="flex items-center justify-between mb-2">
                                                            <div className="flex items-center gap-2">
                                                                {getStatusIcon(tr.status)}
                                                                <span className="text-sm font-semibold text-slate-800">{tr.task_definition.name}</span>
                                                            </div>
                                                            <div className="flex items-center gap-4 text-[10px] font-mono text-slate-500">
                                                                <span>Ex: {tr.exit_code}</span>
                                                                <span>{tr.duration?.toFixed(1)}s</span>
                                                                {tr.status === 'failed' && ['operator', 'admin'].includes(activeRole || '') && (
                                                                    <Button variant="outline" size="sm" className="h-6 text-[10px]" onClick={() => openRestartDialog(tr.id, tr.task_definition.task_key, tr.task_definition.name, run.id)}>
                                                                        Restart
                                                                    </Button>
                                                                )}
                                                            </div>
                                                        </div>
                                                        {tr.error_reason && <div className="text-[11px] font-mono text-rose-600 bg-rose-50 p-2 rounded mb-2">{tr.error_reason}</div>}
                                                        {(stdout || stderr) && (
                                                            <ScrollArea className="h-[100px] w-full rounded border bg-slate-950 p-2">
                                                                <pre className="text-[10px] font-mono text-slate-300 leading-tight">
                                                                    {stdout || stderr}
                                                                </pre>
                                                            </ScrollArea>
                                                        )}
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    </CardContent>
                                    <CardFooter className="bg-slate-50/50 p-3 flex gap-2">
                                        <Button variant="outline" size="sm" className="h-7 text-[11px]" onClick={() => toggleEvents(run.id)}>
                                            {expandedRunId === run.id ? 'Hide Feed' : 'Execution Feed'}
                                        </Button>
                                        {run.status === 'failed' && ['operator', 'admin'].includes(activeRole || '') && (
                                            <Button variant="secondary" size="sm" className="h-7 text-[11px] bg-rose-50 text-rose-700 hover:bg-rose-100" onClick={() => {
                                                setRestartAllDialog({ runId: run.id });
                                                setRestartAllCascade(true);
                                            }}>
                                                Restart All Failed
                                            </Button>
                                        )}
                                    </CardFooter>
                                    {expandedRunId === run.id && (
                                        <div className="p-4 bg-muted/5 border-t">
                                            <div className="space-y-3">
                                                {runEvents.map((ev: RunEvent) => (
                                                    <div key={ev.id} className="flex items-start gap-3 text-xs">
                                                        <span className="text-slate-400 font-mono shrink-0">{new Date(ev.created_at).toLocaleTimeString()}</span>
                                                        <Badge variant="outline" className="text-[9px] h-4 uppercase">{ev.source}</Badge>
                                                        <span className="text-slate-700"><span className="font-bold">{ev.event_type}:</span> {ev.message}</span>
                                                    </div>
                                                ))}
                                            </div>
                                        </div>
                                    )}
                                </Card>
                            );
                        })}
                    </div>
                </div>
            )}

            <RestartConfirmDialog
                isOpen={!!restartDialog}
                taskKey={restartDialog?.taskKey || ''}
                taskName={restartDialog?.taskName || ''}
                cascade={dialogCascade}
                downstreamSkippedCount={downstreamSkippedCount}
                onConfirm={handleRestartConfirm}
                onCancel={() => setRestartDialog(null)}
                onToggleCascade={() => setDialogCascade((prev: boolean) => !prev)}
            />

            <RestartConfirmDialog
                isOpen={!!restartAllDialog}
                taskKey="all-failed"
                taskName={`Restart All Failed (${restartAllFailedCount} tasks)`}
                cascade={restartAllCascade}
                downstreamSkippedCount={restartAllSkippedCount}
                onConfirm={handleRestartAllConfirm}
                onCancel={() => setRestartAllDialog(null)}
                onToggleCascade={() => setRestartAllCascade((prev: boolean) => !prev)}
            />
        </div>
    );
}
