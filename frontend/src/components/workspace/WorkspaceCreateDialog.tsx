import React, { useState } from 'react';
import axios from 'axios';
import { Building2, Sparkles } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from '@/components/ui/ToastProvider';

interface WorkspaceCreateDialogProps {
    isOpen: boolean;
    onClose: () => void;
    onSuccess: (workspaceId: string) => void;
    token: string | null;
}

export function WorkspaceCreateDialog({ isOpen, onClose, onSuccess, token }: WorkspaceCreateDialogProps) {
    const [name, setName] = useState('');
    const [loading, setLoading] = useState(false);
    const toast = useToast();

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!name.trim()) return;

        setLoading(true);
        try {
            const res = await axios.post('http://localhost:8000/api/workspaces/', { name: name.trim() }, {
                headers: { Authorization: `Token ${token}` }
            });
            toast.success('Workspace created successfully');
            onSuccess(String(res.data.id));
            onClose();
            setName('');
        } catch (err: any) {
            toast.error(err.response?.data?.error || err.response?.data?.detail || 'Failed to create workspace');
            console.error(err);
        } finally {
            setLoading(false);
        }
    };

    return (
        <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
            <DialogContent className="sm:max-w-[440px] p-0 overflow-hidden rounded-2xl border-slate-200">
                {/* Header with gradient accent */}
                <div className="bg-gradient-to-br from-blue-600 to-blue-600 px-6 pt-6 pb-5">
                    <div className="flex items-center gap-3">
                        <div className="h-10 w-10 rounded-xl bg-white/20 backdrop-blur flex items-center justify-center">
                            <Building2 className="text-white" size={20} />
                        </div>
                        <div>
                            <DialogHeader className="space-y-0.5 text-left">
                                <DialogTitle className="text-white text-lg font-bold">New Workspace</DialogTitle>
                                <DialogDescription className="text-blue-200 text-sm">
                                    Create an isolated environment for your team.
                                </DialogDescription>
                            </DialogHeader>
                        </div>
                    </div>
                </div>

                {/* Form body */}
                <form onSubmit={handleSubmit} className="p-6 space-y-5">
                    <div className="space-y-2">
                        <Label htmlFor="ws-name" className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                            Workspace Name
                        </Label>
                        <Input
                            id="ws-name"
                            value={name}
                            onChange={(e) => setName(e.target.value)}
                            placeholder="e.g. Production, Staging, Team Alpha"
                            required
                            autoFocus
                            className="h-11 text-sm border-slate-200 focus:ring-2 focus:ring-blue-500/20 focus:border-blue-400 rounded-xl"
                        />
                        <p className="text-[11px] text-slate-400">
                            Each workspace has its own data, workflows, and member access controls.
                        </p>
                    </div>

                    <DialogFooter className="flex gap-2 pt-1">
                        <Button
                            type="button"
                            variant="outline"
                            onClick={onClose}
                            disabled={loading}
                            className="flex-1 h-10 rounded-xl border-slate-200"
                        >
                            Cancel
                        </Button>
                        <Button
                            type="submit"
                            disabled={loading || !name.trim()}
                            className="flex-1 h-10 rounded-xl bg-blue-600 hover:bg-blue-700 text-white"
                        >
                            {loading ? (
                                'Creating...'
                            ) : (
                                <>
                                    <Sparkles size={14} className="mr-1.5" />
                                    Create Workspace
                                </>
                            )}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}
