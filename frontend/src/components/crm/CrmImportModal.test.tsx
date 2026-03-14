import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { CrmImportModal } from './CrmImportModal';
import { crmApi } from '@/api/crm';

vi.mock('@/components/ui/ToastProvider', () => ({
    useToast: () => ({
        success: vi.fn(),
        error: vi.fn()
    })
}));

vi.mock('@/api/crm', () => ({
    crmApi: {
        importCsv: vi.fn()
    }
}));

// Mock ResizeObserver for Radix UI Dialog
global.ResizeObserver = class {
    observe() { }
    unobserve() { }
    disconnect() { }
};

describe('CrmImportModal', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it('enables Import button when a file is selected and calls importCsv on submit', async () => {
        const onSuccessMock = vi.fn();
        const onCloseMock = vi.fn();

        (crmApi.importCsv as any).mockResolvedValue({
            created: 5,
            updated: 0,
            failed: 0,
            failures: []
        });

        render(
            <CrmImportModal
                isOpen={true}
                onClose={onCloseMock}
                type="contacts"
                onSuccess={onSuccessMock}
            />
        );

        // Verify the modal is open by checking the title
        expect(screen.getByText('Import Contacts')).toBeDefined();

        // The "Start Import" button should be disabled initially
        const importBtn = screen.getByRole('button', { name: /Start Import/i });
        expect(importBtn).toHaveProperty('disabled', true);

        // Select a file
        const fileInput = screen.getByLabelText('CSV File Sequence');
        const testFile = new File(['email,first_name\ntest@test.com,Test'], 'test.csv', { type: 'text/csv' });
        fireEvent.change(fileInput, { target: { files: [testFile] } });

        // The "Start Import" button should now be enabled
        expect(importBtn).toHaveProperty('disabled', false);

        // Click the import button
        fireEvent.click(importBtn);

        // Verify that crmApi.importCsv was called
        await waitFor(() => {
            expect(crmApi.importCsv).toHaveBeenCalledTimes(1);
            expect(crmApi.importCsv).toHaveBeenCalledWith('contacts', testFile);
            expect(onSuccessMock).toHaveBeenCalledTimes(1);
        });
    });
});
