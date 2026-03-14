import React from 'react';
import { Activity, Users, Settings, CreditCard, User, LogOut } from 'lucide-react';
import { WorkspaceSwitcher } from '../workspace/WorkspaceSwitcher';


export type ViewType =
    | 'workflows' | 'runs' | 'tasks'
    | 'contacts' | 'companies' | 'opportunities' | 'imports'
    | 'profile' | 'settings' | 'members' | 'subscription';

interface AppSidebarProps {
    activeView: ViewType;
    onNavigate: (view: ViewType) => void;
    user: any;
    selectedWorkspace: string | null;
    activeRole: string | null;
    onSelectWorkspace: (id: string) => void;
    onOpenWorkspaceCreate: () => void;
    onLogout: () => void;
}

export function AppSidebar({
    activeView,
    onNavigate,
    user,
    selectedWorkspace,
    activeRole,
    onSelectWorkspace,
    onOpenWorkspaceCreate,
    onLogout
}: AppSidebarProps) {

    return (
        <aside className="w-64 h-full bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 flex flex-col shrink-0 relative z-20">
            {/* Header */}
            <div className="flex items-center gap-3 px-6 h-16 border-b border-blue-100/50 dark:border-slate-800/50 shrink-0">
                <div className="bg-blue-600 shadow-sm p-1.5 rounded-lg flex items-center justify-center shrink-0">
                    <Activity className="text-white" size={18} />
                </div>
                <h1 className="text-base font-bold tracking-tight text-slate-900 dark:text-white">Orchestrator</h1>
            </div>

            <div className="flex-1 overflow-y-auto overflow-x-hidden p-4 space-y-8 custom-scrollbar">

                {/* Workspace Context Area */}
                <div className="mb-2 w-full">
                    <WorkspaceSwitcher
                        user={user}
                        selectedWorkspace={selectedWorkspace}
                        onSelectWorkspace={onSelectWorkspace}
                        onOpenSettings={(tab) => {
                            if (tab) onNavigate(tab as any);
                            else onNavigate('settings');
                        }}
                        onOpenCreate={onOpenWorkspaceCreate}
                    />
                </div>

                {/* Main Navigation */}
                <nav className="space-y-1 w-full">
                    <div className="px-3 pb-2 pt-2">
                        <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Pipelines</span>
                    </div>
                    <NavItem
                        icon={Activity}
                        label="Workflows"
                        isActive={activeView === 'workflows'}
                        onClick={() => onNavigate('workflows')}
                    />
                    <NavItem
                        icon={Activity}
                        label="Runs"
                        isActive={activeView === 'runs'}
                        onClick={() => onNavigate('runs')}
                    />
                </nav>

                <nav className="space-y-1 w-full">
                    <div className="px-3 pb-2 pt-2">
                        <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400">CRM</span>
                    </div>
                    <NavItem
                        icon={Users}
                        label="Contacts"
                        isActive={activeView === 'contacts'}
                        onClick={() => onNavigate('contacts')}
                    />
                    <NavItem
                        icon={Users}
                        label="Companies"
                        isActive={activeView === 'companies'}
                        onClick={() => onNavigate('companies')}
                    />
                    <NavItem
                        icon={Users}
                        label="Opportunities"
                        isActive={activeView === 'opportunities'}
                        onClick={() => onNavigate('opportunities')}
                    />
                    <NavItem
                        icon={Activity}
                        label="Import History"
                        isActive={activeView === 'imports'}
                        onClick={() => onNavigate('imports')}
                    />
                </nav>

                <nav className="space-y-1 w-full">
                    <div className="px-3 pb-2 pt-2">
                        <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Workspace</span>
                    </div>
                    <NavItem
                        icon={Users}
                        label="Members"
                        isActive={activeView === 'members'}
                        onClick={() => onNavigate('members')}
                    />
                    {activeRole === 'admin' && (
                        <>
                            <NavItem
                                icon={CreditCard}
                                label="Subscription"
                                isActive={activeView === 'subscription'}
                                onClick={() => onNavigate('subscription')}
                            />
                            <NavItem
                                icon={Settings}
                                label="Workspace Settings"
                                isActive={activeView === 'settings'}
                                onClick={() => onNavigate('settings')}
                            />
                        </>
                    )}
                </nav>

                <nav className="space-y-1 w-full">
                    <div className="px-3 pb-2 pt-2">
                        <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Account</span>
                    </div>
                    <NavItem
                        icon={User}
                        label="Profile"
                        isActive={activeView === 'profile'}
                        onClick={() => onNavigate('profile')}
                    />
                    <NavItem
                        icon={LogOut}
                        label="Logout"
                        isActive={false}
                        onClick={onLogout}
                        danger
                    />
                </nav>
            </div>


        </aside>
    );
}

function NavItem({ icon: Icon, label, isActive, onClick, danger }: { icon: any, label: string, isActive: boolean, onClick: () => void, danger?: boolean }) {
    if (danger) {
        return (
            <button
                onClick={onClick}
                className="w-full flex items-center gap-3 px-3 py-2 text-sm text-rose-600 dark:text-rose-400 rounded-xl transition-colors hover:bg-rose-50 dark:hover:bg-rose-950/30 group"
            >
                <div className="h-8 w-8 rounded-lg bg-transparent flex items-center justify-center transition-colors">
                    <Icon size={16} />
                </div>
                <span className="font-medium text-left">{label}</span>
            </button>
        );
    }

    return (
        <button
            onClick={onClick}
            className={`w-full flex items-center gap-3 px-3 py-2 text-sm rounded-xl transition-all group ${isActive
                ? 'bg-blue-50 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300'
                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-slate-300'
                }`}
        >
            <div className={`h-8 w-8 rounded-lg flex items-center justify-center transition-colors shrink-0 ${isActive
                ? 'bg-blue-100 text-blue-600 dark:bg-blue-900/50 dark:text-blue-400'
                : 'bg-transparent text-slate-400 group-hover:text-blue-600 dark:group-hover:text-blue-400'
                }`}>
                <Icon size={16} />
            </div>
            <span className={`font-semibold text-left truncate ${isActive ? '' : 'font-medium'}`}>{label}</span>
            {isActive && (
                <div className="ml-auto w-1 h-4 rounded-full bg-blue-500" />
            )}
        </button>
    );
}
