import { createContext, useContext } from 'react'
import type { IconType } from 'react-icons'
import type { HomeAppPath } from '@deskelio/shared'
import type { MarketplaceApp } from '@/utils/marketplace'
import type { LocalMiniApp } from '@/utils/local-mini-app'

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
    installedApps: MarketplaceApp[];
    localPreview: LocalMiniApp | null;
    localPreviewLoading: boolean;
    setLocalPreview: (app: LocalMiniApp | null) => Promise<void>;
    developerMode: boolean;
    setDeveloperMode: (enabled: boolean) => void;
    updateInstalledApp: (app: MarketplaceApp, remove: boolean) => Promise<void>;
    miniAppState: MiniAppState | null;
    openMiniApp: (app: Omit<MiniAppState, 'isOpen' | 'origin'> & { origin?: MiniAppOrigin }) => void;
    updateMiniAppOrigin: (origin: MiniAppOrigin) => void;
    closeMiniApp: () => void;
    clearMiniApp: () => void;
}

export const MiniAppContext = createContext<MiniAppContextType | null>(null);

export const useMiniApp = () => {
    const context = useContext(MiniAppContext);
    if (!context) {
        throw new Error('useMiniApp must be used within a MiniAppProvider');
    }

    return context;
};
