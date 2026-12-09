import { availableParallelism, freemem, totalmem } from 'node:os'
import { readFile } from 'node:fs/promises'

const read = async (path: string) => readFile(path, 'utf8').catch(() => null);

export async function resourcePressure() {
    const [quota, stat, v1Quota, v1Period, v1Usage] = process.platform === 'linux'
        ? await Promise.all([
            read('/sys/fs/cgroup/cpu.max'), read('/sys/fs/cgroup/cpu.stat'),
            read('/sys/fs/cgroup/cpu/cpu.cfs_quota_us'), read('/sys/fs/cgroup/cpu/cpu.cfs_period_us'),
            read('/sys/fs/cgroup/cpuacct/cpuacct.usage')
        ]) : [null, null, null, null, null];
    let cores = availableParallelism();
    const [amount, period] = quota?.trim().split(/\s+/) ?? [];
    if (Number(amount) > 0 && Number(period) > 0) cores = Math.min(cores, Number(amount) / Number(period));
    else if (Number(v1Quota) > 0 && Number(v1Period) > 0) cores = Math.min(cores, Number(v1Quota) / Number(v1Period));
    const usage = stat?.match(/^usage_usec\s+(\d+)/m)?.[1];
    const cpuMicros = usage ? Number(usage) : v1Usage !== null ? Number(v1Usage) / 1000 : null;
    const constrained = process.constrainedMemory();
    const total = constrained > 0 ? Math.min(totalmem(), constrained) : totalmem();
    const available = Math.max(0, Math.min(total, freemem(), process.availableMemory()));
    return { cores, cpuMicros, memoryPercent: (1 - available / total) * 100 };
}
