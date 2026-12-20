import { monitorEventLoopDelay, performance } from 'node:perf_hooks'
import { config } from '../config'
import { resourcePressure } from '../utils/resource-pressure'
import type { GatewayAdmission } from '@deskelio/shared'

export interface PressureSample {
    cpuPercent: number;
    memoryPercent: number;
    eventLoopDelayMs: number;
}

export class AdmissionPolicy {
    private overloadedSince: number | null = null;
    private healthySince: number | null = null;
    paused = false;

    update(sample: PressureSample, now: number) {
        const overloaded = sample.cpuPercent >= 90 || sample.memoryPercent >= 90 || sample.eventLoopDelayMs >= 150;
        const healthy = sample.cpuPercent < 70 && sample.memoryPercent < 80 && sample.eventLoopDelayMs < 75;
        this.overloadedSince = overloaded ? this.overloadedSince ?? now : null;
        this.healthySince = healthy ? this.healthySince ?? now : null;
        if (!this.paused && this.overloadedSince !== null && now - this.overloadedSince >= 15000) {
            this.paused = true;
            this.healthySince = null;
        }
        if (this.paused && this.healthySince !== null && now - this.healthySince >= 30000) {
            this.paused = false;
            this.overloadedSince = null;
        }
    }
}

export class CapacityPolicy {
    private healthySince: number | null = null;
    limit: number;

    constructor(private readonly maximum: number) {
        this.limit = Math.min(512, maximum);
    }

    update(sample: PressureSample, sessions: number, paused: boolean, now: number) {
        const canGrow = !paused && sessions >= this.limit * 0.75 &&
            sample.cpuPercent < 50 && sample.memoryPercent < 65 && sample.eventLoopDelayMs < 40;
        if (!canGrow || this.limit >= this.maximum) {
            this.healthySince = null;
            return;
        }
        this.healthySince ??= now;
        if (now - this.healthySince >= 60000) {
            this.limit = Math.min(this.maximum, Math.ceil(this.limit * 1.25));
            this.healthySince = null;
        }
    }
}

export class AdmissionService {
    private static readonly instances = new Set<AdmissionService>();
    private readonly policy = new AdmissionPolicy();
    private readonly capacity = new CapacityPolicy(config.GATEWAY_MAX_SESSIONS);
    private readonly delay = monitorEventLoopDelay({ resolution: 20 });
    private previous: { at: number; processCpu: number; cgroupCpu: number | null } | null = null;
    private sampling = false;
    private disposed = false;
    private pressure: PressureSample = { cpuPercent: 0, memoryPercent: 0, eventLoopDelayMs: 0 };

    constructor(private readonly sessions: () => number) {
        this.delay.enable();
        AdmissionService.instances.add(this);
        void this.sample();
    }

    static status(): GatewayAdmission | null {
        const instance = this.instances.values().next().value as AdmissionService | undefined;
        return instance?.status() ?? null;
    }

    status(): GatewayAdmission {
        const sessions = this.sessions();
        return {
            sessions,
            ceiling: this.capacity.limit,
            state: this.policy.paused ? 'paused' : sessions >= this.capacity.limit ? 'full' : 'open',
            ...this.pressure
        };
    }

    allows() {
        return !this.disposed && this.status().state === 'open';
    }

    async sample() {
        if (this.sampling || this.disposed) return;
        this.sampling = true;
        try {
            const resources = await resourcePressure();
            if (this.disposed) return;
            const at = performance.now();
            const usage = process.cpuUsage();
            const processCpu = usage.user + usage.system;
            const previous = this.previous;
            let cpuPercent = 0;
            if (previous && at > previous.at) {
                const delta = resources.cpuMicros !== null && previous.cgroupCpu !== null
                    ? resources.cpuMicros - previous.cgroupCpu : processCpu - previous.processCpu;
                cpuPercent = Math.max(0, Math.min(100, delta / ((at - previous.at) * 1000 * resources.cores) * 100));
            }
            this.previous = { at, processCpu, cgroupCpu: resources.cpuMicros };
            this.pressure = {
                cpuPercent,
                memoryPercent: resources.memoryPercent,
                eventLoopDelayMs: this.delay.percentile(95) / 1e6
            };
            this.delay.reset();
            this.policy.update(this.pressure, at);
            if (previous) {
                this.capacity.update(this.pressure, this.sessions(), this.policy.paused, at);
            }
        } catch (error) {
            console.error('Gateway resource sampling:', error);
        } finally {
            this.sampling = false;
        }
    }

    dispose() {
        this.disposed = true;
        this.delay.disable();
        AdmissionService.instances.delete(this);
    }
}
