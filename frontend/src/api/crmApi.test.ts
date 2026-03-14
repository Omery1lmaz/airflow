import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { crmApi } from './crm';
import { apiCache } from './cache';
import axios from 'axios';

vi.mock('axios');

describe('crmApi caching', () => {
    beforeEach(() => {
        vi.useFakeTimers();
        apiCache.clear();
        vi.clearAllMocks();
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    it('returns newly fetched data and caches it', async () => {
        const mockData = { results: [{ id: 1, name: 'Test' }] };
        (axios.get as any).mockResolvedValue({ data: mockData });

        const result = await crmApi.fetchList('contacts', { q: 'foo' });

        expect(result.data).toEqual(mockData.results);
        expect(result.fetchedAt).toBeTypeOf('number');
        expect(axios.get).toHaveBeenCalledTimes(1);
    });

    it('returns cached data without calling axios a second time', async () => {
        const mockData = { results: [{ id: 1, name: 'Test' }] };
        (axios.get as any).mockResolvedValue({ data: mockData });

        // First call
        await crmApi.fetchList('contacts', { q: 'foo' });
        expect(axios.get).toHaveBeenCalledTimes(1);

        // Second call with same params
        const result2 = await crmApi.fetchList('contacts', { q: 'foo' });
        expect(result2.data).toEqual(mockData.results);

        // Assert axios was not called again
        expect(axios.get).toHaveBeenCalledTimes(1);
    });

    it('calls axios again if params differ', async () => {
        const mockData = { results: [{ id: 1, name: 'Test' }] };
        (axios.get as any).mockResolvedValue({ data: mockData });

        await crmApi.fetchList('contacts', { q: 'foo' });
        await crmApi.fetchList('contacts', { q: 'bar' }); // Different query

        expect(axios.get).toHaveBeenCalledTimes(2);
    });

    it('creates canonical cache keys independent of param insertion order', async () => {
        const mockData = { results: [{ id: 1, name: 'Test' }] };
        (axios.get as any).mockResolvedValue({ data: mockData });

        await crmApi.fetchList('contacts', { q: 'foo', tier: 'gold' });
        expect(axios.get).toHaveBeenCalledTimes(1);

        // Call again with reversed order
        await crmApi.fetchList('contacts', { tier: 'gold', q: 'foo' });

        // Cache should hit cleanly, no second axios call
        expect(axios.get).toHaveBeenCalledTimes(1);
    });

    it('forces a network fetch when bypassCache is true', async () => {
        const mockData = { results: [{ id: 1, name: 'Test' }] };
        (axios.get as any).mockResolvedValue({ data: mockData });

        await crmApi.fetchList('contacts', { q: 'foo' });
        expect(axios.get).toHaveBeenCalledTimes(1);

        // Call matching params but marked bypassCache
        await crmApi.fetchList('contacts', { q: 'foo', bypassCache: true });

        // Assert a forced refresh occurred
        expect(axios.get).toHaveBeenCalledTimes(2);
    });

    it('refetches when TTL expires', async () => {
        const mockData = { results: [{ id: 1, name: 'Test' }] };
        (axios.get as any).mockResolvedValue({ data: mockData });

        await crmApi.fetchList('contacts', { q: 'foo' });
        expect(axios.get).toHaveBeenCalledTimes(1);

        // Advance timers past 60s
        vi.advanceTimersByTime(61000);

        // Cache should be expired, meaning a network fetch occurs
        await crmApi.fetchList('contacts', { q: 'foo' });
        expect(axios.get).toHaveBeenCalledTimes(2);
    });
});

describe('crmApi importCsv', () => {
    beforeEach(() => {
        vi.clearAllMocks();
    });

    it('posts FormData to the correct URL', async () => {
        const mockData = { created: 1, updated: 2, failed: 0, failures: [] };
        (axios.post as any).mockResolvedValue({ data: mockData });

        const testFile = new File(['test,csv'], 'test.csv', { type: 'text/csv' });
        const result = await crmApi.importCsv('contacts', testFile, { tag: 'foo' });

        expect(result).toEqual(mockData);
        expect(axios.post).toHaveBeenCalledTimes(1);

        const callArgs = (axios.post as any).mock.calls[0];
        expect(callArgs[0]).toBe('http://localhost:8000/api/contacts/import_csv/');

        const formData = callArgs[1] as FormData;
        expect(formData instanceof FormData).toBe(true);
        expect(formData.get('file')).toBe(testFile);
        expect(formData.get('tag')).toBe('foo');

        // Assert no explicit headers were passed that would ruin multipart boundaries
        const config = callArgs[2];
        expect(config?.headers?.['Content-Type']).toBeUndefined();
    });
});
