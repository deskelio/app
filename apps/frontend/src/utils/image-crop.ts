import type { ImageCrop } from '@deskelio/shared'

export const clampCropPosition = (value: number) => Math.max(0, Math.min(100, value));

export function getImageCrop(width: number, height: number, aspect: number, zoom: number, x: number, y: number): ImageCrop {
    const cropWidth = Math.min(width, height * aspect) / zoom;
    const cropHeight = cropWidth / aspect;
    return {
        x: (1 - cropWidth / width) * clampCropPosition(x) / 100,
        y: (1 - cropHeight / height) * clampCropPosition(y) / 100,
        width: cropWidth / width,
        height: cropHeight / height
    };
}
