import React, { useState, useEffect, useCallback } from 'react';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
    History,
    RotateCcw,
    User,
    Calendar,
    Loader2,
    Database,
    FileSpreadsheet,
    Undo2
} from "lucide-react";
import axios from "axios";
import { useToast } from "@/components/ui/ToastProvider";

interface ImportBatch {
    id: number;
    entity_type: 'contact' | 'company' | 'opportunity';
    file_name: string;
    created_by_name: string;
    created_at: string;
    status: 'completed' | 'rolled_back';
    summary: {
        created: number;
        updated: number;
        failed: number;
    };
    failures: { row: number; error: string }[];
}

interface CrmImportHistoryProps {
    onRollbackSuccess: () => void;
}

export function CrmImportHistory({ onRollbackSuccess }: CrmImportHistoryProps) {
    const [batches, setBatches] = useState<ImportBatch[]>([]);
    const [isLoading, setIsLoading] = useState(false);
    const [isRollingBack, setIsRollingBack] = useState<number | null>(null);
    const toast = useToast();

    const fetchHistory = useCallback(async () => {
        setIsLoading(true);
        try {
            const res = await axios.get('http://localhost:8000/api/import-batches/');
            setBatches(res.data.results || res.data);
        } catch (error) {
            console.error('Failed to fetch import history', error);
            toast.error('Failed to load import history.');
        } finally {
            setIsLoading(false);
        }
    }, [toast]);

    useEffect(() => {
        fetchHistory();
    }, [fetchHistory]);

    const handleRollback = async (batchId: number, createdCount: number) => {
        if (!window.confirm(`This will delete ${createdCount} created records. Updated records will NOT be reverted. Continue?`)) {
            return;
        }

        setIsRollingBack(batchId);
        try {
            await axios.post(`http://localhost:8000/api/import-batches/${batchId}/rollback/`);
            toast.success(`Successfully deleted created records for batch #${batchId}.`);
            await fetchHistory();
            onRollbackSuccess();
        } catch (error: any) {
            console.error('Rollback failed', error);
            toast.error(error.response?.data?.error || 'An unexpected error occurred.');
        } finally {
            setIsRollingBack(null);
        }
    };

    return (
        <div className="flex flex-col h-full flex-1 min-w-0 bg-white dark:bg-slate-950 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden transition-all">
            <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 bg-slate-50/30 sticky top-0 z-10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div className="flex items-center gap-3 overflow-hidden w-full sm:w-auto">
                    <div className="p-2.5 bg-blue-50 dark:bg-blue-950/30 rounded-xl text-blue-600 dark:text-blue-400 shadow-sm border border-blue-100/50 dark:border-blue-900/30 shrink-0">
                        <History className="h-4 w-4" />
                    </div>
                    <div className="flex flex-col truncate">
                        <div className="flex items-center gap-2">
                            <h3 className="font-bold text-base tracking-tight text-slate-900 dark:text-white truncate">Import History</h3>
                            <Badge variant="secondary" className="h-5 px-1.5 text-[10px] bg-slate-100 text-slate-600 font-bold border-none transition-transform hover:scale-105">
                                {batches.length}
                            </Badge>
                        </div>
                        <div className="text-[10px] text-slate-400 flex items-center gap-1 font-medium mt-0.5">
                            Track and manage all CRM data import operations
                        </div>
                    </div>
                </div>

                <div className="flex items-center gap-2 shrink-0 ml-auto sm:ml-0">
                    <Button variant="outline" size="sm" onClick={fetchHistory} disabled={isLoading} className="h-9 text-[11px] font-bold uppercase tracking-widest px-3 border-slate-200 hover:bg-slate-50 rounded-xl transition-all shadow-sm">
                        <RotateCcw className={`h-3 w-3 mr-2 opacity-70 ${isLoading ? 'animate-spin' : ''}`} />
                        Refresh
                    </Button>
                </div>
            </div>

            <ScrollArea className="flex-1 overflow-auto">
                <div className="p-2 sm:p-6">
                    {isLoading && batches.length === 0 ? (
                        <div className="flex flex-col items-center justify-center p-20 space-y-4">
                            <Loader2 className="h-10 w-10 animate-spin text-blue-500" />
                            <p className="text-slate-500 font-medium">Loading import history...</p>
                        </div>
                    ) : batches.length === 0 ? (
                        <div className="flex flex-col items-center justify-center py-20 text-center animate-in fade-in zoom-in duration-500">
                            <div className="p-6 bg-slate-50 dark:bg-slate-900 rounded-full mb-6 relative">
                                <div className="absolute inset-0 border-2 border-dashed border-slate-200 dark:border-slate-800 rounded-full animate-[spin_10s_linear_infinite]" />
                                <Database className="h-10 w-10 text-slate-300 dark:text-slate-700" />
                            </div>
                            <h4 className="text-lg font-bold text-slate-800 dark:text-slate-200">No import records found</h4>
                            <p className="text-sm text-slate-500 dark:text-slate-400 italic max-w-xs mx-auto mt-2">
                                When you import data from CSV or Excel, the history will appear here.
                            </p>
                        </div>
                    ) : (
                        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-sm mx-2 sm:mx-0">
                            <Table>
                                <TableHeader className="bg-slate-50/50">
                                    <TableRow className="hover:bg-transparent border-slate-100">
                                        <TableHead className="w-[80px] font-bold text-slate-500 text-[11px] uppercase tracking-wider">ID</TableHead>
                                        <TableHead className="font-bold text-slate-500 text-[11px] uppercase tracking-wider">Export</TableHead>
                                        <TableHead className="font-bold text-slate-500 text-[11px] uppercase tracking-wider">Type</TableHead>
                                        <TableHead className="font-bold text-slate-500 text-[11px] uppercase tracking-wider">Status</TableHead>
                                        <TableHead className="font-bold text-slate-500 text-[11px] uppercase tracking-wider text-center">Outcome</TableHead>
                                        <TableHead className="font-bold text-slate-500 text-[11px] uppercase tracking-wider">Execution</TableHead>
                                        <TableHead className="text-right font-bold text-slate-500 text-[11px] uppercase tracking-wider">Actions</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {batches.map((batch) => (
                                        <TableRow key={batch.id} className="group border-slate-50 transition-colors hover:bg-slate-50/50">
                                            <TableCell className="font-mono text-xs text-slate-400">
                                                #{batch.id}
                                            </TableCell>
                                            <TableCell>
                                                <div className="flex items-center gap-2">
                                                    <div className="p-1.5 bg-green-50 rounded text-green-600">
                                                        <FileSpreadsheet size={16} />
                                                    </div>
                                                    <div className="flex flex-col">
                                                        <span className="text-sm font-semibold text-slate-800 truncate max-w-[180px]" title={batch.file_name}>
                                                            {batch.file_name}
                                                        </span>
                                                        <span className="text-[10px] text-slate-400 flex items-center gap-1 font-medium">
                                                            <User size={10} /> {batch.created_by_name}
                                                        </span>
                                                    </div>
                                                </div>
                                            </TableCell>
                                            <TableCell>
                                                <Badge variant="outline" className="capitalize text-[10px] font-bold border-blue-100 bg-blue-50/30 text-blue-600 hover:bg-blue-50/50">
                                                    {batch.entity_type}
                                                </Badge>
                                            </TableCell>
                                            <TableCell>
                                                <Badge
                                                    variant={batch.status === 'rolled_back' ? 'destructive' : 'default'}
                                                    className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 ${batch.status === 'completed' ? 'bg-emerald-500 hover:bg-emerald-600' : ''}`}
                                                >
                                                    {batch.status === 'rolled_back' ? 'Rolled Back' : 'Completed'}
                                                </Badge>
                                            </TableCell>
                                            <TableCell>
                                                <div className="flex items-center justify-center gap-3">
                                                    <div className="flex flex-col items-center">
                                                        <span className="text-xs font-bold text-emerald-600">{batch.summary.created}</span>
                                                        <span className="text-[9px] uppercase font-bold text-slate-400">Added</span>
                                                    </div>
                                                    <div className="flex flex-col items-center border-x border-slate-100 px-3">
                                                        <span className="text-xs font-bold text-blue-600">{batch.summary.updated}</span>
                                                        <span className="text-[9px] uppercase font-bold text-slate-400">Match</span>
                                                    </div>
                                                    <div className="flex flex-col items-center">
                                                        <span className={`text-xs font-bold ${batch.summary.failed > 0 ? 'text-rose-500' : 'text-slate-300'}`}>{batch.summary.failed}</span>
                                                        <span className="text-[9px] uppercase font-bold text-slate-400">Skip</span>
                                                    </div>
                                                </div>
                                            </TableCell>
                                            <TableCell>
                                                <div className="flex items-center gap-1.5 text-slate-500 whitespace-nowrap">
                                                    <Calendar className="h-3 w-3" />
                                                    <span className="text-xs font-medium">
                                                        {new Date(batch.created_at).toLocaleDateString()}
                                                    </span>
                                                </div>
                                            </TableCell>
                                            <TableCell className="text-right whitespace-nowrap">
                                                {batch.status === 'completed' && batch.summary.created > 0 && (
                                                    <Button
                                                        variant="outline"
                                                        size="sm"
                                                        className="h-8 text-[11px] font-bold text-slate-600 border-slate-200 hover:bg-rose-50 hover:text-rose-600 hover:border-rose-200 transition-all rounded-lg"
                                                        onClick={() => handleRollback(batch.id, batch.summary.created)}
                                                        disabled={isRollingBack === batch.id}
                                                    >
                                                        {isRollingBack === batch.id ? (
                                                            <Loader2 className="h-3 w-3 animate-spin mr-1.5" />
                                                        ) : (
                                                            <Undo2 className="h-3 w-3 mr-1.5" />
                                                        )}
                                                        Rollback
                                                    </Button>
                                                )}
                                            </TableCell>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                        </div>
                    )}
                </div>
            </ScrollArea>
        </div>
    );
}
