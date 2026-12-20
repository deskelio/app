import { Cron } from 'croner'
import { AuthService } from '../services/auth.service'

export class ExpiredSessionsCron {
    private static job: Cron | null = null;

    static start() {
        if (this.job) return;
        const run = async () => {
            try {
                await AuthService.removeExpiredSessions();
            } catch (error) {
                console.error('Session cleanup:', error);
            }
        };
        this.job = new Cron('0 * * * *', {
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
