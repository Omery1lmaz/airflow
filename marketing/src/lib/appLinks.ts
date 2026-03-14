/**
 * Utility to generate URLs for the product app.
 * Uses NEXT_PUBLIC_APP_URL environment variable as the base.
 */

const APP_URL = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:5173';

export const getAppUrl = (path: string = '') => {
    const cleanPath = path.startsWith('/') ? path : `/${path}`;
    return `${APP_URL}${cleanPath}`;
};

export const getLoginUrl = () => {
    return getAppUrl('/login');
};

export const getSignupUrl = (plan?: string) => {
    const base = '/signup';
    if (!plan) return getAppUrl(base);
    return getAppUrl(`${base}?plan=${plan.toLowerCase()}`);
};

export const getDemoUrl = () => {
    return '/demo-request';
};
