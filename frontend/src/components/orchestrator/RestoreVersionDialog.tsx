import React from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { AlertCircle, RotateCcw } from 'lucide-react';

interface RestoreVersionDialogProps {
    isOpen: boolean;
    onClose: () => void;
    onConfirm: () => void;
    versionNumber: number | null;
}

export function RestoreVersionDialog({ isOpen, onClose, onConfirm, versionNumber }: RestoreVersionDialogProps) {
    return (
        <Dialog open={isOpen} onOpenChange={onClose}>
            <DialogContent className="sm:max-w-[425px]">
                <DialogHeader>
                    <DialogTitle className="flex items-center gap-2 text-amber-600">
                        <RotateCcw size={18} />
                        Restore Version {versionNumber}
                    </DialogTitle>
                    <DialogDescription className="pt-2">
                        Are you sure you want to restore <strong>Version {versionNumber}</strong>?
                    </DialogDescription>
                </DialogHeader>

                <div className="p-4 bg-amber-50 border border-amber-200 rounded-lg flex gap-3 text-sm text-amber-800">
                    <AlertCircle className="shrink-0 mt-0.5" size={16} />
                    <div>
                        This will overwrite the current draft with this version's configuration. 
                        <strong> Current unsaved changes will be lost.</strong>
                    </div>
                </div>

                <DialogFooter className="mt-4">
                    <Button variant="outline" onClick={onClose}>Cancel</Button>
                    <Button 
                        variant="default" 
                        onClick={() => {
                            onConfirm();
                            onClose();
                        }}
                        className="bg-amber-600 hover:bg-amber-700 text-white"
                    >
                        Restore as Draft
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
