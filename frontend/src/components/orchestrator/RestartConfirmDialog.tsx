import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogDescription,
    DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";

interface RestartConfirmDialogProps {
    isOpen: boolean;
    taskKey: string;
    taskName: string;
    cascade: boolean;
    downstreamSkippedCount: number;
    onConfirm: () => void;
    onCancel: () => void;
    onToggleCascade: () => void;
}

export function RestartConfirmDialog({
    isOpen,
    taskKey,
    taskName,
    cascade,
    downstreamSkippedCount,
    onConfirm,
    onCancel,
    onToggleCascade
}: RestartConfirmDialogProps) {
    if (!isOpen) return null;

    return (
        <Dialog open={isOpen} onOpenChange={(open) => !open && onCancel()}>
            <DialogContent className="sm:max-w-md">
                <DialogHeader>
                    <DialogTitle className="flex items-center gap-2 text-warning font-black tracking-tight mb-2">
                        <AlertTriangle size={20} className="text-amber-500" />
                        Restart Failed Task
                    </DialogTitle>
                    <DialogDescription className="text-base text-foreground mt-2">
                        You are about to restart <strong>{taskName}</strong>{' '}
                        (<code className="bg-muted px-1.5 py-0.5 rounded text-xs">{taskKey}</code>).
                    </DialogDescription>
                </DialogHeader>

                <div className="py-4 space-y-4">
                    <div className="flex items-start space-x-3 p-4 bg-muted/20 border rounded-lg">
                        <Checkbox
                            id="cascade"
                            checked={cascade}
                            onCheckedChange={onToggleCascade}
                            className="mt-1 border-primary/50 data-[state=checked]:bg-primary data-[state=checked]:text-primary-foreground"
                        />
                        <div className="grid gap-1.5 leading-none">
                            <Label
                                htmlFor="cascade"
                                className="text-sm font-semibold cursor-pointer leading-tight mb-1 block"
                            >
                                Cascade reset downstream tasks
                            </Label>

                            {cascade && downstreamSkippedCount > 0 && (
                                <p className="text-xs font-semibold text-amber-600 dark:text-amber-400 flex items-center gap-1.5 mt-2 bg-amber-50 dark:bg-amber-950/30 p-2 rounded border border-amber-200 dark:border-amber-900/50">
                                    <AlertTriangle size={14} />
                                    {downstreamSkippedCount} skipped downstream task(s) will be reset to pending.
                                </p>
                            )}
                            {cascade && downstreamSkippedCount === 0 && (
                                <p className="text-xs text-muted-foreground italic mt-1">
                                    No skipped downstream tasks to reset.
                                </p>
                            )}
                        </div>
                    </div>
                </div>

                <DialogFooter className="sm:justify-between items-center bg-muted/10 -mx-6 -mb-6 px-6 py-4 border-t">
                    <Button variant="ghost" onClick={onCancel}>
                        Cancel
                    </Button>
                    <Button
                        onClick={onConfirm}
                        className="bg-amber-500 hover:bg-amber-600 focus:ring-amber-500 text-white font-semibold"
                    >
                        <RotateCcw size={16} className="mr-2" />
                        Restart Task
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
