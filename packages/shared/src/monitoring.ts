export interface GatewayAdmission {
    sessions: number;
    ceiling: number;
    state: 'open' | 'paused' | 'full';
    cpuPercent: number;
    memoryPercent: number;
    eventLoopDelayMs: number;
}

export interface MonitoringMetrics {
    gateway: GatewayAdmission | null;
    sampledAt: string;
    cpu: { usagePercent: number | null; cores: number };
    memory: { total: number; used: number; available: number };
    disk: { total: number; used: number; available: number } | null;
    uptimeSeconds: number;
    process: { uptimeSeconds: number; memoryBytes: number };
}
