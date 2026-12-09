import { homeAppPaths, homeWidgetsLimit, getHomeWidgetCountLimit, getHomeWidgetKind, normalizeHomeGrid, normalizeHomeTileId, type HomeAppPath, type HomeGridLayout, type HomeWidgetId } from './home-grid.js'

export const themeColors = ['green', 'blue', 'purple', 'amber', 'white', 'black'] as const;

export type ThemeColor = (typeof themeColors)[number];

export const supportedLanguages = ['en', 'fr', 'es', 'pt', 'de', 'zh', 'hi', 'ja', 'ko', 'it'] as const;

export type Language = (typeof supportedLanguages)[number];

export const homeWidgetSizes = ['2x2', '3x2', '4x2'] as const;
export type HomeWidgetSize = (typeof homeWidgetSizes)[number];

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
export type HomeWidget = { id: HomeWidgetId; location?: WeatherLocation; timeZone?: string; image?: string | null; imageFit?: WidgetImageFit };

export function isTimeZone(value: unknown): value is string {
    if (typeof value !== 'string' || value.length === 0 || value.length > 100) return false;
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
    homeShowClock: boolean;
    homeShowWeather: boolean;
    homeWeatherLocation: WeatherLocation | null;
    homeWidgets: HomeWidget[];
    appOrder: HomeAppPath[];
    homeDesktopGrid: HomeGridLayout | null;
    homeTabletGrid: HomeGridLayout | null;
    homeMobileGrid: HomeGridLayout | null;
    homeClockSize: HomeWidgetSize;
    homeWeatherSize: HomeWidgetSize;
}

export const defaultUserPreferences: Readonly<UserPreferences> = {
    language: 'en',
    themeColor: 'green',
    themeFromWallpaper: true,
    transitionDuration: 1,
    homeWallpaper: null,
    homeWallpaperBlur: 0,
    homeShowClock: true,
    homeShowWeather: false,
    homeWeatherLocation: null,
    homeWidgets: [{ id: 'clock' }],
    appOrder: [...homeAppPaths],
    homeDesktopGrid: null,
    homeTabletGrid: null,
    homeMobileGrid: null,
    homeClockSize: '3x2',
    homeWeatherSize: '2x2'
};


export function requiresVerifiedImages(current: UserPreferences, patch: Partial<UserPreferences>): boolean {
    const wallpaper = patch.homeWallpaper === undefined ? current.homeWallpaper : patch.homeWallpaper;
    if (wallpaper && ((patch.homeWallpaper !== undefined && patch.homeWallpaper !== current.homeWallpaper)
        || (patch.homeWallpaperBlur !== undefined && patch.homeWallpaperBlur !== current.homeWallpaperBlur)
        || (patch.themeFromWallpaper !== undefined && patch.themeFromWallpaper !== current.themeFromWallpaper))) return true;
    return (patch.homeWidgets ?? []).some((widget) => {
        if (getHomeWidgetKind(widget.id) !== 'image') return false;
        const previous = current.homeWidgets.find(({ id }) => id === widget.id);
        return !previous || previous.image !== widget.image || (previous.imageFit ?? 'contain') !== (widget.imageFit ?? 'contain');
    });
}

export function normalizeTransitionDuration(value: unknown): TransitionSpeed {
    const duration =
        typeof value === 'number' && Number.isFinite(value) ? value : defaultUserPreferences.transitionDuration;

    return transitionSpeeds.reduce((closest, candidate) =>
        Math.abs(candidate - duration) < Math.abs(closest - duration) ? candidate : closest
    );
}

export function isHomeWallpaperId(value: unknown): value is string {
    return typeof value === 'string' && (value.length === 36 || value.length === 40) &&
        /^[a-f\d]{8}-[a-f\d]{4}-4[a-f\d]{3}-[89ab][a-f\d]{3}-[a-f\d]{12}(?:\.gif)?$/.test(value);
}

export function getHomeWallpaperFilename(id: unknown): string | null {
    if (!isHomeWallpaperId(id)) return null;
    return id.endsWith('.gif') ? id : `${id}.jpg`;
}

function widgetSize(value: unknown, fallback: HomeWidgetSize): HomeWidgetSize {
    return homeWidgetSizes.find((size) => size === value) ?? fallback;
}

export function normalizeUserPreferences(preferences?: Partial<UserPreferences> | null): UserPreferences {
    const order = (Array.isArray(preferences?.appOrder) ? preferences.appOrder : defaultUserPreferences.appOrder).map(normalizeHomeTileId);
    const legacyWidgets: HomeWidget[] = [
        ...(preferences?.homeShowClock !== false ? [{ id: 'clock' as const }] : []),
        ...(preferences?.homeShowWeather && preferences.homeWeatherLocation ? [{ id: 'weather' as const, location: preferences.homeWeatherLocation }] : [])
    ];
    const seen = new Set<HomeWidgetId>();
    const counts = new Map<string, number>();
    const homeWidgets = Array.isArray(preferences?.homeWidgets) ? preferences.homeWidgets.flatMap<HomeWidget>((widget) => {
        const kind = getHomeWidgetKind(widget?.id);
        if (!kind || seen.has(widget.id)) return [];
        seen.add(widget.id);
        const { id } = widget;
        if (kind === 'weather') return widget.location ? [{ id, location: widget.location }] : [];
        if (kind === 'image') {
            if (!isHomeWallpaperId(widget.image)) return [];
            const imageFit = widgetImageFits.find((fit) => fit === widget.imageFit);
            return [{ id, image: widget.image, ...(imageFit ? { imageFit } : {}) }];
        }
        return [{ id, ...(kind === 'clock' && isTimeZone(widget.timeZone) ? { timeZone: widget.timeZone } : {}) }];
    }).filter((widget) => {
        const kind = getHomeWidgetKind(widget.id)!;
        const count = (counts.get(kind) ?? 0) + 1;
        counts.set(kind, count);
        return count <= getHomeWidgetCountLimit(kind);
    }).slice(0, homeWidgetsLimit) : legacyWidgets;
    const current = { ...preferences } as Partial<UserPreferences> & Record<string, unknown>;
    delete current.homeWallpaperMode;
    delete current.homeWallpaperDesktop;
    delete current.homeWallpaperTablet;
    delete current.homeWallpaperMobile;
    delete current.homeRssUrl;
    delete current.homeLayout;
    delete current.homeLayoutSize;
    const clockSize = widgetSize(current.homeClockSize ?? (current.homeClockLayout as { size?: unknown } | null)?.size, defaultUserPreferences.homeClockSize);
    const weatherSize = widgetSize(current.homeWeatherSize ?? (current.homeWeatherLayout as { size?: unknown } | null)?.size, defaultUserPreferences.homeWeatherSize);
    delete current.homeClockLayout;
    delete current.homeWeatherLayout;
    delete current.homeAppsAlignment;

    return {
        ...defaultUserPreferences,
        ...current,
        transitionDuration: normalizeTransitionDuration(preferences?.transitionDuration),
        appOrder: [...new Set(order.filter((path): path is HomeAppPath => homeAppPaths.some((known) => known === path)))],
        homeDesktopGrid: normalizeHomeGrid(preferences?.homeDesktopGrid),
        homeTabletGrid: normalizeHomeGrid(preferences?.homeTabletGrid),
        homeWidgets,
        homeMobileGrid: normalizeHomeGrid(preferences?.homeMobileGrid),
        homeClockSize: clockSize,
        homeWeatherSize: weatherSize,
        homeWallpaper: isHomeWallpaperId(preferences?.homeWallpaper) ? preferences.homeWallpaper : null
    };
}
