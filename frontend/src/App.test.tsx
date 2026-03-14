import React from 'react';
import { render, screen } from '@testing-library/react';
import { vi } from 'vitest';
import App from './App';
import { ToastProvider } from './components/ui/ToastProvider';

// Mock the child tabs and hooks since we only want to test App's composition root and Auth rendering
vi.mock('./components/orchestrator/OrchestratorTab', () => ({
    OrchestratorTab: () => <div data-testid="orchestrator-tab">Orchestrator Content</div>
}));
vi.mock('./components/crm/CrmTab', () => ({
    CrmTab: () => <div data-testid="crm-tab">CRM Content</div>
}));
vi.mock('./hooks/useCrmUrlState', () => ({
    useCrmUrlState: () => [{}, {}]
}));

describe('App Composition Root', () => {
    beforeEach(() => {
        localStorage.clear();
        vi.clearAllMocks();
    });

    it('renders the login screen when no token exists in localStorage', () => {
        render(
            <ToastProvider>
                <App />
            </ToastProvider>
        );
        expect(screen.getByText('Welcome back')).toBeInTheDocument();
        expect(screen.getByText('Sign In')).toBeInTheDocument();
        expect(screen.queryByTestId('orchestrator-tab')).toBeNull();
    });

    it('renders the Orchestrator tab by default when authenticated', () => {
        localStorage.setItem('token', 'fake-token');
        localStorage.setItem('workspaceId', '1');

        render(
            <ToastProvider>
                <App />
            </ToastProvider>
        );

        expect(screen.queryByText('Welcome back')).toBeNull();
        expect(screen.getByTestId('orchestrator-tab')).toBeInTheDocument();
        expect(screen.queryByTestId('crm-tab')).toBeNull();
    });

});
