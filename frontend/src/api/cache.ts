/**
 * Lightweight in-memory TTL cache for API responses.
 * Avoids redundant UI fetching on back/forward navigation or rapid filter clears.
 */

interface CacheEntry {
    value: any;
    expiry: number;
}

const cache = new Map<string, CacheEntry>();
const DEFAULT_TTL_MS = 60000; // 60 seconds

export const apiCache = {
    get(key: string): any | null {
        const meta = this.getWithMeta(key);
        return meta ? meta.value : null;
    },

    getWithMeta(key: string): { value: any, timestamp: number } | null {
        const entry = cache.get(key);
        if (!entry) return null;
        if (Date.now() > entry.expiry) {
            cache.delete(key);
            return null;
        }
        return { value: entry.value, timestamp: entry.expiry - DEFAULT_TTL_MS };
    },

    set(key: string, value: any, ttlMs: number = DEFAULT_TTL_MS): void {
        cache.set(key, {
            value,
            expiry: Date.now() + ttlMs
        });
    },

    clear(): void {
        cache.clear();
    }
};
