import { describe, it, expect } from 'vitest';
import { parseApiError } from './errors';

describe('parseApiError utility', () => {
    it('parses standard JSON errors with message', async () => {
        const error = { response: { data: { message: 'Custom API Error' } } };
        const parsed = await parseApiError(error);
        expect(parsed.code).toBe('API_ERROR');
        expect(parsed.message).toBe('Custom API Error');
    });

    it('parses standard JSON errors with code and detail', async () => {
        const error = { response: { data: { code: 'NOT_FOUND', detail: 'User not found' } } };
        const parsed = await parseApiError(error);
        expect(parsed.code).toBe('NOT_FOUND');
        expect(parsed.message).toBe('User not found');
    });

    it('falls back to string responses', async () => {
        const error = { response: { data: 'Plain text failure' } };
        const parsed = await parseApiError(error);
        expect(parsed.code).toBe('API_ERROR');
        expect(parsed.message).toBe('Plain text failure');
    });

    it('parses Blob DRF JSON rejections safely', async () => {
        const blobObj = new Blob([JSON.stringify({ code: 'EXPORT_LIMIT_EXCEEDED', message: 'Too many rows' })], { type: 'application/json' });
        const error = { response: { data: blobObj } };
        const parsed = await parseApiError(error);
        expect(parsed.code).toBe('EXPORT_LIMIT_EXCEEDED');
        expect(parsed.message).toBe('Too many rows');
    });

    it('handles native Error objects', async () => {
        const parsed = await parseApiError(new Error('Network disconnected'));
        expect(parsed.code).toBe('CLIENT_ERROR');
        expect(parsed.message).toBe('Network disconnected');
    });

    it('falls back safely on completely garbage input', async () => {
        const parsed = await parseApiError(null);
        expect(parsed.code).toBe('UNKNOWN_ERROR');
        expect(parsed.message).toBe('An unknown error occurred.');
    });

    it('parses Django/DRF validation dictionaries (arrays of strings)', async () => {
        const error = { response: { data: { email: ["Invalid email"], name: ["Too short", "Not unique"] } } };
        const parsed = await parseApiError(error);
        expect(parsed.code).toBe('VALIDATION_ERROR');
        expect(parsed.message).toBe('email: Invalid email; name: Too short');
    });

    it('parses flat string validation dictionaries', async () => {
        const error = { response: { data: { field_a: "Missing", field_b: "Invalid" } } };
        const parsed = await parseApiError(error);
        expect(parsed.code).toBe('VALIDATION_ERROR');
        expect(parsed.message).toBe('field_a: Missing; field_b: Invalid');
    });

    it('caps validation dictionaries at 3 fields maximum', async () => {
        const error = { response: { data: { a: "1", b: "2", c: "3", d: "4" } } };
        const parsed = await parseApiError(error);
        expect(parsed.code).toBe('VALIDATION_ERROR');
        expect(parsed.message).toBe('a: 1; b: 2; c: 3');
    });
});
