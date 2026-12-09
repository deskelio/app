import { describe, expect, it } from 'vitest'
import { MonitoringService } from '../src/services/monitoring.service'

describe('monitoring', () => {
    it('returns bounded metrics and shares cached samples', async () => {
        const [metrics, concurrent] = await Promise.all([MonitoringService.get(), MonitoringService.get()]);
        expect(concurrent).toBe(metrics);
        expect(await MonitoringService.get()).toBe(metrics);
        expect(Number.isFinite(Date.parse(metrics.sampledAt))).toBe(true);
        if (metrics.cpu.usagePercent !== null) {
            expect(metrics.cpu.usagePercent).toBeGreaterThanOrEqual(0);
            expect(metrics.cpu.usagePercent).toBeLessThanOrEqual(100);
        }
        expect(metrics.memory.total).toBeGreaterThan(0);
        expect(metrics.memory.used).toBeGreaterThanOrEqual(0);
        expect(metrics.memory.available).toBeGreaterThanOrEqual(0);
        if (metrics.disk) {
            expect(metrics.disk.total).toBeGreaterThan(0);
            expect(metrics.disk.available).toBeGreaterThanOrEqual(0);
        }
        expect(metrics.process.memoryBytes).toBeGreaterThan(0);
    });
});
