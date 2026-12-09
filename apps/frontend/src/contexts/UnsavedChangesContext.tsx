import { createContext, useCallback, useContext, useEffect, useMemo, useRef, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'

interface UnsavedChangesContextValue {
    register: (id: string) => () => void;
    confirmDiscard: (dirty?: boolean) => boolean;
    withoutPrompt: (action: () => void) => void;
    requestLeave: (action: () => void, dirty?: boolean) => void;
}

const UnsavedChangesContext = createContext<UnsavedChangesContextValue | null>(null);

export function UnsavedChangesProvider({ children }: { children: ReactNode }) {
    const { t } = useTranslation();
    const dirtyForms = useRef(new Set<string>());
    const bypass = useRef(0);
    const register = useCallback((id: string) => {
        dirtyForms.current.add(id);
        return () => { dirtyForms.current.delete(id); };
    }, []);
    const confirmDiscard = useCallback((dirty?: boolean) => {
        if (bypass.current > 0 || !(dirty ?? dirtyForms.current.size > 0)) return true;
        return window.confirm(t('unsavedChanges.message'));
    }, [t]);
    const withoutPrompt = useCallback((action: () => void) => {
        bypass.current++;
        try { action(); } finally { bypass.current--; }
    }, []);
    const requestLeave = useCallback((action: () => void, dirty?: boolean) => {
        if (confirmDiscard(dirty)) withoutPrompt(action);
    }, [confirmDiscard, withoutPrompt]);

    useEffect(() => {
        const beforeUnload = (event: BeforeUnloadEvent) => {
            if (!dirtyForms.current.size) return;
            event.preventDefault();
            // Browsers deliberately display their own generic confirmation text.
            event.returnValue = '';
        };
        window.addEventListener('beforeunload', beforeUnload);
        return () => window.removeEventListener('beforeunload', beforeUnload);
    }, []);

    const value = useMemo(() => ({ register, confirmDiscard, withoutPrompt, requestLeave }), [register, confirmDiscard, withoutPrompt, requestLeave]);
    return <UnsavedChangesContext.Provider value={value}>{children}</UnsavedChangesContext.Provider>;
}

export function useUnsavedChangesGuard() {
    const context = useContext(UnsavedChangesContext);
    if (!context) throw new Error('UnsavedChangesProvider is missing');
    return context;
}
