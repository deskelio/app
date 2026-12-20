import { isMarketplaceApp, isMarketplaceIcon, isMarketplaceRepository, isMarketplaceRevision, normalizeMarketplaceApps, type MarketplaceApp } from '@deskelio/shared'
import { UserAPI } from '@/api/UserAPI'

export type { MarketplaceApp } from '@deskelio/shared'

const github = 'https://api.github.com';
const rawGithub = 'https://raw.githubusercontent.com';
const organization = 'deskelio';
const maxArtifactSize = 2 * 1024 * 1024;

interface Repository {
    name: string;
    description: string | null;
    default_branch: string;
    visibility: string;
    owner: { login: string };
}

async function githubFetch(url: string, options?: Pick<RequestInit, 'method' | 'cache'>) {
    const response = await fetch(url, { ...options, signal: AbortSignal.timeout(10000), credentials: 'omit', redirect: 'error' });
    if (!response.ok) throw new Error('GitHub request failed: ' + response.status);
    return response;
}

function sourceUrl(app: Pick<MarketplaceApp, 'repository' | 'revision'>, filename: string) {
    return [rawGithub, organization, encodeURIComponent(app.repository), app.revision, filename].join('/');
}

async function readManifest(repository: Repository) {
    try {
        const name = repository.name.toLowerCase();
        if (!isMarketplaceRepository(name)) return undefined;
        const commit = await githubFetch(github + '/repos/' + organization + '/' + name + '/commits/' + encodeURIComponent(repository.default_branch));
        const { sha } = await commit.json() as { sha: string };
        if (!isMarketplaceRevision(sha)) return undefined;

        const source = { repository: name, revision: sha };
        const response = await githubFetch(sourceUrl(source, 'mini-app.json'));
        const manifest = await response.json() as { runtime?: unknown; id?: unknown; name?: { en?: unknown }; icon?: unknown } | null;
        if (manifest?.runtime !== 'sandboxed-html-v1') return undefined;
        const app = { ...source, id: manifest.id, name: manifest.name?.en, description: repository.description ?? '',
            ...(isMarketplaceIcon(manifest.icon) && { icon: manifest.icon }) };
        if (!isMarketplaceApp(app)) return undefined;
        const artifact = await githubFetch(sourceUrl(app, 'marketplace.html'), { method: 'HEAD' });
        const size = artifact.headers.get('content-length');
        if (size !== null && (Number(size) <= 0 || Number(size) > maxArtifactSize)) return undefined;
        return app;
    } catch (error) {
        if (error instanceof SyntaxError || (error instanceof Error && ['GitHub request failed: 404', 'GitHub request failed: 409'].includes(error.message))) {
            return undefined;
        }
        throw error;
    }
}

async function discoverApps() {
    const apps = new Map<string, MarketplaceApp>();
    for (let page = 1; ; page++) {
        const response = await githubFetch(github + '/orgs/' + organization + '/repos?type=public&per_page=100&page=' + page);
        const repositories = await response.json() as Repository[];
        const eligible = repositories.filter((repo) => repo.visibility === 'public'
            && repo.owner.login.toLowerCase() === organization && /^mini-app-.+/i.test(repo.name));
        const manifests = await Promise.all(eligible.map(readManifest));
        for (const app of manifests) {
            if (app && !apps.has(app.id)) apps.set(app.id, app);
        }
        if (repositories.length < 100) break;
    }
    return [...apps.values()].sort((a, b) => a.name.localeCompare(b.name));
}

let catalog: { expires: number; request: Promise<MarketplaceApp[]> } | undefined;

export function loadMarketplace() {
    if (catalog && catalog.expires > Date.now()) return catalog.request;
    const request = discoverApps().catch((error: unknown) => {
        catalog = undefined;
        throw error;
    });
    catalog = { expires: Date.now() + 5 * 60 * 1000, request };
    return request;
}

const migrations = new Map<string, Promise<void>>();

export function migrateLocalMarketplaceApps(userId: string) {
    const pending = migrations.get(userId);
    if (pending) return pending;

    const migration = (async () => {
        const key = 'deskelio:marketplace:' + userId;
        const stored = localStorage.getItem(key);
        if (!stored) return;
        const apps = normalizeMarketplaceApps(JSON.parse(stored));
        if (apps.length > 0) {
            const catalog = await loadMarketplace().catch(() => []);
            const install = apps.map((app) => catalog.find(({ id, repository }) =>
                id === app.id && repository === app.repository) ?? app);
            await UserAPI.updateMarketplace(userId, { install });
        }
        if (localStorage.getItem(key) === stored) localStorage.removeItem(key);
    })().finally(() => { migrations.delete(userId); });
    migrations.set(userId, migration);
    return migration;
}

export function marketplaceIconUrl(app: MarketplaceApp): string | undefined {
    return app.icon ? sourceUrl(app, app.icon) : undefined;
}

export async function loadMarketplaceDocument(app: MarketplaceApp) {
    if (!isMarketplaceApp(app)) throw new Error('Invalid mini-app installation');
    const metadata = await githubFetch(github + '/repos/' + organization + '/' + encodeURIComponent(app.repository), { cache: 'no-store' });
    const repository = await metadata.json() as Repository;
    if (repository.visibility !== 'public' || repository.owner.login.toLowerCase() !== organization
        || repository.name.toLowerCase() !== app.repository) {
        throw new Error('Mini-app repository is unavailable');
    }

    const response = await githubFetch(sourceUrl(app, 'marketplace.html'));
    const reader = response.body?.getReader();
    if (!reader) throw new Error('Marketplace artifact has no body');

    const decoder = new TextDecoder();
    let document = '';
    let size = 0;
    for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        size += value.byteLength;
        if (size > maxArtifactSize) {
            await reader.cancel();
            throw new Error('Marketplace artifact is too large');
        }
        document += decoder.decode(value, { stream: true });
    }
    document += decoder.decode();
    if (!/^\s*<!doctype html>/i.test(document)) throw new Error('Invalid marketplace HTML');
    return document;
}
