import { isMarketplaceIcon, isMiniAppId } from '@deskelio/shared'

export const localMiniAppPath = '/apps/marketplace/local-preview';

export interface LocalMiniApp {
    name: string;
    html: string;
    iconUrl?: string;
    directory?: ReadableDirectory;
}

type ReadableDirectory = FileSystemDirectoryHandle & {
    requestPermission?: (options: { mode: 'read' }) => Promise<PermissionState>;
};

type DirectoryWindow = Window & {
    showDirectoryPicker?: (options: { id: string; mode: 'read' }) => Promise<ReadableDirectory>;
};

export const supportsLocalDirectory = () => typeof window !== 'undefined'
    && typeof (window as DirectoryWindow).showDirectoryPicker === 'function';

const blockSize = 512;
const maxArchiveSize = 8 * 1024 * 1024;
const maxDocumentSize = 2 * 1024 * 1024;
const maxIconSize = 64 * 1024;
const decoder = new TextDecoder('utf-8', { fatal: true });

async function decompress(file: File) {
    if (file.size === 0 || file.size > maxArchiveSize) throw new Error('Invalid npm archive size');
    const reader = file.stream().pipeThrough(new DecompressionStream('gzip')).getReader();
    const chunks: Uint8Array[] = [];
    let length = 0;
    for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        length += value.byteLength;
        if (length > maxArchiveSize) {
            await reader.cancel();
            throw new Error('Uncompressed archive is too large');
        }
        chunks.push(value);
    }

    const archive = new Uint8Array(length);
    let offset = 0;
    for (const chunk of chunks) {
        archive.set(chunk, offset);
        offset += chunk.byteLength;
    }
    return archive;
}

function readPackage(archive: Uint8Array) {
    const files = new Map<string, Uint8Array>();
    const decodeField = (field: Uint8Array) => {
        const end = field.indexOf(0);
        return decoder.decode(end < 0 ? field : field.subarray(0, end));
    };
    for (let offset = 0; offset + blockSize <= archive.length;) {
        const header = archive.subarray(offset, offset + blockSize);
        if (header.every((byte) => byte === 0)) return files;

        const length = decodeField(header.subarray(124, 136)).trim();
        if (!/^[0-7]+$/.test(length)) throw new Error('Invalid tar entry size');
        const size = Number.parseInt(length, 8);
        const start = offset + blockSize;
        const next = start + Math.ceil(size / blockSize) * blockSize;
        if (next > archive.length) throw new Error('Incomplete tar entry');

        const path = decodeField(header.subarray(0, 100));
        const type = header[156];
        if ((type === 0 || type === 48) && header.subarray(345, 500).every((byte) => byte === 0)
            && path.startsWith('package/')) {
            const name = path.slice('package/'.length);
            if (name === 'mini-app.json' || name === 'marketplace.html' || isMarketplaceIcon(name)) {
                if (files.has(name)) throw new Error('Duplicate package file');
                files.set(name, archive.subarray(start, start + size));
            }
        }
        offset = next;
    }
    throw new Error('Incomplete npm archive');
}

async function readPreview(getFile: (name: string, limit: number) => Promise<Uint8Array | undefined>) {
    const [manifestFile, documentFile] = await Promise.all([
        getFile('mini-app.json', 16 * 1024),
        getFile('marketplace.html', maxDocumentSize)
    ]);
    if (!manifestFile || !documentFile) {
        throw new Error('Missing or oversized marketplace files');
    }

    const manifest: unknown = JSON.parse(decoder.decode(manifestFile));
    if (!manifest || typeof manifest !== 'object') throw new Error('Invalid mini-app manifest');
    const { id, name, runtime, icon } = manifest as { id?: unknown; name?: { en?: unknown }; runtime?: unknown; icon?: unknown };
    const title = name?.en;
    if (!isMiniAppId(id) || typeof title !== 'string' || !title.trim() || title.length > 100 || runtime !== 'sandboxed-html-v1') {
        throw new Error('Unsupported mini-app manifest');
    }

    const html = decoder.decode(documentFile);
    if (!/^\s*<!doctype html>/i.test(html)) throw new Error('Invalid marketplace HTML');
    const app: LocalMiniApp = { name: title, html };
    if (isMarketplaceIcon(icon)) {
        const bytes = await getFile(icon, maxIconSize);
        if (bytes) {
            const mime = icon.endsWith('.svg') ? 'image/svg+xml' : icon.endsWith('.png') ? 'image/png' : 'image/webp';
            app.iconUrl = 'data:' + mime + ';base64,' + btoa(String.fromCharCode(...bytes));
        }
    }
    return app;
}

