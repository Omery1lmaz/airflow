import { useState, useEffect, useCallback, useRef } from 'react';

interface CrmUrlState {
    crmSearch: string;
    crmSearchInput: string;
    crmTier: '' | 'HOT' | 'WARM' | 'COLD';
    crmMinScore: string;
    crmMaxScore: string;
    crmOrdering: string;
    crmOffset: number;
    isSearching: boolean;
}

interface CrmUrlActions {
    setCrmSearchInput: (val: string) => void;
    setCrmTier: (val: '' | 'HOT' | 'WARM' | 'COLD') => void;
    setCrmMinScore: (val: string) => void;
    setCrmMaxScore: (val: string) => void;
    toggleSort: (field: string) => void;
    setCrmOffset: (val: number) => void;
    clearFilters: () => void;
}

export function useCrmUrlState(): [CrmUrlState, CrmUrlActions] {
    const [crmSearchInput, setCrmSearchInput] = useState('');
    const [crmSearch, setCrmSearch] = useState('');
    const [crmTier, setCrmTier] = useState<'' | 'HOT' | 'WARM' | 'COLD'>('');
    const [crmMinScore, setCrmMinScore] = useState('');
    const [crmMaxScore, setCrmMaxScore] = useState('');
    const [crmOrdering, setCrmOrdering] = useState('-score');
    const [crmOffset, setCrmOffset] = useState(0);
    const [isSearching, setIsSearching] = useState(false);

    // Sync from URL on mount and popstate
    useEffect(() => {
        const syncFromUrl = () => {
            const sp = new URLSearchParams(window.location.search);
            setCrmSearch(sp.get('q') || '');
            setCrmSearchInput(sp.get('q') || '');
            setCrmTier((sp.get('tier') as any) || '');
            setCrmMinScore(sp.get('min_score') || '');
            setCrmMaxScore(sp.get('max_score') || '');
            setCrmOrdering(sp.get('ordering') || '-score');
            setCrmOffset(parseInt(sp.get('offset') || '0', 10) || 0);
        };
        syncFromUrl();
        window.addEventListener('popstate', syncFromUrl);
        return () => window.removeEventListener('popstate', syncFromUrl);
    }, []);

    // Sync to URL on state change
    useEffect(() => {
        const sp = new URLSearchParams(window.location.search);
        let changed = false;
        const update = (k: string, v: string | number) => {
            const strVal = String(v);
            if (strVal) { if (sp.get(k) !== strVal) { sp.set(k, strVal); changed = true; } }
            else { if (sp.has(k)) { sp.delete(k); changed = true; } }
        };

        update('q', crmSearch);
        update('tier', crmTier);
        update('min_score', crmMinScore);
        update('max_score', crmMaxScore);

        if (crmOrdering !== '-score') {
            update('ordering', crmOrdering);
        } else {
            if (sp.has('ordering')) { sp.delete('ordering'); changed = true; }
        }

        if (crmOffset > 0) {
            update('offset', crmOffset);
        } else {
            if (sp.has('offset')) { sp.delete('offset'); changed = true; }
        }

        if (changed) {
            const newSearch = sp.toString() ? '?' + sp.toString() : '';
            const newUrl = window.location.pathname + newSearch + window.location.hash;
            window.history.pushState(null, '', newUrl);
        }
    }, [crmSearch, crmTier, crmMinScore, crmMaxScore, crmOrdering, crmOffset]);

    const toggleSort = useCallback((field: string) => {
        setCrmOrdering((prev: string) => {
            const currentField = prev.startsWith('-') ? prev.slice(1) : prev;
            const currentDesc = prev.startsWith('-');
            if (currentField === field) return currentDesc ? field : `-${field}`;
            return `-${field}`;
        });
        setCrmOffset(0);
    }, []);

    const searchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const handleSearchChange = useCallback((value: string) => {
        setCrmSearchInput(value);
        setIsSearching(true);
        if (searchTimerRef.current) clearTimeout(searchTimerRef.current);
        searchTimerRef.current = setTimeout(() => {
            setCrmSearch(value);
            setIsSearching(false);
            setCrmOffset(0);
        }, 300);
    }, []);

    // Also wrap setters to reset offset natively
    const handleSetTier = useCallback((val: '' | 'HOT' | 'WARM' | 'COLD') => {
        setCrmTier(val);
        setCrmOffset(0);
    }, []);

    const handleSetMinScore = useCallback((val: string) => {
        setCrmMinScore(val);
        setCrmOffset(0);
    }, []);

    const handleSetMaxScore = useCallback((val: string) => {
        setCrmMaxScore(val);
        setCrmOffset(0);
    }, []);

    const clearFilters = useCallback(() => {
        handleSearchChange('');
        setCrmTier('');
        setCrmMinScore('');
        setCrmMaxScore('');
        setCrmOrdering('-score');
        setCrmOffset(0);
    }, [handleSearchChange]);

    useEffect(() => {
        return () => {
            if (searchTimerRef.current) clearTimeout(searchTimerRef.current);
        };
    }, []);

    return [
        { crmSearch, crmSearchInput, crmTier, crmMinScore, crmMaxScore, crmOrdering, crmOffset, isSearching },
        {
            setCrmSearchInput: handleSearchChange,
            setCrmTier: handleSetTier,
            setCrmMinScore: handleSetMinScore,
            setCrmMaxScore: handleSetMaxScore,
            toggleSort,
            setCrmOffset,
            clearFilters
        }
    ];
}
