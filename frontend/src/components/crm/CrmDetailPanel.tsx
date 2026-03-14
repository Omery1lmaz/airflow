import React, { useState, useEffect } from 'react';
import { Loader, User, Building2, Briefcase, Mail, Phone, Globe, BriefcaseIcon, DollarSign, Calendar, Target, Edit, Save, X } from 'lucide-react';
import { ScoreBadge } from './ScoreBadge';
import {
    Sheet,
    SheetContent,
    SheetHeader,
    SheetTitle,
    SheetDescription,
} from "@/components/ui/sheet";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ProfileSelectBox, DropdownOption } from "@/components/ui/ProfileSelectBox";
import { crmApi } from '../../api/crm';
import { useToast } from '@/components/ui/ToastProvider';
import { parseApiError } from '../../utils/errors';

interface CrmDetailPanelProps {
    type: 'contact' | 'company' | 'opportunity';
    entity: any;
    loading: boolean;
    error: string | null;
    onClose: () => void;
    onSuccess?: () => void;
    activeRole?: string | null;
}

export const CrmDetailPanel = ({
    type,
    entity,
    loading,
    error,
    onClose,
    onSuccess,
    activeRole,
}: CrmDetailPanelProps) => {
    const isOpen = !!entity || loading || !!error;
    const toast = useToast();

    const [isEditing, setIsEditing] = useState(false);
    const [formData, setFormData] = useState<any>({});
    const [saving, setSaving] = useState(false);

    // For relations when editing
    const [companies, setCompanies] = useState<any[]>([]);
    const [contacts, setContacts] = useState<any[]>([]);

    useEffect(() => {
        if (entity) {
            setFormData(entity);
            setIsEditing(false);
        }
    }, [entity]);

    useEffect(() => {
        if (isEditing && type === 'opportunity') {
            crmApi.fetchList('companies', { limit: '100', bypassCache: true })
                .then(res => setCompanies(res.data))
                .catch(e => console.error(e));
            crmApi.fetchList('contacts', { limit: '100', bypassCache: true })
                .then(res => setContacts(res.data))
                .catch(e => console.error(e));
        }
    }, [isEditing, type]);

    const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const { name, value } = e.target;
        setFormData((prev: any) => ({ ...prev, [name]: value }));
    };

    const handleSelectChange = (name: string, value: string) => {
        setFormData((prev: any) => ({ ...prev, [name]: value }));
    };

    const handleSave = async () => {
        if (!entity) return;
        setSaving(true);
        try {
            const endpoint = type === 'contact' ? 'contacts' : type === 'company' ? 'companies' : 'opportunities';
            await crmApi.update(endpoint, entity.id, formData);
            toast.success(`${type.charAt(0).toUpperCase() + type.slice(1)} updated successfully`);
            setIsEditing(false);
            if (onSuccess) onSuccess();
        } catch (err: any) {
            const parsed = await parseApiError(err);
            toast.error(parsed.message);
        } finally {
            setSaving(false);
        }
    };

    let titleStr = '...';
    let icon = <Target size={18} />;

    if (entity) {
        if (type === 'contact') {
            titleStr = entity.full_name;
            icon = <User size={18} />;
        } else if (type === 'company') {
            titleStr = entity.name;
            icon = <Building2 size={18} />;
        } else {
            titleStr = entity.title;
            icon = <Briefcase size={18} />;
        }
    }

    return (
        <Sheet open={isOpen} onOpenChange={(open) => !open && onClose()}>
            <SheetContent className="sm:max-w-md p-0 overflow-hidden flex flex-col">
                <SheetHeader className="p-6 bg-muted/30 pb-4">
                    <div className="flex items-center gap-3">
                        <div className={`p-2.5 rounded-xl ring-1 shadow-sm ${type === 'contact' ? 'bg-blue-500/10 text-blue-600 ring-blue-500/20' :
                            type === 'company' ? 'bg-orange-500/10 text-orange-600 ring-orange-500/20' :
                                'bg-green-500/10 text-green-600 ring-green-500/20'
                            }`}>
                            {icon}
                        </div>
                        <div className="flex-1 min-w-0">
                            <Badge variant="outline" className="mb-1 text-[10px] font-bold uppercase tracking-widest px-1.5 py-0">
                                {type}
                            </Badge>
                            <SheetTitle className="text-xl font-bold truncate leading-tight">
                                {titleStr}
                            </SheetTitle>
                        </div>
                        {entity && !loading && !error && activeRole !== 'viewer' && (
                            <div className="shrink-0 flex gap-2">
                                {isEditing ? (
                                    <>
                                        <Button size="icon" variant="outline" onClick={() => setIsEditing(false)} disabled={saving}>
                                            <X size={16} />
                                        </Button>
                                        <Button size="icon" onClick={handleSave} disabled={saving}>
                                            {saving ? <Loader size={16} className="animate-spin" /> : <Save size={16} />}
                                        </Button>
                                    </>
                                ) : (
                                    <Button size="icon" variant="outline" onClick={() => setIsEditing(true)}>
                                        <Edit size={16} />
                                    </Button>
                                )}
                            </div>
                        )}
                    </div>
                </SheetHeader>

                <Separator className="bg-border/50" />

                <ScrollArea className="flex-1">
                    {loading && (
                        <div className="flex flex-col items-center justify-center py-20 gap-3 text-muted-foreground animate-pulse">
                            <Loader size={24} className="animate-spin" />
                            <span className="text-xs font-medium uppercase tracking-widest">Loading details...</span>
                        </div>
                    )}

                    {error && (
                        <div className="p-8 text-center space-y-3">
                            <div className="mx-auto w-12 h-12 bg-destructive/10 rounded-full flex items-center justify-center text-destructive">
                                <Target size={24} />
                            </div>
                            <p className="text-sm font-medium text-destructive">{error}</p>
                        </div>
                    )}

                    {entity && (
                        <div className="p-6 space-y-8 pb-10">
                            <div className="flex items-center justify-between p-4 bg-muted/20 rounded-2xl border border-border/50">
                                <span className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Lead Score</span>
                                <ScoreBadge score={entity.score} />
                            </div>

                            <section className="space-y-4">
                                <h4 className="text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground/70">Information</h4>
                                <div className="grid gap-4 bg-background rounded-xl ring-1 ring-border/50 p-4 shadow-sm">
                                    {isEditing ? (
                                        <div className="space-y-4">
                                            {type === 'contact' && <>
                                                <div className="space-y-1"><label className="text-xs font-bold text-muted-foreground">First Name</label><Input name="first_name" value={formData.first_name || ''} onChange={handleInputChange} /></div>
                                                <div className="space-y-1"><label className="text-xs font-bold text-muted-foreground">Last Name</label><Input name="last_name" value={formData.last_name || ''} onChange={handleInputChange} /></div>
                                                <div className="space-y-1"><label className="text-xs font-bold text-muted-foreground">Email</label><Input name="email" value={formData.email || ''} onChange={handleInputChange} /></div>
                                                <div className="space-y-1"><label className="text-xs font-bold text-muted-foreground">Title</label><Input name="title" value={formData.title || ''} onChange={handleInputChange} /></div>
                                            </>}
                                            {type === 'company' && <>
                                                <div className="space-y-1"><label className="text-xs font-bold text-muted-foreground">Name</label><Input name="name" value={formData.name || ''} onChange={handleInputChange} /></div>
                                                <div className="space-y-1"><label className="text-xs font-bold text-muted-foreground">Domain</label><Input name="domain" value={formData.domain || ''} onChange={handleInputChange} /></div>
                                                <div className="space-y-1"><label className="text-xs font-bold text-muted-foreground">Industry</label><Input name="industry" value={formData.industry || ''} onChange={handleInputChange} /></div>
                                                <div className="space-y-1"><label className="text-xs font-bold text-muted-foreground">Employees</label><Input type="number" name="employee_count" value={formData.employee_count || ''} onChange={handleInputChange} /></div>
                                            </>}
                                            {type === 'opportunity' && <>
                                                <div className="space-y-1"><label className="text-xs font-bold text-muted-foreground">Title</label><Input name="title" value={formData.title || ''} onChange={handleInputChange} /></div>
                                                <div className="space-y-1"><label className="text-xs font-bold text-muted-foreground">Value</label><Input type="number" name="value" value={formData.value || ''} onChange={handleInputChange} /></div>
                                                <div className="space-y-1"><label className="text-xs font-bold text-muted-foreground">Stage</label>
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
                                                <div className="space-y-1"><label className="text-xs font-bold text-muted-foreground">Company</label>
                                                    <ProfileSelectBox
                                                        value={String(formData.company || '')}
                                                        onValueChange={(val) => handleSelectChange('company', val)}
                                                        options={companies.map(c => ({ label: c.name, value: String(c.id) }))}
                                                        placeholder="Select Company"
                                                    />
                                                </div>
                                                <div className="space-y-1"><label className="text-xs font-bold text-muted-foreground">Contact</label>
                                                    <ProfileSelectBox
                                                        value={String(formData.contact || '')}
                                                        onValueChange={(val) => handleSelectChange('contact', val)}
                                                        options={contacts.map(c => ({ label: c.full_name, value: String(c.id) }))}
                                                        placeholder="Select Contact"
                                                    />
                                                </div>
                                                <div className="space-y-1"><label className="text-xs font-bold text-muted-foreground">Close Date</label><Input type="date" name="close_date" value={formData.close_date || ''} onChange={handleInputChange} /></div>
                                            </>}
                                        </div>
                                    ) : (
                                        <>
                                            {type === 'contact' && <>
                                                <DetailField icon={<Mail size={14} />} label="Email" value={entity.email} />
                                                <DetailField icon={<BriefcaseIcon size={14} />} label="Job Title" value={entity.title} />
                                                <DetailField icon={<Building2 size={14} />} label="Company" value={entity.company_name} />
                                            </>}
                                            {type === 'company' && <>
                                                <DetailField icon={<Globe size={14} />} label="Domain" value={entity.domain} />
                                                <DetailField icon={<Target size={14} />} label="Industry" value={entity.industry} />
                                                <DetailField icon={<User size={14} />} label="Employees" value={entity.employee_count} />
                                                <DetailField icon={<DollarSign size={14} />} label="Revenue" value={entity.annual_revenue ? `$${Number(entity.annual_revenue).toLocaleString()}` : null} />
                                            </>}
                                            {type === 'opportunity' && <>
                                                <DetailField icon={<DollarSign size={14} />} label="Value" value={entity.value ? `$${Number(entity.value).toLocaleString()}` : null} />
                                                <DetailField icon={<Target size={14} />} label="Stage" value={entity.stage?.replace('_', ' ')} />
                                                <DetailField icon={<Building2 size={14} />} label="Company" value={entity.company_name} />
                                                <DetailField icon={<User size={14} />} label="Contact" value={entity.contact_name} />
                                                <DetailField icon={<Calendar size={14} />} label="Close Date" value={entity.close_date} />
                                            </>}
                                        </>
                                    )}
                                </div>
                            </section>

                            {type === 'contact' && (
                                <section className="space-y-4">
                                    <h4 className="text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground/70">Engagement (30d)</h4>
                                    <div className="grid grid-cols-2 gap-3">
                                        <StatCard label="Emails Sent" value={entity.email_count_30d} />
                                        <StatCard label="Opens" value={entity.open_count_30d} />
                                        <StatCard label="Replies" value={entity.reply_count_30d} />
                                        <StatCard label="Bounces" value={entity.bounce_count} color="text-destructive" />
                                    </div>
                                    <div className="flex items-center gap-2 px-1">
                                        <div className={`w-2 h-2 rounded-full ${entity.unsubscribed ? 'bg-destructive' : 'bg-emerald-500'}`} />
                                        <span className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                                            {entity.unsubscribed ? 'Unsubscribed' : 'Active Subscriber'}
                                        </span>
                                    </div>
                                </section>
                            )}
                        </div>
                    )}
                </ScrollArea>
            </SheetContent>
        </Sheet>
    );
};

const DetailField = ({ icon, label, value }: { icon: React.ReactNode, label: string, value: any }) => (
    <div className="flex items-start gap-3">
        <div className="mt-0.5 text-muted-foreground/60">{icon}</div>
        <div className="flex-1 min-w-0">
            <div className="text-[10px] font-bold text-muted-foreground/70 uppercase tracking-widest">{label}</div>
            <div className="text-sm font-semibold truncate">{value || '—'}</div>
        </div>
    </div>
);

const StatCard = ({ label, value, color }: { label: string, value: any, color?: string }) => (
    <div className="p-3 bg-muted/10 rounded-xl border border-border/30 hover:bg-muted/20 transition-colors">
        <div className="text-[9px] font-bold text-muted-foreground uppercase tracking-[0.15em] mb-1">{label}</div>
        <div className={`text-lg font-black tracking-tight ${color || 'text-foreground'}`}>{value ?? 0}</div>
    </div>
);

