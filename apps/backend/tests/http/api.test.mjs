import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { randomUUID } from 'node:crypto';
import { spawn, execFileSync } from 'node:child_process';
import { createServer } from 'node:net';
import { access } from 'node:fs/promises';
import pg from 'pg';

const { Client } = pg;
const password = 'Http-test-password-2026';
const origin = 'http://localhost:5173';
const database = `nodus_http_test_${randomUUID().replaceAll('-', '')}`;
let admin;
let store;
let child;
let containerName;
let created = false;
let base;
let output = '';
let startupError;
let owner;
let other;

async function freePort() {
    const server = createServer();
    await new Promise((resolve, reject) => { server.once('error', reject); server.listen(0, '127.0.0.1', resolve); });
    const port = server.address().port;
    await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
    return port;
}

async function request(path, { method = 'GET', token, body, headers = {} } = {}) {
    return fetch(`${base}${path}`, {
        method,
        headers: { ...(body === undefined ? {} : { 'Content-Type': 'application/json' }), ...(token ? { Authorization: `Bearer ${token}` } : {}), ...headers },
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: AbortSignal.timeout(5000)
    });
}

async function register(username) {
    const response = await request('/api/auth/register', {
        method: 'POST', headers: { 'X-Auth-Mode': 'bearer' },
        body: { username, password, password_confirmation: password, acceptedTerms: true }
    });
    expect(response.status).toBe(201);
    const { data } = await response.json();
    expect(data.token).toEqual(expect.any(String));
    return data;
}

async function createTodo(actor, title) {
    const response = await request('/api/users/@me/todos', { method: 'POST', token: actor.token, body: { title } });
    expect(response.status).toBe(201);
    return (await response.json()).data;
}

async function stopChild() {
    if (containerName) {
        try { execFileSync('docker', ['rm', '-f', containerName], { timeout: 10000, stdio: 'pipe' }); }
        catch (error) { if (!String(error.stderr).includes('No such container')) throw error; }
    }
    if (!child || child.exitCode !== null || child.signalCode !== null) return;
    await new Promise((resolve, reject) => {
        const timer = setTimeout(() => { child.kill('SIGKILL'); reject(new Error('Test API failed to stop')); }, 5000);
        child.once('exit', () => { clearTimeout(timer); resolve(); });
        child.kill();
    });
}

beforeAll(async () => {
    const env = process.env;
    if (!['localhost', '127.0.0.1'].includes(env.HTTP_TEST_DB_HOST) ||
        env.HTTP_TEST_DB_USERNAME !== 'nodus_test' || env.HTTP_TEST_DB_DATABASE !== 'nodus_http_test' || !env.HTTP_TEST_DB_PASSWORD) {
        throw new Error('HTTP tests require explicit loopback HTTP_TEST_DB_* settings for nodus_test/nodus_http_test. Normal DB_* settings are never used.');
    }
    const image = env.HTTP_TEST_API_IMAGE;
    if (image) {
        if (process.platform !== 'linux' || !/^ghcr\.io\/[a-z0-9._-]+\/nodus-api:sha-[a-f0-9]{40}$/.test(image)) {
            throw new Error('Container HTTP tests require Linux and an explicit Nodus API commit image.');
        }
    } else await access('build/app.js');
    const connection = {
        host: env.HTTP_TEST_DB_HOST, port: Number(env.HTTP_TEST_DB_PORT || 5432),
        user: env.HTTP_TEST_DB_USERNAME, password: env.HTTP_TEST_DB_PASSWORD,
        database: env.HTTP_TEST_DB_DATABASE, connectionTimeoutMillis: 5000
    };
    admin = new Client(connection);
    await admin.connect();
    // The generated identifier is never taken from an environment variable or user input.
    if (!/^nodus_http_test_[a-f0-9]{32}$/.test(database)) throw new Error('Unsafe generated database name');
    await admin.query(`CREATE DATABASE "${database}"`);
    created = true;
    store = new Client({ ...connection, database });
    await store.connect();
    const port = await freePort();
    base = `http://127.0.0.1:${port}`;
    const apiEnv = {
        NODE_ENV: 'DEV', PORT: String(port),
        DB_HOST: connection.host, DB_PORT: String(connection.port), DB_USERNAME: connection.user,
        DB_PASSWORD: connection.password, DB_DATABASE: database, DB_AUTO_SYNC: 'true',
        JWT_SECRET: randomUUID(), WEB_ORIGINS: origin, TRUST_PROXY: ''
    };
    if (image) {
        containerName = database.replaceAll('_', '-');
        child = spawn('docker', [
            'run', '--rm', '--pull=never', '--network', 'host', '--name', containerName,
            ...Object.keys(apiEnv).flatMap(key => ['--env', key]), image
        ], { env: { ...env, ...apiEnv }, stdio: ['ignore', 'pipe', 'pipe'] });
    } else {
        child = spawn(process.execPath, ['build/app.js'], {
            cwd: process.cwd(), env: { ...env, ...apiEnv },
            stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true
        });
    }
    child.on('error', error => { startupError = error; });
    for (const stream of [child.stdout, child.stderr]) stream.on('data', data => { output = (output + data.toString()).slice(-20000); });
    let ready = false;
    const deadline = Date.now() + 30000;
    while (Date.now() < deadline) {
        if (startupError || child.exitCode !== null) throw new Error(`Test API exited: ${startupError || output}`);
        try {
            const response = await request('/health');
            if (response.ok && (await response.json()).status === 'ok') { ready = true; break; }
        } catch { /* Wait for the real server, without mocking HTTP or PostgreSQL. */ }
        await new Promise(resolve => setTimeout(resolve, 200));
    }
    if (!ready) throw new Error(`Test API startup timed out:\n${output}`);
    owner = await register('http.owner');
    other = await register('http.other');
}, 45000);

