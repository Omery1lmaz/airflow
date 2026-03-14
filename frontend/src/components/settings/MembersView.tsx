import React from 'react';
import { UsersTab } from '../users/UsersTab';

interface MembersViewProps {
    activeRole: string | null;
}

export function MembersView({ activeRole }: MembersViewProps) {
    return (
        <div className="space-y-4">
            <p className="text-sm text-slate-500 leading-relaxed">
                Manage workspace members, invite new users, and assign roles.
            </p>
            <UsersTab activeRole={activeRole} />
        </div>
    );
}
