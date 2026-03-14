import React from 'react';
import { Badge } from "@/components/ui/badge";
import { TrendingUp, TrendingDown, Info } from "lucide-react";

export interface ScoreReason {
    key: string;
    direction: 'positive' | 'negative';
    impact: number;
    summary: string;
}

export interface EntityScore {
    entity_type: string;
    id: number;
    display_name: string;
    score: number;
    tier: 'HOT' | 'WARM' | 'COLD';
    reasons: ScoreReason[];
}

const tierStyles = (tier: string) => {
    if (tier === 'HOT') return 'bg-destructive/10 text-destructive border-destructive/20 hover:bg-destructive/20';
    if (tier === 'WARM') return 'bg-yellow-500/10 text-yellow-600 border-yellow-500/20 hover:bg-yellow-500/20';
    return 'bg-blue-500/10 text-blue-600 border-blue-500/20 hover:bg-blue-500/20';
};

const tierIcon = (tier: string) => {
    if (tier === 'HOT') return '🔥';
    if (tier === 'WARM') return '✨';
    return '🧊';
};

export const ScoreBadge: React.FC<{ score: EntityScore | null }> = ({ score }) => {
    if (!score) return null;

    return (
        <div className="flex flex-col gap-1.5">
            <div className="flex items-center gap-1.5">
                <span className="text-xl font-black tracking-tighter tabular-nums leading-none">
                    {score.score}
                </span>
                <Badge variant="outline" className={`font-bold text-[9px] py-0 px-1.5 uppercase tracking-widest transition-colors ${tierStyles(score.tier)}`}>
                    <span className="mr-1 text-[8px]">{tierIcon(score.tier)}</span>
                    {score.tier}
                </Badge>
            </div>

            {score.reasons.length > 0 && (
                <div className="space-y-1 mt-0.5">
                    {score.reasons.map((r, i) => (
                        <div key={i} className="flex items-start gap-1.5 text-[9px] leading-tight">
                            <span className={`mt-0.5 shrink-0 px-1 rounded-sm font-bold tracking-tighter ${r.direction === 'positive' ? 'bg-emerald-500/10 text-emerald-600' : 'bg-destructive/10 text-destructive'
                                }`}>
                                {r.impact > 0 ? `+${r.impact}` : r.impact}
                            </span>
                            <span className="text-muted-foreground font-medium line-clamp-2">{r.summary}</span>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
};

