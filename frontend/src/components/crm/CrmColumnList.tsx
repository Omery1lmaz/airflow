import React, { ReactNode, useState } from 'react';
import { CrmPagination } from './CrmPagination';
import { crmApi, CrmFetchParams } from '../../api/crm';
import { useToast } from '@/components/ui/ToastProvider';
import { parseApiError } from '../../utils/errors';
import { Plus, Download, Clock, Upload } from 'lucide-react';
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";

interface CrmColumnListProps<T = any> {
    title: string;
    endpoint: 'contacts' | 'companies' | 'opportunities';
    icon: ReactNode;
    items: T[];
    currentParams: CrmFetchParams;
    emptyMessage: string;
    totalCount: number;
    offset: number;
    limit: number;
    loading?: boolean;
    error?: string | null;
    fetchedAt?: number | null;
    setOffset: (val: number) => void;
    renderCard: (item: T) => ReactNode;
    onAdd: () => void;
    onImport: () => void;
    activeRole?: string | null;
}

export function CrmColumnList<T>({
    title,
    endpoint,
    icon,
    items,
    currentParams,
    emptyMessage,
    totalCount,
    offset,
    limit,
    loading = false,
    error = null,
    fetchedAt = null,
    setOffset,
    renderCard,
    onAdd,
    onImport,
    activeRole,
}: CrmColumnListProps<T>) {
    const [isExporting, setIsExporting] = useState(false);
    const toast = useToast();

    const handleExport = async () => {
        setIsExporting(true);
        try {
            await crmApi.exportCsv(endpoint, currentParams);
            toast.success('Export started successfully');
        } catch (e: any) {
            const parsed = await parseApiError(e);
            toast.error(parsed.message);
        } finally {
            setIsExporting(false);
        }
    };

    return (
        <div className="flex flex-col h-full min-h-[600px] flex-1 min-w-0 bg-white dark:bg-slate-950 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden transition-all">
            <div className="px-6 py-4 border-b border-slate-100 dark:border-slate-800 bg-slate-50/30 sticky top-0 z-10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                <div className="flex items-center gap-3 overflow-hidden w-full sm:w-auto">
                    <div className="p-2.5 bg-blue-50 dark:bg-blue-950/30 rounded-xl text-blue-600 dark:text-blue-400 shadow-sm border border-blue-100/50 dark:border-blue-900/30 shrink-0">
                        {icon}
                    </div>
                    <div className="flex flex-col truncate">
                        <div className="flex items-center gap-2">
                            <h3 className="font-bold text-base tracking-tight text-slate-900 dark:text-white truncate">{title}</h3>
                            <Badge variant="secondary" className="h-5 px-1.5 text-[10px] bg-slate-100 text-slate-600 font-bold border-none transition-transform hover:scale-105">
                                {totalCount}
                            </Badge>
                        </div>
                        {fetchedAt && (
                            <div className="text-[10px] text-slate-400 flex items-center gap-1 font-medium mt-0.5">
                                <Clock size={10} />
                                Updated {Math.max(0, Math.floor((Date.now() - fetchedAt) / 1000))}s ago
                            </div>
                        )}
                    </div>
                </div>

                <div className="flex items-center gap-2 shrink-0 ml-auto sm:ml-0">
                    {activeRole !== 'viewer' && (
                        <>
                            <Button
                                variant="outline"
                                size="sm"
                                onClick={handleExport}
                                disabled={isExporting}
                                className="h-9 text-[11px] font-bold uppercase tracking-widest px-3 border-slate-200 hover:bg-slate-50 rounded-xl transition-all shadow-sm"
                            >
                                <Download size={14} className="mr-2 opacity-70" />
                                {isExporting ? 'Exporting' : 'Export'}
                            </Button>
                            <Button
                                variant="outline"
                                size="sm"
                                onClick={onImport}
                                className="h-9 text-[11px] font-bold uppercase tracking-widest px-3 border-slate-200 hover:bg-slate-50 rounded-xl transition-all shadow-sm"
                            >
                                <Upload size={14} className="mr-2 opacity-70" />
                                Import
                            </Button>
                            <Button
                                variant="default"
                                size="sm"
                                className="h-9 px-3 bg-blue-600 hover:bg-blue-700 text-[11px] font-bold uppercase tracking-widest rounded-xl shadow-lg shadow-blue-200 dark:shadow-none transition-all active:scale-95"
                                onClick={onAdd}
                            >
                                <Plus size={16} className="mr-1.5" /> New
                            </Button>
                        </>
                    )}
                </div>
            </div>

            <ScrollArea className="flex-1 overflow-auto">
                <div className="p-6">
                    {error && (
                        <div className="mb-6 p-4 rounded-xl bg-rose-50 border border-rose-100 text-rose-600 text-xs font-medium flex items-center gap-3 animate-in slide-in-from-top-2">
                            <AlertCircle size={16} className="shrink-0" />
                            {error}
                        </div>
                    )}

                    {loading && !fetchedAt ? (
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                            {[1, 2, 3, 4, 5, 6].map(i => (
                                <div key={i} className="h-32 w-full bg-slate-50 animate-pulse rounded-2xl border border-slate-100" />
                            ))}
                        </div>
                    ) : (
                        <>
                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 pb-12">
                                {items.map((item, idx) => (
                                    <div key={idx} className="w-full transition-all duration-300 hover:-translate-y-1">
                                        {renderCard(item)}
                                    </div>
                                ))}
                            </div>

                            {items.length === 0 && !error && (
                                <div className="flex flex-col items-center justify-center py-20 text-center animate-in fade-in zoom-in duration-500">
                                    <div className="p-6 bg-slate-50 dark:bg-slate-900 rounded-full mb-6">
                                        <div className="opacity-30">
                                            {React.cloneElement(icon as React.ReactElement, { size: 48 })}
                                        </div>
                                    </div>
                                    <h4 className="text-lg font-bold text-slate-800 dark:text-slate-200">No {title.toLowerCase()} found</h4>
                                    <p className="text-sm text-slate-500 dark:text-slate-400 italic max-w-xs mx-auto mt-2">
                                        {emptyMessage}
                                    </p>
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        className="mt-6 rounded-xl border-dashed border-slate-300 hover:border-blue-400 hover:text-blue-600 transition-all font-semibold"
                                        onClick={onAdd}
                                    >
                                        <Plus size={14} className="mr-2" />
                                        Create your first {title.replace(/s$/, '').toLowerCase()}
                                    </Button>
                                </div>
                            )}
                        </>
                    )}
                </div>
            </ScrollArea>

            <div className="mt-auto border-t border-slate-100 dark:border-slate-800 px-6 py-4 bg-slate-50/30">
                <CrmPagination
                    offset={offset}
                    limit={limit}
                    totalCount={totalCount}
                    setOffset={setOffset}
                />
            </div>
        </div>
    );
}

