import React, { useState } from 'react';
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Upload, Download, AlertCircle, CheckCircle2 } from 'lucide-react';
import { crmApi } from '@/api/crm';
import { parseApiError } from '@/utils/errors';
import { useToast } from '@/components/ui/ToastProvider';

interface CrmImportModalProps {
    isOpen: boolean;
    onClose: () => void;
    type: 'contacts' | 'companies' | 'opportunities';
    onSuccess: () => void;
}

interface ImportReport {
    created: number;
    updated: number;
    failed: number;
    failures: { row: number; error: string }[];
}

const HEADER_INFO = {
    contacts: {
        required: 'email OR (first_name + last_name)',
        supported: 'email, first_name, last_name, title, company_name',
        template: 'email,first_name,last_name,title,company_name\nsarah.connor@cyberdyne.io,Sarah,Connor,Head of Security,Cyberdyne Systems\nneo@matrix.co,Thomas,Anderson,Lead Developer,MetaCorp\njane.smith@techcorp.io,Jane,Smith,CTO,TechCorp\nmanager@localshop.com,,Anonymous,Manager,Local Shop\njohn.doe@acme.com,John,Doe,CEO,Acme Corp'
    },
    companies: {
        required: 'name',
        supported: 'name, domain, industry, employees, annual_revenue',
        template: 'name,domain,industry,employees,annual_revenue\nCyberdyne Systems,cyberdyne.io,Defense,50000,1000000000\nMetaCorp,meta.co,Technology,15000,500000000\nTechCorp IO,techcorp.io,Software,50,500000\nGlobal Industries,,Manufacturing,10000,50000000\nNexus Solutions,nexus.net,Consulting,120,'
    },
    opportunities: {
        required: 'title, stage',
        supported: 'title, stage, value, close_date, company_name, contact_email',
        template: 'title,stage,value,close_date,company_name,contact_email\nEnterprise Security Rollout,prospecting,150000,2024-12-31,Cyberdyne Systems,\nQ3 Infrastructure Upgrade,qualification,75000,2024-09-30,MetaCorp,\nAnnual Software License,closed_won,12000,2024-01-15,TechCorp IO,\nGlobal Mfg Expansion,negotiation,500000,,Global Industries,\nConsulting Retainer,proposal,25000,2024-06-01,Nexus Solutions,\nSmall Renewal Pilot,prospecting,5000,2024-03-15,Acme Corp,'
    }
};

export const CrmImportModal: React.FC<CrmImportModalProps> = ({
    isOpen,
    onClose,
    type,
    onSuccess
}) => {
    const [file, setFile] = useState<File | null>(null);
    const [isUploading, setIsUploading] = useState(false);
    const [report, setReport] = useState<ImportReport | null>(null);
    const toast = useToast();

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files && e.target.files[0]) {
            setFile(e.target.files[0]);
            setReport(null);
        }
    };

    const handleDownloadTemplate = () => {
        const content = HEADER_INFO[type].template;
        const blob = new Blob([content], { type: 'text/csv' });
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${type}_import_template.csv`;
        a.click();
        window.URL.revokeObjectURL(url);
    };

    const handleUpload = async () => {
        if (!file) return;

        setIsUploading(true);
        setReport(null);
        try {
            const data = await crmApi.importCsv(type, file);

            setReport(data);
            if (data.failed === 0) {
                toast.success(`Successfully imported ${data.created + data.updated} records.`);
                onSuccess();
            } else {
                toast.error(`Imported ${data.created + data.updated} records, but ${data.failed} rows failed.`);
            }
        } catch (error: any) {
            const parsed = await parseApiError(error);
            // Handling 403 explicitly as requested
            if (error.response?.status === 403) {
                toast.error("You do not have permission to import records.");
            } else {
                toast.error(parsed.message || "An unexpected error occurred during import.");
            }
        } finally {
            setIsUploading(false);
        }
    };

    const info = HEADER_INFO[type];

    return (
        <Dialog open={isOpen} onOpenChange={onClose}>
            <DialogContent className="sm:max-w-[500px] sm:rounded-2xl">
                <DialogHeader>
                    <DialogTitle className="uppercase tracking-wide text-sm font-black text-slate-900">
                        Import {type.charAt(0).toUpperCase() + type.slice(1)}
                    </DialogTitle>
                </DialogHeader>

                <div className="grid gap-4 py-4">
                    <div className="space-y-3 bg-slate-50/50 p-4 rounded-xl border border-slate-100">
                        <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700">Payload Requirements</h4>
                        <div className="text-xs text-slate-600 space-y-1">
                            <p><span className="font-semibold text-slate-900">Required:</span> {info.required}</p>
                            <p><span className="font-semibold text-slate-900">Supported:</span> {info.supported}</p>
                        </div>
                        <Button variant="outline" size="sm" onClick={handleDownloadTemplate} className="h-8 rounded-lg mt-2 font-medium text-xs">
                            <Download className="mr-2 h-3 w-3" />
                            Download Sample Formats
                        </Button>
                    </div>

                    <div className="grid w-full items-center gap-2">
                        <Label htmlFor="csv-file" className="text-xs uppercase font-bold tracking-wider text-slate-700">CSV File Sequence</Label>
                        <Input 
                            id="csv-file" 
                            type="file" 
                            accept=".csv" 
                            onChange={handleFileChange} 
                            disabled={isUploading} 
                            className="rounded-xl file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100 text-sm h-12 py-2"
                        />
                    </div>

                    {report && (
                        <div className="space-y-3 mt-2">
                            <div className="flex gap-2 text-sm">
                                <div className="flex items-center text-green-600 bg-green-50 px-2 py-1 rounded">
                                    <CheckCircle2 className="h-4 w-4 mr-1" />
                                    Created: {report.created}
                                </div>
                                <div className="flex items-center text-blue-600 bg-blue-50 px-2 py-1 rounded">
                                    <CheckCircle2 className="h-4 w-4 mr-1" />
                                    Updated: {report.updated}
                                </div>
                                <div className="flex items-center text-red-600 bg-red-50 px-2 py-1 rounded">
                                    <AlertCircle className="h-4 w-4 mr-1" />
                                    Failed: {report.failed}
                                </div>
                            </div>

                            {report.failures.length > 0 && (
                                <div className="max-h-[150px] overflow-y-auto border rounded p-2 bg-slate-50">
                                    <h5 className="text-xs font-semibold mb-1">Top Failures:</h5>
                                    {report.failures.map((f, idx) => (
                                        <div key={idx} className="text-[10px] text-red-700 bg-red-50 mb-1 p-1 rounded border border-red-100">
                                            Row {f.row}: {f.error}
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    )}
                </div>

                <DialogFooter className="pt-2">
                    <Button variant="ghost" onClick={onClose} disabled={isUploading} className="rounded-xl font-semibold uppercase tracking-wide text-xs">
                        {report ? "Close" : "Cancel"}
                    </Button>
                    <Button 
                        onClick={handleUpload} 
                        disabled={!file || isUploading} 
                        className="bg-blue-600 hover:bg-blue-700 text-white rounded-xl shadow-md font-bold uppercase tracking-wider text-xs px-6"
                    >
                        {isUploading ? "Uploading..." : "Start Import"}
                        {!isUploading && <Upload className="ml-2 h-3 w-3" />}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
};
