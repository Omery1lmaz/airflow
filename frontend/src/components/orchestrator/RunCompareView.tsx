import React, { useMemo, useState } from 'react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

interface TaskSnapshotData {
    task_run_id: number;
    task_name: string;
    status: string;
    attempt: number;
    error_reason: string | null;
    output_count: number;
}

interface SnapshotData {
    workflow_run_id: number;
    workflow_run_status: string;
    task_count: number;
    tasks: Record<string, TaskSnapshotData>;
}

interface Snapshot {
    id: number;
    snapshot_type: string;
    data: SnapshotData;
    created_at: string;
    actor_name: string | null;
}

interface SnapshotPair {
    pre: Snapshot;
    post: Snapshot;
    label: string;
}

interface RunCompareViewProps {
    snapshots: Snapshot[];
    onClose: () => void;
}

const STATUS_COLORS: Record<string, string> = {
    success: '#22c55e',
    failed: '#ef4444',
    running: '#3b82f6',
    queued: '#f59e0b',
    pending: '#94a3b8',
    skipped: '#6b7280',
};

export default function RunCompareView({ snapshots, onClose }: RunCompareViewProps) {
    // Build all available pre/post pairs (sorted newest-first)
    const pairs = useMemo<SnapshotPair[]>(() => {
        const sorted = [...snapshots].sort(
            (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
        );
        const posts = sorted.filter(s => s.snapshot_type === 'post_restart');
        const pres = sorted.filter(s => s.snapshot_type === 'pre_restart');

        const result: SnapshotPair[] = [];
        for (const post of posts) {
            // Find the closest pre_restart that was created just before this post
            const matchingPre = pres.find(
                p => new Date(p.created_at).getTime() <= new Date(post.created_at).getTime()
            );
            if (matchingPre) {
                const ts = new Date(post.created_at).toLocaleString();
                const actor = post.actor_name ? ` by ${post.actor_name}` : '';
                result.push({
                    pre: matchingPre,
                    post,
                    label: `${ts}${actor}`,
                });
            }
        }
        return result;
    }, [snapshots]);

    const [selectedIndex, setSelectedIndex] = useState(0);

    if (pairs.length === 0) {
        return (
            <div className="bg-muted/10 border rounded-md p-4 mt-4">
                <div className="flex items-center justify-between mb-4 border-b pb-2">
                    <h3 className="font-semibold tracking-tight">Run Comparison</h3>
                    <Button variant="ghost" size="sm" onClick={onClose}>Close</Button>
                </div>
                <div className="text-sm text-muted-foreground italic py-4 text-center">No restart snapshots available for comparison.</div>
            </div>
        );
    }

    const { pre, post } = pairs[selectedIndex] || pairs[0];

    const allTaskKeys = Array.from(
        new Set([...Object.keys(pre.data.tasks), ...Object.keys(post.data.tasks)])
    ).sort();

    return (
        <div className="bg-background border rounded-lg shadow-sm mt-4 p-4">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b pb-4 mb-4">
                <h3 className="font-semibold tracking-tight">Run Comparison — Before/After Restart</h3>

                <div className="flex items-center gap-4">
                    {pairs.length > 1 && (
                        <Select
                            value={String(selectedIndex)}
                            onValueChange={v => setSelectedIndex(Number(v))}
                        >
                            <SelectTrigger className="w-[300px] h-8 text-xs">
                                <SelectValue placeholder="Select comparison point" />
                            </SelectTrigger>
                            <SelectContent>
                                {pairs.map((pair, idx) => (
                                    <SelectItem key={pair.post.id} value={String(idx)} className="text-xs">
                                        {idx === 0 ? <span className="font-bold mr-1">(Latest)</span> : ''}{pair.label}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    )}

                    <span className="text-xs text-muted-foreground font-medium">
                        {pairs.length === 1 && (
                            <>
                                {pre.actor_name && <span>by {pre.actor_name} · </span>}
                                {new Date(post.created_at).toLocaleString()}
                            </>
                        )}
                    </span>
                    <Button variant="ghost" size="sm" onClick={onClose} className="h-8">Close</Button>
                </div>
            </div>

            <div className="flex items-center gap-2 mb-4 text-sm bg-muted/20 p-2 rounded-md border">
                <span>Workflow:</span>
                <strong style={{ color: STATUS_COLORS[pre.data.workflow_run_status] || 'inherit' }} className="uppercase text-[11px] bg-background px-1.5 py-0.5 rounded border shadow-sm">
                    {pre.data.workflow_run_status}
                </strong>
                <span className="text-muted-foreground">→</span>
                <strong style={{ color: STATUS_COLORS[post.data.workflow_run_status] || 'inherit' }} className="uppercase text-[11px] bg-background px-1.5 py-0.5 rounded border shadow-sm">
                    {post.data.workflow_run_status}
                </strong>

                <span className="ml-auto text-xs font-mono text-muted-foreground">
                    Pair {selectedIndex + 1} of {pairs.length}
                </span>
            </div>

            <div className="rounded-md border overflow-hidden">
                <table className="w-full text-sm">
                    <thead className="bg-muted/50 border-b">
                        <tr>
                            <th>Task</th>
                            <th>Status (Before)</th>
                            <th>Status (After)</th>
                            <th>Attempt</th>
                            <th>Error</th>
                            <th>Outputs</th>
                        </tr>
                    </thead>
                    <tbody>
                        {allTaskKeys.map(key => {
                            const before = pre.data.tasks[key];
                            const after = post.data.tasks[key];
                            const changed = before?.status !== after?.status
                                || before?.attempt !== after?.attempt
                                || before?.output_count !== after?.output_count;

                            return (
                                <tr key={key} className={`border-b last:border-0 transition-colors ${changed ? 'bg-amber-50/30 dark:bg-amber-950/20' : 'hover:bg-muted/30'}`}>
                                    <td className="p-3">
                                        <strong className="font-mono text-xs">{key}</strong>
                                        <br />
                                        <span className="text-xs text-muted-foreground">{before?.task_name || after?.task_name}</span>
                                    </td>
                                    <td className="p-3">
                                        <Badge variant="outline" style={{ borderColor: STATUS_COLORS[before?.status] || '#666', color: STATUS_COLORS[before?.status] || '#666' }} className="text-[10px] uppercase font-mono">
                                            {before?.status || '—'}
                                        </Badge>
                                    </td>
                                    <td className="p-3">
                                        <Badge variant="outline" style={{ borderColor: STATUS_COLORS[after?.status] || '#666', color: STATUS_COLORS[after?.status] || '#666' }} className="text-[10px] uppercase font-mono">
                                            {after?.status || '—'}
                                        </Badge>
                                    </td>
                                    <td className={`p-3 text-xs font-mono font-medium ${before?.attempt !== after?.attempt ? 'text-amber-600 dark:text-amber-400' : 'text-muted-foreground'}`}>
                                        {before?.attempt ?? '—'} <span className="text-muted-foreground mx-1">→</span> {after?.attempt ?? '—'}
                                    </td>
                                    <td className="p-3">
                                        {after?.error_reason
                                            ? <span className="text-destructive text-xs break-words" title={after.error_reason}>{after.error_reason.split('\n')[0].substring(0, 40)}{after.error_reason.length > 40 ? '...' : ''}</span>
                                            : <span className="text-muted-foreground text-xs">—</span>}
                                    </td>
                                    <td className={`p-3 text-xs font-mono font-medium ${before?.output_count !== after?.output_count ? 'text-amber-600 dark:text-amber-400' : 'text-muted-foreground'}`}>
                                        {before?.output_count ?? 0} <span className="text-muted-foreground mx-1">→</span> {after?.output_count ?? 0}
                                    </td>
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
            </div>
        </div>
    );
}
