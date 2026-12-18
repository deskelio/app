import z from 'zod'
import {
    themeColors,
    transitionSpeeds,
    supportedLanguages,
    homeAppsLimit,
    isHomeAppPath,
    isMarketplaceApp,
    isMiniAppId,
    marketplaceAppsLimit,
    type MarketplaceApp,
    type HomeAppPath,
    isHomeTileId,
    isHomeWidget,
    getHomeWidgetKind,
    homeWidgetsLimit,
    areHomeWidgetsWithinLimits,
    isTimeZone,
    type HomeTileId,
    type HomeWidgetId,
    homeGridLimit,
    homeWidgetMaxWidth,
    homeWidgetMaxHeight,
    isHomeGridLayout,
    isHomeWallpaperId,
    widgetImageFits,
    maxWallpaperBlur
} from '@deskelio/shared'

const coordinate = z.number().int().min(0).max(homeGridLimit - 1);

const gridSchema = z.array(z.strictObject({
    id: z.custom<HomeTileId>(isHomeTileId),
    page: coordinate,
    row: coordinate,
    column: coordinate,
    widgetWidth: z.number().int().min(2).max(homeWidgetMaxWidth).optional(),
    widgetHeight: z.number().int().min(1).max(homeWidgetMaxHeight).optional()
})).max(homeGridLimit).refine(isHomeGridLayout).nullable().optional();

const weatherLocationSchema = z.strictObject({
    name: z.string().trim().min(1).max(200),
    latitude: z.number().min(-90).max(90),
    longitude: z.number().min(-180).max(180)
});

const widgetSchema = z.strictObject({
    id: z.custom<HomeWidgetId>(isHomeWidget),
    location: weatherLocationSchema.optional(),
    timeZone: z.string().max(100).refine(isTimeZone).optional(),
    image: z.string().refine(isHomeWallpaperId).nullable().optional(),
    imageFit: z.enum(widgetImageFits).optional()
}).refine(({ id, location, timeZone, image, imageFit }) => {
    const kind = getHomeWidgetKind(id);
    return (kind === 'weather') === (location !== undefined)
        && (kind === 'image') === (image !== undefined)
        && (imageFit === undefined || kind === 'image')
        && (timeZone === undefined || kind === 'clock');
});

export const updateUserPreferencesSchema = z.strictObject({
    language: z.enum(supportedLanguages).optional(),
    themeColor: z.enum(themeColors).optional(),
    themeFromWallpaper: z.boolean().optional(),
    transitionDuration: z.union(transitionSpeeds.map((value) => z.literal(value))).optional(),
    homeWallpaper: z.string().refine(isHomeWallpaperId).nullable().optional(),
    homeWallpaperBlur: z.number().int().min(0).max(maxWallpaperBlur).optional(),
    homeWidgets: z.array(widgetSchema).max(homeWidgetsLimit)
        .refine((widgets) => new Set(widgets.map(({ id }) => id)).size === widgets.length)
        .refine(areHomeWidgetsWithinLimits).optional(),
    homeDesktopGrid: gridSchema,
    homeTabletGrid: gridSchema,
    homeMobileGrid: gridSchema,
    appOrder: z
        .array(z.custom<HomeAppPath>(isHomeAppPath))
        .max(homeAppsLimit)
        .refine((paths) => new Set(paths).size === paths.length)
        .optional()
}).refine((data) => Object.keys(data).length > 0, { error: 'ONE_FIELD_REQUIRED' });

export type UpdateUserPreferencesInput = z.infer<typeof updateUserPreferencesSchema>;

export const updateMarketplaceSchema = z.union([
    z.strictObject({
        install: z.array(z.custom<MarketplaceApp>(isMarketplaceApp)).min(1).max(marketplaceAppsLimit)
    }),
    z.strictObject({ remove: z.custom<string>(isMiniAppId) })
]);
