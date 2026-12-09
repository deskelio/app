import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react'
import { useLocation } from 'react-router'

type Menu = { id: string; label: string };
interface AppNavigationContextValue {
    menu: Menu | null;
    open: boolean;
    toggle: () => void;
    close: () => void;
    register: (menu: Menu) => () => void;
}
const AppNavigationContext = createContext<AppNavigationContextValue | null>(null);

export function AppNavigationProvider({ children }: { children: ReactNode }) {
    const { key } = useLocation();
    const [menus, setMenus] = useState(new Map<string, Menu>());
    const [drawer, setDrawer] = useState({ key, open: false });
    // Reset navigation-local UI before rendering a different route, including Back/Forward.
    if (drawer.key !== key) setDrawer({ key, open: false });
    const close = useCallback(() => setDrawer({ key, open: false }), [key]);
    const toggle = useCallback(() => setDrawer(previous => ({ key, open: previous.key === key ? !previous.open : true })), [key]);
    const register = useCallback((menu: Menu) => {
        setMenus(previous => new Map(previous).set(menu.id, menu));
        return () => {
            setMenus(previous => {
                const next = new Map(previous); next.delete(menu.id); return next;
            });
            setDrawer(previous => ({ ...previous, open: false }));
        };
    }, []);
    const menu = [...menus.values()].at(-1) ?? null;
    const value = useMemo(() => ({ menu, open: drawer.open, toggle, close, register }), [menu, drawer.open, toggle, close, register]);
    return <AppNavigationContext.Provider value={value}>{children}</AppNavigationContext.Provider>;
}

export function useAppNavigation() {
    const context = useContext(AppNavigationContext);
    if (!context) throw new Error('AppNavigationProvider is missing');
    return context;
}
