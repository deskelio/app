import { describe, expect, it } from 'vitest'
import { parseConfig } from '../src/config'

const environment = (overrides: NodeJS.ProcessEnv = {}) => ({
    NODE_ENV: 'DEV',
    APP_URL: 'http://localhost:5173',
    JWT_SECRET: 'test-secret-with-at-least-thirty-two-characters',
    DB_USERNAME: 'test',
    DB_PASSWORD: 'test',
    DB_DATABASE: 'test',
    ...overrides
});

describe('backend configuration', () => {
    it('parses ports and development defaults without enabling schema sync', () => {
        const config = parseConfig(environment());

        expect(config.PORT).toBe(3000);
        expect(config.DB_PORT).toBe(5432);
        expect(config.DB_AUTO_SYNC).toBe(false);
        expect(config.WEB_ORIGINS).toContain('http://localhost:5173');
    });

    it('parses and deduplicates origins and trusted proxy ranges', () => {
        const config = parseConfig(environment({
            PORT: '4000',
            WEB_ORIGINS: ' https://example.com,https://example.com, http://localhost:5173 ',
            TRUST_PROXY: 'loopback, 192.168.1.0/24, ::1, 2001:db8::/32'
        }));
        
        expect(config.PORT).toBe(4000);
        expect(config.WEB_ORIGINS).toEqual(['https://example.com', 'http://localhost:5173']);
        expect(config.TRUST_PROXY).toEqual(['loopback', '192.168.1.0/24', '::1', '2001:db8::/32']);
    });

    it('allows an explicit empty origin list for native-only clients', () => {
        expect(parseConfig(environment({ WEB_ORIGINS: '' })).WEB_ORIGINS).toEqual([]);
    });

    it('only enables sync when explicitly requested in DEV', () => {
        expect(parseConfig(environment({ DB_AUTO_SYNC: 'true' })).DB_AUTO_SYNC).toBe(true);
        expect(() => parseConfig(environment({ NODE_ENV: 'production', DB_AUTO_SYNC: 'true' }))).toThrow('DB_AUTO_SYNC');
    });

    it.each([
        ['JWT_SECRET', ''], ['JWT_SECRET', 'short'], ['JWT_SECRET', ' '.repeat(40)],
        ['DB_USERNAME', ''], ['DB_PASSWORD', ''], ['DB_DATABASE', ''], ['DB_HOST', ''],
        ['PORT', '0'], ['PORT', '65536'], ['PORT', 'abc'], ['DB_PORT', '3.5'],
        ['DB_AUTO_SYNC', 'yes'], ['NODE_ENV', 'unknown'],
        ['WEB_ORIGINS', '*'], ['WEB_ORIGINS', 'null'], ['WEB_ORIGINS', 'https://example.com/'],
        ['WEB_ORIGINS', 'https://example.com/path'], ['WEB_ORIGINS', 'ftp://example.com'],
        ['TRUST_PROXY', 'true'], ['TRUST_PROXY', '192.168.1.0/33'], ['TRUST_PROXY', '::1/129'],
        ['TRUST_PROXY', '::1/-1'], ['TRUST_PROXY', '127.0.0.1/8/1']
    ])('rejects invalid %s: %s', (key, value) => {
        expect(() => parseConfig(environment({ [key]: value }))).toThrow(key);
    });

    it('never includes environment secrets in validation errors', () => {
        const secret = 'sensitive-but-short';
        
        try {
            parseConfig(environment({ JWT_SECRET: secret }));
            expect.unreachable();
        } catch (error) {
            expect((error as Error).message).toContain('JWT_SECRET');
            expect((error as Error).message).not.toContain(secret);
        }
    });
});
