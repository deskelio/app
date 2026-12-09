import type { EntityManager } from 'typeorm'
import { AppDataSource } from '../db'
import { SiteState } from '../entities/site-state.entity'

export class SiteStateRepository {
    constructor(
        private readonly manager: EntityManager = AppDataSource.manager
    ) {}

    private get repo() {
        return this.manager.getRepository(SiteState);
    }

    async loadOrCreate() {
        let state = await this.repo.findOneBy({ id: 1 });
        if (!state) {
            await this.repo.upsert({
                id: 1,
                maintenanceEnabled: false,
                maintenanceMessage: '',
                announcementMessage: '',
                announcementLevel: 'info',
                announcementExpiresAt: null
            }, ['id']);
            state = await this.repo.findOneByOrFail({ id: 1 });
        }
        return state;
    }

    findForUpdate() {
        return this.repo.findOneOrFail({ where: { id: 1 }, lock: { mode: 'pessimistic_write' } });
    }

    save(state: SiteState) {
        return this.repo.save(state);
    }
}
