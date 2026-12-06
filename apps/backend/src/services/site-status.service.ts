import { defaultSiteStatus, type SiteStatus, type SiteStatusUpdate } from '@deskelio/shared'
import { AppDataSource } from '../db'
import { SiteState } from '../entities/site-state.entity'

type Listener = (status: SiteStatus, maintenanceChanged: boolean) => void | Promise<void>;

export class SiteStatusService {
    private static state: SiteState | null = null;
    private static timer: ReturnType<typeof setTimeout> | undefined;
    private static readonly listeners = new Set<Listener>();

    static get(): SiteStatus {
        const state = this.state;
        if (!state) return defaultSiteStatus;

        const active = state.announcementMessage && (!state.announcementExpiresAt || state.announcementExpiresAt.getTime() > Date.now());

        return {
            maintenance: {
                enabled: state.maintenanceEnabled,
                message: state.maintenanceMessage
            },
            announcement: active ? {
                message: state.announcementMessage,
                level: state.announcementLevel,
                expiresAt: state.announcementExpiresAt?.toISOString() ?? null
            } : null,
            updatedAt: state.updatedAt.toISOString()
        };
    }

    static async load() {
        const repo = AppDataSource.getRepository(SiteState);
        let state = await repo.findOneBy({ id: 1 });
        if (!state) {
            await repo.upsert({
                id: 1,
                maintenanceEnabled: false,
                maintenanceMessage: '',
                announcementMessage: '',
                announcementLevel: 'info',
                announcementExpiresAt: null
            }, ['id']);
        
            state = await repo.findOneByOrFail({ id: 1 });
        }

        this.state = state;
        this.scheduleExpiration();
    }

    static subscribe(listener: Listener) {
        this.listeners.add(listener);
        return () => { this.listeners.delete(listener); };
    }

    static async update(patch: SiteStatusUpdate) {
        const previous = this.get().maintenance.enabled;
        
        const state = await AppDataSource.transaction(async (manager) => {
            const repository = manager.getRepository(SiteState);
            const row = await repository.findOneOrFail({ where: { id: 1 }, lock: { mode: 'pessimistic_write' } });

            if (patch.maintenance) {
                row.maintenanceEnabled = patch.maintenance.enabled;
                row.maintenanceMessage = patch.maintenance.message;
            }

            if (patch.announcement !== undefined) {
                row.announcementMessage = patch.announcement?.message ?? '';
                row.announcementLevel = patch.announcement?.level ?? 'info';
                row.announcementExpiresAt = patch.announcement?.expiresAt ? new Date(patch.announcement.expiresAt) : null;
            }

            return repository.save(row);
        });

        this.state = state;
        this.scheduleExpiration();
        this.notify(previous !== state.maintenanceEnabled);

        return this.get();
    }

    private static notify(maintenanceChanged: boolean) {
        const status = this.get();
        for (const listener of this.listeners) {
            try {
                Promise.resolve(listener(status, maintenanceChanged)).catch((error) => console.error('Site status notification:', error));
            } catch (err) {
                console.error('Site status notification:', err);
            }
        }
    }

    private static scheduleExpiration() {
        clearTimeout(this.timer);
        const expiration = this.state?.announcementExpiresAt?.getTime();
        if (!expiration || expiration <= Date.now() || !this.state?.announcementMessage) return;

        this.timer = setTimeout(() => {
            if (expiration > Date.now()) {
                this.scheduleExpiration();
            } else {
                this.notify(false);
            }
        }, Math.min(expiration - Date.now(), 2_147_483_647));

        this.timer.unref();
    }
}
