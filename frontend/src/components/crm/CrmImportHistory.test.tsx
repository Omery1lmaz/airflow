import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import React from 'react';
import { CrmImportHistory } from './CrmImportHistory';
import api from 'axios';

// Mock the api
vi.mock('axios', () => ({
    default: {
        get: vi.fn(),
        post: vi.fn(),
    }
}));

// Mock the toast hook with a stable object
const mockToast = {
    success: vi.fn(),
    error: vi.fn(),
};
vi.mock('@/components/ui/ToastProvider', () => ({
    useToast: () => mockToast,
}));

// Mock Radix UI Sheet to avoid transition issues
vi.mock('@/components/ui/sheet', () => ({
    Sheet: ({ children, open }: any) => open ? <div>{children}</div> : null,
    SheetContent: ({ children }: any) => <div>{children}</div>,
    SheetHeader: ({ children }: any) => <div>{children}</div>,
    SheetTitle: ({ children }: any) => <div>{children}</div>,
    SheetDescription: ({ children }: any) => <div>{children}</div>,
}));

// Mock ScrollArea and Separator
vi.mock('@/components/ui/scroll-area', () => ({
    ScrollArea: ({ children }: any) => <div>{children}</div>,
}));
vi.mock('@/components/ui/separator', () => ({
    Separator: () => <hr />,
}));

describe('CrmImportHistory', () => {
    const mockBatches = [
        {
            id: 1,
            entity_type: 'contact',
            file_name: 'test.csv',
            created_by_name: 'Admin',
            created_at: new Date().toISOString(),
            status: 'completed',
            summary: { created: 10, updated: 5, failed: 0 },
            failures: []
        }
    ];

    beforeEach(() => {
        vi.clearAllMocks();
    });

    it('renders history when open', async () => {
        (api.get as any).mockResolvedValue({ data: { results: mockBatches } });
        render(<CrmImportHistory isOpen={true} onClose={() => { }} onRollbackSuccess={() => { }} />);

        await waitFor(() => {
            expect(screen.getByText('Import History')).toBeInTheDocument();
            expect(screen.getByText('test.csv')).toBeInTheDocument();
            expect(screen.getByText('10')).toBeInTheDocument();
        });
    });

    it('triggers rollback when button is clicked', async () => {
        window.confirm = vi.fn().mockReturnValue(true);
        (api.post as any).mockResolvedValue({ data: { status: 'rolled_back' } });

        // Mock sequential GET calls: first return completed, then return rolled_back
        (api.get as any)
            .mockResolvedValueOnce({ data: { results: mockBatches } })
            .mockResolvedValueOnce({ data: { results: [{ ...mockBatches[0], status: 'rolled_back' }] } });

        render(<CrmImportHistory isOpen={true} onClose={() => { }} onRollbackSuccess={() => { }} />);

        await waitFor(() => screen.getByText('Rollback'));
        const rollbackBtn = screen.getByText('Rollback');
        fireEvent.click(rollbackBtn);

        await waitFor(() => {
            expect(api.post).toHaveBeenCalledWith('http://localhost:8000/api/import-batches/1/rollback/');
        });

        await waitFor(() => {
            expect(screen.getByText('Rolled Back')).toBeInTheDocument();
        });

        expect(screen.queryByText('Rollback')).not.toBeInTheDocument();
    });

    it('shows empty state when no batches', async () => {
        (api.get as any).mockResolvedValue({ data: { results: [] } });
        render(<CrmImportHistory isOpen={true} onClose={() => { }} onRollbackSuccess={() => { }} />);

        await waitFor(() => {
            expect(screen.getByText('No import records found')).toBeInTheDocument();
        });
    });
});
