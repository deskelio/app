import { cpus, freemem, totalmem, uptime } from 'node:os'
import { statfs } from 'node:fs/promises'
import { setTimeout } from 'node:timers/promises'
import type { MonitoringMetrics } from '@deskelio/shared'
import { AdmissionService } from './admission.service'

const cpuTimes = () => cpus().reduce((sum, cpu) => {
    sum.idle += cpu.times.idle;
    sum.total += Object.values(cpu.times).reduce((total, value) => total + value, 0);
    return sum;
}, { idle: 0, total: 0 });

export class MonitoringService {
    private static cached: MonitoringMetrics | null = null;
    private static pending: Promise<MonitoringMetrics> | null = null;

    static async get(): Promise<MonitoringMetrics> {
        if (this.cached && Date.now() - Date.parse(this.cached.sampledAt) < 4000) return this.cached;
        if (this.pending) return this.pending;
        this.pending = this.sample();
        try {
            this.cached = await this.pending;
            return this.cached;
        } finally {
            this.pending = null;
        }
    }

    private static async sample(): Promise<MonitoringMetrics> {
        const before = cpuTimes();
        const diskPromise = statfs(process.cwd()).then((stats) => ({
            total: stats.blocks * stats.bsize,
            used: (stats.blocks - stats.bfree) * stats.bsize,
            available: stats.bavail * stats.bsize
        })).catch(() => null);
        await setTimeout(250);
        const after = cpuTimes();
        const elapsed = after.total - before.total;
        const total = totalmem();
        const available = freemem();
        return {
            sampledAt: new Date().toISOString(),
            gateway: AdmissionService.status(),
            cpu: {
                usagePercent: elapsed > 0 ? Math.max(0, Math.min(100, (1 - (after.idle - before.idle) / elapsed) * 100)) : null,
                cores: cpus().length
            },
            memory: { total, used: total - available, available },
            disk: await diskPromise,
            uptimeSeconds: uptime(),
            process: { uptimeSeconds: process.uptime(), memoryBytes: process.memoryUsage().rss }
        };
    }
}
