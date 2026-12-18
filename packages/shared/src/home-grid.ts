export const homeAppPaths = ['/apps/admin', '/apps/todos', '/apps/settings', '/apps/marketplace', '/apps/notifications'] as const;
export const localMiniAppId = 'local-preview';
export const homeWidgetKinds = ['clock', 'weather', 'image'] as const;
export const homeGridFields = ['homeDesktopGrid', 'homeTabletGrid', 'homeMobileGrid'] as const;
export const homeWidgetsLimit = 9;
export const marketplaceAppsLimit = 32;
export const homeAppsLimit = homeAppPaths.length + marketplaceAppsLimit;
export const homeGridLimit = homeAppsLimit + homeWidgetsLimit;
export const homeWidgetKindLimits = { clock: 2, weather: 2, image: 3 } as const;
export const homeWidgetMaxWidth = 8;
export const homeWidgetMaxHeight = 5;
export const widgetImageFields = ['widgetImage0', 'widgetImage1', 'widgetImage2', 'widgetImage3'] as const;

type BuiltinAppPath = (typeof homeAppPaths)[number];
export type HomeAppPath = `/apps/${string}`;
export type BuiltinWidgetKind = (typeof homeWidgetKinds)[number];
export type MiniAppId = BuiltinAppPath extends `/apps/${infer Id}` ? Id : never;
export type HomeWidgetKind = BuiltinWidgetKind | `${MiniAppId}.${string}`;
export type HomeWidgetId = HomeWidgetKind | `${HomeWidgetKind}:${string}`;
export type HomeTileId = HomeAppPath | HomeWidgetId;
export type HomeGridField = (typeof homeGridFields)[number];

export interface HomeTileSlot {
    id: HomeTileId;
    page: number;
    row: number;
    column: number;
    widgetWidth?: number;
    widgetHeight?: number;
}

export type HomeGridLayout = HomeTileSlot[];

export function getHomeWidgetKind(id: unknown): HomeWidgetKind | null {
    if (typeof id !== 'string') {
        return null;
    }
    const [kind, suffix] = id.split(':');
    const builtin = homeWidgetKinds.some((known) => known === kind);
    const [app, name, ...extra] = kind.split('.');
    const appWidget = !extra.length && homeAppPaths.some((path) => path === `/apps/${app}`)
        && typeof name === 'string' && /^[a-z][a-z0-9-]{0,47}$/.test(name);
    if (!builtin && !appWidget) {
        return null;
    }

    if (id !== kind && (suffix?.length !== 36 || id.length !== kind.length + 37 ||
        !/^[a-f\d]{8}-[a-f\d]{4}-4[a-f\d]{3}-[89ab][a-f\d]{3}-[a-f\d]{12}$/.test(suffix))) {
        return null;
    }
    return kind as HomeWidgetKind;
}

export function getHomeWidgetCountLimit(kind: HomeWidgetKind): number {
    return homeWidgetKindLimits[kind as BuiltinWidgetKind] ?? 1;
}

export function areHomeWidgetsWithinLimits(widgets: ReadonlyArray<{ id: HomeWidgetId }>): boolean {
    const counts = new Map<HomeWidgetKind, number>();
    return widgets.length <= homeWidgetsLimit && widgets.every(({ id }) => {
        const kind = getHomeWidgetKind(id);
        if (!kind) {
            return false;
        }
        const count = (counts.get(kind) ?? 0) + 1;
        counts.set(kind, count);
        return count <= getHomeWidgetCountLimit(kind);
    });
}

export const isHomeWidget = (id: unknown): id is HomeWidgetId => getHomeWidgetKind(id) !== null;
export const isMiniAppId = (id: unknown): id is string =>
    typeof id === 'string' && id.length <= 64 && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id);
export const isHomeAppPath = (path: unknown): path is HomeAppPath =>
    typeof path === 'string' && path.startsWith('/apps/') && isMiniAppId(path.slice(6));
export const isHomeTileId = (id: unknown): id is HomeTileId => isHomeAppPath(id) || isHomeWidget(id);

export function getHomeWidgetLimit(id: HomeWidgetId) {
    const kind = getHomeWidgetKind(id);
    return kind === 'image' ? { width: homeWidgetMaxWidth, height: homeWidgetMaxHeight }
        : kind?.includes('.') ? { width: 6, height: 4 } : { width: 4, height: 2 };
}

export function isHomeGridLayout(value: unknown): value is HomeGridLayout {
    const isCoordinate = (n: unknown) => typeof n === 'number' && Number.isInteger(n) && n >= 0 && n < homeGridLimit;
    if (!Array.isArray(value) || value.length > homeGridLimit) {
        return false;
    }
    const ids = new Set<HomeTileId>();
    for (const slot of value) {
        if (!slot || !isHomeTileId(slot.id) || ids.has(slot.id) ||
            !isCoordinate(slot.page) || !isCoordinate(slot.row) || !isCoordinate(slot.column)) {
            return false;
        }
        const limit = isHomeWidget(slot.id) ? getHomeWidgetLimit(slot.id) : null;
        if (slot.widgetWidth !== undefined && (!limit || !Number.isInteger(slot.widgetWidth) || slot.widgetWidth < 2 || slot.widgetWidth > limit.width)) {
            return false;
        }

        if (slot.widgetHeight !== undefined && (!limit || !Number.isInteger(slot.widgetHeight) || slot.widgetHeight < 1 || slot.widgetHeight > limit.height)) {
            return false;
        }
        ids.add(slot.id);
    }
    return true;
}

export function normalizeHomeGrid(value: unknown): HomeGridLayout | null {
    return isHomeGridLayout(value) ? value : null;
}
