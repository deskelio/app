import { describe, expect, it } from 'vitest'
import { AdmissionPolicy, CapacityPolicy } from '../src/services/admission.service'

const healthy = { cpuPercent: 20, memoryPercent: 50, eventLoopDelayMs: 25 };

describe('adaptive gateway capacity', () => {
    it('starts at 512 and grows by 25% after a healthy minute near capacity', () => {
        const capacity = new CapacityPolicy(4096);
        expect(capacity.limit).toBe(512);
        capacity.update(healthy, 400, false, 0);
        capacity.update(healthy, 400, false, 59999);
        expect(capacity.limit).toBe(512);
        capacity.update(healthy, 400, false, 60000);
        expect(capacity.limit).toBe(640);
        capacity.update(healthy, 500, false, 65000);
        capacity.update(healthy, 500, false, 125000);
        expect(capacity.limit).toBe(800);
    });

    it.each([
        { ...healthy, cpuPercent: 50 },
        { ...healthy, memoryPercent: 65 },
        { ...healthy, eventLoopDelayMs: 40 }
    ])('resets the growth window when resources are not sufficiently free: %j', (sample) => {
        const capacity = new CapacityPolicy(4096);
        capacity.update(healthy, 500, false, 0);
        capacity.update(sample, 500, false, 50000);
        capacity.update(healthy, 500, false, 60000);
        expect(capacity.limit).toBe(512);
    });

    it('does not grow while paused or at low occupancy', () => {
        const capacity = new CapacityPolicy(4096);
        capacity.update(healthy, 500, true, 0);
        capacity.update(healthy, 500, true, 60000);
        capacity.update(healthy, 50, false, 120000);
        capacity.update(healthy, 50, false, 180000);
        expect(capacity.limit).toBe(512);
    });

    it('respects the configured safety maximum, even below 512', () => {
        const small = new CapacityPolicy(100);
        expect(small.limit).toBe(100);
        const capacity = new CapacityPolicy(600);
        capacity.update(healthy, 500, false, 0);
        capacity.update(healthy, 500, false, 60000);
        expect(capacity.limit).toBe(600);
        capacity.update(healthy, 590, false, 65000);
        capacity.update(healthy, 590, false, 125000);
        expect(capacity.limit).toBe(600);
    });
});

describe('adaptive gateway admission', () => {
    it.each([
        { ...healthy, cpuPercent: 95 },
        { ...healthy, memoryPercent: 95 },
        { ...healthy, eventLoopDelayMs: 200 }
    ])('pauses only after sustained pressure: %j', (sample) => {
        const policy = new AdmissionPolicy();
        policy.update(sample, 0);
        policy.update(sample, 14999);
        expect(policy.paused).toBe(false);
        policy.update(sample, 15000);
        expect(policy.paused).toBe(true);
    });

    it('does not pause for a brief spike', () => {
        const policy = new AdmissionPolicy();
        policy.update({ ...healthy, cpuPercent: 99 }, 0);
        policy.update(healthy, 10000);
        policy.update({ ...healthy, cpuPercent: 99 }, 15000);
        expect(policy.paused).toBe(false);
    });

    it('requires 30 continuous healthy seconds before reopening', () => {
        const policy = new AdmissionPolicy();
        policy.update({ ...healthy, cpuPercent: 95 }, 0);
        policy.update({ ...healthy, cpuPercent: 95 }, 15000);
        policy.update(healthy, 20000);
        policy.update({ ...healthy, cpuPercent: 80 }, 40000);
        policy.update(healthy, 45000);
        policy.update(healthy, 74999);
        expect(policy.paused).toBe(true);
        policy.update(healthy, 75000);
        expect(policy.paused).toBe(false);
    });
});
