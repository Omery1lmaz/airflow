import { useState, useCallback, useEffect } from 'react';
import axios from 'axios';
import { useToast } from '../components/ui/ToastProvider';
import { parseApiError } from '../utils/errors';

const API_BASE = 'http://localhost:8000/api';

export interface HealthResponse {
    status: string;
    version: string;
}

export interface TaskDefinition {
    id: string;
    task_key: string;
    name: string;
    description: string;
    dependencies: string[];
}

export interface Workflow {
    id: string;
    title: string;
    description: string;
    status: string;
    schedule_type?: string;
    cron_expression?: string | null;
    is_paused?: boolean;
    next_run_at?: string | null;
    last_run_at?: string | null;
    source_type?: string | null;
    source_description?: string | null;
    source_config?: any;
    task_definitions?: TaskDefinition[];
    latest_version_number?: number;
    last_published_at?: string | null;
    last_published_by_name?: string | null;
    has_unpublished_changes?: boolean;
}

export interface WorkflowVersion {
    id: number;
    version_number: number;
    snapshot: any;
    published_by?: number;
    published_by_name?: string | null;
    published_at: string;
    task_count: number;
    summary_text?: string | null;
}

export interface TaskOutputItem {
    id: number;
    kind: 'stdout' | 'stderr' | 'json' | 'metric';
    content: string;
    created_at: string;
}

export interface TaskRun {
    id: string;
    status: string;
    task_definition: TaskDefinition;
    log_text: string | null;
    exit_code: number | null;
    attempt: number;
    error_reason: string | null;
    duration?: number | null;
    outputs?: TaskOutputItem[];
}

export interface WorkflowRun {
    id: string;
    status: string;
    trigger_type?: string;
    created_at: string;
    workflow: string;
    duration?: number | null;
    total_tasks?: number;
    success_tasks?: number;
    failed_tasks?: number;
    skipped_tasks?: number;
    actor_name?: string;
    source_type?: string | null;
    source_description?: string | null;
    total_input_records?: number;
    total_output_records?: number;
    task_runs: TaskRun[];
    snapshots?: any[];
}

export interface RunEvent {
    id: number;
    event_type: string;
    message: string;
    source: string;
    created_at: string;
}