export async function readLocalMiniAppPackage(file: File): Promise<LocalMiniApp> {
    const files = readPackage(await decompress(file));
    return readPreview(async (name, limit) => {
        const bytes = files.get(name);
        return bytes && bytes.byteLength <= limit ? bytes : undefined;
    });
}

export async function readLocalMiniAppFolder(files: File[]): Promise<LocalMiniApp> {
    const rootFiles = new Map<string, File>();
    for (const file of files) {
        const parts = file.webkitRelativePath.split('/');
        if (parts.length === 2) rootFiles.set(parts[1], file);
    }

    return readPreview(async (name, limit) => {
        const file = rootFiles.get(name);
        return file && file.size <= limit ? new Uint8Array(await file.arrayBuffer()) : undefined;
    });
}

export async function readLocalMiniAppDirectory(directory: ReadableDirectory): Promise<LocalMiniApp> {
    if (directory.requestPermission && await directory.requestPermission({ mode: 'read' }) !== 'granted') {
        throw new DOMException('Read access is required', 'NotAllowedError');
    }

    const app = await readPreview(async (name, limit) => {
        try {
            const file = await (await directory.getFileHandle(name)).getFile();
            return file.size <= limit ? new Uint8Array(await file.arrayBuffer()) : undefined;
        } catch (error) {
            if (error instanceof DOMException && error.name === 'NotFoundError') return undefined;
            throw error;
        }
    });
    return { ...app, directory };
}

export async function selectLocalMiniAppDirectory(): Promise<LocalMiniApp | undefined> {
    let directory: ReadableDirectory | undefined;
    try {
        directory = await (window as DirectoryWindow).showDirectoryPicker?.({ id: 'deskelio-mini-app', mode: 'read' });
    } catch (error) {
        if (error instanceof DOMException && error.name === 'AbortError') return undefined;
        throw error;
    }
    if (!directory) throw new Error('Directory access is unavailable in this browser');
    return readLocalMiniAppDirectory(directory);
}

const developerModeKey = 'deskelio:developer-mode';
const previewStore = 'previews';
let database: Promise<IDBDatabase> | undefined;

export function readDeveloperMode(): boolean {
    try {
        return localStorage.getItem(developerModeKey) === 'true';
    } catch {
        return false;
    }
}

export function writeDeveloperMode(enabled: boolean) {
    localStorage.setItem(developerModeKey, String(enabled));
}

function openPreviewDatabase() {
    return database ??= new Promise<IDBDatabase>((resolve, reject) => {
        const request = indexedDB.open('deskelio-local-mini-apps', 1);
        request.onupgradeneeded = () => { request.result.createObjectStore(previewStore); };
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
    }).catch((error: unknown) => {
        database = undefined;
        throw error;
    });
}

export async function readLocalPreview(userId: string): Promise<LocalMiniApp | null> {
    const db = await openPreviewDatabase();
    return new Promise((resolve, reject) => {
        const request = db.transaction(previewStore).objectStore(previewStore).get(userId);
        request.onsuccess = () => resolve(request.result ?? null);
        request.onerror = () => reject(request.error);
    });
}

export async function writeLocalPreview(userId: string, app: LocalMiniApp | null) {
    const db = await openPreviewDatabase();
    return new Promise<void>((resolve, reject) => {
        const transaction = db.transaction(previewStore, 'readwrite');
        const store = transaction.objectStore(previewStore);
        if (app) store.put(app, userId);
        else store.delete(userId);
        transaction.oncomplete = () => resolve();
        transaction.onabort = () => reject(transaction.error);
    });
}
