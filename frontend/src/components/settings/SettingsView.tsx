import React, { useState } from 'react';
import axios from 'axios';
import { Building2, Hash, Globe, Server, Edit2, Check, X } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

interface SettingsViewProps {
    user: any;
    selectedWorkspace: string | null;
    activeRole?: string | null;
}

export function SettingsView({ user, selectedWorkspace, activeRole }: SettingsViewProps) {
    const currentMembership = user?.memberships?.find(
        (m: any) => String(m.workspace.id) === selectedWorkspace
    );

    const [isEditingName, setIsEditingName] = useState(false);
    const [editName, setEditName] = useState(currentMembership?.workspace?.name || '');
    const [isSaving, setIsSaving] = useState(false);
    const [saveError, setSaveError] = useState('');

    const handleSaveName = async () => {
        if (!editName.trim() || editName === currentMembership?.workspace?.name) {
            setIsEditingName(false);
            return;
        }

        setIsSaving(true);
        setSaveError('');
        try {
            await axios.patch(`http://localhost:8000/api/workspaces/${selectedWorkspace}/`, {
                name: editName.trim()
            });
            // Force reload to refresh user, workspaces, and header
            window.location.reload();
        } catch (err: any) {
            setSaveError(err.response?.data?.detail || 'Failed to update workspace name');
            setIsSaving(false);
        }
    };

    return (
        <div className="space-y-6 max-w-lg">
            <p className="text-sm text-slate-500 leading-relaxed">
                Workspace configuration and environment details. Contact an administrator for changes.
            </p>

            {saveError && (
                <div className="p-3 text-sm text-rose-600 bg-rose-50 border border-rose-200 rounded-lg">
                    {saveError}
                </div>
            )}

            <div className="grid gap-4">
                <div className="flex items-center gap-4 p-3.5 bg-slate-50 dark:bg-slate-900/50 rounded-xl border border-slate-200 dark:border-slate-800 focus-within:ring-2 ring-blue-500/50 transition-all">
                    <Building2 size={16} className="text-slate-400 shrink-0" />
                    <div className="flex-1 min-w-0">
                        <div className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider mb-0.5">Workspace Name</div>

                        {isEditingName ? (
                            <div className="flex items-center gap-2 mt-1 relative z-10 w-full">
                                <Input
                                    value={editName}
                                    onChange={(e) => setEditName(e.target.value)}
                                    className="h-8 max-w-[200px]"
                                    autoFocus
                                    onKeyDown={(e) => {
                                        if (e.key === 'Enter') handleSaveName();
                                        if (e.key === 'Escape') setIsEditingName(false);
                                    }}
                                    disabled={isSaving}
                                />
                                <Button size="sm" variant="ghost" className="h-8 w-8 p-0 text-emerald-600 hover:text-emerald-700 hover:bg-emerald-50" onClick={handleSaveName} disabled={isSaving}>
                                    <Check size={14} />
                                </Button>
                                <Button size="sm" variant="ghost" className="h-8 w-8 p-0 text-slate-400 hover:text-slate-600 hover:bg-slate-100" onClick={() => { setIsEditingName(false); setEditName(currentMembership?.workspace?.name || ''); }} disabled={isSaving}>
                                    <X size={14} />
                                </Button>
                            </div>
                        ) : (
                            <div className="flex items-center justify-between w-full">
                                <div className="text-sm font-bold text-slate-800 dark:text-slate-200 truncate pr-4">
                                    {currentMembership?.workspace?.name || '—'}
                                </div>
                                {activeRole === 'admin' && (
                                    <Button size="sm" variant="ghost" className="h-7 w-7 p-0 shrink-0 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-full" onClick={() => setIsEditingName(true)}>
                                        <Edit2 size={12} />
                                    </Button>
                                )}
                            </div>
                        )}
                    </div>
                </div>

                <SettingsRow icon={Hash} label="Workspace ID" value={selectedWorkspace || '—'} mono />
                <SettingsRow icon={Globe} label="Environment"
                    value={<Badge variant="outline" className="border-amber-300 text-amber-700 bg-amber-50">Demo</Badge>}
                />
                <SettingsRow icon={Server} label="API Endpoint" value="http://localhost:8000/api" mono />
            </div>

            <div className="bg-slate-50 dark:bg-slate-900/50 rounded-xl border border-slate-200 dark:border-slate-800 p-4 mt-8">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">Retention & Limits</h4>
                <div className="grid grid-cols-2 gap-3 text-sm mt-3">
                    <div><span className="text-slate-500">Workflow Runs:</span> <span className="font-mono font-bold text-slate-700">Unlimited</span></div>
                    <div><span className="text-slate-500">CRM Records:</span> <span className="font-mono font-bold text-slate-700">Unlimited</span></div>
                    <div><span className="text-slate-500">Members:</span> <span className="font-mono font-bold text-slate-700">Unlimited</span></div>
                    <div><span className="text-slate-500">Log Retention:</span> <span className="font-mono font-bold text-slate-700">30 days</span></div>
                </div>
            </div>
        </div>
    );
}

function SettingsRow({ icon: Icon, label, value, mono }: { icon: any; label: string; value: React.ReactNode; mono?: boolean }) {
    return (
        <div className="flex items-center gap-4 p-3.5 bg-slate-50 dark:bg-slate-900/50 rounded-xl border border-slate-200 dark:border-slate-800">
            <Icon size={16} className="text-slate-400 shrink-0" />
            <div className="flex-1 min-w-0">
                <div className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider mb-0.5">{label}</div>
                <div className={`text-sm font-medium text-slate-700 dark:text-slate-300 truncate ${mono ? 'font-mono' : ''}`}>
                    {typeof value === 'string' ? value : value}
                </div>
            </div>
        </div>
    );
}
