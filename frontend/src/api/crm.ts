import axios from 'axios';
import { apiCache } from './cache';

const API_BASE = 'http://localhost:8000/api';

export interface CrmFetchParams {
    q?: string;
    tier?: string;
    min_score?: string;
    max_score?: string;
    ordering?: string;
    limit?: string;
    offset?: string;
    bypassCache?: boolean;
}

export const crmApi = {
    async fetchList(
        endpoint: 'contacts' | 'companies' | 'opportunities',
        params: CrmFetchParams = {},
        signal?: AbortSignal
    ) {
        // Strip out bypassCache from serializable keys
        const { bypassCache, ...apiParams } = params;

        // Canonical sort of keys
        const sortedParams = Object.keys(apiParams)
            .sort()
            .reduce((acc, key) => {
                const k = key as keyof typeof apiParams;
                if (apiParams[k] !== undefined && apiParams[k] !== '') {
                    acc[k] = apiParams[k];
                }
                return acc;
            }, {} as Record<string, any>);

        const cacheKey = `${endpoint}:${JSON.stringify(sortedParams)}`;

        if (!bypassCache) {
            const cached = apiCache.getWithMeta(cacheKey);
            if (cached) {
                return { data: cached.value, fetchedAt: cached.timestamp };
            }
        }

        const res = await axios.get(`http://localhost:8000/api/${endpoint}/`, { params: apiParams, signal });
        const data = res.data.results || res.data;

        apiCache.set(cacheKey, data);
        return { data, fetchedAt: Date.now() };
    },

    async fetchDetail(
        endpoint: 'contacts' | 'companies' | 'opportunities',
        id: number,
        signal?: AbortSignal
    ) {
        const res = await axios.get(`http://localhost:8000/api/${endpoint}/${id}/`, { signal });
        return res.data;
    },

    async exportCsv(
        endpoint: 'contacts' | 'companies' | 'opportunities',
        params: CrmFetchParams = {}
    ) {
        // Strip out pagination and bypassCache for bulk exports
        const { bypassCache, limit, offset, ...apiParams } = params;

        const res = await axios.get(`http://localhost:8000/api/${endpoint}/export_csv/`, {
            params: apiParams,
            responseType: 'blob'
        });

        // Trigger native download
        const url = window.URL.createObjectURL(new Blob([res.data]));
        const link = document.createElement('a');
        link.href = url;
        link.setAttribute('download', `${endpoint}_export.csv`);
        document.body.appendChild(link);
        link.click();

        // Cleanup DOM
        link.remove();
        window.URL.revokeObjectURL(url);
    },

    async create(
        endpoint: 'contacts' | 'companies' | 'opportunities',
        data: any
    ) {
        const res = await axios.post(`http://localhost:8000/api/${endpoint}/`, data);
        return res.data;
    },

    async update(
        endpoint: 'contacts' | 'companies' | 'opportunities',
        id: number,
        data: any
    ) {
        const res = await axios.patch(`http://localhost:8000/api/${endpoint}/${id}/`, data);
        return res.data;
    },

    async importCsv(
        endpoint: 'contacts' | 'companies' | 'opportunities',
        file: File,
        params?: any
    ) {
        const formData = new FormData();
        formData.append('file', file);
        if (params) {
            Object.keys(params).forEach(key => {
                formData.append(key, params[key]);
            });
        }

        // We do not set Content-Type header manually here.
        // Axios will automatically set multipart/form-data AND attach the correct boundary.
        const res = await axios.post(`http://localhost:8000/api/${endpoint}/import_csv/`, formData);
        return res.data;
    }
};
