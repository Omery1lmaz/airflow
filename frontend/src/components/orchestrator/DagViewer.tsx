import React, { useMemo } from 'react';
import {
    ReactFlow,
    Node,
    Edge,
    MarkerType,
    Handle,
    Position
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import dagre from 'dagre';
import { CheckCircle2, XCircle, Clock, Activity, AlertCircle } from 'lucide-react';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

import { TaskDefinition } from '../../hooks/useOrchestrator';

interface TaskRunMinimal {
    task_definition: { task_key: string };
    status: string;
}

interface DagViewerProps {
    tasks: TaskDefinition[];
    taskRuns?: TaskRunMinimal[];
}

const dagreGraph = new dagre.graphlib.Graph();
dagreGraph.setDefaultEdgeLabel(() => ({}));

const nodeWidth = 220;
const nodeHeight = 65;

// Custom Node Component to show status
const CustomNode = ({ data }: any) => {
    const status = data.status || 'pending';
    const isCompleted = status === 'success';
    const isFailed = status === 'failed';
    const isRunning = status === 'running';
    const isSkipped = status === 'skipped';

    return (
        <div className={twMerge(
            "p-3 w-[220px] rounded-xl border bg-white dark:bg-slate-900 shadow-[0_2px_10px_rgba(0,0,0,0.04)] flex flex-col gap-2 transition-all",
            isCompleted && "border-green-200 shadow-green-100",
            isFailed && "border-rose-200 shadow-rose-100",
            isRunning && "border-blue-200 shadow-blue-100",
            isSkipped && "border-slate-200 opacity-60",
            !isCompleted && !isFailed && !isRunning && !isSkipped && "border-slate-100 hover:border-slate-300"
        )}>
            <Handle type="target" position={Position.Top} className="opacity-0 w-0 h-0" />

            <div className="flex items-center gap-2">
                <div className={twMerge(
                    "w-6 h-6 rounded-md flex items-center justify-center shrink-0 border",
                    isCompleted && "bg-green-50 border-green-100 text-green-600",
                    isFailed && "bg-rose-50 border-rose-100 text-rose-600",
                    isRunning && "bg-blue-50 border-blue-100 text-blue-600",
                    (!isCompleted && !isFailed && !isRunning) && "bg-slate-50 border-slate-100 text-slate-400"
                )}>
                    {isCompleted && <CheckCircle2 size={12} strokeWidth={3} />}
                    {isFailed && <XCircle size={12} strokeWidth={3} />}
                    {isRunning && <Activity size={12} strokeWidth={3} className="animate-pulse" />}
                    {isSkipped && <AlertCircle size={12} strokeWidth={3} />}
                    {!isCompleted && !isFailed && !isRunning && !isSkipped && <Clock size={12} strokeWidth={3} />}
                </div>

                <div className="flex flex-col min-w-0">
                    <span className="text-[9px] uppercase tracking-wider font-bold text-slate-400">{data.task_key}</span>
                    <span className="text-xs font-semibold text-slate-700 dark:text-slate-200 truncate leading-tight">{data.name}</span>
                </div>
            </div>

            <Handle type="source" position={Position.Bottom} className="opacity-0 w-0 h-0" />
        </div>
    );
};

const nodeTypes = {
    custom: CustomNode,
};

const getLayoutedElements = (nodes: Node[], edges: Edge[], direction = 'TB') => {
    dagreGraph.setGraph({ rankdir: direction });

    nodes.forEach((node) => {
        dagreGraph.setNode(node.id, { width: nodeWidth, height: nodeHeight });
    });

    edges.forEach((edge) => {
        dagreGraph.setEdge(edge.source, edge.target);
    });

    dagre.layout(dagreGraph);

    let maxX = 0;
    let maxY = 0;

    const newNodes = nodes.map((node) => {
        const nodeWithPosition = dagreGraph.node(node.id);
        const x = nodeWithPosition.x - nodeWidth / 2;
        const y = nodeWithPosition.y - nodeHeight / 2;

        maxX = Math.max(maxX, nodeWithPosition.x + nodeWidth / 2);
        maxY = Math.max(maxY, nodeWithPosition.y + nodeHeight / 2);

        return {
            ...node,
            targetPosition: Position.Top,
            sourcePosition: Position.Bottom,
            position: { x, y }
        };
    });

    return { nodes: newNodes, edges, width: maxX, height: maxY };
};

export function DagViewer({ tasks, taskRuns = [] }: DagViewerProps) {
    const { nodes: layoutedNodes, edges: layoutedEdges, height } = useMemo(() => {
        if (!tasks || tasks.length === 0) return { nodes: [], edges: [], width: 0, height: 0 };

        // 1. Build initial nodes
        const initialNodes: Node[] = tasks.map(def => {
            const run = taskRuns.find(r => r.task_definition.task_key === def.task_key);
            return {
                id: def.task_key,
                type: 'custom',
                position: { x: 0, y: 0 }, // Assigned by dagre later
                data: {
                    task_key: def.task_key,
                    name: def.name,
                    status: run ? run.status : 'pending',
                }
            };
        });

        // 2. Build initial edges
        const initialEdges: Edge[] = [];
        tasks.forEach(def => {
            if (def.dependencies && def.dependencies.length > 0) {
                def.dependencies.forEach(dep => {
                    initialEdges.push({
                        id: `e-${dep}-${def.task_key}`,
                        source: dep,
                        target: def.task_key,
                        type: 'smoothstep',
                        animated: true,
                        markerEnd: {
                            type: MarkerType.ArrowClosed,
                            width: 20,
                            height: 20,
                            color: '#94a3b8',
                        },
                        style: {
                            strokeWidth: 2,
                            stroke: '#cbd5e1',
                        }
                    });
                });
            }
        });

        // 3. Layout the graph
        return getLayoutedElements(initialNodes, initialEdges);
    }, [tasks, taskRuns]);

    if (!tasks || tasks.length === 0) {
        return (
            <div className="w-full p-6 flex flex-col items-center justify-center bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl text-slate-500 italic text-sm">
                No tasks defined for this workflow. Graph cannot be rendered.
            </div>
        );
    }

    const containerHeight = Math.max(180, Math.min(600, height ? height + 100 : 400));

    return (
        <div
            style={{ width: '100%', height: `${containerHeight}px` }}
            className="w-full relative bg-white dark:bg-zinc-950 rounded-2xl"
        >
            <ReactFlow
                nodes={layoutedNodes}
                edges={layoutedEdges}
                nodeTypes={nodeTypes}
                fitView
                fitViewOptions={{ padding: 0.3 }}
                nodesDraggable={false}
                nodesConnectable={false}
                elementsSelectable={false}
                panOnDrag={false}
                panOnScroll={false}
                zoomOnScroll={false}
                zoomOnPinch={false}
                zoomOnDoubleClick={false}
                preventScrolling={false}
                proOptions={{ hideAttribution: true }}
            >
            </ReactFlow>
        </div>
    );
}
