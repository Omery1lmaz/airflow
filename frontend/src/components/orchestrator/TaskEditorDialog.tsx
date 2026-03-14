import React from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { ProfileSelectBox } from '../ui/ProfileSelectBox';

interface TaskEditorDialogProps {
    isOpen: boolean;
    onClose: () => void;
    stepId: string | null;
    script: string | null;
    initialParams: Record<string, any>;
    onSave: (stepId: string, params: Record<string, any>) => void;
}

export function TaskEditorDialog({ isOpen, onClose, stepId, script, initialParams, onSave }: TaskEditorDialogProps) {
    const [params, setParams] = React.useState<Record<string, any>>(initialParams);

    React.useEffect(() => {
        if (isOpen) {
            setParams(initialParams);
        }
    }, [isOpen, initialParams]);

    if (!isOpen || !stepId || !script) return null;

    const handleSave = () => {
        // Ensure standard keys are intact
        const finalParams = { ...params, script };
        if (!('timeout_seconds' in finalParams)) finalParams.timeout_seconds = 3600;
        if (!('enabled' in finalParams)) finalParams.enabled = true;

        onSave(stepId, finalParams);
        onClose();
    };

    return (
        <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
            <DialogContent className="sm:max-w-[425px]">
                <DialogHeader>
                    <DialogTitle>Configure Task</DialogTitle>
                </DialogHeader>

                <div className="grid gap-4 py-4">
                    {/* Common Settings */}
                    <div className="space-y-2">
                        <Label>Enabled</Label>
                        <ProfileSelectBox
                            value={params.enabled !== false ? 'true' : 'false'}
                            onValueChange={(v) => setParams({ ...params, enabled: v === 'true' })}
                            options={[
                                { label: "Yes", value: "true" },
                                { label: "No (Skip)", value: "false" }
                            ]}
                            buttonClassName="h-9 font-normal w-full"
                        />
                    </div>

                    <div className="space-y-2">
                        <Label>Timeout (seconds)</Label>
                        <Input
                            type="number"
                            value={params.timeout_seconds || 3600}
                            onChange={(e) => setParams({ ...params, timeout_seconds: parseInt(e.target.value) || 3600 })}
                        />
                    </div>

                    <div className="h-px bg-slate-200 dark:bg-slate-800 my-2" />

                    {/* Task Specific Settings */}
                    {script === 'extract_contacts.py' && (
                        <>
                            <div className="space-y-2">
                                <Label>Source Scope</Label>
                                <ProfileSelectBox
                                    value={params.source_scope || 'all'}
                                    onValueChange={(v) => setParams({ ...params, source_scope: v })}
                                    options={[
                                        { label: "All Contacts", value: "all" },
                                        { label: "Recent Only", value: "recent" },
                                        { label: "Current Workspace Default", value: "workspace" }
                                    ]}
                                    buttonClassName="h-9 font-normal w-full"
                                />
                            </div>
                            <div className="space-y-2">
                                <Label>Filter Tag</Label>
                                <ProfileSelectBox
                                    value={params.filter || 'none'}
                                    onValueChange={(v) => setParams({ ...params, filter: v === 'none' ? undefined : v })}
                                    options={[
                                        { label: "None", value: "none" },
                                        { label: "HOT", value: "HOT" },
                                        { label: "WARM", value: "WARM" }
                                    ]}
                                    buttonClassName="h-9 font-normal w-full"
                                />
                            </div>
                        </>
                    )}

                    {script === 'transform_normalize_contacts.py' && (
                        <>
                            <div className="space-y-2">
                                <Label>Normalize Names</Label>
                                <ProfileSelectBox
                                    value={params.normalize_names !== false ? 'true' : 'false'}
                                    onValueChange={(v) => setParams({ ...params, normalize_names: v === 'true' })}
                                    options={[
                                        { label: "Yes", value: "true" },
                                        { label: "No", value: "false" }
                                    ]}
                                    buttonClassName="h-9 font-normal w-full"
                                />
                            </div>
                            <div className="space-y-2">
                                <Label>Normalize Email Casing</Label>
                                <ProfileSelectBox
                                    value={params.normalize_email_casing !== false ? 'true' : 'false'}
                                    onValueChange={(v) => setParams({ ...params, normalize_email_casing: v === 'true' })}
                                    options={[
                                        { label: "Yes", value: "true" },
                                        { label: "No", value: "false" }
                                    ]}
                                    buttonClassName="h-9 font-normal w-full"
                                />
                            </div>
                        </>
                    )}

                    {script === 'transform_score_contacts.py' && (
                        <div className="space-y-2">
                            <Label>Scoring Mode</Label>
                            <ProfileSelectBox
                                value={params.scoring_mode || 'standard'}
                                onValueChange={(v) => setParams({ ...params, scoring_mode: v })}
                                options={[
                                    { label: "Standard", value: "standard" },
                                    { label: "Aggressive", value: "aggressive" },
                                    { label: "Refresh Only", value: "refresh_only" }
                                ]}
                                buttonClassName="h-9 font-normal w-full"
                            />
                        </div>
                    )}

                    {script === 'load_processed_contacts.py' && (
                        <div className="space-y-2">
                            <Label>Output Target Label</Label>
                            <Input
                                placeholder="e.g. Production Data Warehouse"
                                value={params.output_target_label || ''}
                                onChange={(e) => setParams({ ...params, output_target_label: e.target.value })}
                            />
                        </div>
                    )}

                    {script === 'notify_completion.py' && (
                        <div className="space-y-2">
                            <Label>Message Template</Label>
                            <textarea
                                className="flex min-h-[80px] w-full rounded-md border border-slate-200 bg-transparent px-3 py-2 text-sm ring-offset-white placeholder:text-slate-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-950 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-800 dark:ring-offset-slate-950 dark:placeholder:text-slate-400 dark:focus-visible:ring-slate-300"
                                placeholder="Workflow {{ workflow.name }} finished!"
                                value={params.message_template || ''}
                                onChange={(e) => setParams({ ...params, message_template: e.target.value })}
                            />
                        </div>
                    )}

                </div>

                <DialogFooter>
                    <Button variant="outline" onClick={onClose}>Cancel</Button>
                    <Button onClick={handleSave}>Save Config</Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
