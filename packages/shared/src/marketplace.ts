import { homeAppPaths, isMiniAppId, localMiniAppId, marketplaceAppsLimit } from './home-grid.js'

export interface MarketplaceApp {
    id: string;
    name: string;
    repository: string;
    revision: string;
    description: string;
    icon?: string;
}

export type MarketplaceChange = { install: MarketplaceApp[] } | { remove: string };

export const isMarketplaceRepository = (value: unknown): value is string =>
    typeof value === 'string' && /^[a-z0-9][a-z0-9._-]{0,99}$/.test(value);
export const isMarketplaceRevision = (value: unknown): value is string =>
    typeof value === 'string' && /^[a-f0-9]{40}$/.test(value);
export const isMarketplaceIcon = (value: unknown): value is string =>
    typeof value === 'string' && /^[a-z0-9][a-z0-9_-]{0,63}\.(?:svg|png|webp)$/.test(value);

export function isMarketplaceApp(value: unknown): value is MarketplaceApp {
    if (!value || typeof value !== 'object') return false;
    const app = value as Partial<MarketplaceApp>;
    return isMiniAppId(app.id) && app.id !== localMiniAppId && !homeAppPaths.some((path) => path === `/apps/${app.id}`)
        && typeof app.name === 'string' && app.name.trim().length > 0 && app.name.length <= 100
        && isMarketplaceRepository(app.repository) && isMarketplaceRevision(app.revision)
        && typeof app.description === 'string' && app.description.length <= 400
        && (app.icon === undefined || isMarketplaceIcon(app.icon));
}

export function normalizeMarketplaceApps(value: unknown): MarketplaceApp[] {
    const apps = new Map<string, MarketplaceApp>();
    if (!Array.isArray(value)) return [];
    for (const app of value) {
        if (!isMarketplaceApp(app) || apps.has(app.id)) continue;
        const { id, name, repository, revision, description, icon } = app;
        apps.set(id, { id, name, repository, revision, description, ...(icon && { icon }) });
        if (apps.size === marketplaceAppsLimit) break;
    }
    return [...apps.values()];
}
