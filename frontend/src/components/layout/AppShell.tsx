import React from 'react';
import { AppSidebar } from './AppSidebar';
import { Server } from 'lucide-react';
import { FloatingSetupGuide } from '../onboarding/FloatingSetupGuide';

import { ViewType } from '../../App';

interface AppShellProps {
    children: React.ReactNode;
    activeView: ViewType;
    onNavigate: (view: ViewType) => void;
    user: any;
    selectedWorkspace: string | null;
    activeRole: string | null;
    onSelectWorkspace: (id: string) => void;
    onOpenWorkspaceCreate: () => void;
    onLogout: () => void;
    healthStatus: string;
}

export function AppShell({
    children,
    activeView,
    onNavigate,
    user,
    selectedWorkspace,
    activeRole,
    onSelectWorkspace,
    onOpenWorkspaceCreate,
    onLogout,
    healthStatus
}: AppShellProps) {
    return (
        <div className="flex h-screen w-full bg-[#fbfcff] dark:bg-slate-950 font-sans overflow-hidden">
            <AppSidebar
                activeView={activeView}
                onNavigate={onNavigate}
                user={user}
                selectedWorkspace={selectedWorkspace}
                activeRole={activeRole}
                onSelectWorkspace={onSelectWorkspace}
                onOpenWorkspaceCreate={onOpenWorkspaceCreate}
                onLogout={onLogout}
            />

            <main className="flex-1 flex flex-col h-full overflow-hidden relative">
                {/* Optional Top Utility Bar (for mobile hamburger or just status) */}
                <header className="h-16 flex items-center justify-end px-6 border-b border-blue-100/50 dark:border-slate-800/50 bg-white/50 dark:bg-slate-950/50 backdrop-blur-sm shrink-0">
                    <div className="flex items-center gap-2">
                        <Server size={12} className="text-muted-foreground" />
                        <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">API Status: </span>
                        <span className={`text-xs font-bold uppercase tracking-wider ${healthStatus === 'ok' ? 'text-green-500' : 'text-red-500'}`}>
                            {healthStatus}
                        </span>
                    </div>
                </header>

                <div className="flex-1 overflow-x-hidden overflow-y-auto w-full h-full p-6 lg:p-10 relative">
                    <div className="max-w-[1200px] mx-auto w-full">
                        {children}
                    </div>
                </div>
            </main>
            <FloatingSetupGuide
                user={user}
                selectedWorkspace={selectedWorkspace}
                onNavigate={onNavigate}
            />
        </div>
    );
}
