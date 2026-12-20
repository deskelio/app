import { randomUUID } from 'crypto'
import { mkdir, writeFile, unlink, access } from 'fs/promises'
import { fileURLToPath } from 'url'
import path from 'path'
import sharp, { type Region } from 'sharp'
import { getHomeWallpaperFilename, type ImageCrop } from '@deskelio/shared'
import { HttpError } from './http-errors'

export const imageDirectory = fileURLToPath(new URL('../../uploads/images/', import.meta.url));

export const maxImageBytes = 20 * 1024 * 1024;
export const maxUploadBytes = 40 * 1024 * 1024;
let activeEncodings = 0;

const imageError = (code: string, statusCode: number) => new HttpError(statusCode, code, 'Error');

const encodeImageBuffer = async (buffer: Buffer, crop?: ImageCrop) => {
    if (buffer.length > maxImageBytes) {
        throw imageError('WALLPAPER_TOO_LARGE', 413);
    }
    
    let image: Buffer;
    let format: 'jpg' | 'gif' = 'jpg';

    try {
        const input = sharp(buffer, {
            page: 0,
            pages: 1,
            limitInputPixels: 40_000_000
        });

        const metadata = await input.metadata();

        if (!['jpeg', 'png', 'webp', 'gif'].includes(metadata.format)) {
            throw new Error();
        }

        let region: Region | undefined;
        if (crop) {
            const rotated = [5, 6, 7, 8].includes(metadata.orientation ?? 1);
            const width = rotated ? metadata.height : metadata.width;
            const height = metadata.pageHeight ?? (rotated ? metadata.width : metadata.height);
            const left = Math.min(width - 1, Math.max(0, Math.round(crop.x * width)));
            const top = Math.min(height - 1, Math.max(0, Math.round(crop.y * height)));
            region = {
                left, top,
                width: Math.max(1, Math.min(width - left, Math.round(crop.width * width))),
                height: Math.max(1, Math.min(height - top, Math.round(crop.height * height)))
            };
        }
        if (metadata.format === 'gif') {
            image = region ? await sharp(buffer, { animated: true, limitInputPixels: 40_000_000 })
                .extract(region).gif({ effort: 3 }).toBuffer() : buffer;
            format = 'gif';
        } else {
            const oriented = input.rotate();
            image = await (region ? oriented.extract(region) : oriented)
                .flatten({ background: '#ffffff' })
                .jpeg({ quality: 95, chromaSubsampling: '4:4:4', mozjpeg: true })
                .toBuffer();
        }
    } catch {
        throw imageError('INVALID_WALLPAPER', 422);
    }

    if (image.length > maxImageBytes) {
        throw imageError('WALLPAPER_TOO_LARGE', 413);
    }

    return { image, format };
};

export const encodeImage = async (buffer: Buffer, crop?: ImageCrop) => {
    if (activeEncodings >= 2) {
        throw imageError('UPLOAD_BUSY', 429);
    }

    activeEncodings++;

    try {
        return await encodeImageBuffer(buffer, crop);
    } finally {
        activeEncodings--;
    }
};

export const storeImage = async (buffer: Buffer, crop?: ImageCrop) => {
    const uuid = randomUUID();

    const { image, format } = await encodeImage(buffer, crop);
    const id = format === 'gif' ? `${uuid}.gif` : uuid;

    await mkdir(imageDirectory, { recursive: true });
    await writeFile(path.join(imageDirectory, `${uuid}.${format}`), image, { flag: 'wx' });

    return id;
};

export const removeImage = async (id: string) => {
    const filename = getHomeWallpaperFilename(id);
    if (filename) {
        await unlink(path.join(imageDirectory, filename));
    }
};

export const imageExists = async (id: string) => {
    const filename = getHomeWallpaperFilename(id);
    if (!filename) {
        throw imageError('INVALID_WALLPAPER', 422);
    }

    try {
        await access(path.join(imageDirectory, filename));
    } catch {
        throw imageError('INVALID_WALLPAPER', 422);
    }
};
