import React, { useState, useEffect, useRef, useCallback } from 'react';
import axios from 'axios';
import { Users, Building2, Briefcase, RefreshCw, History } from 'lucide-react';

import { useCrmUrlState } from '../../hooks/useCrmUrlState';
import { CrmFilters } from './CrmFilters';
import { CrmColumnList } from './CrmColumnList';
import { ScoreBadge, EntityScore } from './ScoreBadge';
import { CrmDetailPanel } from './CrmDetailPanel';
import { useToast } from '@/components/ui/ToastProvider';
import { parseApiError } from '../../utils/errors';
import { crmApi, CrmFetchParams } from '../../api/crm';
import { CrmCreatePanel } from './CrmCreatePanel';
import { CrmImportModal } from './CrmImportModal';
import { CrmImportHistory } from './CrmImportHistory';

import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

interface CrmContact {
    id: number;
    full_name: string;
    email: string;
    title: string;
    company_name: string | null;
    score: EntityScore | null;
}

interface CrmCompany {
    id: number;
    name: string;
    domain: string;
    industry: string;
    score: EntityScore | null;
}

interface CrmOpportunity {
    id: number;
    title: string;
    value: string;
    stage: string;
    company_name: string | null;
    contact_name: string | null;
    score: EntityScore | null;
    deal_name: string;
    tier?: string;
}

interface CrmTabProps {
    token: string | null;
    selectedWorkspace: string | null;
    activeRole: string | null;
    subView: 'contacts' | 'companies' | 'opportunities' | 'imports';
}

