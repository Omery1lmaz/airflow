import React, { useState } from 'react';
import { Save, User, Building2, Briefcase } from 'lucide-react';
import { crmApi } from '../../api/crm';
import { useToast } from '@/components/ui/ToastProvider';
import { parseApiError } from '../../utils/errors';
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogDescription,
    DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ProfileSelectBox } from "@/components/ui/ProfileSelectBox";
import { Separator } from "@/components/ui/separator";

interface CrmCreatePanelProps {
    isOpen: boolean;
    onClose: () => void;
    onSuccess: () => void;
    type: 'contact' | 'company' | 'opportunity' | null;
    workspaceId: string | null;
    activeRole?: string | null;
}

export const CrmCreatePanel = ({
    isOpen,
    onClose,
    onSuccess,
    type,
    workspaceId,
    activeRole
}: CrmCreatePanelProps) => {
    const [loading, setLoading] = useState(false);
    const [formData, setFormData] = useState<any>({});
    const [companies, setCompanies] = useState<any[]>([]);
    const [contacts, setContacts] = useState<any[]>([]);
    const toast = useToast();

    React.useEffect(() => {
        if (isOpen && type) {
            setFormData({});

            // Fetch potential relations if opportunity
            if (type === 'opportunity' || type === 'contact') {
                crmApi.fetchList('companies', { limit: '100', bypassCache: true })
                    .then(res => setCompanies(res.data))
                    .catch(e => console.error("Failed to fetch companies for dropdown", e));
            }
            if (type === 'opportunity') {
                crmApi.fetchList('contacts', { limit: '100', bypassCache: true })
                    .then(res => setContacts(res.data))
                    .catch(e => console.error("Failed to fetch contacts for dropdown", e));
            }
        }
    }, [isOpen, type]);

    if (!type) return null;

    const title = type.charAt(0).toUpperCase() + type.slice(1);
    const icon = type === 'contact' ? <User size={18} /> : type === 'company' ? <Building2 size={18} /> : <Briefcase size={18} />;

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);
        try {
            const data = { ...formData, workspace: workspaceId };
            await crmApi.create(type === 'contact' ? 'contacts' : type === 'company' ? 'companies' : 'opportunities', data);
            toast.success(`${title} created successfully`);
            setFormData({});
            onSuccess();
            onClose();
        } catch (err: any) {
            const parsed = await parseApiError(err);
            toast.error(parsed.message);
        } finally {
            setLoading(false);
        }
    };

    const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const { name, value } = e.target;
        setFormData((prev: any) => ({ ...prev, [name]: value }));
    };

    const handleSelectChange = (name: string, value: string) => {
        setFormData((prev: any) => ({ ...prev, [name]: value }));
    };

    return (
        <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
            <DialogContent className="sm:max-w-[425px] overflow-hidden">
                <DialogHeader className="space-y-3 pb-4">
                    <div className="flex items-center gap-3">
                        <div className="p-2.5 bg-primary/10 rounded-xl text-primary ring-1 ring-primary/20">
                            {icon}
                        </div>
                        <div>
                            <DialogTitle className="text-xl font-bold tracking-tight">Create {title}</DialogTitle>
                            <DialogDescription className="text-xs font-medium text-muted-foreground uppercase tracking-widest">
                                New CRM record
                            </DialogDescription>
                        </div>
                    </div>
                </DialogHeader>

                <Separator className="bg-border/50" />

                <form onSubmit={handleSubmit} className="space-y-5 py-4">
                    <div className="space-y-4">
                        {type === 'contact' && (
                            <>
                                <div className="grid grid-cols-2 gap-4">
                                    <div className="space-y-2">
                                        <Label htmlFor="first_name">First Name</Label>
                                        <Input id="first_name" name="first_name" required onChange={handleInputChange} placeholder="John" />
                                    </div>
                                    <div className="space-y-2">
                                        <Label htmlFor="last_name">Last Name</Label>
                                        <Input id="last_name" name="last_name" required onChange={handleInputChange} placeholder="Doe" />
                                    </div>
                                </div>
                                <div className="space-y-2">
                                    <Label htmlFor="email">Email</Label>
                                    <Input id="email" type="email" name="email" required onChange={handleInputChange} placeholder="john@example.com" />
                                </div>
                                <div className="grid grid-cols-2 gap-4">
                                    <div className="space-y-2">
                                        <Label htmlFor="title">Job Title</Label>
                                        <Input id="title" name="title" placeholder="e.g. CEO" onChange={handleInputChange} />
                                    </div>
                                    <div className="space-y-2">
                                        <Label htmlFor="company">Company</Label>
                                        <ProfileSelectBox
                                            value={formData.company || ''}
                                            onValueChange={(val) => handleSelectChange('company', val)}
                                            options={companies.map(c => ({ label: c.name, value: String(c.id) }))}
                                            placeholder="Select Company"
                                        />
                                    </div>
                                </div>
                            </>
                        )}

                        {type === 'company' && (
                            <>
                                <div className="space-y-2">
                                    <Label htmlFor="name">Company Name</Label>
                                    <Input id="name" name="name" required onChange={handleInputChange} placeholder="Acme Inc." />
                                </div>
                                <div className="space-y-2">
                                    <Label htmlFor="domain">Domain</Label>
                                    <Input id="domain" name="domain" placeholder="example.com" onChange={handleInputChange} />
                                </div>
                                <div className="grid grid-cols-2 gap-4">
                                    <div className="space-y-2">
                                        <Label htmlFor="industry">Industry</Label>
                                        <Input id="industry" name="industry" placeholder="e.g. SaaS" onChange={handleInputChange} />
                                    </div>
                                    <div className="space-y-2">
                                        <Label htmlFor="employee_count">Employees</Label>
                                        <Input id="employee_count" type="number" name="employee_count" onChange={handleInputChange} placeholder="100" />
                                    </div>
                                </div>
                            </>
                        )}

                        {type === 'opportunity' && (
                            <>
                                <>
                                    <div className="space-y-2">
                                        <Label htmlFor="title">Deal Title</Label>
                                        <Input id="title" name="title" required onChange={handleInputChange} placeholder="Enterprise License" />
                                    </div>
                                    <div className="grid grid-cols-2 gap-4">
                                        <div className="space-y-2">
                                            <Label htmlFor="value">Value ($)</Label>
                                            <Input id="value" type="number" name="value" required onChange={handleInputChange} placeholder="5000" />
                                        </div>
                                        <div className="space-y-2">
                                            <Label htmlFor="stage">Stage</Label>
                                            <ProfileSelectBox
                                                value={formData.stage || ''}
                                                onValueChange={(val) => handleSelectChange('stage', val)}
                                                options={[
                                                    { label: 'Lead', value: 'lead' },
                                                    { label: 'Qualified', value: 'qualified' },
                                                    { label: 'Proposal', value: 'proposal' },
                                                    { label: 'Negotiation', value: 'negotiation' },
                                                    { label: 'Closed Won', value: 'closed_won' },
                                                    { label: 'Closed Lost', value: 'closed_lost' },
                                                ]}
                                                placeholder="Select Stage"
                                            />
                                        </div>
                                    </div>
                                    <div className="grid grid-cols-2 gap-4">
                                        <div className="space-y-2">
                                            <Label htmlFor="company">Company</Label>
                                            <ProfileSelectBox
                                                value={formData.company || ''}
                                                onValueChange={(val) => handleSelectChange('company', val)}
                                                options={companies.map(c => ({ label: c.name, value: String(c.id) }))}
                                                placeholder="Select Company"
                                            />
                                        </div>
                                        <div className="space-y-2">
                                            <Label htmlFor="contact">Contact</Label>
                                            <ProfileSelectBox
                                                value={formData.contact || ''}
                                                onValueChange={(val) => handleSelectChange('contact', val)}
                                                options={contacts.map(c => ({ label: c.full_name, value: String(c.id) }))}
                                                placeholder="Select Contact"
                                            />
                                        </div>
                                    </div>
                                    <div className="space-y-2">
                                        <Label htmlFor="close_date">Close Date</Label>
                                        <Input id="close_date" type="date" name="close_date" onChange={handleInputChange} />
                                    </div>
                                </>
                            </>
                        )}
                    </div>

                    <DialogFooter className="pt-4">
                        <Button
                            type="button"
                            variant="outline"
                            onClick={onClose}
                            className="flex-1"
                        >
                            Cancel
                        </Button>
                        {activeRole !== 'viewer' && (
                            <Button
                                type="submit"
                                disabled={loading}
                                className="flex-[2] gap-2 font-bold"
                            >
                                <Save size={16} />
                                {loading ? 'Creating...' : `Create ${title}`}
                            </Button>
                        )}
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
};

