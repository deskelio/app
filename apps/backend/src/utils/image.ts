import { randomUUID } from 'crypto'
import { mkdir, writeFile, unlink, access } from 'fs/promises'
import { fileURLToPath } from 'url'
import path from 'path'
import sharp from 'sharp'
import { getHomeWallpaperFilename } from '@deskelio/shared'
import { HttpError } from './http-errors'

export const imageDirectory = fileURLToPath(new URL('../../uploads/images/', import.meta.url));

export const maxImageBytes = 20 * 1024 * 1024;
export const maxUploadBytes = 40 * 1024 * 1024;
let activeEncodings = 0;

const imageError = (code: string, statusCode: number) => new HttpError(statusCode, code, 'Error');

const encodeImageBuffer = async (buffer: Buffer) => {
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

        if (metadata.format === 'gif') {
            // Keep the validated GIF unchanged: decoding every frame rejects ordinary
            // animations and can consume far more memory than the 20 MiB input.
            image = buffer;
            format = 'gif';
        } else {
            image = await input
                .rotate()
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

export const encodeImage = async (buffer: Buffer) => {
    if (activeEncodings >= 2) {
        throw imageError('UPLOAD_BUSY', 429);
    }

    activeEncodings++;

    try {
        return await encodeImageBuffer(buffer);
    } finally {
        activeEncodings--;
    }
};

export const storeImage = async (buffer: Buffer) => {
    const uuid = randomUUID();

    const { image, format } = await encodeImage(buffer);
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
