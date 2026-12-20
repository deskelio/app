import { homeAppPaths, homeAppsLimit, isHomeAppPath, homeWidgetsLimit, getHomeWidgetCountLimit, getHomeWidgetKind, normalizeHomeGrid, type HomeAppPath, type HomeGridLayout, type HomeWidgetId } from './home-grid.js'
import { normalizeMarketplaceApps, type MarketplaceApp } from './marketplace.js'

export const themeColors = ['green', 'blue', 'purple', 'amber', 'white', 'black'] as const;
export type ThemeColor = (typeof themeColors)[number];

export const supportedLanguages = ['en', 'fr', 'es', 'pt', 'de', 'zh', 'hi', 'ja', 'ko', 'it'] as const;
export type Language = (typeof supportedLanguages)[number];

export const homeWallpaperFields = ['homeWallpaper'] as const;
export type HomeWallpaperField = (typeof homeWallpaperFields)[number];

export const maxWallpaperBlur = 30;
export const transitionSpeeds = [2.2, 1.2, 0.8] as const;
export type TransitionSpeed = (typeof transitionSpeeds)[number];

export interface WeatherLocation {
    name: string;
    latitude: number;
    longitude: number;
}

export const widgetImageFits = ['contain', 'cover', 'fill'] as const;
export type WidgetImageFit = (typeof widgetImageFits)[number];
export interface HomeWidget {
    id: HomeWidgetId;
    location?: WeatherLocation;
    timeZone?: string;
    image?: string | null;
    imageFit?: WidgetImageFit;
}

export const isTimeZone = (value: unknown): value is string => {
    if (typeof value !== 'string' || value.length === 0 || value.length > 100) {
        return false;
    }

    try {
        new Intl.DateTimeFormat('en', { timeZone: value });
        return true;
    } catch {
        return false;
    }
}

export interface UserPreferences {
    language: Language;
    themeColor: ThemeColor;
    themeFromWallpaper: boolean;
    transitionDuration: number;
    homeWallpaper: string | null;
    homeWallpaperBlur: number;
    homeWidgets: HomeWidget[];
    appOrder: HomeAppPath[];
    installedMiniApps: MarketplaceApp[];
    homeDesktopGrid: HomeGridLayout | null;
    homeTabletGrid: HomeGridLayout | null;
    homeMobileGrid: HomeGridLayout | null;
}

export const defaultUserPreferences: Readonly<UserPreferences> = {
    language: 'en',
    themeColor: 'green',
    themeFromWallpaper: true,
    transitionDuration: 1,
    homeWallpaper: null,
    homeWallpaperBlur: 0,
    homeWidgets: [{ id: 'clock' }],
    appOrder: [...homeAppPaths],
    installedMiniApps: [],
    homeDesktopGrid: null,
    homeTabletGrid: null,
    homeMobileGrid: null
};

export const requiresVerifiedImages = (current: UserPreferences, patch: Partial<UserPreferences>) => {
    const wallpaper = patch.homeWallpaper === undefined ? current.homeWallpaper : patch.homeWallpaper;

    if (
        wallpaper && ((patch.homeWallpaper !== undefined && patch.homeWallpaper !== current.homeWallpaper)
            || (patch.homeWallpaperBlur !== undefined && patch.homeWallpaperBlur !== current.homeWallpaperBlur)
            || (patch.themeFromWallpaper !== undefined && patch.themeFromWallpaper !== current.themeFromWallpaper))
    ) {
        return true;
    }

    return (patch.homeWidgets ?? []).some((widget) => {
        if (getHomeWidgetKind(widget.id) !== 'image') {
            return false;
        }

        const previous = current.homeWidgets.find(({ id }) => id === widget.id);
        return !previous || previous.image !== widget.image || (previous.imageFit ?? 'contain') !== (widget.imageFit ?? 'contain');
    });
}

export const normalizeTransitionDuration = (value: unknown) => {
    const duration =
        typeof value === 'number' && Number.isFinite(value) ? value : defaultUserPreferences.transitionDuration;

    return transitionSpeeds.reduce((closest, candidate) => Math.abs(candidate - duration) < Math.abs(closest - duration) ? candidate : closest);
}

export const isHomeWallpaperId = (value: unknown): value is string => {
    return typeof value === 'string' && (value.length === 36 || value.length === 40) &&
        /^[a-f\d]{8}-[a-f\d]{4}-4[a-f\d]{3}-[89ab][a-f\d]{3}-[a-f\d]{12}(?:\.gif)?$/.test(value);
}

export const getHomeWallpaperFilename = (id: unknown): string | null => {
    if (!isHomeWallpaperId(id)) {
        return null;
    }

    return id.endsWith('.gif') ? id : `${id}.jpg`;
}

export const normalizeUserPreferences = (preferences?: Partial<UserPreferences> | null): UserPreferences => {
    const order = Array.isArray(preferences?.appOrder) ? preferences.appOrder : defaultUserPreferences.appOrder;
    const widgets = Array.isArray(preferences?.homeWidgets) ? preferences.homeWidgets : defaultUserPreferences.homeWidgets;
    const seen = new Set<HomeWidgetId>();
    const counts = new Map<string, number>();

    const homeWidgets = widgets.flatMap<HomeWidget>((widget) => {
        const kind = getHomeWidgetKind(widget?.id);
        if (!kind || seen.has(widget.id)) {
            return [];
        }

        seen.add(widget.id);
        const { id } = widget;
        if (kind === 'weather') {
            return widget.location ? [{ id, location: widget.location }] : [];
        }

        if (kind === 'image') {
            if (!isHomeWallpaperId(widget.image)) {
                return [];
            }

            const imageFit = widgetImageFits.find((fit) => fit === widget.imageFit);
            return [{ id, image: widget.image, ...(imageFit ? { imageFit } : {}) }];
        }

        return [{ id, ...(kind === 'clock' && isTimeZone(widget.timeZone) ? { timeZone: widget.timeZone } : {}) }];
    }).filter((widget) => {
        const kind = getHomeWidgetKind(widget.id)!;
        const count = (counts.get(kind) ?? 0) + 1;

        counts.set(kind, count);

        return count <= getHomeWidgetCountLimit(kind);
    }).slice(0, homeWidgetsLimit);

    const current = Object.fromEntries(Object.entries(preferences ?? {}).filter(([key, value]) => {
        return Object.hasOwn(defaultUserPreferences, key) && value !== undefined
    })) as Partial<UserPreferences>;

    return {
        ...defaultUserPreferences,
        ...current,
        transitionDuration: normalizeTransitionDuration(preferences?.transitionDuration),
        appOrder: [...new Set(order.filter(isHomeAppPath))].slice(0, homeAppsLimit),
        installedMiniApps: normalizeMarketplaceApps(preferences?.installedMiniApps),
        homeDesktopGrid: normalizeHomeGrid(preferences?.homeDesktopGrid),
        homeTabletGrid: normalizeHomeGrid(preferences?.homeTabletGrid),
        homeWidgets,
        homeMobileGrid: normalizeHomeGrid(preferences?.homeMobileGrid),
        homeWallpaper: isHomeWallpaperId(preferences?.homeWallpaper) ? preferences.homeWallpaper : null
    };
}
