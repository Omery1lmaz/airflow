export async function parseApiError(error: any): Promise<{ code: string; message: string }> {
    // 1. Handle DRF Blob errors (e.g., from exportCsv)
    if (error?.response?.data instanceof Blob) {
        try {
            const text = await new Promise<string>((resolve, reject) => {
                const reader = new FileReader();
                reader.onload = () => resolve(reader.result as string);
                reader.onerror = () => reject('Failed to read response Blob');
                reader.readAsText(error.response.data);
            });
            const json = JSON.parse(text);
            return {
                code: json.code || 'UNKNOWN_ERROR',
                message: json.message || json.error || 'An unexpected error occurred during the download.'
            };
        } catch {
            return { code: 'PARSE_ERROR', message: 'Failed to read error response.' };
        }
    }

    // 2. Handle standard JSON Axios errors
    if (error?.response?.data) {
        const data = error.response.data;
        if (typeof data === 'object') {
            if (data.code || data.message || data.error || data.detail) {
                return {
                    code: data.code || 'API_ERROR',
                    message: data.message || data.error || data.detail || 'An API error occurred.'
                };
            }

            // Fallback: Django/DRF validation error dictionaries (e.g. { email: ["Invalid"], name: ["Too short"] })
            const keys = Object.keys(data);
            if (keys.length > 0) {
                const parts: string[] = [];
                for (let i = 0; i < Math.min(3, keys.length); i++) {
                    const key = keys[i];
                    const val = data[key];
                    if (Array.isArray(val) && val.length > 0 && typeof val[0] === 'string') {
                        parts.push(`${key}: ${val[0]}`);
                    } else if (typeof val === 'string') {
                        parts.push(`${key}: ${val}`);
                    }
                }
                if (parts.length > 0) {
                    return { code: 'VALIDATION_ERROR', message: parts.join('; ') };
                }
            }

            return { code: 'API_ERROR', message: 'An API error occurred.' };
        }
        if (typeof data === 'string') {
            return { code: 'API_ERROR', message: data };
        }
    }

    // 3. Handle standard Error objects (Network errors, etc)
    if (error instanceof Error) {
        return { code: 'CLIENT_ERROR', message: error.message };
    }

    // 4. Ultimate fallback
    return { code: 'UNKNOWN_ERROR', message: 'An unknown error occurred.' };
}