export function CrmTab({ token, selectedWorkspace, activeRole, subView }: CrmTabProps) {
    const toast = useToast();

    // CRM state
    const [contacts, setContacts] = useState<CrmContact[]>([]);
    const [companies, setCompanies] = useState<CrmCompany[]>([]);
    const [opportunities, setOpportunities] = useState<CrmOpportunity[]>([]);

    const [crmFilters, crmActions] = useCrmUrlState();
    const crmLimit = 10;
    const [crmCounts, setCrmCounts] = useState({ contacts: 0, companies: 0, opportunities: 0 });

    const [contactsLoading, setContactsLoading] = useState(false);
    const [companiesLoading, setCompaniesLoading] = useState(false);
    const [opportunitiesLoading, setOpportunitiesLoading] = useState(false);

    const [contactsError, setContactsError] = useState<string | null>(null);
    const [companiesError, setCompaniesError] = useState<string | null>(null);
    const [opportunitiesError, setOpportunitiesError] = useState<string | null>(null);

    const [contactsFetchedAt, setContactsFetchedAt] = useState<number>(0);
    const [companiesFetchedAt, setCompaniesFetchedAt] = useState<number>(0);
    const [opportunitiesFetchedAt, setOpportunitiesFetchedAt] = useState<number>(0);

    const [detailEntity, setDetailEntity] = useState<any>(null);
    const [detailType, setDetailType] = useState<'contact' | 'company' | 'opportunity'>('contact');
    const [detailLoading, setDetailLoading] = useState(false);
    const [detailError, setDetailError] = useState<string | null>(null);
    const [importModalOpen, setImportModalOpen] = useState(false);
    const [importType, setImportType] = useState<'contacts' | 'companies' | 'opportunities'>('contacts');

    const contactsAbortRef = useRef<AbortController | null>(null);
    const companiesAbortRef = useRef<AbortController | null>(null);
    const opportunitiesAbortRef = useRef<AbortController | null>(null);
    const detailAbortRef = useRef<AbortController | null>(null);

    const parseDetailHash = useCallback((): { type: 'contact' | 'company' | 'opportunity'; id: number } | null => {
        const hash = window.location.hash;
        const match = hash.match(/^#\/crm\/(contacts|companies|opportunities)\/([0-9]+)$/);
        if (!match) return null;
        const typeMap: Record<string, 'contact' | 'company' | 'opportunity'> = {
            contacts: 'contact', companies: 'company', opportunities: 'opportunity'
        };
        return { type: typeMap[match[1]], id: parseInt(match[2], 10) };
    }, []);

    const openDetail = useCallback((type: 'contact' | 'company' | 'opportunity', id: number) => {
        const slug = type === 'contact' ? 'contacts' : type === 'company' ? 'companies' : 'opportunities';
        window.location.hash = `/crm/${slug}/${id}`;
    }, []);

    const closeDetail = useCallback(() => {
        if (detailAbortRef.current) detailAbortRef.current.abort();
        setDetailEntity(null);
        setDetailLoading(false);
        setDetailError(null);
        // Clean hash but keep path
        const currentPath = window.location.hash.split('?')[0].split('/').slice(0, 3).join('/');
        window.location.hash = currentPath;
    }, []);

    // Creation panel state
    const [createType, setCreateType] = useState<'contact' | 'company' | 'opportunity' | null>(null);
    const [isCreateOpen, setIsCreateOpen] = useState(false);

    const openCreate = (type: 'contact' | 'company' | 'opportunity') => {
        setCreateType(type);
        setIsCreateOpen(true);
    };

    const handleCreateSuccess = () => {
        fetchCrmData(true);
    };

    useEffect(() => {
        return () => {
            if (contactsAbortRef.current) contactsAbortRef.current.abort();
            if (companiesAbortRef.current) companiesAbortRef.current.abort();
            if (opportunitiesAbortRef.current) opportunitiesAbortRef.current.abort();
            if (detailAbortRef.current) detailAbortRef.current.abort();
        };
    }, []);

    const { crmSearch, crmTier, crmMinScore, crmMaxScore, crmOrdering, crmOffset } = crmFilters;

    const buildCrmParams = useCallback((forceRefresh?: boolean): CrmFetchParams => {
        const p: CrmFetchParams = { ordering: crmOrdering, limit: '10' };
        if (crmSearch.trim()) p.q = crmSearch.trim();
        if (crmTier) p.tier = crmTier;
        if (crmMinScore) p.min_score = crmMinScore;
        if (crmMaxScore) p.max_score = crmMaxScore;
        if (crmOffset > 0) p.offset = String(crmOffset);
        if (forceRefresh) p.bypassCache = true;
        return p;
    }, [crmSearch, crmTier, crmMinScore, crmMaxScore, crmOrdering, crmOffset]);

    const fetchCrmData = useCallback((forceRefresh = false) => {
        const params = buildCrmParams(forceRefresh);

        if (subView === 'contacts' || subView === 'imports') {
            if (contactsAbortRef.current) contactsAbortRef.current.abort();
            const contactsCtrl = new AbortController();
            contactsAbortRef.current = contactsCtrl;
            setContactsLoading(true);
            setContactsError(null);
            crmApi.fetchList('contacts', params, contactsCtrl.signal)
                .then(res => {
                    setContacts(res.data);
                    setCrmCounts(prev => ({ ...prev, contacts: res.data.length }));
                    setContactsFetchedAt(res.fetchedAt);
                })
                .catch(async e => {
                    if (axios.isCancel(e)) return;
                    const parsed = await parseApiError(e);
                    setContactsError(parsed.message);
                })
                .finally(() => setContactsLoading(false));
        }

        if (subView === 'companies' || subView === 'imports') {
            if (companiesAbortRef.current) companiesAbortRef.current.abort();
            const companiesCtrl = new AbortController();
            companiesAbortRef.current = companiesCtrl;
            setCompaniesLoading(true);
            setCompaniesError(null);
            crmApi.fetchList('companies', params, companiesCtrl.signal)
                .then(res => {
                    setCompanies(res.data);
                    setCrmCounts(prev => ({ ...prev, companies: res.data.length }));
                    setCompaniesFetchedAt(res.fetchedAt);
                })
                .catch(async e => {
                    if (axios.isCancel(e)) return;
                    const parsed = await parseApiError(e);
                    setCompaniesError(parsed.message);
                })
                .finally(() => setCompaniesLoading(false));
        }

        if (subView === 'opportunities' || subView === 'imports') {
            if (opportunitiesAbortRef.current) opportunitiesAbortRef.current.abort();
            const opportunitiesCtrl = new AbortController();
            opportunitiesAbortRef.current = opportunitiesCtrl;
            setOpportunitiesLoading(true);
            setOpportunitiesError(null);
            crmApi.fetchList('opportunities', params, opportunitiesCtrl.signal)
                .then(res => {
                    setOpportunities(res.data);
                    setCrmCounts(prev => ({ ...prev, opportunities: res.data.length }));
                    setOpportunitiesFetchedAt(res.fetchedAt);
                })
                .catch(async e => {
                    if (axios.isCancel(e)) return;
                    const parsed = await parseApiError(e);
                    setOpportunitiesError(parsed.message);
                })
                .finally(() => setOpportunitiesLoading(false));
        }
    }, [buildCrmParams, subView]);

    const fetchEntityDetail = useCallback(async (type: 'contact' | 'company' | 'opportunity', id: number) => {
        if (detailAbortRef.current) detailAbortRef.current.abort();
        const controller = new AbortController();
        detailAbortRef.current = controller;
        setDetailType(type);
        setDetailLoading(true);
        setDetailEntity(null);
        setDetailError(null);
        const endpoint = type === 'contact' ? 'contacts' : type === 'company' ? 'companies' : 'opportunities';
        try {
            const res = await crmApi.fetchDetail(endpoint, id, controller.signal);
            setDetailEntity(res);
        } catch (e: unknown) {
            if (axios.isCancel(e)) return;
            if (axios.isAxiosError(e) && e.response?.status === 404) {
                setDetailError('Entity not found.');
            } else {
                setDetailError('Failed to load entity detail.');
            }
        } finally {
            setDetailLoading(false);
        }
    }, []);

    useEffect(() => {
        const onHashChange = () => {
            const parsed = parseDetailHash();
            if (parsed) {
                fetchEntityDetail(parsed.type, parsed.id);
            } else {
                setDetailEntity(null);
                setDetailLoading(false);
                setDetailError(null);
            }
        };
        onHashChange();
        window.addEventListener('hashchange', onHashChange);
        return () => window.removeEventListener('hashchange', onHashChange);
    }, [parseDetailHash, fetchEntityDetail]);

    useEffect(() => {
        if (!token || !selectedWorkspace) return;
        fetchCrmData();
        const interval = setInterval(() => { fetchCrmData(); }, 10000);
        return () => clearInterval(interval);
    }, [token, selectedWorkspace, fetchCrmData]);

    if (subView === 'imports') {
        return (
            <div className="max-w-[1280px] h-[calc(100vh-8rem)] min-h-[600px] w-full mx-auto pt-2 pb-6 animate-in fade-in duration-500">
                <CrmImportHistory
                    onRollbackSuccess={() => fetchCrmData(true)}
                />
            </div>
        );
    }

    return (
        <div className="max-w-[1280px] w-full mx-auto space-y-6 animate-in fade-in duration-500">
            <div className="bg-transparent mb-2">
                <CrmFilters
                    searchInput={crmFilters.crmSearchInput}
                    tier={crmFilters.crmTier}
                    minScore={crmFilters.crmMinScore}
                    maxScore={crmFilters.crmMaxScore}
                    ordering={crmFilters.crmOrdering}
                    onSearchChange={crmActions.setCrmSearchInput}
                    onTierChange={crmActions.setCrmTier}
                    onMinScoreChange={crmActions.setCrmMinScore}
                    onMaxScoreChange={crmActions.setCrmMaxScore}
                    onToggleSort={crmActions.toggleSort}
                    onClearFilters={crmActions.clearFilters}
                />
            </div>

            <div className="flex items-center justify-between px-1">
                <div className="flex items-center gap-3">
                    {(contactsLoading || companiesLoading || opportunitiesLoading) && (
                        <RefreshCw size={16} className="animate-spin text-muted-foreground" />
                    )}
                    <Badge variant="secondary" className="hover:bg-secondary/80 capitalize font-bold tracking-tight">
                        {subView}: {subView === 'contacts' ? crmCounts.contacts : subView === 'companies' ? crmCounts.companies : crmCounts.opportunities}
                    </Badge>
                </div>
                <div className="flex items-center gap-2">
                    <Button variant="outline" size="sm" onClick={() => fetchCrmData(true)}>
                        <RefreshCw size={14} className="mr-2" />
                        Refresh
                    </Button>
                </div>
            </div>

            <div className="w-full pb-4">
                {subView === 'contacts' && (
                    <CrmColumnList
                        title="Contacts"
                        endpoint="contacts"
                        icon={<Users size={16} />}
                        items={contacts}
                        currentParams={buildCrmParams()}
                        emptyMessage="No contacts. Run seed_crm."
                        totalCount={crmCounts.contacts}
                        offset={crmFilters.crmOffset}
                        limit={crmLimit}
                        loading={contactsLoading}
                        error={contactsError}
                        fetchedAt={contactsFetchedAt}
                        setOffset={crmActions.setCrmOffset}
                        onAdd={() => openCreate('contact')}
                        onImport={() => {
                            setImportType('contacts');
                            setImportModalOpen(true);
                        }}
                        activeRole={activeRole}
                        renderCard={(c) => (
                            <Card
                                key={c.id}
                                className="hover:border-primary/50 transition-colors cursor-pointer group relative overflow-hidden shadow-sm flex flex-col w-full break-words"
                                onClick={() => openDetail('contact', c.id)}
                            >
                                <CardContent className="p-3 w-full">
                                    <div className="flex justify-between items-start mb-2 w-full gap-2 shrink-0">
                                        <Badge variant="outline" className="text-[9px] uppercase tracking-wider font-bold text-muted-foreground bg-muted/30 shrink-0">Contact</Badge>
                                        <div className="shrink-0"><ScoreBadge score={c.score} /></div>
                                    </div>
                                    <h4 className="font-bold text-sm leading-tight tracking-tight mb-1 group-hover:text-primary transition-colors flex-1 min-w-0 truncate">
                                        {c.full_name}
                                    </h4>
                                    <div className="text-[11px] text-muted-foreground space-y-0.5 min-w-0">
                                        <div className="truncate font-medium">{c.email}</div>
                                        <div className="truncate opacity-75">
                                            {c.title || 'Lead'} {c.company_name && `· ${c.company_name}`}
                                        </div>
                                    </div>
                                </CardContent>
                            </Card>
                        )}
                        isFullWidth
                    />
                )}

                {subView === 'companies' && (
                    <CrmColumnList
                        title="Companies"
                        endpoint="companies"
                        icon={<Building2 size={16} />}
                        items={companies}
                        currentParams={buildCrmParams()}
                        emptyMessage="No companies. Run seed_crm."
                        totalCount={crmCounts.companies}
                        offset={crmFilters.crmOffset}
                        limit={crmLimit}
                        loading={companiesLoading}
                        error={companiesError}
                        fetchedAt={companiesFetchedAt}
                        setOffset={crmActions.setCrmOffset}
                        onAdd={() => openCreate('company')}
                        onImport={() => {
                            setImportType('companies');
                            setImportModalOpen(true);
                        }}
                        activeRole={activeRole}
                        renderCard={(c) => (
                            <Card
                                key={c.id}
                                className="hover:border-primary/50 transition-colors cursor-pointer group relative overflow-hidden shadow-sm"
                                onClick={() => openDetail('company', c.id)}
                            >
                                <CardContent className="p-3">
                                    <div className="flex justify-between items-start mb-2">
                                        <Badge variant="outline" className="text-[9px] uppercase tracking-wider font-bold text-muted-foreground bg-muted/30"><Building2 size={10} className="inline mr-1 opacity-70" />Company</Badge>
                                        <ScoreBadge score={c.score} />
                                    </div>
                                    <h4 className="font-bold text-sm leading-tight tracking-tight mb-1 group-hover:text-primary transition-colors">
                                        {c.name}
                                    </h4>
                                    <div className="text-[11px] text-muted-foreground space-y-0.5">
                                        <div className="truncate font-medium">{c.domain || 'no domain'}</div>
                                        <div className="truncate opacity-75">
                                            {c.industry || 'General'} · {c.employee_count || 0} employees
                                        </div>
                                    </div>
                                </CardContent>
                            </Card>
                        )}
                        isFullWidth
                    />
                )}

                {subView === 'opportunities' && (
                    <CrmColumnList
                        title="Opportunities"
                        endpoint="opportunities"
                        icon={<Briefcase size={16} />}
                        items={opportunities}
                        currentParams={buildCrmParams()}
                        emptyMessage="No opportunities. Run seed_crm."
                        totalCount={crmCounts.opportunities}
                        offset={crmFilters.crmOffset}
                        limit={crmLimit}
                        loading={opportunitiesLoading}
                        error={opportunitiesError}
                        fetchedAt={opportunitiesFetchedAt}
                        setOffset={crmActions.setCrmOffset}
                        onAdd={() => openCreate('opportunity')}
                        onImport={() => {
                            setImportType('opportunities');
                            setImportModalOpen(true);
                        }}
                        activeRole={activeRole}
                        renderCard={(o) => (
                            <Card
                                key={o.id}
                                className="hover:border-primary/50 transition-colors cursor-pointer group relative overflow-hidden shadow-sm border-amber-200/50"
                                onClick={() => openDetail('opportunity', o.id)}
                            >
                                <div className="absolute top-0 left-0 w-1 h-full bg-amber-400"></div>
                                <CardContent className="p-3 pl-4">
                                    <div className="flex justify-between items-start mb-2">
                                        <Badge variant="outline" className="text-[9px] uppercase tracking-wider font-bold text-amber-700 border-amber-200 bg-amber-50">
                                            <Briefcase size={10} className="inline mr-1 opacity-70" />Opportunity
                                        </Badge>
                                        <ScoreBadge score={o.score} />
                                    </div>
                                    <h4 className="font-bold text-sm leading-tight tracking-tight mb-1 group-hover:text-amber-600 transition-colors pr-8">
                                        {o.title}
                                    </h4>
                                    <div className="flex items-end justify-between mt-2">
                                        <div className="text-[11px] text-muted-foreground font-medium uppercase tracking-wider">
                                            {o.stage?.replace('_', ' ')}
                                        </div>
                                        <div className="text-sm font-black text-amber-900 tracking-tight">
                                            ${Number(o.value).toLocaleString()}
                                        </div>
                                    </div>
                                </CardContent>
                            </Card>
                        )}
                        isFullWidth
                    />
                )}
            </div>

            <CrmDetailPanel
                type={detailType}
                entity={detailEntity}
                loading={detailLoading}
                error={detailError}
                onClose={closeDetail}
                onSuccess={() => fetchCrmData(true)}
                activeRole={activeRole}
            />

            <CrmCreatePanel
                isOpen={isCreateOpen}
                onClose={() => setIsCreateOpen(false)}
                onSuccess={handleCreateSuccess}
                type={createType}
                workspaceId={selectedWorkspace}
                activeRole={activeRole}
            />

            <CrmImportModal
                isOpen={importModalOpen}
                onClose={() => setImportModalOpen(false)}
                type={importType}
                onSuccess={() => fetchCrmData(true)}
            />
        </div>
    );
}
