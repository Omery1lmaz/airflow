import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from "@/components/ui/button";

interface CrmPaginationProps {
    offset: number;
    limit: number;
    totalCount: number;
    setOffset: (val: number) => void;
}

export const CrmPagination: React.FC<CrmPaginationProps> = ({ offset, limit, totalCount, setOffset }) => {
    if (totalCount <= limit) return null;

    const currentPage = Math.floor(offset / limit) + 1;
    const totalPages = Math.ceil(totalCount / limit);

    return (
        <div className="flex items-center justify-between gap-2 px-1 py-4 border-t border-border mt-auto bg-card/50 backdrop-blur-sm sticky bottom-0">
            <Button
                variant="outline"
                size="sm"
                className="h-8 w-8 p-0"
                disabled={offset === 0}
                onClick={() => setOffset(Math.max(0, offset - limit))}
                title="Previous page"
            >
                <ChevronLeft size={16} />
            </Button>

            <div className="flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground whitespace-nowrap">
                <span className="text-foreground">{offset + 1}–{Math.min(offset + limit, totalCount)}</span>
                <span className="opacity-50">/</span>
                <span>{totalCount}</span>
            </div>

            <Button
                variant="outline"
                size="sm"
                className="h-8 w-8 p-0"
                disabled={offset + limit >= totalCount}
                onClick={() => setOffset(offset + limit)}
                title="Next page"
            >
                <ChevronRight size={16} />
            </Button>
        </div>
    );
};

