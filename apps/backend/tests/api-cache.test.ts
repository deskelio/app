import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { createServer } from '../src/server'

const server = createServer();
let origin: string;

beforeAll(async () => {
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const address = server.address();
    if (!address || typeof address === 'string') throw new Error('Missing test server address');
    origin = `http://127.0.0.1:${address.port}`;
});

afterAll(async () => {
    await new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
});

describe('API cache policy', () => {
    it.each([
        ['/api/maintenance', 200],
        ['/api/auth/sessions', 401],
        ['/api/nonexistent', 404]
    ] as const)('disables caching for %s', async (path, status) => {
        const response = await fetch(`${origin}${path}`);
        await response.text();
        expect(response.status).toBe(status);
        expect(response.headers.get('cache-control')).toBe('no-store');
    });

    it('does not apply the API policy outside /api', async () => {
        const response = await fetch(`${origin}/health`);
        await response.text();
        expect(response.headers.get('cache-control')).not.toBe('no-store');
    });
});
