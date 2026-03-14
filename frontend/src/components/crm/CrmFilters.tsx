import React from 'react';
import { Search, ChevronUp, ChevronDown, ArrowUpDown, X } from 'lucide-react';
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { ProfileSelectBox, DropdownOption } from "@/components/ui/ProfileSelectBox";

interface CrmFiltersProps {
    searchInput: string;
    tier: '' | 'HOT' | 'WARM' | 'COLD';
    minScore: string;
    maxScore: string;
    ordering: string;
    onSearchChange: (val: string) => void;
    onTierChange: (val: '' | 'HOT' | 'WARM' | 'COLD') => void;
    onMinScoreChange: (val: string) => void;
    onMaxScoreChange: (val: string) => void;
    onToggleSort: (field: string) => void;
    onClearFilters: () => void;
}

export const CrmFilters: React.FC<CrmFiltersProps> = ({
    searchInput,
    tier,
    minScore,
    maxScore,
    ordering,
    onSearchChange,
    onTierChange,
    onMinScoreChange,
    onMaxScoreChange,
    onToggleSort,
    onClearFilters
}) => {
    const hasFilters = searchInput || tier || minScore || maxScore;

    return (
        <div className="flex flex-col sm:flex-row flex-wrap items-center gap-3 w-full bg-card p-2 rounded-md border shadow-sm">
            <div className="flex items-center flex-1 min-w-[200px] gap-2">
                <div className="relative flex-1">
                    <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
                    <Input
                        id="search"
                        type="text"
                        placeholder="Search... (⌘K)"
                        className="pl-8 h-8 text-xs bg-background"
                        value={searchInput}
                        onChange={(e) => onSearchChange(e.target.value)}
                    />
                </div>
            </div>

            <div className="flex items-center gap-2">
                <ProfileSelectBox
                    value={tier || 'DEFAULT'}
                    onValueChange={(val) => onTierChange(val as any)}
                    options={[
                        { label: 'All Tiers', value: 'DEFAULT' },
                        { label: 'HOT', value: 'HOT' },
                        { label: 'WARM', value: 'WARM' },
                        { label: 'COLD', value: 'COLD' },
                    ]}
                    placeholder="All Tiers"
                    buttonClassName="h-8 text-[11px] w-[110px]"
                />
            </div>

            <div className="flex items-center gap-2 border-x px-3">
                <Label className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground whitespace-nowrap">Score</Label>
                <Input
                    type="number"
                    className="w-14 h-8 text-xs px-2 bg-background tabular-nums"
                    placeholder="Min"
                    min="0" max="100"
                    value={minScore}
                    onChange={(e) => onMinScoreChange(e.target.value)}
                />
                <span className="text-[10px] text-muted-foreground font-medium">-</span>
                <Input
                    type="number"
                    className="w-14 h-8 text-xs px-2 bg-background tabular-nums"
                    placeholder="Max"
                    min="0" max="100"
                    value={maxScore}
                    onChange={(e) => onMaxScoreChange(e.target.value)}
                />
            </div>

            <div className="flex items-center gap-1.5">
                <Button
                    variant={ordering.includes('score') ? 'secondary' : 'ghost'}
                    size="sm"
                    className="h-8 text-xs px-2.5"
                    onClick={() => onToggleSort('score')}
                >
                    Score {ordering === '-score' ? <ChevronDown size={14} className="ml-1" /> : ordering === 'score' ? <ChevronUp size={14} className="ml-1" /> : <ArrowUpDown size={14} className="ml-1 opacity-50" />}
                </Button>
                <Button
                    variant={ordering.includes('display_name') ? 'secondary' : 'ghost'}
                    size="sm"
                    className="h-8 text-xs px-2.5"
                    onClick={() => onToggleSort('display_name')}
                >
                    Name {ordering === '-display_name' ? <ChevronDown size={14} className="ml-1" /> : ordering === 'display_name' ? <ChevronUp size={14} className="ml-1" /> : <ArrowUpDown size={14} className="ml-1 opacity-50" />}
                </Button>
            </div>

            {hasFilters && (
                <Button
                    variant="ghost"
                    size="sm"
                    className="h-8 px-2 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground hover:text-foreground"
                    onClick={onClearFilters}
                >
                    <X size={14} className="mr-1" />
                    Reset
                </Button>
            )}
        </div>
    );
};

