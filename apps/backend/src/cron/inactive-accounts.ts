import { Cron } from 'croner'
import { userRepository } from '../repositories/user.repository'
import { UserService } from '../services/user.service'

export class InactiveAccountsCron {
    private static job: Cron | null = null;
    private static running = false;
    private static readonly batchSize = 100;
    private static readonly limit = 1000;

    private static cutoff(now = new Date()) {
        const cutoff = new Date(now);
        cutoff.setUTCFullYear(cutoff.getUTCFullYear() - 2);
        if (cutoff.getUTCMonth() !== now.getUTCMonth()) {
            cutoff.setUTCDate(0);
        }
        return cutoff;
    }

    private static async purge() {
        if (this.running) {
            return null;
        }
        this.running = true;
        const cutoff = this.cutoff();
        const result = { cutoff: cutoff.toISOString(), examined: 0, deleted: 0, skipped: 0, failed: 0, limit: this.limit };
        let afterId: string | undefined;
        try {
            while (result.examined < this.limit) {
                const remaining = Math.min(this.batchSize, this.limit - result.examined);
                const users = await userRepository.findInactiveIds(cutoff, remaining, afterId);
                if (!users.length) {
                    break;
                }
                for (const { id } of users) {
                    afterId = id;
                    result.examined++;
                    try {
                        if (await UserService.delete(id, cutoff)) {
                            result.deleted++;
                        } else {
                            result.skipped++;
                        }
                    } catch (error) {
                        result.failed++;
                        console.error('Inactive account cleanup:', error);
                    }
                }
            }
            return result;
        } finally {
            this.running = false;
        }
    }

    static start() {
        if (this.job) return;
        const run = async () => {
            try {
                const result = await this.purge();
                if (result) {
                    console.info('Inactive account cleanup:', result);
                }
            } catch (error) {
                console.error('Inactive account cleanup:', error);
            }
        };
        this.job = new Cron('0 0 * * *', {
            timezone: 'Europe/Paris',
            protect: true,
            unref: true
        }, run);
        void run();
    }

    static stop() {
        if (!this.job) return;
        this.job.stop();
        this.job = null;
    }
}
