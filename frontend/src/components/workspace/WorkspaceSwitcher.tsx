import React, { useState, useRef, useEffect } from 'react';
import { Check, ChevronsUpDown, Plus, Settings, Building2 } from 'lucide-react';

interface WorkspaceSwitcherProps {
    user: any;
    selectedWorkspace: string | null;
    onSelectWorkspace: (workspaceId: string) => void;
    onOpenSettings: (tab?: string) => void;
    onOpenCreate: () => void;
}

export function WorkspaceSwitcher({
    user,
    selectedWorkspace,
    onSelectWorkspace,
    onOpenSettings,
    onOpenCreate
}: WorkspaceSwitcherProps) {
    const [isOpen, setIsOpen] = useState(false);
    const menuRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        function handleClickOutside(event: MouseEvent) {
            if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
                setIsOpen(false);
            }
        }
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    const memberships = user?.memberships || [];
    const activeMembership = memberships.find((m: any) => String(m.workspace.id) === selectedWorkspace);

    if (!activeMembership) {
        return null;
    }

    const { workspace, role } = activeMembership;

    return (
        <div className="relative" ref={menuRef} data-testid="workspace-switcher">
            <button
                onClick={() => setIsOpen(!isOpen)}
                className="flex items-center gap-3 w-full px-3 py-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors border border-transparent hover:border-slate-200 dark:hover:border-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500/50"
            >
                <div className="h-8 w-8 rounded-lg bg-gradient-to-br from-blue-500 to-blue-600 flex items-center justify-center text-white text-sm font-bold shadow-sm shrink-0">
                    {workspace.name.charAt(0).toUpperCase()}
                </div>
                <div className="flex-1 min-w-0 text-left">
                    <div className="text-sm font-bold text-slate-800 dark:text-slate-200 truncate">
                        {workspace.name}
                    </div>
                    <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400 capitalize truncate">
                        {role}
                    </div>
                </div>
                <ChevronsUpDown className="h-4 w-4 shrink-0 text-slate-400" />
            </button>

            {isOpen && (
                <div className="absolute top-full left-0 mt-2 w-72 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xl z-50 animate-in fade-in slide-in-from-top-2 duration-150 overflow-hidden">
                    <div className="max-h-[300px] overflow-y-auto p-1.5 space-y-0.5">
                        <div className="px-2.5 pt-2 pb-1.5 flex justify-between items-center">
                            <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Your Workspaces</span>
                        </div>
                        {memberships.map((m: any) => (
                            <button
                                key={m.workspace.id}
                                onClick={() => {
                                    onSelectWorkspace(String(m.workspace.id));
                                    setIsOpen(false);
                                }}
                                className="w-full flex items-center gap-3 px-2.5 py-2 text-sm text-slate-700 dark:text-slate-300 hover:bg-blue-50 dark:hover:bg-slate-800 rounded-lg transition-colors group"
                            >
                                <div className="h-7 w-7 rounded-lg bg-slate-100 dark:bg-slate-800 group-hover:bg-blue-100 dark:group-hover:bg-blue-900/30 flex items-center justify-center transition-colors">
                                    <Building2 size={14} className="text-slate-500 group-hover:text-blue-600 transition-colors" />
                                </div>
                                <div className="flex-1 text-left truncate font-medium">
                                    {m.workspace.name}
                                </div>
                                {String(m.workspace.id) === selectedWorkspace && (
                                    <Check className="h-4 w-4 text-blue-600 shrink-0" />
                                )}
                            </button>
                        ))}
                    </div>

                    <div className="border-t border-slate-100 dark:border-slate-800 p-1.5 space-y-0.5">
                        <button
                            onClick={() => {
                                setIsOpen(false);
                                onOpenSettings('settings');
                            }}
                            className="w-full flex items-center gap-3 px-2.5 py-2 text-sm text-slate-700 dark:text-slate-300 hover:bg-blue-50 dark:hover:bg-slate-800 rounded-lg transition-colors group"
                        >
                            <div className="h-7 w-7 rounded-lg bg-slate-100 dark:bg-slate-800 group-hover:bg-blue-100 dark:group-hover:bg-blue-900/30 flex items-center justify-center transition-colors">
                                <Settings size={14} className="text-slate-500 group-hover:text-blue-600 transition-colors" />
                            </div>
                            <span className="font-medium">Manage Workspace</span>
                        </button>
                        <button
                            onClick={() => {
                                setIsOpen(false);
                                onOpenCreate();
                            }}
                            className="w-full flex items-center gap-3 px-2.5 py-2 text-sm text-slate-700 dark:text-slate-300 hover:bg-blue-50 dark:hover:bg-slate-800 rounded-lg transition-colors group"
                        >
                            <div className="h-7 w-7 rounded-lg bg-slate-100 dark:bg-slate-800 group-hover:bg-blue-100 dark:group-hover:bg-blue-900/30 flex items-center justify-center transition-colors">
                                <Plus size={14} className="text-slate-500 group-hover:text-blue-600 transition-colors" />
                            </div>
                            <span className="font-medium">Create New Workspace</span>
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
}
