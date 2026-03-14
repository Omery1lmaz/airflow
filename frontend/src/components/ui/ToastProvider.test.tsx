import React from 'react';
import { render, screen, act } from '@testing-library/react';
import { ToastProvider, useToast } from './ToastProvider';
import { Toaster } from './sonner';
import userEvent from '@testing-library/user-event';

// Dummy component to trigger toasts safely inside tree
function DummyAlerter() {
    const toast = useToast();
    return (
        <div>
            <button onClick={() => toast.success('Record saved!')}>Success</button>
            <button onClick={() => toast.error('Server error.')}>Error</button>
            <button onClick={() => toast.info('Update ready.')}>Info</button>
        </div>
    );
}

describe('ToastProvider UI Component', () => {
    it('mounts without causing tree breakage and allows triggering context', async () => {
        const user = userEvent.setup();

        render(
            <ToastProvider>
                <DummyAlerter />
                <Toaster />
            </ToastProvider>
        );

        // Intial state is empty
        expect(screen.queryByText('Record saved!')).toBeNull();

        // Fire success
        await user.click(screen.getByText('Success'));
        expect(await screen.findByText('Record saved!')).toBeInTheDocument();

        // Fire error
        await user.click(screen.getByText('Error'));
        expect(await screen.findByText('Server error.')).toBeInTheDocument();
    });
});