export function useOrchestrator(token: string | null, selectedWorkspace: string | null) {
    const toast = useToast();
    const [health, setHealth] = useState<HealthResponse | null>(null);
    const [workflows, setWorkflows] = useState<Workflow[]>([]);
    const [runs, setRuns] = useState<WorkflowRun[]>([]);
    const [loading, setLoading] = useState(true);
    const [expandedRunId, setExpandedRunId] = useState<string | null>(null);
    const [runEvents, setRunEvents] = useState<RunEvent[]>([]);

    const fetchState = useCallback(async () => {
        try {
            const hRes = await axios.get(`${API_BASE}/health/`);
            setHealth(hRes.data);

            const wRes = await axios.get(`${API_BASE}/workflows/`);
            setWorkflows(wRes.data.results || wRes.data);

            const rRes = await axios.get(`${API_BASE}/workflow-runs/`);
            setRuns(rRes.data.results || rRes.data);
        } catch (error) {
            console.error('Error fetching state', error);
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        if (!token || !selectedWorkspace) return;
        fetchState();
        const interval = setInterval(fetchState, 5000);
        return () => clearInterval(interval);
    }, [token, selectedWorkspace, fetchState]);

    const fetchEvents = useCallback(async (runId: string) => {
        try {
            const res = await axios.get(`${API_BASE}/workflow-runs/${runId}/events/`);
            setRunEvents(res.data);
        } catch (e) {
            console.error('Failed to fetch events', e);
            parseApiError(e).then(parsed => toast.error(`Events failed: ${parsed.message}`));
        }
    }, [toast]);

    useEffect(() => {
        if (expandedRunId) {
            fetchEvents(expandedRunId);
            const interval = setInterval(() => fetchEvents(expandedRunId), 3000);
            return () => clearInterval(interval);
        }
    }, [expandedRunId, fetchEvents]);

    const triggerRun = async (workflowId: string) => {
        try {
            await axios.post(`${API_BASE}/workflow-runs/`, { workflow: workflowId });
            fetchState();
            toast.success('Workflow triggered.');
        } catch (e) {
            console.error('Trigger failed', e);
            parseApiError(e).then(parsed => toast.error(`Trigger failed: ${parsed.message}`));
        }
    };

    const cancelRun = async (runId: string) => {
        try {
            await axios.post(`${API_BASE}/workflow-runs/${runId}/cancel/`);
            fetchState();
            toast.info('Workflow cancelled.');
        } catch (e) {
            console.error('Cancel failed', e);
            parseApiError(e).then(parsed => toast.error(`Cancel failed: ${parsed.message}`));
        }
    };

    const toggleEvents = (runId: string) => {
        if (expandedRunId === runId) {
            setExpandedRunId(null);
            setRunEvents([]);
        } else {
            setExpandedRunId(runId);
        }
    };

    const updateWorkflowSchedule = async (workflowId: string, scheduleData: { schedule_type: string, cron_expression?: string | null, is_paused: boolean }) => {
        try {
            await axios.patch(`${API_BASE}/workflows/${workflowId}/`, scheduleData);
            fetchState();
            toast.success('Workflow schedule updated.');
        } catch (e) {
            console.error('Update schedule failed', e);
            parseApiError(e).then(parsed => toast.error(`Update schedule failed: ${parsed.message}`));
        }
    };

    const restartTask = async (taskRunId: string, cascade: boolean = true) => {
        try {
            await axios.post(`${API_BASE}/task-runs/${taskRunId}/restart/?cascade=${cascade}`);
            fetchState();
            if (expandedRunId) fetchEvents(expandedRunId);
            toast.success('Task restart queued.');
        } catch (e) {
            console.error('Restart failed', e);
            parseApiError(e).then(parsed => toast.error(`Restart failed: ${parsed.message}`));
        }
    };

    const restartAllFailed = async (runId: string, cascade: boolean = true) => {
        try {
            const resp = await axios.post(`${API_BASE}/workflow-runs/${runId}/restart_failed/?cascade=${cascade}`);
            fetchState();
            if (expandedRunId) fetchEvents(expandedRunId);
            const data = resp.data;
            toast.success(`${data.restarted_count} failed task(s) restarted.`);
        } catch (e) {
            console.error('Restart all failed', e);
            parseApiError(e).then(parsed => toast.error(`Restart failed: ${parsed.message}`));
        }
    };

    const createWorkflow = async (payload: any) => {
        try {
            await axios.post(`${API_BASE}/workflows/`, payload);
            fetchState();
            toast.success('Workflow created successfully.');
            return true;
        } catch (e) {
            console.error('Create workflow failed', e);
            parseApiError(e).then(parsed => toast.error(`Create failed: ${parsed.message}`));
            return false;
        }
    };

    const updateWorkflow = async (id: string, payload: any, action?: 'draft' | 'publish') => {
        try {
            await axios.patch(`${API_BASE}/workflows/${id}/`, payload);
            if (action === 'publish') {
                await axios.post(`${API_BASE}/workflows/${id}/publish/`);
            }
            fetchState();
            toast.success(action === 'publish' ? 'Workflow published successfully.' : 'Workflow updated successfully.');
            return true;
        } catch (e) {
            console.error('Update workflow failed', e);
            parseApiError(e).then(parsed => toast.error(`Update failed: ${parsed.message}`));
            return false;
        }
    };

    const deleteWorkflow = async (id: string) => {
        try {
            await axios.delete(`${API_BASE}/workflows/${id}/`);
            fetchState();
            toast.success('Workflow deleted successfully.');
            return true;
        } catch (e) {
            console.error('Delete workflow failed', e);
            parseApiError(e).then(parsed => toast.error(`Delete failed: ${parsed.message}`));
            return false;
        }
    };

    const publishWorkflow = async (id: string) => {
        try {
            await axios.post(`${API_BASE}/workflows/${id}/publish/`);
            fetchState();
            toast.success('Workflow published.');
            return true;
        } catch (e) {
            console.error('Publish workflow failed', e);
            parseApiError(e).then(parsed => toast.error(`Publish failed: ${parsed.message}`));
            return false;
        }
    };

    const archiveWorkflow = async (id: string) => {
        try {
            await axios.post(`${API_BASE}/workflows/${id}/archive/`);
            fetchState();
            toast.success('Workflow archived.');
            return true;
        } catch (e) {
            console.error('Archive workflow failed', e);
            parseApiError(e).then(parsed => toast.error(`Archive failed: ${parsed.message}`));
            return false;
        }
    };

    const unarchiveWorkflow = async (id: string) => {
        try {
            await axios.post(`${API_BASE}/workflows/${id}/unarchive/`);
            fetchState();
            toast.success('Workflow restored to draft.');
            return true;
        } catch (e) {
            console.error('Unarchive workflow failed', e);
            parseApiError(e).then(parsed => toast.error(`Unarchive failed: ${parsed.message}`));
            return false;
        }
    };

    const duplicateWorkflow = async (id: string) => {
        try {
            const resp = await axios.post(`${API_BASE}/workflows/${id}/duplicate/`);
            fetchState();
            toast.success('Workflow duplicated.');
            return resp.data;
        } catch (e) {
            console.error('Duplicate workflow failed', e);
            parseApiError(e).then(parsed => toast.error(`Duplicate failed: ${parsed.message}`));
            return null;
        }
    };

    const fetchVersions = async (id: string): Promise<WorkflowVersion[]> => {
        try {
            const resp = await axios.get(`${API_BASE}/workflows/${id}/versions/`);
            return resp.data;
        } catch (e) {
            console.error('Fetch versions failed', e);
            parseApiError(e).then(parsed => toast.error(`Fetch versions failed: ${parsed.message}`));
            return [];
        }
    };

    const restoreVersion = async (workflowId: string, versionNumber: number) => {
        try {
            await axios.post(`${API_BASE}/workflows/${workflowId}/restore/`, { version_number: versionNumber });
            fetchState();
            toast.success(`Workflow restored to version ${versionNumber} (Draft).`);
            return true;
        } catch (e) {
            console.error('Restore version failed', e);
            parseApiError(e).then(parsed => toast.error(`Restore failed: ${parsed.message}`));
            return false;
        }
    };

    return {
        health,
        workflows,
        runs,
        loading,
        expandedRunId,
        runEvents,
        fetchState,
        triggerRun,
        cancelRun,
        toggleEvents,
        restartTask,
        restartAllFailed,
        updateWorkflowSchedule,
        createWorkflow,
        updateWorkflow,
        deleteWorkflow,
        publishWorkflow,
        archiveWorkflow,
        unarchiveWorkflow,
        duplicateWorkflow,
        fetchVersions,
        restoreVersion
    };
}
