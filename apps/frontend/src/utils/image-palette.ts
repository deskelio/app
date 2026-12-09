export interface ImagePalette {
    hue: number;
    saturation: number;
    colors: string[];
}

const cache = new Map<string, Promise<ImagePalette | null>>();

const loadPalette = async (url: string): Promise<ImagePalette | null> => {
    const image = new Image();
    image.crossOrigin = 'anonymous';
    image.referrerPolicy = 'no-referrer';
    image.src = url;

    let timeout: ReturnType<typeof setTimeout> | undefined;

    try {
        const [, { Vibrant }, { converter, formatHex }] = await Promise.race([
            Promise.all([image.decode(), import('node-vibrant/browser'), import('culori')]),
            new Promise<never>((_, reject) => {
                timeout = setTimeout(() => reject(new Error('Image loading timed out')), 10000);
            })
        ]);

        let palette = await Vibrant.from(image).maxDimension(128).getPalette();
        if (!Object.values(palette).some((color) => color && color.population > 0)) {
            palette = await Vibrant.from(image).maxDimension(128).clearFilters().getPalette();
        }
        const swatches = Object.values(palette)
            .filter((color) => color !== null)
            .filter((color) => color.population > 0)
            .sort((left, right) => right.population - left.population);
        const color = swatches[0] ? converter('oklch')(swatches[0].hex) : null;
        if (!color) {
            return null;
        }

        const colors: string[] = [];
        const rgb = (hex: string) => [1, 3, 5].map((offset) => parseInt(hex.slice(offset, offset + 2), 16));
        const add = (hex: string) => {
            const channels = rgb(hex);
            if (colors.every((existing) => Math.hypot(...rgb(existing).map((value, index) => value - channels[index])) > 32)) {
                colors.push(hex.toLowerCase());
            }
        };
        for (const swatch of swatches) {
            add(swatch.hex);
            if (colors.length === 3) {
                break;
            }
        }
        for (const offset of [-0.18, 0.18, -0.36, 0.36, -0.54, 0.54, -0.72, 0.72]) {
            if (colors.length === 3) {
                break;
            }
            const hex = formatHex({ ...color, l: Math.max(0.05, Math.min(0.95, color.l + offset)) });
            if (hex) {
                add(hex);
            }
        }
        const isNeutral = color.c < 0.005;
        return {
            hue: isNeutral ? 135 : color.h ?? 135,
            saturation: isNeutral ? 0 : Math.min(1.2, color.c / 0.14),
            colors
        };
    } catch {
        return null;
    } finally {
        clearTimeout(timeout);
        image.src = '';
    }
};

export const extractImagePalette = (url: string): Promise<ImagePalette | null> => {
    const cached = cache.get(url);
    if (cached) {
        return cached;
    }

    const result = loadPalette(url).then((palette) => {
        if (!palette && cache.get(url) === result) {
            cache.delete(url);
        }
        return palette;
    });

    if (cache.size >= 10) {
        cache.delete(cache.keys().next().value!);
    }
    cache.set(url, result);
    return result;
};
