import React, { createContext, useContext, ReactNode } from 'react';
import { toast as sonnerToast } from 'sonner';

interface ToastContextValue {
    success: (msg: string) => void;
    error: (msg: string) => void;
    info: (msg: string) => void;
}

const ToastContext = createContext<ToastContextValue | undefined>(undefined);

export function useToast() {
    const context = useContext(ToastContext);
    if (!context) {
        throw new Error('useToast must be used within a ToastProvider');
    }
    return context;
}

// Provider facade wrapping Sonner
export function ToastProvider({ children }: { children: ReactNode }) {
    const contextValue = React.useMemo(() => ({
        success: (msg: string) => sonnerToast.success(msg),
        error: (msg: string) => {
            console.error(msg); // Keep logging errors to console for debugging
            sonnerToast.error(msg);
        },
        info: (msg: string) => sonnerToast.info(msg)
    }), []);

    return (
        <ToastContext.Provider value={contextValue}>
            {children}
        </ToastContext.Provider>
    );
}