afterAll(async () => {
    try { await stopChild(); }
    finally {
        try { if (store) await store.end(); }
        finally {
            try {
                if (created) await admin.query(`DROP DATABASE "${database}" WITH (FORCE)`);
            } finally { if (admin) await admin.end(); }
        }
    }
}, 15000);

describe('HTTP API with real PostgreSQL', () => {
    it('reports database readiness and persists registered users without plaintext passwords', async () => {
        const response = await request('/health');
        expect(response.status).toBe(200);
        expect(await response.json()).toEqual({ status: 'ok' });
        const result = await store.query('SELECT username, password FROM "user" ORDER BY username');
        expect(result.rows.map(row => row.username)).toEqual(['http.other', 'http.owner']);
        for (const row of result.rows) { expect(row.password).not.toBe(password); expect(row.password).toMatch(/^\$argon2/); }
    });
    it('rejects registration without accepted terms', async () => {
        const response = await request('/api/auth/register', {
            method: 'POST', headers: { 'X-Auth-Mode': 'bearer' },
            body: { username: 'no.terms', password, password_confirmation: password, acceptedTerms: false }
        });
        expect(response.status).toBe(422);
        expect((await response.json()).errors.acceptedTerms).toBe('TERMS_REQUIRED');
    });
    it('rejects duplicate usernames', async () => {
        const response = await request('/api/auth/register', {
            method: 'POST', headers: { 'X-Auth-Mode': 'bearer' },
            body: { username: 'http.owner', password, password_confirmation: password, acceptedTerms: true }
        });
        expect(response.status).toBe(409);
    });
    it('requires authentication for todo access', async () => {
        expect((await request('/api/users/@me/todos')).status).toBe(401);
    });
    it('accepts valid login credentials and rejects an incorrect password', async () => {
        const response = await request('/api/auth/login', { method: 'POST', headers: { 'X-Auth-Mode': 'bearer' }, body: { username: 'http.owner', password } });
        expect(response.status).toBe(200);
        const { data } = await response.json();
        expect((await request('/api/auth/sessions', { token: data.token })).status).toBe(200);
        expect((await request('/api/auth/login', { method: 'POST', headers: { 'X-Auth-Mode': 'bearer' }, body: { username: 'http.owner', password: 'wrong-password' } })).status).toBe(401);
    });
    it('creates, reads, updates and deletes a task, with real SQL persistence', async () => {
        const todo = await createTodo(owner, 'Persistent HTTP task');
        const list = await request('/api/users/@me/todos', { token: owner.token });
        expect((await list.json()).data).toEqual(expect.arrayContaining([expect.objectContaining({ id: todo.id, title: todo.title })]));
        const update = await request(`/api/users/@me/todos/${todo.id}`, { method: 'PATCH', token: owner.token, body: { title: 'Updated HTTP task', isCompleted: true } });
        expect(update.status).toBe(200);
        expect((await update.json()).data).toMatchObject({ title: 'Updated HTTP task', isCompleted: true });
        const stored = await store.query('SELECT title, "isCompleted" FROM todo WHERE id = $1', [todo.id]);
        expect(stored.rows).toEqual([{ title: 'Updated HTTP task', isCompleted: true }]);
        expect((await request(`/api/users/@me/todos/${todo.id}`, { method: 'DELETE', token: owner.token })).status).toBe(204);
        expect((await store.query('SELECT id FROM todo WHERE id = $1', [todo.id])).rowCount).toBe(0);
    });
    it('rejects invalid titles and malformed field types without inserting rows', async () => {
        const before = (await store.query('SELECT COUNT(*)::int AS count FROM todo')).rows[0].count;
        expect((await request('/api/users/@me/todos', { method: 'POST', token: owner.token, body: { title: 'x' } })).status).toBe(422);
        expect((await request('/api/users/@me/todos', { method: 'POST', token: owner.token, body: { title: 123 } })).status).toBe(400);
        expect((await store.query('SELECT COUNT(*)::int AS count FROM todo')).rows[0].count).toBe(before);
    });
    it('blocks another user from listing, creating, updating or deleting owner tasks', async () => {
        const todo = await createTodo(owner, 'Private owner task');
        const root = `/api/users/${owner.user.id}/todos`;
        for (const [method, suffix, body] of [['GET', '', undefined], ['POST', '', { title: 'Unauthorized task' }], ['PATCH', `/${todo.id}`, { title: 'Unauthorized update' }], ['DELETE', `/${todo.id}`, undefined]]) {
            expect((await request(root + suffix, { method, token: other.token, body })).status).toBe(403);
        }
        const ownList = await request('/api/users/@me/todos', { token: other.token });
        expect((await ownList.json()).data).not.toEqual(expect.arrayContaining([expect.objectContaining({ id: todo.id })]));
        expect((await request(`/api/users/@me/todos/${todo.id}`, { method: 'PATCH', token: other.token, body: { title: 'Still unauthorized' } })).status).toBe(404);
        expect((await store.query('SELECT title FROM todo WHERE id = $1', [todo.id])).rows[0].title).toBe('Private owner task');
    });
    it('enforces origin checks for cookie-authenticated mutations', async () => {
        const response = await request('/api/auth/login', { method: 'POST', headers: { Origin: origin }, body: { username: 'http.owner', password } });
        expect(response.status).toBe(200);
        const session = response.headers.getSetCookie().map(value => value.split(';')[0]).find(value => /^session=.+/.test(value));
        expect(session).toBeTruthy();
        expect((await request('/api/users/@me/todos', { method: 'POST', headers: { Cookie: session }, body: { title: 'Missing origin' } })).status).toBe(403);
        expect((await request('/api/users/@me/todos', { method: 'POST', headers: { Cookie: session, Origin: 'https://untrusted.invalid' }, body: { title: 'Untrusted origin' } })).status).toBe(403);
        expect((await request('/api/users/@me/todos', { method: 'POST', headers: { Cookie: session, Origin: origin }, body: { title: 'Trusted origin task' } })).status).toBe(201);
    });
    it('revokes a bearer session on logout', async () => {
        const login = await request('/api/auth/login', { method: 'POST', headers: { 'X-Auth-Mode': 'bearer' }, body: { username: 'http.other', password } });
        expect(login.status).toBe(200);
        const { data } = await login.json();
        expect((await request('/api/auth/logout', { method: 'POST', token: data.token })).status).toBe(204);
        expect((await request('/api/users/@me/todos', { token: data.token })).status).toBe(401);
    });
});
