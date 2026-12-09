import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { defaultUserPreferences, hasFlag, UserFlags, type UserPreferences } from '@deskelio/shared'
import { useAuth } from '@/contexts/AuthContext'
import { useGateway } from '@/hooks/useGateway'
import { extractImagePalette, type ImagePalette } from '@/utils/image-palette'
import { getWallpaperUrl } from '@/utils/wallpaper'

type ThemePreview = Partial<Pick<UserPreferences,
    'themeColor' | 'themeFromWallpaper' | 'homeWallpaper'
>> & {
    wallpaperPreviewUrl?: string | null;
};

type DynamicStatus = 'idle' | 'loading' | 'ready' | 'unavailable';

interface ThemeContextValue {
    setPreview: (preview: ThemePreview | null) => void;
    dynamicStatus: DynamicStatus;
    claimWallpaperReveal: (source: string) => boolean;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export const ThemeProvider = ({ children }: { children: ReactNode }) => {
    const { user } = useAuth();
    const unavailable = useGateway((state) => state.unavailable);

    const [preview, setPreview] = useState<ThemePreview | null>(null);

    const preferences = {
        ...(user?.preferences ?? defaultUserPreferences),
        ...preview
    };

    const wallpaperSource = !user || !hasFlag(user.flags, UserFlags.VERIFIED) ? null
        : preview?.wallpaperPreviewUrl !== undefined ? preview.wallpaperPreviewUrl : getWallpaperUrl(preferences.homeWallpaper);
    const source = preferences.themeFromWallpaper ? wallpaperSource : null;
    const revealStateRef = useRef<{ userId: string | undefined; source: string | null; revealed: boolean } | null>(null);
    const claimWallpaperReveal = useCallback((nextSource: string) => {
        if (nextSource !== wallpaperSource) {
            return true;
        }
        let current = revealStateRef.current;
        if (!current || current.userId !== user?.id || current.source !== wallpaperSource) {
            current = { userId: user?.id, source: wallpaperSource, revealed: false };
            revealStateRef.current = current;
        }
        const shouldReveal = !current.revealed;
        current.revealed = true;
        return shouldReveal;
    }, [user?.id, wallpaperSource]);

    const [result, setResult] = useState<{
        source: string;
        palette: ImagePalette | null;
    } | null>(null);

    useEffect(() => {
        if (!source) return;

        let active = true;
        extractImagePalette(source).then((palette) => {
            if (active) {
                setResult({ source, palette });
            }
        });
        return () => { active = false; };
    }, [source]);

    const palette = source && result?.source === source ? result.palette : null;
    const dynamicStatus: DynamicStatus = !source
        ? 'idle'
        : result?.source !== source
            ? 'loading'
            : palette
                ? 'ready'
                : 'unavailable';

    useLayoutEffect(() => {
        const root = document.documentElement;

        const activePalette = unavailable ? { hue: 25, saturation: 1 } : palette;

        root.dataset.theme = activePalette ? 'dynamic' : preferences.themeColor;

        if (activePalette) {
            root.style.setProperty('--dynamic-hue', String(activePalette.hue));
            root.style.setProperty('--dynamic-saturation', String(activePalette.saturation));
        } else {
            root.style.removeProperty('--dynamic-hue');
            root.style.removeProperty('--dynamic-saturation');
        }
    }, [preferences.themeColor, palette, unavailable]);

    const value = useMemo(() => ({
        setPreview,
        dynamicStatus,
        claimWallpaperReveal
    }), [dynamicStatus, claimWallpaperReveal]);

    return (
        <ThemeContext.Provider value={value}>
            {children}
        </ThemeContext.Provider>
    );
};

export const useTheme = () => {
    const context = useContext(ThemeContext);

    if (!context) {
        throw new Error('useTheme must be used within ThemeProvider');
    }

    return context;
};

export const useThemePreview = (preview: ThemePreview | null) => {
    const { setPreview } = useTheme();

    const enabled = preview !== null;
    const color = preview?.themeColor;
    const dynamic = preview?.themeFromWallpaper;
    const wallpaper = preview?.homeWallpaper;
    const wallpaperPreviewUrl = preview?.wallpaperPreviewUrl;

    useLayoutEffect(() => {
        if (!enabled) return;

        const override: ThemePreview = {};

        if (color !== undefined) {
            override.themeColor = color;
        }

        if (dynamic !== undefined) {
            override.themeFromWallpaper = dynamic;
        }

        if (wallpaper !== undefined) {
            override.homeWallpaper = wallpaper;
        }

        if (wallpaperPreviewUrl !== undefined) {
            override.wallpaperPreviewUrl = wallpaperPreviewUrl;
        }

        setPreview(override);

        return () => setPreview(null);
    }, [enabled, color, dynamic, wallpaper, wallpaperPreviewUrl, setPreview]);
};
