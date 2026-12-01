import { useAuth } from '@/contexts/AuthContext';
import { createContext, useContext, useMemo, useState } from 'react';
import type { IconType } from 'react-icons';
import { useTranslation } from 'react-i18next';
import { defaultUserPreferences, type HomeAppPath } from '@nodus/shared';
import { appDefinitions, canAccessApp } from '@/utils/mini-apps';
import { isLanguage } from '@/i18n';

export interface MiniApp {
    name: string;
    path: HomeAppPath;
    Icon: IconType;
}

export interface MiniAppOrigin {
    x: number;
    y: number;
}

export interface MiniAppState extends MiniApp {
    origin: MiniAppOrigin;
    isOpen: boolean;
}

export interface MiniAppContextType {
    apps: MiniApp[];
    miniAppState: MiniAppState | null;
    openMiniApp: (app: Omit<MiniAppState, 'isOpen' | 'origin'> & { origin?: MiniAppOrigin }) => void;
    updateMiniAppOrigin: (origin: MiniAppOrigin) => void;
    closeMiniApp: () => void;
    clearMiniApp: () => void;
}

const MiniAppContext = createContext<MiniAppContextType | null>(null);

export const MiniAppProvider = ({ children }: { children: React.ReactNode }) => {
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

    const value = useMemo(
        () => ({
            apps,
            miniAppState,
            openMiniApp: (app: Omit<MiniAppState, 'isOpen' | 'origin'> & { origin?: MiniAppOrigin }) => {
                const definition = appDefinitions.find(({ path }) => path === app.path);
                if (!definition || !canAccessApp(definition, user)) return;

                setMiniAppState(
                    (previous) =>
                        previous ?? {
                            ...app,
                            origin: app.origin ?? { x: 0, y: 0 },
                            isOpen: true,
                        },
                );
            },
            updateMiniAppOrigin: ({ x, y }: MiniAppOrigin) => {
                setMiniAppState(
                    (app) =>
                        app && {
                            ...app,
                            origin: { x, y },
                        },
                );
            },
            closeMiniApp: () => setMiniAppState((prev) => prev && { ...prev, isOpen: false }),
            clearMiniApp: () => setMiniAppState(null),
        }),
        [apps, miniAppState, user],
    );

    return <MiniAppContext.Provider value={value}>{children}</MiniAppContext.Provider>;
};

export const useMiniApp = () => {
    const context = useContext(MiniAppContext);

    if (!context) {
        throw new Error('useMiniApp must be used within a MiniAppProvider');
    }

    return context;
};
