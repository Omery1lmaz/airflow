import React from 'react';
import { Badge } from '@/components/ui/badge';
import { User, Mail, Shield, Building2 } from 'lucide-react';

interface ProfileViewProps {
    user: any;
    activeRole: string | null;
    selectedWorkspace: string | null;
}

export function ProfileView({ user, activeRole, selectedWorkspace }: ProfileViewProps) {
    const currentMembership = user?.memberships?.find(
        (m: any) => String(m.workspace.id) === selectedWorkspace
    );

    return (
        <div className="space-y-6 max-w-lg">
            <div className="flex items-center gap-4">
                <div className="h-16 w-16 rounded-full bg-gradient-to-br from-blue-500 to-blue-600 flex items-center justify-center text-white text-xl font-bold shadow-lg">
                    {(user?.username || '?')[0].toUpperCase()}
                </div>
                <div>
                    <h3 className="text-xl font-bold text-slate-800 dark:text-slate-200">
                        {user?.first_name && user?.last_name
                            ? `${user.first_name} ${user.last_name}`
                            : user?.username || 'Unknown User'}
                    </h3>
                    <p className="text-sm text-slate-500">{user?.email || user?.username}</p>
                </div>
            </div>

            <div className="grid gap-4">
                <InfoRow icon={User} label="Username" value={user?.username || '—'} />
                <InfoRow icon={Mail} label="Email" value={user?.email || user?.username || '—'} />
                <InfoRow icon={Shield} label="Current Role" value={
                    <Badge variant="outline" className={`capitalize ${activeRole === 'admin' ? 'border-blue-300 text-blue-700 bg-blue-50' : 'border-slate-300 text-slate-600'}`}>
                        {activeRole || 'Unknown'}
                    </Badge>
                } />
                <InfoRow icon={Building2} label="Workspace" value={currentMembership?.workspace?.name || `ID: ${selectedWorkspace}`} />
            </div>
        </div>
    );
}

function InfoRow({ icon: Icon, label, value }: { icon: any; label: string; value: React.ReactNode }) {
    return (
        <div className="flex items-center gap-4 p-3.5 bg-slate-50 dark:bg-slate-900/50 rounded-xl border border-slate-200 dark:border-slate-800">
            <Icon size={16} className="text-slate-400 shrink-0" />
            <div className="flex-1">
                <div className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider mb-0.5">{label}</div>
                <div className="text-sm font-medium text-slate-700 dark:text-slate-300">{typeof value === 'string' ? value : value}</div>
            </div>
        </div>
    );
}
