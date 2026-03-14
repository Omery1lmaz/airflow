import React from 'react';
import { render, screen, act, fireEvent } from '@testing-library/react';
import { vi } from 'vitest';
import { OrchestratorTab } from './OrchestratorTab';
import { ToastProvider, useToast } from '../ui/ToastProvider';
import * as useOrchestratorHook from '../../hooks/useOrchestrator';

// Mock the hook
vi.mock('../../hooks/useOrchestrator', () => ({
    useOrchestrator: vi.fn()
}));

// Mock DagViewer to avoid syntax errors rendering complicated graph logic in tests
vi.mock('./DagViewer', () => ({
    DagViewer: () => <div data-testid="dag-viewer-mock">Mocked DAG</div>
}));

const mockTriggerRun = vi.fn();
const mockCancelRun = vi.fn();
const mockToggleEvents = vi.fn();

describe('OrchestratorTab Smoke Test', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        (useOrchestratorHook.useOrchestrator as any).mockReturnValue({
            health: null,
            workflows: [
                { id: 'w1', title: 'Data Sync DAG', description: 'desc', status: 'published', task_definitions: [] }
            ],
            runs: [],
            loading: false,
            expandedRunId: null,
            runEvents: [],
            triggerRun: mockTriggerRun,
            cancelRun: mockCancelRun,
            toggleEvents: mockToggleEvents
        });
    });

    it('renders workflows list and shows empty placeholder on the right panel initially', () => {
        render(
            <ToastProvider>
                <OrchestratorTab token="fake-token" selectedWorkspace="1" activeRole="admin" subView="workflows" />
            </ToastProvider>
        );
        expect(screen.getByText('Data Sync DAG')).toBeInTheDocument();
        expect(screen.getByText('Select a Workflow')).toBeInTheDocument();
        expect(screen.queryByText('Run Pipeline')).not.toBeInTheDocument();
    });

    it('reveals detail panel and Run action when a workflow is clicked', async () => {
        render(
            <ToastProvider>
                <OrchestratorTab token="fake-token" selectedWorkspace="1" activeRole="admin" subView="workflows" />
            </ToastProvider>
        );

        const workflowCardTitle = screen.getByText('Data Sync DAG');
        await act(async () => {
            fireEvent.click(workflowCardTitle);
        });

        expect(screen.queryByText('Select a Workflow')).not.toBeInTheDocument();
        expect(screen.getByTestId('dag-viewer-mock')).toBeInTheDocument();

        const triggerBtn = screen.getByText('Run Pipeline');
        await act(async () => {
            fireEvent.click(triggerBtn);
        });

        expect(mockTriggerRun).toHaveBeenCalledWith('w1');
    });
});
