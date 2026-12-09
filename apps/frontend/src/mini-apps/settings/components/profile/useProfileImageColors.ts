import { useEffect, useState } from 'react'
import { extractImagePalette } from '@/utils/image-palette'

export function useProfileImageColors(file: File | null, source: string | null, count: number) {
    const [result, setResult] = useState<{ file: File | null; source: string | null; colors: string[] } | null>(null);
    useEffect(() => {
        if (!file && !source) return;
        let active = true;
        const objectUrl = file ? URL.createObjectURL(file) : null;
        const url = objectUrl ?? source!;
        void extractImagePalette(url).then((palette) => {
            if (active) {
                setResult({ file, source, colors: palette?.colors.slice(0, count) ?? [] });
            }
        });
        return () => {
            active = false;
            if (objectUrl) {
                URL.revokeObjectURL(objectUrl);
            }
        };
    }, [file, source, count]);
    return result?.file === file && result?.source === source ? result.colors : [];
}
