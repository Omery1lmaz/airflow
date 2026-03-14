import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useCrmUrlState } from './useCrmUrlState';

describe('useCrmUrlState', () => {
    let pushStateMock: any;

    beforeEach(() => {
        // Reset URL
        Object.defineProperty(window, 'location', {
            writable: true,
            value: new URL('http://localhost:8000/crm'),
        });
        pushStateMock = vi.spyOn(window.history, 'pushState').mockImplementation((state: any, title: string, url: string | URL | null | undefined) => {
            if (url) {
                const u = new URL(url.toString(), window.location.origin);
                window.location.search = u.search;
                window.location.hash = u.hash;
            } else {
                window.location.search = '';
                window.location.hash = '';
            }
        });

        vi.useFakeTimers();
    });

    afterEach(() => {
        vi.restoreAllMocks();
        vi.useRealTimers();
    });

    it('initializes with empty default state', () => {
        const { result } = renderHook(() => useCrmUrlState());

        expect(result.current[0].crmSearch).toBe('');
        expect(result.current[0].crmTier).toBe('');
        expect(result.current[0].crmOrdering).toBe('-score');
        expect(result.current[0].crmOffset).toBe(0);
    });

    it('debounces search input and resets offset', () => {
        const { result } = renderHook(() => useCrmUrlState());

        // Simulate clicking to page 2 beforehand
        act(() => {
            result.current[1].setCrmOffset(10);
        });
        expect(result.current[0].crmOffset).toBe(10);

        // Start typing
        act(() => {
            result.current[1].setCrmSearchInput('acme');
        });

        // Immediate state updates input but not actual search yet
        expect(result.current[0].crmSearchInput).toBe('acme');
        expect(result.current[0].crmSearch).toBe('');
        expect(result.current[0].isSearching).toBe(true);
        expect(result.current[0].crmOffset).toBe(10);

        // Run timers
        act(() => {
            vi.advanceTimersByTime(300);
        });

        expect(result.current[0].crmSearch).toBe('acme');
        expect(result.current[0].isSearching).toBe(false);
        // Offset must reset to 0
        expect(result.current[0].crmOffset).toBe(0);
    });

    it('auto-resets offset when tier changes', () => {
        const { result } = renderHook(() => useCrmUrlState());

        act(() => {
            result.current[1].setCrmOffset(20);
            result.current[1].setCrmTier('HOT');
        });

        expect(result.current[0].crmTier).toBe('HOT');
        expect(result.current[0].crmOffset).toBe(0); // Offset reset
    });

    it('parses URL on mount', () => {
        window.location.search = '?q=test&tier=COLD&offset=30';

        const { result } = renderHook(() => useCrmUrlState());

        expect(result.current[0].crmSearch).toBe('test');
        expect(result.current[0].crmTier).toBe('COLD');
        expect(result.current[0].crmOffset).toBe(30);
    });
});
