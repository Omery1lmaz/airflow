import React, { useState, useEffect } from 'react';
import { usersApi, WorkspaceUser, CreateUserPayload } from '@/api/users';
import { Card, CardHeader, CardContent, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { useToast } from '@/components/ui/ToastProvider';
import { AlertCircle, CheckCircle2, MoreHorizontal, UserPlus, KeyRound, Ban, ShieldAlert } from 'lucide-react';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";

export function UsersTab({ activeRole }: { activeRole: string | null }) {
    const [users, setUsers] = useState<WorkspaceUser[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
    const [createPayload, setCreatePayload] = useState<CreateUserPayload>({ email: '', first_name: '', last_name: '', role: 'viewer' });
    const [newToken, setNewToken] = useState<string | null>(null);
    const toast = useToast();

    if (activeRole !== 'admin') {
        return (
            <div className="flex flex-col items-center justify-center p-12 text-center">
                <ShieldAlert className="w-16 h-16 text-muted-foreground mb-4 opacity-50" />
                <h2 className="text-xl font-bold">Admin Access Required</h2>
                <p className="text-muted-foreground mt-2 max-w-sm">
                    You do not have permission to view or manage users in this workspace.
                </p>
            </div>
        );
    }

    const loadUsers = async () => {
        setIsLoading(true);
        try {
            const data = await usersApi.fetchUsers();
            setUsers(data);
        } catch (error: any) {
            toast.error(error.response?.data?.error || "Failed to load users");
        } finally {
            setIsLoading(false);
        }
    };

    useEffect(() => {
        loadUsers();
    }, []);

    const handleCreateUser = async (e: React.FormEvent) => {
        e.preventDefault();
        try {
            const res = await usersApi.createUser(createPayload);
            toast.success("User created successfully");
            setNewToken(res.token);
            setCreatePayload({ email: '', first_name: '', last_name: '', role: 'viewer' });
            setIsCreateModalOpen(false);
            loadUsers();
            window.dispatchEvent(new Event('app:user_invited'));
        } catch (error: any) {
            toast.error(error.response?.data?.error || "Failed to create user");
        }
    };

    const handleRoleChange = async (userId: number, newRole: 'viewer' | 'operator' | 'admin', currentActive: boolean) => {
        try {
            await usersApi.changeRole(userId, newRole, currentActive);
            toast.success("Role updated");
            loadUsers();
        } catch (error: any) {
            toast.error(error.response?.data?.error || "Failed to update role");
        }
    };

    const handleDeactivate = async (userId: number) => {
        try {
            await usersApi.deactivateUser(userId);
            toast.success("User deactivated");
            loadUsers();
        } catch (error: any) {
            toast.error(error.response?.data?.error || "Failed to deactivate user");
        }
    };

    const handleReactivate = async (userId: number, currentRole: 'viewer' | 'operator' | 'admin') => {
        try {
            await usersApi.changeRole(userId, currentRole, true);
            toast.success("User reactivated");
            loadUsers();
        } catch (error: any) {
            toast.error(error.response?.data?.error || "Failed to reactivate user");
        }
    }

    const handleResetToken = async (userId: number) => {
        if (!confirm("Are you sure you want to reset this user's token? Their old token will be immediately invalidated.")) return;
        try {
            const res = await usersApi.resetToken(userId);
            toast.success("Token reset successfully");
            setNewToken(res.token);
        } catch (error: any) {
            toast.error(error.response?.data?.error || "Failed to reset token");
        }
    };

    return (
        <div className="space-y-6">
            <div className="flex justify-between items-center">
                <div>
                    <h2 className="text-2xl font-bold tracking-tight">Users</h2>
                    <p className="text-muted-foreground text-sm">Manage workspace members and their roles.</p>
                </div>
                <Button onClick={() => setIsCreateModalOpen(true)}>
                    <UserPlus className="mr-2 h-4 w-4" /> Invite User
                </Button>
            </div>

            <Card>
                <CardContent className="p-0">
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead>User</TableHead>
                                <TableHead>Role</TableHead>
                                <TableHead>Status</TableHead>
                                <TableHead className="text-right">Actions</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {isLoading ? (
                                <TableRow>
                                    <TableCell colSpan={4} className="text-center py-8 text-muted-foreground">Loading users...</TableCell>
                                </TableRow>
                            ) : users.length === 0 ? (
                                <TableRow>
                                    <TableCell colSpan={4} className="text-center py-8 text-muted-foreground">No users found.</TableCell>
                                </TableRow>
                            ) : (
                                users.map((u) => (
                                    <TableRow key={u.id}>
                                        <TableCell>
                                            <div className="font-medium">{u.user.first_name || u.user.last_name ? `${u.user.first_name} ${u.user.last_name}` : u.user.email}</div>
                                            <div className="text-xs text-muted-foreground">{u.user.email}</div>
                                        </TableCell>
                                        <TableCell>
                                            <Select
                                                value={u.role}
                                                onValueChange={(val: any) => handleRoleChange(u.id, val, u.is_active)}
                                            >
                                                <SelectTrigger className="w-[130px] h-8">
                                                    <SelectValue />
                                                </SelectTrigger>
                                                <SelectContent>
                                                    <SelectItem value="viewer">Viewer</SelectItem>
                                                    <SelectItem value="operator">Operator</SelectItem>
                                                    <SelectItem value="admin">Admin</SelectItem>
                                                </SelectContent>
                                            </Select>
                                        </TableCell>
                                        <TableCell>
                                            {u.is_active ?
                                                <Badge variant="outline" className="bg-emerald-500/10 text-emerald-600 border-emerald-500/20">Active</Badge>
                                                :
                                                <Badge variant="outline" className="bg-red-500/10 text-red-600 border-red-500/20">Inactive</Badge>
                                            }
                                        </TableCell>
                                        <TableCell className="text-right space-x-2">
                                            <Button variant="outline" size="sm" onClick={() => handleResetToken(u.id)} title="Reset Token">
                                                <KeyRound className="h-4 w-4 text-muted-foreground" />
                                            </Button>
                                            {u.is_active ? (
                                                <Button variant="outline" size="sm" onClick={() => handleDeactivate(u.id)} title="Deactivate" className="text-red-500 hover:text-red-600">
                                                    <Ban className="h-4 w-4" />
                                                </Button>
                                            ) : (
                                                <Button variant="outline" size="sm" onClick={() => handleReactivate(u.id, u.role)} title="Reactivate" className="text-emerald-500 hover:text-emerald-600">
                                                    <CheckCircle2 className="h-4 w-4" />
                                                </Button>
                                            )}
                                        </TableCell>
                                    </TableRow>
                                ))
                            )}
                        </TableBody>
                    </Table>
                </CardContent>
            </Card>

            <Dialog open={isCreateModalOpen} onOpenChange={setIsCreateModalOpen}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Invite User</DialogTitle>
                        <DialogDescription>
                            Add a new user to this workspace. They will be immediately active.
                        </DialogDescription>
                    </DialogHeader>
                    <form onSubmit={handleCreateUser} className="space-y-4">
                        <div className="space-y-2">
                            <Label>Email *</Label>
                            <Input required type="email" value={createPayload.email} onChange={e => setCreatePayload({ ...createPayload, email: e.target.value })} />
                        </div>
                        <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-2">
                                <Label>First Name</Label>
                                <Input value={createPayload.first_name} onChange={e => setCreatePayload({ ...createPayload, first_name: e.target.value })} />
                            </div>
                            <div className="space-y-2">
                                <Label>Last Name</Label>
                                <Input value={createPayload.last_name} onChange={e => setCreatePayload({ ...createPayload, last_name: e.target.value })} />
                            </div>
                        </div>
                        <div className="space-y-2">
                            <Label>Role</Label>
                            <Select value={createPayload.role} onValueChange={(val: any) => setCreatePayload({ ...createPayload, role: val })}>
                                <SelectTrigger>
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="viewer">Viewer</SelectItem>
                                    <SelectItem value="operator">Operator</SelectItem>
                                    <SelectItem value="admin">Admin</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>
                        <DialogFooter>
                            <Button type="button" variant="outline" onClick={() => setIsCreateModalOpen(false)}>Cancel</Button>
                            <Button type="submit">Invite</Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            <Dialog open={!!newToken} onOpenChange={() => setNewToken(null)}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle className="flex items-center gap-2">
                            <CheckCircle2 className="text-emerald-500 h-5 w-5" />
                            Token Generated
                        </DialogTitle>
                        <DialogDescription>
                            Please copy this token and provide it to the user. It will not be shown again.
                        </DialogDescription>
                    </DialogHeader>
                    <div className="p-4 bg-muted font-mono text-sm break-all rounded-md border mt-2">
                        {newToken}
                    </div>
                    <DialogFooter>
                        <Button onClick={() => {
                            navigator.clipboard.writeText(newToken || '');
                            toast.success("Token copied to clipboard");
                            setNewToken(null);
                        }}>Copy & Close</Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
}
