import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { defaultUserPreferences, type HomeAppPath } from '@deskelio/shared'
import { useAuth } from '@/contexts/AuthContext'
import { MiniAppContext, type MiniApp, type MiniAppOrigin, type MiniAppState } from './MiniAppContext'
import { appDefinitions, canAccessApp } from '@/utils/mini-apps'
import { isLanguage } from '@/i18n'
import { migrateLocalMarketplaceApps, type MarketplaceApp } from '@/utils/marketplace'
import { UserAPI } from '@/api/UserAPI'
import { MarketplaceIcon } from '@/components/MarketplaceIcon'
import { readDeveloperMode, readLocalPreview, writeDeveloperMode, writeLocalPreview, type LocalMiniApp } from '@/utils/local-mini-app'

export const MiniAppProvider = ({ children }: { children: ReactNode }) => {
    const { i18n } = useTranslation();
    const language = isLanguage(i18n.resolvedLanguage) ? i18n.resolvedLanguage : 'en';
    const { user } = useAuth();
    const userId = user?.id;
    const marketplaceAccess = canAccessApp({}, user);

    const [miniAppState, setMiniAppState] = useState<MiniAppState | null>(null);
    const [developerMode, setDeveloperMode] = useState(import.meta.env.DEV ? readDeveloperMode : false);
    const [preview, setPreview] = useState<{ userId: string; app: LocalMiniApp | null } | null>(null);
    const localAccess = developerMode && marketplaceAccess && !!userId;
    const localPreviewLoading = localAccess && preview?.userId !== userId;
    const localPreview = localAccess && preview?.userId === userId ? preview?.app ?? null : null;
    const installedApps = marketplaceAccess ? user?.preferences.installedMiniApps ?? defaultUserPreferences.installedMiniApps
        : defaultUserPreferences.installedMiniApps;

    useEffect(() => {
        if (userId && marketplaceAccess) {
            void migrateLocalMarketplaceApps(userId).catch(() => {});
        }
    }, [userId, marketplaceAccess]);

    useEffect(() => {
        if (!import.meta.env.DEV || !userId || !localAccess) return;
        let current = true;
        readLocalPreview(userId).catch(() => null).then((app) => {
            if (current) setPreview((existing) => existing?.userId === userId ? existing : { userId, app });
        });
        return () => { current = false; };
    }, [userId, localAccess]);

    const apps = useMemo<MiniApp[]>(() => {
        const apps: MiniApp[] = [
            ...appDefinitions.filter((app) => canAccessApp(app, user))
                .map(({ name, path, Icon }) => ({ name: name[language] ?? name.en, path, Icon })),
            ...installedApps.map((app): MiniApp => ({
                name: app.name, path: `/apps/${app.id}`, Icon: (props) => <MarketplaceIcon {...props} app={app} />
            }))
        ];

        const order = user?.preferences.appOrder ?? defaultUserPreferences.appOrder;
        const rank = (path: HomeAppPath) => {
            const index = order.indexOf(path);
            return index < 0 ? order.length : index;
        };

        return apps.sort((a, b) => rank(a.path) - rank(b.path));
    }, [user, language, installedApps]);

    const value = useMemo(() => ({
        apps,
        installedApps,
        localPreview,
        localPreviewLoading,
        developerMode,
        setDeveloperMode: (enabled: boolean) => {
            if (!import.meta.env.DEV) return;
            writeDeveloperMode(enabled);
            setDeveloperMode(enabled);
        },
        setLocalPreview: async (app: LocalMiniApp | null) => {
            if (import.meta.env.DEV && userId && localAccess) {
                await writeLocalPreview(userId, app);
                setPreview({ userId, app });
            }
        },
        updateInstalledApp: async (app: MarketplaceApp, remove: boolean) => {
            if (!userId || !marketplaceAccess) return;
            await migrateLocalMarketplaceApps(userId).catch(() => {});
            await UserAPI.updateMarketplace(userId, remove ? { remove: app.id } : { install: [app] });
        },
        miniAppState,
        openMiniApp: (app: Omit<MiniAppState, 'isOpen' | 'origin'> & { origin?: MiniAppOrigin }) => {
            if (!apps.some(({ path }) => path === app.path)) return;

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
    }), [apps, installedApps, localPreview, localPreviewLoading, developerMode, localAccess, miniAppState, marketplaceAccess, userId]);

    return (
        <MiniAppContext.Provider value={value}>
            {children}
        </MiniAppContext.Provider>
    );
};
