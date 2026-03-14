import React, { useState } from 'react';
import { ArrowLeft, Plus, Trash2, GitMerge, Clock, Hand, Database, Link, Webhook, History, AlertTriangle, RotateCcw } from 'lucide-react';
import { Card, CardHeader, CardContent, CardTitle, CardDescription, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { ProfileSelectBox } from '../ui/ProfileSelectBox';
import { TaskEditorDialog } from './TaskEditorDialog';
import { TaskConfigSummary } from './TaskConfigSummary';
import { WorkflowPublishHistory } from './WorkflowPublishHistory';
import { RestoreVersionDialog } from './RestoreVersionDialog';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";

interface TaskStep {
    id: string; // internal id for react keys
    task_key: string;
    name: string;
    description: string;
    script: string;
    dependencies: string[];
    parameters: Record<string, any>;
}

const PREDEFINED_TASKS = [
    { name: "Extract Contacts", script: "extract_contacts.py", defaultKey: "extract", desc: "Reads CRM contacts from workspace" },
    { name: "Normalize Contacts", script: "transform_normalize_contacts.py", defaultKey: "normalize", desc: "Cleans names and emails" },
    { name: "Score Contacts", script: "transform_score_contacts.py", defaultKey: "score", desc: "Recalculates interaction scores" },
    { name: "Load Processed Contacts", script: "load_processed_contacts.py", defaultKey: "load", desc: "Writes processed outputs" },
    { name: "Send Notification", script: "notify_completion.py", defaultKey: "notify", desc: "Emits completion message" }
];

interface WorkflowBuilderProps {
    mode?: 'create' | 'edit' | 'clone' | 'template';
    initialWorkflow?: any;
    onBack: () => void;
    onSave: (payload: any, isEdit?: boolean, action?: 'draft' | 'publish') => Promise<boolean>;
    fetchVersions?: (id: string) => Promise<any[]>;
    restoreVersion?: (id: string, versionNumber: number) => Promise<boolean>;
}

export function WorkflowBuilder({ 
    mode = 'create', 
    initialWorkflow, 
    onBack, 
    onSave,
    fetchVersions,
    restoreVersion
}: WorkflowBuilderProps) {
    const [title, setTitle] = useState('');
    const [description, setDescription] = useState('');
    const [scheduleType, setScheduleType] = useState('manual');
    const [cronPreset, setCronPreset] = useState('daily');
    const [cronTime, setCronTime] = useState('00:00');
    const [cronDayOfWeek, setCronDayOfWeek] = useState('1');
    const [cronDayOfMonth, setCronDayOfMonth] = useState('1');
    const [customCron, setCustomCron] = useState('0 0 * * *');
    const [sourceType, setSourceType] = useState(initialWorkflow?.source_type || 'crm_contacts');
    const [steps, setSteps] = useState<TaskStep[]>([]);
    const [isSaving, setIsSaving] = useState(false);
    const [errorMsg, setErrorMsg] = useState<string | null>(null);
    const [editingStepId, setEditingStepId] = useState<string | null>(null);
    const [isDirty, setIsDirty] = useState(false);
    const [showHistory, setShowHistory] = useState(false);
    const [restoreVersionNum, setRestoreVersionNum] = useState<number | null>(null);
    const [restoredFromVersion, setRestoredFromVersion] = useState<number | null>(null);

    const handleRestore = (versionNumber: number) => {
        setRestoreVersionNum(versionNumber);
    };

    React.useEffect(() => {
        const handleBeforeUnload = (e: BeforeUnloadEvent) => {
            if (isDirty) {
                e.preventDefault();
                e.returnValue = '';
            }
        };
        window.addEventListener('beforeunload', handleBeforeUnload);
        return () => window.removeEventListener('beforeunload', handleBeforeUnload);
    }, [isDirty]);

    React.useEffect(() => {
        if (initialWorkflow) {
            setTitle(initialWorkflow.title || '');
            setDescription(initialWorkflow.description || '');
            setScheduleType(initialWorkflow.schedule_type || 'manual');

            if (initialWorkflow.schedule_type === 'cron' && initialWorkflow.cron_expression) {
                // Try reverse parsing simple crons
                const parts = initialWorkflow.cron_expression.split(' ');
                if (initialWorkflow.cron_expression === '0 * * * *') {
                    setCronPreset('hourly');
                } else if (parts[2] === '*' && parts[3] === '*' && parts[4] === '*') {
                    setCronPreset('daily');
                    setCronTime(`${parts[1].padStart(2, '0')}:${parts[0].padStart(2, '0')}`);
                } else if (parts[4] !== '*') {
                    setCronPreset('weekly');
                    setCronTime(`${parts[1].padStart(2, '0')}:${parts[0].padStart(2, '0')}`);
                    setCronDayOfWeek(parts[4]);
                } else if (parts[2] !== '*') {
                    setCronPreset('monthly');
                    setCronTime(`${parts[1].padStart(2, '0')}:${parts[0].padStart(2, '0')}`);
                    setCronDayOfMonth(parts[2]);
                } else {
                    setCronPreset('custom');
                    setCustomCron(initialWorkflow.cron_expression);
                }
            }

            if (initialWorkflow.task_definitions) {
                setSteps(initialWorkflow.task_definitions.map((td: any) => ({
                    id: Math.random().toString(36).substr(2, 9),
                    task_key: td.task_key,
                    name: td.name,
                    description: td.description,
                    script: td.parameters?.script || 'unknown.py',
                    dependencies: td.dependencies || [],
                    parameters: td.parameters || {}
                })));
            }
        }
    }, [initialWorkflow]);

    const getGeneratedCron = () => {
        if (cronPreset === 'custom') return customCron;
        if (cronPreset === 'hourly') return '0 * * * *';

        const [hourStr, minStr] = cronTime.split(':');
        const hour = parseInt(hourStr || '0', 10);
        const min = parseInt(minStr || '0', 10);

        if (cronPreset === 'daily') return `${min} ${hour} * * *`;
        if (cronPreset === 'weekly') return `${min} ${hour} * * ${cronDayOfWeek}`;
        if (cronPreset === 'monthly') return `${min} ${hour} ${cronDayOfMonth} * *`;
        return '0 0 * * *';
    };

    const addStep = (templateName: string) => {
        const template = PREDEFINED_TASKS.find(t => t.name === templateName);
        if (!template) return;

        const newStep: TaskStep = {
            id: Math.random().toString(36).substr(2, 9),
            task_key: `${template.defaultKey}_${steps.length + 1}`,
            name: template.name,
            description: `Runs ${template.script}`,
            script: template.script,
            dependencies: [],
            parameters: { script: template.script, enabled: true, timeout_seconds: 3600 },
        };
        setSteps([...steps, newStep]);
        setErrorMsg(null);
        setIsDirty(true);
    };

    const removeStep = (id: string) => {
        const stepToRemove = steps.find(s => s.id === id);
        if (!stepToRemove) return;

        // Remove dependencies on this step from other steps
        const updatedSteps = steps.filter((s: TaskStep) => s.id !== id).map((s: TaskStep) => ({
            ...s,
            dependencies: s.dependencies.filter((depKey: string) => depKey !== stepToRemove.task_key)
        }));
        setSteps(updatedSteps);
        setErrorMsg(null);
        setIsDirty(true);
    };

    const updateStepKey = (id: string, newKey: string) => {
        const step = steps.find(s => s.id === id);
        if (!step) return;
        const oldKey = step.task_key;

        // Update key and any dependencies referencing the old key
        setSteps(steps.map(s => {
            if (s.id === id) return { ...s, task_key: newKey };
            if (s.dependencies.includes(oldKey)) {
                return {
                    ...s,
                    dependencies: s.dependencies.map(dep => dep === oldKey ? newKey : dep)
                };
            }
            return s;
        }));
        setIsDirty(true);
    };

    const updateStepParams = (id: string, params: Record<string, any>) => {
        setSteps(steps.map((s: TaskStep) => {
            if (s.id === id) return { ...s, parameters: params };
            return s;
        }));
        setIsDirty(true);
    };

    const toggleDependency = (stepId: string, parentKey: string) => {
        setSteps(steps.map(s => {
            if (s.id !== stepId) return s;
            const newDeps = s.dependencies.includes(parentKey)
                ? s.dependencies.filter(d => d !== parentKey)
                : [...s.dependencies, parentKey];
            return { ...s, dependencies: newDeps };
        }));
        setErrorMsg(null);
        setIsDirty(true);
    };

    // Very basic cycle detection on frontend
    const hasCycle = () => {
        const adj: Record<string, string[]> = {};
        steps.forEach(s => { adj[s.task_key] = s.dependencies; });

        const visited = new Set<string>();
        const recStack = new Set<string>();

        const checkCycle = (node: string) => {
            visited.add(node);
            recStack.add(node);

            for (const neighbor of (adj[node] || [])) {
                if (!visited.has(neighbor)) {
                    if (checkCycle(neighbor)) return true;
                } else if (recStack.has(neighbor)) {
                    return true;
                }
            }
            recStack.delete(node);
            return false;
        };

        for (const s of steps) {
            if (!visited.has(s.task_key)) {
                if (checkCycle(s.task_key)) return true;
            }
        }
        return false;
    };

    const handleBackAttempt = () => {
        if (isDirty) {
            if (window.confirm("You have unsaved changes. Discard and leave?")) {
                onBack();
            }
        } else {
            onBack();
        }
    };

    const handleSave = async (action: 'draft' | 'publish') => {
        if (!title) {
            setErrorMsg("Workflow name is required.");
            return;
        }
        if (action === 'publish' && steps.length === 0) {
            setErrorMsg("You must add at least one task step to publish.");
            return;
        }
        // Check for duplicate keys
        const keys = steps.map(s => s.task_key);
        if (new Set(keys).size !== keys.length) {
            setErrorMsg("Task keys must be unique.");
            return;
        }
        if (hasCycle()) {
            setErrorMsg("Cycle detected. A task cannot depend on itself or cause a circular dependency loop.");
            return;
        }

        setErrorMsg(null);
        setIsSaving(true);

        const payload = {
            title,
            description,
            schedule_type: scheduleType,
            cron_expression: scheduleType === 'cron' ? getGeneratedCron() : undefined,
            source_type: sourceType,
            task_definitions: steps.map((s: TaskStep) => ({
                task_key: s.task_key,
                name: s.name,
                description: s.description,
                dependencies: s.dependencies,
                parameters: s.parameters
            }))
        };

        const success = await onSave(payload, !!initialWorkflow, action);
        setIsSaving(false);
        if (success) {
            setIsDirty(false);
            onBack();
        }
    };

    return (
        <div className="space-y-6 max-w-4xl mx-auto pb-12 animate-in fade-in duration-500">
            <div className="flex items-center gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
                <Button variant="ghost" size="icon" onClick={handleBackAttempt} className="shrink-0 text-slate-500 hover:text-slate-900 dark:hover:text-white">
                    <ArrowLeft size={18} />
                </Button>
                <div>
                    <div className="flex items-center gap-2 mb-1 text-xs font-bold uppercase tracking-widest text-blue-500">
                        {mode === 'edit' && <span>Editing Existing Workflow</span>}
                        {mode === 'clone' && <span>Cloning Workflow</span>}
                        {mode === 'template' && <span>Creating from Template</span>}
                        {mode === 'create' && <span>Creating Blank Workflow</span>}
                        {initialWorkflow?.latest_version_number > 0 && (
                            <Badge variant="outline" className="ml-2 h-4 text-[10px] py-0 border-blue-200 text-blue-600">
                                v{initialWorkflow.latest_version_number}
                            </Badge>
                        )}
                    </div>
                    <div className="flex items-center gap-3">
                        <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
                            {mode === 'edit' ? title || 'Edit Workflow' :
                                mode === 'clone' ? 'Configure Clone' :
                                    mode === 'template' ? title || 'Configure Template' : 'Configure New Workflow'}
                        </h2>
                        {initialWorkflow?.has_unpublished_changes && (
                            <TooltipProvider>
                                <Tooltip>
                                    <TooltipTrigger>
                                        <Badge variant="secondary" className="bg-amber-100 text-amber-700 hover:bg-amber-100 border-amber-200 gap-1.5 h-6">
                                            <AlertTriangle size={12} />
                                            Unpublished Changes
                                        </Badge>
                                    </TooltipTrigger>
                                    <TooltipContent>
                                        The current draft differs from the last published version.
                                    </TooltipContent>
                                </Tooltip>
                            </TooltipProvider>
                        )}
                    </div>
                    {initialWorkflow?.last_published_at && (
                        <p className="text-[10px] text-slate-400 mt-1 uppercase tracking-tight">
                            Last published {new Date(initialWorkflow.last_published_at).toLocaleString()} by {initialWorkflow.last_published_by_name || 'System'}
                        </p>
                    )}
                </div>
                <div className="ml-auto flex items-center gap-2">
                    {mode === 'edit' && (
                        <Button 
                            variant="outline" 
                            size="sm" 
                            className="gap-2 text-slate-600 border-slate-200 h-9"
                            onClick={() => setShowHistory(true)}
                        >
                            <History size={16} />
                            Version History
                        </Button>
                    )}
                </div>
            </div>

            {restoredFromVersion && (
                <div className="p-3 bg-amber-50 border border-amber-200 text-amber-700 rounded-lg text-sm flex items-center gap-2 animate-in slide-in-from-top-2">
                    <RotateCcw size={16} />
                    <span>Viewing restored draft from <strong>Version {restoredFromVersion}</strong>. Save or Publish to commit.</span>
                    <Button variant="ghost" size="sm" className="ml-auto h-7 text-[10px] hover:bg-amber-100" onClick={() => setRestoredFromVersion(null)}>Dismiss</Button>
                </div>
            )}

            {errorMsg && (
                <div className="p-3 bg-rose-50 border border-rose-200 text-rose-600 rounded-lg text-sm font-medium">
                    {errorMsg}
                </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <Card className="shadow-sm border-slate-200 dark:border-slate-800 shadow-blue-500/5 overflow-visible relative z-10">
                    <CardHeader>
                        <CardTitle className="text-lg">General Settings</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        <div className="space-y-2">
                            <Label htmlFor="title">Workflow Name</Label>
                            <Input id="title" placeholder="e.g. Daily CRM Extraction" value={title} onChange={e => { setTitle(e.target.value); setIsDirty(true); }} />
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="desc">Description</Label>
                            <textarea
                                id="desc"
                                placeholder="What does this workflow do?"
                                rows={3}
                                className="flex min-h-[80px] w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-sm ring-offset-white placeholder:text-slate-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-800 dark:bg-slate-950 dark:ring-offset-slate-950 dark:placeholder:text-slate-400 dark:focus-visible:ring-blue-800"
                                value={description}
                                onChange={e => { setDescription(e.target.value); setIsDirty(true); }}
                            />
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
                            <div className="space-y-2">
                                <Label>Schedule Type</Label>
                                <ProfileSelectBox
                                    value={scheduleType}
                                    onValueChange={val => { setScheduleType(val); setIsDirty(true); }}
                                    options={[
                                        { label: "Manual Trigger", value: "manual", icon: <Hand size={14} />, subtitle: "Trigger via UI or API" },
                                        { label: "Cron Schedule", value: "cron", icon: <Clock size={14} />, subtitle: "Run on interval" }
                                    ]}
                                />
                                {scheduleType === 'cron' && (
                                    <div className="pt-3 space-y-3 animate-in fade-in slide-in-from-top-1 bg-slate-50 dark:bg-slate-900/50 p-4 rounded-xl border border-slate-200 dark:border-slate-800 relative z-20">
                                        <div className="space-y-1.5">
                                            <Label className="text-xs text-slate-500">Frequency</Label>
                                            <ProfileSelectBox
                                                value={cronPreset}
                                                onValueChange={val => { setCronPreset(val); setIsDirty(true); }}
                                                options={[
                                                    { label: "Every Hour", value: "hourly" },
                                                    { label: "Every Day", value: "daily" },
                                                    { label: "Every Week", value: "weekly" },
                                                    { label: "Every Month", value: "monthly" },
                                                    { label: "Custom Expression", value: "custom" },
                                                ]}
                                                buttonClassName="h-8 text-xs bg-white dark:bg-slate-950 font-normal"
                                            />
                                        </div>

                                        {cronPreset === 'weekly' && (
                                            <div className="space-y-1.5">
                                                <Label className="text-xs text-slate-500">Day of Week</Label>
                                                <ProfileSelectBox
                                                    value={cronDayOfWeek}
                                                    onValueChange={val => { setCronDayOfWeek(val); setIsDirty(true); }}
                                                    options={[
                                                        { label: "Monday", value: "1" },
                                                        { label: "Tuesday", value: "2" },
                                                        { label: "Wednesday", value: "3" },
                                                        { label: "Thursday", value: "4" },
                                                        { label: "Friday", value: "5" },
                                                        { label: "Saturday", value: "6" },
                                                        { label: "Sunday", value: "0" },
                                                    ]}
                                                    buttonClassName="h-8 text-xs bg-white dark:bg-slate-950 font-normal"
                                                />
                                            </div>
                                        )}

                                        {cronPreset === 'monthly' && (
                                            <div className="space-y-1.5">
                                                <Label className="text-xs text-slate-500">Day of Month</Label>
                                                <Input
                                                    type="number" min="1" max="31"
                                                    value={cronDayOfMonth}
                                                    onChange={e => { setCronDayOfMonth(e.target.value); setIsDirty(true); }}
                                                    className="h-8 text-xs bg-white dark:bg-slate-950"
                                                />
                                            </div>
                                        )}

                                        {['daily', 'weekly', 'monthly'].includes(cronPreset) && (
                                            <div className="space-y-1.5">
                                                <Label className="text-xs text-slate-500">Time (UTC)</Label>
                                                <Input
                                                    type="time"
                                                    value={cronTime}
                                                    onChange={e => { setCronTime(e.target.value); setIsDirty(true); }}
                                                    className="h-8 text-xs bg-white dark:bg-slate-950 w-full"
                                                />
                                            </div>
                                        )}

                                        {cronPreset === 'custom' && (
                                            <div className="space-y-1.5">
                                                <Label className="text-xs text-slate-500">Cron Expression</Label>
                                                <Input
                                                    value={customCron}
                                                    onChange={e => { setCustomCron(e.target.value); setIsDirty(true); }}
                                                    placeholder="* * * * *"
                                                    className="font-mono text-xs h-8 bg-white dark:bg-slate-950"
                                                />
                                                <p className="text-[10px] text-slate-400">Format: minute hour day month day-of-week</p>
                                            </div>
                                        )}

                                        <div className="text-[10px] font-mono text-blue-700 dark:text-blue-300 bg-blue-50/50 dark:bg-blue-900/20 border border-blue-100 dark:border-blue-900/50 p-2 rounded-lg mt-2 flex items-center justify-between">
                                            <span>Generated Cron:</span>
                                            <span className="font-bold">{getGeneratedCron()}</span>
                                        </div>
                                    </div>
                                )}
                            </div>
                            <div className="space-y-2">
                                <Label>Source Logic</Label>
                                <ProfileSelectBox
                                    value={sourceType}
                                    onValueChange={val => { setSourceType(val); setIsDirty(true); }}
                                    options={[
                                        { label: "CRM Contacts", value: "crm_contacts", icon: <Database size={14} />, subtitle: "Read from CRM data" },
                                        { label: "CRM Companies", value: "crm_companies", icon: <Database size={14} />, subtitle: "Read from CRM data" },
                                        { label: "External API", value: "external_api", icon: <Webhook size={14} />, subtitle: "Custom Webhook/API" },
                                        { label: "None / System", value: "none", icon: <Link size={14} />, subtitle: "Internal scheduled job" },
                                    ]}
                                />
                            </div>
                        </div>
                    </CardContent>
                </Card>

                <div className="space-y-4">
                    <div className="flex items-center justify-between">
                        <Label className="text-base font-semibold">Workflow Tasks ({steps.length})</Label>
                        <ProfileSelectBox
                            value=""
                            onValueChange={(val) => addStep(val)}
                            placeholder="Add Task Step"
                            icon={<Plus size={14} className="text-blue-600 dark:text-blue-400" />}
                            options={PREDEFINED_TASKS.map(pt => ({
                                label: pt.name,
                                value: pt.name,
                                icon: <GitMerge size={14} />,
                                subtitle: pt.desc
                            }))}
                            buttonClassName="min-w-[180px] h-9 text-sm bg-blue-50 border-blue-200 text-blue-700 hover:bg-blue-100 dark:bg-blue-900/30 dark:border-blue-800 dark:text-blue-300"
                            showCheckmark={false}
                        />
                    </div>

                    {steps.length === 0 ? (
                        <div className="border-2 border-dashed border-slate-200 dark:border-slate-800 rounded-xl p-8 text-center bg-slate-50/50 dark:bg-slate-900/50">
                            <GitMerge className="mx-auto text-slate-300 mb-3" size={32} />
                            <p className="text-sm font-medium text-slate-600 dark:text-slate-400">No tasks added yet.</p>
                            <p className="text-xs text-slate-400 mt-1">Add tasks from the dropdown menu to build your DAG.</p>
                        </div>
                    ) : (
                        <div className="space-y-3">
                            {steps.map((step: TaskStep, idx: number) => (
                                <Card key={step.id} className="shadow-sm border-slate-200 dark:border-slate-800">
                                    <CardContent className="p-4">
                                        <div className="flex items-start justify-between gap-4 mb-3">
                                            <div className="flex items-start gap-3">
                                                <div className="flex items-center justify-center w-6 h-6 rounded-full bg-blue-100 text-blue-700 font-bold text-xs shrink-0 mt-1">
                                                    {idx + 1}
                                                </div>
                                                <div>
                                                    <div className="font-semibold text-sm leading-tight text-slate-900 dark:text-white shrink-0">{step.name}</div>
                                                    <div className="text-[11px] text-slate-500 font-mono mt-0.5">{step.script}</div>
                                                    <TaskConfigSummary script={step.script} parameters={step.parameters} />
                                                </div>
                                            </div>
                                            <div className="flex gap-1 border border-slate-200 dark:border-slate-800 rounded-md p-1 bg-white dark:bg-slate-950">
                                                <Button variant="ghost" size="sm" className="h-7 text-xs px-3 text-slate-600 dark:text-slate-300" onClick={() => setEditingStepId(step.id)}>
                                                    Edit Config
                                                </Button>
                                                <Button variant="ghost" size="icon" className="h-7 w-7 text-slate-400 hover:text-rose-500" onClick={() => removeStep(step.id)}>
                                                    <Trash2 size={14} />
                                                </Button>
                                            </div>
                                        </div>

                                        <div className="grid grid-cols-2 gap-4">
                                            <div className="space-y-1.5">
                                                <Label className="text-[11px] uppercase tracking-wider text-slate-500">Task Key</Label>
                                                <Input className="h-8 text-sm font-mono" value={step.task_key} onChange={(e) => updateStepKey(step.id, e.target.value)} />
                                            </div>
                                            <div className="space-y-1.5">
                                                <Label className="text-[11px] uppercase tracking-wider text-slate-500">Dependencies</Label>
                                                {steps.length === 1 ? (
                                                    <div className="text-[11px] text-slate-400 italic py-1.5 leading-tight">
                                                        Add another task to set dependencies.
                                                    </div>
                                                ) : (
                                                    <div className="flex flex-wrap gap-1.5 pt-1">
                                                        {steps.filter((s: TaskStep) => s.id !== step.id).map((parent: TaskStep) => (
                                                            <Badge
                                                                key={parent.id}
                                                                variant={step.dependencies.includes(parent.task_key) ? "default" : "outline"}
                                                                className={`cursor-pointer hover:bg-slate-200 dark:hover:bg-slate-800 ${step.dependencies.includes(parent.task_key) ? 'bg-blue-500 hover:bg-blue-600' : ''}`}
                                                                onClick={() => toggleDependency(step.id, parent.task_key)}
                                                            >
                                                                {parent.task_key}
                                                            </Badge>
                                                        ))}
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                    </CardContent>
                                </Card>
                            ))}
                        </div>
                    )}
                </div>
            </div>

            <div className="flex justify-end gap-3 pt-6 border-t border-slate-200 dark:border-slate-800">
                <Button variant="outline" onClick={handleBackAttempt}>Cancel</Button>
                {(!initialWorkflow || initialWorkflow.status === 'draft' || initialWorkflow.status === 'archived' || mode !== 'edit') ? (
                    <>
                        <Button variant="outline" onClick={() => handleSave('draft')} disabled={isSaving}>
                            {isSaving ? "Saving..." : "Save Draft"}
                        </Button>
                        <Button onClick={() => handleSave('publish')} disabled={isSaving || steps.length === 0}>
                            {isSaving ? "Publishing..." : "Publish"}
                        </Button>
                    </>
                ) : (
                    <Button onClick={() => handleSave('publish')} disabled={isSaving || steps.length === 0}>
                        {isSaving ? "Updating..." : "Update Published"}
                    </Button>
                )}
            </div>

            <TaskEditorDialog
                isOpen={!!editingStepId}
                onClose={() => setEditingStepId(null)}
                stepId={editingStepId}
                script={steps.find(s => s.id === editingStepId)?.script || null}
                initialParams={steps.find(s => s.id === editingStepId)?.parameters || {}}
                onSave={updateStepParams}
            />

            {mode === 'edit' && (
                <>
                    {/* These props need to be passed down or provided via context in a real app */}
                    <WorkflowPublishHistory
                        isOpen={showHistory}
                        onClose={() => setShowHistory(false)}
                        workflow={initialWorkflow}
                        fetchVersions={fetchVersions || (async () => [])}
                        onRestore={handleRestore}
                    />

                    <RestoreVersionDialog
                        isOpen={!!restoreVersionNum}
                        onClose={() => setRestoreVersionNum(null)}
                        onConfirm={async () => {
                            if (restoreVersion && initialWorkflow && restoreVersionNum) {
                                const success = await restoreVersion(initialWorkflow.id, restoreVersionNum);
                                if (success) {
                                    setRestoredFromVersion(restoreVersionNum);
                                    setRestoreVersionNum(null);
                                    setShowHistory(false);
                                    // We don't onBack() here so the user can see the restored state
                                }
                            }
                        }}
                        versionNumber={restoreVersionNum}
                    />
                </>
            )}
        </div>
    );
}
