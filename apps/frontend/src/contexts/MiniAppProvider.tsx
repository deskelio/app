import { useMemo, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { defaultUserPreferences, type HomeAppPath } from '@deskelio/shared'
import { useAuth } from '@/contexts/AuthContext'
import { MiniAppContext, type MiniApp, type MiniAppOrigin, type MiniAppState } from './MiniAppContext'
import { appDefinitions, canAccessApp } from '@/utils/mini-apps'
import { isLanguage } from '@/i18n'

export const MiniAppProvider = ({ children }: { children: ReactNode }) => {
    const { i18n } = useTranslation();
    const language = isLanguage(i18n.resolvedLanguage) ? i18n.resolvedLanguage : 'en';
    const { user } = useAuth();

    const [miniAppState, setMiniAppState] = useState<MiniAppState | null>(null);

    const apps = useMemo<MiniApp[]>(() => {
        const apps: MiniApp[] = appDefinitions
            .filter((app) => canAccessApp(app, user))
            .map(({ name, path, Icon }) => ({ name: name[language] ?? name.en, path, Icon }));

        const order = user?.preferences.appOrder ?? defaultUserPreferences.appOrder;
        const rank = (path: HomeAppPath) => {
            const index = order.indexOf(path);
            return index < 0 ? order.length : index;
        };

        return apps.sort((a, b) => rank(a.path) - rank(b.path));
    }, [user, language]);

    const value = useMemo(() => ({
        apps,
        miniAppState,
        openMiniApp: (app: Omit<MiniAppState, 'isOpen' | 'origin'> & { origin?: MiniAppOrigin }) => {
            const definition = appDefinitions.find(({ path }) => path === app.path);
            if (!definition || !canAccessApp(definition, user)) return;

            setMiniAppState((prev) => prev ?? {
                ...app,
                origin: app.origin ?? { x: 0, y: 0 },
                isOpen: true
            });
        },
        updateMiniAppOrigin: ({ x, y }: MiniAppOrigin) => {
            setMiniAppState((app) => app && {
                ...app,
                origin: { x, y }
            });
        },
        closeMiniApp: () => setMiniAppState((prev) => prev && { ...prev, isOpen: false }),
        clearMiniApp: () => setMiniAppState(null),
    }), [apps, miniAppState, user]);

    return (
        <MiniAppContext.Provider value={value}>
            {children}
        </MiniAppContext.Provider>
    );
};
