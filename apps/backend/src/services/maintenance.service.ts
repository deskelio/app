import { defaultMaintenanceState, type MaintenanceState, type MaintenanceUpdate } from '@deskelio/shared'
import { mkdir, open, readFile, rename, unlink } from 'node:fs/promises'
import { watchFile, unwatchFile } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { randomUUID } from 'node:crypto'
import z from 'zod'
import { config } from '../config'

const stateSchema = z.strictObject({
    maintenance: z.strictObject({ enabled: z.boolean(), message: z.string().max(1000) }),
    updatedAt: z.iso.datetime().nullable()
}).transform((value) => ({ maintenance: value.maintenance, updatedAt: value.updatedAt ?? null }));
type Listener = (state: MaintenanceState, maintenanceChanged: boolean) => void | Promise<void>;

export class MaintenanceService {
    static readonly file = config.MAINTENANCE_FILE ? resolve(config.MAINTENANCE_FILE) : fileURLToPath(new URL('../../data/maintenance.json', import.meta.url));
    private static state: MaintenanceState = structuredClone(defaultMaintenanceState);
    private static queue: Promise<unknown> = Promise.resolve();
    private static readonly listeners = new Set<Listener>();

    static get(): MaintenanceState { return structuredClone(this.state); }

    static async load() {
        await mkdir(dirname(this.file), { recursive: true });
        try { this.state = stateSchema.parse(JSON.parse(await readFile(this.file, 'utf8'))); }
        catch (error) {
            if ((error as NodeJS.ErrnoException).code !== 'ENOENT') {
                throw error;
            }
            await this.persist(this.state);
        }
        watchFile(this.file, { interval: 2000, persistent: false }, () => {
            const reload = this.queue.then(async () => {
                const next = stateSchema.parse(JSON.parse(await readFile(this.file, 'utf8')));
                if (JSON.stringify(next) === JSON.stringify(this.state)) return;
                const changed = next.maintenance.enabled !== this.state.maintenance.enabled;
                this.state = next;
                this.notify(changed);
            });
            this.queue = reload.catch((error) => console.error('Maintenance file reload failed:', error.message));
        });
    }

    static dispose() { unwatchFile(this.file); }

    static subscribe(listener: Listener) {
        this.listeners.add(listener);
        return () => { this.listeners.delete(listener); };
    }

    static update(patch: MaintenanceUpdate): Promise<MaintenanceState> {
        const update = this.queue.then(async () => {
            const next = stateSchema.parse({ maintenance: patch.maintenance, updatedAt: new Date().toISOString() });
            await this.persist(next);
            const changed = next.maintenance.enabled !== this.state.maintenance.enabled;
            this.state = next;
            this.notify(changed);
            return this.get();
        });
        this.queue = update.catch(() => {});
        return update;
    }

    private static async persist(state: MaintenanceState) {
        const temporary = `${this.file}.${randomUUID()}.tmp`;
        try {
            const handle = await open(temporary, 'wx', 0o600);
            try { await handle.writeFile(JSON.stringify(state, null, 2) + '\n'); await handle.sync(); }
            finally { await handle.close(); }
            await rename(temporary, this.file);
        } catch (error) {
            await unlink(temporary).catch(() => {});
            throw error;
        }
    }

    private static notify(changed: boolean) {
        for (const listener of this.listeners) {
            try { Promise.resolve(listener(this.get(), changed)).catch((error) => console.error('Maintenance notification:', error)); }
            catch (error) { console.error('Maintenance notification:', error); }
        }
    }
}
