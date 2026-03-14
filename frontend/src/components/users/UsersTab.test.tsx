import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { UsersTab } from './UsersTab';
import { usersApi } from '@/api/users';
import userEvent from '@testing-library/user-event';
import { ToastProvider } from '@/components/ui/ToastProvider';

vi.mock('@/api/users', () => ({
    usersApi: {
        fetchUsers: vi.fn(),
        createUser: vi.fn(),
        changeRole: vi.fn(),
        deactivateUser: vi.fn(),
        resetToken: vi.fn(),
    }
}));

const renderWithToast = (ui: React.ReactElement) => {
    return render(
        <ToastProvider>
            {ui}
        </ToastProvider>
    );
};

describe('UsersTab', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it('renders admin restricted view for non-admins', () => {
        renderWithToast(<UsersTab activeRole="viewer" />);
        expect(screen.getByText('Admin Access Required')).toBeInTheDocument();
    });

    it('renders user list for admins', async () => {
        (usersApi.fetchUsers as any).mockResolvedValue([
            {
                id: 1,
                user: { id: 1, email: 'admin@test.com', first_name: 'Admin', last_name: 'User' },
                role: 'admin',
                is_active: true
            },
            {
                id: 2,
                user: { id: 2, email: 'viewer@test.com', first_name: '', last_name: '' },
                role: 'viewer',
                is_active: false
            }
        ]);

        renderWithToast(<UsersTab activeRole="admin" />);

        await waitFor(() => {
            expect(screen.getByText('Admin User')).toBeInTheDocument();
            expect(screen.getByText('admin@test.com')).toBeInTheDocument();
            expect(screen.getAllByText('viewer@test.com').length).toBeGreaterThan(0);
            expect(screen.getByText('Active')).toBeInTheDocument();
            expect(screen.getByText('Inactive')).toBeInTheDocument();
        });
    });

    it('opens invite modal', async () => {
        (usersApi.fetchUsers as any).mockResolvedValue([]);
        renderWithToast(<UsersTab activeRole="admin" />);

        await waitFor(() => {
            expect(screen.getByText('Invite User')).toBeInTheDocument();
        });

        const user = userEvent.setup();
        await user.click(screen.getByText('Invite User'));

        await waitFor(() => {
            expect(screen.getByText('Invite User', { selector: 'h2' })).toBeInTheDocument(); // Modal title
        });
    });
});
